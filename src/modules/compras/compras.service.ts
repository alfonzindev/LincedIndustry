import { audit, getAll, getConfig, put, remove, uid } from '../../core/store';
import type { Compra, FormaPago, Insumo, InsumoProveedor, Kardex, Linea, Pago, Proveedor } from '../../core/types';
import { nowIso, pad, round2 } from '../../core/format';
import { mover, stockDe } from '../inventario/inventario.service';

export interface NuevaCompra {
  proveedorId: string;
  almacenId: string;
  items: Linea[];
  formaPago: FormaPago;
  diasCredito: number;
  documentoRef: string;
}

export function esConceptoServicio(categoria?: string, unidad?: string, nombre?: string): boolean {
  const txt = `${categoria ?? ''} ${unidad ?? ''} ${nombre ?? ''}`.toLowerCase();
  return (
    txt.includes('servicio') ||
    txt.includes('transporte') ||
    txt.includes('mantenimiento') ||
    txt.includes('flete') ||
    txt.includes('mano de obra') ||
    txt.includes('srv') ||
    unidad?.toUpperCase() === 'GLB' ||
    unidad?.toUpperCase() === 'SRV'
  );
}

export function calcularTotales(items: Linea[]) {
  const subtotal = round2(items.reduce((s, l) => s + l.cantidad * l.precio, 0));
  const igv = round2(subtotal * (getConfig().igv / 100));
  return { subtotal, igv, total: round2(subtotal + igv) };
}

export function registrarCompra(d: NuevaCompra): Compra {
  const proveedor = getAll<Proveedor>('proveedores').find((p) => p.id === d.proveedorId);
  if (!proveedor) throw new Error('Selecciona un proveedor válido.');
  if (!d.almacenId) throw new Error('Selecciona un almacén de destino.');
  if (d.items.length === 0) throw new Error('Agrega al menos un insumo o material a la compra.');

  const docRef = d.documentoRef.trim();
  if (!docRef) throw new Error('Ingresa el número de factura o documento del proveedor.');
  if (d.items.some((l) => !(l.cantidad > 0) || !(l.precio >= 0))) {
    throw new Error('Revisa que todas las cantidades sean mayores a cero y los costos no negativos.');
  }

  // Validar factura duplicada para el mismo proveedor
  const compras = getAll<Compra>('compras');
  const facturaDuplicada = compras.some(
    (c) =>
      c.estado !== 'anulada' &&
      c.proveedorId === d.proveedorId &&
      c.documentoRef.trim().toLowerCase() === docRef.toLowerCase()
  );
  if (facturaDuplicada) {
    throw new Error(
      `Ya existe una compra activa registrada con el comprobante "${docRef}" para ${proveedor.razonSocial}.`
    );
  }

  const t = calcularTotales(d.items);
  const compra = put<Compra>('compras', {
    id: uid(),
    numero: 'C-' + pad(compras.length + 1, 6),
    fecha: nowIso(),
    proveedorId: d.proveedorId,
    almacenId: d.almacenId,
    items: d.items,
    ...t,
    formaPago: d.formaPago,
    diasCredito: d.formaPago === 'credito' ? d.diasCredito : 0,
    documentoRef: docRef,
    facturaProveedor: docRef,
    estado: 'registrada',
  });

  const insumos = getAll<Insumo>('insumos');
  const relaciones = getAll<InsumoProveedor>('insumo_proveedores');

  d.items.forEach((l) => {
    const itemId = l.insumoId || l.productoId;
    const ins = insumos.find((x) => x.id === itemId);
    const esServ = ins?.esServicio || esConceptoServicio(ins?.categoria, ins?.unidad, ins?.nombre);

    // Solo los insumos físicos incrementan existencias y registran entrada en kardex
    if (!esServ) {
      mover({
        productoId: itemId,
        almacenId: d.almacenId,
        tipo: 'entrada',
        motivo: 'Compra',
        documento: docRef,
        cantidad: l.cantidad,
        costo: l.precio,
      });
    }

    // Actualizar o crear la relación comercial Insumo-Proveedor con el costo unitario de esta compra
    const relExistente = relaciones.find(
      (r) => r.insumoId === itemId && r.proveedorId === d.proveedorId
    );
    if (relExistente) {
      put<InsumoProveedor>('insumo_proveedores', { ...relExistente, costoUnitario: l.precio });
    } else if (ins) {
      put<InsumoProveedor>('insumo_proveedores', {
        id: uid(),
        insumoId: itemId,
        proveedorId: d.proveedorId,
        costoUnitario: l.precio,
      });
    }
  });

  if (d.formaPago === 'contado') {
    put<Pago>('pagos', {
      id: uid(),
      fecha: nowIso(),
      tipo: 'pago',
      documentoId: compra.id,
      documento: compra.numero,
      monto: t.total,
      metodo: 'Transferencia',
    });
  }

  audit('Compra registrada', 'Compras', `${compra.numero} · Factura ${docRef} · S/ ${t.total.toFixed(2)}`);
  return compra;
}

export function anularCompra(id: string) {
  const c = getAll<Compra>('compras').find((x) => x.id === id);
  if (!c || c.estado === 'anulada') throw new Error('La compra no existe o ya está anulada.');
  const kx = getAll<Kardex>('kardex');
  const insumos = getAll<Insumo>('insumos');

  // Validar stock disponible para revertir solo en insumos físicos
  for (const l of c.items) {
    const itemId = l.insumoId || l.productoId;
    const ins = insumos.find((x) => x.id === itemId);
    const esServ = ins?.esServicio || esConceptoServicio(ins?.categoria, ins?.unidad, ins?.nombre);
    if (!esServ) {
      const stock = stockDe(kx, itemId, c.almacenId);
      if (stock < l.cantidad) {
        throw new Error(
          `No se puede anular: el stock actual de ${ins?.nombre ?? 'insumo'} en el almacén (${stock}) es menor a la cantidad a revertir (${l.cantidad}).`
        );
      }
    }
  }

  // Revertir salidas en Kardex
  c.items.forEach((l) => {
    const itemId = l.insumoId || l.productoId;
    const ins = insumos.find((x) => x.id === itemId);
    const esServ = ins?.esServicio || esConceptoServicio(ins?.categoria, ins?.unidad, ins?.nombre);
    if (!esServ) {
      mover({
        productoId: itemId,
        almacenId: c.almacenId,
        tipo: 'salida',
        motivo: 'Anulación de compra',
        documento: c.documentoRef,
        cantidad: l.cantidad,
        costo: l.precio,
      });
    }
  });

  // Eliminar pagos asociados a la compra
  getAll<Pago>('pagos').filter((p) => p.documentoId === c.id).forEach((p) => remove('pagos', p.id));
  put('compras', { ...c, estado: 'anulada' });
  audit('Compra anulada', 'Compras', `${c.numero} · stock de insumos revertido`);
}
