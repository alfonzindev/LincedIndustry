import { FormEvent, useMemo, useState } from 'react';
import { Archive, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { DocumentoEmpresa, EstadoDocumentoEmpresa, TipoDocumentoEmpresa } from '../../core/types';
import { reportePDFBlob } from '../../core/pdf';
import type { ReporteData } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';

const tipos: TipoDocumentoEmpresa[] = ['Contrato', 'Orden de compra', 'Guía interna', 'Acta', 'Otro'];
const estados: EstadoDocumentoEmpresa[] = ['Vigente', 'Pendiente', 'Archivado'];
type Draft = Omit<DocumentoEmpresa, 'id' | 'codigo'> & { id?: string; codigo?: string };
const blank = (): Draft => ({ tipo: 'Contrato', titulo: '', fecha: new Date().toISOString().slice(0, 10), referencia: '', contraparte: '', estado: 'Vigente', observaciones: '' });

const estadoTone = (estado: EstadoDocumentoEmpresa): 'ok' | 'warn' | undefined => estado === 'Vigente' ? 'ok' : estado === 'Pendiente' ? 'warn' : undefined;
const fechaLegible = (value: string) => { const [y, m, d] = value.split('-'); return y && m && d ? `${d}/${m}/${y}` : value; };

export default function DocumentosPage() {
  const fb = useFeedback();
  const docs = useCollection<DocumentoEmpresa>('documentos');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const rows = useMemo(() => [...docs].sort((a, b) => b.fecha.localeCompare(a.fecha)).filter((d) => matches([d.codigo, d.tipo, d.titulo, d.fecha, d.referencia, d.contraparte, d.estado, d.observaciones], q)), [docs, q]);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.titulo.trim()) return fb.err('Ingresa el título del documento.');
    if (!draft.fecha) return fb.err('Selecciona la fecha del documento.');
    const isEdit = Boolean(draft.id);
    const nextSeq = docs.reduce((max, d) => {
      const num = Number(d.codigo.replace(/\D/g, '')) || 0;
      return Math.max(max, num);
    }, 0) + 1;
    const row: DocumentoEmpresa = {
      id: draft.id || uid(),
      codigo: draft.codigo || `DOC-${String(nextSeq).padStart(6, '0')}`,
      tipo: draft.tipo,
      titulo: draft.titulo.trim(),
      fecha: draft.fecha,
      referencia: draft.referencia.trim(),
      contraparte: draft.contraparte.trim(),
      estado: draft.estado,
      observaciones: draft.observaciones.trim(),
    };
    put('documentos', row);
    audit(isEdit ? 'Documento actualizado' : 'Documento registrado', 'Documentos', `${row.codigo} · ${row.titulo}`);
    fb.ok(isEdit ? 'Documento actualizado correctamente.' : 'Documento registrado correctamente.');
    setDraft(null);
  };

  const del = async (d: DocumentoEmpresa) => {
    const ok = await fb.confirm({ title: 'Eliminar registro documental', message: 'Se eliminará la ficha y sus metadatos del registro de documentos.', tone: 'danger', confirmText: 'Eliminar registro', details: [['Código', d.codigo], ['Documento', d.titulo]] });
    if (!ok) return;
    remove('documentos', d.id);
    audit('Documento eliminado', 'Documentos', `${d.codigo} · ${d.titulo}`);
    fb.ok('Registro documental eliminado.');
  };

  const reporteDocumental: ReporteData = {
    titulo: 'REGISTRO DOCUMENTAL',
    subtitulo: 'Control de documentos empresariales',
    columnas: ['Código', 'Tipo', 'Título', 'Fecha', 'Referencia', 'Contraparte', 'Estado'],
    filas: rows.map((d) => [d.codigo, d.tipo, d.titulo, fechaLegible(d.fecha), d.referencia || '—', d.contraparte || '—', d.estado]),
    resumen: [['Documentos', String(rows.length)], ['Vigentes', String(rows.filter((d) => d.estado === 'Vigente').length)], ['Pendientes', String(rows.filter((d) => d.estado === 'Pendiente').length)]],
    archivo: 'registro-documental.pdf', horizontal: true,
  };

  return <>
    <PageHeader title="Documentos" subtitle="Control de órdenes, contratos, guías y registros empresariales" actions={<><PdfPreviewButton title="Registro documental" filename={reporteDocumental.archivo} label="Vista previa PDF" disabled={!rows.length} makePdf={() => reportePDFBlob(reporteDocumental)} /><button className="btn btn-primary" onClick={() => setDraft(blank())}><Plus size={16} /> Nuevo documento</button></>} />
    <div className="grid g3 stats-row">
      <Stat label="Documentos registrados" value={String(docs.length)} note="Metadatos disponibles para consulta" />
      <Stat label="Vigentes" value={String(docs.filter((d) => d.estado === 'Vigente').length)} note="Documentos en uso" accent />
      <Stat label="Pendientes" value={String(docs.filter((d) => d.estado === 'Pendiente').length)} note="Requieren seguimiento" />
    </div>
    <div className="panel">
      <div className="panel-h panel-h-wrap"><div><h3>Registro documental</h3><p className="panel-subtitle">Mantén una referencia centralizada de los documentos de la empresa.</p></div><Badge>{rows.length} registros</Badge></div>
      <div className="panel-b toolbar-row"><SearchBox value={q} onChange={setQ} placeholder="Buscar por código, título, contraparte o referencia" /></div>
      <Table rows={rows} empty={<><b>{q ? 'No se encontraron coincidencias' : 'No hay documentos registrados'}</b>{q ? 'Prueba con otro criterio de búsqueda.' : 'Registra contratos, órdenes, guías u otros documentos empresariales.'}</>} columns={[
        { header: 'Documento', render: (d) => <div className="entity-cell"><div className="entity-avatar"><FileText size={16} /></div><div><b>{d.titulo}</b><span>{d.codigo} · {d.tipo}</span></div></div> },
        { header: 'Fecha', render: (d) => fechaLegible(d.fecha) },
        { header: 'Referencia / ubicación', render: (d) => d.referencia || '—' },
        { header: 'Contraparte', render: (d) => d.contraparte || '—' },
        { header: 'Estado', render: (d) => <Badge tone={estadoTone(d.estado)}>{d.estado}</Badge> },
        { header: 'Acciones', align: 'r', render: (d) => <div className="row-actions"><button className="icon-btn" aria-label={`Editar ${d.codigo}`} title="Editar" onClick={() => setDraft({ ...d })}><Pencil size={16} /></button><button className="icon-btn danger-icon" aria-label={`Eliminar ${d.codigo}`} title="Eliminar" onClick={() => void del(d)}><Trash2 size={16} /></button></div> },
      ]} />
    </div>
    <div className="storage-note" style={{ marginTop: 14 }}><Archive size={15} /><span>Este módulo administra metadatos y referencias documentales. En esta versión, los archivos adjuntos se conservan en la ubicación indicada y no se cargan al navegador.</span></div>

    <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Editar documento' : 'Registrar documento'} size="lg" footer={null}>
      {draft && <form onSubmit={save}>
        <div className="form-grid">
          <Field label="Tipo de documento"><select className="select" value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as TipoDocumentoEmpresa })}>{tipos.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Fecha del documento"><input className="input" type="date" value={draft.fecha} onChange={(e) => setDraft({ ...draft, fecha: e.target.value })} required /></Field>
          <Field label="Título o descripción" span><input className="input" value={draft.titulo} onChange={(e) => setDraft({ ...draft, titulo: e.target.value })} required autoFocus placeholder="Ej. Contrato de suministro de equipos" /></Field>
          <Field label="Referencia o ubicación"><input className="input" value={draft.referencia} onChange={(e) => setDraft({ ...draft, referencia: e.target.value })} placeholder="Ej. COM-2026-015 / carpeta compartida" /></Field>
          <Field label="Cliente, proveedor u otra contraparte"><input className="input" value={draft.contraparte} onChange={(e) => setDraft({ ...draft, contraparte: e.target.value })} /></Field>
          <Field label="Estado"><select className="select" value={draft.estado} onChange={(e) => setDraft({ ...draft, estado: e.target.value as EstadoDocumentoEmpresa })}>{estados.map((e) => <option key={e}>{e}</option>)}</select></Field>
          <Field label="Observaciones" span><textarea className="input" value={draft.observaciones} onChange={(e) => setDraft({ ...draft, observaciones: e.target.value })} rows={3} placeholder="Notas para seguimiento interno" /></Field>
        </div>
        <p className="hint">Al guardar se genera un código documental correlativo y una entrada en auditoría.</p>
        <div className="modal-f form-footer"><button type="button" className="btn" onClick={() => setDraft(null)}>Cancelar</button><button type="submit" className="btn btn-primary">Guardar documento</button></div>
      </form>}
    </Modal>
  </>;
}
