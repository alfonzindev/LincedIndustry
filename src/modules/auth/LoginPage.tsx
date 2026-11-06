import { FormEvent, useState } from 'react';
import { useAuth } from '../../core/auth';
import { BRAND_LOGO_URL, BRAND_NAME } from '../../core/brand';

function formatAuthError(msg: string): string {
  if (!msg) return 'Ocurrió un error inesperado.';
  if (msg.includes('auth/email-already-in-use')) return 'Este correo ya se encuentra registrado. Inicia sesión en su lugar.';
  if (msg.includes('auth/invalid-email')) return 'El correo electrónico ingresado no es válido.';
  if (msg.includes('auth/weak-password')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (
    msg.includes('auth/user-not-found') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/invalid-credential')
  ) {
    return 'Correo o contraseña incorrectos.';
  }
  if (msg.includes('auth/popup-closed-by-user')) return 'Se canceló el inicio de sesión con Google.';
  if (msg.includes('auth/popup-blocked')) return 'El navegador bloqueó la ventana emergente de Google. Por favor permítela en tu navegador.';
  if (msg.includes('auth/operation-not-allowed')) return 'Este proveedor de autenticación aún no está habilitado en Firebase Console.';
  return msg.replace('Firebase: ', '').replace(/\(auth\/[^)]+\)\.?/, '').trim();
}

export default function LoginPage() {
  const { login, register, loginWithGoogle, modo } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (tab === 'register') {
      if (pass !== confirmPass) {
        setError('Las contraseñas no coinciden.');
        return;
      }
      if (pass.length < 6) {
        setError('La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      setBusy(true);
      try {
        await register(email, pass);
      } catch (err: any) {
        setError(formatAuthError(err.message || 'Error al registrar usuario.'));
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      await login(email, pass);
    } catch (err: any) {
      setError(formatAuthError(err.message || 'No se pudo iniciar sesión.'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(formatAuthError(err.message || 'Error al conectar con Google.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <div className="login-brand">
          <img
            src={BRAND_LOGO_URL}
            alt="Logo LincedIndustry"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/lincedindustry-logo.png';
            }}
          />
          <b style={{ fontSize: 18 }}>{BRAND_NAME} ERP</b>
        </div>
        <div>
          <h1>Agua, bebidas y operaciones en un solo sistema.</h1>
          <p>Gestiona productos, almacenes, compras, ventas y reportes desde una sola plataforma.</p>
        </div>
        <div className="hint" style={{ color: '#8FA1B8' }}>OPERACIONES · INVENTARIO · FINANZAS</div>
      </div>

      <div className="login-form">
        <div style={{ width: '100%', maxWidth: 380 }}>
          {/* Pestañas: Iniciar sesión / Registrarse */}
          <div
            style={{
              display: 'flex',
              background: '#edf2f7',
              padding: 4,
              borderRadius: 10,
              marginBottom: 20,
              gap: 4,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              style={{
                flex: 1,
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                fontWeight: 650,
                fontSize: 13,
                background: tab === 'login' ? '#ffffff' : 'transparent',
                color: tab === 'login' ? '#1d3452' : '#64748b',
                boxShadow: tab === 'login' ? '0 2px 6px rgba(0,0,0,.08)' : 'none',
                transition: 'all .15s ease',
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              style={{
                flex: 1,
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                fontWeight: 650,
                fontSize: 13,
                background: tab === 'register' ? '#ffffff' : 'transparent',
                color: tab === 'register' ? '#1d3452' : '#64748b',
                boxShadow: tab === 'register' ? '0 2px 6px rgba(0,0,0,.08)' : 'none',
                transition: 'all .15s ease',
              }}
            >
              Registrarse
            </button>
          </div>

          <form onSubmit={handleEmailSubmit}>
            <div>
              <h2 style={{ fontSize: 24, marginBottom: 4 }}>
                {tab === 'login' ? 'Bienvenido a LincedIndustry' : 'Crear una cuenta nueva'}
              </h2>
              <p className="hint" style={{ marginBottom: 16 }}>
                {tab === 'login'
                  ? 'Ingresa tus credenciales o accede con Google.'
                  : 'Registra tu correo para gestionar el ERP.'}
              </p>
            </div>

            {/* Botón de Google */}
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={handleGoogleAuth}
              style={{
                width: '100%',
                minHeight: 42,
                background: '#fff',
                borderColor: '#dce4ed',
                color: '#283c58',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                fontWeight: 600,
                boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.616z"
                  fill="#4285F4"
                />
                <path
                  d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"
                  fill="#34A853"
                />
                <path
                  d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.347 6.175 0 7.55 0 9s.348 2.825.957 4.039l3.007-2.332z"
                  fill="#FBBC05"
                />
                <path
                  d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.166 6.656 3.58 9 3.58z"
                  fill="#EA4335"
                />
              </svg>
              {tab === 'login' ? 'Continuar con Google' : 'Registrarse con Google'}
            </button>

            {/* Separador */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                margin: '14px 0',
                color: '#94a3b8',
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '.05em',
              }}
            >
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              <span style={{ padding: '0 10px' }}>o con correo</span>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            </div>

            <div className="field">
              <label htmlFor="em">Correo electrónico</label>
              <input
                id="em"
                className="input"
                type="email"
                placeholder="ejemplo@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="pw">Contraseña</label>
              <input
                id="pw"
                className="input"
                type="password"
                placeholder="••••••••"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                required
                minLength={6}
              />
            </div>

            {tab === 'register' && (
              <div className="field">
                <label htmlFor="cpw">Confirmar contraseña</label>
                <input
                  id="cpw"
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            )}

            {error && <div className="err-msg" role="alert">{error}</div>}

            <button
              className="btn btn-primary"
              disabled={busy}
              style={{ justifyContent: 'center', marginTop: 4 }}
            >
              {busy
                ? (tab === 'login' ? 'Ingresando…' : 'Creando cuenta…')
                : (tab === 'login' ? 'Iniciar sesión' : 'Crear cuenta')}
            </button>

            <p className="hint" style={{ marginTop: 8, fontSize: 11 }}>
              {modo === 'firebase'
                ? 'Conectado a Firebase Authentication. Los registros empresariales se conservan en el almacenamiento local del navegador.'
                : 'Modo local activo. Tus datos se conservan en este navegador.'}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
