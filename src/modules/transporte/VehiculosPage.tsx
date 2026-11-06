import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, Plus, Search, Trash2, Truck, Wrench, XCircle } from 'lucide-react';
import { Badge, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import type { EstadoVehiculo, TipoVehiculo, Vehiculo } from '../../core/types';
import {
  cambiarEstadoVehiculo,
  eliminarVehiculo,
  guardarVehiculo,
  suscribirVehiculos,
} from './transporte.service';

type VehiculoDraft = Omit<Vehiculo, 'id'> & { id?: string };

const blankVehiculo = (): VehiculoDraft => ({
  codigo: `VEH-${Math.floor(100 + Math.random() * 900)}`,
  placa: '',
  marca: '',
  modelo: '',
  anio: new Date().getFullYear(),
  tipo: 'camion_reparto',
  capacidadKg: 3500,
  capacidadM3: 15,
  estado: 'disponible',
  activo: true,
  observaciones: '',
});

export default function VehiculosPage() {
  const fb = useFeedback();
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [draft, setDraft] = useState<VehiculoDraft | null>(null);

  useEffect(() => {
    const unsub = suscribirVehiculos(
      (data) => {
        setVehiculos(data);
        setCargando(false);
      },
      (err) => {
        console.warn('[VehiculosPage] Error en suscripción:', err);
        setCargando(false);
      }
    );
    return () => unsub();
  }, []);

  const rows = useMemo(() => {
    return [...vehiculos]
      .filter((v) => (filtroEstado === 'todos' ? true : v.estado === filtroEstado))
      .filter((v) => (filtroTipo === 'todos' ? true : v.tipo === filtroTipo))
      .filter((v) =>
        matches([v.codigo, v.placa, v.marca, v.modelo, String(v.anio), v.tipo, v.observaciones], q)
      )
      .sort((a, b) => a.placa.localeCompare(b.placa, 'es'));
  }, [vehiculos, filtroEstado, filtroTipo, q]);

  const disponiblesCount = vehiculos.filter((v) => v.estado === 'disponible' && v.activo !== false).length;
  const enRutaCount = vehiculos.filter((v) => v.estado === 'en_ruta' || v.estado === 'asignado').length;
  const mantenimientoCount = vehiculos.filter(
    (v) => v.estado === 'en_mantenimiento' || v.estado === 'mantenimiento' || v.estado === 'taller'
  ).length;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const placa = draft.placa.trim().toUpperCase();
    const marca = draft.marca.trim();
    const modelo = draft.modelo?.trim() || '';
    const capacidadKg = Number(draft.capacidadKg);
    const capacidadM3 = draft.capacidadM3 ? Number(draft.capacidadM3) : undefined;
    const anio = Number(draft.anio) || new Date().getFullYear();

    if (!placa) {
      return fb.err('Ingresa la placa del vehículo.');
    }
    if (!marca) {
      return fb.err('Ingresa la marca del vehículo.');
    }
    if (isNaN(capacidadKg) || capacidadKg <= 0) {
      return fb.err('La capacidad de carga en kilogramos debe ser mayor a 0.');
    }
    if (capacidadM3 !== undefined && (isNaN(capacidadM3) || capacidadM3 < 0)) {
      return fb.err('El volumen en metros cúbicos no puede ser negativo.');
    }

    // Validar duplicado de placa
    const existePlaca = vehiculos.some(
      (v) => v.placa.toUpperCase() === placa && v.id !== draft.id
    );
    if (existePlaca) {
      return fb.err('Ya existe un vehículo registrado con esta placa vehicular.');
    }

    // Validar duplicado de código
    const codigo = draft.codigo?.trim().toUpperCase();
    if (codigo) {
      const existeCod = vehiculos.some(
        (v) => (v.codigo || v.id).toUpperCase() === codigo && v.id !== draft.id
      );
      if (existeCod) {
        return fb.err('Ya existe un vehículo registrado con este código interno.');
      }
    }

    try {
      const res = await guardarVehiculo({
        ...draft,
        id: draft.id || '',
        placa,
        marca,
        modelo,
        anio,
        capacidadKg,
        capacidadM3,
        codigo: codigo || placa,
      } as Vehiculo);

      if (!res.ok) {
        fb.err(`No se pudo sincronizar con Firestore: ${res.mensaje}`);
      } else {
        fb.ok(draft.id ? 'Vehículo actualizado correctamente.' : 'Vehículo registrado en Firestore.');
      }
      setDraft(null);
    } catch (err: any) {
      fb.err(`Error al guardar vehículo: ${err.message}`);
    }
  };

  const handleToggleEstado = async (v: Vehiculo, nuevoEstado: EstadoVehiculo) => {
    try {
      await cambiarEstadoVehiculo(v.id, nuevoEstado);
      fb.ok(`Vehículo ${v.placa} marcado como ${nuevoEstado}.`);
    } catch (err: any) {
      fb.err(`Error al cambiar estado: ${err.message}`);
    }
  };

  const handleToggleActivo = async (v: Vehiculo) => {
    const nuevoActivo = v.activo === false ? true : false;
    try {
      await guardarVehiculo({
        ...v,
        activo: nuevoActivo,
        estado: nuevoActivo ? 'disponible' : 'inactivo',
      });
      fb.ok(`Vehículo ${v.placa} ${nuevoActivo ? 'activado' : 'desactivado'}.`);
    } catch (err: any) {
      fb.err(`Error al actualizar estado activo: ${err.message}`);
    }
  };

  const handleEliminar = async (v: Vehiculo) => {
    const ok = await fb.confirm({
      title: 'Eliminar vehículo',
      tone: 'danger',
      confirmText: 'Eliminar',
      message: `¿Estás seguro de retirar el vehículo ${v.marca} ${v.modelo || ''} (Placa ${v.placa}) del catálogo de transporte?`,
      details: [
        ['Código', v.codigo || v.id],
        ['Placa', v.placa],
        ['Capacidad', `${v.capacidadKg.toLocaleString('es-PE')} kg`],
      ],
    });
    if (!ok) return;

    try {
      await eliminarVehiculo(v.id);
      fb.ok('Vehículo eliminado del catálogo.');
    } catch (err: any) {
      fb.err(`Error al eliminar: ${err.message}`);
    }
  };

  const badgeEstado = (estado: EstadoVehiculo, activo?: boolean) => {
    if (activo === false || estado === 'inactivo') {
      return <Badge>Inactivo</Badge>;
    }
    switch (estado) {
      case 'disponible':
        return <Badge tone="ok">Disponible</Badge>;
      case 'en_ruta':
      case 'asignado':
        return <Badge tone="navy">En ruta</Badge>;
      case 'en_mantenimiento':
      case 'mantenimiento':
      case 'taller':
        return <Badge tone="warn">En mantenimiento</Badge>;
      default:
        return <Badge>{estado}</Badge>;
    }
  };

  const tipoLabel = (tipo: TipoVehiculo) => {
    switch (tipo) {
      case 'camion_mediano':
        return 'Camión Mediano';
      case 'camion_pesado':
        return 'Camión Pesado';
      case 'camion_reparto':
        return 'Camión Reparto';
      case 'trailer':
        return 'Tráiler / Semirremolque';
      case 'furgoneta':
        return 'Furgoneta Ligera';
      default:
        return tipo;
    }
  };

  return (
    <>
      <PageHeader
        title="Directorio de Vehículos"
        subtitle="Flota de transporte terrestre, capacidades de carga, cubicaje y disponibilidad operativa"
        actions={
          <button className="btn btn-primary" onClick={() => setDraft(blankVehiculo())}>
            <Plus size={16} /> Registrar vehículo
          </button>
        }
      />

      <div className="grid g3 stats-row">
        <Stat
          label="Vehículos disponibles"
          value={String(disponiblesCount)}
          note="Listos para asignación de nuevos envíos"
          accent
        />
        <Stat
          label="Vehículos en servicio / ruta"
          value={String(enRutaCount)}
          note="Asignados a órdenes logísticas en curso"
        />
        <Stat
          label="En mantenimiento / taller"
          value={String(mantenimientoCount)}
          note="Fuera de operación temporal"
        />
      </div>

      <div className="panel">
        <div className="panel-h panel-h-wrap">
          <div>
            <h3>Flota de vehículos LincedIndustry</h3>
            <p className="panel-subtitle">
              Supervisa las unidades de transporte, tipos de carrocería y estados mecánicos.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              className="input-select"
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              style={{ width: 'auto', padding: '6px 12px' }}
            >
              <option value="todos">Todos los tipos</option>
              <option value="camion_reparto">Camión Reparto</option>
              <option value="camion_mediano">Camión Mediano</option>
              <option value="camion_pesado">Camión Pesado</option>
              <option value="trailer">Tráiler</option>
              <option value="furgoneta">Furgoneta</option>
            </select>
            <select
              className="input-select"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              style={{ width: 'auto', padding: '6px 12px' }}
            >
              <option value="todos">Todos los estados</option>
              <option value="disponible">Disponibles</option>
              <option value="en_ruta">En ruta / Asignados</option>
              <option value="mantenimiento">Mantenimiento</option>
              <option value="inactivo">Inactivos</option>
            </select>
            <Badge>{rows.length} unidades</Badge>
          </div>
        </div>

        <div className="panel-b toolbar-row">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Buscar por placa, código interno, marca, modelo o tipo..."
          />
        </div>

        <Table
          rows={rows}
          empty={
            <>
              <b>{q ? 'No se encontraron coincidencias' : 'Todavía no hay vehículos registrados'}</b>
              {q
                ? 'Prueba con otra placa o modelo.'
                : 'Registra un vehículo con el botón superior o impórtalos en Configuración → Catálogos del sistema.'}
            </>
          }
          columns={[
            {
              header: 'Código / Placa',
              render: (v) => (
                <div className="entity-cell">
                  <div className="entity-avatar" style={{ background: '#f0fdf4' }}>
                    <Truck size={16} color="#15803d" />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem', letterSpacing: '0.5px' }}>
                        {v.placa}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted, #64748b)' }}>
                      {v.codigo || v.id}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              header: 'Marca / Modelo / Año',
              render: (v) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{v.marca} {v.modelo || ''}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted, #64748b)' }}>
                    Año: {v.anio || '—'}
                  </div>
                </div>
              ),
            },
            {
              header: 'Tipo de Carrocería',
              render: (v) => (
                <div>
                  <Badge tone="navy">{tipoLabel(v.tipo)}</Badge>
                </div>
              ),
            },
            {
              header: 'Capacidad de Carga',
              render: (v) => (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {v.capacidadKg.toLocaleString('es-PE')} kg
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted, #64748b)' }}>
                    {v.capacidadM3 ? `${v.capacidadM3} m³` : 'Volumen no especificado'}
                  </div>
                </div>
              ),
            },
            {
              header: 'Estado Operativo',
              render: (v) => (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {badgeEstado(v.estado, v.activo)}
                  {v.observaciones && (
                    <span style={{ fontSize: '0.72rem', color: 'var(--muted, #64748b)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {v.observaciones}
                    </span>
                  )}
                </div>
              ),
            },
            {
              header: 'Acciones',
              align: 'r' as const,
              render: (v) => (
                <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                  <button
                    className="btn-icon"
                    title="Editar vehículo"
                    onClick={() => setDraft({ ...v })}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    className="btn-icon"
                    title={v.activo === false ? 'Activar unidad' : 'Desactivar unidad'}
                    onClick={() => handleToggleActivo(v)}
                  >
                    {v.activo === false ? (
                      <CheckCircle2 size={15} color="#16a34a" />
                    ) : (
                      <XCircle size={15} color="#6b7280" />
                    )}
                  </button>
                  <button
                    className="btn-icon"
                    title={
                      v.estado === 'en_mantenimiento' || v.estado === 'mantenimiento'
                        ? 'Enviar a disponible'
                        : 'Poner en mantenimiento'
                    }
                    onClick={() =>
                      handleToggleEstado(
                        v,
                        v.estado === 'en_mantenimiento' || v.estado === 'mantenimiento'
                          ? 'disponible'
                          : 'en_mantenimiento'
                      )
                    }
                  >
                    <Wrench
                      size={15}
                      color={
                        v.estado === 'en_mantenimiento' || v.estado === 'mantenimiento'
                          ? '#16a34a'
                          : '#d97706'
                      }
                    />
                  </button>
                  <button
                    className="btn-icon text-danger"
                    title="Eliminar de la flota"
                    onClick={() => handleEliminar(v)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Modal Registrar / Editar Vehículo */}
      {draft && (
        <Modal
          open={Boolean(draft)}
          title={draft.id ? 'Editar vehículo' : 'Registrar nuevo vehículo'}
          onClose={() => setDraft(null)}
        >
          <form onSubmit={handleSave} className="form-grid">
            <div className="grid g2">
              <Field label="Código interno">
                <input
                  className="input-text"
                  value={draft.codigo || ''}
                  onChange={(e) => setDraft({ ...draft, codigo: e.target.value.toUpperCase() })}
                  placeholder="Ej. VEH-001"
                  required
                />
              </Field>
              <Field label="Placa vehicular">
                <input
                  className="input-text"
                  value={draft.placa}
                  onChange={(e) => setDraft({ ...draft, placa: e.target.value.toUpperCase() })}
                  placeholder="Ej. ABC-123"
                  required
                />
              </Field>
            </div>

            <div className="grid g3">
              <Field label="Marca">
                <input
                  className="input-text"
                  value={draft.marca}
                  onChange={(e) => setDraft({ ...draft, marca: e.target.value })}
                  placeholder="Ej. Volvo, Isuzu"
                  required
                />
              </Field>
              <Field label="Modelo">
                <input
                  className="input-text"
                  value={draft.modelo || ''}
                  onChange={(e) => setDraft({ ...draft, modelo: e.target.value })}
                  placeholder="Ej. FMX 460"
                />
              </Field>
              <Field label="Año de fabricación">
                <input
                  type="number"
                  className="input-text"
                  value={draft.anio || ''}
                  onChange={(e) => setDraft({ ...draft, anio: Number(e.target.value) })}
                  min={1990}
                  max={new Date().getFullYear() + 1}
                />
              </Field>
            </div>

            <div className="grid g3">
              <Field label="Tipo de vehículo">
                <select
                  className="input-select"
                  value={draft.tipo}
                  onChange={(e) => setDraft({ ...draft, tipo: e.target.value as any })}
                >
                  <option value="camion_reparto">Camión Reparto</option>
                  <option value="camion_mediano">Camión Mediano</option>
                  <option value="camion_pesado">Camión Pesado</option>
                  <option value="trailer">Tráiler / Semirremolque</option>
                  <option value="furgoneta">Furgoneta</option>
                </select>
              </Field>
              <Field label="Capacidad (kg)">
                <input
                  type="number"
                  className="input-text"
                  value={draft.capacidadKg}
                  onChange={(e) => setDraft({ ...draft, capacidadKg: Number(e.target.value) })}
                  min={100}
                  step={50}
                  required
                />
              </Field>
              <Field label="Volumen (m³)">
                <input
                  type="number"
                  className="input-text"
                  value={draft.capacidadM3 ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      capacidadM3: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  min={0}
                  step={0.5}
                  placeholder="Opcional"
                />
              </Field>
            </div>

            <div className="grid g2">
              <Field label="Estado operativo inicial">
                <select
                  className="input-select"
                  value={draft.estado}
                  onChange={(e) => setDraft({ ...draft, estado: e.target.value as any })}
                >
                  <option value="disponible">Disponible (Apto para ruta)</option>
                  <option value="asignado">Asignado a envío</option>
                  <option value="en_ruta">En ruta</option>
                  <option value="mantenimiento">En mantenimiento preventivo</option>
                  <option value="inactivo">Inactivo / Fuera de servicio</option>
                </select>
              </Field>
              <Field label="Unidad activa">
                <select
                  className="input-select"
                  value={draft.activo !== false ? 'si' : 'no'}
                  onChange={(e) => setDraft({ ...draft, activo: e.target.value === 'si' })}
                >
                  <option value="si">Sí (Visible en catálogo y asignaciones)</option>
                  <option value="no">No (Desactivada temporalmente)</option>
                </select>
              </Field>
            </div>

            <Field label="Observaciones">
              <textarea
                className="input-text"
                rows={2}
                value={draft.observaciones || ''}
                onChange={(e) => setDraft({ ...draft, observaciones: e.target.value })}
                placeholder="Equipamiento especial, tipo de carrocería, restricciones..."
              />
            </Field>

            <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 15 }}>
              <button type="button" className="btn btn-outline" onClick={() => setDraft(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                {draft.id ? 'Guardar cambios' : 'Registrar vehículo'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
