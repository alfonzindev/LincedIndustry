import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../core/ui/Modal';
import { Badge, Column, SearchBox, Table, matches } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Insumo, InsumoProveedor, Kardex, Proveedor } from '../../core/types';
import { money, num } from '../../core/format';
import { stockDe } from '../inventario/inventario.service';
import { esConceptoServicio } from './compras.service';

export interface ProveedorInfo {
  proveedor: Proveedor;
  costo: number;
}

export interface InsumoItemFila {
  id: string;
  insumo: Insumo;
  relaciones: InsumoProveedor[];
  proveedoresInfo: ProveedorInfo[];
  tieneProveedorActual: boolean;
  proveedorElegido?: Proveedor;
  costo: number;
  esServicio: boolean;
  stock: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (insumo: Insumo, costo: number, proveedorId?: string) => void;
  almacenId?: string;
  proveedorId?: string;
  excluir?: string[];
}

export function InsumoPicker({ open, onClose, onPick, almacenId, proveedorId, excluir = [] }: Props) {
  const insumos = useCollection<Insumo>('insumos');
  const relaciones = useCollection<InsumoProveedor>('insumo_proveedores');
  const proveedores = useCollection<Proveedor>('proveedores');
  const kardex = useCollection<Kardex>('kardex');

  const [q, setQ] = useState('');
  const [soloDelProveedor, setSoloDelProveedor] = useState(true);
  const [supplierOverride, setSupplierOverride] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setQ('');
      setSoloDelProveedor(Boolean(proveedorId));
      setSupplierOverride({});
    }
  }, [open, proveedorId]);

  const proveedorActual = useMemo(
    () => proveedores.find((p) => p.id === proveedorId),
    [proveedores, proveedorId]
  );

  const items: InsumoItemFila[] = useMemo(() => {
    return insumos.map((ins): InsumoItemFila => {
      const rels = relaciones.filter((r) => r.insumoId === ins.id);
      const provs: ProveedorInfo[] = rels
        .map((r) => {
          const p = proveedores.find((x) => x.id === r.proveedorId);
          return p ? { proveedor: p, costo: r.costoUnitario } : null;
        })
        .filter((x): x is ProveedorInfo => x !== null);

      const relActual = rels.find((r) => r.proveedorId === proveedorId);
      const tieneProveedorActual = Boolean(relActual);

      // Si el usuario eligió un proveedor específico para este insumo en la fila
      const overrideProvId = supplierOverride[ins.id];
      const provElegido = overrideProvId
        ? provs.find((x) => x.proveedor.id === overrideProvId)
        : (relActual ? { proveedor: proveedorActual!, costo: relActual.costoUnitario } : provs[0]);

      const costoFinal = provElegido?.costo ?? 0;
      const esServ = Boolean(ins.esServicio || esConceptoServicio(ins.categoria, ins.unidad, ins.nombre));
      const stock = esServ ? 0 : stockDe(kardex, ins.id, almacenId);

      return {
        id: ins.id,
        insumo: ins,
        relaciones: rels,
        proveedoresInfo: provs,
        tieneProveedorActual,
        proveedorElegido: provElegido?.proveedor,
        costo: costoFinal,
        esServicio: esServ,
        stock,
      };
    });
  }, [insumos, relaciones, proveedores, proveedorId, proveedorActual, supplierOverride, kardex, almacenId]);

  const filtrados: InsumoItemFila[] = useMemo(() => {
    return items.filter((item) => {
      if (excluir.includes(item.insumo.id)) return false;
      if (proveedorId && soloDelProveedor && !item.tieneProveedorActual) return false;

      const searchable = [
        item.insumo.sku,
        item.insumo.nombre,
        item.insumo.categoria,
        item.insumo.unidad,
        ...item.proveedoresInfo.map((p) => `${p.proveedor.razonSocial} ${p.proveedor.ruc}`),
      ];
      return matches(searchable, q);
    });
  }, [items, excluir, proveedorId, soloDelProveedor, q]);

  const columns: Column<InsumoItemFila>[] = [
    {
      header: 'SKU',
      render: (it: InsumoItemFila) => (
        <span className="doc-number" style={{ marginLeft: 0 }}>
          {it.insumo.sku}
        </span>
      ),
    },
    {
      header: 'Insumo / Material',
      render: (it: InsumoItemFila) => (
        <div>
          <b>{it.insumo.nombre}</b>
          <div className="hint">
            {it.insumo.categoria} · {it.insumo.unidad}
            {it.esServicio && <span style={{ color: '#2563eb', marginLeft: 6 }}>[Servicio/Flete]</span>}
          </div>
        </div>
      ),
    },
    {
      header: 'Proveedores disponibles',
      render: (it: InsumoItemFila) => {
        if (it.proveedoresInfo.length === 0) {
          return <span className="hint">Sin proveedor asignado</span>;
        }
        if (it.proveedoresInfo.length === 1) {
          const p = it.proveedoresInfo[0];
          return (
            <div style={{ fontSize: 11 }}>
              <b>{p.proveedor.razonSocial}</b>
              <div className="hint">{money(p.costo)} / {it.insumo.unidad}</div>
            </div>
          );
        }
        // Múltiples proveedores
        return (
          <div style={{ minWidth: 170 }}>
            <select
              className="select"
              style={{ padding: '4px 8px', fontSize: 11, height: 'auto' }}
              value={it.proveedorElegido?.id ?? ''}
              onChange={(e) =>
                setSupplierOverride((prev) => ({
                  ...prev,
                  [it.insumo.id]: e.target.value,
                }))
              }
            >
              {it.proveedoresInfo.map((p: ProveedorInfo) => (
                <option key={p.proveedor.id} value={p.proveedor.id}>
                  {p.proveedor.razonSocial} — {money(p.costo)}
                </option>
              ))}
            </select>
            <div className="hint" style={{ marginTop: 2 }}>
              {it.proveedoresInfo.length} proveedores disponibles
            </div>
          </div>
        );
      },
    },
    {
      header: 'Stock actual',
      align: 'r',
      render: (it: InsumoItemFila) => {
        if (it.esServicio) {
          return <Badge tone="navy">Servicio</Badge>;
        }
        return (
          <Badge tone={it.stock <= 0 ? 'bad' : it.stock <= it.insumo.stockMin ? 'warn' : 'ok'}>
            {num(it.stock)} {it.insumo.unidad}
          </Badge>
        );
      },
    },
    {
      header: 'Costo unit.',
      align: 'r',
      render: (it: InsumoItemFila) => <b>{money(it.costo)}</b>,
    },
    {
      header: 'Acción',
      align: 'r',
      render: (it: InsumoItemFila) => (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onPick(it.insumo, it.costo, it.proveedorElegido?.id)}
        >
          Agregar
        </button>
      ),
    },
  ];

  return (
    <Modal open={open} onClose={onClose} size="xl" title="Seleccionar insumo o material de compra">
      <div style={{ marginBottom: 14 }}>
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Buscar por SKU, nombre, categoría o proveedor..."
          />
          {proveedorId && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                fontWeight: 600,
                color: '#283c58',
                cursor: 'pointer',
                background: '#f1f5fa',
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #dce4ed',
              }}
            >
              <input
                type="checkbox"
                checked={soloDelProveedor}
                onChange={(e) => setSoloDelProveedor(e.target.checked)}
              />
              <span>Mostrar solo insumos de {proveedorActual?.razonSocial ?? 'este proveedor'}</span>
            </label>
          )}
        </div>

        {proveedorActual && (
          <div
            style={{
              fontSize: 11.5,
              color: '#556987',
              background: '#eef6fc',
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid #d2e7f7',
            }}
          >
            Filtrando para <b>{proveedorActual.razonSocial}</b> (RUC {proveedorActual.ruc}). Los
            costos mostrados corresponden a la relación comercial con este proveedor.
          </div>
        )}
      </div>

      <Table<InsumoItemFila>
        rows={filtrados}
        columns={columns}
        empty={
          <>
            <b>No se encontraron insumos</b>
            {q
              ? 'Intenta con otro término de búsqueda.'
              : proveedorId && soloDelProveedor
              ? 'Este proveedor no tiene insumos asociados en su catálogo. Desmarca el filtro para ver todo el catálogo.'
              : 'Importa el catálogo de insumos de proveedores desde Configuración.'}
          </>
        }
      />
    </Modal>
  );
}
