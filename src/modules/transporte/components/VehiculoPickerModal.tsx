import { useMemo, useState } from 'react';
import { Check, Search, Truck, X } from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge, SearchBox, Table, matches } from '../../../core/ui/Kit';
import type { TipoVehiculo, Vehiculo } from '../../../core/types';

interface VehiculoPickerModalProps {
  open: boolean;
  onClose: () => void;
  vehiculos: Vehiculo[];
  vehiculoSeleccionadoId?: string;
  envioVehiculoActualId?: string;
  onSelect: (vehiculo: Vehiculo) => void;
}

export function VehiculoPickerModal({
  open,
  onClose,
  vehiculos,
  vehiculoSeleccionadoId,
  envioVehiculoActualId,
  onSelect,
}: VehiculoPickerModalProps) {
  const [q, setQ] = useState('');

  // Filtrar únicamente vehículos activos y disponibles (o el actualmente asignado a este envío)
  const vehiculosElegibles = useMemo(() => {
    return vehiculos.filter(
      (v) =>
        v.activo !== false &&
        (v.estado === 'disponible' || v.id === envioVehiculoActualId || v.id === vehiculoSeleccionadoId)
    );
  }, [vehiculos, envioVehiculoActualId, vehiculoSeleccionadoId]);

  const filasFiltradas = useMemo(() => {
    return vehiculosElegibles
      .filter((v) =>
        matches([v.placa, v.codigo, v.marca, v.modelo, String(v.anio), v.tipo, v.observaciones], q)
      )
      .sort((a, b) => a.placa.localeCompare(b.placa, 'es'));
  }, [vehiculosElegibles, q]);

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

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Seleccionar vehículo"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted, #64748b)' }}>
            Mostrando <b>{filasFiltradas.length}</b> de <b>{vehiculosElegibles.length}</b> unidades vehiculares disponibles
          </div>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancelar
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--muted, #64748b)', margin: 0 }}>
          Selecciona una unidad de transporte disponible para asignar la carga del envío. Se muestran únicamente las unidades operativas no asignadas a otras rutas.
        </p>

        <div className="toolbar" style={{ display: 'flex', gap: '10px' }}>
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Buscar por placa, código interno, marca o modelo..."
          />
        </div>

        <Table
          rows={filasFiltradas}
          empty={
            <>
              <b>{q ? 'No se encontraron coincidencias' : 'No hay vehículos disponibles'}</b>
              {q
                ? 'Prueba con otra placa o modelo de vehículo.'
                : 'Todas las unidades de transporte están actualmente asignadas, en ruta o en mantenimiento.'}
            </>
          }
          columns={[
            {
              header: 'Placa / Código',
              render: (v) => {
                const esActual = v.id === vehiculoSeleccionadoId;
                return (
                  <div className="entity-cell">
                    <div
                      className="entity-avatar"
                      style={{
                        background: esActual ? '#dcfce7' : '#f0fdf4',
                        color: esActual ? '#15803d' : '#16a34a',
                      }}
                    >
                      <Truck size={16} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <b style={{ letterSpacing: '0.5px' }}>{v.placa}</b>
                        {esActual && <Badge tone="ok">Seleccionado</Badge>}
                        {v.id === envioVehiculoActualId && v.id !== vehiculoSeleccionadoId && (
                          <Badge tone="navy">Asignado a este envío</Badge>
                        )}
                      </div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted, #64748b)' }}>
                        {v.codigo || v.id}
                      </span>
                    </div>
                  </div>
                );
              },
            },
            {
              header: 'Marca / Modelo / Año',
              render: (v) => (
                <div>
                  <b>{v.marca} {v.modelo || ''}</b>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted, #64748b)' }}>
                    Año: {v.anio || '—'}
                  </div>
                </div>
              ),
            },
            {
              header: 'Carrocería',
              render: (v) => <Badge tone="navy">{tipoLabel(v.tipo)}</Badge>,
            },
            {
              header: 'Capacidad de Carga',
              render: (v) => (
                <div>
                  <b>{v.capacidadKg.toLocaleString('es-PE')} kg</b>
                  <div style={{ fontSize: '0.76rem', color: 'var(--muted, #64748b)' }}>
                    {v.capacidadM3 ? `${v.capacidadM3} m³` : 'Sin cubicaje'}
                  </div>
                </div>
              ),
            },
            {
              header: 'Disponibilidad',
              render: (v) => {
                if (v.id === envioVehiculoActualId) {
                  return <Badge tone="navy">En este envío</Badge>;
                }
                return <Badge tone="ok">Disponible</Badge>;
              },
            },
            {
              header: '',
              align: 'r' as const,
              render: (v) => {
                const esActual = v.id === vehiculoSeleccionadoId;
                return (
                  <button
                    type="button"
                    className={`btn btn-sm ${esActual ? 'btn-outline' : 'btn-primary'}`}
                    onClick={() => {
                      onSelect(v);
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
