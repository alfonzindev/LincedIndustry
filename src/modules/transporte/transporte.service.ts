import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from '../../core/firebase';
import { audit, getAll, put, remove } from '../../core/store';
import type { Conductor, EstadoVehiculo, PerfilUsuario, Vehiculo } from '../../core/types';
import { generarIdEstable, limpiarParaFirestore, sincronizarConFirestore, type SyncResult } from '../../core/firestore-sync.service';
import { cargarUsuariosFirestore } from '../administracion/roles.service';

export interface ConductorAsignable {
  uid: string; // UID de usuario o ID de conductor
  id: string;
  codigo?: string;
  nombre: string;
  tipoDocumento?: string;
  numeroDocumento?: string;
  email?: string;
  telefono?: string;
  licencia?: string;
  categoriaLicencia?: string;
  activo: boolean;
  esUsuarioAuth: boolean;
  perfilConductorId?: string;
  origen: 'usuario_auth' | 'catalogo_transporte';
}

/**
 * Suscripción en tiempo real al catálogo de conductores en Cloud Firestore.
 * Sincroniza automáticamente con el almacenamiento local para compatibilidad sin conexión.
 */
export function suscribirConductores(
  onActualizado: (conductores: Conductor[]) => void,
  onError?: (err: Error) => void
): () => void {
  // Inicialización inmediata con datos locales
  const locales = getAll<Conductor>('conductores');
  onActualizado(locales);

  if (!firebaseEnabled || !db) {
    return () => {};
  }

  try {
    const colRef = collection(db, 'conductores');
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const remotos: Conductor[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Conductor;
          remotos.push({
            ...data,
            id: d.id,
            codigo: data.codigo || d.id,
            nombres: data.nombres || '',
            apellidos: data.apellidos || '',
            tipoDocumento: data.tipoDocumento || 'DNI',
            numeroDocumento: data.numeroDocumento || '',
            telefono: data.telefono || '',
            correo: data.correo || '',
            licenciaConducir: data.licenciaConducir || '',
            categoriaLicencia: data.categoriaLicencia || '',
            fechaVencimientoLicencia: data.fechaVencimientoLicencia || '',
            estado: data.estado === 'inactivo' ? 'inactivo' : 'activo',
          });
        });

        // Solo sincronizar si el catálogo ya fue cargado o importado por el usuario
        const catalogosLocales = getAll<Conductor>('conductores');
        if (catalogosLocales.length > 0 && remotos.length > 0) {
          try {
            localStorage.setItem('lincedindustry:conductores', JSON.stringify(remotos));
          } catch {
            // Ignorar límite de almacenamiento local si ocurre
          }
          onActualizado(remotos);
        } else {
          onActualizado(catalogosLocales);
        }
      },
      (error) => {
        console.warn('[TransporteService] Aviso en snapshot de conductores:', error.message);
        if (onError) onError(error);
        // Fallback resiliente a datos locales
        onActualizado(getAll<Conductor>('conductores'));
      }
    );

    return unsubscribe;
  } catch (err: any) {
    console.warn('[TransporteService] Error inicializando listener de conductores:', err.message);
    return () => {};
  }
}

/**
 * Suscripción en tiempo real al catálogo de vehículos en Cloud Firestore.
 */
export function suscribirVehiculos(
  onActualizado: (vehiculos: Vehiculo[]) => void,
  onError?: (err: Error) => void
): () => void {
  const locales = getAll<Vehiculo>('vehiculos');
  onActualizado(locales);

  if (!firebaseEnabled || !db) {
    return () => {};
  }

  try {
    const colRef = collection(db, 'vehiculos');
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const remotos: Vehiculo[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Vehiculo;
          remotos.push({
            ...data,
            id: d.id,
            codigo: data.codigo || d.id,
            placa: (data.placa || '').toUpperCase(),
            marca: data.marca || '',
            capacidadKg: Number(data.capacidadKg) || 0,
            capacidadM3: data.capacidadM3 ? Number(data.capacidadM3) : undefined,
            tipo: data.tipo || 'camion_reparto',
            estado: data.estado || 'disponible',
            activo: data.activo !== false,
          });
        });

        // Solo sincronizar si el catálogo ya fue cargado o importado por el usuario
        const catalogosLocales = getAll<Vehiculo>('vehiculos');
        if (catalogosLocales.length > 0 && remotos.length > 0) {
          try {
            localStorage.setItem('lincedindustry:vehiculos', JSON.stringify(remotos));
          } catch {
            // Ignorar límite de almacenamiento local
          }
          onActualizado(remotos);
        } else {
          onActualizado(catalogosLocales);
        }
      },
      (error) => {
        console.warn('[TransporteService] Aviso en snapshot de vehículos:', error.message);
        if (onError) onError(error);
        onActualizado(getAll<Vehiculo>('vehiculos'));
      }
    );

    return unsubscribe;
  } catch (err: any) {
    console.warn('[TransporteService] Error inicializando listener de vehículos:', err.message);
    return () => {};
  }
}

/**
 * Guarda o actualiza un conductor en almacenamiento local y Cloud Firestore.
 */
export async function guardarConductor(conductor: Conductor): Promise<SyncResult> {
  const idLimpio = conductor.id || generarIdEstable('conductores', conductor.codigo || conductor.numeroDocumento);
  const ahora = new Date().toISOString();
  const conductorNormalizado: Conductor = {
    ...conductor,
    id: idLimpio,
    codigo: conductor.codigo?.trim().toUpperCase() || idLimpio,
    actualizadoEn: ahora,
  };

  put('conductores', conductorNormalizado);
  audit('Registro de Conductor', 'Transporte', `${conductorNormalizado.codigo} - ${conductorNormalizado.nombres} ${conductorNormalizado.apellidos}`);

  return sincronizarConFirestore('conductores', [conductorNormalizado]);
}

/**
 * Guarda o actualiza un vehículo en almacenamiento local y Cloud Firestore.
 */
export async function guardarVehiculo(vehiculo: Vehiculo): Promise<SyncResult> {
  const idLimpio = vehiculo.id || generarIdEstable('vehiculos', vehiculo.codigo || vehiculo.placa);
  const ahora = new Date().toISOString();
  const vehiculoNormalizado: Vehiculo = {
    ...vehiculo,
    id: idLimpio,
    codigo: vehiculo.codigo?.trim().toUpperCase() || idLimpio,
    placa: vehiculo.placa.trim().toUpperCase(),
    actualizadoEn: ahora,
  };

  put('vehiculos', vehiculoNormalizado);
  audit('Registro de Vehículo', 'Transporte', `${vehiculoNormalizado.codigo} - Placa ${vehiculoNormalizado.placa}`);

  return sincronizarConFirestore('vehiculos', [vehiculoNormalizado]);
}

/**
 * Elimina un conductor de Firestore y almacenamiento local.
 */
export async function eliminarConductor(id: string): Promise<void> {
  remove('conductores', id);
  audit('Baja de Conductor', 'Transporte', `ID: ${id}`);

  if (firebaseEnabled && db) {
    try {
      await deleteDoc(doc(db, 'conductores', id));
    } catch (err: any) {
      console.warn('[TransporteService] No se pudo eliminar de Firestore:', err.message);
    }
  }
}

/**
 * Elimina un vehículo de Firestore y almacenamiento local.
 */
export async function eliminarVehiculo(id: string): Promise<void> {
  remove('vehiculos', id);
  audit('Baja de Vehículo', 'Transporte', `ID: ${id}`);

  if (firebaseEnabled && db) {
    try {
      await deleteDoc(doc(db, 'vehiculos', id));
    } catch (err: any) {
      console.warn('[TransporteService] No se pudo eliminar de Firestore:', err.message);
    }
  }
}

/**
 * Cambia el estado operativo de un vehículo (disponible, asignado, en_ruta, mantenimiento, inactivo)
 * y lo sincroniza con Firestore y almacenamiento local.
 */
export async function cambiarEstadoVehiculo(
  id: string,
  nuevoEstado: EstadoVehiculo
): Promise<SyncResult> {
  const vehiculos = getAll<Vehiculo>('vehiculos');
  const target = vehiculos.find((v) => v.id === id);
  if (!target) {
    throw new Error(`Vehículo con ID ${id} no encontrado.`);
  }

  const actualizado: Vehiculo = {
    ...target,
    estado: nuevoEstado,
    activo: nuevoEstado !== 'inactivo',
    actualizadoEn: new Date().toISOString(),
  };

  put('vehiculos', actualizado);
  audit('Cambio de Estado de Vehículo', 'Transporte', `${target.placa} pasó a estado «${nuevoEstado}»`);

  return sincronizarConFirestore('vehiculos', [actualizado]);
}

/**
 * Cambia el estado de un conductor (activo / inactivo)
 * y lo sincroniza con Firestore y almacenamiento local.
 */
export async function cambiarEstadoConductor(
  id: string,
  nuevoEstado: 'activo' | 'inactivo'
): Promise<SyncResult> {
  const conductores = getAll<Conductor>('conductores');
  const target = conductores.find((c) => c.id === id);
  if (!target) {
    throw new Error(`Conductor con ID ${id} no encontrado.`);
  }

  const actualizado: Conductor = {
    ...target,
    estado: nuevoEstado,
    actualizadoEn: new Date().toISOString(),
  };

  put('conductores', actualizado);
  audit(
    'Cambio de Estado de Conductor',
    'Transporte',
    `${target.nombres} ${target.apellidos} (${target.codigo || target.id}) pasó a «${nuevoEstado}»`
  );

  return sincronizarConFirestore('conductores', [actualizado]);
}

/**
 * Vincula explícitamente un perfil del catálogo de Transporte con una cuenta de Firebase Authentication.
 */
export async function vincularConductorAUsuario(
  conductorId: string,
  usuarioUid: string,
  usuarioEmail: string
): Promise<SyncResult> {
  const todos = getAll<Conductor>('conductores');
  const target = todos.find((c) => c.id === conductorId);
  if (!target) {
    throw new Error(`Conductor ${conductorId} no encontrado en el catálogo.`);
  }

  const actualizado: Conductor = {
    ...target,
    usuarioUid,
    usuarioEmail,
    actualizadoEn: new Date().toISOString(),
  };

  put('conductores', actualizado);
  audit(
    'Vinculación de Conductor',
    'Transporte',
    `Conductor ${target.codigo} vinculado a la cuenta ${usuarioEmail} (${usuarioUid})`
  );

  return sincronizarConFirestore('conductores', [actualizado]);
}

/**
 * Obtiene la lista unificada de conductores autorizados para la asignación de envíos.
 *
 * Combina:
 * 1. Usuarios reales de Cloud Firestore (/usuarios) que tienen rol 'conductor' y activo === true.
 * 2. Perfiles del catálogo de Transporte (/conductores) enriquecidos con su vinculación a Auth.
 *
 * Garantiza que cualquier usuario que tenga el rol 'conductor' en el ERP aparezca inmediatamente
 * en el selector, resolviendo la causa raíz del selector vacío.
 */
export async function obtenerConductoresAutorizados(): Promise<ConductorAsignable[]> {
  const mapa = new Map<string, ConductorAsignable>();

  // 1. Obtener perfiles de transporte locales y en caché
  const conductoresCatalogo = getAll<Conductor>('conductores');
  for (const c of conductoresCatalogo) {
    if (c.estado === 'inactivo') continue;
    const key = c.usuarioUid || c.id;
    mapa.set(key, {
      uid: key,
      id: c.id,
      codigo: c.codigo,
      nombre: `${c.nombres} ${c.apellidos}`.trim(),
      tipoDocumento: c.tipoDocumento || 'DNI',
      numeroDocumento: c.numeroDocumento,
      email: (c.correo || c.usuarioEmail || '').trim().toLowerCase(),
      telefono: c.telefono,
      licencia: c.licenciaConducir,
      categoriaLicencia: c.categoriaLicencia,
      activo: true,
      esUsuarioAuth: Boolean(c.usuarioUid),
      perfilConductorId: c.id,
      origen: 'catalogo_transporte',
    });
  }

  // 2. Consultar usuarios reales de Cloud Firestore con rol 'conductor'
  try {
    const usuariosFirestore = await cargarUsuariosFirestore();
    for (const u of usuariosFirestore) {
      if ((u.rol === 'conductor' || (u.rol as string) === 'chofer') && u.activo !== false) {
        const emailNormalizado = (u.email || '').trim().toLowerCase();

        // Buscar si ya existía en el mapa por UID o por email insensitivo
        let claveExistente: string | null = null;
        for (const [k, item] of mapa.entries()) {
          if (k === u.uid || item.uid === u.uid || (item.email && item.email.toLowerCase() === emailNormalizado)) {
            claveExistente = k;
            break;
          }
        }

        if (claveExistente) {
          const existente = mapa.get(claveExistente)!;
          // Si estaba con una clave distinta a u.uid (ej. un id COND-xxx), removerla para evitar selecciones con id no-Auth
          if (claveExistente !== u.uid) {
            mapa.delete(claveExistente);
          }

          const enriquecido: ConductorAsignable = {
            ...existente,
            uid: u.uid, // Siempre el UID oficial de Firebase Auth
            email: u.email || existente.email,
            nombre: u.nombre || existente.nombre,
            esUsuarioAuth: true,
            origen: 'usuario_auth',
          };
          mapa.set(u.uid, enriquecido);
        } else {
          // Usuario con rol 'conductor' que aún no tiene ficha en el catálogo de transporte
          mapa.set(u.uid, {
            uid: u.uid,
            id: u.uid,
            nombre: u.nombre || u.email || 'Conductor Autorizado',
            tipoDocumento: 'DNI',
            numeroDocumento: '',
            email: u.email,
            telefono: u.telefono,
            activo: true,
            esUsuarioAuth: true,
            origen: 'usuario_auth',
          });
        }
      }
    }
  } catch (err: any) {
    console.warn('[TransporteService] No se pudieron cargar usuarios de Firestore para conductores:', err.message);
  }

  return Array.from(mapa.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
}
