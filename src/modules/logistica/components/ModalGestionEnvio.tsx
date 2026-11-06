import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Truck,
  User,
  XCircle,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge, Field } from '../../../core/ui/Kit';
import { useFeedback } from '../../../core/ui/Feedback';
import type { EnvioDespacho, EstadoEnvio, Vehiculo } from '../../../core/types';
import { fmtDateTime, num } from '../../../core/format';
import {
  actualizarEstadoEnvio,
  asignarConductorYVehiculo,
  cerrarEntregaEnvio,
  normalizarEstadoEnvio,
} from '../envios.service';
import {
  cambiarEstadoVehiculo,
  obtenerConductoresAutorizados,
  suscribirConductores,
  suscribirVehiculos,
  type ConductorAsignable,
} from '../../transporte/transporte.service';
import { ConductorPickerModal } from '../../transporte/components/ConductorPickerModal';
import { VehiculoPickerModal } from '../../transporte/components/VehiculoPickerModal';

interface ModalGestionEnvioProps {
  envio: EnvioDespacho | null;
  open: boolean;
  onClose: () => void;
  onActualizado: (envioActualizado: EnvioDespacho) => void;
  usuarioActual: { uid: string; nombre?: string; email?: string; rol?: string };
}

export function ModalGestionEnvio({
  envio,
  open,
  onClose,
  onActualizado,
  usuarioActual,
}: ModalGestionEnvioProps) {
  const fb = useFeedback();

  const [conductoresDisponibles, setConductoresDisponibles] = useState<ConductorAsignable[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [cargandoRecursos, setCargandoRecursos] = useState(true);

  const [conductorSeleccionado, setConductorSeleccionado] = useState(envio?.conductorUid || '');
  const [vehiculoSeleccionado, setVehiculoSeleccionado] = useState(envio?.vehiculoId || '');
  const [modalConductorAbierto, setModalConductorAbierto] = useState(false);
  const [modalVehiculoAbierto, setModalVehiculoAbierto] = useState(false);
  const [notaTransicion, setNotaTransicion] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Fase 6: Estados para Cierre Formal de Entrega
  const [mostrarFormCierre, setMostrarFormCierre] = useState(false);
  const [receptorNombre, setReceptorNombre] = useState(envio?.clienteNombre || '');
  const [receptorDoc, setReceptorDoc] = useState('');
  const [fechaEntregaManual, setFechaEntregaManual] = useState('');

  // Cargar conductores y vehículos con sincronización en tiempo real desde Firestore
  useEffect(() => {
    let activo = true;

    const cargarConductores = async () => {
      try {
        const lista = await obtenerConductoresAutorizados();
        if (activo) {
          setConductoresDisponibles(lista);
          setCargandoRecursos(false);
        }
      } catch (err) {
        console.warn('[ModalGestionEnvio] Error cargando conductores:', err);
      }
    };

    cargarConductores();

    const unsubConductores = suscribirConductores(() => {
      cargarConductores();
    });

    const unsubVehiculos = suscribirVehiculos((vList) => {
      if (activo) {
        setVehiculos(vList);
      }
    });

    return () => {
      activo = false;
      unsubConductores();
      unsubVehiculos();
    };
  }, []);

  // Mantener selecciones sincronizadas cuando cambia el envío
  useEffect(() => {
    if (envio) {
      setConductorSeleccionado(envio.conductorUid || '');
      setVehiculoSeleccionado(envio.vehiculoId || '');
    }
  }, [envio?.id, envio?.conductorUid, envio?.vehiculoId]);

  if (!envio) return null;

  const st = normalizarEstadoEnvio(envio.estado);
  const esAdminOrStaff = usuarioActual.rol === 'administrador' || usuarioActual.rol === 'operador_logistico' || usuarioActual.rol === 'operador';
  const esConductorAsignado = envio.conductorUid === usuarioActual.uid;

  // Filtrar vehículos disponibles o actualmente asignados a este envío
  const vehiculosDisponibles = vehiculos.filter(
    (v) => (v.estado === 'disponible' || v.id === envio.vehiculoId) && v.activo !== false
  );

  const conductorActual = conductoresDisponibles.find(
    (c) => c.uid === conductorSeleccionado || c.id === conductorSeleccionado
  );
  const vehiculoActual = vehiculos.find((v) => v.id === vehiculoSeleccionado);

  const ejecutarTransicion = async (nuevoEstado: EstadoEnvio) => {
    setGuardando(true);
    try {
      const resp = await actualizarEstadoEnvio(envio.id, nuevoEstado, usuarioActual, {
        notas: notaTransicion.trim() || undefined,
      });
      fb.ok(`Envío ${envio.id} actualizado a estado «${nuevoEstado}».`);
      setNotaTransicion('');
      onActualizado(resp);
    } catch (err: any) {
      fb.err(err.message || 'Error al actualizar estado del envío.');
    } finally {
      setGuardando(false);
    }
  };

  const ejecutarCierreFormal = async () => {
    if (!receptorNombre.trim()) {
      return fb.err('Por favor ingresa el nombre de la persona que recepciona el despacho.');
    }
    setGuardando(true);
    try {
      const resp = await cerrarEntregaEnvio(
        envio.id,
        {
          receptorNombre: receptorNombre.trim(),
          receptorDocumento: receptorDoc.trim() || undefined,
          fechaEntrega: fechaEntregaManual || new Date().toISOString(),
          notas: notaTransicion.trim() || undefined,
        },
        usuarioActual
      );
      fb.ok(`Entrega del envío ${envio.id} cerrada y certificada con éxito.`);
      setMostrarFormCierre(false);
      setNotaTransicion('');
      onActualizado(resp.envio);
    } catch (err: any) {
      fb.err(err.message || 'Error al cerrar la entrega.');
    } finally {
      setGuardando(false);
    }
  };

  const guardarAsignacion = async () => {
    if (!conductorSeleccionado) return fb.err('Selecciona un conductor de la lista.');
    if (!vehiculoSeleccionado) return fb.err('Selecciona un vehículo de la flota.');

    const cond = conductoresDisponibles.find((c) => c.uid === conductorSeleccionado || c.id === conductorSeleccionado);
    const veh = vehiculos.find((v) => v.id === vehiculoSeleccionado);

    if (!cond) return fb.err('Conductor no encontrado en el sistema.');
    if (!cond.activo) return fb.err('El conductor seleccionado se encuentra inactivo y no puede ser asignado.');
    if (!veh) return fb.err('Vehículo no encontrado en la flota.');
    if (veh.activo === false || (veh.estado !== 'disponible' && veh.id !== envio.vehiculoId)) {
      return fb.err('El vehículo seleccionado no se encuentra disponible.');
    }

    setGuardando(true);
    try {
      const vehiculoPrevioId = envio.vehiculoId;

      const resp = await asignarConductorYVehiculo(
        envio.id,
        {
          conductorUid: cond.uid,
          conductorNombre: cond.nombre,
          conductorEmail: cond.email,
          vehiculoId: veh.id,
          vehiculoPlaca: veh.placa,
          vehiculoMarca: veh.marca,
        },
        usuarioActual
      );

      // Actualizar estado del vehículo a 'asignado' si estaba disponible
      if (veh.estado === 'disponible') {
        await cambiarEstadoVehiculo(veh.id, 'asignado');
      }

      // Si el envío tenía previamente asignado otro vehículo diferente, liberarlo a 'disponible'
      if (vehiculoPrevioId && vehiculoPrevioId !== veh.id) {
        await cambiarEstadoVehiculo(vehiculoPrevioId, 'disponible');
      }

      fb.ok(`Conductor ${cond.nombre} y vehículo ${veh.placa} asignados al envío.`);
      onActualizado(resp);
    } catch (err: any) {
      fb.err(err.message || 'Error al asignar recursos.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Gestión de Despacho — ${envio.id}`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {envio.sincronizadoFirestore ? (
              <Badge tone="ok">Sincronizado con Firestore</Badge>
            ) : (
              <Badge tone="warn">Almacén Local (Sincronización pendiente)</Badge>
            )}
          </div>
          <button className="btn" onClick={onClose}>
            Cerrar
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Cabecera resumen de la orden */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
            background: '#f8fafc',
            padding: '16px',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
          }}
        >
          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Operación de origen</span>
            <b style={{ fontSize: 14, color: '#0f172a' }}>
              {envio.tipoOrigen === 'venta' ? 'Venta Comercial' : 'Transferencia entre Almacenes'}
            </b>
            <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }}>
              {envio.numeroOperacion || envio.referenciaOrigenId}
            </div>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Estado actual</span>
            <div style={{ marginTop: 4 }}>
              {st === 'pendiente' && <Badge tone="warn">Pendiente de asignación</Badge>}
              {st === 'preparado' && <Badge tone="navy">Preparado para salida</Badge>}
              {st === 'en_transito' && <Badge tone="navy">En ruta / En tránsito</Badge>}
              {st === 'entregado' && <Badge tone="ok">Entregado satisfactoriamente</Badge>}
              {st === 'cancelado' && <Badge tone="bad">Envío cancelado</Badge>}
            </div>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Fecha de creación</span>
            <b style={{ fontSize: 13, color: '#0f172a' }}>{fmtDateTime(envio.fechaCreacion)}</b>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Estimación de llegada</span>
            <b style={{ fontSize: 13, color: '#0f172a' }}>
              {envio.fechaEstimadaLlegada ? fmtDateTime(envio.fechaEstimadaLlegada) : 'Pendiente de cálculo'}
            </b>
            {envio.distanciaEstimadaKm && (
              <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>
                Distancia directa: ~{envio.distanciaEstimadaKm} km
              </span>
            )}
          </div>
        </div>

        {/* Puntos de Origen y Destino */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#059669' }}>
              <MapPin size={16} />
              <b style={{ fontSize: 13 }}>Punto de Origen (Despacho)</b>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{envio.origenNombre}</div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              {envio.origenDireccion || 'Dirección de almacén principal'}
            </div>
            {envio.origenCoordenadas ? (
              <span style={{ fontSize: 11, color: '#059669', display: 'inline-block', marginTop: 4 }}>
                📍 Coordenadas verificadas ({envio.origenCoordenadas.lat.toFixed(4)}, {envio.origenCoordenadas.lng.toFixed(4)})
              </span>
            ) : (
              <span style={{ fontSize: 11, color: '#d97706', display: 'inline-block', marginTop: 4 }}>
                ⏳ Sin coordenadas satelitales
              </span>
            )}
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, color: '#dc2626' }}>
              <MapPin size={16} />
              <b style={{ fontSize: 13 }}>Punto de Destino (Entrega)</b>
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
              {envio.destinoNombre || envio.clienteNombre || 'Destino de entrega'}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              {envio.destinoDireccion}
            </div>
            {envio.destinoCoordenadas ? (
              <span style={{ fontSize: 11, color: '#059669', display: 'inline-block', marginTop: 4 }}>
                📍 Coordenadas de cliente en mapa ({envio.destinoCoordenadas.lat.toFixed(4)}, {envio.destinoCoordenadas.lng.toFixed(4)})
              </span>
            ) : (
              <span style={{ fontSize: 11, color: '#d97706', display: 'inline-block', marginTop: 4 }}>
                ⏳ Dirección pendiente de geolocalización GPS
              </span>
            )}
          </div>
        </div>

        {/* Resumen de carga y productos reales */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
          <b style={{ fontSize: 13, color: '#0f172a', display: 'block', marginBottom: 8 }}>
            Carga y Productos ({envio.items?.length || 1} producto(s))
          </b>
          {envio.items && envio.items.length > 0 ? (
            <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', color: '#64748b' }}>
                  <th style={{ padding: '6px 8px' }}>Producto / Ítem</th>
                  <th style={{ padding: '6px 8px', textAlign: 'right' }}>Cantidad</th>
                  <th style={{ padding: '6px 8px' }}>Unidad</th>
                </tr>
              </thead>
              <tbody>
                {envio.items.map((it, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '6px 8px', fontWeight: 600 }}>{it.nombre}</td>
                    <td style={{ padding: '6px 8px', textAlign: 'right' }}>{num(it.cantidad)}</td>
                    <td style={{ padding: '6px 8px', color: '#64748b' }}>{it.unidad || 'und'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>{envio.itemsResumen}</p>
          )}
        </div>

        {/* Asignación de Recursos (Conductor y Vehículo) */}
        {esAdminOrStaff && st !== 'entregado' && st !== 'cancelado' && (
          <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: 14 }}>
            <b style={{ fontSize: 13, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <Truck size={16} color="#2563eb" />
              <span>Asignación de Recursos Logísticos</span>
            </b>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginBottom: 12 }}>
              {/* Trigger dinámico para Conductor Autorizado */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <User size={14} color="#2563eb" />
                  <span>Conductor Autorizado</span>
                </label>
                <div
                  className="almacen-form-trigger"
                  onClick={() => setModalConductorAbierto(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setModalConductorAbierto(true);
                    }
                  }}
                  style={{
                    minHeight: 76,
                    border: conductorActual ? '1px solid #86efac' : '1px solid #cbd5e1',
                    background: conductorActual ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <div className="almacen-trigger-main">
                    <div
                      className="almacen-trigger-avatar"
                      style={{
                        background: conductorActual ? '#dcfce7' : '#edf5fd',
                        color: conductorActual ? '#15803d' : '#1e4f88',
                        borderColor: conductorActual ? '#86efac' : '#d0e4f7',
                      }}
                    >
                      <User size={18} />
                    </div>
                    <div className="almacen-trigger-info">
                      <div className="almacen-trigger-title">
                        <b>{conductorActual ? conductorActual.nombre : 'Seleccionar conductor…'}</b>
                        {conductorActual ? (
                          <>
                            <Badge tone="ok">Activo</Badge>
                            {conductorActual.esUsuarioAuth && (
                              <span style={{ fontSize: 10, color: '#059669', background: '#dcfce7', padding: '1px 6px', borderRadius: 4, border: '1px solid #86efac', display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 600 }}>
                                <ShieldCheck size={11} /> Auth
                              </span>
                            )}
                          </>
                        ) : (
                          <Badge tone="warn">Requerido</Badge>
                        )}
                      </div>
                      <span className="almacen-trigger-sub" style={{ fontSize: 11, color: '#64748b' }}>
                        {conductorActual ? (
                          <>
                            {conductorActual.licencia ? `Lic. ${conductorActual.licencia} (${conductorActual.categoriaLicencia || 'A-I'})` : 'Sin licencia registrada'}
                            {conductorActual.numeroDocumento ? ` · ${conductorActual.tipoDocumento || 'DNI'}: ${conductorActual.numeroDocumento}` : ''}
                            {conductorActual.telefono ? ` · Tel: ${conductorActual.telefono}` : ''}
                          </>
                        ) : (
                          'Haz clic para abrir el catálogo de conductores autorizados'
                        )}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-brass-soft"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalConductorAbierto(true);
                    }}
                    style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <User size={13} />
                    {conductorActual ? 'Cambiar' : 'Seleccionar'}
                  </button>
                </div>
              </div>

              {/* Trigger dinámico para Vehículo de Flota */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Truck size={14} color="#059669" />
                  <span>Vehículo de Flota</span>
                </label>
                <div
                  className="almacen-form-trigger"
                  onClick={() => setModalVehiculoAbierto(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setModalVehiculoAbierto(true);
                    }
                  }}
                  style={{
                    minHeight: 76,
                    border: vehiculoActual ? '1px solid #86efac' : '1px solid #cbd5e1',
                    background: vehiculoActual ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <div className="almacen-trigger-main">
                    <div
                      className="almacen-trigger-avatar"
                      style={{
                        background: vehiculoActual ? '#dcfce7' : '#edf5fd',
                        color: vehiculoActual ? '#15803d' : '#1e4f88',
                        borderColor: vehiculoActual ? '#86efac' : '#d0e4f7',
                      }}
                    >
                      <Truck size={18} />
                    </div>
                    <div className="almacen-trigger-info">
                      <div className="almacen-trigger-title">
                        <b>{vehiculoActual ? `${vehiculoActual.marca} ${vehiculoActual.modelo || ''} — ${vehiculoActual.placa}` : 'Seleccionar vehículo…'}</b>
                        {vehiculoActual ? (
                          <Badge tone="ok">
                            {vehiculoActual.capacidadKg.toLocaleString('es-PE')} kg
                          </Badge>
                        ) : (
                          <Badge tone="warn">Requerido</Badge>
                        )}
                      </div>
                      <span className="almacen-trigger-sub" style={{ fontSize: 11, color: '#64748b' }}>
                        {vehiculoActual ? (
                          <>
                            Placa: <b>{vehiculoActual.placa}</b> · {vehiculoActual.tipo}
                            {vehiculoActual.capacidadM3 ? ` · ${vehiculoActual.capacidadM3} m³` : ''}
                            {vehiculoActual.id === envio.vehiculoId ? ' · [Actualmente asignado]' : ''}
                          </>
                        ) : (
                          'Haz clic para ver unidades de transporte disponibles'
                        )}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-brass-soft"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalVehiculoAbierto(true);
                    }}
                    style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <Truck size={13} />
                    {vehiculoActual ? 'Cambiar' : 'Seleccionar'}
                  </button>
                </div>
              </div>
            </div>

            {/* Barra de acción de Asignación */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
              {(!conductorSeleccionado || !vehiculoSeleccionado) && (
                <span style={{ fontSize: 11, color: '#64748b' }}>
                  Selecciona conductor y vehículo para habilitar la asignación logística.
                </span>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={guardarAsignacion}
                disabled={guardando || !conductorSeleccionado || !vehiculoSeleccionado}
                style={{ fontSize: 13, height: 38, padding: '0 18px', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Truck size={15} />
                <span>{guardando ? 'Guardando asignación…' : 'Asignar'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Recursos actuales asignados */}
        {(envio.conductorNombre || envio.vehiculoPlaca) && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 10 }}>
              <span style={{ fontSize: 11, color: '#166534', display: 'block' }}>Conductor Asignado</span>
              <b style={{ fontSize: 13, color: '#14532d' }}>{envio.conductorNombre}</b>
              {envio.conductorEmail && (
                <div style={{ fontSize: 11, color: '#15803d' }}>{envio.conductorEmail}</div>
              )}
            </div>

            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 10 }}>
              <span style={{ fontSize: 11, color: '#166534', display: 'block' }}>Vehículo de Transporte</span>
              <b style={{ fontSize: 13, color: '#14532d' }}>
                {envio.vehiculoPlaca} {envio.vehiculoMarca ? `(${envio.vehiculoMarca})` : ''}
              </b>
              <div style={{ fontSize: 11, color: '#15803d' }}>Unidad de flota asignada para despacho</div>
            </div>
          </div>
        )}

        {/* Certificación de Entrega Realizada (Idempotente) */}
        {st === 'entregado' && (
          <div style={{ background: '#ecfdf5', border: '1px solid #10b981', borderRadius: 8, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ background: '#10b981', color: '#ffffff', borderRadius: '50%', width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={18} />
              </div>
              <div>
                <b style={{ fontSize: 14, color: '#065f46' }}>Entrega Finalizada y Certificada</b>
                <span style={{ display: 'block', fontSize: 11, color: '#047857' }}>
                  Despacho físico completado con conformidad de recepción.
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginTop: 12, fontSize: 12 }}>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #a7f3d0' }}>
                <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Fecha y Hora de Cierre</span>
                <b style={{ color: '#0f172a' }}>{fmtDateTime(envio.fechaEntrega || envio.fechaSalida || envio.fechaCreacion)}</b>
              </div>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #a7f3d0' }}>
                <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Persona que Recepcionó</span>
                <b style={{ color: '#0f172a' }}>{envio.receptorNombre || envio.destinoNombre || envio.clienteNombre || 'No especificado'}</b>
                {envio.receptorDocumento && <span style={{ fontSize: 11, color: '#475569', display: 'block' }}>Doc: {envio.receptorDocumento}</span>}
              </div>
              <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #a7f3d0' }}>
                <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Comprobante Comercial</span>
                <b style={{ color: '#0f172a' }}>{envio.comprobanteRef || 'No vinculado'}</b>
              </div>
              {envio.notasEntrega && (
                <div style={{ background: '#ffffff', padding: 8, borderRadius: 6, border: '1px solid #a7f3d0', gridColumn: '1 / -1' }}>
                  <span style={{ fontSize: 11, color: '#64748b', display: 'block' }}>Observaciones de Entrega</span>
                  <span style={{ color: '#334155' }}>{envio.notasEntrega}</span>
                </div>
              )}
            </div>

            <div style={{ marginTop: 10, fontSize: 11, color: '#047857', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🛡️ Operación sellada de forma idempotente. Movimientos de stock y kardex de la venta original preservados intactos.</span>
            </div>
          </div>
        )}

        {/* Panel de Transición de Estados */}
        {st !== 'entregado' && st !== 'cancelado' && (
          <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, padding: 14 }}>
            <b style={{ fontSize: 13, color: '#0f172a', display: 'block', marginBottom: 8 }}>
              Actualizar Estado y Avance Operativo
            </b>

            {/* Subformulario de Cierre de Entrega Formal */}
            {mostrarFormCierre ? (
              <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: 14, marginBottom: 12 }}>
                <b style={{ fontSize: 13, color: '#166534', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <CheckCircle2 size={16} />
                  <span>Formulario Oficial de Cierre de Entrega</span>
                </b>
                <p style={{ fontSize: 11, color: '#15803d', margin: '0 0 12px 0' }}>
                  Ingresa los datos de recepción del cliente. Este proceso certifica la entrega, desasigna el vehículo a disponible y previene duplicaciones en inventario.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <Field label="Nombre de quien recibe * (Requerido)">
                    <input
                      className="input"
                      style={{ fontSize: 12 }}
                      placeholder="Ej. Juan Pérez (Cliente o Encargado)"
                      value={receptorNombre}
                      onChange={(e) => setReceptorNombre(e.target.value)}
                    />
                  </Field>
                  <Field label="DNI o Documento de Identidad (Opcional)">
                    <input
                      className="input"
                      style={{ fontSize: 12 }}
                      placeholder="Ej. 45892144"
                      value={receptorDoc}
                      onChange={(e) => setReceptorDoc(e.target.value)}
                    />
                  </Field>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <Field label="Fecha y Hora de Recepción Efectiva">
                    <input
                      type="datetime-local"
                      className="input"
                      style={{ fontSize: 12 }}
                      value={fechaEntregaManual ? fechaEntregaManual.slice(0, 16) : new Date().toISOString().slice(0, 16)}
                      onChange={(e) => setFechaEntregaManual(new Date(e.target.value).toISOString())}
                    />
                  </Field>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <Field label="Observaciones o notas de conformidad">
                    <input
                      className="input"
                      style={{ fontSize: 12 }}
                      placeholder="Ej. Mercadería recibida completa y en perfecto estado…"
                      value={notaTransicion}
                      onChange={(e) => setNotaTransicion(e.target.value)}
                    />
                  </Field>
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setMostrarFormCierre(false)}
                    disabled={guardando}
                  >
                    Volver
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: '#059669', borderColor: '#059669', display: 'flex', alignItems: 'center', gap: 6 }}
                    onClick={ejecutarCierreFormal}
                    disabled={guardando || !receptorNombre.trim()}
                  >
                    <CheckCircle2 size={15} />
                    <span>{guardando ? 'Certificando entrega…' : 'Confirmar y Cerrar Entrega'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Field label="Notas u observaciones de la actualización">
                  <input
                    className="input"
                    style={{ fontSize: 12, marginBottom: 12 }}
                    placeholder="Indica motivo, condición del despacho o firma de entrega…"
                    value={notaTransicion}
                    onChange={(e) => setNotaTransicion(e.target.value)}
                  />
                </Field>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {/* De pendiente -> preparado */}
                  {st === 'pendiente' && esAdminOrStaff && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => ejecutarTransicion('preparado')}
                      disabled={guardando}
                    >
                      <CheckCircle2 size={15} />
                      Marcar como Preparado
                    </button>
                  )}

                  {/* De preparado -> en_transito */}
                  {st === 'preparado' && (esAdminOrStaff || esConductorAsignado) && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => ejecutarTransicion('en_transito')}
                      disabled={guardando}
                    >
                      <Truck size={15} />
                      Iniciar Ruta (En tránsito)
                    </button>
                  )}

                  {/* De en_transito -> entregado (Abre formulario formal de recepción) */}
                  {(st === 'en_transito' || st === 'preparado') && (esAdminOrStaff || esConductorAsignado) && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ background: '#059669', borderColor: '#059669', display: 'flex', alignItems: 'center', gap: 6 }}
                      onClick={() => {
                        setReceptorNombre(envio.destinoNombre || envio.clienteNombre || '');
                        setMostrarFormCierre(true);
                      }}
                      disabled={guardando}
                    >
                      <CheckCircle2 size={15} />
                      <span>Cerrar Entrega Satisfactoria…</span>
                    </button>
                  )}

                  {/* Cancelar (permitido para staff) */}
                  {esAdminOrStaff && (
                    <button
                      type="button"
                      className="btn"
                      style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                      onClick={() => ejecutarTransicion('cancelado')}
                      disabled={guardando}
                    >
                      <XCircle size={15} />
                      Cancelar Envío
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Trazabilidad y Bitácora de Eventos Auditados */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14 }}>
          <b style={{ fontSize: 13, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <FileText size={16} color="#64748b" />
            <span>Historial y Trazabilidad de Eventos ({envio.historialEventos?.length || 0})</span>
          </b>

          {envio.historialEventos && envio.historialEventos.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {envio.historialEventos.map((ev, i) => (
                <div
                  key={ev.id || i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 6,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                >
                  <div style={{ marginTop: 2 }}>
                    <Clock size={14} color="#64748b" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <b style={{ color: '#0f172a' }}>
                        Estado: {normalizarEstadoEnvio(ev.estado).toUpperCase()}
                      </b>
                      <span style={{ fontSize: 11, color: '#64748b' }}>{fmtDateTime(ev.fecha)}</span>
                    </div>
                    <div style={{ color: '#475569', marginTop: 2 }}>{ev.nota}</div>
                    {ev.usuarioNombre && (
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                        Responsable: {ev.usuarioNombre} {ev.usuarioEmail ? `(${ev.usuarioEmail})` : ''}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
              Sin eventos adicionales registrados.
            </p>
          )}
        </div>
      </div>
    </Modal>

      {/* Ventanas modales dinámicas de selección de recursos logísticos */}
      <ConductorPickerModal
        open={modalConductorAbierto}
        onClose={() => setModalConductorAbierto(false)}
        conductores={conductoresDisponibles}
        conductorSeleccionadoId={conductorSeleccionado}
        onSelect={(c) => {
          setConductorSeleccionado(c.uid);
          setModalConductorAbierto(false);
        }}
      />

      <VehiculoPickerModal
        open={modalVehiculoAbierto}
        onClose={() => setModalVehiculoAbierto(false)}
        vehiculos={vehiculos}
        vehiculoSeleccionadoId={vehiculoSeleccionado}
        envioVehiculoActualId={envio.vehiculoId}
        onSelect={(v) => {
          setVehiculoSeleccionado(v.id);
          setModalVehiculoAbierto(false);
        }}
      />
    </>
  );
}
