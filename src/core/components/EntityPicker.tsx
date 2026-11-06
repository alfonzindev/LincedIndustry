import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFeedback } from '../ui/Feedback';
import { Column, SearchBox, Table, matches } from '../ui/Kit';
import { FieldDef, FormFields, faltante } from './FormFields';

interface Props<T extends { id: string }> {
  open: boolean; onClose: () => void; title: string; singular: string;
  rows: T[]; columns: Column<T>[]; fields: FieldDef[]; blank: () => Record<string, any>;
  validate?: (v: any) => string | null;
  onSave: (v: any) => T; onDelete: (r: T) => void | Promise<void>; onSelect: (r: T) => void;
}

/**
 * Ventana de seleccion (no es un <select>): lista con buscador, seleccionar,
 * crear, editar y eliminar registros sin salir de la operacion.
 */
export function EntityPicker<T extends { id: string }>(p: Props<T>) {
  const fb = useFeedback();
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Record<string, any> | null>(null);
  useEffect(() => { if (p.open) { setQ(''); setForm(null); } }, [p.open]);

  const save = () => {
    const e = faltante(p.fields, form!) ?? p.validate?.(form) ?? null;
    if (e) return fb.err(e);
    const saved = p.onSave(form);
    fb.ok(`${p.singular} guardado.`);
    setForm(null);
    p.onSelect(saved);
  };
  const del = async (r: T) => {
    if (await fb.confirm({ title: `Eliminar ${p.singular.toLowerCase()}`, message: 'Se quitará del catálogo del sistema. Esta acción no se puede deshacer.', tone: 'danger', confirmText: 'Eliminar' })) {
      try { await p.onDelete(r); fb.ok(`${p.singular} eliminado.`); } catch (e: any) { fb.err(e.message); }
    }
  };

  const cols: Column<T>[] = [
    ...p.columns,
    { header: '', align: 'r', render: (r) => (
      <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
        <button className="btn btn-primary btn-sm" onClick={() => p.onSelect(r)}>Seleccionar</button>
        <button className="icon-btn" aria-label="Editar" onClick={() => setForm({ ...r })}><Pencil size={16} /></button>
        <button className="icon-btn" aria-label="Eliminar" onClick={() => del(r)}><Trash2 size={16} /></button>
      </div>
    ) },
  ];

  return (
    <Modal open={p.open} onClose={p.onClose} size="lg"
      title={form ? (form.id ? `Editar ${p.singular.toLowerCase()}` : `Nuevo ${p.singular.toLowerCase()}`) : p.title}
      footer={form ? <><button className="btn" onClick={() => setForm(null)}>Volver a la lista</button><button className="btn btn-primary" onClick={save}>Guardar y seleccionar</button></> : undefined}>
      {form ? <FormFields fields={p.fields} value={form} onChange={setForm} /> : (
        <>
          <div className="toolbar">
            <SearchBox value={q} onChange={setQ} />
            <button className="btn btn-brass" style={{ marginLeft: 'auto' }} onClick={() => setForm(p.blank())}><Plus size={16} /> Nuevo {p.singular.toLowerCase()}</button>
          </div>
          <Table columns={cols} rows={p.rows.filter((r) => matches(r, q))}
            empty={<><b>No hay registros</b>Crea uno nuevo o importa un CSV desde Configuración.</>} />
        </>
      )}
    </Modal>
  );
}
