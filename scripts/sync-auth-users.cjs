/**
 * ====================================================================================
 * SCRIPT ADMINISTRATIVO — SINCRONIZACIÓN DE USUARIOS FIREBASE AUTH CON CLOUD FIRESTORE
 * ====================================================================================
 *
 * Este script utiliza Firebase Admin SDK para descubrir cuentas en Firebase Authentication
 * e incorporarlas de forma controlada a Cloud Firestore en la colección /usuarios.
 *
 * USO SEGURO:
 * 1. MODO SIMULACIÓN (Por defecto, no realiza ninguna escritura):
 *    node scripts/sync-auth-users.cjs
 *
 * 2. MODO APLICACIÓN (Aplica escrituras controladas en Firestore):
 *    node scripts/sync-auth-users.cjs --apply
 *
 * REQUISITOS PREVIOS:
 * - Tener credenciales de Google Cloud configuradas (gcloud auth application-default login)
 *   o la variable GOOGLE_APPLICATION_CREDENTIALS apuntando a una clave de cuenta de servicio.
 * ====================================================================================
 */

const admin = require('firebase-admin');

const esModoAplicar = process.argv.includes('--apply');
const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'lincedindustry';

console.log('\n=============================================================');
console.log(`[LincedIndustry ERP] Sincronizador de Usuarios Firebase Auth`);
console.log(`Proyecto: ${PROJECT_ID}`);
console.log(`Modo: ${esModoAplicar ? 'APLICACIÓN REAL (--apply)' : 'SIMULACIÓN SEGURA (Dry-Run)'}`);
console.log('=============================================================\n');

try {
  admin.initializeApp({
    projectId: PROJECT_ID,
  });
} catch (e) {
  // Ya inicializado o error
}

const auth = admin.auth();
const db = admin.firestore();

async function main() {
  try {
    console.log('1. Consultando cuentas registradas en Firebase Authentication...');
    const authList = await auth.listUsers(1000);
    const authUsers = authList.users;
    console.log(`   ➔ Se encontraron ${authUsers.length} cuentas en Firebase Authentication.\n`);

    console.log('2. Consultando documentos existentes en Cloud Firestore (/usuarios)...');
    const firestoreSnap = await db.collection('usuarios').get();
    const uidsExistentes = new Set();
    const usuariosExistentes = [];

    firestoreSnap.forEach((doc) => {
      uidsExistentes.add(doc.id);
      const data = doc.data();
      if (data.uid) uidsExistentes.add(data.uid);
      usuariosExistentes.push({
        id: doc.id,
        email: data.email,
        rol: data.rol,
        activo: data.activo,
      });
    });
    console.log(`   ➔ Se encontraron ${usuariosExistentes.length} perfiles en /usuarios.\n`);

    console.log('3. Análisis de discrepancias y cuentas pendientes:');
    const pendientes = [];
    for (const u of authUsers) {
      if (!uidsExistentes.has(u.uid)) {
        pendientes.push({
          uid: u.uid,
          email: (u.email || '').toLowerCase(),
          nombre: u.displayName || (u.email ? u.email.split('@')[0] : 'Usuario'),
          creadoEn: u.metadata.creationTime || new Date().toISOString(),
        });
      }
    }

    if (pendientes.length === 0) {
      console.log('   ✓ Todas las cuentas de Firebase Authentication ya tienen su documento en /usuarios.');
      console.log('   No se requieren acciones adicionales.\n');
      return;
    }

    const ADMIN_OFICIAL_EMAIL = 'dcesitar1@gmail.com';
    console.log(`   ⚠️ Se detectaron ${pendientes.length} cuentas en Auth que NO tienen perfil en /usuarios:\n`);
    console.table(
      pendientes.map((p) => ({
        UID: p.uid,
        Correo: p.email,
        Nombre: p.nombre,
        'Rol a asignar': p.email === ADMIN_OFICIAL_EMAIL ? 'administrador (oficial)' : 'conductor (mínimo privilegio)',
        Estado: 'activo: true',
      }))
    );

    if (!esModoAplicar) {
      console.log('\n[AVISO]: Para sincronizar estas cuentas en Firestore, ejecuta:');
      console.log('         node scripts/sync-auth-users.cjs --apply\n');
      return;
    }

    console.log('\n4. Aplicando sincronización en Cloud Firestore...');
    const ahoraIso = new Date().toISOString();
    const batch = db.batch();

    for (const p of pendientes) {
      const docRef = db.collection('usuarios').doc(p.uid);
      const rolAsignado = p.email === ADMIN_OFICIAL_EMAIL ? 'administrador' : 'conductor';
      batch.set(docRef, {
        id: p.uid,
        uid: p.uid,
        email: p.email,
        nombre: p.nombre,
        rol: rolAsignado,
        activo: true,
        creadoEn: p.creadoEn,
        ultimaConexion: ahoraIso,
      });
    }

    await batch.commit();
    console.log(`   ✓ ¡Éxito! Se crearon ${pendientes.length} documentos en /usuarios.`);
    console.log('   Ahora los usuarios aparecerán en Administración ➔ Roles y permisos del ERP.\n');
  } catch (error) {
    console.error('\n[Error durante la sincronización]:', error.message);
    if (error.message.includes('Could not load the default credentials')) {
      console.error('\nInstrucción: Ejecuta "gcloud auth application-default login" para autenticar tu entorno local.');
    }
  }
}

main();
