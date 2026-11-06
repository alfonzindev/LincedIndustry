import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Search,
  Warehouse,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import { useCollection } from '../../../core/store';
import type { Almacen } from '../../../core/types';

interface ModalSeleccionAlmacenOrigenProps {
  open: boolean;
  onClose: () => void;
  selectedId: string;
  onSelect: (almacen: Almacen) => void;
  onGeolocalizarAlmacen?: (almacen: Almacen) => void;
}

export function ModalSeleccionAlmacenOrigen({
  open,
  onClose,
  selectedId,
  onSelect,
  onGeolocalizarAlmacen,
}: ModalSeleccionAlmacenOrigenProps) {
  const almacenes = useCollection<Almacen>('almacenes');
  const [query, setQuery] = useState('');
  const [tempSelectedId, setTempSelectedId] = useState('');

  useEffect(() => {
    if (open) {
      setQuery('');
      setTempSelectedId(selectedId || (almacenes[0]?.id ?? ''));
    }
  }, [open, selectedId, almacenes]);

  // Filtrado reactivo únicamente sobre almacenes registrados (Regla: Origen exclusivo LincedIndustry)
  const almacenesFiltrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return almacenes;
    return almacenes.filter((a) => {
      const id = (a.id || '').toLowerCase();
      const nom = (a.nombre || '').toLowerCase();
      const ubi = (a.ubicacion || '').toLowerCase();
      return id.includes(q) || nom.includes(q) || ubi.includes(q);
    });
  }, [almacenes, query]);

  const selectedWarehouse = useMemo(() => {
    return almacenes.find((a) => a.id === tempSelectedId) ?? null;
  }, [almacenes, tempSelectedId]);

  const handleConfirmar = () => {
    if (!selectedWarehouse) return;
    onSelect(selectedWarehouse);
    onClose();
  };

  const handleIniciarGeoloc = (alm: Almacen, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onClose();
    if (onGeolocalizarAlmacen) {
      onGeolocalizarAlmacen(alm);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Selección Dinámica de Origen Logístico (Almacenes LincedIndustry)"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {selectedWarehouse ? (
              <span>
                Seleccionado: <b>{selectedWarehouse.nombre}</b> (Código: <code>{selectedWarehouse.id}</code>)
              </span>
            ) : (
              <span>Ningún almacén seleccionado</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedWarehouse}
              onClick={handleConfirmar}
              style={{ background: '#059669', borderColor: '#047857' }}
            >
              <Check size={16} />
              <span>Confirmar como Origen</span>
            </button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Cabecera explicativa y buscador */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', color: '#475569' }}>
          <b>Regla de negocio:</b> El origen de un despacho debe ser exclusivamente uno de los almacenes registrados de LincedIndustry Bebidas S.A.C. La sede corporativa y los clientes no son admitidos como origen logístico.
        </div>

        <div style={{ position: 'relative' }}>
          <input
            type="text"
            className="input"
            placeholder="Buscar almacén por código, nombre o dirección física…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: '100%', paddingLeft: '36px' }}
          />
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Listado de almacenes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '360px', overflowY: 'auto' }}>
          {almacenesFiltrados.map((alm) => {
            const isSelected = alm.id === tempSelectedId;
            const almLat = (alm as any).lat ?? (alm as any).coordenadas?.lat;
            const almLng = (alm as any).lng ?? (alm as any).coordenadas?.lng;
            const tieneCoord =
              typeof almLat === 'number' &&
              typeof almLng === 'number' &&
              !isNaN(almLat) &&
              !isNaN(almLng);

            return (
              <div
                key={alm.id}
                onClick={() => setTempSelectedId(alm.id)}
                style={{
                  border: isSelected ? '2px solid #059669' : '1px solid #e2e8f0',
                  background: isSelected ? '#f0fdf4' : '#ffffff',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      background: isSelected ? '#dcfce7' : '#edf5fd',
                      border: '1px solid',
                      borderColor: isSelected ? '#86efac' : '#d0e4f7',
                      color: isSelected ? '#15803d' : '#1e4f88',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Warehouse size={18} />
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <b style={{ fontSize: '14px', color: '#0f172a' }}>{alm.nombre}</b>
                      <code style={{ fontSize: '11px', background: '#e2e8f0', padding: '1px 6px', borderRadius: '4px', color: '#475569' }}>
                        {alm.id}
                      </code>
                      {tieneCoord ? (
                        <span style={{ fontSize: '11px', color: '#059669', background: '#ecfdf5', padding: '2px 8px', borderRadius: '4px', border: '1px solid #a7f3d0', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                          <CheckCircle2 size={12} />
                          En mapa [{almLat.toFixed(4)}, {almLng.toFixed(4)}]
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#d97706', background: '#fffbeb', padding: '2px 8px', borderRadius: '4px', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                          <Clock size={12} />
                          Pendiente de geolocalización
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={13} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {alm.ubicacion || 'Dirección física no especificada'}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  {!tieneCoord ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={(e) => handleIniciarGeoloc(alm, e)}
                      title="Registrar ubicación geográfica de este almacén en el mapa"
                      style={{
                        background: '#d97706',
                        borderColor: '#b45309',
                        color: '#ffffff',
                        fontSize: '11px',
                        padding: '4px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <Compass size={13} />
                      <span>Geolocalizar en mapa</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={(e) => handleIniciarGeoloc(alm, e)}
                      title="Corregir ubicación geográfica en el mapa"
                      style={{ fontSize: '11px', padding: '4px 8px' }}
                    >
                      Editar GPS
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onSelect(alm);
                      onClose();
                    }}
                    style={{
                      fontSize: '11px',
                      padding: '4px 10px',
                      background: isSelected ? '#059669' : undefined,
                      borderColor: isSelected ? '#047857' : undefined,
                      color: isSelected ? '#ffffff' : undefined,
                    }}
                  >
                    Seleccionar
                  </button>
                </div>
              </div>
            );
          })}

          {almacenesFiltrados.length === 0 && (
            <div style={{ textAlign: 'center', padding: '30px 10px', color: '#94a3b8', fontSize: '13px' }}>
              No se encontraron almacenes con el criterio de búsqueda "{query}".
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
