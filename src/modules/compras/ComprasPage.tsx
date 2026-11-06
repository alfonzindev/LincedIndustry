import { useState } from 'react';
import { Ban, Plus } from 'lucide-react';
import { Badge, PageHeader, SearchBox, Table, matches } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { useCollection } from '../../core/store';
import type { Compra, Proveedor } from '../../core/types';
import { fmtDate, money } from '../../core/format';
import { NuevaCompraModal } from './NuevaCompraModal';
import { anularCompra } from './compras.service';

export default function ComprasPage() {
  const fb = useFeedback();
  const compras = useCollection<Compra>('compras');
  const proveedores = useCollection<Proveedor>('proveedores');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nombre = (id: string) => proveedores.find((p) => p.id === id)?.razonSocial ?? '—';
  const rows = [...compras].reverse().filter((c) => matches([c.numero, c.documentoRef, nombre(c.proveedorId)], q));

  const anular = async (c: Compra) => {
    const ok = await fb.confirm({
      title: 'Anular compra', tone: 'danger', confirmText: 'Anular compra',
      message: 'Se registrará una salida en el kardex para revertir el ingreso. Solo es posible si el stock aún está disponible.',
      details: [['Compra', c.numero], ['Total', money(c.total)]],
    });
    if (!ok) return;
    try { anularCompra(c.id); fb.ok('Compra anulada. El ingreso fue revertido.'); } catch (e: any) { fb.err(e.message); }
  };

  return (
    <>
      <PageHeader title="Compras" subtitle="Registro de compras y recepción en almacén"
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Nueva compra</button>} />
      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 0 }}><div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por compra, proveedor o documento" /></div></div>
        <Table rows={rows} empty={<><b>Aún no hay compras</b>Registra una compra para ingresar mercadería al kardex.</>}
          columns={[
            { header: 'Compra', render: (c) => <b>{c.numero}</b> },
            { header: 'Fecha', render: (c) => fmtDate(c.fecha) },
            { header: 'Proveedor', render: (c) => nombre(c.proveedorId) },
            { header: 'Factura proveedor', render: (c) => <span className="doc-number" style={{ marginLeft: 0 }}>{c.facturaProveedor || c.documentoRef}</span> },
            { header: 'Pago', render: (c) => <Badge tone={c.formaPago === 'credito' ? 'warn' : 'navy'}>{c.formaPago === 'credito' ? `Crédito ${c.diasCredito} d` : 'Contado'}</Badge> },
            { header: 'Total', align: 'r', render: (c) => money(c.total) },
            { header: 'Estado', render: (c) => <Badge tone={c.estado === 'registrada' ? 'ok' : 'bad'}>{c.estado === 'registrada' ? 'Registrada' : 'Anulada'}</Badge> },
            { header: '', align: 'r', render: (c) => c.estado === 'registrada' ? <button className="btn btn-sm" onClick={() => anular(c)}><Ban size={14} /> Anular</button> : null },
          ]} />
      </div>
      <NuevaCompraModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
