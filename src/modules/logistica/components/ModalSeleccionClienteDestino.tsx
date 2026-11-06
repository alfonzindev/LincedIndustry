import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Phone,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import { useCollection } from '../../../core/store';
import type { Cliente } from '../../../core/types';

interface ModalSeleccionClienteDestinoProps {
  open: boolean;
  onClose: () => void;
  selectedId: string;
  onSelect: (cliente: Cliente) => void;
  onGeolocalizarCliente?: (cliente: Cliente) => void;
}

export function ModalSeleccionClienteDestino({
  open,
  onClose,
  selectedId,
  onSelect,
  onGeolocalizarCliente,
}: ModalSeleccionClienteDestinoProps) {
  const clientes = useCollection<Cliente>('clientes');
  const [query, setQuery] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'geolocalizados' | 'pendientes'>('todos');
  const [tempSelectedId, setTempSelectedId] = useState('');

  useEffect(() => {
    if (open) {
      setQuery('');
      setFiltroEstado('todos');
      setTempSelectedId(selectedId || (clientes[0]?.id ?? ''));
    }
  }, [open, selectedId, clientes]);

  const clientesFiltrados = useMemo(() => {
    return clientes.filter((c) => {
      const cLat = (c as any).lat ?? (c as any).coordenadas?.lat;
      const cLng = (c as any).lng ?? (c as any).coordenadas?.lng;
      const tieneCoord =
        typeof cLat === 'number' &&
        typeof cLng === 'number' &&
        !isNaN(cLat) &&
        !isNaN(cLng);

      if (filtroEstado === 'geolocalizados' && !tieneCoord) return false;
      if (filtroEstado === 'pendientes' && tieneCoord) return false;

      if (query.trim()) {
        const q = query.toLowerCase();
        const nom = (c.nombre || '').toLowerCase();
        const doc = (c.numDoc || '').toLowerCase();
        const dir = (c.direccion || '').toLowerCase();
        const id = (c.id || '').toLowerCase();
        const email = (c.email || '').toLowerCase();
        const coincide =
          nom.includes(q) ||
          doc.includes(q) ||
          dir.includes(q) ||
          id.includes(q) ||
          email.includes(q);
        if (!coincide) return false;
      }
      return true;
    });
  }, [clientes, query, filtroEstado]);

  const selectedClient = useMemo(() => {
    return clientes.find((c) => c.id === tempSelectedId) ?? null;
  }, [clientes, tempSelectedId]);

  const handleConfirmar = () => {
    if (!selectedClient) return;
    onSelect(selectedClient);
    onClose();
  };

  const handleIniciarGeoloc = (cli: Cliente, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onClose();
    if (onGeolocalizarCliente) {
      onGeolocalizarCliente(cli);
    }
  };

  const countGeoloc = useMemo(() => {
    return clientes.filter((c) => {
      const lat = (c as any).lat ?? (c as any).coordenadas?.lat;
      const lng = (c as any).lng ?? (c as any).coordenadas?.lng;
      return typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng);
    }).length;
  }, [clientes]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Selección Dinámica de Destino Logístico (Clientes Registrados)"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {selectedClient ? (
              <span>
                Cliente seleccionado: <b>{selectedClient.nombre}</b> ({selectedClient.tipoDoc}: {selectedClient.numDoc})
              </span>
            ) : (
              <span>Ningún cliente seleccionado</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedClient}
              onClick={handleConfirmar}
              style={{ background: '#dc2626', borderColor: '#b91c1c' }}
            >
              <Check size={16} />
              <span>Confirmar como Destino</span>
            </button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Cabecera explicativa */}
        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', color: '#475569' }}>
          <b>Catálogo de Clientes:</b> Selecciona el cliente de destino para el despacho. Puedes registrar o corregir la ubicación geográfica de cualquier cliente directamente haciendo clic en <b>«Geolocalizar en mapa»</b>.
        </div>

        {/* Barra de Búsqueda y Filtros de Estado Geográfico */}
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
            <input
              type="text"
              className="input"
              placeholder="Buscar por nombre, RUC/DNI, dirección o código de cliente…"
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

          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setFiltroEstado('todos')}
              style={{
                fontSize: '12px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: filtroEstado === 'todos' ? '#dc2626' : '#cbd5e1',
                background: filtroEstado === 'todos' ? '#fef2f2' : '#ffffff',
                color: filtroEstado === 'todos' ? '#b91c1c' : '#475569',
                fontWeight: filtroEstado === 'todos' ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              Todos ({clientes.length})
            </button>
            <button
              type="button"
              onClick={() => setFiltroEstado('geolocalizados')}
              style={{
                fontSize: '12px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: filtroEstado === 'geolocalizados' ? '#059669' : '#cbd5e1',
                background: filtroEstado === 'geolocalizados' ? '#ecfdf5' : '#ffffff',
                color: filtroEstado === 'geolocalizados' ? '#065f46' : '#475569',
                fontWeight: filtroEstado === 'geolocalizados' ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              En mapa ({countGeoloc})
            </button>
            <button
              type="button"
              onClick={() => setFiltroEstado('pendientes')}
              style={{
                fontSize: '12px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: filtroEstado === 'pendientes' ? '#d97706' : '#cbd5e1',
                background: filtroEstado === 'pendientes' ? '#fffbeb' : '#ffffff',
                color: filtroEstado === 'pendientes' ? '#92400e' : '#475569',
                fontWeight: filtroEstado === 'pendientes' ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              Pendientes ({clientes.length - countGeoloc})
            </button>
          </div>
        </div>

        {/* Listado de Clientes con estado y acciones */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto' }}>
          {clientesFiltrados.map((cli) => {
            const isSelected = cli.id === tempSelectedId;
            const cLat = (cli as any).lat ?? (cli as any).coordenadas?.lat;
            const cLng = (cli as any).lng ?? (cli as any).coordenadas?.lng;
            const tieneCoord =
              typeof cLat === 'number' &&
              typeof cLng === 'number' &&
              !isNaN(cLat) &&
              !isNaN(cLng);

            return (
              <div
                key={cli.id}
                onClick={() => setTempSelectedId(cli.id)}
                style={{
                  border: isSelected ? '2px solid #dc2626' : '1px solid #e2e8f0',
                  background: isSelected ? '#fff5f5' : '#ffffff',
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
                      background: isSelected ? '#fee2e2' : '#f1f5f9',
                      border: '1px solid',
                      borderColor: isSelected ? '#fca5a5' : '#e2e8f0',
                      color: isSelected ? '#dc2626' : '#475569',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <User size={18} />
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <b style={{ fontSize: '14px', color: '#0f172a' }}>{cli.nombre}</b>
                      <span style={{ fontSize: '11px', background: '#f1f5f9', padding: '1px 6px', borderRadius: '4px', color: '#475569', border: '1px solid #cbd5e1' }}>
                        {cli.tipoDoc}: {cli.numDoc}
                      </span>
                      <code style={{ fontSize: '11px', color: '#94a3b8' }}>ID: {cli.id}</code>
                      {tieneCoord ? (
                        <span style={{ fontSize: '11px', color: '#059669', background: '#ecfdf5', padding: '2px 8px', borderRadius: '4px', border: '1px solid #a7f3d0', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                          <CheckCircle2 size={12} />
                          En mapa [{cLat.toFixed(4)}, {cLng.toFixed(4)}]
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
                        {cli.direccion || 'Sin dirección física registrada'}
                      </span>
                    </div>

                    {(cli.telefono || cli.email) && (
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px', display: 'flex', gap: '12px' }}>
                        {cli.telefono && <span>Tel: {cli.telefono}</span>}
                        {cli.email && <span>Email: {cli.email}</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  {!tieneCoord ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={(e) => handleIniciarGeoloc(cli, e)}
                      title="Registrar ubicación geográfica en el mapa para este cliente"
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
                      onClick={(e) => handleIniciarGeoloc(cli, e)}
                      title="Corregir ubicación geográfica del cliente en el mapa"
                      style={{ fontSize: '11px', padding: '4px 8px' }}
                    >
                      Editar GPS
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onSelect(cli);
                      onClose();
                    }}
                    style={{
                      fontSize: '11px',
                      padding: '4px 10px',
                      background: isSelected ? '#dc2626' : undefined,
                      borderColor: isSelected ? '#b91c1c' : undefined,
                      color: isSelected ? '#ffffff' : undefined,
                    }}
                  >
                    Seleccionar
                  </button>
                </div>
              </div>
            );
          })}

          {clientesFiltrados.length === 0 && (
            <div style={{ textAlign: 'center', padding: '30px 10px', color: '#94a3b8', fontSize: '13px' }}>
              No se encontraron clientes con el filtro aplicado.
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
