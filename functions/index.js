const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();
const auth = admin.auth();

const ADMIN_OFICIAL_EMAIL = 'dcesitar1@gmail.com';

/**
 * Trigger de Authentication:
 * Se ejecuta automáticamente al crearse un usuario en Firebase Authentication (Google, Email o Consola).
 * Crea el perfil inicial en /usuarios/{uid}.
 * Para la cuenta administradora oficial (dcesitar1@gmail.com) asigna rol 'administrador' y activo: true.
 * Para otros usuarios asigna rol de menor privilegio 'conductor' y activo: true.
 * Si el documento ya existe, preserva datos y asegura permisos administrativos si es la cuenta oficial.
 */
exports.onUsuarioAuthCreado = functions.auth.user().onCreate(async (user) => {
  const uid = user.uid;
  const email = (user.email || '').trim().toLowerCase();
  const nombre = user.displayName || (email ? email.split('@')[0] : 'Usuario');
  const ahoraIso = new Date().toISOString();
  const esAdminOficial = email === ADMIN_OFICIAL_EMAIL;

  try {
    const userDocRef = db.collection('usuarios').doc(uid);
    const snap = await userDocRef.get();

    if (snap.exists) {
      const dataExistente = snap.data();
      if (esAdminOficial && (dataExistente.rol !== 'administrador' || dataExistente.activo === false)) {
        await userDocRef.update({
          rol: 'administrador',
          activo: true,
          actualizadoEn: ahoraIso,
          actualizadoPor: 'sistema:bootstrap_admin_oficial',
        });
        console.log(`[onUsuarioAuthCreado] Perfil oficial ${email} (${uid}) actualizado a administrador activo.`);
      } else {
        console.log(`[onUsuarioAuthCreado] Documento /usuarios/${uid} ya existe. Preservando datos existentes.`);
      }
      return null;
    }

    const nuevoPerfil = {
      id: uid,
      uid: uid,
      email: email,
      nombre: nombre,
      rol: esAdminOficial ? 'administrador' : 'conductor',
      activo: true,
      creadoEn: user.metadata.creationTime || ahoraIso,
      ultimaConexion: ahoraIso,
    };

    await userDocRef.set(nuevoPerfil);
    console.log(`[onUsuarioAuthCreado] Perfil registrado para ${email} (${uid}) con rol ${nuevoPerfil.rol}.`);
    return null;
  } catch (err) {
    console.error(`[onUsuarioAuthCreado] Error al registrar perfil para ${uid}:`, err);
    return null;
  }
});

/**
 * Cloud Function invocable (Callable HTTPS) para Administradores del ERP:
 * Descubre todas las cuentas de Firebase Authentication usando admin.auth().listUsers(),
 * las coteja contra Cloud Firestore /usuarios, y aprovisiona las cuentas faltantes.
 *
 * Seguridad:
 * - Valida context.auth
 * - Comprueba que en /usuarios/{context.auth.uid} el usuario tenga rol 'administrador' y activo == true
 * - Reconoce la cuenta administradora oficial (dcesitar1@gmail.com) y auto-provisiona su documento si aún no existía
 */
exports.sincronizarUsuariosAuth = functions.https.onCall(async (data, context) => {
  if (!context.auth || !context.auth.uid) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'Debes iniciar sesión para invocar la sincronización administrativa.'
    );
  }

  const callerUid = context.auth.uid;
  const tokenEmail = ((context.auth.token && context.auth.token.email) || '').trim().toLowerCase();
  const esAdminOficial = tokenEmail === ADMIN_OFICIAL_EMAIL;

  // Verificar autorización en Firestore
  const callerDocRef = db.collection('usuarios').doc(callerUid);
  const callerSnap = await callerDocRef.get();
  let caller = callerSnap.exists ? callerSnap.data() : null;

  // Si es la cuenta administradora oficial (dcesitar1@gmail.com), asegurar que su documento exista y sea administrador activo
  if (esAdminOficial) {
    if (!caller || caller.rol !== 'administrador' || caller.activo === false) {
      const ahoraIso = new Date().toISOString();
      const adminData = {
        id: callerUid,
        uid: callerUid,
        email: ADMIN_OFICIAL_EMAIL,
        nombre: (caller && caller.nombre) || (context.auth.token && context.auth.token.name) || 'Administrador General',
        rol: 'administrador',
        activo: true,
        creadoEn: (caller && caller.creadoEn) || ahoraIso,
        ultimaConexion: ahoraIso,
        actualizadoEn: ahoraIso,
        actualizadoPor: 'sistema:bootstrap_admin_oficial',
      };
      await callerDocRef.set(adminData, { merge: true });
      caller = adminData;
    }
  }

  if (!caller) {
    throw new functions.https.HttpsError(
      'permission-denied',
      'No se encontró un perfil registrado para tu cuenta.'
    );
  }

  if (caller.rol !== 'administrador' || caller.activo === false) {
    throw new functions.https.HttpsError(
      'permission-denied',
      'Acceso denegado: Solo administradores activos pueden sincronizar cuentas de Authentication.'
    );
  }

  // Listar usuarios de Firebase Authentication
  const listResult = await auth.listUsers(1000);
  const authUsers = listResult.users;

  // Leer documentos de /usuarios en Firestore
  const usuariosSnap = await db.collection('usuarios').get();
  const uidsExistentes = new Set();
  usuariosSnap.forEach((doc) => {
    uidsExistentes.add(doc.id);
    const d = doc.data();
    if (d.uid) uidsExistentes.add(d.uid);
  });

  const ahoraIso = new Date().toISOString();
  let sincronizadosCount = 0;
  const sincronizadosEmails = [];

  const batch = db.batch();
  for (const u of authUsers) {
    if (!uidsExistentes.has(u.uid)) {
      const emailNorm = (u.email || '').trim().toLowerCase();
      const nombreNorm = u.displayName || (emailNorm ? emailNorm.split('@')[0] : 'Usuario');
      const docRef = db.collection('usuarios').doc(u.uid);
      const rolAsignado = emailNorm === ADMIN_OFICIAL_EMAIL ? 'administrador' : 'conductor';

      batch.set(docRef, {
        id: u.uid,
        uid: u.uid,
        email: emailNorm,
        nombre: nombreNorm,
        rol: rolAsignado,
        activo: true,
        creadoEn: u.metadata.creationTime || ahoraIso,
        ultimaConexion: ahoraIso,
      });

      sincronizadosCount++;
      sincronizadosEmails.push(emailNorm || u.uid);
    }
  }

  if (sincronizadosCount > 0) {
    await batch.commit();

    try {
      await db.collection('auditoria_roles').add({
        adminUid: context.auth.uid,
        adminEmail: caller.email || context.auth.token.email || ADMIN_OFICIAL_EMAIL,
        accion: 'Sincronización masiva de cuentas de Authentication',
        totalAuth: authUsers.length,
        nuevosSincronizados: sincronizadosCount,
        emails: sincronizadosEmails,
        fecha: ahoraIso,
      });
    } catch (auditErr) {
      console.warn('Advertencia al escribir registro de auditoría:', auditErr);
    }
  }

  return {
    ok: true,
    totalAuth: authUsers.length,
    yaExistian: authUsers.length - sincronizadosCount,
    sincronizados: sincronizadosCount,
    usuariosSincronizados: sincronizadosEmails,
    mensaje: `Sincronización exitosa: ${sincronizadosCount} cuentas nuevas incorporadas de un total de ${authUsers.length} cuentas en Authentication.`,
  };
});
