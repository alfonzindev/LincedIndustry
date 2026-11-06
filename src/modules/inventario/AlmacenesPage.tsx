import { useMemo, useState } from 'react';
import { Eye, MapPin, Pencil, Plus, Trash2, Warehouse as WarehouseIcon } from 'lucide-react';
import { Badge, PageHeader, Stat, Table } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { FormModal } from '../../core/components/FormModal';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';
import type { FieldDef } from '../../core/components/FormFields';
import { Modal } from '../../core/ui/Modal';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Almacen, Kardex, Producto } from '../../core/types';
import { money, num, fmtDate } from '../../core/format';
import { stockDe } from './inventario.service';
import { reportePDFBlob } from '../../core/pdf';
import type { ReporteData } from '../../core/pdf';

const fields: FieldDef[] = [
  { key: 'nombre', label: 'Nombre del almacén', required: true, span: true },
  { key: 'ubicacion', label: 'Ubicación', span: true },
];
const slug = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function AlmacenesPage() {
  const fb = useFeedback();
  const almacenes = useCollection<Almacen>('almacenes');
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');
  const [edit, setEdit] = useState<Record<string, any> | null>(null);
  const [detalle, setDetalle] = useState<Almacen | null>(null);

  const detalleFilas = useMemo(() => detalle ? productos.map((p) => {
    const stock = stockDe(kardex, p.id, detalle.id);
    return { id: p.id, p, stock, valor: stock * p.costo, minimo: p.stockMin };
  }) : [], [detalle, productos, kardex]);

  const inventarioReporte = (a: Almacen): ReporteData => {
    const filas = productos.map((p) => {
      const stock = stockDe(kardex, p.id, a.id);
      return [p.sku, p.nombre, p.categoria, `${num(stock)} ${p.unidad}`, money(p.costo), money(stock * p.costo), stock <= p.stockMin ? 'Revisar reposición' : 'Normal'] as (string | number)[];
    });
    const unidades = productos.reduce((s, p) => s + stockDe(kardex, p.id, a.id), 0);
    const valor = productos.reduce((s, p) => s + stockDe(kardex, p.id, a.id) * p.costo, 0);
    return {
      titulo: 'INVENTARIO POR ALMACÉN', subtitulo: `${a.nombre} · ${a.ubicacion || 'Ubicación no especificada'} · Corte ${fmtDate(new Date().toISOString())}`,
      columnas: ['SKU', 'Producto', 'Categoría', 'Existencia', 'Costo unit.', 'Valor', 'Estado'], filas,
      resumen: [['Productos en catálogo', String(productos.length)], ['Unidades en almacén', num(unidades)], ['Valor del inventario', money(valor)]],
      derecha: [4, 5], horizontal: true, archivo: `inventario-${slug(a.nombre)}.pdf`,
    };
  };

  const resumen = (a: Almacen) => {
    const porProducto = productos.map((p) => ({ p, stock: stockDe(kardex, p.id, a.id) }));
    return {
      productosConStock: porProducto.filter((x) => x.stock > 0).length,
      unidades: porProducto.reduce((s, x) => s + x.stock, 0),
      valor: porProducto.reduce((s, x) => s + x.stock * x.p.costo, 0),
      criticos: porProducto.filter((x) => x.stock > 0 && x.stock <= x.p.stockMin).length,
    };
  };
  const save = (v: any) => {
    put<Almacen>('almacenes', { ...v, id: v.id || uid() });
    audit('Almacén guardado', 'Inventario', v.nombre);
    fb.ok('Almacén guardado.');
    setEdit(null);
  };
  const del = async (a: Almacen) => {
    if (getAll<Kardex>('kardex').some((k) => k.almacenId === a.id)) return fb.err('No se puede eliminar: el almacén tiene movimientos en el Kardex.');
    if (await fb.confirm({ title: 'Eliminar almacén', message: `«${a.nombre}» se eliminará del sistema en este navegador.`, tone: 'danger', confirmText: 'Eliminar' })) {
      remove('almacenes', a.id); audit('Almacén eliminado', 'Inventario', a.nombre); fb.ok('Almacén eliminado.');
    }
  };

  const allUnits = almacenes.reduce((s, a) => s + resumen(a).unidades, 0);
  const allValue = almacenes.reduce((s, a) => s + resumen(a).valor, 0);
  const totalProducts = almacenes.reduce((s, a) => s + resumen(a).productosConStock, 0);

  return (
    <>
      <PageHeader title="Almacenes" subtitle="Existencias dinámicas por ubicación, valorización y reposición"
        actions={<button className="btn btn-primary" onClick={() => setEdit({ nombre: '', ubicacion: '' })}><Plus size={16} /> Nuevo almacén</button>} />
      <div className="grid g3 stats-row">
        <Stat label="Almacenes activos" value={String(almacenes.length)} note="Ubicaciones registradas" />
        <Stat label="Unidades registradas" value={num(allUnits)} note={`${totalProducts} relaciones producto-almacén con existencias`} accent />
        <Stat label="Valor del inventario" value={money(allValue)} note="Valorizado al costo del catálogo" />
      </div>
      <div className="panel">
        <div className="panel-h panel-h-wrap"><div><h3>Distribución de inventario</h3><p className="panel-subtitle">Las cantidades se calculan en tiempo real desde los movimientos del Kardex.</p></div><Badge tone="navy">Actualización dinámica</Badge></div>
        <Table rows={almacenes} empty={<><b>No hay almacenes</b>Importa el CSV de almacenes desde Configuración.</>}
          columns={[
            { header: 'Almacén', render: (a) => <div className="entity-cell"><div className="entity-avatar"><WarehouseIcon size={17} /></div><div><b>{a.nombre}</b><span><MapPin size={12} style={{ verticalAlign: '-2px' }} /> {a.ubicacion || 'Ubicación no especificada'}</span></div></div> },
            { header: 'Productos con stock', align: 'r', render: (a) => <b>{resumen(a).productosConStock}</b> },
            { header: 'Unidades', align: 'r', render: (a) => <Badge tone={resumen(a).unidades > 0 ? 'ok' : 'warn'}>{num(resumen(a).unidades)}</Badge> },
            { header: 'Valor de existencias', align: 'r', render: (a) => money(resumen(a).valor) },
            { header: 'Acciones', align: 'r', render: (a) => (
              <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                <button className="btn btn-sm" onClick={() => setDetalle(a)}><Eye size={14} /> Inventario</button>
                <button className="icon-btn" aria-label={`Editar ${a.nombre}`} title="Editar" onClick={() => setEdit(a as any)}><Pencil size={16} /></button>
                <button className="icon-btn" aria-label={`Eliminar ${a.nombre}`} title="Eliminar" onClick={() => void del(a)}><Trash2 size={16} /></button>
              </div>) },
          ]} />
      </div>

      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `Inventario · ${detalle.nombre}` : 'Inventario de almacén'} size="xl"
        footer={<button className="btn" onClick={() => setDetalle(null)}>Cerrar</button>}>
        {detalle && <>
          <div className="warehouse-detail-head"><div><h3>{detalle.nombre}</h3><p className="hint">{detalle.ubicacion || 'Ubicación no especificada'} · Existencias calculadas desde el Kardex</p></div><PdfPreviewButton title={`Inventario de ${detalle.nombre}`} filename={inventarioReporte(detalle).archivo} label="Vista previa del inventario" disabled={!productos.length} makePdf={() => reportePDFBlob(inventarioReporte(detalle))} className="btn btn-primary" /></div>
          <div className="grid g3 stats-row">
            <Stat label="Productos con stock" value={String(resumen(detalle).productosConStock)} />
            <Stat label="Unidades" value={num(resumen(detalle).unidades)} accent />
            <Stat label="Valor al costo" value={money(resumen(detalle).valor)} />
          </div>
          <Table rows={detalleFilas} empty={<><b>No hay productos</b>Importa productos con stock inicial desde Configuración o registra una entrada de inventario.</>}
            columns={[
              { header: 'SKU', render: (r) => r.p.sku },
              { header: 'Producto', render: (r) => <b>{r.p.nombre}</b> },
              { header: 'Categoría', render: (r) => r.p.categoria },
              { header: 'Existencia', align: 'r', render: (r) => <Badge tone={r.stock <= 0 ? 'bad' : r.stock <= r.minimo ? 'warn' : 'ok'}>{num(r.stock)} {r.p.unidad}</Badge> },
              { header: 'Costo unitario', align: 'r', render: (r) => money(r.p.costo) },
              { header: 'Valor', align: 'r', render: (r) => money(r.valor) },
              { header: 'Estado', render: (r) => r.stock <= r.minimo ? <Badge tone="warn">Revisar</Badge> : <Badge tone="ok">Normal</Badge> },
            ]} />
          <p className="hint" style={{ marginTop: 12 }}>Se muestran todas las referencias del catálogo, incluidas las que tienen existencia cero, para ayudar con la reposición y auditoría.</p>
        </>}
      </Modal>
      <FormModal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar almacén' : 'Nuevo almacén'} fields={fields} initial={edit ?? {}} onSave={save} />
    </>
  );
}
