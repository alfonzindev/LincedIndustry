import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { Badge, Table, matches } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Almacen, Cliente, Conductor, Insumo, InsumoProveedor, Producto, Proveedor, Vehiculo } from '../../core/types';
import { money } from '../../core/format';
import { Entidad, SPECS } from './csv.service';

interface Props {
  open: boolean;
  onClose: () => void;
  entidad: Entidad | null;
}

export function ConsultaCatalogoModal({ open, onClose, entidad }: Props) {
  const [q, setQ] = useState('');

  const almacenes = useCollection<Almacen>('almacenes');
  const clientes = useCollection<Cliente>('clientes');
  const proveedores = useCollection<Proveedor>('proveedores');
  const productos = useCollection<Producto>('productos');
  const insumos = useCollection<Insumo>('insumos');
  const relaciones = useCollection<InsumoProveedor>('insumo_proveedores');
  const conductores = useCollection<Conductor>('conductores');
  const vehiculos = useCollection<Vehiculo>('vehiculos');

  const titulo = entidad ? SPECS[entidad]?.label : '';

  // Filas según la entidad seleccionada
  const data = useMemo(() => {
    if (!entidad) return { filas: [], columnas: [] };

    if (entidad === 'almacenes') {
      const filtrados = almacenes.filter((a) => matches([a.nombre, a.ubicacion], q));
      return {
        filas: filtrados,
        columnas: [
          { header: 'Nombre del almacén', render: (a: Almacen) => <b>{a.nombre}</b> },
          { header: 'Ubicación / Dirección', render: (a: Almacen) => a.ubicacion || '—' },
        ],
      };
    }

    if (entidad === 'clientes') {
      const filtrados = clientes.filter((c) =>
        matches([c.nombre, c.numDoc, c.email, c.telefono, c.direccion], q)
      );
      return {
        filas: filtrados,
        columnas: [
          { header: 'Documento', render: (c: Cliente) => <span className="doc-number" style={{ marginLeft: 0 }}>{c.tipoDoc} {c.numDoc}</span> },
          { header: 'Cliente / Razón social', render: (c: Cliente) => <b>{c.nombre}</b> },
          { header: 'Contacto', render: (c: Cliente) => c.telefono || '—' },
          { header: 'Correo', render: (c: Cliente) => c.email || '—' },
          { header: 'Dirección', render: (c: Cliente) => c.direccion || '—' },
          { header: 'Límite crédito', align: 'r' as const, render: (c: Cliente) => money(c.limiteCredito ?? 0) },
        ],
      };
    }

    if (entidad === 'proveedores') {
      const filtrados = proveedores.filter((p) =>
        matches([p.razonSocial, p.ruc, p.contacto, p.email, p.telefono], q)
      );
      return {
        filas: filtrados,
        columnas: [
          { header: 'RUC', render: (p: Proveedor) => <span className="doc-number" style={{ marginLeft: 0 }}>{p.ruc}</span> },
          { header: 'Razón social', render: (p: Proveedor) => <b>{p.razonSocial}</b> },
          { header: 'Contacto', render: (p: Proveedor) => p.contacto || '—' },
          { header: 'Teléfono', render: (p: Proveedor) => p.telefono || '—' },
          { header: 'Correo', render: (p: Proveedor) => p.email || '—' },
          { header: 'Dirección', render: (p: Proveedor) => p.direccion || '—' },
        ],
      };
    }

    if (entidad === 'productos') {
      const filtrados = productos.filter((p) =>
        matches([p.sku, p.nombre, p.categoria, p.unidad], q)
      );
      return {
        filas: filtrados,
        columnas: [
          { header: 'SKU', render: (p: Producto) => <span className="doc-number" style={{ marginLeft: 0 }}>{p.sku}</span> },
          { header: 'Producto terminado (Bebida)', render: (p: Producto) => <b>{p.nombre}</b> },
          { header: 'Categoría', render: (p: Producto) => <Badge tone="navy">{p.categoria}</Badge> },
          { header: 'Unidad', render: (p: Producto) => p.unidad },
          { header: 'Costo unit.', align: 'r' as const, render: (p: Producto) => money(p.costo) },
          { header: 'Precio venta', align: 'r' as const, render: (p: Producto) => <b>{money(p.precio)}</b> },
          { header: 'Stock mín.', align: 'r' as const, render: (p: Producto) => p.stockMin },
        ],
      };
    }

    if (entidad === 'conductores') {
      const filtrados = conductores.filter((c) =>
        matches([c.codigo, c.nombres, c.apellidos, c.numeroDocumento, c.licenciaConducir, c.correo, c.telefono], q)
      );
      return {
        filas: filtrados,
        columnas: [
          { header: 'Código', render: (c: Conductor) => <span className="doc-number" style={{ marginLeft: 0 }}>{c.codigo || c.id}</span> },
          { header: 'Nombres y Apellidos', render: (c: Conductor) => <b>{c.nombres} {c.apellidos}</b> },
          { header: 'Documento', render: (c: Conductor) => `${c.tipoDocumento} ${c.numeroDocumento}` },
          { header: 'Licencia / Cat.', render: (c: Conductor) => <div><b>{c.licenciaConducir}</b> <span className="hint">({c.categoriaLicencia || 'A-I'})</span></div> },
          { header: 'Contacto', render: (c: Conductor) => <div>{c.telefono || '—'}<div className="hint">{c.correo || ''}</div></div> },
          { header: 'Estado', render: (c: Conductor) => <Badge tone={c.estado === 'activo' ? 'ok' : undefined}>{c.estado}</Badge> },
        ],
      };
    }

    if (entidad === 'vehiculos') {
      const filtrados = vehiculos.filter((v) =>
        matches([v.codigo, v.placa, v.marca, v.modelo, v.tipo, v.observaciones], q)
      );
      return {
        filas: filtrados,
        columnas: [
          { header: 'Placa', render: (v: Vehiculo) => <b>{v.placa}</b> },
          { header: 'Código', render: (v: Vehiculo) => <span className="doc-number" style={{ marginLeft: 0 }}>{v.codigo || v.id}</span> },
          { header: 'Marca / Modelo', render: (v: Vehiculo) => `${v.marca} ${v.modelo || ''}` },
          { header: 'Tipo', render: (v: Vehiculo) => <Badge tone="navy">{v.tipo}</Badge> },
          { header: 'Capacidad (kg)', align: 'r' as const, render: (v: Vehiculo) => <b>{v.capacidadKg.toLocaleString('es-PE')} kg</b> },
          { header: 'Volumen (m³)', align: 'r' as const, render: (v: Vehiculo) => v.capacidadM3 ? `${v.capacidadM3} m³` : '—' },
          { header: 'Estado', render: (v: Vehiculo) => <Badge tone={v.estado === 'disponible' ? 'ok' : v.estado === 'en_ruta' ? 'navy' : undefined}>{v.estado}</Badge> },
        ],
      };
    }

    // entidad === 'insumos' (Productos de proveedores con relaciones comerciales)
    const insumosConRelaciones: any[] = [];
    if (relaciones.length > 0) {
      relaciones.forEach((rel) => {
        const ins = insumos.find((x) => x.id === rel.insumoId);
        const prov = proveedores.find((x) => x.id === rel.proveedorId);
        if (ins) {
          insumosConRelaciones.push({
            id: rel.id,
            sku: ins.sku,
            nombre: ins.nombre,
            categoria: ins.categoria,
            unidad: ins.unidad,
            costoUnitario: rel.costoUnitario,
            stockMin: ins.stockMin,
            proveedorRuc: prov?.ruc ?? '—',
            proveedorNombre: prov?.razonSocial ?? '—',
          });
        }
      });
    } else {
      insumos.forEach((ins) => {
        insumosConRelaciones.push({
          id: ins.id,
          sku: ins.sku,
          nombre: ins.nombre,
          categoria: ins.categoria,
          unidad: ins.unidad,
          costoUnitario: 0,
          stockMin: ins.stockMin,
          proveedorRuc: '—',
          proveedorNombre: 'Sin proveedor asignado',
        });
      });
    }

    const filtrados = insumosConRelaciones.filter((item) =>
      matches([item.sku, item.nombre, item.categoria, item.proveedorNombre, item.proveedorRuc], q)
    );

    return {
      filas: filtrados,
      columnas: [
        { header: 'SKU Insumo', render: (it: any) => <span className="doc-number" style={{ marginLeft: 0 }}>{it.sku}</span> },
        { header: 'Nombre del insumo / material', render: (it: any) => <b>{it.nombre}</b> },
        { header: 'Categoría', render: (it: any) => <Badge tone="navy">{it.categoria}</Badge> },
        { header: 'Unidad', render: (it: any) => it.unidad },
        { header: 'Costo unit. (S/)', align: 'r' as const, render: (it: any) => <b>{money(it.costoUnitario)}</b> },
        { header: 'Proveedor asociado', render: (it: any) => (
          <div>
            <b>{it.proveedorNombre}</b>
            {it.proveedorRuc !== '—' && <div className="hint">RUC {it.proveedorRuc}</div>}
          </div>
        ) },
        { header: 'Stock mín.', align: 'r' as const, render: (it: any) => it.stockMin },
      ],
    };
  }, [entidad, almacenes, clientes, proveedores, productos, insumos, relaciones, conductores, vehiculos, q]);

  if (!entidad) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Catálogo guardado en localStorage: ${titulo}`}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            Registros leídos reactivamente desde el perfil local de este navegador.
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Cerrar consulta
          </button>
        </div>
      }
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 420 }}>
            <Search size={16} style={{ position: 'absolute', left: 11, top: 11, color: '#94a3b8' }} />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Buscar en ${titulo.toLowerCase()}...`}
            />
          </div>
          <Badge tone="navy">{data.filas.length} registros guardados</Badge>
        </div>

        <div style={{ maxHeight: '480px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
          <Table
            rows={data.filas}
            empty={
              <>
                <b>No hay registros en {titulo.toLowerCase()}</b>
                {q
                  ? 'No hay resultados para la búsqueda actual.'
                  : 'Importa el catálogo correspondiente desde un archivo CSV o regístralo manualmente.'}
              </>
            }
            columns={data.columnas as any}
          />
        </div>
      </div>
    </Modal>
  );
}
