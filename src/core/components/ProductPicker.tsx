import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Badge, SearchBox, Table, matches } from '../ui/Kit';
import { useCollection } from '../store';
import type { Kardex, Producto } from '../types';
import { money, num } from '../format';
import { stockDe } from '../../modules/inventario/inventario.service';

interface Props {
  open: boolean; onClose: () => void; onPick: (p: Producto) => void;
  almacenId?: string; modo: 'venta' | 'compra' | 'inventario' | 'cotizacion'; excluir?: string[];
}

export function ProductPicker({ open, onClose, onPick, almacenId, modo, excluir = [] }: Props) {
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');
  const [q, setQ] = useState('');
  useEffect(() => { if (open) setQ(''); }, [open]);
  const rows = productos.filter((p) => !excluir.includes(p.id) && matches([p.sku, p.nombre, p.categoria], q));

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Seleccionar producto">
      <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por SKU, nombre o categoría" /></div>
      <Table rows={rows} empty={<><b>No hay productos</b>Importa el CSV de productos desde Configuración.</>}
        columns={[
          { header: 'SKU', render: (p) => p.sku },
          { header: 'Producto', render: (p) => <><b>{p.nombre}</b><div className="hint">{p.categoria}</div></> },
          { header: 'Stock', align: 'r', render: (p) => {
            const s = stockDe(kardex, p.id, almacenId);
            return <Badge tone={s <= 0 ? 'bad' : s <= p.stockMin ? 'warn' : 'ok'}>{num(s)} {p.unidad}</Badge>;
          } },
          { header: modo === 'compra' ? 'Último costo' : 'Precio', align: 'r', render: (p) => money(modo === 'compra' ? p.costo : p.precio) },
          { header: '', align: 'r', render: (p) => {
            const sin = modo === 'venta' && stockDe(kardex, p.id, almacenId) <= 0;
            return <button className="btn btn-primary btn-sm" disabled={sin} onClick={() => onPick(p)}>{sin ? 'Sin stock' : 'Agregar'}</button>;
          } },
        ]} />
    </Modal>
  );
}
