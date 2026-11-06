import { useSyncExternalStore } from 'react';
import type { Config } from './types';

/**
 * Capa de persistencia académica: únicamente localStorage.
 * Los datos permanecen en el perfil del navegador y no se comparten entre equipos.
 */
export const COLS = ['config', 'clientes', 'proveedores', 'productos', 'insumos', 'insumo_proveedores', 'almacenes', 'ventas', 'cotizaciones', 'compras', 'kardex', 'pagos', 'comprobantes', 'documentos', 'auditoria', 'conductores', 'vehiculos'] as const;
export type Col = (typeof COLS)[number];

export const session = { user: 'sistema' };
const cache: Partial<Record<Col, any[]>> = {};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const clone = <T,>(r: T): T => JSON.parse(JSON.stringify(r)) as T;

export const uid = () => `${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-5)}`;

export function getAll<T>(c: Col): T[] {
  if (!cache[c]) {
    try {
      const raw = localStorage.getItem(`lincedindustry:${c}`);
      cache[c] = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(cache[c])) cache[c] = [];
    } catch {
      cache[c] = [];
    }
  }
  return cache[c] as T[];
}

function save(c: Col, rows: any[]) {
  cache[c] = rows;
  try {
    localStorage.setItem(`lincedindustry:${c}`, JSON.stringify(rows));
    emit();
  } catch (error) {
    // Restaura una caché coherente si el navegador rechaza el almacenamiento.
    cache[c] = [];
    try { cache[c] = JSON.parse(localStorage.getItem(`lincedindustry:${c}`) || '[]'); } catch { cache[c] = []; }
    emit();
    throw new Error('El navegador no pudo guardar los datos. Libera espacio o exporta una copia antes de continuar.');
  }
}

export function useCollection<T>(c: Col): T[] {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => { subs.delete(cb); }; },
    () => getAll<T>(c),
  );
}

export function put<T extends { id: string }>(c: Col, row: T): T {
  const rows = getAll<T>(c);
  const index = rows.findIndex((r) => r.id === row.id);
  save(c, index >= 0 ? rows.map((r, i) => (i === index ? clone(row) : r)) : [...rows, clone(row)]);
  return row;
}

export async function putMany<T extends { id: string }>(c: Col, incoming: T[]): Promise<void> {
  const map = new Map(getAll<T>(c).map((r) => [r.id, r]));
  incoming.forEach((r) => map.set(r.id, clone(r)));
  save(c, [...map.values()]);
}

export function remove(c: Col, id: string) {
  save(c, getAll<{ id: string }>(c).filter((r) => r.id !== id));
}

/** Borra las colecciones locales. No existe sincronización remota en esta edición académica. */
export async function clearAll() {
  COLS.forEach((c) => save(c, []));
}

export const DEFAULT_CONFIG: Config = {
  id: 'empresa', razonSocial: 'LincedIndustry Bebidas S.A.C.', ruc: '20605831724',
  direccion: 'Av. Industrial 1280, Ate, Lima', telefono: '(01) 604 2810',
  email: 'operaciones@lincedindustry.pe', igv: 18,
};
export const getConfig = (): Config => getAll<Config>('config')[0] ?? DEFAULT_CONFIG;

export function audit(accion: string, modulo: string, detalle: string) {
  put('auditoria', { id: uid(), fecha: new Date().toISOString(), usuario: session.user, accion, modulo, detalle });
}
