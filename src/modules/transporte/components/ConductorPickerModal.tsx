import { useMemo, useState } from 'react';
import { Check, Search, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge, SearchBox, Table, matches } from '../../../core/ui/Kit';
import type { ConductorAsignable } from '../transporte.service';

interface ConductorPickerModalProps {
  open: boolean;
  onClose: () => void;
  conductores: ConductorAsignable[];
  conductorSeleccionadoId?: string;
  onSelect: (conductor: ConductorAsignable) => void;
}

export function ConductorPickerModal({
  open,
  onClose,
  conductores,
  conductorSeleccionadoId,
  onSelect,
}: ConductorPickerModalProps) {
  const [q, setQ] = useState('');

  // Filtrar estrictamente conductores autorizados y activos
  const conductoresActivos = useMemo(() => {
    return conductores.filter((c) => c.activo === true);
  }, [conductores]);

  // Búsqueda interactiva por nombre, documento, correo, licencia o teléfono
  const filasFiltradas = useMemo(() => {
    return conductoresActivos
      .filter((c) =>
        matches([c.nombre, c.numeroDocumento, c.tipoDocumento, c.email, c.licencia, c.categoriaLicencia, c.telefono, c.codigo], q)
      )
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [conductoresActivos, q]);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Seleccionar conductor"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted, #64748b)' }}>
            Mostrando <b>{filasFiltradas.length}</b> de <b>{conductoresActivos.length}</b> conductores activos autorizados
          </div>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancelar
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--muted, #64748b)', margin: 0 }}>
          Selecciona un conductor autorizado para la asignación de la orden logística. Únicamente se muestran los perfiles habilitados y activos con rol de conducción en el sistema.
        </p>

        <div className="toolbar" style={{ display: 'flex', gap: '10px' }}>
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Buscar por nombre, documento, número de licencia o correo..."
          />
        </div>

        <Table
          rows={filasFiltradas}
          empty={
            <>
              <b>{q ? 'No se encontraron coincidencias' : 'No hay conductores disponibles'}</b>
              {q
                ? 'Prueba con otro nombre, número de documento, licencia o correo.'
                : 'No se encontraron conductores activos con rol «conductor» en el sistema.'}
            </>
          }
          columns={[
            {
              header: 'Conductor / Código',
              render: (c) => {
                const esActual = c.uid === conductorSeleccionadoId || c.id === conductorSeleccionadoId;
                return (
                  <div className="entity-cell">
                    <div
                      className="entity-avatar"
                      style={{
                        background: esActual ? 'var(--navy-subtle, #e0f2fe)' : '#f1f5f9',
                        color: esActual ? '#0284c7' : '#64748b',
                      }}
                    >
                      <Users size={16} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <b>{c.nombre}</b>
                        {esActual && (
                          <Badge tone="ok">Seleccionado</Badge>
                        )}
                      </div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted, #64748b)' }}>
                        {c.codigo || c.id}
                      </span>
                    </div>
                  </div>
                );
              },
            },
            {
              header: 'Documento',
              render: (c) => (
                <div style={{ fontSize: '0.82rem' }}>
                  {c.numeroDocumento ? (
                    <div>
                      <span style={{ fontSize: '0.74rem', color: 'var(--muted, #64748b)', marginRight: 4 }}>
                        {c.tipoDocumento || 'DNI'}:
                      </span>
                      <b>{c.numeroDocumento}</b>
                    </div>
                  ) : (
                    <span style={{ color: 'var(--muted, #64748b)', fontSize: '0.78rem' }}>Sin doc.</span>
                  )}
                </div>
              ),
            },
            {
              header: 'Licencia / Cat.',
              render: (c) => (
                <div>
                  {c.licencia ? (
                    <div>
                      <b style={{ fontSize: '0.86rem' }}>{c.licencia}</b>
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted, #64748b)' }}>
                        Cat: <b>{c.categoriaLicencia || 'A-I'}</b>
                      </div>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted, #64748b)' }}>—</span>
                  )}
                </div>
              ),
            },
            {
              header: 'Contacto',
              render: (c) => (
                <div style={{ fontSize: '0.82rem' }}>
                  <div>{c.telefono || 'Sin teléfono'}</div>
                  <div style={{ color: 'var(--muted, #64748b)', fontSize: '0.76rem' }}>{c.email || ''}</div>
                </div>
              ),
            },
            {
              header: 'Cuenta Firebase',
              render: (c) => (
                <div>
                  {c.esUsuarioAuth ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <ShieldCheck size={14} color="#059669" />
                      <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>
                        {c.email || 'Cuenta vinculada'}
                      </span>
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted, #64748b)' }}>
                      Perfil local
                    </span>
                  )}
                </div>
              ),
            },
            {
              header: 'Estado',
              render: (c) => (
                <Badge tone={c.activo ? 'ok' : 'bad'}>
                  {c.activo ? 'Activo' : 'Inactivo'}
                </Badge>
              ),
            },
            {
              header: '',
              align: 'r' as const,
              render: (c) => {
                const esActual = c.uid === conductorSeleccionadoId || c.id === conductorSeleccionadoId;
                return (
                  <button
                    type="button"
                    className={`btn btn-sm ${esActual ? 'btn-outline' : 'btn-primary'}`}
                    onClick={() => {
                      onSelect(c);
                      onClose();
                    }}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {esActual ? (
                      <>
                        <Check size={13} style={{ marginRight: 4 }} /> Elegido
                      </>
                    ) : (
                      'Seleccionar'
                    )}
                  </button>
                );
              },
            },
          ]}
        />
      </div>
    </Modal>
  );
}
