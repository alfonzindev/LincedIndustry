import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, FileText, MapPin, Plus, Trash2, Truck, UserRound, Warehouse } from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { Badge, Field } from '../../core/ui/Kit';
import { ProductPicker } from '../../core/components/ProductPicker';
import { getConfig, useCollection } from '../../core/store';
import { useAuth } from '../../core/auth';
import type { Almacen, Cliente, Cotizacion, FormaPago, Kardex, Linea, Producto, Venta } from '../../core/types';
import { money, num } from '../../core/format';
import { stockDe } from '../inventario/inventario.service';
import { saldoCliente } from '../finanzas/finanzas.service';
import { ClientePicker } from './ClientePicker';
import { AlmacenPickerModal } from './AlmacenPickerModal';
import { calcularTotales, emitirVenta, validarVenta } from './ventas.service';
import { guardarCotizacion } from './cotizaciones.service';

export interface NuevaVentaModalProps {
  open: boolean;
  onClose: () => void;
  modo?: 'venta' | 'cotizacion';
  cotizacionInicial?: Cotizacion | null;
  onVentaEmitida?: (venta: Venta) => void;
  onCotizacionGuardada?: (cotizacion: Cotizacion) => void;
}

export function NuevaVentaModal({
  open,
  onClose,
  modo = 'venta',
  cotizacionInicial = null,
  onVentaEmitida,
  onCotizacionGuardada,
}: NuevaVentaModalProps) {
  const fb = useFeedback();
  const { user, perfil } = useAuth();
  const almacenes = useCollection<Almacen>('almacenes');
  const clientes = useCollection<Cliente>('clientes');
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');

  const [clienteId, setClienteId] = useState('');
  const [almacenId, setAlmacenId] = useState('');
  const [items, setItems] = useState<Linea[]>([]);
  const [formaPago, setFormaPago] = useState<FormaPago>('contado');
  const [dias, setDias] = useState(30);
  const [tipo, setTipo] = useState<'boleta' | 'factura'>('boleta');
  const [requiereEnvio, setRequiereEnvio] = useState(true);
  const [direccionEnvio, setDireccionEnvio] = useState('');
  const [notasEnvio, setNotasEnvio] = useState('');
  const [costoEnvioInput, setCostoEnvioInput] = useState('0.00');
  const [observaciones, setObservaciones] = useState('');
  const [cotizacionId, setCotizacionId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const [pickCliente, setPickCliente] = useState(false);
  const [pickProd, setPickProd] = useState(false);
  const [pickAlmacen, setPickAlmacen] = useState(false);

  useEffect(() => {
    if (open) {
      if (cotizacionInicial) {
        setClienteId(cotizacionInicial.clienteId);
        setItems(cotizacionInicial.items.map((it) => ({ ...it })));
        setCostoEnvioInput(
          cotizacionInicial.costoEnvio !== undefined && cotizacionInicial.costoEnvio !== null
            ? Number(cotizacionInicial.costoEnvio).toFixed(2)
            : '0.00'
        );
        setObservaciones(cotizacionInicial.observaciones || '');
        setCotizacionId(cotizacionInicial.id);
        const cli = clientes.find((c) => c.id === cotizacionInicial.clienteId);
        if (cli?.tipoDoc === 'RUC') setTipo('factura');
        if (cli?.direccion) setDireccionEnvio(cli.direccion);
      } else {
        setClienteId('');
        setItems([]);
        setCostoEnvioInput('0.00');
        setObservaciones('');
        setCotizacionId('');
        setTipo('boleta');
        setDireccionEnvio('');
      }
      setFormaPago('contado');
      setDias(30);
      setAlmacenId(almacenes[0]?.id ?? '');
      setRequiereEnvio(true);
      setNotasEnvio('');
      setSubmitting(false);
    }
  }, [open, cotizacionInicial, modo]); // eslint-disable-line

  const cliente = clientes.find((c) => c.id === clienteId);
  const costoEnvioNum = Math.max(0, parseFloat(costoEnvioInput) || 0);
  const t = calcularTotales(items, costoEnvioNum);
  const setLinea = (i: number, patch: Partial<Linea>) => setItems(items.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const almacenActual = useMemo(() => {
    return almacenes.find((a) => a.id === almacenId) ?? null;
  }, [almacenes, almacenId]);

  const resumenAlmacenActual = useMemo(() => {
    if (!almacenActual) return { unidades: 0, productosConStock: 0 };
    let unidades = 0;
    let productosConStock = 0;
    for (const p of productos) {
      const s = stockDe(kardex, p.id, almacenActual.id);
      if (s > 0) {
        productosConStock++;
        unidades += s;
      }
    }
    return { unidades, productosConStock };
  }, [almacenActual, productos, kardex]);

  // Detección de líneas de venta que superan el stock del almacén activo (solo en modo venta)
  const lineasConConflicto = useMemo(() => {
    if (modo !== 'venta' || !almacenId) return [];
    return items
      .map((l, index) => {
        const p = productos.find((x) => x.id === l.productoId);
        const stock = stockDe(kardex, l.productoId, almacenId);
        const insuficiente = l.cantidad > stock;
        return {
          index,
          linea: l,
          producto: p,
          stock,
          insuficiente,
          faltante: l.cantidad - Math.max(0, stock),
        };
      })
      .filter((x) => x.insuficiente);
  }, [modo, items, productos, kardex, almacenId]);

  const addProducto = (p: Producto) => {
    setPickProd(false);
    setItems((cur) => (cur.some((l) => l.productoId === p.id) ? cur : [...cur, { productoId: p.id, cantidad: 1, precio: p.precio }]));
  };

  const guardarCot = async () => {
    if (submitting) return;
    if (!clienteId) return fb.err('Selecciona un cliente para registrar la cotización.');
    if (items.length === 0) return fb.err('Agrega al menos un producto a la cotización.');

    setSubmitting(true);
    try {
      const cot = guardarCotizacion({
        clienteId,
        items,
        costoEnvio: costoEnvioNum,
        observaciones: observaciones.trim() || undefined,
        usuarioActual: {
          uid: user || 'usuario-erp',
          nombre: perfil?.nombre || 'Usuario Comercial',
          email: perfil?.email,
        },
      });
      fb.ok(`Cotización ${cot.numero} guardada con éxito con estado Pendiente.`);
      onCotizacionGuardada?.(cot);
      onClose();
    } catch (e: any) {
      fb.err(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const emitir = async () => {
    if (submitting) return;
    if (!almacenId) return fb.err('Selecciona un almacén de salida.');
    if (lineasConConflicto.length > 0) {
      const nombres = lineasConConflicto.map((c) => c.producto?.nombre ?? 'Producto').join(', ');
      return fb.err(`Corrige las líneas con stock insuficiente antes de continuar: ${nombres}.`);
    }

    const dirEfectiva = direccionEnvio.trim() || cliente?.direccion || '';
    if (requiereEnvio && !dirEfectiva) {
      return fb.err('Indica la dirección física para el despacho a domicilio.');
    }

    const data = {
      clienteId,
      almacenId,
      items,
      formaPago,
      diasCredito: dias,
      tipoComprobante: tipo,
      requiereEnvio,
      direccionEnvio: dirEfectiva,
      notasEnvio: notasEnvio.trim(),
      costoEnvio: costoEnvioNum,
      cotizacionId: cotizacionId || undefined,
      observaciones: observaciones.trim() || undefined,
      usuarioActual: {
        uid: user || 'usuario-erp',
        nombre: perfil?.nombre || 'Usuario Ventas',
        email: perfil?.email,
      },
    };

    try {
      validarVenta(data);
    } catch (e: any) {
      return fb.err(e.message);
    }

    const unidades = items.reduce((s, l) => s + l.cantidad, 0);
    const alm = almacenActual?.nombre ?? '';
    const detalles: [string, string][] = [
      ['Cliente', cliente!.nombre],
      ['Comprobante', tipo === 'factura' ? 'Factura' : 'Boleta'],
      ['Kardex', `Salida de ${num(unidades)} u. · ${items.length} producto(s)`],
      ['Almacén', alm],
      ['Despacho logístico', requiereEnvio ? `Envío a: ${dirEfectiva}` : 'Entrega directa en almacén'],
      ['Condición', formaPago === 'credito' ? `Crédito ${dias} días` : 'Contado'],
    ];

    if (costoEnvioNum > 0) {
      detalles.push(['Costo de envío', money(costoEnvioNum)]);
    }

    if (cotizacionInicial) {
      detalles.push(['Cotización origen', cotizacionInicial.numero]);
    }

    detalles.push(['Total de la venta', money(t.total)]);

    const ok = await fb.confirm({
      title: cotizacionInicial ? `Emitir venta desde cotización ${cotizacionInicial.numero}` : 'Confirmar emisión de venta',
      message: 'Al confirmar se registrará la salida en el kardex y se emitirá el comprobante oficial.',
      details: detalles,
      confirmText: 'Emitir venta',
    });
    if (!ok) return;

    setSubmitting(true);
    try {
      const v = emitirVenta(data);
      fb.ok(
        `Venta ${v.numero} emitida con éxito.${
          requiereEnvio ? ' Solicitud logística creada en Torre de Control.' : ''
        }${cotizacionInicial ? ` Cotización ${cotizacionInicial.numero} marcada como Convertida.` : ''}`
      );
      onVentaEmitida?.(v);
      onClose();
    } catch (e: any) {
      fb.err(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitulo =
    modo === 'cotizacion'
      ? 'Nueva cotización'
      : cotizacionInicial
      ? `Pasar cotización ${cotizacionInicial.numero} a venta`
      : 'Nueva venta';

  const modalFooter = (
    <>
      <button className="btn" onClick={onClose} disabled={submitting}>
        Cancelar
      </button>
      {modo === 'cotizacion' ? (
        <button
          className="btn btn-primary"
          disabled={submitting || !clienteId || items.length === 0}
          onClick={guardarCot}
        >
          {submitting ? 'Guardando…' : 'Guardar cotización'}
        </button>
      ) : (
        <button
          className="btn btn-primary"
          disabled={submitting || lineasConConflicto.length > 0 || !almacenId || items.length === 0 || !clienteId}
          onClick={emitir}
        >
          {submitting ? 'Emitiendo…' : 'Emitir venta'}
        </button>
      )}
    </>
  );

  return (
    <>
      <Modal open={open} onClose={onClose} size="xl" title={modalTitulo} footer={modalFooter}>
        <div className="doc-layout">
          <div>
            {/* Banner explicativo en modo cotización */}
            {modo === 'cotizacion' && (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: 8,
                  padding: '10px 14px',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <FileText size={20} color="#0284c7" />
                <div style={{ fontSize: 12, color: '#334155' }}>
                  <b style={{ color: '#0f172a' }}>Registro de propuesta comercial:</b> Esta cotización no emite comprobante tributario, no afecta el inventario ni genera órdenes de despacho. Podrás convertirla a venta definitiva en cualquier momento desde el listado de cotizaciones.
                </div>
              </div>
            )}

            {/* Banner explicativo en conversión a venta */}
            {modo === 'venta' && cotizacionInicial && (
              <div
                style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 8,
                  padding: '10px 14px',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <ArrowRightLeft size={20} color="#2563eb" />
                <div style={{ fontSize: 12, color: '#1e40af' }}>
                  <b>Convirtiendo cotización {cotizacionInicial.numero} a venta:</b> Los datos del cliente, productos, precios, observaciones y costo de envío han sido transferidos. Selecciona el almacén de salida y la condición de pago para emitir la venta.
                </div>
              </div>
            )}

            {/* Configuración operativa de venta (almacén, comprobante y pago) */}
            {modo === 'venta' && (
              <div className="form-grid" style={{ marginBottom: 16 }}>
                {/* Selector profesional de almacén de salida con modal */}
                <Field label="Almacén de salida" span>
                  <div
                    className="almacen-form-trigger"
                    onClick={() => setPickAlmacen(true)}
                    role="button"
                    tabIndex={0}
                    aria-label={
                      almacenActual
                        ? `Almacén de salida: ${almacenActual.nombre}. Haz clic para cambiar almacén.`
                        : 'Seleccionar almacén de salida'
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPickAlmacen(true);
                      }
                    }}
                  >
                    <div className="almacen-trigger-main">
                      <div className="almacen-trigger-avatar">
                        <Warehouse size={18} />
                      </div>
                      <div className="almacen-trigger-info">
                        <div className="almacen-trigger-title">
                          <b>{almacenActual ? almacenActual.nombre : 'Seleccionar almacén de salida'}</b>
                          {almacenActual ? (
                            <Badge tone={resumenAlmacenActual.unidades > 0 ? 'ok' : 'warn'}>
                              {num(resumenAlmacenActual.unidades)} u. disponibles ({resumenAlmacenActual.productosConStock} prod.)
                            </Badge>
                          ) : (
                            <Badge tone="warn">Requerido</Badge>
                          )}
                        </div>
                        <span className="almacen-trigger-sub">
                          <MapPin size={12} style={{ flexShrink: 0 }} />
                          {almacenActual ? almacenActual.ubicacion || 'Ubicación no especificada' : 'Haz clic para seleccionar el almacén del catálogo'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-brass-soft"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPickAlmacen(true);
                      }}
                    >
                      <Warehouse size={13} />
                      {almacenActual ? 'Cambiar almacén' : 'Seleccionar almacén'}
                    </button>
                  </div>
                </Field>

                <Field label="Comprobante">
                  <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value as any)}>
                    <option value="boleta">Boleta de venta</option>
                    <option value="factura">Factura</option>
                  </select>
                </Field>
                <Field label="Condición de pago">
                  <select className="select" value={formaPago} onChange={(e) => setFormaPago(e.target.value as FormaPago)}>
                    <option value="contado">Contado</option>
                    <option value="credito">Crédito</option>
                  </select>
                </Field>
                {formaPago === 'credito' && (
                  <Field label="Días de crédito" span>
                    <input className="input" type="number" min={1} value={dias} onChange={(e) => setDias(Number(e.target.value))} />
                  </Field>
                )}
              </div>
            )}

            {/* Advertencia de stock insuficiente cuando un producto supera las existencias del almacén (solo en venta) */}
            {modo === 'venta' && lineasConConflicto.length > 0 && (
              <div className="stock-alert-banner" role="alert">
                <AlertTriangle size={18} className="stock-alert-icon" />
                <div className="stock-alert-body">
                  <b>Stock insuficiente en el almacén «{almacenActual?.nombre ?? 'seleccionado'}»</b>
                  <p>
                    {lineasConConflicto.length === 1
                      ? `La cantidad solicitada para «${lineasConConflicto[0].producto?.nombre ?? 'Producto'}» (${num(lineasConConflicto[0].linea.cantidad)}) supera el stock disponible en este almacén (${num(lineasConConflicto[0].stock)}).`
                      : `Existen ${lineasConConflicto.length} productos cuyas cantidades solicitadas superan el stock disponible en este almacén.`}{' '}
                    Ajusta las cantidades o elimina los productos con exceso antes de emitir la venta.
                  </p>
                </div>
              </div>
            )}

            {/* Tabla de ítems */}
            <div className="panel venta-items-panel">
              <div className="panel-h">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h3 style={{ margin: 0 }}>{modo === 'cotizacion' ? 'Productos a cotizar' : 'Detalle de la venta'}</h3>
                  {items.length > 0 && (
                    <span className="badge" style={{ fontSize: 10 }}>
                      {items.length} {items.length === 1 ? 'ítem' : 'ítems'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-brass btn-sm"
                  disabled={modo === 'venta' && !almacenId}
                  onClick={() => setPickProd(true)}
                >
                  <Plus size={15} /> Agregar producto
                </button>
              </div>
              {items.length === 0 ? (
                <div className="empty">
                  <b>Aún no hay productos</b>Usa «Agregar producto» para elegirlos desde el catálogo.
                </div>
              ) : (
                <div className="tbl-wrap venta-items-scroll">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th className="r">Stock ref.</th>
                        <th className="r">Cantidad</th>
                        <th className="r">Precio unit.</th>
                        <th className="r">Importe</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((l, i) => {
                        const p = productos.find((x) => x.id === l.productoId);
                        const stock = stockDe(kardex, l.productoId, almacenId);
                        const supera = modo === 'venta' && Boolean(almacenId) && l.cantidad > stock;
                        return (
                          <tr key={l.productoId} style={supera ? { background: '#fff8f8' } : undefined}>
                            <td>
                              <b>{p?.nombre ?? 'Producto'}</b>
                              <div className="hint">{p?.sku}</div>
                            </td>
                            <td className="r">
                              <Badge tone={modo === 'venta' && supera ? 'bad' : stock <= (p?.stockMin ?? 0) ? 'warn' : 'ok'}>
                                {num(stock)} {p?.unidad ?? 'u.'}
                              </Badge>
                            </td>
                            <td className="r">
                              <input
                                className={`input qty ${supera ? 'input-error' : ''}`}
                                type="number"
                                min={1}
                                value={l.cantidad}
                                onChange={(e) => setLinea(i, { cantidad: Math.max(1, Number(e.target.value) || 1) })}
                                aria-label="Cantidad"
                                title={supera ? `Stock insuficiente: disponible ${num(stock)}` : undefined}
                              />
                              {supera && <div className="qty-error-hint">Máx: {num(stock)}</div>}
                            </td>
                            <td className="r">
                              <input
                                className="input qty"
                                type="number"
                                min={0}
                                step="0.01"
                                value={l.precio}
                                onChange={(e) => setLinea(i, { precio: Math.max(0, Number(e.target.value) || 0) })}
                                aria-label="Precio unitario"
                              />
                            </td>
                            <td className="r">{money(l.cantidad * l.precio)}</td>
                            <td>
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label="Quitar producto"
                                onClick={() => setItems(items.filter((_, j) => j !== i))}
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SECCIÓN COSTO DE ENVÍO Y OBSERVACIONES */}
            <div
              style={{
                marginTop: 14,
                marginBottom: 14,
                display: 'grid',
                gridTemplateColumns: '1fr 220px',
                gap: 12,
                alignItems: 'start',
              }}
            >
              <Field label="Observaciones">
                <input
                  className="input"
                  style={{ fontSize: 13 }}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Condiciones comerciales, plazo de entrega, especificaciones…"
                />
              </Field>

              <Field label="Costo de envío (S/)">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontWeight: 700, color: '#475569', fontSize: 13 }}>S/</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    style={{ textAlign: 'right', fontWeight: 700, color: '#0f172a' }}
                    value={costoEnvioInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '' || Number(val) >= 0) {
                        setCostoEnvioInput(val);
                      }
                    }}
                    onBlur={() => {
                      const val = Math.max(0, parseFloat(costoEnvioInput) || 0);
                      setCostoEnvioInput(val.toFixed(2));
                    }}
                    placeholder="0.00"
                    aria-label="Costo de envío en soles"
                  />
                </div>
              </Field>
            </div>

            {/* TOTALES */}
            <div className="totals">
              <div>
                <span>Subtotal</span>
                <span>{money(t.subtotal)}</span>
              </div>
              <div>
                <span>IGV ({getConfig().igv}%)</span>
                <span>{money(t.igv)}</span>
              </div>
              {t.costoEnvio > 0 && (
                <div>
                  <span style={{ color: '#0284c7' }}>Costo de envío</span>
                  <span style={{ color: '#0284c7', fontWeight: 700 }}>{money(t.costoEnvio)}</span>
                </div>
              )}
              <div className="grand">
                <span>Total {modo === 'cotizacion' ? 'cotizado' : ''}</span>
                <span>{money(t.total)}</span>
              </div>
            </div>
          </div>

          <aside className="side-card" aria-label="Datos del cliente y despacho">
            <h4>Cliente</h4>
            {cliente ? (
              <dl className="kv">
                <dt>Nombre</dt>
                <dd>
                  <b>{cliente.nombre}</b>
                </dd>
                <dt>{cliente.tipoDoc}</dt>
                <dd>{cliente.numDoc}</dd>
                <dt>Correo</dt>
                <dd>{cliente.email || '—'}</dd>
                <dt>Teléfono</dt>
                <dd>{cliente.telefono || '—'}</dd>
                <dt>Dirección</dt>
                <dd>{cliente.direccion || '—'}</dd>
                {modo === 'venta' && (
                  <>
                    <dt>Crédito</dt>
                    <dd>{cliente.limiteCredito ? money(cliente.limiteCredito) : 'Sin límite definido'}</dd>
                    <dt>Saldo</dt>
                    <dd>{money(saldoCliente(cliente.id))}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="hint" style={{ marginTop: 0 }}>
                Aún no hay cliente seleccionado.
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 14, width: '100%', justifyContent: 'center' }}
              onClick={() => setPickCliente(true)}
            >
              <UserRound size={16} /> {cliente ? 'Cambiar cliente' : 'Seleccionar o crear cliente'}
            </button>

            {/* SECCIÓN LOGÍSTICA: Despacho a destino (únicamente en venta) */}
            {modo === 'venta' && (
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Truck size={16} color="#2563eb" />
                    <span>Despacho Logístico</span>
                  </span>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={requiereEnvio}
                      onChange={(e) => setRequiereEnvio(e.target.checked)}
                    />
                    <span style={{ fontWeight: 600, color: requiereEnvio ? '#1d4ed8' : '#64748b' }}>
                      {requiereEnvio ? 'Requiere envío' : 'Entrega en tienda'}
                    </span>
                  </label>
                </div>

                {requiereEnvio ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Field label="Dirección de Entrega">
                      <input
                        className="input"
                        style={{ fontSize: 12 }}
                        value={direccionEnvio}
                        onChange={(e) => setDireccionEnvio(e.target.value)}
                        placeholder={cliente?.direccion || 'Av., Jr., Calle, Distrito…'}
                      />
                    </Field>
                    <Field label="Notas para el Conductor">
                      <input
                        className="input"
                        style={{ fontSize: 12 }}
                        value={notasEnvio}
                        onChange={(e) => setNotasEnvio(e.target.value)}
                        placeholder="Horario preferente, portón, referencia…"
                      />
                    </Field>
                    {cliente?.coordenadas && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#059669' }}>
                        <MapPin size={12} />
                        <span>Coordenadas GPS registradas para cálculo de ruta.</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>
                    El cliente retirará la mercadería directamente en el almacén de salida. No se creará orden de transporte en Torre de Control.
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      </Modal>

      {/* Modal profesional de selección de almacén */}
      {modo === 'venta' && (
        <AlmacenPickerModal
          open={pickAlmacen}
          onClose={() => setPickAlmacen(false)}
          selectedId={almacenId}
          onSelect={(a) => {
            setAlmacenId(a.id);
            setPickAlmacen(false);
          }}
        />
      )}

      <ClientePicker
        open={pickCliente}
        onClose={() => setPickCliente(false)}
        onSelect={(c) => {
          setClienteId(c.id);
          setPickCliente(false);
          if (c.tipoDoc === 'RUC') setTipo('factura');
          if (c.direccion) setDireccionEnvio(c.direccion);
        }}
      />
      <ProductPicker
        open={pickProd}
        onClose={() => setPickProd(false)}
        onPick={addProducto}
        almacenId={modo === 'venta' ? almacenId : undefined}
        modo={modo}
        excluir={items.map((l) => l.productoId)}
      />
    </>
  );
}
