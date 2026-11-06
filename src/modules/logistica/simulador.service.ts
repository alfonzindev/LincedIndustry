import type { CoordenadaGps, EnvioDespacho } from '../../core/types';
import { nowIso } from '../../core/format';
import { audit, put } from '../../core/store';
import { calcularDistanciaKm } from './logistica.service';
import { normalizarEstadoEnvio } from './envios.service';
import { db } from '../../core/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';

export type EstadoSimulacion =
  | 'no_iniciada'
  | 'cargando_ruta'
  | 'en_curso'
  | 'pausada'
  | 'completada'
  | 'finalizada_manual'
  | 'error';

export type VelocidadSimulacion = 1 | 2 | 3;

export interface PuntoRutaVial {
  lat: number;
  lng: number;
  distanciaAcumuladaKm: number;
  rumbo: number;
}

export interface RutaVial {
  distanciaTotalKm: number;
  duracionEstimadaMinutos: number;
  coordenadas: CoordenadaGps[];
  puntosDetallados: PuntoRutaVial[];
  proveedor: string;
  atribucion: string;
  resumenVial?: string;
}

export interface RequisitoSimulacion {
  clave: string;
  titulo: string;
  cumplido: boolean;
  detalle: string;
  accionSugerida?: string;
}

export interface DiagnosticoRequisitosEnvio {
  valido: boolean;
  requisitos: RequisitoSimulacion[];
  mensajeResumen: string;
}

export interface EstadoSimulador {
  envioId: string | null;
  estado: EstadoSimulacion;
  velocidad: VelocidadSimulacion;
  progreso: number; // 0 - 100
  posicionActual: CoordenadaGps | null;
  rumboActual: number;
  distanciaRecorridaKm: number;
  distanciaRestanteKm: number;
  tiempoTranscurridoSeg: number;
  tiempoRestanteSeg: number;
  horaSalidaEstimada: string | null;
  horaLlegadaEstimada: string | null;
  error: string | null;
  rutaVial: RutaVial | null;
}

/**
 * Duración base de demostración para una simulación completa (a velocidad x1).
 * Un valor de 75 segundos permite apreciar el recorrido sin forzar al usuario a esperar horas reales.
 */
export const DURACION_BASE_SIMULACION_SEG = 75;

/**
 * Calcula el rumbo geográfico (bearing en grados 0-360) entre dos coordenadas.
 */
export function calcularRumbo(p1: CoordenadaGps, p2: CoordenadaGps): number {
  const rad = Math.PI / 180;
  const lat1 = p1.lat * rad;
  const lat2 = p2.lat * rad;
  const dLng = (p2.lng - p1.lng) * rad;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = Math.atan2(y, x) * (180 / Math.PI);
  return (brng + 360) % 360;
}

/**
 * Escenario de demostración aislado para el Simulador de Camiones (Fase 5).
 * - Totalmente independiente de las operaciones reales.
 * - No genera ventas, comprobantes, kardex ni movimientos de inventario.
 * - No realiza escrituras en Firestore ni en telemetría física de GPS.
 * - Cuenta con origen y destino en Lima/Callao con ruta vial válida en OSRM.
 */
export const ESCENARIO_DEMO_SIMULACION: EnvioDespacho = {
  id: 'SIM-DEMO-001',
  tipoOrigen: 'venta',
  referenciaOrigenId: 'VTA-DEMO-SIM',
  numeroOperacion: 'OP-SIMULACION-001',
  comprobanteRef: 'BOL-SIM-001',
  clienteId: 'CLI-DEMO-SIM',
  clienteNombre: 'Constructora Costa Verde S.A.C. (Escenario Demostrativo)',
  almacenOrigenId: 'ALM-SEDE-CENTRAL',
  origenNombre: 'Almacén Central Linced (Callao)',
  origenDireccion: 'Av. Elmer Faucett 1950, Callao, Lima',
  origenCoordenadas: { lat: -12.0464, lng: -77.0428 },
  destinoNombre: 'Obra Malecón Costa Verde (San Miguel)',
  destinoDireccion: 'Circuito de Playas Costa Verde Km 4.5, San Miguel, Lima',
  destinoCoordenadas: { lat: -12.0895, lng: -77.0850 },
  distanciaEstimadaKm: 8.6,
  itemsResumen: '50x Perfiles de Aluminio Estructural 6063-T5, 25x Planchas Alucobond 4mm',
  items: [
    { productoId: 'PROD-ALU-6063', nombre: 'Perfiles de Aluminio Estructural 6063-T5', cantidad: 50, unidad: 'und' },
    { productoId: 'PROD-ALUCOBOND-4MM', nombre: 'Planchas Alucobond Compuesto 4mm', cantidad: 25, unidad: 'und' },
  ],
  conductorUid: 'COND-DEMO-01',
  conductorNombre: 'Carlos Mendoza Ramos (Conductor Flota Linced)',
  conductorEmail: 'carlos.mendoza@lincedindustry.com',
  vehiculoId: 'VEH-DEMO-01',
  vehiculoPlaca: 'B8C-792',
  vehiculoMarca: 'Volvo FMX 420 (Camión Pesado 18 Tn)',
  estado: 'en_transito',
  fechaCreacion: '2026-11-01T08:00:00.000Z',
  fechaAsignacion: '2026-11-01T08:15:00.000Z',
  fechaSalida: '2026-11-01T08:30:00.000Z',
  fechaEstimadaLlegada: '2026-11-01T09:15:00.000Z',
  sincronizadoFirestore: false,
};

/**
 * Valida de forma exhaustiva todos los requisitos obligatorios para iniciar una simulación
 * sobre un envío existente en el ERP.
 */
export function validarRequisitosSimulacion(envio: EnvioDespacho | null): DiagnosticoRequisitosEnvio {
  if (!envio) {
    return {
      valido: false,
      requisitos: [],
      mensajeResumen: 'No se ha seleccionado ningún envío existente.',
    };
  }

  const reqs: RequisitoSimulacion[] = [];

  // 1. Código de envío
  const tieneCodigo = Boolean(envio.id || envio.numeroOperacion);
  reqs.push({
    clave: 'codigo',
    titulo: 'Código de envío',
    cumplido: tieneCodigo,
    detalle: tieneCodigo
      ? `Envío registrado: ${envio.id}`
      : 'El envío carece de un código identificador válido.',
  });

  // 2. Conductor asignado
  const tieneConductor = Boolean(envio.conductorNombre && (envio.conductorUid || envio.conductorNombre));
  reqs.push({
    clave: 'conductor',
    titulo: 'Conductor asignado',
    cumplido: tieneConductor,
    detalle: tieneConductor
      ? `Conductor: ${envio.conductorNombre}`
      : 'Pendiente de asignación de conductor de flota.',
    accionSugerida: 'asignar_personal',
  });

  // 3. Vehículo asignado
  const tieneVehiculo = Boolean(envio.vehiculoPlaca && (envio.vehiculoId || envio.vehiculoPlaca));
  reqs.push({
    clave: 'vehiculo',
    titulo: 'Vehículo asignado',
    cumplido: tieneVehiculo,
    detalle: tieneVehiculo
      ? `Unidad: ${envio.vehiculoMarca ? `${envio.vehiculoMarca} · ` : ''}${envio.vehiculoPlaca}`
      : 'Pendiente de asignación de unidad de transporte.',
    accionSugerida: 'asignar_personal',
  });

  // 4. Carga real asociada
  const tieneCarga = Boolean(envio.items && envio.items.length > 0);
  reqs.push({
    clave: 'carga',
    titulo: 'Carga real asociada',
    cumplido: tieneCarga,
    detalle: tieneCarga
      ? `${envio.items!.length} ítem(s) de carga: ${envio.itemsResumen || 'Productos comerciales'}`
      : 'El envío no tiene ítems de carga comercial registrados.',
  });

  // 5. Almacén de origen con coordenadas válidas
  const origenCoord = envio.origenCoordenadas;
  const tieneOrigenValido = Boolean(
    origenCoord &&
      typeof origenCoord.lat === 'number' &&
      typeof origenCoord.lng === 'number' &&
      !isNaN(origenCoord.lat) &&
      !isNaN(origenCoord.lng)
  );
  reqs.push({
    clave: 'origen',
    titulo: 'Almacén de origen con coordenadas',
    cumplido: tieneOrigenValido,
    detalle: tieneOrigenValido
      ? `${envio.origenNombre} [${origenCoord!.lat.toFixed(4)}, ${origenCoord!.lng.toFixed(4)}]`
      : `El almacén de origen "${envio.origenNombre}" no cuenta con coordenadas geográficas registradas.`,
    accionSugerida: 'geolocalizar_origen',
  });

  // 6. Cliente o destino con coordenadas válidas
  const destinoCoord = envio.destinoCoordenadas;
  const tieneDestinoValido = Boolean(
    destinoCoord &&
      typeof destinoCoord.lat === 'number' &&
      typeof destinoCoord.lng === 'number' &&
      !isNaN(destinoCoord.lat) &&
      !isNaN(destinoCoord.lng)
  );
  reqs.push({
    clave: 'destino',
    titulo: 'Cliente de destino con coordenadas',
    cumplido: tieneDestinoValido,
    detalle: tieneDestinoValido
      ? `${envio.destinoNombre || 'Cliente'} [${destinoCoord!.lat.toFixed(4)}, ${destinoCoord!.lng.toFixed(4)}]`
      : `El cliente de destino "${envio.destinoNombre || 'Cliente'}" no cuenta con coordenadas geográficas registradas.`,
    accionSugerida: 'geolocalizar_destino',
  });

  // 7. Estado logístico compatible
  const st = normalizarEstadoEnvio(envio.estado);
  // En modo simulación se admiten envíos preparados, en tránsito y entregados
  // (para entregados se habilita la demostración y repetición visual sin alterar la entrega real)
  const estadoCompatible = st === 'preparado' || st === 'en_transito' || st === 'entregado';
  reqs.push({
    clave: 'estado',
    titulo: 'Estado logístico para el recorrido',
    cumplido: estadoCompatible,
    detalle: st === 'entregado'
      ? 'Envío entregado en operaciones reales. Apto para revisión y consulta visual del recorrido vial (el estado real no será modificado).'
      : estadoCompatible
      ? `Estado actual «${st}» (apto para seguimiento de ruta)`
      : st === 'pendiente'
      ? 'El envío está en estado «pendiente»; debe asignarse conductor y vehículo para habilitar la ruta.'
      : 'El envío se encuentra cancelado.',
    accionSugerida: st === 'pendiente' ? 'asignar_personal' : undefined,
  });

  const todosCumplidos = reqs.every((r) => r.cumplido);
  const pendientes = reqs.filter((r) => !r.cumplido).map((r) => r.titulo);

  return {
    valido: todosCumplidos,
    requisitos: reqs,
    mensajeResumen: todosCumplidos
      ? 'Todos los requisitos logísticos y geográficos están verificados.'
      : `Requisitos pendientes: ${pendientes.join(', ')}.`,
  };
}

/**
 * Consulta la geometría vial real al proveedor OSRM (Open Source Routing Machine).
 * Formato recibido: GeoJSON LineString [ [lng, lat], ... ]
 * Retorna la ruta con los puntos convertidos a { lat, lng } y precomputa
 * distancias acumuladas y rumbos para cada segmento vial.
 */
export async function obtenerRutaVialOSRM(
  origen: CoordenadaGps,
  destino: CoordenadaGps
): Promise<RutaVial> {
  const url = `https://router.project-osrm.org/route/v1/driving/${origen.lng},${origen.lat};${destino.lng},${destino.lat}?overview=full&geometries=geojson&steps=false`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000); // 12s timeout

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`El servicio OSRM respondió con código HTTP ${res.status}.`);
    }

    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      throw new Error(
        `OSRM no pudo trazar una ruta vial entre las coordenadas proporcionadas (${data.message || data.code || 'Ruta inaccesible'}).`
      );
    }

    const rutaElegida = data.routes[0];
    const coordsRaw: [number, number][] = rutaElegida.geometry.coordinates;

    if (!coordsRaw || coordsRaw.length < 2) {
      throw new Error('La geometría vial devuelta por el proveedor contiene menos de 2 puntos.');
    }

    // Convertir de [lng, lat] (GeoJSON) a CoordenadaGps { lat, lng }
    const coordenadas: CoordenadaGps[] = coordsRaw.map(([lng, lat]) => ({ lat, lng }));

    // Precomputar distancias acumuladas y rumbos de cada segmento
    const puntosDetallados: PuntoRutaVial[] = [];
    let acumuladoKm = 0;

    for (let i = 0; i < coordenadas.length; i++) {
      const pActual = coordenadas[i];
      if (i > 0) {
        const pAnt = coordenadas[i - 1];
        acumuladoKm += calcularDistanciaKm(pAnt, pActual);
      }

      let rumbo = 0;
      if (i < coordenadas.length - 1) {
        rumbo = calcularRumbo(pActual, coordenadas[i + 1]);
      } else if (i > 0) {
        rumbo = calcularRumbo(coordenadas[i - 1], pActual);
      }

      puntosDetallados.push({
        lat: pActual.lat,
        lng: pActual.lng,
        distanciaAcumuladaKm: acumuladoKm,
        rumbo,
      });
    }

    // Distancia oficial OSRM en metros -> km
    const distanciaKmOSRM = rutaElegida.distance ? rutaElegida.distance / 1000 : acumuladoKm;
    const duracionMinutos = rutaElegida.duration ? Math.round(rutaElegida.duration / 60) : Math.round((distanciaKmOSRM / 35) * 60);

    return {
      distanciaTotalKm: Number(distanciaKmOSRM.toFixed(2)),
      duracionEstimadaMinutos: duracionMinutos,
      coordenadas,
      puntosDetallados,
      proveedor: 'OSRM (Open Source Routing Machine)',
      atribucion: 'Datos de ruta © OpenStreetMap contributors, motor de ruteo OSRM',
      resumenVial: `Recorrido vial por carreteras y avenidas: ${distanciaKmOSRM.toFixed(1)} km (~${duracionMinutos} min estimado a velocidad real)`,
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al consultar el proveedor de rutas OSRM. Verifique su conexión.');
    }
    throw new Error(
      `No se pudo obtener la ruta vial desde el proveedor cartográfico: ${err.message || 'Error de red'}.`
    );
  }
}

/**
 * Interpola la posición y el rumbo exacto del camión a lo largo de la geometría vial
 * dada una distancia recorrida acumulada en kilómetros.
 */
export function calcularPosicionInterpolada(
  puntos: PuntoRutaVial[],
  distanciaRecorridaKm: number
): { posicion: CoordenadaGps; rumbo: number } {
  if (puntos.length === 0) {
    return { posicion: { lat: 0, lng: 0 }, rumbo: 0 };
  }
  if (puntos.length === 1 || distanciaRecorridaKm <= 0) {
    return {
      posicion: { lat: puntos[0].lat, lng: puntos[0].lng },
      rumbo: puntos[0].rumbo,
    };
  }

  const distanciaTotal = puntos[puntos.length - 1].distanciaAcumuladaKm;
  if (distanciaRecorridaKm >= distanciaTotal) {
    const ultimo = puntos[puntos.length - 1];
    return {
      posicion: { lat: ultimo.lat, lng: ultimo.lng },
      rumbo: ultimo.rumbo,
    };
  }

  // Buscar el segmento correspondiente
  for (let i = 0; i < puntos.length - 1; i++) {
    const p1 = puntos[i];
    const p2 = puntos[i + 1];

    if (distanciaRecorridaKm >= p1.distanciaAcumuladaKm && distanciaRecorridaKm <= p2.distanciaAcumuladaKm) {
      const segLongitud = p2.distanciaAcumuladaKm - p1.distanciaAcumuladaKm;
      const t = segLongitud > 0 ? (distanciaRecorridaKm - p1.distanciaAcumuladaKm) / segLongitud : 0;

      const lat = p1.lat + (p2.lat - p1.lat) * t;
      const lng = p1.lng + (p2.lng - p1.lng) * t;
      const rumbo = p1.rumbo;

      return {
        posicion: { lat, lng },
        rumbo,
      };
    }
  }

  const ultimo = puntos[puntos.length - 1];
  return { posicion: { lat: ultimo.lat, lng: ultimo.lng }, rumbo: ultimo.rumbo };
}

/**
 * Registra de forma segura un evento de simulación en el historial del envío.
 * REGLA ESTRICTA DE AISLAMIENTO:
 * - NO altera stock ni inventario ni kardex.
 * - NO modifica comprobantes de pago ni contabilidad.
 * - NO escribe coordenadas simuladas en las colecciones de GPS real (/conductores_ubicacion ni /historial_gps).
 * - Identifica explícitamente el evento con la etiqueta [SIMULACIÓN].
 */
export async function registrarEventoSimulacion(
  envioId: string,
  tipo: 'inicio' | 'completada' | 'finalizada_manual',
  usuarioActual: { uid?: string; nombre?: string; email?: string },
  datos?: { progreso: number; distanciaKm: number; notas?: string }
): Promise<void> {
  // El escenario demo aislado nunca escribe en Firestore ni en registros operativos
  if (envioId.startsWith('SIM-DEMO')) {
    return;
  }

  try {
    const raw = localStorage.getItem('lincedindustry:envios_despacho');
    const lista: EnvioDespacho[] = raw ? JSON.parse(raw) : [];
    const index = lista.findIndex((e) => e.id === envioId);
    if (index < 0) return;

    const envio = lista[index];
    const ahora = nowIso();

    let notaEvento = '';
    if (tipo === 'inicio') {
      notaEvento = `[SIMULACIÓN] Inicio de simulación visual de recorrido vial (Ruta OSRM · ${datos?.distanciaKm?.toFixed(1) || 0} km).`;
    } else if (tipo === 'completada') {
      notaEvento = `[SIMULACIÓN] Recorrido vial de demostración completado al 100% en destino en el simulador (${datos?.distanciaKm?.toFixed(1) || 0} km).`;
    } else {
      notaEvento = `[SIMULACIÓN] Simulación detenida manualmente al ${datos?.progreso?.toFixed(0) || 0}% de avance.`;
    }

    const nuevoEvento = {
      id: `EV-SIM-${Date.now().toString(36)}-${(envio.historialEventos?.length || 0) + 1}`,
      fecha: ahora,
      estado: envio.estado,
      usuarioUid: usuarioActual.uid,
      usuarioNombre: usuarioActual.nombre,
      usuarioEmail: usuarioActual.email,
      nota: datos?.notas ? `${notaEvento} ${datos.notas}` : notaEvento,
    };

    envio.historialEventos = [...(envio.historialEventos || []), nuevoEvento];
    lista[index] = envio;

    // Persistir localmente
    put<EnvioDespacho>('envios_despacho' as any, envio);

    // Persistir en Firestore en /envios/{id} si está disponible
    if (db) {
      const docRef = doc(db, 'envios', envio.id);
      await setDoc(docRef, limpiarParaFirestore(envio), { merge: true }).catch((err) => {
        console.warn('[SimuladorService] No se pudo sincronizar evento de simulación en Firestore:', err);
      });
    }

    audit('Simulador de camiones', 'Logística', `${envio.id}: ${notaEvento}`);
  } catch (err) {
    console.warn('[SimuladorService] Error registrando evento de simulación:', err);
  }
}
