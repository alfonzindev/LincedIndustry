import { audit, getAll, getConfig, put, remove, uid } from '../../core/store';
import type { Cliente, Comprobante, Cotizacion, FormaPago, Kardex, Linea, Pago, Producto, Venta } from '../../core/types';
import { nowIso, pad, round2 } from '../../core/format';
import { mover, stockDe } from '../inventario/inventario.service';
import { saldoCliente } from '../finanzas/finanzas.service';
import { actualizarEstadoEnvio, buscarEnvioPorOperacion, crearEnvioDesdeVenta } from '../logistica/envios.service';

export interface NuevaVenta {
  clienteId: string;
  almacenId: string;
  items: Linea[];
  formaPago: FormaPago;
  diasCredito: number;
  tipoComprobante: 'boleta' | 'factura';
  requiereEnvio?: boolean;
  direccionEnvio?: string;
  notasEnvio?: string;
  costoEnvio?: number;
  cotizacionId?: string;
  observaciones?: string;
  usuarioActual?: { uid: string; nombre?: string; email?: string };
}

export function calcularTotales(items: Linea[], costoEnvio: number = 0) {
  const igvPct = getConfig().igv / 100;
  const envioLimpio = Math.max(0, Number(costoEnvio) || 0);
  const subtotal = round2(items.reduce((s, l) => s + l.cantidad * l.precio, 0));
  const igv = round2(subtotal * igvPct);
  const total = round2(subtotal + igv + envioLimpio);
  return { subtotal, igv, costoEnvio: envioLimpio, total };
}

export function validarVenta(d: NuevaVenta) {
  const cliente = getAll<Cliente>('clientes').find((c) => c.id === d.clienteId);
  if (!cliente) throw new Error('Selecciona un cliente.');
  if (!d.almacenId) throw new Error('Selecciona un almacén.');
  if (d.items.length === 0) throw new Error('Agrega al menos un producto.');
  if (d.tipoComprobante === 'factura' && cliente.tipoDoc !== 'RUC') throw new Error('La factura requiere un cliente con RUC. Usa boleta o elige otro cliente.');
  const kx = getAll<Kardex>('kardex');
  const prods = getAll<Producto>('productos');
  for (const l of d.items) {
    const p = prods.find((x) => x.id === l.productoId);
    if (!p) throw new Error('Producto no encontrado.');
    if (!(l.cantidad > 0)) throw new Error(`Cantidad inválida para ${p.nombre}.`);
    if (stockDe(kx, p.id, d.almacenId) < l.cantidad) throw new Error(`Stock insuficiente de ${p.nombre}.`);
  }
  const t = calcularTotales(d.items, d.costoEnvio);
  if (d.formaPago === 'credito' && cliente.limiteCredito > 0 && saldoCliente(cliente.id) + t.total > cliente.limiteCredito)
    throw new Error('La venta supera el límite de crédito del cliente.');
}

export function emitirVenta(d: NuevaVenta): Venta {
  validarVenta(d);
  const ventas = getAll<Venta>('ventas');
  const comps = getAll<Comprobante>('comprobantes');
  const serie = d.tipoComprobante === 'factura' ? 'F001' : 'B001';
  const correl = comps.filter((c) => c.serie === serie).length + 1;
  const compNum = `${serie}-${pad(correl, 8)}`;
  const t = calcularTotales(d.items, d.costoEnvio);
  const ventaId = uid();
  const comp = put<Comprobante>('comprobantes', { id: uid(), tipo: d.tipoComprobante, serie, numero: compNum, ventaId, fecha: nowIso(), estado: 'emitido' });
  const venta = put<Venta>('ventas', {
    id: ventaId, numero: 'V-' + pad(ventas.length + 1, 6), fecha: nowIso(), clienteId: d.clienteId, almacenId: d.almacenId,
    items: d.items, subtotal: t.subtotal, igv: t.igv, costoEnvio: t.costoEnvio, total: t.total,
    formaPago: d.formaPago, diasCredito: d.formaPago === 'credito' ? d.diasCredito : 0,
    tipoComprobante: d.tipoComprobante, comprobanteId: comp.id, estado: 'emitida',
    cotizacionId: d.cotizacionId,
    observaciones: d.observaciones,
  });
  const prods = getAll<Producto>('productos');
  d.items.forEach((l) => {
    const p = prods.find((x) => x.id === l.productoId)!;
    mover({ productoId: l.productoId, almacenId: d.almacenId, tipo: 'salida', motivo: 'Venta', documento: compNum, cantidad: l.cantidad, costo: p.costo });
  });
  if (d.formaPago === 'contado')
    put<Pago>('pagos', { id: uid(), fecha: nowIso(), tipo: 'cobro', documentoId: venta.id, documento: compNum, monto: t.total, metodo: 'Efectivo' });
  audit('Venta emitida', 'Ventas', `${venta.numero} · ${compNum} · S/ ${t.total.toFixed(2)}`);

  // Si proviene de una cotización, marcarla como convertida
  if (d.cotizacionId) {
    const cots = getAll<Cotizacion>('cotizaciones');
    const cot = cots.find((c) => c.id === d.cotizacionId);
    if (cot) {
      put<Cotizacion>('cotizaciones', {
        ...cot,
        estado: 'convertida',
        ventaId: venta.id,
        ventaNumero: venta.numero,
        fechaConversion: nowIso(),
      });
      audit('Cotización convertida', 'Cotizaciones', `${cot.numero} convertida a venta ${venta.numero}`);
    }
  }

  // Integración logística FASE 4: Generar solicitud de despacho si se solicita o el cliente tiene dirección
  if (d.requiereEnvio) {
    try {
      crearEnvioDesdeVenta(venta, d.usuarioActual, {
        direccionPersonalizada: d.direccionEnvio,
        notas: d.notasEnvio,
      }).catch((err) => {
        console.warn('[ventas.service] Sincronización logística asíncrona pendiente:', err?.message);
      });
    } catch (err: any) {
      console.warn('[ventas.service] Error al inicializar solicitud logística para la venta:', err?.message);
    }
  }

  return venta;
}

export function anularVenta(id: string, usuarioActual?: { uid: string; nombre?: string; email?: string }) {
  const v = getAll<Venta>('ventas').find((x) => x.id === id);
  if (!v || v.estado === 'anulada') throw new Error('La venta ya está anulada.');
  const comp = getAll<Comprobante>('comprobantes').find((c) => c.id === v.comprobanteId);
  v.items.forEach((l) => {
    const p = getAll<Producto>('productos').find((x) => x.id === l.productoId);
    mover({ productoId: l.productoId, almacenId: v.almacenId, tipo: 'entrada', motivo: 'Anulación de venta', documento: comp?.numero ?? v.numero, cantidad: l.cantidad, costo: p?.costo ?? 0 });
  });
  getAll<Pago>('pagos').filter((p) => p.documentoId === v.id).forEach((p) => remove('pagos', p.id));
  if (comp) put('comprobantes', { ...comp, estado: 'anulado' });
  put('ventas', { ...v, estado: 'anulada' });
  audit('Venta anulada', 'Ventas', `${v.numero} · stock revertido en kardex`);

  // Si existe un envío asociado que no ha sido entregado, cancelarlo en logística
  const envio = buscarEnvioPorOperacion('venta', v.id);
  if (envio && envio.estado !== 'entregado' && envio.estado !== 'cancelado') {
    actualizarEstadoEnvio(
      envio.id,
      'cancelado',
      usuarioActual || { uid: 'sistema', nombre: 'Operaciones ERP' },
      { notas: `Envío cancelado automáticamente por anulación de la Venta ${v.numero}.` }
    ).catch((err) => {
      console.warn('[ventas.service] Error al cancelar envío de venta anulada:', err?.message);
    });
  }
}

/**
 * Actualiza el estado logístico de entrega de una venta real.
 * Idempotente: No modifica inventario, no genera movimientos contables ni altera comprobantes.
 */
export function actualizarEstadoEntregaVenta(
  ventaId: string,
  estadoEntrega: 'pendiente' | 'en_ruta' | 'entregada',
  fechaEntrega?: string,
  envioId?: string
): Venta | null {
  const ventas = getAll<Venta>('ventas');
  const v = ventas.find((x) => x.id === ventaId || x.numero === ventaId);
  if (!v) return null;
  const actualizada: Venta = {
    ...v,
    estadoEntrega,
    fechaEntrega: fechaEntrega || v.fechaEntrega || (estadoEntrega === 'entregada' ? nowIso() : undefined),
    envioId: envioId || v.envioId,
  };
  put<Venta>('ventas', actualizada);
  audit('Estado de entrega de venta', 'Ventas', `${v.numero} pasó a ${estadoEntrega}`);
  return actualizada;
}

