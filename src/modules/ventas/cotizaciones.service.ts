import { audit, getAll, put, uid } from '../../core/store';
import type { Cliente, Cotizacion, Linea, Producto } from '../../core/types';
import { nowIso, pad } from '../../core/format';
import { calcularTotales } from './ventas.service';

export interface NuevaCotizacion {
  clienteId: string;
  items: Linea[];
  costoEnvio?: number;
  observaciones?: string;
  usuarioActual?: { uid: string; nombre?: string; email?: string };
}

export function validarCotizacion(d: NuevaCotizacion) {
  const cliente = getAll<Cliente>('clientes').find((c) => c.id === d.clienteId);
  if (!cliente) throw new Error('Selecciona un cliente para la cotización.');
  if (!d.items || d.items.length === 0) throw new Error('Agrega al menos un producto a la cotización.');

  const prods = getAll<Producto>('productos');
  for (const l of d.items) {
    const p = prods.find((x) => x.id === l.productoId);
    if (!p) throw new Error('Producto no encontrado en el catálogo.');
    if (!(l.cantidad > 0)) throw new Error(`Cantidad inválida para ${p.nombre}.`);
    if (l.precio < 0) throw new Error(`El precio para ${p.nombre} no puede ser negativo.`);
  }

  if (d.costoEnvio !== undefined && d.costoEnvio < 0) {
    throw new Error('El costo de envío no puede ser negativo.');
  }
}

export function guardarCotizacion(d: NuevaCotizacion): Cotizacion {
  validarCotizacion(d);
  const cotizaciones = getAll<Cotizacion>('cotizaciones');
  const numero = 'COT-' + pad(cotizaciones.length + 1, 6);
  const t = calcularTotales(d.items, d.costoEnvio || 0);

  const cotizacion: Cotizacion = {
    id: uid(),
    numero,
    fecha: nowIso(),
    clienteId: d.clienteId,
    items: d.items,
    subtotal: t.subtotal,
    igv: t.igv,
    costoEnvio: t.costoEnvio,
    total: t.total,
    observaciones: d.observaciones?.trim() || undefined,
    estado: 'pendiente',
    creadoPor: d.usuarioActual?.nombre || d.usuarioActual?.email || 'Usuario ERP',
  };

  put<Cotizacion>('cotizaciones', cotizacion);
  audit('Cotización registrada', 'Cotizaciones', `${cotizacion.numero} · S/ ${cotizacion.total.toFixed(2)}`);
  return cotizacion;
}

export function anularCotizacion(id: string): Cotizacion {
  const cots = getAll<Cotizacion>('cotizaciones');
  const cot = cots.find((c) => c.id === id);
  if (!cot) throw new Error('Cotización no encontrada.');
  if (cot.estado === 'convertida') {
    throw new Error(`La cotización ${cot.numero} ya fue convertida a la venta ${cot.ventaNumero ?? ''} y no puede anularse.`);
  }
  if (cot.estado === 'anulada') {
    throw new Error('La cotización ya está anulada.');
  }

  const actualizada: Cotizacion = {
    ...cot,
    estado: 'anulada',
  };
  put<Cotizacion>('cotizaciones', actualizada);
  audit('Cotización anulada', 'Cotizaciones', `${cot.numero} anulada`);
  return actualizada;
}

export function obtenerCotizacion(id: string): Cotizacion | undefined {
  return getAll<Cotizacion>('cotizaciones').find((c) => c.id === id || c.numero === id);
}
