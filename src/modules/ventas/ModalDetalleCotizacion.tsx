import { ArrowRight, CheckCircle2, Clock, FileText, XCircle } from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { Badge } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Cliente, Cotizacion, Producto } from '../../core/types';
import { fmtDate, money, num } from '../../core/format';
import { cotizacionPDFBlob } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';

interface Props {
  open: boolean;
  onClose: () => void;
  cotizacion: Cotizacion | null;
  onPasarAVenta: (cot: Cotizacion) => void;
}

export function ModalDetalleCotizacion({ open, onClose, cotizacion, onPasarAVenta }: Props) {
  const clientes = useCollection<Cliente>('clientes');
  const productos = useCollection<Producto>('productos');

  if (!cotizacion) return null;

  const cliente = clientes.find((c) => c.id === cotizacion.clienteId);
  const totalArticulos = cotizacion.items.reduce((s, it) => s + it.cantidad, 0);

  const badgeEstado = () => {
    if (cotizacion.estado === 'convertida') {
      return (
        <Badge tone="ok">
          <CheckCircle2 size={12} style={{ marginRight: 4, display: 'inline' }} />
          Convertida a venta ({cotizacion.ventaNumero || 'Emitida'})
        </Badge>
      );
    }
    if (cotizacion.estado === 'anulada') {
      return (
        <Badge tone="bad">
          <XCircle size={12} style={{ marginRight: 4, display: 'inline' }} />
          Anulada
        </Badge>
      );
    }
    return (
      <Badge tone="warn">
        <Clock size={12} style={{ marginRight: 4, display: 'inline' }} />
        Pendiente
      </Badge>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Detalle de Cotización ${cotizacion.numero}`}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cerrar
          </button>
          <PdfPreviewButton
            title={`Cotización ${cotizacion.numero}`}
            filename={`${cotizacion.numero}.pdf`}
            label="Vista previa PDF"
            makePdf={() => cotizacionPDFBlob(cotizacion, cliente, productos)}
          />
          {cotizacion.estado === 'pendiente' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                onPasarAVenta(cotizacion);
              }}
            >
              <ArrowRight size={15} /> Pasar a ventas
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              disabled
              title={
                cotizacion.estado === 'convertida'
                  ? `Ya convertida a la venta ${cotizacion.ventaNumero}`
                  : 'Esta cotización se encuentra anulada'
              }
            >
              {cotizacion.estado === 'convertida' ? 'Ya convertida' : 'Anulada'}
            </button>
          )}
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Banner de estado de conversión */}
        {cotizacion.estado === 'convertida' && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 8,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <CheckCircle2 size={22} color="#16a34a" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: 13, color: '#166534' }}>
              <b>Esta cotización fue convertida en una venta real.</b>
              <div>
                Venta relacionada: <b>{cotizacion.ventaNumero}</b>
                {cotizacion.fechaConversion && ` · Fecha de conversión: ${fmtDate(cotizacion.fechaConversion)}`}
              </div>
            </div>
          </div>
        )}

        {/* Encabezado y datos del cliente */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Información general</span>
            <div style={{ marginTop: 8, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div><b>Código:</b> {cotizacion.numero}</div>
              <div><b>Fecha:</b> {fmtDate(cotizacion.fecha)}</div>
              <div><b>Estado:</b> {badgeEstado()}</div>
              {cotizacion.creadoPor && <div><b>Asesor:</b> {cotizacion.creadoPor}</div>}
            </div>
          </div>

          <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>Datos del cliente</span>
            <div style={{ marginTop: 8, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div><b>Cliente:</b> {cliente?.nombre ?? 'Cliente no registrado'}</div>
              <div><b>{cliente?.tipoDoc ?? 'Doc'}:</b> {cliente?.numDoc ?? '—'}</div>
              <div><b>Dirección:</b> {cliente?.direccion || '—'}</div>
              <div><b>Teléfono:</b> {cliente?.telefono || '—'}</div>
            </div>
          </div>
        </div>

        {/* Observaciones */}
        {cotizacion.observaciones && (
          <div style={{ background: '#f1f5f9', padding: '10px 14px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>Observaciones comerciales</span>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#334155' }}>{cotizacion.observaciones}</p>
          </div>
        )}

        {/* Tabla de productos */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
              Productos cotizados ({cotizacion.items.length} líneas · {num(totalArticulos)} u.)
            </h4>
          </div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Producto</th>
                  <th className="r">Cantidad</th>
                  <th className="r">Precio unit.</th>
                  <th className="r">Importe</th>
                </tr>
              </thead>
              <tbody>
                {cotizacion.items.map((it) => {
                  const p = productos.find((x) => x.id === it.productoId);
                  return (
                    <tr key={it.productoId}>
                      <td><span className="hint">{p?.sku ?? '—'}</span></td>
                      <td><b>{p?.nombre ?? 'Producto'}</b></td>
                      <td className="r">{num(it.cantidad)} {p?.unidad ?? 'u.'}</td>
                      <td className="r">{money(it.precio)}</td>
                      <td className="r"><b>{money(it.cantidad * it.precio)}</b></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Resumen económico */}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div className="totals" style={{ minWidth: 260 }}>
            <div><span>Subtotal</span><span>{money(cotizacion.subtotal)}</span></div>
            <div><span>IGV</span><span>{money(cotizacion.igv)}</span></div>
            {cotizacion.costoEnvio > 0 && (
              <div>
                <span style={{ color: '#0284c7' }}>Costo de envío</span>
                <span style={{ color: '#0284c7', fontWeight: 700 }}>{money(cotizacion.costoEnvio)}</span>
              </div>
            )}
            <div className="grand"><span>Total cotizado</span><span>{money(cotizacion.total)}</span></div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
