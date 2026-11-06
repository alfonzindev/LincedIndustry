import { audit, getAll, put, uid } from '../../core/store';
import type { Insumo, InsumoProveedor, Kardex, Producto } from '../../core/types';
import { nowIso, round2 } from '../../core/format';

export function stockDe(kardex: Kardex[], productoId: string, almacenId?: string) {
  let s = 0;
  for (const k of kardex) {
    if (k.productoId !== productoId) continue;
    if (almacenId && k.almacenId !== almacenId) continue;
    s += k.tipo === 'entrada' ? k.cantidad : -k.cantidad;
  }
  return round2(s);
}

export interface Movimiento {
  productoId: string; almacenId: string; tipo: 'entrada' | 'salida';
  motivo: string; documento: string; cantidad: number; costo: number;
}

/** Registra una linea de kardex y calcula el saldo del almacen. */
export function mover(m: Movimiento) {
  const kx = getAll<Kardex>('kardex');
  const saldo = stockDe(kx, m.productoId, m.almacenId) + (m.tipo === 'entrada' ? m.cantidad : -m.cantidad);
  return put<Kardex>('kardex', { id: uid(), fecha: nowIso(), ...m, saldo: round2(saldo) });
}

import { crearEnvioDesdeTransferencia } from '../logistica/envios.service';

export function transferir(
  productoId: string,
  origen: string,
  destino: string,
  cantidad: number,
  motivo: string,
  opciones?: {
    generarSolicitudLogistica?: boolean;
    usuarioActual?: { uid: string; nombre?: string; email?: string };
  }
): { doc: string } {
  const prod = getAll<Producto>('productos').find((p) => p.id === productoId);
  const ins = !prod ? getAll<Insumo>('insumos').find((i) => i.id === productoId) : null;
  const item = prod || ins;
  if (!item) throw new Error('Producto o material no encontrado.');
  if (!(cantidad > 0)) throw new Error('La cantidad debe ser mayor a cero.');
  if (origen === destino) throw new Error('El almacén de origen y destino deben ser distintos.');
  if (stockDe(getAll<Kardex>('kardex'), productoId, origen) < cantidad) throw new Error(`Stock insuficiente en el almacén de origen para ${item.nombre}.`);
  const costo = prod ? prod.costo : (getAll<InsumoProveedor>('insumo_proveedores').find((r) => r.insumoId === productoId)?.costoUnitario ?? 0);
  const doc = 'TRF-' + Date.now().toString(36).toUpperCase();
  mover({ productoId, almacenId: origen, tipo: 'salida', motivo: 'Transferencia: ' + motivo, documento: doc, cantidad, costo });
  mover({ productoId, almacenId: destino, tipo: 'entrada', motivo: 'Transferencia: ' + motivo, documento: doc, cantidad, costo });
  audit('Transferencia', 'Inventario', `${cantidad} u. de ${item.nombre} (${doc})`);

  // Integración logística FASE 4: Generar solicitud de despacho entre almacenes
  if (opciones?.generarSolicitudLogistica !== false) {
    try {
      crearEnvioDesdeTransferencia(
        {
          docTransferencia: doc,
          productoId,
          origenAlmacenId: origen,
          destinoAlmacenId: destino,
          cantidad,
          motivo,
        },
        opciones?.usuarioActual
      ).catch((err) => {
        console.warn('[inventario.service] Sincronización logística de transferencia pendiente:', err?.message);
      });
    } catch (err: any) {
      console.warn('[inventario.service] Error al inicializar despacho para transferencia:', err?.message);
    }
  }

  return { doc };
}

export function ajustar(productoId: string, almacenId: string, tipo: 'entrada' | 'salida', cantidad: number, motivo: string) {
  const prod = getAll<Producto>('productos').find((p) => p.id === productoId);
  const ins = !prod ? getAll<Insumo>('insumos').find((i) => i.id === productoId) : null;
  const item = prod || ins;
  if (!item) throw new Error('Producto o material no encontrado.');
  if (!(cantidad > 0)) throw new Error('La cantidad debe ser mayor a cero.');
  if (tipo === 'salida' && stockDe(getAll<Kardex>('kardex'), productoId, almacenId) < cantidad) throw new Error(`Stock insuficiente de ${item.nombre}.`);
  const costo = prod ? prod.costo : (getAll<InsumoProveedor>('insumo_proveedores').find((r) => r.insumoId === productoId)?.costoUnitario ?? 0);
  mover({ productoId, almacenId, tipo, motivo: 'Ajuste: ' + motivo, documento: 'AJ-' + Date.now().toString(36).toUpperCase(), cantidad, costo });
  audit('Ajuste de inventario', 'Inventario', `${tipo} ${cantidad} u. de ${item.nombre} (${motivo})`);
}
