import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Info,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { Badge, Column, PageHeader, Stat, Table } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { useAuth } from '../../core/auth';
import { auth } from '../../core/firebase';
import type { PerfilUsuario, RolUsuario } from '../../core/types';
import {
  ROLES_SISTEMA,
  asignarRolUsuario,
  cargarUsuariosFirestore,
  conmutarEstadoUsuario,
  normalizarRol,
  obtenerDefinicionRol,
  sincronizarCuentasDesdeBackend,
  suscribirUsuariosFirestore,
  vincularCuentaAuthManual,
} from './roles.service';

export default function RolesPermisosPage() {
  const fb = useFeedback();
  const { user, rol: currentRol, perfil: currentPerfil, recargarPerfil } = useAuth();

  const [usuarios, setUsuarios] = useState<PerfilUsuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');

  // Modal de edición de rol
  const [usuarioEditar, setUsuarioEditar] = useState<PerfilUsuario | null>(null);
  const [rolSeleccionado, setRolSeleccionado] = useState<RolUsuario>('conductor');
  const [motivoCambio, setMotivoCambio] = useState('');
  const [guardandoRol, setGuardandoRol] = useState(false);

  // Modal de vinculación de cuenta de Firebase Authentication
  const [modalVincularAbierto, setModalVincularAbierto] = useState(false);
  const [vincularEmail, setVincularEmail] = useState('');
  const [vincularUid, setVincularUid] = useState('');
  const [vincularNombre, setVincularNombre] = useState('');
  const [vincularRol, setVincularRol] = useState<RolUsuario>('conductor');
  const [vincularActivo, setVincularActivo] = useState(true);
  const [guardandoVinculacion, setGuardandoVinculacion] = useState(false);

  // Sincronización en segundo plano con Cloud Functions
  const [sincronizandoBackend, setSincronizandoBackend] = useState(false);

  // Estado para copiar UID
  const [uidCopiado, setUidCopiado] = useState(false);

  const abrirModalVincular = (emailSugerido = '', nombreSugerido = '') => {
    setVincularEmail(emailSugerido);
    setVincularUid('');
    setVincularNombre(nombreSugerido || (emailSugerido ? emailSugerido.split('@')[0] : ''));
    setVincularRol('conductor');
    setVincularActivo(true);
    setModalVincularAbierto(true);
  };

  const handleGuardarVinculacion = async () => {
    if (!vincularEmail.trim() || !vincularUid.trim()) {
      fb.err('Por favor ingresa tanto el correo electrónico como el UID de Firebase Authentication.');
      return;
    }
    setGuardandoVinculacion(true);
    try {
      const res = await vincularCuentaAuthManual({
        email: vincularEmail,
        uid: vincularUid,
        nombre: vincularNombre,
        rol: vincularRol,
        activo: vincularActivo,
      });
      if (res.ok) {
        fb.ok(res.mensaje);
        setModalVincularAbierto(false);
        await cargarDatos();
      } else {
        fb.err(res.mensaje);
      }
    } catch (err: any) {
      fb.err(err.message || 'Error al vincular cuenta.');
    } finally {
      setGuardandoVinculacion(false);
    }
  };

  const handleSincronizarBackend = async () => {
    setSincronizandoBackend(true);
    try {
      const res = await sincronizarCuentasDesdeBackend();
      if (res.ok) {
        fb.ok(res.mensaje);
        await cargarDatos();
      } else if (res.modo === 'no_disponible') {
        fb.ok(res.mensaje);
        abrirModalVincular();
      } else {
        fb.err(res.mensaje);
      }
    } catch (err: any) {
      fb.err(err.message || 'Error durante la sincronización.');
    } finally {
      setSincronizandoBackend(false);
    }
  };

  const cargarDatos = async () => {
    try {
      setRefreshing(true);
      const data = await cargarUsuariosFirestore();
      setUsuarios(data);
    } catch (err: any) {
      fb.err(err.message || 'No se pudieron cargar los usuarios de Cloud Firestore.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const unsubscribe = suscribirUsuariosFirestore(
      (data) => {
        setUsuarios(data);
        setLoading(false);
        setRefreshing(false);
      },
      (err) => {
        fb.err(err.message || 'No se pudieron cargar los usuarios de Cloud Firestore.');
        setLoading(false);
        setRefreshing(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const copiarUid = (uidTexto: string) => {
    navigator.clipboard.writeText(uidTexto);
    setUidCopiado(true);
    fb.ok('UID copiado al portapapeles.');
    setTimeout(() => setUidCopiado(false), 2000);
  };

  // Filtrado de usuarios
  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      // Filtro de rol
      if (filtroRol !== 'todos') {
        const rNorm = normalizarRol(u.rol);
        if (rNorm !== filtroRol) return false;
      }
      // Filtro de estado
      if (filtroEstado === 'activos' && u.activo === false) return false;
      if (filtroEstado === 'inactivos' && u.activo !== false) return false;

      // Filtro de búsqueda
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      return (
        (u.nombre || '').toLowerCase().includes(term) ||
        (u.email || '').toLowerCase().includes(term) ||
        (u.uid || '').toLowerCase().includes(term) ||
        normalizarRol(u.rol).includes(term)
      );
    });
  }, [usuarios, filtroRol, filtroEstado, search]);

  // Métricas
  const stats = useMemo(() => {
    const total = usuarios.length;
    let admins = 0;
    let operadores = 0;
    let conductores = 0;
    let comerciales = 0;
    let inactivos = 0;

    usuarios.forEach((u) => {
      if (u.activo === false) inactivos++;
      const r = normalizarRol(u.rol);
      if (r === 'administrador') admins++;
      else if (r === 'operador') operadores++;
      else if (r === 'conductor') conductores++;
      else comerciales++;
    });

    return { total, admins, operadores, conductores, comerciales, inactivos };
  }, [usuarios]);

  const abrirModalCambioRol = (u: PerfilUsuario) => {
    setUsuarioEditar(u);
    setRolSeleccionado(normalizarRol(u.rol));
    setMotivoCambio('');
  };

  const guardarCambioRol = async () => {
    if (!usuarioEditar) return;
    const esAutoModificacion = auth?.currentUser?.uid === usuarioEditar.uid;

    if (esAutoModificacion && rolSeleccionado !== 'administrador') {
      const confirmacion = await fb.confirm({
        title: '¿Degradar tu propia cuenta?',
        message:
          'Estás a punto de quitarte los privilegios de Administrador. Si confirmas, perderás el acceso a este panel de Roles y Permisos y a los módulos administrativos.',
        confirmText: 'Sí, cambiar mi rol',
        tone: 'danger',
      });
      if (!confirmacion) return;
    }

    setGuardandoRol(true);
    try {
      const res = await asignarRolUsuario(usuarioEditar.uid, rolSeleccionado, motivoCambio);
      if (res.ok) {
        fb.ok(res.mensaje);
        setUsuarioEditar(null);
        await cargarDatos();
        if (esAutoModificacion) {
          await recargarPerfil();
        }
      } else {
        fb.err(res.mensaje);
      }
    } catch (e: any) {
      fb.err(e.message || 'Error al actualizar el rol.');
    } finally {
      setGuardandoRol(false);
    }
  };

  const toggleEstado = async (u: PerfilUsuario) => {
    const nuevoEstado = !u.activo;
    const accion = nuevoEstado ? 'activar' : 'desactivar';

    if (auth?.currentUser?.uid === u.uid) {
      fb.err('No puedes desactivar tu propia cuenta administradora.');
      return;
    }

    const confirma = await fb.confirm({
      title: `¿Confirmar ${accion} cuenta?`,
      message: nuevoEstado
        ? `La cuenta de ${u.email} volverá a tener acceso a los módulos según su rol asignado.`
        : `La cuenta de ${u.email} será bloqueada. No podrá acceder a las operaciones del ERP hasta que sea reactivada.`,
      confirmText: nuevoEstado ? 'Activar cuenta' : 'Desactivar cuenta',
      tone: nuevoEstado ? 'primary' : 'danger',
    });

    if (!confirma) return;

    const res = await conmutarEstadoUsuario(u.uid, nuevoEstado);
    if (res.ok) {
      fb.ok(res.mensaje);
      await cargarDatos();
    } else {
      fb.err(res.mensaje);
    }
  };

  const formatearFecha = (iso?: string) => {
    if (!iso || iso === 'local') return 'Sesión local';
    try {
      const f = new Date(iso);
      return isNaN(f.getTime())
        ? iso
        : f.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return iso;
    }
  };

  const columnas: Column<PerfilUsuario>[] = [
    {
      header: 'Usuario',
      render: (u) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <b style={{ color: '#0f172a' }}>{u.nombre || 'Sin nombre'}</b>
          <span style={{ fontSize: 12, color: '#64748b' }}>{u.email}</span>
        </div>
      ),
    },
    {
      header: 'UID de Firebase',
      render: (u) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <code
            style={{
              fontSize: 11,
              background: '#f1f5f9',
              padding: '2px 6px',
              borderRadius: 4,
              color: '#334155',
            }}
          >
            {u.uid}
          </code>
          <button
            className="icon-btn"
            title="Copiar UID"
            onClick={() => copiarUid(u.uid)}
            style={{ padding: 4 }}
          >
            <Copy size={13} />
          </button>
        </div>
      ),
    },
    {
      header: 'Rol asignado',
      render: (u) => {
        const def = obtenerDefinicionRol(u.rol);
        return <Badge tone={def.badgeTone}>{def.nombre}</Badge>;
      },
    },
    {
      header: 'Estado',
      render: (u) => (
        <Badge tone={u.activo !== false ? 'ok' : 'bad'}>
          {u.activo !== false ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      header: 'Fecha registro',
      render: (u) => (
        <span style={{ fontSize: 12, color: '#64748b' }}>{formatearFecha(u.creadoEn)}</span>
      ),
    },
    {
      header: 'Sincronización',
      render: (u) => (
        <Badge tone={u.creadoEn === 'local' ? 'warn' : 'ok'}>
          {u.creadoEn === 'local' ? (
            'Local contingencia'
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={12} /> Cloud Firestore
            </span>
          )}
        </Badge>
      ),
    },
    {
      header: 'Acciones',
      align: 'r',
      render: (u) => {
        const esYoMismo = auth?.currentUser?.uid === u.uid;
        return (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button
              className="btn btn-sm"
              title="Cambiar rol del usuario"
              onClick={() => abrirModalCambioRol(u)}
            >
              <UserCog size={14} /> Asignar rol
            </button>
            <button
              className={`btn btn-sm ${u.activo !== false ? 'btn-danger' : 'btn-primary'}`}
              title={u.activo !== false ? 'Desactivar cuenta' : 'Activar cuenta'}
              disabled={esYoMismo}
              onClick={() => toggleEstado(u)}
            >
              {u.activo !== false ? <UserX size={14} /> : <UserCheck size={14} />}
              {u.activo !== false ? 'Desactivar' : 'Activar'}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="Roles y permisos de acceso"
        subtitle="Gestión centralizada de identidades en Cloud Firestore, asignación de privilegios y control de acceso RBAC"
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => abrirModalVincular()}
              title="Vincular una cuenta existente de Firebase Authentication asignándole rol"
            >
              <UserPlus size={14} /> Vincular cuenta de Auth
            </button>
            <button
              className="btn btn-sm"
              onClick={handleSincronizarBackend}
              disabled={sincronizandoBackend}
              title="Descubrir y sincronizar cuentas usando Cloud Functions del servidor"
            >
              <Cloud size={14} className={sincronizandoBackend ? 'spin' : ''} />
              {sincronizandoBackend ? 'Sincronizando…' : 'Sincronizar Auth'}
            </button>
            <button className="btn btn-sm" onClick={cargarDatos} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
              {refreshing ? 'Actualizando…' : 'Refrescar'}
            </button>
          </div>
        }
      />

      {/* Tarjeta informativa de la cuenta actual / Inicialización de Google */}
      <div
        className="panel"
        style={{
          marginBottom: 16,
          background: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)',
          borderLeft: '4px solid #1e3a8a',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div
            style={{
              background: '#1e3a8a',
              color: '#fff',
              padding: 10,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <KeyRound size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0, color: '#0f172a' }}>Identidad de tu sesión actual</h4>
              <Badge tone={currentRol === 'administrador' ? 'navy' : 'warn'}>
                Rol actual: {currentRol || 'conductor'}
              </Badge>
              {auth?.currentUser && <Badge tone="ok">Firebase Authentication activo</Badge>}
            </div>

            <p style={{ margin: '6px 0 8px 0', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
              {auth?.currentUser ? (
                <>
                  Has iniciado sesión como <b>{auth.currentUser.email}</b>. Tu identificador único de Firebase es:{' '}
                  <code style={{ background: '#e2e8f0', padding: '2px 6px', borderRadius: 4, fontWeight: 'bold' }}>
                    {auth.currentUser.uid}
                  </code>
                  <button
                    className="btn btn-sm"
                    style={{ marginLeft: 8, padding: '2px 8px', height: 24, fontSize: 11 }}
                    onClick={() => copiarUid(auth?.currentUser?.uid || '')}
                  >
                    {uidCopiado ? <Check size={12} /> : <Copy size={12} />}
                    {uidCopiado ? 'Copiado' : 'Copiar mi UID'}
                  </button>
                </>
              ) : (
                <>
                  Estás operando con la sesión de contingencia local (<b>{user}</b>). Esta sesión solo tiene alcance en tu navegador.
                  Para administrar usuarios remotos en Cloud Firestore, inicia sesión con tu <b>cuenta personal de Google</b>.
                </>
              )}
            </p>

            <div
              style={{
                fontSize: 12,
                color: '#64748b',
                background: '#fff',
                padding: '8px 12px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
              }}
            >
              <b>💡 ¿Cómo configurar tu cuenta de Google como Administrador definitivo?</b>
              <br />
              1. Inicia sesión con tu cuenta de Google en la pantalla de acceso.
              <br />
              2. Copia tu UID que aparecerá en este recuadro.
              <br />
              3. En <b>Firebase Console ➔ Firestore Database ➔ Colección <code>usuarios</code></b>, ubica tu documento <code>{'{tu_uid}'}</code> y edita el campo <code>rol</code> estableciéndolo en <code>"administrador"</code>.
              <br />
              4. Pulsa el botón "Refrescar usuarios" en esta página o recarga para asumir el control administrativo permanente.
            </div>
          </div>
        </div>
      </div>

      {/* Métricas del directorio de usuarios */}
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat label="Total cuentas registradas" value={String(stats.total)} note="Usuarios en /usuarios" />
        <Stat
          label="Administradores"
          value={String(stats.admins)}
          note="Acceso administrativo total"
          accent
        />
        <Stat
          label="Operadores y Conductores"
          value={`${stats.operadores} ops / ${stats.conductores} cond`}
          note="Personal logístico asignado"
        />
      </div>

      {/* Panel principal de tabla de usuarios */}
      <div className="panel">
        <div className="panel-h" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3>Cuentas y roles registrados</h3>
            <p className="panel-subtitle">
              Usuarios reales almacenados en Cloud Firestore. Los cambios de rol se aplican en tiempo real.
            </p>
          </div>

          {/* Barra de filtros */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search" style={{ width: 220 }}>
              <Search size={15} />
              <input
                className="input"
                placeholder="Buscar por nombre, correo o UID…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 170 }}
              value={filtroRol}
              onChange={(e) => setFiltroRol(e.target.value)}
              aria-label="Filtrar por rol"
            >
              <option value="todos">Todos los roles</option>
              <option value="administrador">Administrador</option>
              <option value="operador">Operador Logístico</option>
              <option value="conductor">Conductor</option>
              <option value="ventas">Ventas</option>
              <option value="compras">Compras</option>
              <option value="almacen">Almacén</option>
            </select>

            <select
              className="select"
              style={{ width: 140 }}
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as any)}
              aria-label="Filtrar por estado"
            >
              <option value="todos">Todos los estados</option>
              <option value="activos">Solo activos</option>
              <option value="inactivos">Solo inactivos</option>
            </select>
          </div>
        </div>

        <div className="panel-b" style={{ padding: 0 }}>
          {loading ? (
            <div className="empty" style={{ padding: 40 }}>
              Cargando perfiles desde Cloud Firestore…
            </div>
          ) : (
            <Table
              columns={columnas}
              rows={usuariosFiltrados}
              empty={
                <div style={{ padding: 30, textAlign: 'center' }}>
                  <Users size={32} style={{ color: '#94a3b8', marginBottom: 8 }} />
                  <p style={{ margin: 0 }}>No se encontraron cuentas con los filtros seleccionados.</p>
                </div>
              }
            />
          )}
        </div>
      </div>

      {/* Modal para Asignar Rol */}
      <Modal
        open={!!usuarioEditar}
        onClose={() => !guardandoRol && setUsuarioEditar(null)}
        title="Asignación de rol de usuario"
        size="lg"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <button
              type="button"
              className="btn"
              disabled={guardandoRol}
              onClick={() => setUsuarioEditar(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={guardandoRol || normalizarRol(usuarioEditar?.rol) === rolSeleccionado}
              onClick={guardarCambioRol}
            >
              {guardandoRol ? 'Guardando en Firestore…' : 'Guardar y aplicar rol'}
            </button>
          </div>
        }
      >
        {usuarioEditar && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Cabecera del usuario seleccionado */}
            <div
              style={{
                background: '#f8fafc',
                padding: '12px 16px',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h4 style={{ margin: '0 0 2px 0' }}>{usuarioEditar.nombre || 'Sin nombre'}</h4>
                  <span style={{ fontSize: 13, color: '#64748b' }}>{usuarioEditar.email}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: 11, color: '#94a3b8', display: 'block' }}>Rol actual:</span>
                  <Badge tone={obtenerDefinicionRol(usuarioEditar.rol).badgeTone}>
                    {obtenerDefinicionRol(usuarioEditar.rol).nombre}
                  </Badge>
                </div>
              </div>
              <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8' }}>
                UID: <code>{usuarioEditar.uid}</code>
              </div>
            </div>

            {/* Aviso si se edita a sí mismo */}
            {auth?.currentUser?.uid === usuarioEditar.uid && (
              <div
                style={{
                  background: '#fffbeb',
                  border: '1px solid #fef3c7',
                  color: '#92400e',
                  padding: '10px 14px',
                  borderRadius: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 13,
                }}
              >
                <ShieldAlert size={18} />
                <span>
                  <b>Atención:</b> Estás modificando el rol de tu propia cuenta activa. Si te quitas el rol de Administrador, perderás acceso de inmediato a este módulo.
                </span>
              </div>
            )}

            {/* Selección de nuevo rol */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 8, display: 'block' }}>
                Selecciona el nuevo rol a asignar:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {ROLES_SISTEMA.map((r) => {
                  const seleccionado = rolSeleccionado === r.id;
                  return (
                    <div
                      key={r.id}
                      onClick={() => setRolSeleccionado(r.id)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        border: `2px solid ${seleccionado ? '#1e3a8a' : '#e2e8f0'}`,
                        background: seleccionado ? '#f0f4ff' : '#fff',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <b style={{ color: seleccionado ? '#1e3a8a' : '#1e293b' }}>{r.nombre}</b>
                        <Badge tone={r.badgeTone}>{r.id}</Badge>
                      </div>
                      <p style={{ margin: '6px 0 8px 0', fontSize: 12, color: '#64748b', lineHeight: 1.4 }}>
                        {r.descripcion}
                      </p>
                      <div style={{ fontSize: 11, color: '#475569' }}>
                        <b>Áreas autorizadas:</b> {r.areasPermitidas.join(', ')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Motivo de la asignación */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: '#334155', marginBottom: 4, display: 'block' }}>
                Motivo del cambio (para registro de auditoría):
              </label>
              <input
                className="input"
                placeholder="Ejemplo: Asignación por inicio de funciones en planta Ate"
                value={motivoCambio}
                onChange={(e) => setMotivoCambio(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de vinculación de cuenta de Firebase Authentication */}
      <Modal
        open={modalVincularAbierto}
        onClose={() => setModalVincularAbierto(false)}
        title="Vincular cuenta de Firebase Authentication"
        footer={
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', width: '100%' }}>
            <button
              className="btn"
              onClick={() => setModalVincularAbierto(false)}
              disabled={guardandoVinculacion}
            >
              Cancelar
            </button>
            <button
              className="btn btn-primary"
              onClick={handleGuardarVinculacion}
              disabled={guardandoVinculacion || !vincularEmail.trim() || !vincularUid.trim()}
            >
              {guardandoVinculacion ? 'Vinculando…' : 'Crear perfil y asignar rol'}
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              background: '#f8fafc',
              padding: '12px 14px',
              borderRadius: 6,
              border: '1px solid #e2e8f0',
              fontSize: 13,
              color: '#334155',
              lineHeight: 1.5,
            }}
          >
            <p style={{ margin: 0 }}>
              <b>💡 Aprovisionamiento administrativo de perfiles:</b>
              <br />
              Esta herramienta permite al Administrador crear el perfil en <code>/usuarios</code> para
              cualquier cuenta que ya exista en Firebase Authentication. Podrás asignarle su rol y estado de
              inmediato desde este ERP sin acceder a Firebase Console.
            </p>
          </div>

          {/* Acceso rápido a las cuentas detectadas en el proyecto */}
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#166534', display: 'block', marginBottom: 6 }}>
              Cuentas detectadas en Firebase Authentication pendientes de perfil:
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { email: 'ositomusic2006@gmail.com', nombre: 'Osito Music' },
                { email: 'solced25@gmail.com', nombre: 'Solced' },
                { email: 'proyectosc', nombre: 'Proyectos' },
              ].map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: 11, background: '#fff', border: '1px solid #86efac' }}
                  onClick={() => {
                    setVincularEmail(acc.email);
                    setVincularNombre(acc.nombre);
                  }}
                >
                  + {acc.email}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 11, color: '#15803d', marginTop: 6, display: 'block' }}>
              Haz clic para autocompletar el correo, luego pega su UID correspondiente.
            </span>
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#334155', marginBottom: 4, display: 'block' }}>
              Correo electrónico de Authentication: *
            </label>
            <input
              className="input"
              type="email"
              placeholder="ejemplo@correo.com"
              value={vincularEmail}
              onChange={(e) => setVincularEmail(e.target.value)}
            />
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#334155', marginBottom: 4, display: 'block' }}>
              UID de Firebase Authentication: *
            </label>
            <input
              className="input"
              placeholder="Pega el UID de Firebase Authentication (desde Firebase Console ➔ Authentication)"
              value={vincularUid}
              onChange={(e) => setVincularUid(e.target.value)}
            />
            <span style={{ fontSize: 11, color: '#64748b', marginTop: 2, display: 'block' }}>
              El UID identifica de forma unívoca a la cuenta y será el ID del documento en <code>/usuarios/{'{UID}'}</code>.
            </span>
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#334155', marginBottom: 4, display: 'block' }}>
              Nombre del colaborador (opcional):
            </label>
            <input
              className="input"
              placeholder="Nombre y apellido"
              value={vincularNombre}
              onChange={(e) => setVincularNombre(e.target.value)}
            />
          </div>

          <div>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6, display: 'block' }}>
              Rol inicial a asignar:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {ROLES_SISTEMA.map((r) => {
                const sel = vincularRol === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => setVincularRol(r.id)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: `2px solid ${sel ? '#1e3a8a' : '#e2e8f0'}`,
                      background: sel ? '#f0f4ff' : '#fff',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <b style={{ color: sel ? '#1e3a8a' : '#1e293b' }}>{r.nombre}</b>
                      <Badge tone={r.badgeTone}>{r.id}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <input
              type="checkbox"
              id="vincularActivoCheck"
              checked={vincularActivo}
              onChange={(e) => setVincularActivo(e.target.checked)}
            />
            <label htmlFor="vincularActivoCheck" style={{ fontSize: 13, color: '#334155', cursor: 'pointer' }}>
              Activar cuenta inmediatamente con acceso habilitado
            </label>
          </div>
        </div>
      </Modal>
    </>
  );
}
