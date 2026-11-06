import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from './firebase';
import { session } from './store';
import type { PerfilUsuario, RolUsuario } from './types';
import { normalizarRol, sincronizarUsuarioFirestore } from '../modules/administracion/roles.service';

interface AuthCtx {
  user: string | null;
  uid: string | null;
  rol: RolUsuario | null;
  perfil: PerfilUsuario | null;
  esAdmin: boolean;
  esOperadorLogistico: boolean;
  esOperador: boolean;
  esConductor: boolean;
  esVentas: boolean;
  esCompras: boolean;
  esAlmacen: boolean;
  cuentaActiva: boolean;
  loading: boolean;
  modo: 'firebase' | 'local';
  recargarPerfil: () => Promise<void>;
  login: (e: string, p: string) => Promise<void>;
  register: (e: string, p: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [rol, setRol] = useState<RolUsuario | null>(null);
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [loading, setLoading] = useState(true);

  const consultarPerfilFirestore = async (uid: string, email: string, displayName?: string | null) => {
    try {
      const p = await sincronizarUsuarioFirestore({ uid, email, displayName });
      if (p) {
        setPerfil(p);
        setRol(p.rol);
      }
      return p;
    } catch (err) {
      console.warn('[LincedIndustry Auth] No se pudo sincronizar perfil en Firestore. Asignando rol seguro "conductor":', err);
      setRol('conductor');
      return null;
    }
  };

  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;

    if (firebaseEnabled && auth && db) {
      const unsubAuth = onAuthStateChanged(auth, async (u) => {
        if (unsubSnapshot) {
          unsubSnapshot();
          unsubSnapshot = null;
        }

        if (u?.uid) {
          const userEmail = u.email || u.uid;
          localStorage.removeItem('lincedindustry:session');
          session.user = userEmail;
          setUser(userEmail);
          setUid(u.uid);

          // Carga inicial sincrónica y registro si no existe
          await consultarPerfilFirestore(u.uid, userEmail, u.displayName);

          // Suscripción reactiva en tiempo real a /usuarios/{uid}
          if (db) {
            try {
              const userRef = doc(db, 'usuarios', u.uid);
              unsubSnapshot = onSnapshot(
                userRef,
                (snap) => {
                  if (snap.exists()) {
                    const raw = snap.data();
                    const rolNorm = normalizarRol(raw.rol);
                    setPerfil((prev) => ({
                      id: snap.id,
                      uid: raw.uid || snap.id,
                      email: raw.email || u.email!,
                      nombre: raw.nombre || u.displayName || u.email!.split('@')[0],
                      rol: rolNorm,
                      activo: raw.activo !== false,
                      creadoEn: raw.creadoEn || prev?.creadoEn || new Date().toISOString(),
                      ultimaConexion: raw.ultimaConexion || prev?.ultimaConexion,
                      vehiculoAsignadoId: raw.vehiculoAsignadoId,
                      telefono: raw.telefono,
                      actualizadoEn: raw.actualizadoEn,
                      actualizadoPor: raw.actualizadoPor,
                    }));
                    setRol(rolNorm);
                  }
                },
                (err) => {
                  console.warn('[LincedIndustry Auth] Listener reactivo de perfil advertencia:', err);
                }
              );
            } catch (listenerErr) {
              console.warn('[LincedIndustry Auth] No se pudo adjuntar snapshot listener:', listenerErr);
            }
          }
        } else {
          session.user = 'sistema';
          setUser(null);
          setUid(null);
          setRol(null);
          setPerfil(null);
        }
        setLoading(false);
      });

      return () => {
        if (unsubSnapshot) unsubSnapshot();
        unsubAuth();
      };
    }

    // Modo local / sin conexión Firebase
    const saved = localStorage.getItem('lincedindustry:session');
    if (saved) {
      session.user = saved;
      setUser(saved);
      if (!saved.includes('@')) {
        setUid(saved);
      } else {
        setUid(null);
      }
      setRol('conductor');
    }
    setLoading(false);
  }, []);

  const recargarPerfil = async () => {
    if (auth?.currentUser?.uid && auth.currentUser.email) {
      await consultarPerfilFirestore(
        auth.currentUser.uid,
        auth.currentUser.email,
        auth.currentUser.displayName
      );
    }
  };

  const esAdmin = rol === 'administrador';
  const esOperadorLogistico = rol === 'operador_logistico' || rol === 'operador';
  const esOperador = rol === 'operador' || rol === 'operador_logistico';
  const esConductor = rol === 'conductor';
  const esVentas = rol === 'ventas';
  const esCompras = rol === 'compras';
  const esAlmacen = rol === 'almacen' || rol === 'almacenero';
  const cuentaActiva = perfil ? perfil.activo !== false : true;

  const value: AuthCtx = {
    user,
    uid,
    rol,
    perfil,
    esAdmin,
    esOperadorLogistico,
    esOperador,
    esConductor,
    esVentas,
    esCompras,
    esAlmacen,
    cuentaActiva,
    loading,
    modo: firebaseEnabled ? 'firebase' : 'local',
    recargarPerfil,
    async login(e, p) {
      if (firebaseEnabled && auth) {
        const cred = await signInWithEmailAndPassword(auth, e.trim(), p);
        if (cred.user) {
          const userEmail = cred.user.email || e.trim();
          session.user = userEmail;
          setUser(userEmail);
          setUid(cred.user.uid);
          await consultarPerfilFirestore(cred.user.uid, userEmail, cred.user.displayName);
        }
        return;
      }
      throw new Error('El inicio de sesión requiere conexión a Firebase Authentication.');
    },
    async register(e, p) {
      if (firebaseEnabled && auth) {
        const cred = await createUserWithEmailAndPassword(auth, e.trim(), p);
        if (cred.user) {
          const userEmail = cred.user.email || e.trim();
          session.user = userEmail;
          setUser(userEmail);
          setUid(cred.user.uid);
          await consultarPerfilFirestore(cred.user.uid, userEmail, cred.user.displayName);
        }
        return;
      }
      throw new Error('El registro de usuarios requiere Firebase Authentication habilitado.');
    },
    async loginWithGoogle() {
      if (firebaseEnabled && auth) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const cred = await signInWithPopup(auth, provider);
        if (cred.user) {
          const userEmail = cred.user.email || '';
          session.user = userEmail;
          setUser(userEmail);
          setUid(cred.user.uid);
          await consultarPerfilFirestore(cred.user.uid, userEmail, cred.user.displayName);
        }
        return;
      }
      throw new Error('Google Sign-In requiere Firebase Authentication habilitado.');
    },
    async logout() {
      if (firebaseEnabled && auth) await signOut(auth);
      localStorage.removeItem('lincedindustry:session');
      session.user = 'sistema';
      setUser(null);
      setUid(null);
      setRol(null);
      setPerfil(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

