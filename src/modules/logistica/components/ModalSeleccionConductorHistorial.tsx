import { useState, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Mail,
  Route,
  Search,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import { fmtDateTime } from '../../../core/format';
import type { ConductorConHistorial } from '../historial-recorridos.service';

interface ModalSeleccionConductorHistorialProps {
  open: boolean;
  onClose: () => void;
  conductores: ConductorConHistorial[];
  conductorSeleccionadoUid: string;
  onSeleccionarConductor: (uid: string, nombre: string) => void;
  cargando?: boolean;
}

export function ModalSeleccionConductorHistorial({
  open,
  onClose,
  conductores,
  conductorSeleccionadoUid,
  onSeleccionarConductor,
  cargando = false,
}: ModalSeleccionConductorHistorialProps) {
  const [busqueda, setBusqueda] = useState('');

  const conductoresFiltrados = useMemo(() => {
    if (!busqueda.trim()) return conductores;
    const b = busqueda.toLowerCase().trim();
    return conductores.filter(
      (c) =>
        c.nombre.toLowerCase().includes(b) ||
        (c.email && c.email.toLowerCase().includes(b)) ||
        c.placasVehiculos.some((p) => p.toLowerCase().includes(b))
    );
  }, [conductores, busqueda]);

  const totalViajesGlobal = useMemo(() => {
    return conductores.reduce((acc, c) => acc + c.totalRecorridos, 0);
  }, [conductores]);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="🧭 Seleccionar Conductor con Historial de Rutas"
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Cabecera explicativa */}
        <div
          style={{
            background: 'var(--bg-subtle, #f8fafc)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '8px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: '#e0f2fe',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <History size={20} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-color, #0f172a)' }}>
                Conductores con viajes registrados en Firestore
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)' }}>
                Solo se muestran operadores que registran recorridos y rutas finalizadas en la nube.
              </div>
            </div>
          </div>
          <Badge tone="navy">
            {conductores.length} {conductores.length === 1 ? 'conductor' : 'conductores'} · {totalViajesGlobal} {totalViajesGlobal === 1 ? 'recorrido' : 'recorridos'}
          </Badge>
        </div>

        {/* Buscador interactivo */}
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted, #94a3b8)',
            }}
          />
          <input
            type="text"
            className="input"
            placeholder="Buscar por nombre de conductor, correo o placa..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{
              width: '100%',
              paddingLeft: '36px',
              paddingRight: busqueda ? '36px' : '12px',
              height: '38px',
              fontSize: '13px',
            }}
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
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted, #94a3b8)',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Opción destacada: Todos los conductores */}
        <div
          onClick={() => {
            onSeleccionarConductor('todos', 'Todos los conductores');
            onClose();
          }}
          style={{
            border: `2px solid ${conductorSeleccionadoUid === 'todos' ? '#0284c7' : 'var(--border-color, #e2e8f0)'}`,
            background: conductorSeleccionadoUid === 'todos' ? '#f0f9ff' : 'var(--bg-card, #ffffff)',
            borderRadius: '8px',
            padding: '12px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s ease-in-out',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '8px',
                background: conductorSeleccionadoUid === 'todos' ? '#0284c7' : '#f1f5f9',
                color: conductorSeleccionadoUid === 'todos' ? '#ffffff' : '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Users size={20} />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-color, #0f172a)' }}>
                Todos los conductores
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)' }}>
                Consultar el historial cronológico consolidado de toda la flota
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Badge>{totalViajesGlobal} recorridos totales</Badge>
            {conductorSeleccionadoUid === 'todos' && <CheckCircle2 size={18} color="#0284c7" />}
          </div>
        </div>

        {/* Lista de tarjetas de conductores con historial */}
        <div
          style={{
            maxHeight: '380px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            paddingRight: '4px',
          }}
        >
          {cargando ? (
            <div
              style={{
                padding: '36px',
                textAlign: 'center',
                color: 'var(--text-muted, #64748b)',
                fontSize: '13px',
              }}
            >
              Cargando conductores desde Firestore...
            </div>
          ) : conductoresFiltrados.length === 0 ? (
            <div
              style={{
                padding: '36px',
                textAlign: 'center',
                background: 'var(--bg-subtle, #f8fafc)',
                borderRadius: '8px',
                border: '1px dashed var(--border-color, #cbd5e1)',
              }}
            >
              <Route size={32} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-color, #0f172a)' }}>
                {busqueda ? 'No se encontraron conductores con ese criterio' : 'No hay conductores con recorridos registrados'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', marginTop: '4px' }}>
                {busqueda
                  ? 'Intenta con otro término de búsqueda o selecciona "Todos los conductores".'
                  : 'Los conductores aparecerán automáticamente cuando finalicen y confirmen entregas en el simulador.'}
              </div>
            </div>
          ) : (
            conductoresFiltrados.map((c) => {
              const esSeleccionado = conductorSeleccionadoUid === c.uid;
              return (
                <div
                  key={c.uid}
                  onClick={() => {
                    onSeleccionarConductor(c.uid, c.nombre);
                    onClose();
                  }}
                  style={{
                    border: `1.5px solid ${esSeleccionado ? '#0284c7' : 'var(--border-color, #e2e8f0)'}`,
                    background: esSeleccionado ? '#f0f9ff' : 'var(--bg-card, #ffffff)',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    transition: 'all 0.15s ease-in-out',
                  }}
                  onMouseEnter={(e) => {
                    if (!esSeleccionado) {
                      e.currentTarget.style.borderColor = '#93c5fd';
                      e.currentTarget.style.background = '#f8fafc';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!esSeleccionado) {
                      e.currentTarget.style.borderColor = 'var(--border-color, #e2e8f0)';
                      e.currentTarget.style.background = 'var(--bg-card, #ffffff)';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '50%',
                        background: esSeleccionado ? '#0284c7' : '#e2e8f0',
                        color: esSeleccionado ? '#ffffff' : '#334155',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '13px',
                        flexShrink: 0,
                      }}
                    >
                      {c.nombre.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: 'var(--text-color, #0f172a)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {c.nombre}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          color: 'var(--text-muted, #64748b)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                          marginTop: '2px',
                        }}
                      >
                        {c.email && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Mail size={11} /> {c.email}
                          </span>
                        )}
                        {c.placasVehiculos.length > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Truck size={11} /> {c.placasVehiculos.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Badge tone={c.totalRecorridos > 0 ? 'ok' : undefined}>
                        {c.totalRecorridos} {c.totalRecorridos === 1 ? 'viaje' : 'viajes'}
                      </Badge>
                      {esSeleccionado && <CheckCircle2 size={16} color="#0284c7" />}
                    </div>
                    {c.ultimoRecorrido && (
                      <span style={{ fontSize: '10px', color: 'var(--text-muted, #94a3b8)' }}>
                        Último: {fmtDateTime(c.ultimoRecorrido)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pie con botón de cierre */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
          <button
            type="button"
            className="btn"
            onClick={onClose}
            style={{ padding: '8px 18px', fontSize: '13px' }}
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
}
