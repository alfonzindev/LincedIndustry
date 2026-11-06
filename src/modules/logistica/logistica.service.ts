import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from '../../core/firebase';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';
import { audit, getAll, getConfig, put, putMany } from '../../core/store';
import type { Almacen, Cliente, Config, CoordenadaGps, Proveedor, Vehiculo } from '../../core/types';

export type TipoUbicacionLogistica = 'sede_central' | 'almacen' | 'proveedor' | 'cliente' | 'vehiculo' | 'conductor';
export type EstadoGeolocalizacion = 'geolocalizado' | 'pendiente_geolocalizacion' | 'ubicacion_no_disponible';

export interface PuntoLogistico {
  id: string;
  nombre: string;
  tipo: TipoUbicacionLogistica;
  direccion: string;
  coordenadas?: CoordenadaGps;
  estadoGeoloc: EstadoGeolocalizacion;
  detalles: {
    contacto?: string;
    telefono?: string;
    email?: string;
    tipoDoc?: string;
    numDoc?: string;
    notas?: string;
    capacidadKg?: number;
    placa?: string;
    esSimulado?: boolean;
  };
}

/**
 * Centro geográfico de referencia del territorio peruano para encuadre inicial del mapa.
 */
export const CENTRO_PERU: CoordenadaGps = {
  lat: -9.189967,
  lng: -75.015152,
};

/**
 * Centros de referencia de las principales regiones operativas de Perú
 */
export const CENTROS_REGIONALES = {
  peru: { nombre: 'Todo el Perú', lat: -9.189967, lng: -75.015152, zoom: 6 },
  limaCallao: { nombre: 'Lima y Callao', lat: -12.0464, lng: -77.0428, zoom: 11 },
  norte: { nombre: 'Norte (Trujillo / Chiclayo)', lat: -8.1116, lng: -79.0287, zoom: 9 },
  sur: { nombre: 'Sur (Cañete / Chincha / Ica)', lat: -13.5, lng: -76.0, zoom: 8 },
  centro: { nombre: 'Centro (Carretera Central)', lat: -11.9, lng: -76.3, zoom: 9 },
};

/**
 * Calcula la distancia geodésica en kilómetros entre dos coordenadas usando la fórmula de Haversine.
 */
export function calcularDistanciaKm(origen: CoordenadaGps, destino: CoordenadaGps): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = ((destino.lat - origen.lat) * Math.PI) / 180;
  const dLng = ((destino.lng - origen.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((origen.lat * Math.PI) / 180) *
      Math.cos((destino.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Recopila y clasifica de forma veraz todas las ubicaciones y entidades registradas en el ERP.
 * Si una entidad cuenta con dirección física pero no con coordenadas GPS explícitas,
 * se marca estrictamente como 'pendiente_geolocalizacion', sin inventar coordenadas.
 */
export function obtenerPuntosLogisticos(): PuntoLogistico[] {
  const puntos: PuntoLogistico[] = [];

  // 1. Sede Central de LincedIndustry (Configuración)
  // H-01: Solo se geolocaliza si la configuración cuenta con coordenadas explícitas y verificadas.
  const config = getConfig();
  const configLat = (config as any).lat ?? (config as any).coordenadas?.lat;
  const configLng = (config as any).lng ?? (config as any).coordenadas?.lng;
  const tieneCoordSede =
    typeof configLat === 'number' &&
    typeof configLng === 'number' &&
    !isNaN(configLat) &&
    !isNaN(configLng);

  puntos.push({
    id: 'sede-central-linced',
    nombre: config.razonSocial || 'LincedIndustry Bebidas S.A.C.',
    tipo: 'sede_central',
    direccion: config.direccion || 'Av. Industrial 1280, Ate, Lima',
    coordenadas: tieneCoordSede ? { lat: configLat, lng: configLng } : undefined,
    estadoGeoloc: tieneCoordSede ? 'geolocalizado' : 'pendiente_geolocalizacion',
    detalles: {
      contacto: 'Operaciones Linced',
      telefono: config.telefono,
      email: config.email,
      numDoc: config.ruc,
      notas: tieneCoordSede
        ? 'Planta de producción y sede corporativa central.'
        : 'Planta de producción y sede corporativa central. Coordenadas GPS pendientes de verificación.',
    },
  });

  // 2. Almacenes registrados en inventario
  // H-04: Eliminada cualquier heurística por palabra clave (como 'central' o 'ate').
  // Solo se geolocalizan almacenes que cuenten con coordenadas numéricas explícitas.
  const almacenes = getAll<Almacen>('almacenes');
  for (const alm of almacenes) {
    const almLat = (alm as any).lat ?? (alm as any).coordenadas?.lat;
    const almLng = (alm as any).lng ?? (alm as any).coordenadas?.lng;
    const tieneCoordExplicitas =
      typeof almLat === 'number' &&
      typeof almLng === 'number' &&
      !isNaN(almLat) &&
      !isNaN(almLng);

    puntos.push({
      id: `alm-${alm.id}`,
      nombre: alm.nombre,
      tipo: 'almacen',
      direccion: alm.ubicacion || 'Dirección no especificada en el registro',
      coordenadas: tieneCoordExplicitas ? { lat: almLat, lng: almLng } : undefined,
      estadoGeoloc: tieneCoordExplicitas ? 'geolocalizado' : 'pendiente_geolocalizacion',
      detalles: {
        notas: tieneCoordExplicitas
          ? 'Almacén con coordenadas explícitas verificadas.'
          : 'Pendiente de geolocalización. Requiere registrar coordenadas GPS verificables.',
      },
    });
  }

  // 3. Proveedores registrados
  const proveedores = getAll<Proveedor>('proveedores');
  for (const prov of proveedores) {
    puntos.push({
      id: `prov-${prov.id}`,
      nombre: prov.razonSocial,
      tipo: 'proveedor',
      direccion: prov.direccion || 'Sin dirección física registrada',
      coordenadas: undefined, // No se inventan coordenadas
      estadoGeoloc: 'pendiente_geolocalizacion',
      detalles: {
        contacto: prov.contacto,
        telefono: prov.telefono,
        email: prov.email,
        tipoDoc: 'RUC',
        numDoc: prov.ruc,
        notas: 'Proveedor de insumos y materiales.',
      },
    });
  }

  // 4. Clientes registrados
  const clientes = getAll<Cliente>('clientes');
  for (const cli of clientes) {
    const cliLat = (cli as any).lat ?? (cli as any).coordenadas?.lat;
    const cliLng = (cli as any).lng ?? (cli as any).coordenadas?.lng;
    const tieneCoordCli =
      typeof cliLat === 'number' &&
      typeof cliLng === 'number' &&
      !isNaN(cliLat) &&
      !isNaN(cliLng);

    puntos.push({
      id: `cli-${cli.id}`,
      nombre: cli.nombre,
      tipo: 'cliente',
      direccion: cli.direccion || 'Sin dirección física registrada',
      coordenadas: tieneCoordCli ? { lat: cliLat, lng: cliLng } : undefined,
      estadoGeoloc: tieneCoordCli ? 'geolocalizado' : 'pendiente_geolocalizacion',
      detalles: {
        telefono: cli.telefono,
        email: cli.email,
        tipoDoc: cli.tipoDoc,
        numDoc: cli.numDoc,
        notas: tieneCoordCli
          ? 'Punto de entrega y destino comercial (Geolocalizado).'
          : 'Punto de entrega y destino comercial. Requiere geolocalización manual.',
      },
    });
  }

  return puntos;
}

/**
 * Consulta de vehículos de la flota.
 * En la Fase 2, dado que no hay telemetría activa en Firestore ni vehículos GPS creados,
 * se retorna la flota con su estado real «Ubicación no disponible».
 */
export function obtenerVehiculosFlota(): PuntoLogistico[] {
  const vehiculos = getAll<Vehiculo>('vehiculos' as any);
  if (!vehiculos || vehiculos.length === 0) {
    return [];
  }

  return vehiculos.map((v) => ({
    id: `veh-${v.id}`,
    nombre: `${v.marca} (${v.placa})`,
    tipo: 'vehiculo',
    direccion: 'En tránsito o patio de maniobras',
    coordenadas: v.ubicacionActual?.lat ? v.ubicacionActual : undefined,
    estadoGeoloc: v.ubicacionActual?.lat ? 'geolocalizado' : 'ubicacion_no_disponible',
    detalles: {
      placa: v.placa,
      capacidadKg: v.capacidadKg,
      contacto: v.conductorNombre || 'Sin conductor asignado',
      esSimulado: v.esSimulado,
      notas: v.esSimulado ? 'Vehículo de prueba para simulador.' : 'Vehículo de flota comercial.',
    },
  }));
}

/**
 * Convierte el estado de un conductor en vivo a un PuntoLogistico para el mapa interactivo.
 */
export function mapearConductorAPuntoLogistico(c: {
  telemetria: {
    conductorUid: string;
    conductorNombre: string;
    conductorEmail: string;
    vehiculoPlaca?: string;
    lat: number;
    lng: number;
    precision?: number;
    velocidad?: number;
    rumbo?: number;
    ultimaActualizacion: string;
    online: boolean;
  } | null;
  estadoConexion: 'activo' | 'desactualizado' | 'inactivo';
  minutosDesdeUltimaSenal: number;
}): PuntoLogistico | null {
  if (!c.telemetria || !c.telemetria.lat || !c.telemetria.lng) return null;
  const t = c.telemetria;
  const esActivo = c.estadoConexion === 'activo';
  const esDesactualizado = c.estadoConexion === 'desactualizado';

  return {
    id: `conductor-${t.conductorUid}`,
    nombre: `${t.conductorNombre} (GPS en Vivo)`,
    tipo: 'conductor',
    direccion: esActivo
      ? `En ruta activa · Señal satelital óptima (±${t.precision || 10}m)`
      : esDesactualizado
      ? `Última transmisión hace ${c.minutosDesdeUltimaSenal} min`
      : 'GPS desconectado',
    coordenadas: { lat: t.lat, lng: t.lng },
    estadoGeoloc: 'geolocalizado',
    detalles: {
      contacto: t.conductorEmail,
      telefono: undefined,
      email: t.conductorEmail,
      placa: t.vehiculoPlaca || 'Sin asignar',
      notas: `Velocidad actual: ${t.velocidad ?? 0} km/h | Rumbo: ${t.rumbo ?? 0}° | Modo: GPS Real`,
      esSimulado: false,
    },
  };
}

/** Alias de compatibilidad */
export const obtenerUbicacionesLogistica = obtenerPuntosLogisticos;

/**
 * Guarda y persiste de forma permanente la ubicación geográfica (lat/lng) de la Sede Central
 * en Cloud Firestore y en el almacenamiento local.
 */
export async function guardarUbicacionSede(coordenadas: CoordenadaGps): Promise<{ ok: boolean; mensaje: string }> {
  if (
    typeof coordenadas?.lat !== 'number' ||
    typeof coordenadas?.lng !== 'number' ||
    isNaN(coordenadas.lat) ||
    isNaN(coordenadas.lng)
  ) {
    throw new Error('Coordenadas geográficas inválidas o incompletas.');
  }

  // Validación de límites geográficos reales
  if (coordenadas.lat < -90 || coordenadas.lat > 90 || coordenadas.lng < -180 || coordenadas.lng > 180) {
    throw new Error('Las coordenadas se encuentran fuera del rango geográfico válido (-90 a 90 latitud, -180 a 180 longitud).');
  }

  const configActual = getConfig();
  const configActualizada: Config = {
    ...configActual,
    lat: coordenadas.lat,
    lng: coordenadas.lng,
    coordenadas: { lat: coordenadas.lat, lng: coordenadas.lng },
    estadoGeoloc: 'geolocalizado',
  };

  // Si no está habilitado Firebase o no hay instancia db, persistir en local
  if (!firebaseEnabled || !db) {
    put('config', configActualizada);
    audit(
      'Geolocalización Sede Central',
      'Logística',
      `Coordenadas [${coordenadas.lat.toFixed(5)}, ${coordenadas.lng.toFixed(5)}] guardadas localmente (Firebase no configurado).`
    );
    return {
      ok: true,
      mensaje: 'Ubicación de la Sede Corporativa guardada en almacenamiento local.',
    };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    throw new Error('Se requiere una sesión activa con permisos administrativos para persistir en Cloud Firestore.');
  }

  try {
    const ahora = new Date().toISOString();
    const usuarioEmail = usuarioActual.email || usuarioActual.uid;
    const docRef = doc(db, 'config', 'empresa');

    await setDoc(
      docRef,
      limpiarParaFirestore({
        ...configActualizada,
        actualizadoEn: ahora,
        actualizadoPor: usuarioEmail,
      }),
      { merge: true }
    );

    // Solo se actualiza la memoria local tras confirmar Firestore la escritura
    put('config', configActualizada);

    audit(
      'Geolocalización Sede Central',
      'Logística',
      `Coordenadas [${coordenadas.lat.toFixed(5)}, ${coordenadas.lng.toFixed(5)}] guardadas exitosamente en Cloud Firestore por ${usuarioEmail}.`
    );

    return {
      ok: true,
      mensaje: 'Ubicación geográfica de la Sede Corporativa guardada permanentemente en Cloud Firestore.',
    };
  } catch (error: any) {
    console.error('[LogisticaService] Error al guardar coordenadas de sede en Firestore:', error);
    throw new Error(
      `Cloud Firestore rechazó la operación: ${error.message || error.code || 'Error de permisos o red'}. La ubicación no se guardó.`
    );
  }
}

/**
 * Guarda y persiste de forma permanente la ubicación geográfica (lat/lng) de un Almacén
 * en Cloud Firestore y en el almacenamiento local.
 */
export async function guardarUbicacionAlmacen(
  almacenIdRaw: string,
  coordenadas: CoordenadaGps
): Promise<{ ok: boolean; mensaje: string }> {
  if (
    typeof coordenadas?.lat !== 'number' ||
    typeof coordenadas?.lng !== 'number' ||
    isNaN(coordenadas.lat) ||
    isNaN(coordenadas.lng)
  ) {
    throw new Error('Coordenadas geográficas inválidas o incompletas.');
  }

  if (coordenadas.lat < -90 || coordenadas.lat > 90 || coordenadas.lng < -180 || coordenadas.lng > 180) {
    throw new Error('Las coordenadas se encuentran fuera del rango geográfico válido (-90 a 90 latitud, -180 a 180 longitud).');
  }

  const cleanId = almacenIdRaw.startsWith('alm-') ? almacenIdRaw.replace('alm-', '') : almacenIdRaw;
  const almacenes = getAll<Almacen>('almacenes');
  const index = almacenes.findIndex((a) => a.id === cleanId || `alm-${a.id}` === almacenIdRaw);
  if (index < 0) {
    throw new Error(`Almacén "${almacenIdRaw}" no encontrado en el registro del ERP.`);
  }

  const almActual = almacenes[index];
  const almActualizado: Almacen = {
    ...almActual,
    lat: coordenadas.lat,
    lng: coordenadas.lng,
    coordenadas: { lat: coordenadas.lat, lng: coordenadas.lng },
    estadoGeoloc: 'geolocalizado',
  };

  if (!firebaseEnabled || !db) {
    put('almacenes', almActualizado);
    audit(
      'Geolocalización Almacén',
      'Logística',
      `Almacén ${almActual.nombre}: Coordenadas [${coordenadas.lat.toFixed(5)}, ${coordenadas.lng.toFixed(5)}] guardadas localmente.`
    );
    return {
      ok: true,
      mensaje: `Ubicación del almacén "${almActual.nombre}" guardada localmente (Firebase no configurado).`,
    };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    throw new Error('Se requiere una sesión activa con permisos administrativos para persistir en Cloud Firestore.');
  }

  try {
    const ahora = new Date().toISOString();
    const usuarioEmail = usuarioActual.email || usuarioActual.uid;
    const docRef = doc(db, 'almacenes', almActual.id);

    await setDoc(
      docRef,
      limpiarParaFirestore({
        ...almActualizado,
        actualizadoEn: ahora,
        actualizadoPor: usuarioEmail,
      }),
      { merge: true }
    );

    // Solo se actualiza la memoria local tras confirmar Firestore la escritura
    put('almacenes', almActualizado);

    audit(
      'Geolocalización Almacén',
      'Logística',
      `Almacén ${almActual.nombre}: Coordenadas [${coordenadas.lat.toFixed(5)}, ${coordenadas.lng.toFixed(5)}] guardadas en Cloud Firestore por ${usuarioEmail}.`
    );

    return {
      ok: true,
      mensaje: `Ubicación del almacén "${almActual.nombre}" guardada permanentemente en Cloud Firestore.`,
    };
  } catch (error: any) {
    console.error('[LogisticaService] Error al guardar coordenadas de almacén en Firestore:', error);
    throw new Error(
      `Cloud Firestore rechazó la operación: ${error.message || error.code || 'Error de permisos o red'}. La ubicación no se guardó.`
    );
  }
}

/**
 * Guarda y persiste la ubicación geográfica de un cliente existente.
 * Persiste las coordenadas en Cloud Firestore (/clientes/{clienteId}) asociadas a su ID estable,
 * preservando intactos sus datos comerciales, documento fiscal y dirección física registrada.
 */
export async function guardarUbicacionCliente(
  clienteIdRaw: string,
  coordenadas: CoordenadaGps
): Promise<{ ok: boolean; mensaje: string }> {
  const idLimpio = clienteIdRaw.replace(/^cli-/, '');
  const clientes = getAll<Cliente>('clientes');
  const cliActual = clientes.find((c) => c.id === idLimpio || c.id === clienteIdRaw || c.numDoc === idLimpio);

  if (!cliActual) {
    throw new Error(`No se encontró el cliente con ID "${clienteIdRaw}" en el catálogo existente.`);
  }

  if (
    typeof coordenadas.lat !== 'number' ||
    typeof coordenadas.lng !== 'number' ||
    isNaN(coordenadas.lat) ||
    isNaN(coordenadas.lng) ||
    coordenadas.lat < -90 ||
    coordenadas.lat > 90 ||
    coordenadas.lng < -180 ||
    coordenadas.lng > 180
  ) {
    throw new Error('Las coordenadas GPS seleccionadas no son válidas.');
  }

  const cliActualizado: Cliente = {
    ...cliActual,
    lat: coordenadas.lat,
    lng: coordenadas.lng,
    coordenadas: {
      lat: coordenadas.lat,
      lng: coordenadas.lng,
    },
    estadoGeoloc: 'geolocalizado',
  };

  if (!firebaseEnabled || !db) {
    put('clientes', cliActualizado);
    return {
      ok: true,
      mensaje: `Ubicación del cliente "${cliActual.nombre}" guardada localmente (Firebase no configurado).`,
    };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    throw new Error('Se requiere una sesión activa con permisos administrativos para persistir en Cloud Firestore.');
  }

  try {
    const ahora = new Date().toISOString();
    const usuarioEmail = usuarioActual.email || usuarioActual.uid;
    const docRef = doc(db, 'clientes', cliActual.id);

    await setDoc(
      docRef,
      limpiarParaFirestore({
        ...cliActualizado,
        actualizadoEn: ahora,
        actualizadoPor: usuarioEmail,
      }),
      { merge: true }
    );

    // Solo se actualiza la memoria local tras confirmar Firestore la escritura
    put('clientes', cliActualizado);

    audit(
      'Geolocalización Cliente',
      'Logística',
      `Cliente ${cliActual.nombre}: Coordenadas [${coordenadas.lat.toFixed(5)}, ${coordenadas.lng.toFixed(5)}] guardadas en Cloud Firestore por ${usuarioEmail}.`
    );

    return {
      ok: true,
      mensaje: `Ubicación del cliente "${cliActual.nombre}" guardada permanentemente en Cloud Firestore.`,
    };
  } catch (error: any) {
    console.error('[LogisticaService] Error al guardar coordenadas de cliente en Firestore:', error);
    throw new Error(
      `Cloud Firestore rechazó la operación: ${error.message || error.code || 'Error de permisos o red'}. La ubicación no se guardó.`
    );
  }
}

/**
 * Guarda y persiste la ubicación geográfica de cualquier punto logístico admisible (Sede, Almacén o Cliente).
 */
export async function guardarUbicacionPuntoLogistico(
  puntoId: string,
  tipo: TipoUbicacionLogistica,
  coordenadas: CoordenadaGps
): Promise<{ ok: boolean; mensaje: string }> {
  if (tipo === 'sede_central' || puntoId === 'sede-central-linced') {
    return guardarUbicacionSede(coordenadas);
  }

  if (tipo === 'almacen' || puntoId.startsWith('alm-')) {
    return guardarUbicacionAlmacen(puntoId, coordenadas);
  }

  if (tipo === 'cliente' || puntoId.startsWith('cli-')) {
    return guardarUbicacionCliente(puntoId, coordenadas);
  }

  throw new Error(`El tipo de ubicación "${tipo}" no admite selección geográfica en esta fase.`);
}

/**
 * Escucha en tiempo real las coordenadas geográficas persistidas en Cloud Firestore
 * para mantener sincronizadas la Sede Corporativa, los Almacenes y los Clientes en todas las sesiones activas.
 */
export function suscribirUbicacionesFirestore(onUpdate?: () => void): () => void {
  if (!firebaseEnabled || !db) {
    return () => {};
  }

  const desuscribirList: (() => void)[] = [];

  try {
    // 1. Sincronizar coordenadas de la Sede Central (/config/empresa)
    const docRef = doc(db, 'config', 'empresa');
    const unsubConfig = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          const lat = data.lat ?? data.coordenadas?.lat;
          const lng = data.lng ?? data.coordenadas?.lng;
          if (typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng)) {
            const cfgActual = getConfig();
            if (cfgActual.lat !== lat || cfgActual.lng !== lng) {
              put('config', {
                ...cfgActual,
                lat,
                lng,
                coordenadas: { lat, lng },
                estadoGeoloc: 'geolocalizado',
              });
              onUpdate?.();
            }
          }
        }
      },
      (error) => {
        console.warn('[LogisticaService] No se pudo suscribir a /config/empresa en Firestore:', error);
      }
    );
    desuscribirList.push(unsubConfig);

    // 2. Sincronizar coordenadas de almacenes (/almacenes)
    const colRef = collection(db, 'almacenes');
    const unsubAlm = onSnapshot(
      colRef,
      (snap) => {
        if (!snap.empty) {
          const almacenesLocales = getAll<Almacen>('almacenes');
          const mapaLocal = new Map<string, Almacen>(almacenesLocales.map((a) => [a.id, a]));
          let huboCambios = false;

          snap.forEach((d) => {
            const remoto = d.data() as Partial<Almacen>;
            const id = d.id;
            const local =
              mapaLocal.get(id) ||
              Array.from(mapaLocal.values()).find(
                (a) => a.id === id || `ALM-${a.id}` === id || (a as any).codigo === (remoto as any).codigo
              );

            const lat = remoto.lat ?? (remoto as any).coordenadas?.lat;
            const lng = remoto.lng ?? (remoto as any).coordenadas?.lng;
            const tieneCoord = typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng);

            if (local) {
              if (tieneCoord && (local.lat !== lat || local.lng !== lng)) {
                mapaLocal.set(local.id, {
                  ...local,
                  lat,
                  lng,
                  coordenadas: { lat, lng },
                  estadoGeoloc: 'geolocalizado',
                });
                huboCambios = true;
              }
            }
          });

          if (huboCambios) {
            putMany('almacenes', Array.from(mapaLocal.values()));
            onUpdate?.();
          }
        }
      },
      (error) => {
        console.warn('[LogisticaService] No se pudo suscribir a /almacenes en Firestore:', error);
      }
    );
    desuscribirList.push(unsubAlm);

    // 3. Sincronizar coordenadas de clientes (/clientes)
    const colCliRef = collection(db, 'clientes');
    const unsubCli = onSnapshot(
      colCliRef,
      (snap) => {
        if (!snap.empty) {
          const clientesLocales = getAll<Cliente>('clientes');
          const mapaLocal = new Map<string, Cliente>(clientesLocales.map((c) => [c.id, c]));
          let huboCambios = false;

          snap.forEach((d) => {
            const remoto = d.data() as Partial<Cliente>;
            const id = d.id;
            const local =
              mapaLocal.get(id) ||
              Array.from(mapaLocal.values()).find(
                (c) => c.id === id || `CLI-${c.id}` === id || c.numDoc === remoto.numDoc
              );

            const lat = remoto.lat ?? (remoto as any).coordenadas?.lat;
            const lng = remoto.lng ?? (remoto as any).coordenadas?.lng;
            const tieneCoord = typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng);

            if (local) {
              if (tieneCoord && (local.lat !== lat || local.lng !== lng)) {
                mapaLocal.set(local.id, {
                  ...local,
                  lat,
                  lng,
                  coordenadas: { lat, lng },
                  estadoGeoloc: 'geolocalizado',
                });
                huboCambios = true;
              }
            }
          });

          if (huboCambios) {
            putMany('clientes', Array.from(mapaLocal.values()));
            onUpdate?.();
          }
        }
      },
      (error) => {
        console.warn('[LogisticaService] No se pudo suscribir a /clientes en Firestore:', error);
      }
    );
    desuscribirList.push(unsubCli);
  } catch (err) {
    console.warn('[LogisticaService] Error inicializando suscripciones de Firestore:', err);
  }

  return () => {
    desuscribirList.forEach((unsub) => unsub());
  };
}
