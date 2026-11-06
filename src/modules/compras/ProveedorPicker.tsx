import { EntityPicker } from '../../core/components/EntityPicker';
import type { FieldDef } from '../../core/components/FormFields';
import { getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Compra, InsumoProveedor, Proveedor } from '../../core/types';

const fields: FieldDef[] = [
  { key: 'ruc', label: 'RUC', required: true },
  { key: 'razonSocial', label: 'Razón social', required: true, span: true },
  { key: 'contacto', label: 'Persona de contacto' },
  { key: 'telefono', label: 'Teléfono' },
  { key: 'email', label: 'Correo', type: 'email', span: true },
  { key: 'direccion', label: 'Dirección', span: true },
];

export function ProveedorPicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (p: Proveedor) => void }) {
  const proveedores = useCollection<Proveedor>('proveedores');
  return (
    <EntityPicker<Proveedor>
      open={open} onClose={onClose} title="Seleccionar proveedor" singular="Proveedor"
      rows={proveedores} fields={fields}
      blank={() => ({ ruc: '', razonSocial: '', contacto: '', telefono: '', email: '', direccion: '' })}
      columns={[
        { header: 'RUC', render: (p) => p.ruc },
        { header: 'Proveedor', render: (p) => <b>{p.razonSocial}</b> },
        { header: 'Contacto', render: (p) => p.contacto },
      ]}
      validate={(v) => {
        if (!/^\d{11}$/.test(v.ruc)) return 'El RUC debe tener 11 dígitos.';
        if (getAll<Proveedor>('proveedores').some((p) => p.ruc === v.ruc && p.id !== v.id)) return 'Ya existe un proveedor con ese RUC.';
        return null;
      }}
      onSave={(v) => put<Proveedor>('proveedores', { ...v, id: v.id || uid() })}
      onDelete={(p) => {
        if (getAll<Compra>('compras').some((c) => c.proveedorId === p.id)) throw new Error('No se puede eliminar: el proveedor tiene compras registradas.');
        if (getAll<InsumoProveedor>('insumo_proveedores').some((ip) => ip.proveedorId === p.id)) throw new Error('No se puede eliminar: el proveedor tiene insumos asociados en su catálogo.');
        remove('proveedores', p.id);
      }}
      onSelect={onSelect}
    />
  );
}
