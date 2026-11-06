import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Info,
  MapPin,
  PackageOpen,
  Search,
  Warehouse,
  X,
} from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { Badge } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Almacen, Kardex, Producto } from '../../core/types';
import { money, num, round2 } from '../../core/format';
import { stockDe } from '../inventario/inventario.service';

interface Props {
  open: boolean;
  onClose: () => void;
  selectedId: string;
  onSelect: (almacen: Almacen) => void;
}

export function AlmacenPickerModal({ open, onClose, selectedId, onSelect }: Props) {
  const almacenes = useCollection<Almacen>('almacenes');
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');

  const [tempSelectedId, setTempSelectedId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [soloBajoStock, setSoloBajoStock] = useState(false);

  // Inicializa el almacén seleccionado temporal al abrir el modal
  useEffect(() => {
    if (open) {
      setSearchQuery('');
      setProductQuery('');
      setSoloBajoStock(false);
      const inicial = selectedId && almacenes.some((a) => a.id === selectedId)
        ? selectedId
        : (almacenes[0]?.id ?? '');
      setTempSelectedId(inicial);
    }
  }, [open, selectedId, almacenes]);

  // Cálculo memoizado de métricas resumidas para cada almacén registrado
  const metricasAlmacenes = useMemo(() => {
    const map = new Map<string, { productosConStock: number; unidades: number; valorCosto: number; bajas: number }>();
    for (const a of almacenes) {
      let productosConStock = 0;
      let unidades = 0;
      let valorCosto = 0;
      let bajas = 0;

      for (const p of productos) {
        const s = stockDe(kardex, p.id, a.id);
        if (s > 0) {
          productosConStock++;
          unidades += s;
          valorCosto += s * p.costo;
          if (s <= p.stockMin) {
            bajas++;
          }
        }
      }

      map.set(a.id, {
        productosConStock,
        unidades: round2(unidades),
        valorCosto: round2(valorCosto),
        bajas,
      });
    }
    return map;
  }, [almacenes, productos, kardex]);

  // Filtrado de almacenes en el panel izquierdo
  const almacenesFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return almacenes;
    return almacenes.filter((a) => {
      const nombre = (a.nombre || '').toLowerCase();
      const ubicacion = (a.ubicacion || '').toLowerCase();
      return nombre.includes(q) || ubicacion.includes(q);
    });
  }, [almacenes, searchQuery]);

  // Almacén actualmente enfocado/seleccionado en el modal
  const selectedWarehouse = useMemo(() => {
    return almacenes.find((a) => a.id === tempSelectedId) ?? null;
  }, [almacenes, tempSelectedId]);

  // Detalle profundo del inventario del almacén seleccionado (Panel derecho)
  const selectedDetail = useMemo(() => {
    if (!selectedWarehouse) return null;
    const items: Array<{
      producto: Producto;
      stock: number;
      valorCosto: number;
      esBajo: boolean;
    }> = [];

    let unidades = 0;
    let valorCosto = 0;
    let bajas = 0;

    for (const p of productos) {
      const s = stockDe(kardex, p.id, selectedWarehouse.id);
      if (s > 0) {
        const val = round2(s * p.costo);
        const esBajo = s <= p.stockMin;
        if (esBajo) bajas++;
        unidades += s;
        valorCosto += val;
        items.push({
          producto: p,
          stock: s,
          valorCosto: val,
          esBajo,
        });
      }
    }

    // Ordenamiento alfabético por nombre de producto
    items.sort((a, b) => a.producto.nombre.localeCompare(b.producto.nombre));

    return {
      productosConStock: items.length,
      unidades: round2(unidades),
      valorCosto: round2(valorCosto),
      bajas,
      items,
    };
  }, [selectedWarehouse, productos, kardex]);

  // Filtrado interno de la lista de productos del panel derecho
  const productosVisibles = useMemo(() => {
    if (!selectedDetail) return [];
    let list = selectedDetail.items;
    if (soloBajoStock) {
      list = list.filter((i) => i.esBajo);
    }
    const pq = productQuery.trim().toLowerCase();
    if (pq) {
      list = list.filter(
        (i) =>
          i.producto.nombre.toLowerCase().includes(pq) ||
          i.producto.sku.toLowerCase().includes(pq) ||
          (i.producto.categoria && i.producto.categoria.toLowerCase().includes(pq))
      );
    }
    return list;
  }, [selectedDetail, soloBajoStock, productQuery]);

  const handleConfirmar = () => {
    if (!selectedWarehouse) return;
    onSelect(selectedWarehouse);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Selección de almacén de salida"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selectedWarehouse}
            onClick={handleConfirmar}
          >
            <Check size={16} /> Usar almacén
          </button>
        </>
      }
    >
      <div className="almacen-picker-layout">
        {/* PANEL IZQUIERDO: Listado de almacenes */}
        <section className="almacen-list-panel" aria-label="Listado de almacenes">
          <div className="almacen-list-header">
            <div className="search">
              <Search size={15} />
              <input
                className="input"
                type="text"
                value={searchQuery}
                placeholder="Buscar por nombre o ubicación…"
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Buscar almacén"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ position: 'absolute', right: 6, top: 6, width: 24, height: 24 }}
                  onClick={() => setSearchQuery('')}
                  title="Limpiar búsqueda"
                  aria-label="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="almacen-cards-container" role="radiogroup" aria-label="Almacenes disponibles">
            {almacenes.length === 0 ? (
              <div className="empty">
                <b>No hay almacenes registrados</b>
                Importa el archivo CSV de almacenes desde el módulo Configuración.
              </div>
            ) : almacenesFiltrados.length === 0 ? (
              <div className="empty">
                <b>Sin coincidencias</b>
                No se encontraron almacenes para «{searchQuery}».
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-sm" onClick={() => setSearchQuery('')}>
                    Limpiar filtro
                  </button>
                </div>
              </div>
            ) : (
              almacenesFiltrados.map((a) => {
                const isSelected = a.id === tempSelectedId;
                const isCurrentActive = a.id === selectedId;
                const m = metricasAlmacenes.get(a.id) ?? {
                  productosConStock: 0,
                  unidades: 0,
                  valorCosto: 0,
                  bajas: 0,
                };

                return (
                  <div
                    key={a.id}
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={0}
                    className={`almacen-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setTempSelectedId(a.id)}
                    onDoubleClick={() => {
                      setTempSelectedId(a.id);
                      onSelect(a);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setTempSelectedId(a.id);
                      }
                    }}
                  >
                    <div className="almacen-card-top">
                      <div className="almacen-card-name">{a.nombre}</div>
                      {isSelected ? (
                        <span className="badge" style={{ background: '#e2faff', color: '#097089', border: '1px solid #bbf2fc' }}>
                          <Check size={11} /> Seleccionado
                        </span>
                      ) : isCurrentActive ? (
                        <Badge tone="navy">Actual en venta</Badge>
                      ) : null}
                    </div>

                    <div className="almacen-card-loc">
                      <MapPin size={12} style={{ flexShrink: 0 }} />
                      <span>{a.ubicacion || 'Ubicación no especificada'}</span>
                    </div>

                    <div className="almacen-card-badges">
                      <Badge tone={m.productosConStock > 0 ? 'navy' : undefined}>
                        {m.productosConStock} {m.productosConStock === 1 ? 'producto' : 'productos'} con stock
                      </Badge>
                      <Badge tone={m.unidades > 0 ? 'ok' : 'warn'}>
                        {num(m.unidades)} unid. disp.
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* PANEL DERECHO: Información del almacén seleccionado */}
        <section className="almacen-detail-panel" aria-label="Información del almacén seleccionado">
          {!selectedWarehouse ? (
            <div className="empty" style={{ margin: 'auto' }}>
              <b>Ningún almacén seleccionado</b>
              Elige un almacén del panel izquierdo para visualizar su inventario valorizado y stock disponible.
            </div>
          ) : (
            <>
              {/* Encabezado del almacén */}
              <div className="almacen-detail-header">
                <div>
                  <h3>{selectedWarehouse.nombre}</h3>
                  <p>
                    <MapPin size={13} />
                    {selectedWarehouse.ubicacion || 'Ubicación no especificada'}
                  </p>
                </div>
                <div>
                  {selectedWarehouse.id === selectedId ? (
                    <Badge tone="navy">Almacén activo en la venta</Badge>
                  ) : (
                    <Badge tone="ok">Selección lista para aplicar</Badge>
                  )}
                </div>
              </div>

              {/* Indicadores clave (Stats) */}
              <div className="almacen-stats-grid">
                <div className="almacen-stat-card">
                  <div className="l">Productos con existencias</div>
                  <div className="v">{selectedDetail?.productosConStock ?? 0}</div>
                  <div className="n">Con existencia mayor a cero</div>
                </div>

                <div className="almacen-stat-card accent">
                  <div className="l">Unidades disponibles</div>
                  <div className="v">{num(selectedDetail?.unidades ?? 0)}</div>
                  <div className="n">Calculadas en tiempo real por Kardex</div>
                </div>

                <div className="almacen-stat-card">
                  <div className="l">Valoración del inventario</div>
                  <div className="v">{money(selectedDetail?.valorCosto ?? 0)}</div>
                  <div className="n">Valorizado al costo registrado</div>
                </div>
              </div>

              {/* Alerta de existencias bajas */}
              {selectedDetail && selectedDetail.bajas > 0 ? (
                <div className="almacen-alert-box warn" role="alert">
                  <AlertTriangle size={17} style={{ flexShrink: 0 }} />
                  <div>
                    <b>
                      Alerta de existencias bajas: {selectedDetail.bajas}{' '}
                      {selectedDetail.bajas === 1 ? 'producto' : 'productos'} en o por debajo del stock mínimo
                    </b>
                    <div style={{ marginTop: 2, fontSize: 11, opacity: 0.9 }}>
                      Revisa las cantidades antes de emitir pedidos de alto volumen para evitar quiebres de stock.
                    </div>
                  </div>
                </div>
              ) : selectedDetail && selectedDetail.productosConStock > 0 ? (
                <div className="almacen-alert-box ok">
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <div>
                    <b>Existencias estables:</b> Todos los productos con stock en este almacén superan su stock mínimo registrado.
                  </div>
                </div>
              ) : null}

              {/* Detalle completo de productos con scroll interno */}
              <div className="almacen-prods-section">
                <div className="almacen-prods-header">
                  <h4>
                    Productos disponibles en almacén{' '}
                    <span style={{ fontWeight: 500, color: '#718299' }}>
                      ({productosVisibles.length}{' '}
                      {selectedDetail && productosVisibles.length !== selectedDetail.items.length
                        ? `de ${selectedDetail.items.length}`
                        : ''}
                      )
                    </span>
                  </h4>

                  {selectedDetail && selectedDetail.items.length > 0 && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {selectedDetail.bajas > 0 && (
                        <button
                          type="button"
                          className={`btn btn-sm ${soloBajoStock ? 'btn-brass' : ''}`}
                          onClick={() => setSoloBajoStock(!soloBajoStock)}
                          title="Filtrar solo productos con stock bajo o crítico"
                        >
                          <AlertTriangle size={13} />
                          {soloBajoStock ? 'Ver todos' : `Solo bajo stock (${selectedDetail.bajas})`}
                        </button>
                      )}
                      <div className="search" style={{ minWidth: 190, maxWidth: 240 }}>
                        <Search size={14} />
                        <input
                          className="input"
                          type="text"
                          value={productQuery}
                          placeholder="Filtrar producto o SKU…"
                          onChange={(e) => setProductQuery(e.target.value)}
                          aria-label="Filtrar productos"
                          style={{ padding: '6px 10px 6px 30px', fontSize: 11.5 }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {selectedDetail && selectedDetail.productosConStock === 0 ? (
                  <div className="almacen-empty-stock">
                    <PackageOpen size={36} color="#8a9baa" />
                    <b>Almacén sin existencias registradas</b>
                    <p>
                      Este almacén no cuenta actualmente con productos con saldo positivo en el Kardex.
                      Para poder despachar ventas desde aquí, registra una entrada de inventario o una transferencia interna.
                    </p>
                  </div>
                ) : productosVisibles.length === 0 ? (
                  <div className="empty" style={{ padding: '24px 10px' }}>
                    <b>No hay productos que coincidan</b>
                    {soloBajoStock
                      ? 'No hay productos con stock bajo bajo los criterios de búsqueda actuales.'
                      : `Sin resultados para «${productQuery}».`}
                  </div>
                ) : (
                  <div className="almacen-prods-table-wrap">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Producto</th>
                          <th className="r">Cantidad</th>
                          <th className="c">Unidad</th>
                          <th className="r">Costo unit.</th>
                          <th className="r">Valor al costo</th>
                          <th className="c">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {productosVisibles.map((item) => (
                          <tr key={item.producto.id}>
                            <td>
                              <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#455972' }}>
                                {item.producto.sku}
                              </span>
                            </td>
                            <td>
                              <b>{item.producto.nombre}</b>
                              {item.producto.categoria && (
                                <div className="hint">{item.producto.categoria}</div>
                              )}
                            </td>
                            <td className="r">
                              <Badge tone={item.esBajo ? 'warn' : 'ok'}>
                                {num(item.stock)}
                              </Badge>
                            </td>
                            <td className="c">{item.producto.unidad || 'UND'}</td>
                            <td className="r">{money(item.producto.costo)}</td>
                            <td className="r">
                              <b>{money(item.valorCosto)}</b>
                            </td>
                            <td className="c">
                              {item.esBajo ? (
                                <Badge tone="warn">Bajo stock</Badge>
                              ) : (
                                <Badge tone="ok">Normal</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}
