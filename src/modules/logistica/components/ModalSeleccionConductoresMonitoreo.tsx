import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Filter,
  Navigation,
  Radio,
  Search,
  Truck,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import type { EnvioDespacho, TelemetriaConductorLive } from '../../../core/types';
import type { EstadoConductorGps } from '../gps.service';
import { fmtDateTime } from '../../../core/format';

export interface ModalSeleccionConductoresMonitoreoProps {
  open: boolean;
  onClose: () => void;
  conductoresLive: EstadoConductorGps[];
  conductoresRegistrados?: { uid: string; nombre: string; email?: string }[];
  envios?: EnvioDespacho[];
  seleccionadosUids: string[]; // 'todos' o lista de UIDs seleccionados
  onSeleccionarConductores: (uids: string[]) => void;
}

export function ModalSeleccionConductoresMonitoreo({
  open,
  onClose,
  conductoresLive,
  conductoresRegistrados = [],
  envios = [],
  seleccionadosUids,
  onSeleccionarConductores,
}: ModalSeleccionConductoresMonitoreoProps) {
  const [busqueda, setBusqueda] = useState('');
  const [uidsLocales, setUidsLocales] = useState<string[]>(seleccionadosUids);

  // Clasificar conductores con telemetría vs conductores registrados sin señal activa
  const conductoresConLiveUids = new Set(conductoresLive.map((c) => c.telemetria?.conductorUid).filter(Boolean));
  const conductoresConLiveEmails = new Set(
    conductoresLive.map((c) => c.telemetria?.conductorEmail?.toLowerCase().trim()).filter(Boolean)
  );

  // Conductores que están transmitiendo actualmente
  const conductoresTransmitiendo = useMemo(() => {
    return conductoresLive.filter((c) => {
      const data = c.telemetria;
      if (!data) return false;
      if (!busqueda.trim()) return true;
      const b = busqueda.toLowerCase().trim();
      return (
        data.conductorNombre.toLowerCase().includes(b) ||
        data.conductorEmail.toLowerCase().includes(b) ||
        data.vehiculoPlaca?.toLowerCase().includes(b) ||
        data.envioId?.toLowerCase().includes(b)
      );
    });
  }, [conductoresLive, busqueda]);

  // Conductores registrados en el sistema pero sin telemetría GPS autorizada/activa
  const conductoresSinSenal = useMemo(() => {
    return conductoresRegistrados.filter((c) => {
      const emailNorm = c.email?.toLowerCase().trim();
      if (conductoresConLiveUids.has(c.uid) || (emailNorm && conductoresConLiveEmails.has(emailNorm))) {
        return false;
      }
      if (!busqueda.trim()) return true;
      const b = busqueda.toLowerCase().trim();
      return (
        c.nombre.toLowerCase().includes(b) ||
        (c.email && c.email.toLowerCase().includes(b))
      );
    });
  }, [conductoresRegistrados, conductoresConLiveUids, conductoresConLiveEmails, busqueda]);

  const esTodosSeleccionados = uidsLocales.includes('todos') || (
    conductoresTransmitiendo.length > 0 &&
    conductoresTransmitiendo.every((c) => c.telemetria && uidsLocales.includes(c.telemetria.conductorUid))
  );

  const toggleConductor = (uid: string) => {
    if (uidsLocales.includes('todos')) {
      // Pasar de 'todos' a lista explícita excepto el deseleccionado
      const todosUids = conductoresTransmitiendo.map((c) => c.telemetria!.conductorUid);
      setUidsLocales(todosUids.filter((id) => id !== uid));
      return;
    }

    if (uidsLocales.includes(uid)) {
      setUidsLocales(uidsLocales.filter((id) => id !== uid));
    } else {
      setUidsLocales([...uidsLocales, uid]);
    }
  };

  const seleccionarTodos = () => {
    if (esTodosSeleccionados) {
      setUidsLocales([]);
    } else {
      setUidsLocales(['todos']);
    }
  };

  const aplicarSeleccion = () => {
    onSeleccionarConductores(uidsLocales);
    onClose();
  };

  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title="Monitoreo GPS en Vivo — Selección de Conductores" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '82vh', overflowY: 'auto' }}>
        {/* Encabezado */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                Seleccionar Conductores para Monitoreo en Vivo
              </h2>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Supervisión satelital multiusuario de la flota en tiempo real
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
            <X size={20} />
          </button>
        </div>

        {/* Barra de Búsqueda y Selección Total */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 260, position: 'relative' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: 12, top: 11 }} />
            <input
              type="text"
              className="input"
              placeholder="Buscar por conductor, correo, placa o despacho…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{ paddingLeft: 34, fontSize: 13, width: '100%' }}
            />
          </div>

          <button
            type="button"
            className="btn btn-outline"
            onClick={seleccionarTodos}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 600,
              background: esTodosSeleccionados ? '#eff6ff' : '#ffffff',
              borderColor: esTodosSeleccionados ? '#93c5fd' : '#cbd5e1',
              color: esTodosSeleccionados ? '#1d4ed8' : '#334155',
            }}
          >
            <Users size={16} />
            {esTodosSeleccionados ? 'Deseleccionar todos' : 'Seleccionar todos los activos'}
          </button>
        </div>

        {/* Sección: Conductores Transmitiendo GPS en Vivo */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Radio size={16} color="#16a34a" />
              Conductores con Telemetría Activa ({conductoresTransmitiendo.length})
            </span>
            <span style={{ fontSize: 11, color: '#64748b' }}>
              Transmitiendo coordenadas en Firestore <code>/conductores_ubicacion</code>
            </span>
          </div>

          {conductoresTransmitiendo.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 16px', background: '#f8fafc', borderRadius: 8, border: '1px dashed #cbd5e1', color: '#64748b', fontSize: 13 }}>
              No hay conductores transmitiendo señal GPS en este momento.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 }}>
              {conductoresTransmitiendo.map((c) => {
                const data = c.telemetria!;
                const estaSeleccionado = uidsLocales.includes('todos') || uidsLocales.includes(data.conductorUid);
                const envioVinculado = envios.find((e) => e.id === data.envioId);
                const enMov = data.enMovimiento ?? ((data.velocidad ?? 0) > 3);

                return (
                  <div
                    key={data.conductorUid}
                    onClick={() => toggleConductor(data.conductorUid)}
                    style={{
                      borderRadius: 10,
                      border: `2px solid ${estaSeleccionado ? '#2563eb' : '#e2e8f0'}`,
                      background: estaSeleccionado ? '#f0f9ff' : '#ffffff',
                      padding: 14,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      transition: 'all 0.15s ease',
                      boxShadow: estaSeleccionado ? '0 2px 8px rgba(37, 99, 235, 0.12)' : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            background: estaSeleccionado ? '#2563eb' : '#f1f5f9',
                            color: estaSeleccionado ? '#ffffff' : '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        >
                          {estaSeleccionado ? <Check size={18} /> : <User size={16} />}
                        </div>
                        <div>
                          <b style={{ fontSize: 14, color: '#0f172a' }}>{data.conductorNombre}</b>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{data.conductorEmail}</div>
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '3px 7px',
                          borderRadius: 6,
                          background: c.estadoConexion === 'activo' ? '#dcfce7' : '#fef9c3',
                          color: c.estadoConexion === 'activo' ? '#166534' : '#854d0e',
                          border: `1px solid ${c.estadoConexion === 'activo' ? '#86efac' : '#fde047'}`,
                        }}
                      >
                        {c.estadoConexion === 'activo' ? 'EN VIVO' : 'UBICACIÓN ANTIGUA'}
                      </span>
                    </div>

                    {/* Fila de Telemetría: Vehículo, Velocidad y Estado */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 12, color: '#334155', background: estaSeleccionado ? '#ffffff' : '#f8fafc', padding: '8px 10px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Truck size={14} color="#059669" />
                        <span><strong>Placa:</strong> {data.vehiculoPlaca || 'Sin unidad'}</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Navigation size={14} color="#0284c7" />
                        <span><strong>Vel:</strong> {data.velocidad ?? 0} km/h</span>
                      </div>

                      <div>
                        <span style={{ color: enMov ? '#16a34a' : '#d97706', fontWeight: 600 }}>
                          {enMov ? 'En movimiento' : 'Detenido'}
                        </span>
                      </div>
                    </div>

                    {/* Despacho activo asociado */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: '#64748b' }}>
                      <span>
                        {data.envioId ? (
                          <>
                            <strong>Despacho:</strong> {data.envioId}
                            {envioVinculado ? ` (${envioVinculado.destinoNombre || envioVinculado.clienteNombre})` : ''}
                          </>
                        ) : (
                          'Sin orden de despacho vinculada'
                        )}
                      </span>

                      <span>
                        {data.ultimaActualizacion
                          ? new Date(data.ultimaActualizacion).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                          : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sección: Apartado Informativo de Conductores sin Señal GPS */}
        {conductoresSinSenal.length > 0 && (
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#64748b', marginBottom: 8 }}>
              <WifiOff size={16} />
              <span>Conductores Registrados sin Señal GPS Activa ({conductoresSinSenal.length})</span>
            </div>
            <p style={{ margin: '0 0 10px 0', fontSize: 12, color: '#94a3b8' }}>
              Estos usuarios no han autorizado la ubicación satelital en su dispositivo o no tienen una sesión de seguimiento en marcha.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {conductoresSinSenal.map((c) => (
                <div
                  key={c.uid}
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 6,
                    padding: '6px 12px',
                    fontSize: 12,
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <User size={13} color="#94a3b8" />
                  <span>{c.nombre}</span>
                  <span style={{ fontSize: 10, color: '#94a3b8' }}>({c.email || c.uid})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer y Botones */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 14 }}>
          <span style={{ fontSize: 13, color: '#475569' }}>
            Seleccionados:{' '}
            <strong style={{ color: '#0f172a' }}>
              {esTodosSeleccionados
                ? `Todos (${conductoresTransmitiendo.length} en vivo)`
                : `${uidsLocales.length} conductor(es)`}
            </strong>
          </span>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={aplicarSeleccion}>
              Aplicar selección de monitoreo
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
