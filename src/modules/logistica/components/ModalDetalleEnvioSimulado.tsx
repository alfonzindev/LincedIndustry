import {
  Calendar,
  Clock,
  Compass,
  FileText,
  MapPin,
  Package,
  Route,
  ShieldAlert,
  Truck,
  User,
  Warehouse,
  X,
  PlayCircle,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import type { EnvioDespacho } from '../../../core/types';
import type { EstadoSimulador } from '../simulador.service';
import { fmtDateTime, num } from '../../../core/format';

interface ModalDetalleEnvioSimuladoProps {
  open: boolean;
  onClose: () => void;
  envio: EnvioDespacho | null;
  simulador: EstadoSimulador | null;
}

export function ModalDetalleEnvioSimulado({
  open,
  onClose,
  envio,
  simulador,
}: ModalDetalleEnvioSimuladoProps) {
  if (!envio) return null;

  const progreso = simulador?.progreso ?? 0;
  const distRecorrida = simulador?.distanciaRecorridaKm ?? 0;
  const distRestante = simulador?.distanciaRestanteKm ?? (simulador?.rutaVial?.distanciaTotalKm ?? 0);
  const estadoSim = simulador?.estado ?? 'no_iniciada';

  const formatEstadoSim = (st: string) => {
    switch (st) {
      case 'en_curso':
        return { label: 'EN CURSO (Animación activa)', tone: 'purple', bg: '#f3e8ff', color: '#6b21a8' };
      case 'pausada':
        return { label: 'PAUSADA', tone: 'amber', bg: '#fef3c7', color: '#92400e' };
      case 'completada':
        return { label: 'RECORRIDO COMPLETADO AL 100%', tone: 'emerald', bg: '#dcfce7', color: '#166534' };
      case 'finalizada_manual':
        return { label: 'FINALIZADA MANUALMENTE', tone: 'slate', bg: '#f1f5f9', color: '#334155' };
      case 'cargando_ruta':
        return { label: 'OBTENIENDO RUTA VIAL OSRM…', tone: 'blue', bg: '#e0f2fe', color: '#075985' };
      case 'error':
        return { label: 'ERROR EN RUTA', tone: 'red', bg: '#fee2e2', color: '#991b1b' };
      default:
        return { label: 'NO INICIADA (Listo para iniciar)', tone: 'slate', bg: '#f1f5f9', color: '#475569' };
    }
  };

  const simInfo = formatEstadoSim(estadoSim);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Ficha Técnica y Trazado de Ruta: ${envio.numeroOperacion || envio.id}`}
      size="lg"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0284c7' }} />
            <span>Cálculo vial de ruta mediante OSRM sobre cartografía vial oficial.</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Entendido / Cerrar detalle
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Banner de Monitoreo e Identificación */}
        <div
          style={{
            background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
            border: '1px solid #bae6fd',
            borderRadius: '10px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: '#0284c7', color: '#fff', borderRadius: '8px', padding: '6px' }}>
              <PlayCircle size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '13px', color: '#0369a1', letterSpacing: '0.04em' }}>
                MONITOREO DE RUTA VIAL
              </div>
              <div style={{ fontSize: '11px', color: '#0284c7' }}>
                Geometría vial calculada por OSRM · Estimación de trayecto y control de distribución.
              </div>
            </div>
          </div>
          <span
            style={{
              background: simInfo.bg,
              color: simInfo.color,
              padding: '4px 10px',
              borderRadius: '6px',
              fontWeight: 800,
              fontSize: '11px',
              border: `1px solid ${simInfo.color}33`,
            }}
          >
            {simInfo.label}
          </span>
        </div>

        {/* 13 REQUISITOS OBLIGATORIOS DEL DETALLE */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '14px',
          }}
        >
          {/* 1. Código de Envío y Estados */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              1. Identificación y Estados
            </div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>{envio.id}</div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              Operación:{' '}
              <b>
                {envio.tipoOrigen === 'venta' ? 'Venta Comercial' : 'Transferencia Interna'}{' '}
                {envio.numeroOperacion || ''}
              </b>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ fontSize: '11px', color: '#64748b' }}>10. Estado Logístico: </span>
                <Badge tone={envio.estado === 'en_transito' ? 'warn' : envio.estado === 'preparado' ? 'navy' : undefined}>
                  {envio.estado.toUpperCase()}
                </Badge>
              </div>
              <div>
                <span style={{ fontSize: '11px', color: '#64748b' }}>11. Estado Simulación: </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    background: simInfo.bg,
                    color: simInfo.color,
                    padding: '2px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {estadoSim.toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {/* 2 & 3. Conductor y Vehículo */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              2 & 3. Tripulación y Unidad de Transporte
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={16} color="#0284c7" />
              <div style={{ fontSize: '13px', color: '#1e293b' }}>
                <b>Conductor:</b> {envio.conductorNombre || 'Sin asignar'}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={16} color="#059669" />
              <div style={{ fontSize: '13px', color: '#1e293b' }}>
                <b>Vehículo:</b> {envio.vehiculoPlaca || 'Sin placa asignada'}{' '}
                {envio.vehiculoMarca ? `(${envio.vehiculoMarca})` : ''}
              </div>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
              Asignación registrada en ERP: {envio.fechaAsignacion ? fmtDateTime(envio.fechaAsignacion) : 'Pendiente'}
            </div>
          </div>

          {/* 4 & 5. Origen y Destino */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              4 & 5. Puntos Geográficos de la Ruta
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <Warehouse size={16} color="#2563eb" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div style={{ fontSize: '12px' }}>
                <b style={{ color: '#1e293b' }}>Origen (Almacén):</b> {envio.origenNombre}
                <div style={{ color: '#64748b', fontSize: '11px' }}>{envio.origenDireccion || 'Dirección no especificada'}</div>
                {envio.origenCoordenadas ? (
                  <div style={{ color: '#059669', fontSize: '11px', fontWeight: 600 }}>
                    GPS: [{envio.origenCoordenadas.lat.toFixed(5)}, {envio.origenCoordenadas.lng.toFixed(5)}]
                  </div>
                ) : (
                  <div style={{ color: '#dc2626', fontSize: '11px' }}>⚠️ Pendiente de geolocalización</div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <MapPin size={16} color="#dc2626" style={{ marginTop: '2px', flexShrink: 0 }} />
              <div style={{ fontSize: '12px' }}>
                <b style={{ color: '#1e293b' }}>Destino (Cliente):</b> {envio.destinoNombre || 'Cliente'}
                <div style={{ color: '#64748b', fontSize: '11px' }}>{envio.destinoDireccion || 'Dirección no especificada'}</div>
                {envio.destinoCoordenadas ? (
                  <div style={{ color: '#059669', fontSize: '11px', fontWeight: 600 }}>
                    GPS: [{envio.destinoCoordenadas.lat.toFixed(5)}, {envio.destinoCoordenadas.lng.toFixed(5)}]
                  </div>
                ) : (
                  <div style={{ color: '#dc2626', fontSize: '11px' }}>⚠️ Pendiente de geolocalización</div>
                )}
              </div>
            </div>
          </div>

          {/* 8, 9, 12, 13. Tiempos, Progreso y Distancias */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              8, 9, 12, 13. Métricas y Estimación Temporal
            </div>
            {/* Barra de Progreso */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700 }}>
                <span>12. Progreso:</span>
                <span style={{ color: '#7c3aed' }}>{progreso.toFixed(1)}%</span>
              </div>
              <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', marginTop: '4px' }}>
                <div
                  style={{
                    width: `${Math.min(100, Math.max(0, progreso))}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #7c3aed 0%, #a855f7 100%)',
                    transition: 'width 0.2s linear',
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: '12px', color: '#1e293b', marginTop: '4px' }}>
              <b>13. Distancia:</b> {distRecorrida.toFixed(2)} km recorridos · Restante: {distRestante.toFixed(2)} km
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              Distancia total de la ruta vial: <b>{simulador?.rutaVial?.distanciaTotalKm ?? envio.distanciaEstimadaKm ?? 0} km</b>
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '6px', marginTop: '4px', fontSize: '11px' }}>
              <div>
                <b>8. Hora de salida (Simulación):</b>{' '}
                {simulador?.horaSalidaEstimada ? fmtDateTime(simulador.horaSalidaEstimada) : 'No iniciada aún'}
              </div>
              <div>
                <b>9. Hora estimada de llegada (ETA Simulación):</b>{' '}
                {simulador?.horaLlegadaEstimada ? fmtDateTime(simulador.horaLlegadaEstimada) : 'Calculando al iniciar'}
              </div>
            </div>
          </div>
        </div>

        {/* 6 & 7. Detalle de Carga Real del Envío */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <Package size={17} color="#475569" />
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
              6 & 7. Carga Real Asociada al Envío (Productos y Cantidades)
            </div>
          </div>

          {envio.items && envio.items.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px', color: '#475569' }}>Producto / Ítem Comercial</th>
                    <th style={{ padding: '8px 10px', color: '#475569' }}>Código / Ref</th>
                    <th style={{ padding: '8px 10px', color: '#475569', textAlign: 'right' }}>Cantidad</th>
                    <th style={{ padding: '8px 10px', color: '#475569', textAlign: 'center' }}>Unidad</th>
                  </tr>
                </thead>
                <tbody>
                  {envio.items.map((it, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: '#1e293b' }}>{it.nombre}</td>
                      <td style={{ padding: '8px 10px', color: '#64748b' }}>{it.productoId}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                        {num(it.cantidad)}
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'center', color: '#64748b' }}>
                        {it.unidad || 'und'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              {envio.itemsResumen || 'Sin detalle granular de productos en el registro.'}
            </div>
          )}
        </div>

        {/* Proveedor y Atribución Vial */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            padding: '10px 14px',
            fontSize: '11px',
            color: '#64748b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div>
            Proveedor de ruta vial: <b>{simulador?.rutaVial?.proveedor || 'OSRM (Open Source Routing Machine)'}</b>
          </div>
          <div>
            Atribución: {simulador?.rutaVial?.atribucion || '© OpenStreetMap contributors, motor de ruteo OSRM'}
          </div>
        </div>
      </div>
    </Modal>
  );
}
