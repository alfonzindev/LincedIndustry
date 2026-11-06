import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Link2, Plus, Search, Shield, Trash2, Unlink, UserCheck, Users, XCircle } from 'lucide-react';
import { Badge, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import type { Conductor, PerfilUsuario } from '../../core/types';
import {
  cambiarEstadoConductor,
  eliminarConductor,
  guardarConductor,
  suscribirConductores,
  vincularConductorAUsuario,
} from './transporte.service';
import { cargarUsuariosFirestore } from '../administracion/roles.service';

type ConductorDraft = Omit<Conductor, 'id'> & { id?: string };

const blankConductor = (): ConductorDraft => ({
  codigo: `COND-${Math.floor(100 + Math.random() * 900)}`,
  nombres: '',
  apellidos: '',
  tipoDocumento: 'DNI',
  numeroDocumento: '',
  telefono: '',
  correo: '',
  licenciaConducir: '',
  categoriaLicencia: 'A-IIb',
  fechaVencimientoLicencia: '',
  estado: 'activo',
  observaciones: '',
});

export default function ConductoresPage() {
  const fb = useFeedback();
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [usuariosAuth, setUsuariosAuth] = useState<PerfilUsuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activo' | 'inactivo'>('todos');
  const [draft, setDraft] = useState<ConductorDraft | null>(null);
  const [vinculando, setVinculando] = useState<Conductor | null>(null);
  const [selectedUid, setSelectedUid] = useState<string>('');

  // Suscripción en tiempo real a conductores
  useEffect(() => {
    const unsub = suscribirConductores(
      (data) => {
        setConductores(data);
        setCargando(false);
      },
      (err) => {
        console.warn('[ConductoresPage] Error en suscripción:', err);
        setCargando(false);
      }
    );
    return () => unsub();
  }, []);

  // Cargar lista de usuarios con perfiles en Firestore para vinculación
  useEffect(() => {
    cargarUsuariosFirestore()
      .then((users) => setUsuariosAuth(users))
      .catch((err) => console.warn('[ConductoresPage] No se pudieron cargar usuarios de Firestore:', err));
  }, []);

  const rows = useMemo(() => {
    return [...conductores]
      .filter((c) => (filtroEstado === 'todos' ? true : c.estado === filtroEstado))
      .filter((c) =>
        matches(
          [
            c.codigo,
            c.nombres,
            c.apellidos,
            c.numeroDocumento,
            c.licenciaConducir,
            c.correo,
            c.telefono,
            c.usuarioEmail,
          ],
          q
        )
      )
      .sort((a, b) => (a.nombres + a.apellidos).localeCompare(b.nombres + b.apellidos, 'es'));
  }, [conductores, filtroEstado, q]);

  const activosCount = conductores.filter((c) => c.estado === 'activo').length;
  const vinculadosCount = conductores.filter((c) => Boolean(c.usuarioUid)).length;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const nombres = draft.nombres.trim();
    const apellidos = draft.apellidos.trim();
    const numDoc = draft.numeroDocumento.trim();
    const licencia = draft.licenciaConducir.trim();

    if (!nombres || !apellidos) {
      return fb.err('Ingresa los nombres y apellidos del conductor.');
    }
    if (!numDoc) {
      return fb.err('Ingresa el número de documento de identidad.');
    }
    if (!licencia) {
      return fb.err('Ingresa el número de licencia de conducir.');
    }

    // Validar duplicado de documento o código
    const existeDoc = conductores.some(
      (c) => c.numeroDocumento === numDoc && c.id !== draft.id
    );
    if (existeDoc) {
      return fb.err('Ya existe un conductor registrado con este número de documento.');
    }

    const existeLic = conductores.some(
      (c) => c.licenciaConducir.toUpperCase() === licencia.toUpperCase() && c.id !== draft.id
    );
    if (existeLic) {
      return fb.err('Ya existe un conductor registrado con esta licencia de conducir.');
    }

    try {
      const res = await guardarConductor({
        ...draft,
        id: draft.id || '',
        nombres,
        apellidos,
        numeroDocumento: numDoc,
        licenciaConducir: licencia.toUpperCase(),
      } as Conductor);

      if (!res.ok) {
        fb.err(`No se pudo sincronizar con Firestore: ${res.mensaje}`);
      } else {
        fb.ok(draft.id ? 'Conductor actualizado correctamente.' : 'Conductor registrado en Firestore.');
      }
      setDraft(null);
    } catch (err: any) {
      fb.err(`Error al guardar: ${err.message}`);
    }
  };

  const handleToggleEstado = async (c: Conductor) => {
    const nuevo = c.estado === 'activo' ? 'inactivo' : 'activo';
    try {
      await cambiarEstadoConductor(c.id, nuevo);
      fb.ok(`Conductor marcado como ${nuevo}.`);
    } catch (err: any) {
      fb.err(`Error al cambiar estado: ${err.message}`);
    }
  };

  const handleEliminar = async (c: Conductor) => {
    const ok = await fb.confirm({
      title: 'Eliminar conductor',
      tone: 'danger',
      confirmText: 'Eliminar',
      message: `¿Estás seguro de retirar a ${c.nombres} ${c.apellidos} del catálogo de transporte?`,
      details: [
        ['Código', c.codigo || c.id],
        ['Documento', `${c.tipoDocumento} ${c.numeroDocumento}`],
        ['Licencia', c.licenciaConducir],
      ],
    });
    if (!ok) return;

    try {
      await eliminarConductor(c.id);
      fb.ok('Conductor eliminado del catálogo.');
    } catch (err: any) {
      fb.err(`Error al eliminar: ${err.message}`);
    }
  };

  const handleVincular = async () => {
    if (!vinculando) return;
    if (!selectedUid) {
      return fb.err('Selecciona una cuenta de usuario para vincular.');
    }

    const usuario = usuariosAuth.find((u) => u.uid === selectedUid);
    const email = usuario?.email || selectedUid;

    try {
      await vincularConductorAUsuario(vinculando.id, selectedUid, email);
      fb.ok(`Conductor vinculado exitosamente a ${email}.`);
      setVinculando(null);
      setSelectedUid('');
    } catch (err: any) {
      fb.err(`Error al vincular: ${err.message}`);
    }
  };

  const handleDesvincular = async (c: Conductor) => {
    const ok = await fb.confirm({
      title: 'Desvincular cuenta de usuario',
      confirmText: 'Desvincular',
      message: `Se quitará la vinculación entre el perfil de transporte de ${c.nombres} ${c.apellidos} y la cuenta ${c.usuarioEmail || c.usuarioUid}.`,
    });
    if (!ok) return;

    try {
      await vincularConductorAUsuario(c.id, '', '');
      fb.ok('Cuenta desvinculada del conductor.');
    } catch (err: any) {
      fb.err(`Error al desvincular: ${err.message}`);
    }
  };

  return (
    <>
      <PageHeader
        title="Directorio de Conductores"
        subtitle="Gestión del personal de transporte, licencias de conducir y vinculación con cuentas autorizadas"
        actions={
          <button className="btn btn-primary" onClick={() => setDraft(blankConductor())}>
            <Plus size={16} /> Registrar conductor
          </button>
        }
      />

      <div className="grid g3 stats-row">
        <Stat
          label="Total conductores"
          value={String(conductores.length)}
          note={cargando ? 'Sincronizando con Firestore...' : 'Catálogo maestro de transporte'}
        />
        <Stat
          label="Conductores activos"
          value={String(activosCount)}
          note="Disponibles para asignación de envíos"
          accent
        />
        <Stat
          label="Vinculados con Firebase Auth"
          value={String(vinculadosCount)}
          note="Cuentas con acceso y rol en el sistema"
        />
      </div>

      <div className="panel">
        <div className="panel-h panel-h-wrap">
          <div>
            <h3>Personal de transporte registrado</h3>
            <p className="panel-subtitle">
              Consulta las licencias vigentes, estados de servicio y cuentas de acceso asociadas.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              className="input-select"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as any)}
              style={{ width: 'auto', padding: '6px 12px' }}
            >
              <option value="todos">Todos los estados</option>
              <option value="activo">Solo activos</option>
              <option value="inactivo">Solo inactivos</option>
            </select>
            <Badge>{rows.length} registros</Badge>
          </div>
        </div>

        <div className="panel-b toolbar-row">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Buscar por código, nombres, DNI, licencia o correo..."
          />
        </div>

        <Table
          rows={rows}
          empty={
            <>
              <b>{q ? 'No se encontraron coincidencias' : 'Todavía no hay conductores registrados'}</b>
              {q
                ? 'Prueba con otro código, nombre o número de licencia.'
                : 'Registra un conductor con el botón superior o impórtalos en Configuración → Catálogos del sistema.'}
            </>
          }
          columns={[
            {
              header: 'Código / Nombre',
              render: (c) => (
                <div className="entity-cell">
                  <div className="entity-avatar" style={{ background: c.estado === 'activo' ? 'var(--navy-subtle, #e0f2fe)' : '#f3f4f6' }}>
                    <Users size={16} color={c.estado === 'activo' ? '#0369a1' : '#6b7280'} />
                  </div>
                  <div>
                    <b>
                      {c.nombres} {c.apellidos}
                    </b>
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted, #64748b)' }}>
                      {c.codigo || c.id}
                      {c.esDemo && <span style={{ marginLeft: 6, color: '#f59e0b', fontWeight: 600 }}>[Demo CSV]</span>}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              header: 'Documento',
              render: (c) => (
                <div>
                  <Badge tone="navy">{c.tipoDocumento}</Badge>
                  <span className="doc-number" style={{ marginLeft: 6, fontWeight: 500 }}>
                    {c.numeroDocumento}
                  </span>
                </div>
              ),
            },
            {
              header: 'Contacto',
              render: (c) => (
                <div style={{ fontSize: '0.85rem' }}>
                  <div>{c.telefono || 'Sin teléfono'}</div>
                  <div style={{ color: 'var(--muted, #64748b)' }}>{c.correo || 'Sin correo'}</div>
                </div>
              ),
            },
            {
              header: 'Licencia / Cat.',
              render: (c) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{c.licenciaConducir}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted, #64748b)' }}>
                    Cat: <span style={{ fontWeight: 600 }}>{c.categoriaLicencia || 'A-I'}</span>
                    {c.fechaVencimientoLicencia && (
                      <span style={{ marginLeft: 6 }}>· Vence: {c.fechaVencimientoLicencia}</span>
                    )}
                  </div>
                </div>
              ),
            },
            {
              header: 'Cuenta Auth',
              render: (c) =>
                c.usuarioUid ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Shield size={14} color="#059669" />
                    <span style={{ fontSize: '0.82rem', fontWeight: 500, color: '#059669' }}>
                      {c.usuarioEmail || c.usuarioUid.slice(0, 8)}
                    </span>
                    <button
                      className="btn-icon"
                      title="Desvincular cuenta"
                      onClick={() => handleDesvincular(c)}
                      style={{ padding: 2, background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                      <Unlink size={13} color="#dc2626" />
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-outline"
                    style={{ fontSize: '0.75rem', padding: '3px 8px', height: 'auto' }}
                    onClick={() => {
                      setVinculando(c);
                      setSelectedUid('');
                    }}
                  >
                    <Link2 size={12} style={{ marginRight: 4 }} /> Vincular
                  </button>
                ),
            },
            {
              header: 'Estado',
              render: (c) => (
                <button
                  onClick={() => handleToggleEstado(c)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                  title="Clic para cambiar estado"
                >
                  <Badge tone={c.estado === 'activo' ? 'ok' : undefined}>
                    {c.estado === 'activo' ? 'Activo' : 'Inactivo'}
                  </Badge>
                </button>
              ),
            },
            {
              header: 'Acciones',
              align: 'r' as const,
              render: (c) => (
                <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                  <button
                    className="btn-icon"
                    title="Editar datos"
                    onClick={() => setDraft({ ...c })}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    className="btn-icon"
                    title={c.estado === 'activo' ? 'Desactivar conductor' : 'Activar conductor'}
                    onClick={() => handleToggleEstado(c)}
                  >
                    {c.estado === 'activo' ? <XCircle size={15} color="#ea580c" /> : <CheckCircle2 size={15} color="#16a34a" />}
                  </button>
                  <button
                    className="btn-icon text-danger"
                    title="Eliminar conductor"
                    onClick={() => handleEliminar(c)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Modal Registrar / Editar Conductor */}
      {draft && (
        <Modal
          open={Boolean(draft)}
          title={draft.id ? 'Editar conductor' : 'Registrar nuevo conductor'}
          onClose={() => setDraft(null)}
        >
          <form onSubmit={handleSave} className="form-grid">
            <Field label="Código interno">
              <input
                className="input-text"
                value={draft.codigo || ''}
                onChange={(e) => setDraft({ ...draft, codigo: e.target.value.toUpperCase() })}
                placeholder="Ej. COND-001"
                required
              />
            </Field>

            <div className="grid g2">
              <Field label="Nombres">
                <input
                  className="input-text"
                  value={draft.nombres}
                  onChange={(e) => setDraft({ ...draft, nombres: e.target.value })}
                  placeholder="Nombres completos"
                  required
                />
              </Field>
              <Field label="Apellidos">
                <input
                  className="input-text"
                  value={draft.apellidos}
                  onChange={(e) => setDraft({ ...draft, apellidos: e.target.value })}
                  placeholder="Apellidos completos"
                  required
                />
              </Field>
            </div>

            <div className="grid g2">
              <Field label="Tipo de documento">
                <select
                  className="input-select"
                  value={draft.tipoDocumento}
                  onChange={(e) => setDraft({ ...draft, tipoDocumento: e.target.value as any })}
                >
                  <option value="DNI">DNI (Perú)</option>
                  <option value="RUC">RUC</option>
                  <option value="CE">Carné de extranjería</option>
                  <option value="PASAPORTE">Pasaporte</option>
                </select>
              </Field>
              <Field label="Número de documento">
                <input
                  className="input-text"
                  value={draft.numeroDocumento}
                  onChange={(e) => setDraft({ ...draft, numeroDocumento: e.target.value.trim() })}
                  placeholder="Número de identidad"
                  required
                />
              </Field>
            </div>

            <div className="grid g2">
              <Field label="Teléfono / Celular">
                <input
                  className="input-text"
                  value={draft.telefono || ''}
                  onChange={(e) => setDraft({ ...draft, telefono: e.target.value })}
                  placeholder="+51 987 654 321"
                />
              </Field>
              <Field label="Correo electrónico">
                <input
                  type="email"
                  className="input-text"
                  value={draft.correo || ''}
                  onChange={(e) => setDraft({ ...draft, correo: e.target.value })}
                  placeholder="conductor@lincedindustry.com"
                />
              </Field>
            </div>

            <div className="grid g3">
              <Field label="Licencia de conducir">
                <input
                  className="input-text"
                  value={draft.licenciaConducir}
                  onChange={(e) => setDraft({ ...draft, licenciaConducir: e.target.value.toUpperCase() })}
                  placeholder="Ej. Q12345678"
                  required
                />
              </Field>
              <Field label="Categoría">
                <select
                  className="input-select"
                  value={draft.categoriaLicencia || 'A-IIb'}
                  onChange={(e) => setDraft({ ...draft, categoriaLicencia: e.target.value })}
                >
                  <option value="A-I">A-I (Particular)</option>
                  <option value="A-IIa">A-IIa (Taxis / Vans)</option>
                  <option value="A-IIb">A-IIb (Camión ligero / Cúster)</option>
                  <option value="A-IIIa">A-IIIa (Omnibús)</option>
                  <option value="A-IIIb">A-IIIb (Camión pesado)</option>
                  <option value="A-IIIc">A-IIIc (Tráiler / Semirremolque)</option>
                </select>
              </Field>
              <Field label="Fecha de vencimiento">
                <input
                  type="date"
                  className="input-text"
                  value={draft.fechaVencimientoLicencia || ''}
                  onChange={(e) => setDraft({ ...draft, fechaVencimientoLicencia: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Estado">
              <select
                className="input-select"
                value={draft.estado}
                onChange={(e) => setDraft({ ...draft, estado: e.target.value as any })}
              >
                <option value="activo">Activo (Habilitado para asignar envíos)</option>
                <option value="inactivo">Inactivo (Suspendido temporalmente)</option>
              </select>
            </Field>

            <Field label="Observaciones">
              <textarea
                className="input-text"
                rows={2}
                value={draft.observaciones || ''}
                onChange={(e) => setDraft({ ...draft, observaciones: e.target.value })}
                placeholder="Anotaciones médicas, historial de ruta, etc."
              />
            </Field>

            <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 15 }}>
              <button type="button" className="btn btn-outline" onClick={() => setDraft(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                {draft.id ? 'Guardar cambios' : 'Registrar conductor'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Vincular Conductor con Cuenta Firebase Auth */}
      {vinculando && (
        <Modal
          open={Boolean(vinculando)}
          title={`Vincular a ${vinculando.nombres} ${vinculando.apellidos}`}
          onClose={() => setVinculando(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--muted, #64748b)', margin: 0 }}>
              Selecciona la cuenta de Firebase Authentication para asociar este registro físico de conductor.
              Esto permite que el usuario acceda con sus credenciales y reciba notificaciones o asignaciones.
            </p>

            <Field label="Cuenta de usuario autorizada en Firestore (/usuarios)">
              <select
                className="input-select"
                value={selectedUid}
                onChange={(e) => setSelectedUid(e.target.value)}
              >
                <option value="">-- Seleccionar usuario --</option>
                {usuariosAuth.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.nombre || u.email} ({u.email}) · Rol: {u.rol} {u.activo ? '' : '(Inactivo)'}
                  </option>
                ))}
              </select>
            </Field>

            <div style={{ background: '#f8fafc', padding: 12, borderRadius: 6, fontSize: '0.82rem', border: '1px solid #e2e8f0' }}>
              <div><b>Conductor:</b> {vinculando.nombres} {vinculando.apellidos}</div>
              <div><b>Licencia:</b> {vinculando.licenciaConducir} ({vinculando.categoriaLicencia})</div>
              <div><b>Documento:</b> {vinculando.tipoDocumento} {vinculando.numeroDocumento}</div>
            </div>

            <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setVinculando(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleVincular}
                disabled={!selectedUid}
              >
                Confirmar vinculación
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
