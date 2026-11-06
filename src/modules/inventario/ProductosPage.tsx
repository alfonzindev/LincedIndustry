import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { Badge, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { FormModal } from '../../core/components/FormModal';
import type { FieldDef } from '../../core/components/FormFields';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Insumo, InsumoProveedor, Kardex, Producto } from '../../core/types';
import { money, num } from '../../core/format';
import { stockDe } from './inventario.service';
import { MaterialesBanner, ProductosLincedBanner } from './components/SubmoduleBanners';
import { MaterialesSubmodule } from './MaterialesSubmodule';

interface Props {
  submoduloInicial?: 'hub' | 'linced' | 'materiales';
}

const fields: FieldDef[] = [
  { key: 'sku', label: 'SKU', required: true },
  { key: 'categoria', label: 'Categoría', required: true },
  { key: 'nombre', label: 'Nombre del producto', required: true, span: true },
  { key: 'unidad', label: 'Unidad (UND, KG, CJ…)', required: true },
  { key: 'stockMin', label: 'Stock mínimo', type: 'number', step: '1' },
  { key: 'costo', label: 'Costo (S/)', type: 'number' },
  { key: 'precio', label: 'Precio de venta (S/, sin IGV)', type: 'number' },
];

const blank = { sku: '', nombre: '', categoria: '', unidad: 'UND', costo: 0, precio: 0, stockMin: 0 };

export default function ProductosPage({ submoduloInicial }: Props) {
  const fb = useFeedback();
  const [searchParams, setSearchParams] = useSearchParams();

  // Determinar si se muestra el HUB inicial o alguno de los 2 submódulos
  const subParam = searchParams.get('sub') || searchParams.get('vista') || submoduloInicial || 'hub';
  const submodulo: 'hub' | 'linced' | 'materiales' =
    subParam === 'linced' || subParam === 'materiales' ? subParam : 'hub';

  const productos = useCollection<Producto>('productos');
  const insumos = useCollection<Insumo>('insumos');
  const relaciones = useCollection<InsumoProveedor>('insumo_proveedores');
  const kardex = useCollection<Kardex>('kardex');

  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Record<string, any> | null>(null);

  const irA = (sub: 'linced' | 'materiales') => {
    setSearchParams({ sub });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const volverAHub = () => {
    setSearchParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Guardar producto terminado
  const save = (v: any) => {
    put<Producto>('productos', {
      ...v,
      id: v.id || uid(),
      costo: Number(v.costo) || 0,
      precio: Number(v.precio) || 0,
      stockMin: Number(v.stockMin) || 0,
    });
    audit(v.id ? 'Producto editado' : 'Producto creado', 'Inventario', `${v.sku} · ${v.nombre}`);
    fb.ok('Producto terminado guardado.');
    setEdit(null);
  };

  // Eliminar producto terminado
  const del = async (p: Producto) => {
    if (getAll<Kardex>('kardex').some((k) => k.productoId === p.id)) {
      return fb.err('No se puede eliminar: el producto tiene movimientos en el kardex.');
    }
    if (
      await fb.confirm({
        title: 'Eliminar producto',
        message: `«${p.nombre}» se eliminará del catálogo de bebidas terminadas de LincedIndustry.`,
        tone: 'danger',
        confirmText: 'Eliminar',
      })
    ) {
      remove('productos', p.id);
      audit('Producto eliminado', 'Inventario', `${p.sku} · ${p.nombre}`);
      fb.ok('Producto eliminado.');
    }
  };

  // -------------------------------------------------------------
  // SUBMÓDULO: MATERIALES
  // -------------------------------------------------------------
  if (submodulo === 'materiales') {
    return (
      <MaterialesSubmodule
        onBack={volverAHub}
        onSwitchToProductos={() => irA('linced')}
      />
    );
  }

  // -------------------------------------------------------------
  // SUBMÓDULO: PRODUCTOS LINCED (Catálogo comercial de bebidas)
  // -------------------------------------------------------------
  if (submodulo === 'linced') {
    return (
      <>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#f1f5fa', borderColor: '#dce5ef', color: '#1e385c', fontWeight: 600 }}
            onClick={volverAHub}
          >
            <ArrowLeft size={15} /> Volver a selección de Productos
          </button>

          {/* Selector de pestañas rápidas */}
          <div style={{ display: 'flex', background: '#e9eff7', padding: 3, borderRadius: 8, gap: 4 }}>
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
              <Package size={14} /> Productos Linced (Activo)
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{ border: 'none', background: 'transparent', color: '#4a607d' }}
              onClick={() => irA('materiales')}
            >
              <Truck size={14} /> Materiales
            </button>
          </div>
        </div>

        <PageHeader
          title="Productos Linced"
          subtitle="Catálogo de bebidas terminadas fabricadas por LincedIndustry para comercialización en Ventas"
          actions={
            <button className="btn btn-primary" onClick={() => setEdit(blank)}>
              <Plus size={16} /> Nuevo producto
            </button>
          }
        />

        <div className="panel">
          <div className="panel-b" style={{ paddingBottom: 0 }}>
            <div className="toolbar">
              <SearchBox
                value={q}
                onChange={setQ}
                placeholder="Buscar por SKU, nombre o categoría de bebida..."
              />
            </div>
          </div>

          <Table
            rows={productos.filter((p) => matches(p, q))}
            empty={
              <>
                <b>No hay productos terminados</b>
                Importa el CSV de productos desde Configuración o registra una nueva bebida.
              </>
            }
            columns={[
              {
                header: 'SKU',
                render: (p) => <span className="doc-number" style={{ marginLeft: 0 }}>{p.sku}</span>,
              },
              {
                header: 'Producto terminado',
                render: (p) => (
                  <div>
                    <b>{p.nombre}</b>
                    <div className="hint">{p.categoria}</div>
                  </div>
                ),
              },
              { header: 'Categoría', render: (p) => p.categoria },
              {
                header: 'Stock total',
                align: 'r',
                render: (p) => {
                  const s = stockDe(kardex, p.id);
                  return (
                    <Badge tone={s <= 0 ? 'bad' : s <= p.stockMin ? 'warn' : 'ok'}>
                      {num(s)} {p.unidad}
                    </Badge>
                  );
                },
              },
              { header: 'Costo (S/)', align: 'r', render: (p) => money(p.costo) },
              { header: 'Precio venta (S/)', align: 'r', render: (p) => money(p.precio) },
              {
                header: 'Acciones',
                align: 'r',
                render: (p) => (
                  <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Editar"
                      title="Editar producto"
                      onClick={() => setEdit(p as any)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger-icon"
                      aria-label="Eliminar"
                      title="Eliminar producto"
                      onClick={() => del(p)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </div>

        <FormModal
          open={Boolean(edit)}
          onClose={() => setEdit(null)}
          title={edit?.id ? 'Editar producto terminado' : 'Nuevo producto terminado'}
          fields={fields}
          initial={edit ?? blank}
          validate={(v) =>
            getAll<Producto>('productos').some((p) => p.sku === v.sku && p.id !== v.id)
              ? 'Ya existe un producto con ese SKU.'
              : null
          }
          onSave={save}
        />
      </>
    );
  }

  // -------------------------------------------------------------
  // PANTALLA PRINCIPAL: DOS TARJETAS VISUALES (HUB)
  // -------------------------------------------------------------
  return (
    <>
      <PageHeader
        title="Productos e Inventario"
        subtitle="Selecciona el catálogo que deseas gestionar: bebidas comerciales terminadas o insumos y materiales"
      />

      {/* Resumen numérico */}
      <div className="grid g3 stats-row">
        <Stat
          label="Bebidas Linced (Terminados)"
          value={String(productos.length)}
          note="Catálogo disponible para Ventas"
        />
        <Stat
          label="Materiales e Insumos"
          value={String(insumos.length)}
          note="Materiales disponibles para Compras"
          accent
        />
        <Stat
          label="Relaciones de Proveedor"
          value={String(relaciones.length)}
          note="Precios y costos de compra pactados"
        />
      </div>

      {/* Tarjetas Principales de Submódulos */}
      <div className="submodule-grid">
        {/* Tarjeta 1: Productos Linced */}
        <div
          className="submodule-card"
          tabIndex={0}
          role="button"
          onClick={() => irA('linced')}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && irA('linced')}
          aria-label="Abrir catálogo de Productos Linced"
        >
          <div className="submodule-card-banner">
            <ProductosLincedBanner />
          </div>

          <div className="submodule-card-body">
            <div className="submodule-card-header">
              <h2>Productos Linced</h2>
              <Badge tone="navy">Catálogo Comercial</Badge>
            </div>

            <p className="submodule-card-desc">
              Gestiona las bebidas y los productos terminados fabricados por LincedIndustry.
            </p>

            <div className="submodule-card-highlights">
              <div>
                <CheckCircle2 size={13} style={{ color: '#0ea5e9', flexShrink: 0 }} />
                <span>Aguas embotelladas, energizantes, néctares y jugos frutales</span>
              </div>
              <div>
                <CheckCircle2 size={13} style={{ color: '#0ea5e9', flexShrink: 0 }} />
                <span>Precios de venta comerciales y disponibilidad para el módulo Ventas</span>
              </div>
              <div>
                <CheckCircle2 size={13} style={{ color: '#0ea5e9', flexShrink: 0 }} />
                <span>Control de existencias y kardex valorizado por almacén</span>
              </div>
            </div>

            <div className="submodule-card-footer">
              <span className="hint">
                <b>{productos.length}</b> productos registrados
              </span>
              <span className="submodule-card-cta">
                Ingresar al catálogo <ArrowRight size={15} />
              </span>
            </div>
          </div>
        </div>

        {/* Tarjeta 2: Materiales */}
        <div
          className="submodule-card"
          tabIndex={0}
          role="button"
          onClick={() => irA('materiales')}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && irA('materiales')}
          aria-label="Abrir catálogo de Materiales"
        >
          <div className="submodule-card-banner">
            <MaterialesBanner />
          </div>

          <div className="submodule-card-body">
            <div className="submodule-card-header">
              <h2>Materiales</h2>
              <Badge tone="ok">Cadena de Suministro</Badge>
            </div>

            <p className="submodule-card-desc">
              Gestiona los insumos, materiales y suministros adquiridos a proveedores para la producción y operación de LincedIndustry.
            </p>

            <div className="submodule-card-highlights">
              <div>
                <CheckCircle2 size={13} style={{ color: '#10b981', flexShrink: 0 }} />
                <span>Botellas PET, tapas, preformas, azúcar, cajas de cartón y etiquetas</span>
              </div>
              <div>
                <CheckCircle2 size={13} style={{ color: '#10b981', flexShrink: 0 }} />
                <span>Costos unitarios asociados a cada proveedor registrado</span>
              </div>
              <div>
                <CheckCircle2 size={13} style={{ color: '#10b981', flexShrink: 0 }} />
                <span>Control de existencias para producción y catálogo exclusivo de Compras</span>
              </div>
            </div>

            <div className="submodule-card-footer">
              <span className="hint">
                <b>{insumos.length}</b> materiales · <b>{relaciones.length}</b> relaciones
              </span>
              <span className="submodule-card-cta" style={{ color: '#18774b' }}>
                Ingresar al catálogo <ArrowRight size={15} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
