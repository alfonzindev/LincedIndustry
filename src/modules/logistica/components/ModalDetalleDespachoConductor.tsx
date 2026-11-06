import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Navigation,
  Package,
  Route,
  ShieldCheck,
  Truck,
  User,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import { PdfPreviewButton } from '../../../core/components/PdfPreviewButton';
import { useCollection } from '../../../core/store';
import type { Cliente, Comprobante, EnvioDespacho, Producto, Venta } from '../../../core/types';
import { normalizarEstadoEnvio } from '../envios.service';
import { fmtDate, fmtDateTime, money } from '../../../core/format';
import { comprobantePDFBlob } from '../../../core/pdf';

interface ModalDetalleDespachoConductorProps {
  open: boolean;
  onClose: () => void;
  envio: EnvioDespacho | null;
  onAceptarDespacho?: (envio: EnvioDespacho) => Promise<void>;
  onIniciarRecorrido?: (envio: EnvioDespacho) => Promise<void>;
  onFinalizarViaje?: (envio: EnvioDespacho) => void;
  onVerRutaCompleta?: (envio: EnvioDespacho) => void;
  procesandoAccion?: boolean;
  gpsAutorizado?: boolean;
}

export function ModalDetalleDespachoConductor({
  open,
  onClose,
  envio,
  onAceptarDespacho,
  onIniciarRecorrido,
  onFinalizarViaje,
  onVerRutaCompleta,
  procesandoAccion = false,
  gpsAutorizado = false,
}: ModalDetalleDespachoConductorProps) {
  const comprobantes = useCollection<Comprobante>('comprobantes');
  const ventas = useCollection<Venta>('ventas');
  const clientes = useCollection<Cliente>('clientes');
  const productos = useCollection<Producto>('productos');

  if (!open || !envio) return null;

  const st = normalizarEstadoEnvio(envio.estado);

  // Vincular venta y comprobante fiscal real si existen
  const ventaAsociada = ventas.find(
    (v) =>
      v.id === envio.referenciaOrigenId ||
      v.numero === envio.numeroOperacion ||
      v.id === envio.ventaId
  );
  const comprobanteAsociado = comprobantes.find(
    (c) =>
      (ventaAsociada && c.ventaId === ventaAsociada.id) ||
      (envio.comprobanteRef && (c.id === envio.comprobanteRef || c.numero === envio.comprobanteRef))
  );
  const clienteAsociado = clientes.find(
    (x) => x.id === ventaAsociada?.clienteId || x.nombre === envio.clienteNombre
  );

  return (
    <Modal open={open} onClose={onClose} title={`Despacho ${envio.id}`} size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: '85vh', overflowY: 'auto' }}>
        {/* Encabezado Principal */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            borderBottom: '1px solid #e2e8f0',
            paddingBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                background: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Package size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
                  Despacho {envio.id}
                </h2>
                {st === 'pendiente' && <Badge tone="warn">Pendiente de Aceptación</Badge>}
                {st === 'preparado' && <Badge tone="navy">Aceptado · Preparado</Badge>}
                {st === 'en_transito' && <Badge tone="navy">En Ruta Activa</Badge>}
                {st === 'entregado' && <Badge tone="ok">Entregado Conforme</Badge>}
                {st === 'cancelado' && <Badge tone="bad">Cancelado</Badge>}
              </div>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Operación comercial: <strong>{envio.numeroOperacion || envio.referenciaOrigenId}</strong>
                {envio.tipoOrigen === 'venta' ? ' (Venta Directa)' : ' (Transferencia Interna)'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              padding: 4,
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Barra de Acciones Rápidas Superior */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '12px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12, color: '#475569' }}>
            <span>
              <strong>Distancia estimada: </strong>
              {envio.distanciaEstimadaKm ? `${envio.distanciaEstimadaKm.toFixed(1)} km` : 'Calculada por OSRM'}
            </span>
            <span>
              <strong>Tiempo aprox: </strong>
              {envio.tiempoEstimadoMinutos ? `${Math.round(envio.tiempoEstimadoMinutos)} min` : 'Según tráfico'}
            </span>
          </div>

          {onVerRutaCompleta && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                onClose();
                onVerRutaCompleta(envio);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                fontWeight: 600,
                color: '#0284c7',
                borderColor: '#bae6fd',
                background: '#f0f9ff',
              }}
            >
              <Route size={14} />
              Ver ruta completa en mapa
            </button>
          )}
        </div>

        {/* Grid de Origen, Destino y Cliente */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
          {/* Almacén de Salida */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0f172a', fontWeight: 650, fontSize: 13 }}>
              <Building2 size={16} color="#0284c7" />
              <span>Almacén de Salida (Origen)</span>
            </div>
            <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
              <div><strong>Nombre: </strong>{envio.origenNombre}</div>
              <div><strong>Dirección: </strong>{envio.origenDireccion || 'Almacén Central'}</div>
              {envio.fechaSalida && (
                <div style={{ color: '#64748b', marginTop: 4 }}>
                  Salida registrada: {fmtDateTime(envio.fechaSalida)}
                </div>
              )}
            </div>
          </div>

          {/* Cliente y Destino */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0f172a', fontWeight: 650, fontSize: 13 }}>
              <MapPin size={16} color="#dc2626" />
              <span>Cliente y Punto de Entrega (Destino)</span>
            </div>
            <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.5 }}>
              <div><strong>Destinatario: </strong>{envio.destinoNombre || envio.clienteNombre || 'Cliente'}</div>
              {envio.clienteDocumento && (
                <div><strong>RUC/DNI: </strong>{envio.clienteDocumento}</div>
              )}
              {envio.clienteTelefono && (
                <div><strong>Teléfono: </strong>{envio.clienteTelefono}</div>
              )}
              <div><strong>Dirección: </strong>{envio.destinoDireccion}</div>
            </div>
          </div>
        </div>

        {/* Ficha Vehículo y Conductor */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '14px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 12,
            fontSize: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>
              <Truck size={15} color="#059669" />
              <span>Vehículo de Transporte</span>
            </div>
            <div style={{ color: '#475569' }}>
              Placa: <strong style={{ color: '#0f172a' }}>{envio.vehiculoPlaca || 'Sin asignar'}</strong>
              {envio.vehiculoMarca && ` · ${envio.vehiculoMarca} ${envio.vehiculoModelo || ''}`}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#0f172a', marginBottom: 4 }}>
              <User size={15} color="#2563eb" />
              <span>Conductor Asignado</span>
            </div>
            <div style={{ color: '#475569' }}>
              <strong style={{ color: '#0f172a' }}>{envio.conductorNombre || 'Conductor Autorizado'}</strong>
              {envio.conductorEmail && <span style={{ fontSize: 11, display: 'block', color: '#64748b' }}>{envio.conductorEmail}</span>}
            </div>
          </div>
        </div>

        {/* Comprobante Fiscal Relacionado */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '12px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileText size={18} color="#475569" />
            <div>
              <strong style={{ fontSize: 13, color: '#0f172a' }}>Comprobante de Pago Oficial</strong>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {comprobanteAsociado ? (
                  <span>
                    {comprobanteAsociado.tipo === 'factura' ? 'Factura Electrónica' : 'Boleta de Venta'}:{' '}
                    <strong style={{ color: '#0f172a' }}>{comprobanteAsociado.numero}</strong> · Total:{' '}
                    {ventaAsociada ? money(ventaAsociada.total) : '—'}
                  </span>
                ) : (
                  <span>Venta registrada sin comprobante emitido aún (Operación #{envio.numeroOperacion || envio.referenciaOrigenId})</span>
                )}
              </div>
            </div>
          </div>

          {comprobanteAsociado && ventaAsociada && (
            <PdfPreviewButton
              title={`Comprobante ${comprobanteAsociado.numero}`}
              filename={`${comprobanteAsociado.numero}.pdf`}
              label="Ver Documento PDF"
              className="btn btn-sm btn-outline"
              makePdf={() =>
                comprobantePDFBlob(
                  comprobanteAsociado,
                  ventaAsociada,
                  clienteAsociado,
                  productos
                )
              }
            />
          )}
        </div>

        {/* Productos y Carga Transportada */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 650, color: '#0f172a', fontSize: 13 }}>
            <Package size={16} color="#d97706" />
            <span>Mercadería y Unidades Transportadas</span>
          </div>

          {envio.items && envio.items.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                  <th style={{ padding: '6px 8px' }}>SKU</th>
                  <th style={{ padding: '6px 8px' }}>Descripción del Producto</th>
                  <th style={{ padding: '6px 8px', textAlign: 'right' }}>Cantidad</th>
                  <th style={{ padding: '6px 8px' }}>Unidad</th>
                </tr>
              </thead>
              <tbody>
                {envio.items.map((it, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '6px 8px', fontFamily: 'monospace', color: '#64748b' }}>{it.sku || '—'}</td>
                    <td style={{ padding: '6px 8px', fontWeight: 500, color: '#0f172a' }}>{it.descripcion}</td>
                    <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>{it.cantidad}</td>
                    <td style={{ padding: '6px 8px', color: '#64748b' }}>{it.unidad || 'UND'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ fontSize: 12, color: '#334155', background: '#f8fafc', padding: 10, borderRadius: 6 }}>
              {envio.itemsResumen || 'Detalle no desglosado en el registro.'}
            </div>
          )}
        </div>

        {/* Historial de Eventos del Despacho */}
        {envio.historialEventos && envio.historialEventos.length > 0 && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#475569' }}>
              <Clock size={14} />
              <span>Bitácora de Eventos del Despacho</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 120, overflowY: 'auto', fontSize: 11 }}>
              {envio.historialEventos.map((ev, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#64748b', borderBottom: '1px dashed #e2e8f0', paddingBottom: 4 }}>
                  <span>
                    <strong style={{ color: '#0f172a' }}>{ev.evento || ev.estado}</strong>
                    {(ev.detalles || ev.nota) && ` — ${ev.detalles || ev.nota}`} ({ev.usuarioNombre || 'Sistema'})
                  </span>
                  <span style={{ fontSize: 10, color: '#94a3b8' }}>
                    {fmtDateTime(ev.fecha || ev.timestamp || '')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Acciones del Conductor según estado */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            borderTop: '1px solid #e2e8f0',
            paddingTop: 14,
          }}
        >
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={procesandoAccion}>
            Cerrar
          </button>

          {st === 'pendiente' && onAceptarDespacho && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAceptarDespacho(envio)}
              disabled={procesandoAccion}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <CheckCircle2 size={16} />
              {procesandoAccion ? 'Aceptando despacho…' : 'Aceptar despacho'}
            </button>
          )}

          {st === 'preparado' && onIniciarRecorrido && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onIniciarRecorrido(envio)}
              disabled={procesandoAccion}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: '#2563eb',
              }}
            >
              <Truck size={16} />
              {procesandoAccion ? 'Iniciando recorrido…' : 'Iniciar recorrido GPS'}
            </button>
          )}

          {st === 'en_transito' && onFinalizarViaje && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                onFinalizarViaje(envio);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: '#059669',
                borderColor: '#059669',
              }}
            >
              <CheckCircle2 size={16} />
              Finalizar viaje y confirmar entrega
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
