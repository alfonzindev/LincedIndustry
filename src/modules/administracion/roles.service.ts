import { collection, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, firebaseEnabled, functions } from '../../core/firebase';
import { audit } from '../../core/store';
import type { DefinicionRol, PerfilUsuario, RegistroAuditoriaRol, RolUsuario } from '../../core/types';

export const ROLES_SISTEMA: DefinicionRol[] = [
  {
    id: 'administrador',
    nombre: 'Administrador General',
    descripcion: 'Control total de la plataforma, roles, seguridad, auditoría, configuración y maestros.',
    badgeTone: 'navy',
    areasPermitidas: ['Analítica', 'Operaciones', 'Comercial', 'Compras', 'Inventario', 'Logística', 'Finanzas', 'Documentos', 'Administración'],
  },
  {
    id: 'operador',
    nombre: 'Operador Logístico',
    descripcion: 'Gestión y despacho de rutas, flota, inventario, transferencias y monitoreo en mapa.',
    badgeTone: 'ok',
    areasPermitidas: ['Operaciones', 'Inventario', 'Logística', 'Reportes', 'Documentos'],
  },
  {
    id: 'conductor',
    nombre: 'Conductor / Transportista',
    descripcion: 'Acceso exclusivo al portal de conducción, hoja de ruta asignada y telemetría GPS.',
    badgeTone: 'warn',
    areasPermitidas: ['Logística (Mi Ruta)'],
  },
  {
    id: 'ventas',
    nombre: 'Asesor Comercial / Ventas',
    descripcion: 'Emisión de ventas, pedidos, facturación de comprobantes y cartera de clientes.',
    badgeTone: 'ok',
    areasPermitidas: ['Comercial (Ventas y Facturación)', 'Clientes', 'Reportes'],
  },
  {
    id: 'compras',
    nombre: 'Gestor de Compras',
    descripcion: 'Órdenes de compra, catálogo de insumos/materiales y relaciones con proveedores.',
    badgeTone: 'navy',
    areasPermitidas: ['Compras', 'Proveedores', 'Insumos / Materiales'],
  },
  {
    id: 'almacen',
    nombre: 'Jefe de Almacén',
    descripcion: 'Kardex valorizado, recepción de mercancías, transferencias entre plantas y stock.',
    badgeTone: 'warn',
    areasPermitidas: ['Inventario (Productos, Almacenes, Kardex, Movimientos)'],
  },
];

export function normalizarRol(rol: string | null | undefined): RolUsuario {
  if (!rol) return 'conductor';
  const r = String(rol).trim().toLowerCase();
  if (r === 'admin' || r === 'administrador' || r === 'administrator') return 'administrador';
  if (r === 'operador' || r === 'operador_logistico' || r === 'operador logistico' || r === 'operator') return 'operador';
  if (r === 'conductor' || r === 'driver' || r === 'chofer' || r === 'transportista') return 'conductor';
  if (r === 'ventas' || r === 'comercial' || r === 'sales') return 'ventas';
  if (r === 'compras' || r === 'purchases' || r === 'comprador') return 'compras';
  if (r === 'almacen' || r === 'almacenero' || r === 'almacén' || r === 'warehouse') return 'almacen';
  if (ROLES_SISTEMA.some((x) => x.id === r)) return r as RolUsuario;
  return 'conductor';
}

export function obtenerDefinicionRol(rol: RolUsuario | string | null | undefined): DefinicionRol {
  const norm = normalizarRol(rol);
  return ROLES_SISTEMA.find((x) => x.id === norm) || ROLES_SISTEMA[2]; // Conductor por defecto
}

export interface ParametrosSyncUsuario {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}

export const ADMIN_OFICIAL_EMAIL = 'dcesitar1@gmail.com';

/**
 * Sincroniza una cuenta autenticada de Firebase Authentication con la colección /usuarios en Firestore.
 * - Comprueba si existe /usuarios/{uid} usando el UID real como ID del documento.
 * - Si es la cuenta administradora oficial (dcesitar1@gmail.com), asegura rol 'administrador' y activo: true.
 * - Si es un usuario nuevo, registra el perfil con rol de menor privilegio ('conductor') y activo: true.
 * - Si ya existe, conserva su rol, estado, fecha de creación y asignaciones sin sobrescribirlos.
 * - Registra la última conexión de manera segura respetando las reglas de actualización.
 */
export async function sincronizarUsuarioFirestore(
  datos: ParametrosSyncUsuario
): Promise<PerfilUsuario | null> {
  const { uid, email, displayName } = datos;
  if (!uid) return null;

  const ahoraIso = new Date().toISOString();
  const emailNorm = (email || '').trim().toLowerCase();
  const nombreDefecto = (displayName || '').trim() || (emailNorm ? emailNorm.split('@')[0] : 'Usuario');
  const esAdminOficial = emailNorm === ADMIN_OFICIAL_EMAIL;

  if (!firebaseEnabled || !db) {
    return {
      id: uid,
      uid,
      email: emailNorm,
      nombre: nombreDefecto,
      rol: esAdminOficial ? 'administrador' : 'conductor',
      activo: true,
      creadoEn: ahoraIso,
      ultimaConexion: ahoraIso,
    };
  }

  const userDocRef = doc(db, 'usuarios', uid);

  try {
    const snap = await getDoc(userDocRef);

    if (snap.exists()) {
      const raw = snap.data();
      let rolActual = normalizarRol(raw.rol);
      let activoActual = raw.activo !== false;

      // Si es la cuenta administradora oficial, asegurar rol administrador y estado activo
      if (esAdminOficial && (rolActual !== 'administrador' || !activoActual)) {
        rolActual = 'administrador';
        activoActual = true;
        try {
          await updateDoc(userDocRef, {
            rol: 'administrador',
            activo: true,
            actualizadoEn: ahoraIso,
            actualizadoPor: 'sistema:bootstrap_admin_oficial',
          });
        } catch (elevErr) {
          console.warn('[RolesService] Advertencia al auto-promover administrador oficial:', elevErr);
        }
      }

      const perfilExistente: PerfilUsuario = {
        id: snap.id,
        uid: raw.uid || snap.id,
        email: raw.email || emailNorm,
        nombre: raw.nombre || nombreDefecto,
        rol: rolActual,
        activo: activoActual,
        creadoEn: raw.creadoEn || ahoraIso,
        ultimaConexion: ahoraIso,
        vehiculoAsignadoId: raw.vehiculoAsignadoId,
        telefono: raw.telefono,
        actualizadoEn: raw.actualizadoEn,
        actualizadoPor: raw.actualizadoPor,
      };

      // Si el usuario es propietario activo, se registra la última conexión
      try {
        await updateDoc(userDocRef, {
          ultimaConexion: ahoraIso,
          ...(raw.nombre ? {} : { nombre: nombreDefecto }),
        });
      } catch (updErr) {
        console.warn('[RolesService] Advertencia al actualizar ultimaConexion de usuario existente:', updErr);
      }

      return perfilExistente;
    } else {
      // Documento nuevo: si es la cuenta oficial dcesitar1@gmail.com, se registra como administrador activo
      const rolInicial: RolUsuario = esAdminOficial ? 'administrador' : 'conductor';
      const nuevoPerfil: PerfilUsuario = {
        id: uid,
        uid,
        email: emailNorm,
        nombre: nombreDefecto,
        rol: rolInicial,
        activo: true,
        creadoEn: ahoraIso,
        ultimaConexion: ahoraIso,
      };

      await setDoc(userDocRef, nuevoPerfil);
      return nuevoPerfil;
    }
  } catch (error: any) {
    console.error('[RolesService] Error crítico al sincronizar perfil en /usuarios:', error);
    throw error;
  }
}

/**
 * Carga todos los perfiles de usuario registrados en /usuarios de Cloud Firestore.
 */
export async function cargarUsuariosFirestore(): Promise<PerfilUsuario[]> {
  if (!firebaseEnabled || !db) {
    return [];
  }

  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return [];
  }

  try {
    const colRef = collection(db, 'usuarios');
    const snap = await getDocs(colRef);
    const mapa = new Map<string, PerfilUsuario>();

    snap.forEach((d) => {
      const data = d.data() as PerfilUsuario;
      const docUid = data.uid || d.id;
      mapa.set(docUid, {
        ...data,
        id: d.id,
        uid: docUid,
        rol: normalizarRol(data.rol),
        activo: data.activo !== false,
      });
    });

    const lista = Array.from(mapa.values());

    // Ordenar: primero administradores, luego por fecha descendente
    lista.sort((a, b) => {
      if (a.rol === 'administrador' && b.rol !== 'administrador') return -1;
      if (b.rol === 'administrador' && a.rol !== 'administrador') return 1;
      return (b.creadoEn || '').localeCompare(a.creadoEn || '');
    });

    return lista;
  } catch (error: any) {
    console.error('[RolesService] Error al listar usuarios de Firestore:', error);
    throw new Error(
      error.code === 'permission-denied'
        ? 'Permiso denegado por Firestore. Solo un usuario con rol "administrador" en su perfil puede listar usuarios.'
        : `Error al consultar usuarios: ${error.message || 'Error de conexión'}`
    );
  }
}

/**
 * Suscripción en tiempo real a /usuarios mediante onSnapshot.
 * Notifica a la vista de Roles y Permisos cada vez que una cuenta es creada,
 * activada, desactivada o su rol es modificado.
 */
export function suscribirUsuariosFirestore(
  onActualizacion: (usuarios: PerfilUsuario[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (!firebaseEnabled || !db) {
    onActualizacion([]);
    return () => {};
  }

  const currentUser = auth?.currentUser;
  if (!currentUser) {
    onActualizacion([]);
    return () => {};
  }

  const colRef = collection(db, 'usuarios');

  const unsubscribe = onSnapshot(
    colRef,
    (snap) => {
      const mapa = new Map<string, PerfilUsuario>();

      snap.forEach((d) => {
        const data = d.data() as PerfilUsuario;
        const docUid = data.uid || d.id;
        mapa.set(docUid, {
          ...data,
          id: d.id,
          uid: docUid,
          rol: normalizarRol(data.rol),
          activo: data.activo !== false,
        });
      });

      const lista = Array.from(mapa.values());

      // Ordenar: primero administradores, luego por fecha descendente
      lista.sort((a, b) => {
        if (a.rol === 'administrador' && b.rol !== 'administrador') return -1;
        if (b.rol === 'administrador' && a.rol !== 'administrador') return 1;
        return (b.creadoEn || '').localeCompare(a.creadoEn || '');
      });

      onActualizacion(lista);
    },
    (error) => {
      console.error('[RolesService] Error en listener onSnapshot de /usuarios:', error);
      if (onError) {
        onError(
          new Error(
            error.code === 'permission-denied'
              ? 'Permiso denegado por Firestore. Solo un usuario con rol "administrador" en su perfil puede listar usuarios.'
              : `Error al sincronizar usuarios en tiempo real: ${error.message || 'Error de conexión'}`
          )
        );
      }
    }
  );

  return unsubscribe;
}

/**
 * Asigna un nuevo rol a un usuario en Cloud Firestore y registra la auditoría.
 */
export async function asignarRolUsuario(
  targetUid: string,
  nuevoRol: RolUsuario,
  motivo?: string
): Promise<{ ok: boolean; mensaje: string }> {
  if (!firebaseEnabled || !db) {
    return {
      ok: false,
      mensaje: 'Firebase no está configurado. No se pueden modificar roles remotos en modo desconectado.',
    };
  }

  const admin = auth?.currentUser;
  if (!admin) {
    return {
      ok: false,
      mensaje: 'Se requiere una sesión autenticada en Firebase Authentication para modificar roles.',
    };
  }

  try {
    const userDocRef = doc(db, 'usuarios', targetUid);
    const userSnap = await getDoc(userDocRef);

    if (!userSnap.exists()) {
      return { ok: false, mensaje: `No se encontró el perfil de usuario con UID: ${targetUid}` };
    }

    const userData = userSnap.data() as PerfilUsuario;
    const rolAnterior = userData.rol || 'conductor';
    const ahora = new Date().toISOString();
    const adminEmail = admin.email || admin.uid;

    // Actualizar documento del usuario en Firestore
    await updateDoc(userDocRef, {
      rol: nuevoRol,
      actualizadoEn: ahora,
      actualizadoPor: adminEmail,
    });

    // Registrar en colección de auditoría de Firestore
    try {
      const auditCol = collection(db, 'auditoria_roles');
      const auditDocRef = doc(auditCol);
      await setDoc(auditDocRef, {
        id: auditDocRef.id,
        adminUid: admin.uid,
        adminEmail,
        usuarioAfectadoUid: targetUid,
        usuarioAfectadoEmail: userData.email,
        rolAnterior,
        rolNuevo: nuevoRol,
        motivo: motivo?.trim() || 'Modificación manual desde panel de Roles y Permisos',
        fecha: ahora,
      });
    } catch (auditErr) {
      console.warn('[RolesService] No se pudo escribir en auditoria_roles (se mantiene cambio de rol):', auditErr);
    }

    // Registrar en auditoría local
    audit(
      'Cambio de rol',
      'Roles y Permisos',
      `Usuario ${userData.email} (${targetUid}): ${rolAnterior} ➔ ${nuevoRol}. Por: ${adminEmail}`
    );

    return {
      ok: true,
      mensaje: `Rol de ${userData.nombre || userData.email} actualizado a "${obtenerDefinicionRol(nuevoRol).nombre}".`,
    };
  } catch (error: any) {
    console.error('[RolesService] Error al cambiar rol:', error);
    return {
      ok: false,
      mensaje: error.code === 'permission-denied'
        ? 'Operación rechazada por Firestore. Tu cuenta no cuenta con permisos de administrador en Firestore Rules.'
        : `Error al actualizar rol: ${error.message || 'Error desconocido'}`,
    };
  }
}

/**
 * Conmuta el estado activo/inactivo de una cuenta.
 */
export async function conmutarEstadoUsuario(
  targetUid: string,
  nuevoEstado: boolean
): Promise<{ ok: boolean; mensaje: string }> {
  if (!firebaseEnabled || !db) {
    return { ok: false, mensaje: 'Firebase no está configurado.' };
  }

  const admin = auth?.currentUser;
  if (!admin) {
    return { ok: false, mensaje: 'Se requiere sesión en Firebase Authentication.' };
  }

  // Protección crítica: no permitir que el administrador se desactive a sí mismo
  if (targetUid === admin.uid) {
    return { ok: false, mensaje: 'Medida de seguridad: No puedes desactivar tu propia cuenta administradora.' };
  }

  try {
    const userDocRef = doc(db, 'usuarios', targetUid);
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) {
      return { ok: false, mensaje: 'Usuario no encontrado.' };
    }

    const userData = userSnap.data() as PerfilUsuario;
    const ahora = new Date().toISOString();
    const adminEmail = admin.email || admin.uid;

    await updateDoc(userDocRef, {
      activo: nuevoEstado,
      actualizadoEn: ahora,
      actualizadoPor: adminEmail,
    });

    audit(
      nuevoEstado ? 'Cuenta activada' : 'Cuenta desactivada',
      'Roles y Permisos',
      `Usuario ${userData.email} (${targetUid}): ${nuevoEstado ? 'ACTIVADO' : 'DESACTIVADO'} por ${adminEmail}`
    );

    return {
      ok: true,
      mensaje: `Cuenta de ${userData.email} ${nuevoEstado ? 'activada' : 'desactivada'} correctamente.`,
    };
  } catch (error: any) {
    console.error('[RolesService] Error al cambiar estado:', error);
    return {
      ok: false,
      mensaje: error.code === 'permission-denied'
        ? 'Rechazado por Firestore. Solo administradores pueden activar/desactivar cuentas.'
        : `Error al cambiar estado: ${error.message}`,
    };
  }
}

/**
 * Carga el registro de auditoría de cambios de roles desde /auditoria_roles.
 */
export async function cargarAuditoriaRoles(): Promise<RegistroAuditoriaRol[]> {
  if (!firebaseEnabled || !db || !auth?.currentUser) return [];
  try {
    const col = collection(db, 'auditoria_roles');
    const snap = await getDocs(col);
    const logs: RegistroAuditoriaRol[] = [];
    snap.forEach((d) => {
      logs.push(d.data() as RegistroAuditoriaRol);
    });
    logs.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    return logs;
  } catch {
    return [];
  }
}

export interface ResultadoSyncBackend {
  ok: boolean;
  modo: 'cloud_function' | 'no_disponible' | 'error';
  totalAuth?: number;
  yaExistian?: number;
  sincronizados?: number;
  usuariosSincronizados?: string[];
  mensaje: string;
}

/**
 * Invoca la Cloud Function callable 'sincronizarUsuariosAuth' para descubrir
 * y sincronizar todas las cuentas de Firebase Authentication en /usuarios.
 */
export async function sincronizarCuentasDesdeBackend(): Promise<ResultadoSyncBackend> {
  if (!firebaseEnabled || !functions) {
    return {
      ok: false,
      modo: 'no_disponible',
      mensaje: 'Firebase Functions no está inicializado en este entorno.',
    };
  }

  const admin = auth?.currentUser;
  if (!admin) {
    return {
      ok: false,
      modo: 'error',
      mensaje: 'Se requiere una sesión administrativa activa en Firebase Authentication.',
    };
  }

  try {
    const fn = httpsCallable<void, {
      ok: boolean;
      totalAuth: number;
      yaExistian: number;
      sincronizados: number;
      usuariosSincronizados: string[];
      mensaje?: string;
    }>(functions, 'sincronizarUsuariosAuth');

    const res = await fn();
    const data = res.data;
    return {
      ok: true,
      modo: 'cloud_function',
      totalAuth: data.totalAuth,
      yaExistian: data.yaExistian,
      sincronizados: data.sincronizados,
      usuariosSincronizados: data.usuariosSincronizados,
      mensaje: data.mensaje || `Sincronización completada: ${data.sincronizados} cuentas incorporadas a /usuarios.`,
    };
  } catch (error: any) {
    const code = error?.code;
    if (code === 'functions/not-found' || code === 'not-found' || String(error?.message || '').includes('NOT_FOUND')) {
      return {
        ok: false,
        modo: 'no_disponible',
        mensaje: 'La Cloud Function "sincronizarUsuariosAuth" no ha sido desplegada aún en Firebase. Puedes incorporar las cuentas existentes directamente con el botón "+ Vincular cuenta de Auth" del ERP.',
      };
    }
    return {
      ok: false,
      modo: 'error',
      mensaje: error?.message || 'Error al invocar la sincronización en segundo plano.',
    };
  }
}

/**
 * Vinculación administrativa directa:
 * Permite al administrador crear/aprovisionar el documento /usuarios/{uid}
 * para una cuenta existente de Firebase Authentication directamente desde el ERP.
 * Autorizado por firestore.rules (allow create: if ... || esAdmin();).
 */
export async function vincularCuentaAuthManual(datos: {
  uid: string;
  email: string;
  nombre?: string;
  rol: RolUsuario;
  activo?: boolean;
}): Promise<{ ok: boolean; mensaje: string }> {
  if (!firebaseEnabled || !db) {
    return { ok: false, mensaje: 'Firebase no está configurado.' };
  }

  const admin = auth?.currentUser;
  if (!admin) {
    return { ok: false, mensaje: 'Se requiere sesión administrativa en Firebase Authentication.' };
  }

  const uidLimpio = datos.uid.trim();
  const emailLimpio = datos.email.trim().toLowerCase();
  if (!uidLimpio) {
    return { ok: false, mensaje: 'El UID de Firebase Authentication es obligatorio.' };
  }
  if (!emailLimpio || !emailLimpio.includes('@')) {
    return { ok: false, mensaje: 'Ingresa un correo electrónico válido.' };
  }

  try {
    const userDocRef = doc(db, 'usuarios', uidLimpio);
    const snap = await getDoc(userDocRef);
    const ahoraIso = new Date().toISOString();
    const adminEmail = admin.email || admin.uid;
    const rolNorm = normalizarRol(datos.rol);
    const activoNorm = datos.activo !== false;

    if (snap.exists()) {
      // El perfil ya existe, actualizamos su rol y estado respetando su creadoEn
      const anterior = snap.data() as PerfilUsuario;
      await updateDoc(userDocRef, {
        rol: rolNorm,
        activo: activoNorm,
        actualizadoEn: ahoraIso,
        actualizadoPor: adminEmail,
      });

      // Auditoría
      try {
        const auditCol = collection(db, 'auditoria_roles');
        const auditDocRef = doc(auditCol);
        await setDoc(auditDocRef, {
          id: auditDocRef.id,
          adminUid: admin.uid,
          adminEmail,
          usuarioAfectadoUid: uidLimpio,
          usuarioAfectadoEmail: emailLimpio,
          rolAnterior: anterior.rol || 'conductor',
          rolNuevo: rolNorm,
          motivo: 'Actualización manual desde panel administrativo',
          fecha: ahoraIso,
        });
      } catch (e) {
        console.warn('[RolesService] Advertencia en auditoría:', e);
      }

      return {
        ok: true,
        mensaje: `La cuenta de ${emailLimpio} ya existía en /usuarios y su rol fue actualizado a "${obtenerDefinicionRol(rolNorm).nombre}".`,
      };
    }

    // Documento no existía: lo creamos
    const nombre = datos.nombre?.trim() || emailLimpio.split('@')[0];
    const nuevoPerfil: PerfilUsuario = {
      id: uidLimpio,
      uid: uidLimpio,
      email: emailLimpio,
      nombre,
      rol: rolNorm,
      activo: activoNorm,
      creadoEn: ahoraIso,
      ultimaConexion: ahoraIso,
      actualizadoEn: ahoraIso,
      actualizadoPor: adminEmail,
    };

    await setDoc(userDocRef, nuevoPerfil);

    // Auditoría
    try {
      const auditCol = collection(db, 'auditoria_roles');
      const auditDocRef = doc(auditCol);
      await setDoc(auditDocRef, {
        id: auditDocRef.id,
        adminUid: admin.uid,
        adminEmail,
        usuarioAfectadoUid: uidLimpio,
        usuarioAfectadoEmail: emailLimpio,
        rolAnterior: 'ninguno (incorporación inicial)',
        rolNuevo: rolNorm,
        motivo: 'Incorporación administrativa directa desde Roles y Permisos',
        fecha: ahoraIso,
      });
    } catch (e) {
      console.warn('[RolesService] Advertencia en auditoría:', e);
    }

    audit(
      'Vinculación de cuenta',
      'Roles y Permisos',
      `Cuenta ${emailLimpio} (${uidLimpio}) incorporada con rol ${rolNorm} por ${adminEmail}`
    );

    return {
      ok: true,
      mensaje: `Cuenta de ${emailLimpio} incorporada exitosamente con rol "${obtenerDefinicionRol(rolNorm).nombre}".`,
    };
  } catch (error: any) {
    console.error('[RolesService] Error al vincular cuenta manualmente:', error);
    return {
      ok: false,
      mensaje: error?.code === 'permission-denied'
        ? 'Operación rechazada por Firestore. Tu cuenta no cuenta con permisos de administrador activo en Firestore Rules.'
        : `Error al vincular cuenta: ${error?.message || 'Error desconocido'}`,
    };
  }
}

