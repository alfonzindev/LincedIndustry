import { ReactNode } from 'react';
import { Search } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="page-h">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

export interface Column<T> { header: string; render: (r: T) => ReactNode; align?: 'r' | 'c' }

export function Table<T extends { id: string }>({ columns, rows, empty }: { columns: Column<T>[]; rows: T[]; empty?: ReactNode }) {
  if (rows.length === 0) return <div className="empty">{empty ?? <b>Sin registros</b>}</div>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead><tr>{columns.map((c) => <th key={c.header} className={c.align}>{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>{columns.map((c) => <td key={c.header} className={c.align}>{c.render(r)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({ label, children, span }: { label: string; children: ReactNode; span?: boolean }) {
  return <div className={`field ${span ? 'span2' : ''}`}><label>{label}</label>{children}</div>;
}

export const Badge = ({ tone, children }: { tone?: 'ok' | 'warn' | 'bad' | 'navy'; children: ReactNode }) =>
  <span className={`badge ${tone ?? ''}`}>{children}</span>;

export function Stat({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return <div className={`panel stat ${accent ? 'accent' : ''}`}><div className="l">{label}</div><div className="v">{value}</div>{note && <div className="n">{note}</div>}</div>;
}

export function SearchBox({ value, onChange, placeholder = 'Buscar…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="search">
      <Search size={16} />
      <input className="input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-label={placeholder} />
    </div>
  );
}

export const matches = (obj: unknown, q: string) => !q.trim() || JSON.stringify(obj).toLowerCase().includes(q.trim().toLowerCase());
