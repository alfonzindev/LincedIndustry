import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Package,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { Badge, Column, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { Modal } from '../../core/ui/Modal';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Almacen, Compra, Insumo, InsumoProveedor, Kardex, Proveedor } from '../../core/types';
import { money, num } from '../../core/format';
import { stockDe } from './inventario.service';
import { esConceptoServicio } from '../compras/compras.service';

interface Props {
  onBack: () => void;
  onSwitchToProductos: () => void;
}

interface MaterialFila {
  id: string;
  insumo: Insumo;
  relaciones: InsumoProveedor[];
  proveedoresDetalle: { proveedor: Proveedor; costo: number }[];
  costoPrincipal: number;
  esServicio: boolean;
  stock: number;
}

interface MaterialDraft {
  id?: string;
  sku: string;
  nombre: string;
  categoria: string;
  unidad: string;
  stockMin: number;
  esServicio: boolean;
  proveedorId?: string;
  costoUnitario?: number;
}

const CATEGORIAS_INSUMO = [
  'Envases y tapas',
  'Materias primas',
  'Empaques y embalajes',
  'Etiquetas y rotulados',
  'Químicos y limpieza',
  'Repuestos y mantenimiento',
  'Servicios y fletes',
  'Otros insumos',
];

const UNIDADES_INSUMO = ['UND', 'KG', 'LT', 'MILL', 'CJ', 'PAQ', 'BOL', 'GLN', 'SERV'];

const blankDraft = (): MaterialDraft => ({
  sku: '',
  nombre: '',
  categoria: 'Envases y tapas',
  unidad: 'UND',
  stockMin: 100,
  esServicio: false,
  proveedorId: '',
  costoUnitario: 0,
});

export function MaterialesSubmodule({ onBack, onSwitchToProductos }: Props) {
  const fb = useFeedback();
  const insumos = useCollection<Insumo>('insumos');
  const relaciones = useCollection<InsumoProveedor>('insumo_proveedores');
  const proveedores = useCollection<Proveedor>('proveedores');
  const almacenes = useCollection<Almacen>('almacenes');
  const kardex = useCollection<Kardex>('kardex');
  const compras = useCollection<Compra>('compras');

  const [q, setQ] = useState('');
  const [catFiltro, setCatFiltro] = useState('');
  const [almacenId, setAlmacenId] = useState('');
  const [draft, setDraft] = useState<MaterialDraft | null>(null);

  // Mapear insumos con sus relaciones comerciales y existencias reales
  const filas: MaterialFila[] = useMemo(() => {
    return insumos.map((ins): MaterialFila => {
      const rels = relaciones.filter((r) => r.insumoId === ins.id);
      const provsDetalle = rels
        .map((r) => {
          const p = proveedores.find((x) => x.id === r.proveedorId);
          return p ? { proveedor: p, costo: r.costoUnitario } : null;
        })
        .filter((x): x is { proveedor: Proveedor; costo: number } => x !== null);

      const costoPrincipal = provsDetalle.length > 0 ? provsDetalle[0].costo : 0;
      const esServ = Boolean(ins.esServicio || esConceptoServicio(ins.categoria, ins.unidad, ins.nombre));
      const stock = esServ ? 0 : stockDe(kardex, ins.id, almacenId || undefined);

      return {
        id: ins.id,
        insumo: ins,
        relaciones: rels,
        proveedoresDetalle: provsDetalle,
        costoPrincipal,
        esServicio: esServ,
        stock,
      };
    });
  }, [insumos, relaciones, proveedores, kardex, almacenId]);

  // Filtrado
  const filtradas = useMemo(() => {
    return filas.filter((f) => {
      if (catFiltro && f.insumo.categoria !== catFiltro) return false;
      const searchable = [
        f.insumo.sku,
        f.insumo.nombre,
        f.insumo.categoria,
        f.insumo.unidad,
        ...f.proveedoresDetalle.map((p) => `${p.proveedor.razonSocial} ${p.proveedor.ruc}`),
      ];
      return matches(searchable, q);
    });
  }, [filas, catFiltro, q]);

  // Estadísticas
  const criticos = useMemo(() => {
    return filas.filter((f) => !f.esServicio && f.stock <= f.insumo.stockMin).length;
  }, [filas]);

  const provsConInsumo = useMemo(() => {
    return new Set(relaciones.map((r) => r.proveedorId)).size;
  }, [relaciones]);

  // Guardar material
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const sku = draft.sku.trim().toUpperCase();
    const nombre = draft.nombre.trim();
    if (!sku) return fb.err('Ingresa el SKU del material o insumo.');
    if (!nombre) return fb.err('Ingresa el nombre del material.');

    // Validar SKU único en insumos
    const existeSku = getAll<Insumo>('insumos').some(
      (i) => i.sku.toUpperCase() === sku && i.id !== draft.id
    );
    if (existeSku) return fb.err(`Ya existe un material con el SKU «${sku}».`);

    const isEdit = Boolean(draft.id);
    const insumoId = draft.id || uid();

    const nuevoInsumo: Insumo = {
      id: insumoId,
      sku,
      nombre,
      categoria: draft.categoria.trim() || 'Insumos varios',
      unidad: draft.unidad.trim() || 'UND',
      stockMin: Number(draft.stockMin) || 0,
      esServicio: Boolean(draft.esServicio),
    };

    put<Insumo>('insumos', nuevoInsumo);

    // Guardar / actualizar relación con proveedor si se especificó
    if (draft.proveedorId) {
      const costo = Number(draft.costoUnitario) || 0;
      const relsExistentes = getAll<InsumoProveedor>('insumo_proveedores');
      const relActual = relsExistentes.find(
        (r) => r.insumoId === insumoId && r.proveedorId === draft.proveedorId
      );

      if (relActual) {
        put<InsumoProveedor>('insumo_proveedores', {
          ...relActual,
          costoUnitario: costo,
        });
      } else {
        put<InsumoProveedor>('insumo_proveedores', {
          id: uid(),
          insumoId,
          proveedorId: draft.proveedorId,
          costoUnitario: costo,
        });
      }
    }

    audit(
      isEdit ? 'Material editado' : 'Material creado',
      'Inventario',
      `${nuevoInsumo.sku} · ${nuevoInsumo.nombre}`
    );
    fb.ok(isEdit ? 'Material actualizado correctamente.' : 'Material registrado correctamente.');
    setDraft(null);
  };

  // Eliminar material
  const eliminar = async (m: MaterialFila) => {
    // Validar movimientos en kardex
    const tieneKardex = getAll<Kardex>('kardex').some((k) => k.productoId === m.id);
    if (tieneKardex) {
      return fb.err(
        'No se puede eliminar: el material tiene movimientos registrados en el kardex de inventario.'
      );
    }

    // Validar compras
    const tieneCompras = compras.some((c) =>
      c.items.some((it) => it.insumoId === m.id || it.productoId === m.id)
    );
    if (tieneCompras) {
      return fb.err(
        'No se puede eliminar: el material está referenciado en el historial de compras.'
      );
    }

    const ok = await fb.confirm({
      title: 'Eliminar material',
      message: `«${m.insumo.nombre}» se eliminará del catálogo de materiales de LincedIndustry.`,
      tone: 'danger',
      confirmText: 'Eliminar material',
      details: [
        ['SKU', m.insumo.sku],
        ['Categoría', m.insumo.categoria],
        ['Proveedores', String(m.proveedoresDetalle.length)],
      ],
    });
    if (!ok) return;

    // Eliminar relaciones de proveedor asociadas
    const rels = getAll<InsumoProveedor>('insumo_proveedores').filter(
      (r) => r.insumoId === m.id
    );
    rels.forEach((r) => remove('insumo_proveedores', r.id));

    // Eliminar insumo
    remove('insumos', m.id);
    audit('Material eliminado', 'Inventario', `${m.insumo.sku} · ${m.insumo.nombre}`);
    fb.ok('Material eliminado.');
  };

  // Abrir modal de edición
  const abrirEdicion = (m: MaterialFila) => {
    const provRel = m.proveedoresDetalle[0];
    setDraft({
      id: m.id,
      sku: m.insumo.sku,
      nombre: m.insumo.nombre,
      categoria: m.insumo.categoria,
      unidad: m.insumo.unidad,
      stockMin: m.insumo.stockMin,
      esServicio: Boolean(m.esServicio),
      proveedorId: provRel?.proveedor.id ?? '',
      costoUnitario: provRel?.costo ?? 0,
    });
  };

  const columns: Column<MaterialFila>[] = [
    {
      header: 'SKU',
      render: (m) => <span className="doc-number" style={{ marginLeft: 0 }}>{m.insumo.sku}</span>,
    },
    {
      header: 'Material / Insumo',
      render: (m) => (
        <div>
          <b>{m.insumo.nombre}</b>
          <div className="hint">
            {m.insumo.categoria} · {m.insumo.unidad}
            {m.esServicio && <span style={{ color: '#2563eb', marginLeft: 6 }}>[Servicio / Flete]</span>}
          </div>
        </div>
      ),
    },
    {
      header: 'Proveedor(es) relacionado(s)',
      render: (m) => {
        if (m.proveedoresDetalle.length === 0) {
          return <span className="hint">Sin proveedor asignado</span>;
        }
        if (m.proveedoresDetalle.length === 1) {
          const p = m.proveedoresDetalle[0];
          return (
            <div>
              <b>{p.proveedor.razonSocial}</b>
              <div className="hint">RUC {p.proveedor.ruc} · {money(p.costo)} / {m.insumo.unidad}</div>
            </div>
          );
        }
        return (
          <div>
            <b>{m.proveedoresDetalle[0].proveedor.razonSocial}</b>
            <div className="hint" style={{ color: '#1e4f88' }}>
              +{m.proveedoresDetalle.length - 1} proveedor(es) alternativo(s)
            </div>
          </div>
        );
      },
    },
    {
      header: 'Costo compra',
      align: 'r',
      render: (m) => <b>{money(m.costoPrincipal)}</b>,
    },
    {
      header: 'Stock disponible',
      align: 'r',
      render: (m) => {
        if (m.esServicio) return <Badge tone="navy">Servicio</Badge>;
        return (
          <Badge tone={m.stock <= 0 ? 'bad' : m.stock <= m.insumo.stockMin ? 'warn' : 'ok'}>
            {num(m.stock)} {m.insumo.unidad}
          </Badge>
        );
      },
    },
    {
      header: 'Stock mín.',
      align: 'r',
      render: (m) => (m.esServicio ? '—' : `${num(m.insumo.stockMin)} ${m.insumo.unidad}`),
    },
    {
      header: 'Acciones',
      align: 'r',
      render: (m) => (
        <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
          <button
            type="button"
            className="icon-btn"
            title="Editar material"
            aria-label="Editar"
            onClick={() => abrirEdicion(m)}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger-icon"
            title="Eliminar material"
            aria-label="Eliminar"
            onClick={() => eliminar(m)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: '#f1f5fa', borderColor: '#dce5ef', color: '#1e385c', fontWeight: 600 }}
          onClick={onBack}
        >
          <ArrowLeft size={15} /> Volver a selección de Productos
        </button>

        {/* Pestañas rápidas */}
        <div style={{ display: 'flex', background: '#e9eff7', padding: 3, borderRadius: 8, gap: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ border: 'none', background: 'transparent', color: '#4a607d' }}
            onClick={onSwitchToProductos}
          >
            <Package size={14} /> Productos Linced
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              border: 'none',
              background: '#ffffff',
              color: '#0b2d61',
              fontWeight: 700,
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
            }}
          >
            <Truck size={14} /> Materiales (Activo)
          </button>
        </div>
      </div>

      <PageHeader
        title="Materiales e Insumos Industriales"
        subtitle="Insumos, materiales y suministros adquiridos a proveedores para la producción y operación de LincedIndustry"
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setDraft(blankDraft())}
          >
            <Plus size={16} /> Nuevo material
          </button>
        }
      />

      {/* Tarjetas de estadísticas */}
      <div className="grid g3 stats-row">
        <Stat
          label="Materiales registrados"
          value={String(insumos.length)}
          note="Insumos, empaques y repuestos"
        />
        <Stat
          label="Bajo stock mínimo"
          value={String(criticos)}
          note="Requieren orden de compra"
          accent={criticos > 0}
        />
        <Stat
          label="Proveedores vinculados"
          value={String(provsConInsumo)}
          note="Fuentes de suministro activas"
        />
      </div>

      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 14 }}>
          <div className="toolbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <SearchBox
              value={q}
              onChange={setQ}
              placeholder="Buscar por SKU, nombre, categoría o proveedor..."
            />

            <select
              className="select"
              style={{ maxWidth: 220 }}
              value={catFiltro}
              onChange={(e) => setCatFiltro(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              <option value="">Todas las categorías</option>
              {CATEGORIAS_INSUMO.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ maxWidth: 220 }}
              value={almacenId}
              onChange={(e) => setAlmacenId(e.target.value)}
              aria-label="Filtrar por almacén"
            >
              <option value="">Todos los almacenes</option>
              {almacenes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Table<MaterialFila>
          rows={filtradas}
          columns={columns}
          empty={
            <>
              <b>No se encontraron materiales</b>
              {q || catFiltro
                ? 'Prueba con otro término de búsqueda o cambia el filtro de categoría.'
                : 'Registra un nuevo material o impórtalos masivamente desde Configuración → Productos de proveedores.'}
            </>
          }
        />
      </div>

      {/* Modal para Crear / Editar Material */}
      <Modal
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Editar material o insumo' : 'Nuevo material o insumo'}
        size="md"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDraft(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={guardar as any}>
              Guardar material
            </button>
          </>
        }
      >
        {draft && (
          <form onSubmit={guardar} className="form-grid">
            <Field label="SKU del insumo">
              <input
                className="input"
                placeholder="Ej. INS-PET-500"
                value={draft.sku}
                onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                required
              />
            </Field>

            <Field label="Categoría">
              <select
                className="select"
                value={draft.categoria}
                onChange={(e) => setDraft({ ...draft, categoria: e.target.value })}
              >
                {CATEGORIAS_INSUMO.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Nombre del material / insumo" span>
              <input
                className="input"
                placeholder="Ej. Botellas PET 500 ml cristal"
                value={draft.nombre}
                onChange={(e) => setDraft({ ...draft, nombre: e.target.value })}
                required
              />
            </Field>

            <Field label="Unidad de medida">
              <select
                className="select"
                value={draft.unidad}
                onChange={(e) => setDraft({ ...draft, unidad: e.target.value })}
              >
                {UNIDADES_INSUMO.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Stock mínimo requerido">
              <input
                className="input"
                type="number"
                min="0"
                value={draft.stockMin}
                onChange={(e) => setDraft({ ...draft, stockMin: Number(e.target.value) })}
              />
            </Field>

            <Field label="Proveedor principal" span>
              <select
                className="select"
                value={draft.proveedorId ?? ''}
                onChange={(e) => setDraft({ ...draft, proveedorId: e.target.value })}
              >
                <option value="">Seleccionar proveedor registrado...</option>
                {proveedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.razonSocial} (RUC {p.ruc})
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Costo de compra pactado (S/ sin IGV)" span>
              <input
                className="input"
                type="number"
                step="0.001"
                min="0"
                placeholder="0.00"
                value={draft.costoUnitario}
                onChange={(e) => setDraft({ ...draft, costoUnitario: Number(e.target.value) })}
              />
            </Field>

            <div className="span2" style={{ marginTop: 6 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 13, color: '#253851' }}>
                <input
                  type="checkbox"
                  checked={draft.esServicio}
                  onChange={(e) => setDraft({ ...draft, esServicio: e.target.checked })}
                />
                <span>
                  <b>Concepto de servicio, flete o mantenimiento</b> (no incrementa inventario físico)
                </span>
              </label>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
