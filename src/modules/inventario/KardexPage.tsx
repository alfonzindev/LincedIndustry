import { useState } from 'react';
import { X } from 'lucide-react';
import { Badge, PageHeader, Table } from '../../core/ui/Kit';
import { Field } from '../../core/ui/Kit';
import { ProductPicker } from '../../core/components/ProductPicker';
import { useCollection } from '../../core/store';
import type { Almacen, Insumo, Kardex, Producto } from '../../core/types';
import { fmtDateTime, inRange, money, num } from '../../core/format';
import { reportePDFBlob } from '../../core/pdf';
import type { ReporteData } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';

export default function KardexPage() {
  const kardex = useCollection<Kardex>('kardex');
  const productos = useCollection<Producto>('productos');
  const insumos = useCollection<Insumo>('insumos');
  const almacenes = useCollection<Almacen>('almacenes');
  const [prodId, setProdId] = useState('');
  const [almId, setAlmId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pick, setPick] = useState(false);
  const prod = productos.find((p) => p.id === prodId) || insumos.find((i) => i.id === prodId);
  const nombreProd = (id: string) => productos.find((p) => p.id === id) || insumos.find((i) => i.id === id);
  const nombreAlm = (id: string) => almacenes.find((a) => a.id === id)?.nombre ?? '—';
  const rows = [...kardex].filter((k) => (!prodId || k.productoId === prodId) && (!almId || k.almacenId === almId) && inRange(k.fecha, from, to)).reverse();

  const reporteKardex: ReporteData = {
    titulo: 'Kardex valorizado', subtitulo: prod ? `${prod.sku} · ${prod.nombre}` : 'Todos los productos', horizontal: true, archivo: 'kardex.pdf',
    columnas: ['Fecha', 'Producto', 'Almacén', 'Movimiento', 'Documento', 'Entrada', 'Salida', 'Saldo', 'Costo unit.', 'Valor'],
    derecha: [5, 6, 7, 8, 9],
    filas: rows.map((k) => [fmtDateTime(k.fecha), nombreProd(k.productoId)?.nombre ?? '', nombreAlm(k.almacenId), k.motivo, k.documento,
      k.tipo === 'entrada' ? num(k.cantidad) : '', k.tipo === 'salida' ? num(k.cantidad) : '', num(k.saldo), money(k.costo), money(k.cantidad * k.costo)]),
    resumen: [['Movimientos', String(rows.length)], ['Entradas', num(rows.filter((k) => k.tipo === 'entrada').reduce((s, k) => s + k.cantidad, 0))], ['Salidas', num(rows.filter((k) => k.tipo === 'salida').reduce((s, k) => s + k.cantidad, 0))]],
  };

  return (
    <>
      <PageHeader title="Kardex" subtitle="Historial de entradas y salidas con saldo por almacén"
        actions={<PdfPreviewButton title="Kardex valorizado" filename="kardex.pdf" label="Vista previa PDF" disabled={rows.length === 0} makePdf={() => reportePDFBlob(reporteKardex)} />} />
      <div className="panel">
        <div className="panel-b">
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            <Field label="Producto">
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn" style={{ flex: 1, justifyContent: 'flex-start', overflow: 'hidden' }} onClick={() => setPick(true)}>{prod ? prod.nombre : 'Todos los productos'}</button>
                {prod && <button className="icon-btn" aria-label="Quitar filtro" onClick={() => setProdId('')}><X size={16} /></button>}
              </div>
            </Field>
            <Field label="Almacén">
              <select className="select" value={almId} onChange={(e) => setAlmId(e.target.value)}><option value="">Todos</option>{almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>
            </Field>
            <Field label="Desde"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="Hasta"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          </div>
        </div>
        <Table rows={rows} empty={<><b>Sin movimientos</b>Las ventas, compras y ajustes aparecen aquí automáticamente.</>}
          columns={[
            { header: 'Fecha', render: (k) => fmtDateTime(k.fecha) },
            { header: 'Producto', render: (k) => nombreProd(k.productoId)?.nombre ?? '—' },
            { header: 'Almacén', render: (k) => nombreAlm(k.almacenId) },
            { header: 'Movimiento', render: (k) => <><Badge tone={k.tipo === 'entrada' ? 'ok' : 'warn'}>{k.tipo === 'entrada' ? 'Entrada' : 'Salida'}</Badge> <span className="hint">{k.motivo}</span></> },
            { header: 'Documento', render: (k) => k.documento },
            { header: 'Cantidad', align: 'r', render: (k) => (k.tipo === 'entrada' ? '+' : '−') + num(k.cantidad) },
            { header: 'Saldo', align: 'r', render: (k) => <b>{num(k.saldo)}</b> },
            { header: 'Costo unit.', align: 'r', render: (k) => money(k.costo) },
          ]} />
      </div>
      <ProductPicker open={pick} onClose={() => setPick(false)} modo="inventario" onPick={(p) => { setProdId(p.id); setPick(false); }} />
    </>
  );
}
