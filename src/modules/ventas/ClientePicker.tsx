import { EntityPicker } from '../../core/components/EntityPicker';
import type { FieldDef } from '../../core/components/FormFields';
import { getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Cliente, Venta } from '../../core/types';

const fields: FieldDef[] = [
  { key: 'tipoDoc', label: 'Tipo de documento', type: 'select', options: ['DNI', 'RUC', 'CE'], required: true },
  { key: 'numDoc', label: 'Número de documento', required: true },
  { key: 'nombre', label: 'Nombre o razón social', required: true, span: true },
  { key: 'email', label: 'Correo', type: 'email' },
  { key: 'telefono', label: 'Teléfono' },
  { key: 'direccion', label: 'Dirección', span: true },
  { key: 'limiteCredito', label: 'Límite de crédito (S/)', type: 'number' },
];

export function ClientePicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (c: Cliente) => void }) {
  const clientes = useCollection<Cliente>('clientes');
  return (
    <EntityPicker<Cliente>
      open={open} onClose={onClose} title="Seleccionar cliente" singular="Cliente"
      rows={clientes} fields={fields}
      blank={() => ({ tipoDoc: 'DNI', numDoc: '', nombre: '', email: '', telefono: '', direccion: '', limiteCredito: 0 })}
      columns={[
        { header: 'Documento', render: (c) => `${c.tipoDoc} ${c.numDoc}` },
        { header: 'Cliente', render: (c) => <b>{c.nombre}</b> },
        { header: 'Teléfono', render: (c) => c.telefono },
      ]}
      validate={(v) => {
        if (v.tipoDoc === 'DNI' && !/^\d{8}$/.test(v.numDoc)) return 'El DNI debe tener 8 dígitos.';
        if (v.tipoDoc === 'RUC' && !/^\d{11}$/.test(v.numDoc)) return 'El RUC debe tener 11 dígitos.';
        if (getAll<Cliente>('clientes').some((c) => c.numDoc === v.numDoc && c.id !== v.id)) return 'Ya existe un cliente con ese documento.';
        return null;
      }}
      onSave={(v) => put<Cliente>('clientes', { ...v, id: v.id || uid(), limiteCredito: Number(v.limiteCredito) || 0 })}
      onDelete={(c) => {
        if (getAll<Venta>('ventas').some((v) => v.clienteId === c.id)) throw new Error('No se puede eliminar: el cliente tiene ventas registradas.');
        remove('clientes', c.id);
      }}
      onSelect={onSelect}
    />
  );
}
