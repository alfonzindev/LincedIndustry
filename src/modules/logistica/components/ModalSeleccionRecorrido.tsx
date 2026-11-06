import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  MapPin,
  Truck,
  User,
  ArrowRight,
  Route,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Package,
  Calendar,
  X,
  ChevronRight,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import type { EnvioDespacho, EstadoEnvio } from '../../../core/types';
import { validarRequisitosSimulacion } from '../simulador.service';
import { normalizarEstadoEnvio } from '../envios.service';
import { fmtDate } from '../../../core/format';

interface ModalSeleccionRecorridoProps {
  open: boolean;
  onClose: () => void;
  envios: EnvioDespacho[];
  envioSeleccionado: EnvioDespacho | null;
  onSeleccionarEnvio: (envio: EnvioDespacho) => void;
}

type FiltroEstado = 'todos' | 'pendiente' | 'preparado' | 'en_transito' | 'entregado';

export function ModalSeleccionRecorrido({
  open,
  onClose,
  envios,
  envioSeleccionado,
  onSeleccionarEnvio,
}: ModalSeleccionRecorridoProps) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');

  // Filtrado reactivo en memoria sobre envíos reales
  const enviosFiltrados = useMemo(() => {
    return envios.filter((env) => {
      const q = busqueda.toLowerCase().trim();
      const st = normalizarEstadoEnvio(env.estado);

      // Filtro por estado
      if (filtroEstado !== 'todos') {
        if (filtroEstado === 'en_transito') {
          if (st !== 'en_transito' && st !== 'en_ruta') return false;
        } else if (st !== filtroEstado) {
          return false;
        }
      }

      // Filtro por término de búsqueda
      if (!q) return true;

      const coincideOperacion = (env.numeroOperacion || '').toLowerCase().includes(q);
      const coincideId = env.id.toLowerCase().includes(q);
      const coincideCliente = (env.destinoNombre || env.clienteNombre || '').toLowerCase().includes(q);
      const coincideDestino = (env.destinoDireccion || '').toLowerCase().includes(q);
      const coincideOrigen = (env.origenNombre || '').toLowerCase().includes(q);
      const coincideConductor = (env.conductorNombre || '').toLowerCase().includes(q);
      const coincidePlaca = (env.vehiculoPlaca || '').toLowerCase().includes(q);

      return (
        coincideOperacion ||
        coincideId ||
        coincideCliente ||
        coincideDestino ||
        coincideOrigen ||
        coincideConductor ||
        coincidePlaca
      );
    });
  }, [envios, busqueda, filtroEstado]);

  // Contadores por estado
  const contadores = useMemo(() => {
    const counts: Record<FiltroEstado, number> = {
      todos: envios.length,
      pendiente: 0,
      preparado: 0,
      en_transito: 0,
      entregado: 0,
    };
    envios.forEach((env) => {
      const st = normalizarEstadoEnvio(env.estado);
      if (st === 'pendiente' || st === 'pendiente_asignacion') counts.pendiente++;
      else if (st === 'preparado' || st === 'asignado') counts.preparado++;
      else if (st === 'en_transito' || st === 'en_ruta') counts.en_transito++;
      else if (st === 'entregado') counts.entregado++;
    });
    return counts;
  }, [envios]);

  if (!open) return null;

  const renderBadgeEstado = (stRaw: EstadoEnvio) => {
    const st = normalizarEstadoEnvio(stRaw);
    switch (st) {
      case 'entregado':
        return <Badge tone="ok">Entregado</Badge>;
      case 'en_transito':
      case 'en_ruta':
        return <Badge tone="navy">En tránsito</Badge>;
      case 'preparado':
      case 'asignado':
        return <Badge tone="warn">Preparado</Badge>;
      case 'pendiente':
      case 'pendiente_asignacion':
        return <Badge>Pendiente</Badge>;
      case 'cancelado':
        return <Badge tone="bad">Cancelado</Badge>;
      default:
        return <Badge>{st}</Badge>;
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="🧭 Seleccionar Recorrido de Transporte"
      size="xl"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '78vh' }}>
        {/* Descripción y Controles de Búsqueda */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
            Consulta los envíos y despachos disponibles para visualizar su recorrido vial y monitorear su estado.
          </p>

          <div
            style={{
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
              flexWrap: 'wrap',
              background: '#f8fafc',
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
            }}
          >
            {/* Input de Búsqueda */}
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94a3b8',
                }}
              />
              <input
                type="text"
                className="input"
                style={{
                  width: '100%',
                  paddingLeft: '36px',
                  fontSize: '13px',
                  background: '#ffffff',
                }}
                placeholder="Buscar por N° venta, cliente, código, destino, conductor o placa..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoFocus
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#94a3b8',
                    padding: 0,
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Píldoras de Filtro por Estado */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {(
                [
                  { key: 'todos', label: 'Todos', count: contadores.todos },
                  { key: 'pendiente', label: 'Pendientes', count: contadores.pendiente },
                  { key: 'preparado', label: 'Preparados', count: contadores.preparado },
                  { key: 'en_transito', label: 'En tránsito', count: contadores.en_transito },
                  { key: 'entregado', label: 'Entregados', count: contadores.entregado },
                ] as const
              ).map((f) => {
                const activo = filtroEstado === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFiltroEstado(f.key)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: activo ? 700 : 500,
                      border: activo ? '1px solid #0284c7' : '1px solid #cbd5e1',
                      background: activo ? '#0284c7' : '#ffffff',
                      color: activo ? '#ffffff' : '#475569',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>{f.label}</span>
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '1px 5px',
                        borderRadius: '10px',
                        background: activo ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                        color: activo ? '#ffffff' : '#64748b',
                      }}
                    >
                      {f.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Listado de Tarjetas */}
        <div
          style={{
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: '14px',
            padding: '2px',
            maxHeight: 'calc(78vh - 160px)',
          }}
        >
          {enviosFiltrados.length === 0 ? (
            <div
              style={{
                gridColumn: '1 / -1',
                padding: '48px 24px',
                textAlign: 'center',
                background: '#f8fafc',
                borderRadius: '12px',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
              }}
            >
              <Route size={36} style={{ margin: '0 auto 12px', color: '#94a3b8' }} />
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>
                No se encontraron recorridos
              </div>
              <p style={{ margin: '6px auto 0', fontSize: '13px', maxWidth: '420px' }}>
                {busqueda || filtroEstado !== 'todos'
                  ? 'No hay registros que coincidan con los criterios de búsqueda o filtro seleccionados.'
                  : 'Aún no se han emitido ventas con despacho ni registrado transferencias en el sistema.'}
              </p>
              {(busqueda || filtroEstado !== 'todos') && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setBusqueda('');
                    setFiltroEstado('todos');
                  }}
                  style={{ marginTop: '14px', fontSize: '12px' }}
                >
                  Restablecer filtros
                </button>
              )}
            </div>
          ) : (
            enviosFiltrados.map((env) => {
              const diag = validarRequisitosSimulacion(env);
              const esSeleccionado = envioSeleccionado?.id === env.id;
              const stNormal = normalizarEstadoEnvio(env.estado);

              // Chequear si faltan datos de coordenadas
              const faltaOrigenGps = !env.origenCoordenadas;
              const faltaDestinoGps = !env.destinoCoordenadas;
              const faltaConductor = !env.conductorNombre && !env.conductorUid;
              const faltaVehiculo = !env.vehiculoPlaca;

              return (
                <div
                  key={env.id}
                  style={{
                    background: esSeleccionado ? '#f0f9ff' : '#ffffff',
                    border: esSeleccionado ? '2px solid #0284c7' : '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                    boxShadow: esSeleccionado
                      ? '0 6px 18px rgba(2, 132, 199, 0.15)'
                      : '0 2px 6px rgba(15, 23, 42, 0.04)',
                    transition: 'border-color 0.15s, box-shadow 0.15s',
                  }}
                >
                  {/* Cabecera de la Tarjeta */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '14px',
                            fontWeight: 800,
                            color: '#0f172a',
                            fontFamily: 'monospace',
                          }}
                        >
                          {env.numeroOperacion || env.referenciaOrigenId || 'OPERACIÓN'}
                        </span>
                        {renderBadgeEstado(env.estado)}
                        {esSeleccionado && (
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              background: '#0284c7',
                              color: '#ffffff',
                              padding: '2px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            ACTIVO EN PANEL
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                        Código: <b style={{ color: '#334155' }}>{env.id}</b> · {env.tipoOrigen.toUpperCase()}
                      </div>
                    </div>

                    {env.distanciaEstimadaKm ? (
                      <div
                        style={{
                          background: '#f1f5f9',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#0369a1',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Route size={12} />
                        <span>{env.distanciaEstimadaKm.toFixed(1)} km</span>
                      </div>
                    ) : null}
                  </div>

                  {/* Cuerpo: Cliente, Origen y Destino */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                      {env.destinoNombre || env.clienteNombre || 'Cliente Registrado'}
                    </div>

                    {/* Origen ➔ Destino */}
                    <div
                      style={{
                        background: '#f8fafc',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#475569' }}>
                        <Building2 size={14} style={{ color: '#0284c7', flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>{env.origenNombre}</span>
                          {env.origenDireccion && (
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{env.origenDireccion}</div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#475569' }}>
                        <MapPin size={14} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>
                            {env.destinoDireccion || 'Dirección de entrega'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Conductor y Vehículo */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '12px',
                        color: '#64748b',
                        flexWrap: 'wrap',
                        gap: '6px',
                        paddingTop: '2px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <User size={13} style={{ color: '#0284c7' }} />
                        <span style={{ color: env.conductorNombre ? '#1e293b' : '#94a3b8' }}>
                          {env.conductorNombre || 'Sin conductor'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Truck size={13} style={{ color: '#0284c7' }} />
                        <span style={{ color: env.vehiculoPlaca ? '#1e293b' : '#94a3b8' }}>
                          Placa: <b>{env.vehiculoPlaca || 'Sin asignar'}</b>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Advertencias de datos incompletos (si las hay) */}
                  {(faltaOrigenGps || faltaDestinoGps) && (
                    <div
                      style={{
                        background: '#fffbeb',
                        border: '1px solid #fef3c7',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '11px',
                        color: '#b45309',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                      <span>
                        Faltan coordenadas geográficas de {faltaOrigenGps && faltaDestinoGps ? 'origen y destino' : faltaOrigenGps ? 'origen' : 'destino'}.
                      </span>
                    </div>
                  )}

                  {/* Botón de Selección */}
                  <div style={{ paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                    <button
                      type="button"
                      className={`btn ${esSeleccionado ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => {
                        onSeleccionarEnvio(env);
                        onClose();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        padding: '9px 14px',
                        cursor: 'pointer',
                      }}
                    >
                      {esSeleccionado ? (
                        <>
                          <CheckCircle2 size={15} />
                          Recorrido actualmente en panel
                        </>
                      ) : (
                        <>
                          <span>Seleccionar recorrido</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pie del modal */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: '10px',
            borderTop: '1px solid #e2e8f0',
            fontSize: '12px',
            color: '#64748b',
          }}
        >
          <div>
            Mostrando <b>{enviosFiltrados.length}</b> de <b>{envios.length}</b> envíos registrados
          </div>
          <button
            type="button"
            className="btn"
            onClick={onClose}
            style={{ padding: '8px 18px', fontSize: '13px' }}
          >
            Cerrar ventana
          </button>
        </div>
      </div>
    </Modal>
  );
}
