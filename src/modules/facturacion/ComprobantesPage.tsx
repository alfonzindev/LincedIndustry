import { useState } from 'react';
import { Badge, PageHeader, SearchBox, Table, matches } from '../../core/ui/Kit';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';
import { useCollection } from '../../core/store';
import type { Cliente, Comprobante, Producto, Venta } from '../../core/types';
import { fmtDate, money } from '../../core/format';
import { comprobantePDFBlob } from '../../core/pdf';

export default function ComprobantesPage() {
  const comps = useCollection<Comprobante>('comprobantes');
  const ventas = useCollection<Venta>('ventas');
  const clientes = useCollection<Cliente>('clientes');
  const productos = useCollection<Producto>('productos');
  const [q, setQ] = useState('');
  const venta = (c: Comprobante) => ventas.find((v) => v.id === c.ventaId);
  const cli = (c: Comprobante) => clientes.find((x) => x.id === venta(c)?.clienteId);
  const rows = [...comps].reverse().filter((c) => matches([c.numero, cli(c)?.nombre], q));
  return (
    <>
      <PageHeader title="Comprobantes" subtitle="Boletas y facturas emitidas desde Ventas (series B001 y F001)" />
      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 0 }}><div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por número o cliente" /></div></div>
        <Table rows={rows} empty={<><b>No hay comprobantes</b>Se generan automáticamente al emitir una venta.</>}
          columns={[
            { header: 'Número', render: (c) => <b>{c.numero}</b> },
            { header: 'Tipo', render: (c) => (c.tipo === 'factura' ? 'Factura' : 'Boleta') },
            { header: 'Fecha', render: (c) => fmtDate(c.fecha) },
            { header: 'Cliente', render: (c) => cli(c)?.nombre ?? '—' },
            { header: 'Total', align: 'r', render: (c) => money(venta(c)?.total ?? 0) },
            { header: 'Estado', render: (c) => <Badge tone={c.estado === 'emitido' ? 'ok' : 'bad'}>{c.estado === 'emitido' ? 'Emitido' : 'Anulado'}</Badge> },
            { header: '', align: 'r', render: (c) => { const v = venta(c); return v ? <PdfPreviewButton title={`Comprobante ${c.numero}`} filename={`${c.numero}.pdf`} label="Ver PDF" makePdf={() => comprobantePDFBlob(c, v, cli(c), productos)} /> : null; } },
          ]} />
      </div>
    </>
  );
}
