import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { useFeedback } from '../ui/Feedback';
import { FieldDef, FormFields, faltante } from './FormFields';

interface Props<T> {
  open: boolean; onClose: () => void; title: string; fields: FieldDef[]; initial: T;
  validate?: (v: any) => string | null; onSave: (v: any) => void;
}

export function FormModal<T extends Record<string, any>>({ open, onClose, title, fields, initial, validate, onSave }: Props<T>) {
  const [v, setV] = useState<Record<string, any>>(initial);
  const fb = useFeedback();
  useEffect(() => { if (open) setV(initial); }, [open, initial]);
  const submit = () => {
    const e = faltante(fields, v) ?? validate?.(v) ?? null;
    if (e) return fb.err(e);
    onSave(v);
  };
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={submit}>Guardar</button></>}>
      <FormFields fields={fields} value={v} onChange={setV} />
    </Modal>
  );
}
