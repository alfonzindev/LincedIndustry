import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../../core/firebase';
import { audit, getAll, put } from '../../core/store';
import type {
  Almacen,
  Cliente,
  CoordenadaGps,
  EnvioDespacho,
  EstadoEnvio,
  EventoEnvio,
  Kardex,
  LineaEnvio,
  PerfilUsuario,
  Producto,
  TipoOrigenEnvio,
  Vehiculo,
  Venta,
  Comprobante,
} from '../../core/types';
import { nowIso } from '../../core/format';
import { calcularDistanciaKm } from './logistica.service';
import { cambiarEstadoVehiculo } from '../transporte/transporte.service';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';

const COLECCION_LOCAL = 'envios_despacho';
const COLECCION_FIRESTORE = 'envios';

/**
 * Normaliza estados históricos o alias hacia los estados oficiales de la Fase 4:
 * pendiente, preparado, en_transito, entregado, cancelado.
 */
export function normalizarEstadoEnvio(e?: string): EstadoEnvio {
  if (!e) return 'pendiente';
  if (e === 'pendiente_asignacion' || e === 'pendiente') return 'pendiente';
  if (e === 'asignado' || e === 'preparado') return 'preparado';
  if (e === 'en_ruta' || e === 'en_transito') return 'en_transito';
  if (e === 'entregado') return 'entregado';
  if (e === 'cancelado') return 'cancelado';
  return 'pendiente';
}

/**
 * Identificador estable e idempotente para evitar solicitudes duplicadas
 */
export function generarEnvioId(tipo: TipoOrigenEnvio, refId: string): string {
  const prefijo = tipo === 'venta' ? 'ENV-VTA' : 'ENV-TRF';
  // Limpia caracteres no alfanuméricos manteniendo guiones
  const idLimpio = refId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${prefijo}-${idLimpio}`;
}

/**
 * Estima la fecha de llegada en base a distancia geodésica (si hay coordenadas)
 * y una velocidad promedio urbana de 35 km/h + 30 min de carga/tráfico.
 */
export function calcularTiempoEstimadoLlegada(
  origen?: CoordenadaGps,
  destino?: CoordenadaGps,
  fechaBaseIso?: string
): { distanciaKm?: number; fechaEstimadaIso?: string } {
  if (!origen || !destino) return {};
  const dist = calcularDistanciaKm(origen, destino);
  const velocidadPromedioKmH = 35;
  const horasViaje = dist / velocidadPromedioKmH;
  const minutosTotales = Math.round(horasViaje * 60) + 30; // +30 min maniobras y despacho

  const base = fechaBaseIso ? new Date(fechaBaseIso) : new Date();
  base.setMinutes(base.getMinutes() + minutosTotales);

  return {
    distanciaKm: dist,
    fechaEstimadaIso: base.toISOString(),
  };
}

/**
 * Obtiene todos los envíos almacenados en el store local.
 */
export function obtenerEnviosLocales(): EnvioDespacho[] {
  return getAll<EnvioDespacho>(COLECCION_LOCAL as any);
}

/**
 * Recupera un envío por cualquiera de sus identificadores (ID de documento Firestore,
 * código con prefijo ENV-VTA-, ID de venta o transferencia de origen, o número de operación).
 * Sincroniza bidireccionalmente entre la memoria local y Cloud Firestore para garantizar
 * que el conductor y el administrador encuentren siempre el registro correcto.
 */
export async function recuperarEnvio(identificador: string): Promise<EnvioDespacho | null> {
  if (!identificador) return null;
  const idLimpio = identificador.trim();
  const idSinPrefijo = idLimpio.replace(/^ENV-(VTA|TRF)-/, '');
  const idConPrefijoVenta = idLimpio.startsWith('ENV-') ? idLimpio : `ENV-VTA-${idLimpio}`;
  const idConPrefijoTrf = idLimpio.startsWith('ENV-') ? idLimpio : `ENV-TRF-${idLimpio}`;

  // 1. Búsqueda en almacén local
  const locales = obtenerEnviosLocales();
  let encontrado = locales.find((e) =>
    e.id === idLimpio ||
    e.id === idSinPrefijo ||
    e.id === idConPrefijoVenta ||
    e.id === idConPrefijoTrf ||
    e.referenciaOrigenId === idLimpio ||
    e.referenciaOrigenId === idSinPrefijo ||
    (e.ventaId && (e.ventaId === idLimpio || e.ventaId === idSinPrefijo)) ||
    (e.numeroOperacion && (e.numeroOperacion === idLimpio || e.numeroOperacion === idSinPrefijo))
  );

  // 2. Si se encuentra localmente y Firestore está disponible, verificar y refrescar estado remoto
  if (encontrado && db) {
    try {
      const docRef = doc(db, COLECCION_FIRESTORE, encontrado.id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const dataRemota = snap.data() as EnvioDespacho;
        encontrado = {
          ...encontrado,
          ...dataRemota,
          id: snap.id,
          estado: normalizarEstadoEnvio(dataRemota.estado || encontrado.estado),
          sincronizadoFirestore: true,
        };
        put<EnvioDespacho>(COLECCION_LOCAL as any, encontrado);
        return encontrado;
      }
    } catch {
      // Continuar con la versión local si Firestore tiene latencia o error de red
    }
    return encontrado;
  } else if (encontrado) {
    return encontrado;
  }

  // 3. Si no existe en el store local del dispositivo, consultar Cloud Firestore (/envios)
  if (db) {
    try {
      // 3.a Intentar búsqueda directa por ID de documento
      const candidatosId = [idLimpio];
      if (idSinPrefijo !== idLimpio) candidatosId.push(idSinPrefijo);
      if (!idLimpio.startsWith('ENV-')) {
        candidatosId.push(idConPrefijoVenta);
        candidatosId.push(idConPrefijoTrf);
      }

      for (const cid of candidatosId) {
        try {
          const docRef = doc(db, COLECCION_FIRESTORE, cid);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            const data = snap.data() as EnvioDespacho;
            const envioNormalizado: EnvioDespacho = {
              ...data,
              id: snap.id,
              estado: normalizarEstadoEnvio(data.estado),
              sincronizadoFirestore: true,
            };
            put<EnvioDespacho>(COLECCION_LOCAL as any, envioNormalizado);
            return envioNormalizado;
          }
        } catch {
          // Continuar con los siguientes candidatos
        }
      }

      // 3.b Búsqueda por índices y campos clave (referenciaOrigenId, numeroOperacion, id interno, ventaId)
      const colRef = collection(db, COLECCION_FIRESTORE);
      const queries = [
        query(colRef, where('id', '==', idLimpio)),
        query(colRef, where('referenciaOrigenId', '==', idLimpio)),
        query(colRef, where('referenciaOrigenId', '==', idSinPrefijo)),
        query(colRef, where('numeroOperacion', '==', idLimpio)),
        query(colRef, where('ventaId', '==', idLimpio)),
        query(colRef, where('ventaId', '==', idSinPrefijo)),
      ];

      for (const q of queries) {
        try {
          const snapQuery = await getDocs(q);
          if (!snapQuery.empty) {
            const docSnap = snapQuery.docs[0];
            const data = docSnap.data() as EnvioDespacho;
            const envioNormalizado: EnvioDespacho = {
              ...data,
              id: docSnap.id,
              estado: normalizarEstadoEnvio(data.estado),
              sincronizadoFirestore: true,
            };
            put<EnvioDespacho>(COLECCION_LOCAL as any, envioNormalizado);
            return envioNormalizado;
          }
        } catch {
          // Continuar evaluando queries restantes
        }
      }
    } catch (err) {
      console.warn('[envios.service] Error consultando Firestore en recuperarEnvio:', err);
    }
  }

  return null;
}

/**
 * Busca si ya existe un envío asociado a una operación específica (idempotencia).
 */
export function buscarEnvioPorOperacion(
  tipo: TipoOrigenEnvio,
  referenciaOrigenId: string
): EnvioDespacho | null {
  const id = generarEnvioId(tipo, referenciaOrigenId);
  const locales = obtenerEnviosLocales();
  const encontrado = locales.find((e) => e.id === id || (e.tipoOrigen === tipo && e.referenciaOrigenId === referenciaOrigenId));
  return encontrado ?? null;
}

/**
 * Persiste un envío en el store local y, si es posible, en Cloud Firestore.
 * No interrumpe la ejecución si Firestore está inaccesible o si el usuario no tiene permisos.
 */
export async function guardarEnvio(
  envio: EnvioDespacho,
  usuarioActual?: { uid: string; nombre?: string; email?: string }
): Promise<{ envio: EnvioDespacho; guardadoEnFirestore: boolean; errorFirestore?: string }> {
  // 1. Persistir siempre en el almacén local primero (garantía de no pérdida)
  put<EnvioDespacho>(COLECCION_LOCAL as any, envio);

  let guardadoEnFirestore = false;
  let errorFirestore: string | undefined;

  // 2. Intentar sincronización con Cloud Firestore (/envios/{envioId})
  if (db) {
    try {
      const docRef = doc(db, COLECCION_FIRESTORE, envio.id);
      const payload = limpiarParaFirestore({ ...envio });

      await setDoc(docRef, payload, { merge: true });
      guardadoEnFirestore = true;

      // Actualizar estado de sincronización local
      envio.sincronizadoFirestore = true;
      envio.errorSincronizacion = undefined;
      put<EnvioDespacho>(COLECCION_LOCAL as any, envio);
    } catch (err: any) {
      errorFirestore = err?.message || 'Error de sincronización con Firestore';
      console.warn(`[envios.service] Envío ${envio.id} persistido localmente. Firestore pendiente:`, errorFirestore);

      envio.sincronizadoFirestore = false;
      envio.errorSincronizacion = errorFirestore;
      put<EnvioDespacho>(COLECCION_LOCAL as any, envio);
    }
  }

  return { envio, guardadoEnFirestore, errorFirestore };
}

/**
 * 1. GENERACIÓN DE ENVÍO DESDE UNA VENTA REAL
 * Reutiliza los identificadores existentes de la venta, cliente, almacén y productos.
 * Garantiza idempotencia: si ya existe un envío para la venta, no crea otro.
 */
export async function crearEnvioDesdeVenta(
  venta: Venta,
  usuarioActual?: { uid: string; nombre?: string; email?: string },
  opciones?: { direccionPersonalizada?: string; notas?: string }
): Promise<{ envio: EnvioDespacho; esNuevo: boolean; guardadoEnFirestore: boolean }> {
  const envioId = generarEnvioId('venta', venta.id);

  // Verificación de idempotencia
  const existente = buscarEnvioPorOperacion('venta', venta.id);
  if (existente) {
    return { envio: existente, esNuevo: false, guardadoEnFirestore: Boolean(existente.sincronizadoFirestore) };
  }

  // Obtener datos reales de entidades existentes
  const clientes = getAll<Cliente>('clientes');
  const almacenes = getAll<Almacen>('almacenes');
  const productos = getAll<Producto>('productos');

  const cli = clientes.find((c) => c.id === venta.clienteId);
  const alm = almacenes.find((a) => a.id === venta.almacenId);

  const direccionDestino = opciones?.direccionPersonalizada || cli?.direccion || 'Dirección no registrada';
  const origenNombre = alm?.nombre || 'Almacén Central Linced';
  const origenDireccion = alm?.ubicacion || '';
  const origenCoordenadas = alm?.coordenadas || (alm?.lat && alm?.lng ? { lat: alm.lat, lng: alm.lng } : undefined);
  const destinoCoordenadas = cli?.coordenadas;

  // Resumen e ítems reales
  const items: LineaEnvio[] = venta.items.map((it) => {
    const prod = productos.find((p) => p.id === it.productoId);
    return {
      productoId: it.productoId,
      nombre: prod?.nombre || 'Producto',
      cantidad: it.cantidad,
      unidad: prod?.unidad || 'und',
    };
  });

  const itemsResumen = items.map((i) => `${i.cantidad} ${i.unidad || 'u.'} de ${i.nombre}`).join(', ');

  const estimacion = calcularTiempoEstimadoLlegada(origenCoordenadas, destinoCoordenadas);

  const eventoInicial: EventoEnvio = {
    id: `EV-${Date.now().toString(36)}-1`,
    fecha: nowIso(),
    estado: 'pendiente',
    usuarioUid: usuarioActual?.uid,
    usuarioNombre: usuarioActual?.nombre,
    usuarioEmail: usuarioActual?.email,
    nota: `Solicitud de envío generada a partir de la Venta ${venta.numero}. Comprobante: ${venta.tipoComprobante.toUpperCase()}.`,
  };

  const nuevoEnvio: EnvioDespacho = {
    id: envioId,
    tipoOrigen: 'venta',
    referenciaOrigenId: venta.id,
    numeroOperacion: venta.numero,
    comprobanteRef: venta.comprobanteId,
    clienteId: venta.clienteId,
    clienteNombre: cli?.nombre || 'Cliente',
    almacenOrigenId: venta.almacenId,
    origenNombre,
    origenDireccion,
    origenCoordenadas,
    destinoNombre: cli?.nombre,
    destinoDireccion: direccionDestino,
    destinoCoordenadas,
    distanciaEstimadaKm: estimacion.distanciaKm,
    fechaEstimadaLlegada: estimacion.fechaEstimadaIso,
    itemsResumen,
    items,
    estado: 'pendiente',
    fechaCreacion: nowIso(),
    notasEntrega: opciones?.notas,
    historialEventos: [eventoInicial],
    sincronizadoFirestore: false,
  };

  const resultado = await guardarEnvio(nuevoEnvio, usuarioActual);
  audit('Generación de envío', 'Logística', `Envío ${envioId} generado para venta ${venta.numero}`);

  return { envio: resultado.envio, esNuevo: true, guardadoEnFirestore: resultado.guardadoEnFirestore };
}

/**
 * 2. GENERACIÓN DE ENVÍO DESDE UNA TRANSFERENCIA REAL ENTRE ALMACENES
 * Reutiliza almacén origen, almacén destino y cantidades reales de la transferencia.
 * No duplica movimientos de stock ni crea transferencias ficticias.
 */
export async function crearEnvioDesdeTransferencia(
  params: {
    docTransferencia: string;
    productoId: string;
    origenAlmacenId: string;
    destinoAlmacenId: string;
    cantidad: number;
    motivo: string;
  },
  usuarioActual?: { uid: string; nombre?: string; email?: string }
): Promise<{ envio: EnvioDespacho; esNuevo: boolean; guardadoEnFirestore: boolean }> {
  const { docTransferencia, productoId, origenAlmacenId, destinoAlmacenId, cantidad, motivo } = params;
  const envioId = generarEnvioId('transferencia', docTransferencia);

  // Verificación de idempotencia
  const existente = buscarEnvioPorOperacion('transferencia', docTransferencia);
  if (existente) {
    return { envio: existente, esNuevo: false, guardadoEnFirestore: Boolean(existente.sincronizadoFirestore) };
  }

  const almacenes = getAll<Almacen>('almacenes');
  const productos = getAll<Producto>('productos');

  const almOrigen = almacenes.find((a) => a.id === origenAlmacenId);
  const almDestino = almacenes.find((a) => a.id === destinoAlmacenId);
  const prod = productos.find((p) => p.id === productoId);

  const origenCoordenadas = almOrigen?.coordenadas || (almOrigen?.lat && almOrigen?.lng ? { lat: almOrigen.lat, lng: almOrigen.lng } : undefined);
  const destinoCoordenadas = almDestino?.coordenadas || (almDestino?.lat && almDestino?.lng ? { lat: almDestino.lat, lng: almDestino.lng } : undefined);

  const estimacion = calcularTiempoEstimadoLlegada(origenCoordenadas, destinoCoordenadas);

  const item: LineaEnvio = {
    productoId,
    nombre: prod?.nombre || 'Producto transferido',
    cantidad,
    unidad: prod?.unidad || 'und',
  };

  const eventoInicial: EventoEnvio = {
    id: `EV-${Date.now().toString(36)}-1`,
    fecha: nowIso(),
    estado: 'pendiente',
    usuarioUid: usuarioActual?.uid,
    usuarioNombre: usuarioActual?.nombre,
    usuarioEmail: usuarioActual?.email,
    nota: `Solicitud de transporte entre almacenes por transferencia ${docTransferencia}. Motivo: ${motivo}`,
  };

  const nuevoEnvio: EnvioDespacho = {
    id: envioId,
    tipoOrigen: 'transferencia',
    referenciaOrigenId: docTransferencia,
    numeroOperacion: docTransferencia,
    almacenOrigenId: origenAlmacenId,
    origenNombre: almOrigen?.nombre || 'Almacén Origen',
    origenDireccion: almOrigen?.ubicacion || '',
    origenCoordenadas,
    almacenDestinoId: destinoAlmacenId,
    destinoNombre: almDestino?.nombre || 'Almacén Destino',
    destinoDireccion: almDestino?.ubicacion || 'Dirección de almacén de destino',
    destinoCoordenadas,
    distanciaEstimadaKm: estimacion.distanciaKm,
    fechaEstimadaLlegada: estimacion.fechaEstimadaIso,
    itemsResumen: `${cantidad} ${prod?.unidad || 'u.'} de ${prod?.nombre || 'producto'}`,
    items: [item],
    estado: 'pendiente',
    fechaCreacion: nowIso(),
    notasEntrega: `Transferencia interna: ${motivo}`,
    historialEventos: [eventoInicial],
    sincronizadoFirestore: false,
  };

  const resultado = await guardarEnvio(nuevoEnvio, usuarioActual);
  audit('Generación de envío', 'Logística', `Envío ${envioId} generado para transferencia ${docTransferencia}`);

  return { envio: resultado.envio, esNuevo: true, guardadoEnFirestore: resultado.guardadoEnFirestore };
}

/**
 * 3. VALIDACIÓN Y TRANSICIÓN DE ESTADOS DE ENVÍO
 * Transiciones válidas:
 * - pendiente -> preparado (con asignación opcional de conductor/vehículo)
 * - preparado -> en_transito (registra fechaSalida)
 * - en_transito -> entregado (registra fechaEntrega)
 * - pendiente | preparado | en_transito -> cancelado
 * Cualquier otra transición se rechaza para conservar la coherencia y trazabilidad.
 */
export async function actualizarEstadoEnvio(
  envioId: string,
  nuevoEstadoRaw: EstadoEnvio,
  usuarioActual: { uid: string; nombre?: string; email?: string; rol?: string },
  datosAdicionales?: {
    notas?: string;
    conductorUid?: string;
    conductorNombre?: string;
    vehiculoId?: string;
    vehiculoPlaca?: string;
  }
): Promise<EnvioDespacho> {
  const envio = await recuperarEnvio(envioId);
  if (!envio) {
    throw new Error(`El envío ${envioId} no fue encontrado en los registros locales ni en Firestore.`);
  }

  const estadoActual = normalizarEstadoEnvio(envio.estado);
  const nuevoEstado = normalizarEstadoEnvio(nuevoEstadoRaw);

  // Verificación estricta de seguridad: Solo el conductor asignado puede iniciar o actualizar su despacho
  const esConductor = usuarioActual.rol === 'conductor' || usuarioActual.rol === 'chofer';
  if (esConductor) {
    const userUid = usuarioActual.uid;
    const userEmail = usuarioActual.email?.toLowerCase().trim();
    const condUid = envio.conductorUid;
    const condEmail = envio.conductorEmail?.toLowerCase().trim();
    const esAsignado = (condUid && condUid === userUid) || (userEmail && condEmail && userEmail === condEmail);

    if (!esAsignado) {
      throw new Error(
        `Operación denegada: Este despacho está asignado a otro conductor (${envio.conductorNombre || 'otro usuario'}). Solo el conductor asignado puede gestionar este envío.`
      );
    }
  }

  if (estadoActual === nuevoEstado) {
    return envio;
  }

  // Validaciones estrictas de flujo
  if (estadoActual === 'entregado') {
    throw new Error('No se puede modificar un envío que ya fue entregado.');
  }
  if (estadoActual === 'cancelado') {
    throw new Error('No se puede modificar un envío que ha sido cancelado.');
  }

  // Matriz de transiciones permitidas (compatible con reglas de Firestore)
  const transicionValida =
    (estadoActual === 'pendiente' && (nuevoEstado === 'preparado' || nuevoEstado === 'en_transito' || nuevoEstado === 'cancelado')) ||
    (estadoActual === 'preparado' && (nuevoEstado === 'en_transito' || nuevoEstado === 'cancelado')) ||
    (estadoActual === 'en_transito' && (nuevoEstado === 'entregado' || nuevoEstado === 'cancelado'));

  if (!transicionValida) {
    throw new Error(
      `Transición de estado no permitida: no es posible pasar de «${estadoActual}» a «${nuevoEstado}».`
    );
  }

  // Actualización de campos según estado
  const ahora = nowIso();
  envio.estado = nuevoEstado;
  envio.fechaActualizacion = ahora;

  // Payload específico para Firestore respetando affectedKeys en firestore.rules
  const updatePayload: Record<string, any> = {
    estado: nuevoEstado,
    fechaActualizacion: ahora,
  };

  if (nuevoEstado === 'preparado') {
    envio.fechaAsignacion = ahora;
    updatePayload.fechaAsignacion = ahora;
    if (datosAdicionales?.conductorUid) envio.conductorUid = datosAdicionales.conductorUid;
    if (datosAdicionales?.conductorNombre) envio.conductorNombre = datosAdicionales.conductorNombre;
    if (datosAdicionales?.vehiculoId) envio.vehiculoId = datosAdicionales.vehiculoId;
    if (datosAdicionales?.vehiculoPlaca) envio.vehiculoPlaca = datosAdicionales.vehiculoPlaca;
  } else if (nuevoEstado === 'en_transito') {
    envio.fechaSalida = ahora;
    updatePayload.fechaSalida = ahora;
    // Si no tenía fecha estimada, recalcular
    if (!envio.fechaEstimadaLlegada && envio.origenCoordenadas && envio.destinoCoordenadas) {
      const est = calcularTiempoEstimadoLlegada(envio.origenCoordenadas, envio.destinoCoordenadas, ahora);
      envio.fechaEstimadaLlegada = est.fechaEstimadaIso;
      updatePayload.fechaEstimadaLlegada = est.fechaEstimadaIso;
    } else if (envio.fechaEstimadaLlegada) {
      updatePayload.fechaEstimadaLlegada = envio.fechaEstimadaLlegada;
    }
  } else if (nuevoEstado === 'entregado') {
    envio.fechaEntrega = ahora;
    updatePayload.fechaEntrega = ahora;
    if (datosAdicionales?.notas) {
      envio.notasEntrega = datosAdicionales.notas;
      updatePayload.notasEntrega = datosAdicionales.notas;
    }
  }

  if (datosAdicionales?.notas) {
    envio.notasEntrega = datosAdicionales.notas;
    updatePayload.notasEntrega = datosAdicionales.notas;
  }

  // Registro de evento para trazabilidad cronológica
  const evento: EventoEnvio = {
    id: `EV-${Date.now().toString(36)}-${(envio.historialEventos?.length || 0) + 1}`,
    fecha: ahora,
    estado: nuevoEstado,
    usuarioUid: usuarioActual.uid,
    usuarioNombre: usuarioActual.nombre,
    usuarioEmail: usuarioActual.email,
    nota: datosAdicionales?.notas || `Cambio de estado a «${nuevoEstado}» por ${usuarioActual.nombre || usuarioActual.email || 'usuario autorizado'}.`,
  };

  envio.historialEventos = [...(envio.historialEventos || []), evento];
  updatePayload.historialEventos = envio.historialEventos;

  // Persistir en Firestore respetando reglas RBAC
  if (db) {
    try {
      const docRef = doc(db, COLECCION_FIRESTORE, envio.id);
      if (esConductor) {
        await updateDoc(docRef, limpiarParaFirestore(updatePayload));
      } else {
        await setDoc(docRef, limpiarParaFirestore({ ...envio, ...updatePayload }), { merge: true });
      }
      envio.sincronizadoFirestore = true;
      envio.errorSincronizacion = undefined;
    } catch (err: any) {
      console.warn('[envios.service] Error persistiendo estado en Firestore:', err?.message);
      try {
        const docRef = doc(db, COLECCION_FIRESTORE, envio.id);
        await updateDoc(docRef, limpiarParaFirestore(updatePayload));
        envio.sincronizadoFirestore = true;
        envio.errorSincronizacion = undefined;
      } catch (fallbackErr: any) {
        console.warn('[envios.service] Fallback Firestore falló:', fallbackErr?.message);
        envio.sincronizadoFirestore = false;
        envio.errorSincronizacion = fallbackErr?.message;
      }
    }
  }

  // Actualizar store local de forma síncrona inmutable
  put<EnvioDespacho>(COLECCION_LOCAL as any, envio);

  // Sincronizar estado de la venta asociada a 'en_ruta'
  if (nuevoEstado === 'en_transito' && envio.tipoOrigen === 'venta') {
    const refVenta = envio.ventaId || envio.referenciaOrigenId;
    const ventas = getAll<Venta>('ventas');
    const v = ventas.find((x) => x.id === refVenta || x.numero === envio.numeroOperacion);
    if (v && v.estadoEntrega !== 'entregada') {
      put<Venta>('ventas', { ...v, estadoEntrega: 'en_ruta', envioId: envio.id });
    }
    if (db) {
      const ventaDocId = v?.id || refVenta;
      try {
        await updateDoc(doc(db, 'ventas', ventaDocId), {
          estadoEntrega: 'en_ruta',
          estadoLogistico: 'en_ruta',
          envioId: envio.id,
          fechaActualizacion: ahora,
        });
      } catch (vErr) {
        console.warn('[envios.service] Aviso al sincronizar venta a en_ruta en Firestore:', vErr);
      }
    }
  }

  // Poner el vehículo en ruta si está asignado
  if (nuevoEstado === 'en_transito' && envio.vehiculoId) {
    void cambiarEstadoVehiculo(envio.vehiculoId, 'en_ruta').catch((err) => {
      console.warn('[envios.service] Error actualizando vehículo a en_ruta:', err);
    });
  }

  audit('Estado de envío actualizado', 'Logística', `${envio.id} pasó a ${nuevoEstado} (${usuarioActual.email || usuarioActual.uid})`);

  return envio;
}

/**
 * 4. ASIGNACIÓN DE CONDUCTOR Y VEHÍCULO
 */
export async function asignarConductorYVehiculo(
  envioId: string,
  datos: {
    conductorUid: string;
    conductorNombre: string;
    conductorEmail?: string;
    vehiculoId: string;
    vehiculoPlaca: string;
    vehiculoMarca?: string;
  },
  usuarioActual: { uid: string; nombre?: string; email?: string }
): Promise<EnvioDespacho> {
  const envio = await recuperarEnvio(envioId);
  if (!envio) {
    throw new Error(`El envío ${envioId} no fue encontrado en los registros locales ni en Firestore.`);
  }

  const estadoActual = normalizarEstadoEnvio(envio.estado);
  if (estadoActual === 'entregado' || estadoActual === 'cancelado') {
    throw new Error(`No se puede reasignar un envío en estado ${estadoActual}.`);
  }

  let realConductorUid = datos.conductorUid;
  // Si datos.conductorUid proviene de un id de catálogo o no coincide, intentar resolver el UID real de Firebase Auth por correo
  if (datos.conductorEmail && db) {
    try {
      const snapUsers = await getDocs(collection(db, 'usuarios'));
      snapUsers.forEach((d) => {
        const u = d.data() as PerfilUsuario;
        if (u.email?.toLowerCase().trim() === datos.conductorEmail?.toLowerCase().trim()) {
          realConductorUid = d.id;
        }
      });
    } catch {
      // Ignorar fallo de resolución complementaria
    }
  }

  const ahora = nowIso();
  envio.conductorUid = realConductorUid;
  envio.conductorNombre = datos.conductorNombre;
  envio.conductorEmail = datos.conductorEmail;
  envio.vehiculoId = datos.vehiculoId;
  envio.vehiculoPlaca = datos.vehiculoPlaca;
  envio.vehiculoMarca = datos.vehiculoMarca;
  envio.fechaAsignacion = ahora;

  // Si estaba pendiente, avanza a preparado automáticamente
  if (estadoActual === 'pendiente') {
    envio.estado = 'preparado';
  }

  const evento: EventoEnvio = {
    id: `EV-${Date.now().toString(36)}-${(envio.historialEventos?.length || 0) + 1}`,
    fecha: ahora,
    estado: envio.estado,
    usuarioUid: usuarioActual.uid,
    usuarioNombre: usuarioActual.nombre,
    usuarioEmail: usuarioActual.email,
    nota: `Asignado conductor ${datos.conductorNombre} y vehículo placa ${datos.vehiculoPlaca}.`,
  };

  envio.historialEventos = [...(envio.historialEventos || []), evento];

  await guardarEnvio(envio, usuarioActual);
  audit('Asignación logística', 'Logística', `${envio.id}: Conductor ${datos.conductorNombre}, Vehículo ${datos.vehiculoPlaca}`);

  return envio;
}

/**
 * 5. SUSCRIPCIÓN EN TIEMPO REAL A ENVÍOS
 * Se suscribe a Cloud Firestore (/envios) si está disponible,
 * y combina con los datos locales para soportar modo offline.
 * Si se especifica filtroConductorUid, consulta por UID/correo para satisfacer
 * las reglas de seguridad de Firestore (evitando errores de "Missing or insufficient permissions").
 */
export function suscribirEnvios(
  callback: (envios: EnvioDespacho[]) => void,
  filtroConductorUid?: string,
  filtroConductorEmail?: string
): () => void {
  let desuscribirFirestore: (() => void) | null = null;
  let desuscribirFirestoreEmail: (() => void) | null = null;

  const emitirCombinado = (remotos: EnvioDespacho[] = []) => {
    const locales = obtenerEnviosLocales();
    const mapa = new Map<string, EnvioDespacho>();

    // Cargar locales primero
    locales.forEach((e) => mapa.set(e.id, { ...e, estado: normalizarEstadoEnvio(e.estado) }));

    // Sobrescribir con remotos (más recientes de Firestore)
    remotos.forEach((e) => mapa.set(e.id, { ...e, estado: normalizarEstadoEnvio(e.estado), sincronizadoFirestore: true }));

    let lista = Array.from(mapa.values());
    if (filtroConductorUid) {
      const emailNorm = filtroConductorEmail?.toLowerCase().trim();
      lista = lista.filter(
        (e) =>
          e.conductorUid === filtroConductorUid ||
          (emailNorm && e.conductorEmail?.toLowerCase().trim() === emailNorm)
      );
    }

    // Ordenar descendente por fecha de creación
    lista.sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime());
    callback(lista);
  };

  // Emitir inmediatamente con lo que hay localmente
  emitirCombinado([]);

  // Suscribir a Firestore si hay conexión
  if (db) {
    try {
      const colRef = collection(db, COLECCION_FIRESTORE);

      if (filtroConductorUid) {
        // Modo Conductor: Consulta filtrada por conductorUid para cumplir con las reglas de seguridad
        const remotosPorUid = new Map<string, EnvioDespacho>();

        const actualizarRemotos = () => {
          emitirCombinado(Array.from(remotosPorUid.values()));
        };

        const qUid = query(colRef, where('conductorUid', '==', filtroConductorUid));
        desuscribirFirestore = onSnapshot(
          qUid,
          (snap: any) => {
            snap.forEach((docSnap: any) => {
              const data = docSnap.data() as EnvioDespacho;
              const envioNormalizado: EnvioDespacho = {
                ...data,
                id: docSnap.id,
                estado: normalizarEstadoEnvio(data.estado),
                sincronizadoFirestore: true,
              };
              remotosPorUid.set(docSnap.id, envioNormalizado);
              put<EnvioDespacho>(COLECCION_LOCAL as any, envioNormalizado);
            });
            actualizarRemotos();
          },
          (err: any) => {
            console.warn('[envios.service] Error en listener Firestore /envios por UID:', err?.message);
            actualizarRemotos();
          }
        );

        if (filtroConductorEmail) {
          const qEmail = query(colRef, where('conductorEmail', '==', filtroConductorEmail.toLowerCase().trim()));
          desuscribirFirestoreEmail = onSnapshot(
            qEmail,
            (snap: any) => {
              snap.forEach((docSnap: any) => {
                const data = docSnap.data() as EnvioDespacho;
                const envioNormalizado: EnvioDespacho = {
                  ...data,
                  id: docSnap.id,
                  estado: normalizarEstadoEnvio(data.estado),
                  sincronizadoFirestore: true,
                };
                remotosPorUid.set(docSnap.id, envioNormalizado);
                put<EnvioDespacho>(COLECCION_LOCAL as any, envioNormalizado);
              });
              actualizarRemotos();
            },
            () => {}
          );
        }
      } else {
        // Modo Torre de Control / Administrador: colección global
        desuscribirFirestore = onSnapshot(
          colRef,
          (snap) => {
            const remotos: EnvioDespacho[] = [];
            snap.forEach((docSnap) => {
              const data = docSnap.data() as EnvioDespacho;
              const envioNormalizado: EnvioDespacho = {
                ...data,
                id: docSnap.id,
                estado: normalizarEstadoEnvio(data.estado),
                sincronizadoFirestore: true,
              };
              remotos.push(envioNormalizado);
              put<EnvioDespacho>(COLECCION_LOCAL as any, envioNormalizado);
            });
            emitirCombinado(remotos);
          },
          (err) => {
            console.warn('[envios.service] Error en listener Firestore /envios:', err?.message);
            emitirCombinado([]);
          }
        );
      }
    } catch (err) {
      console.warn('[envios.service] No se pudo inicializar listener de Firestore:', err);
      emitirCombinado([]);
    }
  }

  return () => {
    if (desuscribirFirestore) desuscribirFirestore();
    if (desuscribirFirestoreEmail) desuscribirFirestoreEmail();
  };
}

/**
 * 6. SINCRONIZACIÓN DE ENVÍOS PENDIENTES
 * Intenta subir a Firestore los envíos creados offline o pendientes de sincronización.
 */
export async function sincronizarEnviosPendientes(): Promise<{
  sincronizados: number;
  fallidos: number;
}> {
  if (!db) return { sincronizados: 0, fallidos: 0 };
  const locales = obtenerEnviosLocales();
  const pendientes = locales.filter((e) => !e.sincronizadoFirestore);

  let sincronizados = 0;
  let fallidos = 0;

  for (const e of pendientes) {
    try {
      const docRef = doc(db, COLECCION_FIRESTORE, e.id);
      const payload: any = { ...e };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
      });
      await setDoc(docRef, payload, { merge: true });
      e.sincronizadoFirestore = true;
      e.errorSincronizacion = undefined;
      put<EnvioDespacho>(COLECCION_LOCAL as any, e);
      sincronizados++;
    } catch (err) {
      fallidos++;
    }
  }

  return { sincronizados, fallidos };
}

export interface DatosCierreEntrega {
  fechaEntrega?: string;
  receptorNombre: string;
  receptorDocumento?: string;
  notas?: string;
  conformidad?: boolean;
}

export interface ResultadoCierreEntrega {
  envio: EnvioDespacho;
  yaEntregado: boolean;
  comprobanteVinculado?: string;
  mensaje: string;
}

/**
 * =========================================================================
 * FASE 6: CIERRE FORMAL DE ENTREGAS VINCULADAS A VENTAS Y TRANSFERENCIAS
 * =========================================================================
 * - Idempotencia estricta: Si el envío ya fue cerrado, no duplica eventos ni altera nada.
 * - Registro con marca temporal ISO válida (nowIso o fecha personalizada).
 * - Vinculación explícita con el comprobante de venta o número de transferencia.
 * - Trazabilidad y auditoría completa del usuario responsable.
 * - Liberación automática del vehículo asignado a estado 'disponible'.
 * - GARANTÍA DE NO DUPLICIDAD: NO descuenta ni incrementa inventario, NO genera
 *   nuevos comprobantes fiscales y NO altera el kardex (el stock ya fue deducido
 *   al confirmar la venta original en el módulo comercial).
 */
export async function cerrarEntregaEnvio(
  envioId: string,
  datos: DatosCierreEntrega,
  usuarioActual: { uid: string; nombre?: string; email?: string; rol?: string }
): Promise<ResultadoCierreEntrega> {
  const envio = await recuperarEnvio(envioId);
  if (!envio) {
    throw new Error(`El envío con código ${envioId} no fue encontrado en los registros locales ni en Firestore.`);
  }

  const esConductor = usuarioActual.rol === 'conductor' || usuarioActual.rol === 'chofer';
  if (esConductor) {
    const userUid = usuarioActual.uid;
    const userEmail = usuarioActual.email?.toLowerCase().trim();
    const condUid = envio.conductorUid;
    const condEmail = envio.conductorEmail?.toLowerCase().trim();
    const esAsignado = (condUid && condUid === userUid) || (userEmail && condEmail && userEmail === condEmail);

    if (!esAsignado) {
      throw new Error(
        `Operación denegada: Este despacho está asignado a otro conductor (${envio.conductorNombre || 'otro usuario'}). Solo el conductor asignado puede cerrar esta entrega.`
      );
    }
  }

  const stActual = normalizarEstadoEnvio(envio.estado);

  // 1. Tratamiento idempotente: si ya está entregado, no duplicar eventos ni comprobantes
  if (stActual === 'entregado') {
    return {
      envio,
      yaEntregado: true,
      comprobanteVinculado: envio.comprobanteRef,
      mensaje: `El envío ${envio.id} ya se encontraba formalmente entregado el ${envio.fechaEntrega}. Registro protegido contra duplicados.`,
    };
  }

  // 2. Validación de estado: solo se puede cerrar un envío que haya estado en tránsito (o preparado)
  if (stActual === 'cancelado') {
    throw new Error(`No es posible cerrar la entrega de un envío cancelado.`);
  }
  if (stActual === 'pendiente') {
    throw new Error(`El envío aún no ha sido asignado ni preparado para salida.`);
  }

  const ahora = datos.fechaEntrega || nowIso();

  // 3. Vinculación con operación comercial o de inventario y comprobante existente
  let comprobanteRef = envio.comprobanteRef;
  if (envio.tipoOrigen === 'venta') {
    const refVenta = envio.ventaId || envio.referenciaOrigenId;
    const ventas = getAll<Venta>('ventas');
    const ventaOrigen = ventas.find((v) => v.id === refVenta || v.numero === envio.numeroOperacion);
    if (ventaOrigen) {
      const comprobantes = getAll<Comprobante>('comprobantes');
      const comp = comprobantes.find((c) => c.ventaId === ventaOrigen.id || c.id === ventaOrigen.comprobanteId);
      if (comp) {
        comprobanteRef = `${comp.tipo.toUpperCase()} ${comp.serie}-${comp.numero}`;
      } else if (ventaOrigen.tipoComprobante) {
        comprobanteRef = `${ventaOrigen.tipoComprobante.toUpperCase()} ${ventaOrigen.numero}`;
      }
    }
  }

  // 4. Actualización de campos de entrega
  envio.estado = 'entregado';
  envio.fechaEntrega = ahora;
  envio.fechaActualizacion = ahora;
  if (comprobanteRef) {
    envio.comprobanteRef = comprobanteRef;
  }

  const notaCierre = `Entrega finalizada satisfactoriamente. Receptor: ${datos.receptorNombre.trim()}${
    datos.receptorDocumento ? ` (Doc: ${datos.receptorDocumento.trim()})` : ''
  }.${datos.notas ? ` Observaciones: ${datos.notas.trim()}` : ''}`;

  envio.notasEntrega = notaCierre;

  // 5. Evento de trazabilidad
  const evento: EventoEnvio = {
    id: `EV-${Date.now().toString(36)}-${(envio.historialEventos?.length || 0) + 1}`,
    fecha: ahora,
    estado: 'entregado',
    usuarioUid: usuarioActual.uid,
    usuarioNombre: usuarioActual.nombre || usuarioActual.email || 'Usuario Logístico',
    usuarioEmail: usuarioActual.email,
    nota: notaCierre,
  };

  envio.historialEventos = [...(envio.historialEventos || []), evento];

  // 6. Persistencia en local y Firestore del envío respetando reglas RBAC
  const updatePayload: Record<string, any> = {
    estado: 'entregado',
    fechaEntrega: ahora,
    notasEntrega: notaCierre,
    receptorNombre: datos.receptorNombre.trim(),
    receptorDocumento: datos.receptorDocumento ? datos.receptorDocumento.trim() : undefined,
    comprobanteRef: comprobanteRef || undefined,
    historialEventos: envio.historialEventos,
    fechaActualizacion: ahora,
  };

  if (db) {
    try {
      const docRef = doc(db, COLECCION_FIRESTORE, envio.id);
      if (esConductor) {
        await updateDoc(docRef, limpiarParaFirestore(updatePayload));
      } else {
        await setDoc(docRef, limpiarParaFirestore({ ...envio, ...updatePayload }), { merge: true });
      }
      envio.sincronizadoFirestore = true;
    } catch (err: any) {
      console.warn('[envios.service] Error cerrando entrega en Firestore:', err?.message);
      try {
        const docRef = doc(db, COLECCION_FIRESTORE, envio.id);
        await updateDoc(docRef, limpiarParaFirestore(updatePayload));
        envio.sincronizadoFirestore = true;
      } catch (fallbackErr: any) {
        envio.sincronizadoFirestore = false;
        envio.errorSincronizacion = fallbackErr?.message;
      }
    }
  }

  put<EnvioDespacho>(COLECCION_LOCAL as any, envio);

  // 6.b Actualización reactiva y persistente de la venta asociada (sin alterar inventario/kardex)
  if (envio.tipoOrigen === 'venta') {
    const refVenta = envio.ventaId || envio.referenciaOrigenId;
    const ventas = getAll<Venta>('ventas');
    const ventaOrigen = ventas.find((v) => v.id === refVenta || v.numero === envio.numeroOperacion);
    if (ventaOrigen) {
      const ventaActualizada: Venta = {
        ...ventaOrigen,
        estadoEntrega: 'entregada',
        fechaEntrega: ahora,
        envioId: envio.id,
      };
      put<Venta>('ventas', ventaActualizada);

      if (db) {
        try {
          const ventaRef = doc(db, 'ventas', ventaOrigen.id);
          await updateDoc(ventaRef, {
            estadoEntrega: 'entregada',
            fechaEntrega: ahora,
            envioId: envio.id,
            fechaActualizacion: ahora,
          });
        } catch (vErr) {
          console.warn('[envios.service] No se pudo sincronizar estado de entrega en Firestore /ventas:', vErr);
        }
      }
    }
  }

  // 7. Liberación del vehículo a estado 'disponible' en la flota
  if (envio.vehiculoId) {
    try {
      await cambiarEstadoVehiculo(envio.vehiculoId, 'disponible');
    } catch (vehErr) {
      console.warn('[envios.service] No se pudo liberar estado del vehículo:', vehErr);
    }
  }

  // 8. Auditoría inmutable en el sistema
  audit(
    'Cierre de Entrega Logística',
    'Logística',
    `Envío ${envio.id} entregado a ${datos.receptorNombre}. Operación origen: ${envio.tipoOrigen} ${envio.numeroOperacion || envio.referenciaOrigenId}. Sin alteración de kardex.`
  );

  return {
    envio,
    yaEntregado: false,
    comprobanteVinculado: comprobanteRef,
    mensaje: `Entrega del envío ${envio.id} confirmada y cerrada satisfactoriamente.`,
  };
}
