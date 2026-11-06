import { getAll } from '../../core/store';
import type { Almacen, Cliente, Compra, Kardex, Producto, Proveedor, Venta } from '../../core/types';
import { fmtDate, inRange, money, num } from '../../core/format';
import type { ReporteData } from '../../core/pdf';
import { saldoCompra, saldoVenta } from '../finanzas/finanzas.service';
import { stockDe } from '../inventario/inventario.service';

export interface ReporteDef { id: string; titulo: string; descripcion: string; usaFechas: boolean; build: (from: string, to: string) => ReporteData }

const rango = (f: string, t: string) => (f || t ? `Periodo: ${f ? fmtDate(f) : 'inicio'} al ${t ? fmtDate(t) : 'hoy'}` : 'Todos los periodos');

export const REPORTES: ReporteDef[] = [
  { id: 'ventas', titulo: 'Ventas por periodo', descripcion: 'Detalle de ventas emitidas con IGV y condición de pago.', usaFechas: true,
    build: (f, t) => {
      const cli = getAll<Cliente>('clientes');
      const v = getAll<Venta>('ventas').filter((x) => x.estado === 'emitida' && inRange(x.fecha, f, t));
      return { titulo: 'Reporte de ventas', subtitulo: rango(f, t), archivo: 'reporte-ventas.pdf', horizontal: true,
        columnas: ['Venta', 'Fecha', 'Cliente', 'Pago', 'Subtotal', 'IGV', 'Total'], derecha: [4, 5, 6],
        filas: v.map((x) => [x.numero, fmtDate(x.fecha), cli.find((c) => c.id === x.clienteId)?.nombre ?? '', x.formaPago === 'credito' ? `Crédito ${x.diasCredito} d` : 'Contado', money(x.subtotal), money(x.igv), money(x.total)]),
        resumen: [['Ventas', String(v.length)], ['Subtotal', money(v.reduce((s, x) => s + x.subtotal, 0))], ['IGV', money(v.reduce((s, x) => s + x.igv, 0))], ['Total', money(v.reduce((s, x) => s + x.total, 0))]] };
    } },
  { id: 'compras', titulo: 'Compras por periodo', descripcion: 'Detalle de compras registradas por proveedor.', usaFechas: true,
    build: (f, t) => {
      const pr = getAll<Proveedor>('proveedores');
      const c = getAll<Compra>('compras').filter((x) => x.estado === 'registrada' && inRange(x.fecha, f, t));
      return { titulo: 'Reporte de compras', subtitulo: rango(f, t), archivo: 'reporte-compras.pdf', horizontal: true,
        columnas: ['Compra', 'Fecha', 'Proveedor', 'Documento', 'Subtotal', 'IGV', 'Total'], derecha: [4, 5, 6],
        filas: c.map((x) => [x.numero, fmtDate(x.fecha), pr.find((p) => p.id === x.proveedorId)?.razonSocial ?? '', x.documentoRef, money(x.subtotal), money(x.igv), money(x.total)]),
        resumen: [['Compras', String(c.length)], ['Subtotal', money(c.reduce((s, x) => s + x.subtotal, 0))], ['Total', money(c.reduce((s, x) => s + x.total, 0))]] };
    } },
  { id: 'inventario', titulo: 'Inventario valorizado', descripcion: 'Stock por producto y almacén valorizado al último costo.', usaFechas: false,
    build: () => {
      const kx = getAll<Kardex>('kardex'); const al = getAll<Almacen>('almacenes');
      const filas: (string | number)[][] = []; let valor = 0; let unidades = 0;
      getAll<Producto>('productos').forEach((p) => al.forEach((a) => {
        const s = stockDe(kx, p.id, a.id); if (s === 0) return;
        valor += s * p.costo; unidades += s;
        filas.push([p.sku, p.nombre, a.nombre, num(s), money(p.costo), money(s * p.costo), s <= p.stockMin ? 'Reponer' : 'Normal']);
      }));
      return { titulo: 'Inventario valorizado', subtitulo: `Al ${fmtDate(new Date().toISOString())}`, archivo: 'inventario-valorizado.pdf', horizontal: true,
        columnas: ['SKU', 'Producto', 'Almacén', 'Stock', 'Costo', 'Valor', 'Estado'], derecha: [3, 4, 5], filas,
        resumen: [['Unidades', num(unidades)], ['Valor total', money(valor)], ['Registros', String(filas.length)]] };
    } },
  { id: 'stock-critico', titulo: 'Stock crítico', descripcion: 'Productos en o por debajo del stock mínimo.', usaFechas: false,
    build: () => {
      const kx = getAll<Kardex>('kardex');
      const crit = getAll<Producto>('productos').map((p) => ({ p, s: stockDe(kx, p.id) })).filter((x) => x.s <= x.p.stockMin);
      return { titulo: 'Productos con stock crítico', subtitulo: `Al ${fmtDate(new Date().toISOString())}`, archivo: 'stock-critico.pdf',
        columnas: ['SKU', 'Producto', 'Stock', 'Mínimo', 'Faltante'], derecha: [2, 3, 4],
        filas: crit.map(({ p, s }) => [p.sku, p.nombre, num(s), num(p.stockMin), num(Math.max(0, p.stockMin - s))]), resumen: [['Productos críticos', String(crit.length)]] };
    } },
  { id: 'cxc', titulo: 'Cuentas por cobrar', descripcion: 'Saldos pendientes de clientes.', usaFechas: false,
    build: () => {
      const cli = getAll<Cliente>('clientes');
      const v = getAll<Venta>('ventas').filter((x) => saldoVenta(x) > 0);
      return { titulo: 'Cuentas por cobrar', subtitulo: `Al ${fmtDate(new Date().toISOString())}`, archivo: 'cuentas-por-cobrar.pdf',
        columnas: ['Venta', 'Cliente', 'Emisión', 'Total', 'Saldo'], derecha: [3, 4],
        filas: v.map((x) => [x.numero, cli.find((c) => c.id === x.clienteId)?.nombre ?? '', fmtDate(x.fecha), money(x.total), money(saldoVenta(x))]),
        resumen: [['Documentos', String(v.length)], ['Saldo total', money(v.reduce((s, x) => s + saldoVenta(x), 0))]] };
    } },
  { id: 'cxp', titulo: 'Cuentas por pagar', descripcion: 'Saldos pendientes con proveedores.', usaFechas: false,
    build: () => {
      const pr = getAll<Proveedor>('proveedores');
      const c = getAll<Compra>('compras').filter((x) => saldoCompra(x) > 0);
      return { titulo: 'Cuentas por pagar', subtitulo: `Al ${fmtDate(new Date().toISOString())}`, archivo: 'cuentas-por-pagar.pdf',
        columnas: ['Compra', 'Proveedor', 'Emisión', 'Total', 'Saldo'], derecha: [3, 4],
        filas: c.map((x) => [x.numero, pr.find((p) => p.id === x.proveedorId)?.razonSocial ?? '', fmtDate(x.fecha), money(x.total), money(saldoCompra(x))]),
        resumen: [['Documentos', String(c.length)], ['Saldo total', money(c.reduce((s, x) => s + saldoCompra(x), 0))]] };
    } },
];
