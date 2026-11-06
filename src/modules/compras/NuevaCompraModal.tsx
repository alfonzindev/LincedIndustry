import { useEffect, useState } from 'react';
import { AlertCircle, Plus, Trash2, Truck } from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { Field } from '../../core/ui/Kit';
import { getAll, useCollection } from '../../core/store';
import type { Almacen, FormaPago, Insumo, InsumoProveedor, Linea, Producto, Proveedor } from '../../core/types';
import { money, num } from '../../core/format';
import { ProveedorPicker } from './ProveedorPicker';
import { InsumoPicker } from './InsumoPicker';
import { calcularTotales, registrarCompra } from './compras.service';

export function NuevaCompraModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const fb = useFeedback();
  const almacenes = useCollection<Almacen>('almacenes');
  const proveedores = useCollection<Proveedor>('proveedores');
  const insumos = useCollection<Insumo>('insumos');
  const productos = useCollection<Producto>('productos'); // compatibilidad con compras previas

  const [proveedorId, setProveedorId] = useState('');
  const [almacenId, setAlmacenId] = useState('');
  const [items, setItems] = useState<Linea[]>([]);
  const [formaPago, setFormaPago] = useState<FormaPago>('contado');
  const [dias, setDias] = useState(30);
  const [docRef, setDocRef] = useState('');
  const [pickProv, setPickProv] = useState(false);
  const [pickInsumo, setPickInsumo] = useState(false);
  const [avisoProveedor, setAvisoProveedor] = useState('');

  useEffect(() => {
    if (open) {
      setProveedorId('');
      setItems([]);
      setFormaPago('contado');
      setDias(30);
      setDocRef('');
      setAvisoProveedor('');
      setAlmacenId(almacenes[0]?.id ?? '');
    }
  }, [open]); // eslint-disable-line

  const prov = proveedores.find((p) => p.id === proveedorId);
  const t = calcularTotales(items);
  const setLinea = (i: number, patch: Partial<Linea>) =>
    setItems(items.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  // Al cambiar proveedor con ítems ya seleccionados, revalidar precios para evitar costos huérfanos
  const handleSelectProveedor = (p: Proveedor) => {
    setProveedorId(p.id);
    setPickProv(false);

    if (items.length > 0) {
      const relaciones = getAll<InsumoProveedor>('insumo_proveedores');
      let actualizados = 0;
      let sinPrecio = 0;

      const nuevosItems = items.map((l) => {
        const itemId = l.insumoId || l.productoId;
        const rel = relaciones.find((r) => r.insumoId === itemId && r.proveedorId === p.id);
        if (rel) {
          if (rel.costoUnitario !== l.precio) actualizados++;
          return { ...l, precio: rel.costoUnitario };
        } else {
          sinPrecio++;
          return l;
        }
      });

      setItems(nuevosItems);
      if (actualizados > 0 || sinPrecio > 0) {
        const msgs = [];
        if (actualizados > 0) msgs.push(`Se actualizaron los costos de ${actualizados} insumo(s) según ${p.razonSocial}.`);
        if (sinPrecio > 0) msgs.push(`Atención: ${sinPrecio} insumo(s) no tienen costo registrado para este proveedor.`);
        setAvisoProveedor(msgs.join(' '));
      } else {
        setAvisoProveedor('');
      }
    }
  };

  const getItemInfo = (itemId: string) => {
    const ins = insumos.find((x) => x.id === itemId);
    if (ins) return { nombre: ins.nombre, sku: ins.sku, unidad: ins.unidad, categoria: ins.categoria };
    const prod = productos.find((x) => x.id === itemId);
    if (prod) return { nombre: prod.nombre, sku: prod.sku, unidad: prod.unidad, categoria: prod.categoria };
    return { nombre: 'Insumo no encontrado', sku: '—', unidad: 'UND', categoria: 'General' };
  };

  const registrar = async () => {
    if (!prov) return fb.err('Selecciona un proveedor para la compra.');
    if (!almacenId) return fb.err('Selecciona el almacén de destino.');
    if (!docRef.trim()) return fb.err('Ingresa el número de factura o documento entregado por el proveedor.');
    if (items.length === 0) return fb.err('Agrega al menos un insumo a la compra.');
    if (items.some((l) => !(l.cantidad > 0))) return fb.err('Revisa que todas las cantidades sean mayores a cero.');
    if (items.some((l) => !(l.precio >= 0))) return fb.err('Revisa que los costos unitarios sean válidos.');

    const ok = await fb.confirm({
      title: 'Confirmar registro de compra',
      message: 'Al confirmar se registrará la compra y la entrada correspondiente de insumos en el almacén y kardex.',
      details: [
        ['Proveedor', `${prov.razonSocial} (RUC ${prov.ruc})`],
        ['N° Factura proveedor', docRef.trim()],
        ['Almacén destino', almacenes.find((a) => a.id === almacenId)?.nombre ?? '—'],
        ['Insumos adquiridos', `${items.length} tipo(s) de insumos · ${num(items.reduce((s, l) => s + l.cantidad, 0))} u.`],
        ['Condición de pago', formaPago === 'credito' ? `Crédito a ${dias} días` : 'Contado'],
        ['Total', money(t.total)],
      ],
      confirmText: 'Registrar compra',
    });
    if (!ok) return;

    try {
      const c = registrarCompra({
        proveedorId,
        almacenId,
        items,
        formaPago,
        diasCredito: dias,
        documentoRef: docRef.trim(),
      });
      fb.ok(`Compra ${c.numero} registrada con éxito. Factura: ${docRef.trim()}`);
      onClose();
    } catch (e: any) {
      fb.err(e.message ?? 'No se pudo registrar la compra.');
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="xl"
        title="Nueva compra de insumos y materiales"
        footer={
          <>
            <button className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={registrar}>
              Registrar compra
            </button>
          </>
        }
      >
        <div className="doc-layout">
          <div>
            <div className="form-grid" style={{ marginBottom: 16 }}>
              <Field label="Almacén de destino">
                <select className="select" value={almacenId} onChange={(e) => setAlmacenId(e.target.value)}>
                  {almacenes.length === 0 && <option value="">Sin almacenes — importa el CSV de almacenes</option>}
                  {almacenes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="N° de factura / documento del proveedor">
                <input
                  className="input"
                  value={docRef}
                  onChange={(e) => setDocRef(e.target.value)}
                  placeholder="Ej: F001-00012345 o Factura 1234"
                  required
                />
              </Field>

              <Field label="Condición de pago">
                <select
                  className="select"
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value as FormaPago)}
                >
                  <option value="contado">Contado</option>
                  <option value="credito">Crédito</option>
                </select>
              </Field>

              {formaPago === 'credito' && (
                <Field label="Días de crédito">
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={dias}
                    onChange={(e) => setDias(Number(e.target.value))}
                  />
                </Field>
              )}
            </div>

            {avisoProveedor && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 14,
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  fontSize: 12,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{avisoProveedor}</span>
              </div>
            )}

            <div className="panel">
              <div className="panel-h">
                <div>
                  <h3 style={{ margin: 0 }}>Insumos y materiales de la compra</h3>
                  <p className="panel-subtitle">Catálogo exclusivo de compras a proveedores</p>
                </div>
                <button
                  type="button"
                  className="btn btn-brass btn-sm"
                  onClick={() => setPickInsumo(true)}
                >
                  <Plus size={15} /> Agregar insumo / material
                </button>
              </div>

              {items.length === 0 ? (
                <div className="empty">
                  <b>Aún no hay insumos agregados</b>
                  Usa «Agregar insumo / material» para seleccionar botellas, tapas, cajas, azúcar, etiquetas u otros suministros.
                </div>
              ) : (
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Insumo</th>
                        <th>Unidad</th>
                        <th className="r">Cantidad</th>
                        <th className="r">Costo unit. (S/)</th>
                        <th className="r">Importe</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((l, i) => {
                        const itemId = l.insumoId || l.productoId;
                        const info = getItemInfo(itemId);
                        return (
                          <tr key={itemId}>
                            <td>
                              <b>{info.nombre}</b>
                              <div className="hint">
                                {info.sku} · {info.categoria}
                              </div>
                            </td>
                            <td>
                              <span className="badge">{info.unidad}</span>
                            </td>
                            <td className="r">
                              <input
                                className="input qty"
                                type="number"
                                min={1}
                                value={l.cantidad}
                                onChange={(e) => setLinea(i, { cantidad: Number(e.target.value) })}
                                aria-label="Cantidad"
                              />
                            </td>
                            <td className="r">
                              <input
                                className="input qty"
                                type="number"
                                min={0}
                                step="0.0001"
                                value={l.precio}
                                onChange={(e) => setLinea(i, { precio: Number(e.target.value) })}
                                aria-label="Costo unitario"
                              />
                            </td>
                            <td className="r">{money(l.cantidad * l.precio)}</td>
                            <td>
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label="Quitar"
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

            <div className="totals">
              <div>
                <span>Subtotal</span>
                <span>{money(t.subtotal)}</span>
              </div>
              <div>
                <span>IGV (18%)</span>
                <span>{money(t.igv)}</span>
              </div>
              <div className="grand">
                <span>Total compra</span>
                <span>{money(t.total)}</span>
              </div>
            </div>
          </div>

          <aside className="side-card" aria-label="Datos del proveedor">
            <h4>Proveedor de la compra</h4>
            {prov ? (
              <dl className="kv">
                <dt>Razón social</dt>
                <dd>
                  <b>{prov.razonSocial}</b>
                </dd>
                <dt>RUC</dt>
                <dd>{prov.ruc}</dd>
                <dt>Contacto</dt>
                <dd>{prov.contacto || '—'}</dd>
                <dt>Teléfono</dt>
                <dd>{prov.telefono || '—'}</dd>
                <dt>Correo</dt>
                <dd>{prov.email || '—'}</dd>
                <dt>Dirección</dt>
                <dd>{prov.direccion || '—'}</dd>
              </dl>
            ) : (
              <p className="hint" style={{ marginTop: 0 }}>
                Aún no has seleccionado un proveedor. Elige o crea un proveedor para cargar sus insumos y costos.
              </p>
            )}

            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 14, width: '100%', justifyContent: 'center' }}
              onClick={() => setPickProv(true)}
            >
              <Truck size={16} /> {prov ? 'Cambiar proveedor' : 'Seleccionar o crear proveedor'}
            </button>
          </aside>
        </div>
      </Modal>

      <ProveedorPicker
        open={pickProv}
        onClose={() => setPickProv(false)}
        onSelect={handleSelectProveedor}
      />

      <InsumoPicker
        open={pickInsumo}
        onClose={() => setPickInsumo(false)}
        proveedorId={proveedorId}
        almacenId={almacenId}
        excluir={items.map((l) => l.insumoId || l.productoId)}
        onPick={(ins, costo, provId) => {
          setPickInsumo(false);
          if (provId && !proveedorId) {
            setProveedorId(provId);
          }
          setItems((cur) => [
            ...cur,
            {
              productoId: ins.id,
              insumoId: ins.id,
              cantidad: 1,
              precio: costo,
            },
          ]);
        }}
      />
    </>
  );
}
