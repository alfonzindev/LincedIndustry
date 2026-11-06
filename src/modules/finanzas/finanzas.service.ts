import { audit, getAll, put, uid } from '../../core/store';
import type { Compra, Pago, Venta } from '../../core/types';
import { nowIso, round2 } from '../../core/format';

export const pagadoDe = (docId: string) =>
  round2(getAll<Pago>('pagos').filter((p) => p.documentoId === docId).reduce((s, p) => s + p.monto, 0));

export const saldoVenta = (v: Venta) => (v.estado === 'anulada' ? 0 : round2(v.total - pagadoDe(v.id)));
export const saldoCompra = (c: Compra) => (c.estado === 'anulada' ? 0 : round2(c.total - pagadoDe(c.id)));

export const saldoCliente = (clienteId: string) =>
  round2(getAll<Venta>('ventas').filter((v) => v.clienteId === clienteId).reduce((s, v) => s + saldoVenta(v), 0));

export function registrarPago(tipo: 'cobro' | 'pago', docId: string, documento: string, monto: number, metodo: string, saldo: number) {
  if (!(monto > 0)) throw new Error('El monto debe ser mayor a cero.');
  if (monto > saldo + 0.001) throw new Error('El monto supera el saldo pendiente.');
  put<Pago>('pagos', { id: uid(), fecha: nowIso(), tipo, documentoId: docId, documento, monto: round2(monto), metodo });
  audit(tipo === 'cobro' ? 'Cobro registrado' : 'Pago registrado', 'Finanzas', `${documento}: S/ ${monto.toFixed(2)} (${metodo})`);
}
