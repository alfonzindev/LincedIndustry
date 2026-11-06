import { useState } from 'react';
import { HandCoins } from 'lucide-react';
import { Badge, Field, PageHeader, Stat, Table } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { useCollection } from '../../core/store';
import type { Cliente, Compra, Pago, Proveedor, Venta } from '../../core/types';
import { fmtDate, money } from '../../core/format';
import { pagadoDe, registrarPago, saldoCompra, saldoVenta } from './finanzas.service';

interface Fila { id: string; numero: string; fecha: string; tercero: string; total: number; pagado: number; saldo: number; vence: string; vencido: boolean }

export default function CuentasPage({ tipo }: { tipo: 'cobrar' | 'pagar' }) {
  const fb = useFeedback();
  const ventas = useCollection<Venta>('ventas');
  const compras = useCollection<Compra>('compras');
  const clientes = useCollection<Cliente>('clientes');
  const proveedores = useCollection<Proveedor>('proveedores');
  useCollection<Pago>('pagos');
  const [sel, setSel] = useState<Fila | null>(null);
  const [monto, setMonto] = useState(0);
  const [metodo, setMetodo] = useState('Transferencia');

  const mk = (id: string, numero: string, fecha: string, tercero: string, total: number, saldo: number, dias: number): Fila => {
    const v = new Date(fecha); v.setDate(v.getDate() + dias);
    return { id, numero, fecha, tercero, total, pagado: pagadoDe(id), saldo, vence: v.toISOString(), vencido: saldo > 0 && v.getTime() < Date.now() };
  };
  const filas: Fila[] = (tipo === 'cobrar'
    ? ventas.filter((v) => v.estado === 'emitida').map((v) => mk(v.id, v.numero, v.fecha, clientes.find((c) => c.id === v.clienteId)?.nombre ?? '—', v.total, saldoVenta(v), v.diasCredito))
    : compras.filter((c) => c.estado === 'registrada').map((c) => mk(c.id, c.numero, c.fecha, proveedores.find((p) => p.id === c.proveedorId)?.razonSocial ?? '—', c.total, saldoCompra(c), c.diasCredito))
  ).filter((f) => f.saldo > 0).reverse();
  const total = filas.reduce((s, f) => s + f.saldo, 0);
  const vencido = filas.filter((f) => f.vencido).reduce((s, f) => s + f.saldo, 0);

  const abrir = (f: Fila) => { setSel(f); setMonto(f.saldo); };
  const confirmar = async () => {
    if (!sel) return;
    if (!(monto > 0) || monto > sel.saldo + 0.001) return fb.err('Ingresa un monto válido, no mayor al saldo.');
    const ok = await fb.confirm({ title: tipo === 'cobrar' ? 'Confirmar cobro' : 'Confirmar pago', message: 'Se registrará el movimiento en caja y se actualizará el saldo del documento.',
      details: [['Documento', sel.numero], ['Monto', money(monto)], ['Saldo restante', money(sel.saldo - monto)]] });
    if (!ok) return;
    try { registrarPago(tipo === 'cobrar' ? 'cobro' : 'pago', sel.id, sel.numero, monto, metodo, sel.saldo); fb.ok('Movimiento registrado.'); setSel(null); } catch (e: any) { fb.err(e.message); }
  };

  return (
    <>
      <PageHeader title={tipo === 'cobrar' ? 'Cuentas por cobrar' : 'Cuentas por pagar'} subtitle={tipo === 'cobrar' ? 'Ventas a crédito con saldo pendiente' : 'Compras a crédito con saldo pendiente'} />
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat label="Saldo pendiente" value={money(total)} accent />
        <Stat label="Documentos abiertos" value={String(filas.length)} />
        <Stat label="Saldo vencido" value={money(vencido)} />
      </div>
      <div className="panel">
        <Table rows={filas} empty={<><b>Sin saldos pendientes</b>Los documentos a crédito aparecerán aquí.</>}
          columns={[
            { header: 'Documento', render: (f) => <b>{f.numero}</b> },
            { header: tipo === 'cobrar' ? 'Cliente' : 'Proveedor', render: (f) => f.tercero },
            { header: 'Emisión', render: (f) => fmtDate(f.fecha) },
            { header: 'Vence', render: (f) => <>{fmtDate(f.vence)} {f.vencido && <Badge tone="bad">Vencido</Badge>}</> },
            { header: 'Total', align: 'r', render: (f) => money(f.total) },
            { header: 'Pagado', align: 'r', render: (f) => money(f.pagado) },
            { header: 'Saldo', align: 'r', render: (f) => <b>{money(f.saldo)}</b> },
            { header: '', align: 'r', render: (f) => <button className="btn btn-primary btn-sm" onClick={() => abrir(f)}><HandCoins size={14} /> {tipo === 'cobrar' ? 'Cobrar' : 'Pagar'}</button> },
          ]} />
      </div>
      <Modal open={!!sel} onClose={() => setSel(null)} title={`${tipo === 'cobrar' ? 'Registrar cobro' : 'Registrar pago'} · ${sel?.numero ?? ''}`} size="sm"
        footer={<><button className="btn" onClick={() => setSel(null)}>Cancelar</button><button className="btn btn-primary" onClick={confirmar}>Continuar</button></>}>
        <div className="form-grid">
          <Field label="Monto (S/)" span><input className="input" type="number" min={0} step="0.01" value={monto} onChange={(e) => setMonto(Number(e.target.value))} /></Field>
          <Field label="Medio" span><select className="select" value={metodo} onChange={(e) => setMetodo(e.target.value)}>{['Transferencia', 'Efectivo', 'Yape / Plin', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        </div>
        <p className="hint">Saldo del documento: {money(sel?.saldo ?? 0)}</p>
      </Modal>
    </>
  );
}
