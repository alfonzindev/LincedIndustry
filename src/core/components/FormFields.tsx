import { Field } from '../ui/Kit';

export interface FieldDef {
  key: string; label: string; type?: 'text' | 'number' | 'email' | 'select'; options?: string[]; required?: boolean; span?: boolean; step?: string;
}

export function FormFields({ fields, value, onChange }: { fields: FieldDef[]; value: Record<string, any>; onChange: (v: Record<string, any>) => void }) {
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  return (
    <div className="form-grid">
      {fields.map((f) => (
        <Field key={f.key} label={f.label + (f.required ? ' *' : '')} span={f.span}>
          {f.type === 'select' ? (
            <select className="select" value={value[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
              {f.options!.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : (
            <input
              className="input" type={f.type ?? 'text'} step={f.type === 'number' ? f.step ?? '0.01' : undefined} min={f.type === 'number' ? 0 : undefined}
              value={value[f.key] ?? ''}
              onChange={(e) => set(f.key, f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)}
            />
          )}
        </Field>
      ))}
    </div>
  );
}

/** Devuelve el mensaje de error si falta algun campo obligatorio. */
export function faltante(fields: FieldDef[], v: Record<string, any>): string | null {
  const f = fields.find((x) => x.required && (v[x.key] === '' || v[x.key] === undefined || v[x.key] === null));
  return f ? `Completa el campo «${f.label}».` : null;
}
