import { Badge, PageHeader, Stat, Table } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Pago } from '../../core/types';
import { fmtDateTime, money } from '../../core/format';

export default function CajaPage() {
  const pagos = useCollection<Pago>('pagos');
  const ing = pagos.filter((p) => p.tipo === 'cobro').reduce((s, p) => s + p.monto, 0);
  const egr = pagos.filter((p) => p.tipo === 'pago').reduce((s, p) => s + p.monto, 0);
  return (
    <>
      <PageHeader title="Movimientos de caja" subtitle="Cobros de ventas y pagos de compras" />
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat label="Ingresos" value={money(ing)} /><Stat label="Egresos" value={money(egr)} /><Stat label="Saldo de caja" value={money(ing - egr)} accent />
      </div>
      <div className="panel"><Table rows={[...pagos].reverse()} empty={<><b>Sin movimientos</b>Aparecen al cobrar ventas o pagar compras.</>}
        columns={[
          { header: 'Fecha', render: (p) => fmtDateTime(p.fecha) },
          { header: 'Tipo', render: (p) => <Badge tone={p.tipo === 'cobro' ? 'ok' : 'warn'}>{p.tipo === 'cobro' ? 'Ingreso' : 'Egreso'}</Badge> },
          { header: 'Documento', render: (p) => p.documento }, { header: 'Medio', render: (p) => p.metodo },
          { header: 'Monto', align: 'r', render: (p) => <b>{p.tipo === 'cobro' ? '+' : '−'} {money(p.monto)}</b> },
        ]} /></div>
    </>
  );
}
