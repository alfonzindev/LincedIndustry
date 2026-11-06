import { collection, doc, getDoc, getDocs, orderBy, query, setDoc, where } from 'firebase/firestore';
import { db } from '../../core/firebase';
import { audit } from '../../core/store';
import { nowIso } from '../../core/format';
import type { PosicionRecorrido, RecorridoHistorico } from '../../core/types';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';

export const COLECCION_RECORRIDOS = 'historial_recorridos';
export const STORAGE_KEY_CACHE = 'linced_historial_recorridos_cache';

export interface ConductorConHistorial {
  uid: string;
  nombre: string;
  email?: string;
  totalRecorridos: number;
  ultimoRecorrido?: string;
  placasVehiculos: string[];
}

export interface FiltrosConsultaRecorridos {
  conductorUid?: string;
  conductorEmail?: string;
  busqueda?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  estado?: string;
  periodo?: '12h' | '24h' | '48h' | '2d' | '3d' | '4d' | 'todos' | 'personalizado';
  modo?: 'todos' | 'gps_real' | 'simulado';
}

/**
 * Obtiene la lista almacenada en caché local para acceso offline e instantáneo
 */
function obtenerRecorridosCacheLocal(): RecorridoHistorico[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CACHE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[historial-recorridos] Error al leer caché local:', err);
    return [];
  }
}

/**
 * Guarda o actualiza un recorrido en la caché local
 */
function actualizarRecorridoEnCacheLocal(recorrido: RecorridoHistorico): void {
  try {
    const lista = obtenerRecorridosCacheLocal();
    const idx = lista.findIndex((r) => r.id === recorrido.id);
    if (idx >= 0) {
      lista[idx] = recorrido;
    } else {
      lista.unshift(recorrido);
    }
    localStorage.setItem(STORAGE_KEY_CACHE, JSON.stringify(lista));
  } catch (err) {
    console.warn('[historial-recorridos] Error al guardar en caché local:', err);
  }
}

/**
 * Guarda de forma persistente e idempotente un recorrido finalizado en Firestore.
 * Utiliza el identificador estable REC-{envioId} para prevenir duplicados.
 */
export async function guardarRecorridoHistorico(
  recorrido: RecorridoHistorico
): Promise<{ ok: boolean; id: string; error?: string }> {
  if (!recorrido || !recorrido.id) {
    throw new Error('El objeto de recorrido histórico es inválido o no posee un ID estable.');
  }

  // Marcar auditoría y hora de creación si no existen
  const ahora = nowIso();
  const registroFinal: RecorridoHistorico = {
    ...recorrido,
    creadoEn: recorrido.creadoEn || ahora,
    sincronizadoFirestore: false,
  };

  // Guardar primero en caché local para disponibilidad inmediata
  actualizarRecorridoEnCacheLocal(registroFinal);

  // Persistir en Firestore
  if (!db) {
    console.warn('[historial-recorridos] Firebase Firestore no está disponible en este entorno.');
    return {
      ok: true,
      id: registroFinal.id,
      error: 'Firestore no configurado; guardado en almacenamiento local.',
    };
  }

  try {
    const ref = doc(db, COLECCION_RECORRIDOS, registroFinal.id);
    const datosLimpios = limpiarParaFirestore({
      ...registroFinal,
      sincronizadoFirestore: true,
      actualizadoEn: ahora,
    });

    await setDoc(ref, datosLimpios, { merge: true });

    registroFinal.sincronizadoFirestore = true;
    actualizarRecorridoEnCacheLocal(registroFinal);

    audit(
      'guardar',
      'historial_recorridos',
      `Recorrido ${registroFinal.id} (${registroFinal.numeroOperacion}) - Conductor: ${registroFinal.conductorNombre} (${registroFinal.distanciaKm} km)`
    );

    return { ok: true, id: registroFinal.id };
  } catch (err: any) {
    console.error('[historial-recorridos] Error al persistir en Firestore:', err);
    return {
      ok: false,
      id: registroFinal.id,
      error: err.message || 'Error de red o permisos al guardar en Firestore.',
    };
  }
}

/**
 * Consulta los recorridos históricos desde Firestore, aplicando filtros y con respaldo en caché.
 */
export async function consultarRecorridosHistoricos(
  filtros?: FiltrosConsultaRecorridos
): Promise<RecorridoHistorico[]> {
  let recorridos: RecorridoHistorico[] = [];
  let errorFirestore: any = null;

  if (db) {
    try {
      const colRef = collection(db, COLECCION_RECORRIDOS);
      let q;

      if (filtros?.conductorUid && filtros.conductorUid !== 'todos') {
        q = query(colRef, where('conductorUid', '==', filtros.conductorUid));
      } else if (filtros?.conductorEmail) {
        q = query(colRef, where('conductorEmail', '==', filtros.conductorEmail));
      } else {
        q = query(colRef);
      }

      const snap = await getDocs(q);
      snap.forEach((d) => {
        recorridos.push(d.data() as RecorridoHistorico);
      });

      // Actualizar caché con los datos remotos obtenidos
      if (recorridos.length > 0) {
        try {
          const cacheLocal = obtenerRecorridosCacheLocal();
          const mapa = new Map<string, RecorridoHistorico>();
          cacheLocal.forEach((r) => mapa.set(r.id, r));
          recorridos.forEach((r) => mapa.set(r.id, r));
          const unidos = Array.from(mapa.values());
          localStorage.setItem(STORAGE_KEY_CACHE, JSON.stringify(unidos));
        } catch {
          // Ignorar fallo de sincronización de caché local
        }
      }
    } catch (err: any) {
      console.warn('[historial-recorridos] Error consultando Firestore, usando caché local:', err);
      errorFirestore = err;
    }
  }

  // Si no se obtuvieron datos de Firestore o hubo error, usar caché local
  if (recorridos.length === 0) {
    recorridos = obtenerRecorridosCacheLocal();
  }

  // Filtrado en memoria
  if (filtros?.conductorUid && filtros.conductorUid !== 'todos') {
    recorridos = recorridos.filter(
      (r) =>
        r.conductorUid === filtros.conductorUid ||
        (filtros.conductorEmail && (r as any).conductorEmail === filtros.conductorEmail)
    );
  } else if (filtros?.conductorEmail) {
    recorridos = recorridos.filter((r) => (r as any).conductorEmail === filtros.conductorEmail);
  }

  if (filtros?.estado && filtros.estado !== 'todos') {
    recorridos = recorridos.filter((r) => r.estado === filtros.estado);
  }

  // Filtrado por modo de telemetría (GPS Real vs Simulado)
  if (filtros?.modo && filtros.modo !== 'todos') {
    recorridos = recorridos.filter((r) => {
      const modoRec = r.modo || 'simulado';
      return modoRec === filtros.modo;
    });
  }

  // Filtrado rápido por periodo relativo (12h, 24h, 48h, etc.)
  if (filtros?.periodo && filtros.periodo !== 'todos' && filtros.periodo !== 'personalizado') {
    const ahoraMs = Date.now();
    let limiteHoras = 24;
    if (filtros.periodo === '12h') limiteHoras = 12;
    else if (filtros.periodo === '24h') limiteHoras = 24;
    else if (filtros.periodo === '48h' || filtros.periodo === '2d') limiteHoras = 48;
    else if (filtros.periodo === '3d') limiteHoras = 72;
    else if (filtros.periodo === '4d') limiteHoras = 96;

    const corteMs = ahoraMs - limiteHoras * 3600 * 1000;
    recorridos = recorridos.filter((r) => {
      const f = new Date(r.fechaFin || r.fechaInicio || r.creadoEn).getTime();
      return f >= corteMs;
    });
  }

  if (filtros?.fechaDesde) {
    const dDesde = new Date(filtros.fechaDesde).getTime();
    recorridos = recorridos.filter((r) => {
      const f = new Date(r.fechaFin || r.fechaInicio || r.creadoEn).getTime();
      return f >= dDesde;
    });
  }

  if (filtros?.fechaHasta) {
    const dHasta = new Date(filtros.fechaHasta).getTime() + 86400000; // Final del día
    recorridos = recorridos.filter((r) => {
      const f = new Date(r.fechaFin || r.fechaInicio || r.creadoEn).getTime();
      return f <= dHasta;
    });
  }

  if (filtros?.busqueda && filtros.busqueda.trim() !== '') {
    const b = filtros.busqueda.toLowerCase().trim();
    recorridos = recorridos.filter(
      (r) =>
        r.numeroOperacion?.toLowerCase().includes(b) ||
        r.codigoEnvio?.toLowerCase().includes(b) ||
        r.conductorNombre?.toLowerCase().includes(b) ||
        r.vehiculoPlaca?.toLowerCase().includes(b) ||
        r.destinoNombre?.toLowerCase().includes(b) ||
        r.origenNombre?.toLowerCase().includes(b) ||
        r.destinoDireccion?.toLowerCase().includes(b) ||
        r.receptorNombre?.toLowerCase().includes(b)
    );
  }

  // Ordenar cronológicamente descendente (los más recientes primero)
  recorridos.sort((a, b) => {
    const tA = new Date(a.fechaFin || a.fechaEntrega || a.fechaInicio || a.creadoEn).getTime();
    const tB = new Date(b.fechaFin || b.fechaEntrega || b.fechaInicio || b.creadoEn).getTime();
    return tB - tA;
  });

  return recorridos;
}

/**
 * Obtiene la lista de conductores que tienen al menos un recorrido registrado en Firestore.
 * Esto garantiza que el modal de selección no muestre conductores sin viajes históricos.
 */
export async function obtenerConductoresConHistorial(): Promise<ConductorConHistorial[]> {
  const todosLosRecorridos = await consultarRecorridosHistoricos();
  const mapa = new Map<string, ConductorConHistorial>();

  for (const r of todosLosRecorridos) {
    if (!r.conductorUid) continue;

    const existente = mapa.get(r.conductorUid);
    const fechaViaje = r.fechaFin || r.fechaEntrega || r.fechaInicio || r.creadoEn;

    if (!existente) {
      mapa.set(r.conductorUid, {
        uid: r.conductorUid,
        nombre: r.conductorNombre || 'Conductor sin nombre',
        email: r.conductorEmail,
        totalRecorridos: 1,
        ultimoRecorrido: fechaViaje,
        placasVehiculos: r.vehiculoPlaca ? [r.vehiculoPlaca] : [],
      });
    } else {
      existente.totalRecorridos += 1;
      if (
        fechaViaje &&
        (!existente.ultimoRecorrido ||
          new Date(fechaViaje).getTime() > new Date(existente.ultimoRecorrido).getTime())
      ) {
        existente.ultimoRecorrido = fechaViaje;
      }
      if (r.vehiculoPlaca && !existente.placasVehiculos.includes(r.vehiculoPlaca)) {
        existente.placasVehiculos.push(r.vehiculoPlaca);
      }
    }
  }

  const lista = Array.from(mapa.values());
  // Ordenar por cantidad de recorridos y luego alfabéticamente
  lista.sort((a, b) => b.totalRecorridos - a.totalRecorridos || a.nombre.localeCompare(b.nombre));
  return lista;
}

/**
 * Consulta un recorrido histórico específico por su ID estable.
 */
export async function obtenerRecorridoPorId(id: string): Promise<RecorridoHistorico | null> {
  if (!id) return null;

  if (db) {
    try {
      const snap = await getDoc(doc(db, COLECCION_RECORRIDOS, id));
      if (snap.exists()) {
        return snap.data() as RecorridoHistorico;
      }
    } catch (err) {
      console.warn('[historial-recorridos] Error obteniendo recorrido por ID de Firestore:', err);
    }
  }

  const cache = obtenerRecorridosCacheLocal();
  return cache.find((r) => r.id === id) || null;
}
