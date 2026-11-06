import { useState } from 'react';
import { Field, PageHeader, Table } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import { reportePDFBlob } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';
import { REPORTES } from './reportes.defs';

export default function ReportesPage() {
  // Se suscribe a los datos para refrescar la vista previa en tiempo real
  useCollection('ventas');
  useCollection('compras');
  useCollection('kardex');
  useCollection('pagos');
  useCollection('productos');
  const [id, setId] = useState(REPORTES[0].id);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const def = REPORTES.find((r) => r.id === id)!;
  const data = def.build(from, to);
  const preview = data.filas.slice(0, 12).map((f, i) => ({ id: String(i), f }));

  return (
    <>
      <PageHeader title="Reportes" subtitle="Informes de ventas, compras y existencias de LincedIndustry" />
      <div className="grid" style={{ gridTemplateColumns: '300px 1fr', alignItems: 'start' }}>
        <div className="panel">{REPORTES.map((r) => (
          <button key={r.id} onClick={() => setId(r.id)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 16px', border: 0, borderLeft: `3px solid ${r.id === id ? 'var(--brass)' : 'transparent'}`, borderBottom: '1px solid var(--line)', background: r.id === id ? 'var(--brass-soft)' : '#fff' }}>
            <b>{r.titulo}</b><div className="hint">{r.descripcion}</div>
          </button>))}</div>
        <div className="panel">
          <div className="panel-h"><h3>{def.titulo}</h3>
            <PdfPreviewButton className="btn btn-primary" title={data.titulo} filename={data.archivo} label="Vista previa PDF" disabled={!data.filas.length} makePdf={() => reportePDFBlob(data)} /></div>
          {def.usaFechas && <div className="panel-b form-grid"><Field label="Desde"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="Hasta"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field></div>}
          {data.resumen && <div className="panel-b" style={{ display: 'flex', gap: 32, flexWrap: 'wrap', background: 'var(--brass-soft)' }}>{data.resumen.map(([k, v]) => <div key={k}><div className="hint">{k}</div><b style={{ fontSize: 18 }}>{v}</b></div>)}</div>}
          <Table rows={preview} empty={<><b>Sin datos para este reporte</b>Registra operaciones o ajusta el periodo.</>}
            columns={data.columnas.map((h, i) => ({ header: h, align: data.derecha?.includes(i) ? ('r' as const) : undefined, render: (r: { f: (string | number)[] }) => r.f[i] }))} />
          {data.filas.length > 12 && <div className="panel-b hint">Vista previa de 12 de {data.filas.length} filas. El PDF incluye todas.</div>}
        </div>
      </div>
    </>
  );
}
