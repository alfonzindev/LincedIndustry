import { FormEvent, useMemo, useState } from 'react';
import { Building2, Edit3, Plus, Trash2 } from 'lucide-react';
import { Badge, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Compra, InsumoProveedor, Proveedor } from '../../core/types';

type ProveedorDraft = Omit<Proveedor, 'id'> & { id?: string };
const blank = (): ProveedorDraft => ({ ruc: '', razonSocial: '', contacto: '', email: '', telefono: '', direccion: '' });

export default function ProveedoresPage() {
  const fb = useFeedback();
  const proveedores = useCollection<Proveedor>('proveedores');
  const compras = useCollection<Compra>('compras');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<ProveedorDraft | null>(null);
  const rows = useMemo(() => [...proveedores].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es')).filter((p) => matches([p.razonSocial, p.ruc, p.contacto, p.email, p.telefono], q)), [proveedores, q]);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const ruc = draft.ruc.trim();
    const name = draft.razonSocial.trim();
    if (!/^\d{11}$/.test(ruc)) return fb.err('El RUC del proveedor debe tener 11 dígitos.');
    if (!name) return fb.err('Ingresa la razón social del proveedor.');
    if (getAll<Proveedor>('proveedores').some((p) => p.ruc === ruc && p.id !== draft.id)) return fb.err('Ya existe un proveedor con ese RUC.');
    if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) return fb.err('Ingresa un correo válido.');
    const isEdit = Boolean(draft.id);
    const row: Proveedor = { ...draft, id: draft.id || uid(), ruc, razonSocial: name };
    put('proveedores', row);
    audit(isEdit ? 'Proveedor actualizado' : 'Proveedor creado', 'Proveedores', `${row.razonSocial} · RUC ${row.ruc}`);
    fb.ok(isEdit ? 'Proveedor actualizado correctamente.' : 'Proveedor registrado correctamente.');
    setDraft(null);
  };

  const del = async (p: Proveedor) => {
    if (compras.some((c) => c.proveedorId === p.id)) return fb.err('No se puede eliminar: el proveedor tiene compras asociadas. Conserva su historial o corrige sus datos.');
    if (getAll<InsumoProveedor>('insumo_proveedores').some((ip) => ip.proveedorId === p.id)) {
      return fb.err('No se puede eliminar: el proveedor tiene insumos o materiales asociados en su catálogo comercial.');
    }
    const ok = await fb.confirm({ title: 'Eliminar proveedor', message: 'El registro se quitará del catálogo de proveedores.', tone: 'danger', confirmText: 'Eliminar proveedor', details: [['Proveedor', p.razonSocial], ['RUC', p.ruc]] });
    if (!ok) return;
    remove('proveedores', p.id);
    audit('Proveedor eliminado', 'Proveedores', `${p.razonSocial} · ${p.ruc}`);
    fb.ok('Proveedor eliminado.');
  };

  return <>
    <PageHeader title="Proveedores" subtitle="Directorio de proveedores y datos para la gestión de compras" actions={<button className="btn btn-primary" onClick={() => setDraft(blank())}><Plus size={16} /> Nuevo proveedor</button>} />
    <div className="grid g3 stats-row">
      <Stat label="Proveedores registrados" value={String(proveedores.length)} note="Contrapartes disponibles para compras" />
      <Stat label="Con compras registradas" value={String(new Set(compras.map((c) => c.proveedorId)).size)} note="Proveedores con historial de operaciones" />
      <Stat label="Compras registradas" value={String(compras.length)} note="Incluye documentos anulados" accent />
    </div>
    <div className="panel">
      <div className="panel-h panel-h-wrap"><div><h3>Directorio de proveedores</h3><p className="panel-subtitle">Mantén la información de contacto antes de emitir órdenes o registrar compras.</p></div><Badge>{rows.length} registros</Badge></div>
      <div className="panel-b toolbar-row"><SearchBox value={q} onChange={setQ} placeholder="Buscar por razón social, RUC o contacto" /></div>
      <Table rows={rows} empty={<><b>{q ? 'No se encontraron coincidencias' : 'Todavía no hay proveedores'}</b>{q ? 'Prueba con otro criterio de búsqueda.' : 'Registra un proveedor aquí o impórtalo desde Configuración → Importar datos CSV.'}</>} columns={[
        { header: 'Proveedor', render: (p) => <div className="entity-cell"><div className="entity-avatar supplier"><Building2 size={16} /></div><div><b>{p.razonSocial}</b><span>{p.email || 'Sin correo registrado'}</span></div></div> },
        { header: 'RUC', render: (p) => <span className="doc-number">{p.ruc}</span> },
        { header: 'Contacto', render: (p) => p.contacto || '—' },
        { header: 'Teléfono', render: (p) => p.telefono || '—' },
        { header: 'Dirección', render: (p) => p.direccion || '—' },
        { header: 'Compras', align: 'r', render: (p) => String(compras.filter((c) => c.proveedorId === p.id).length) },
        { header: 'Acciones', align: 'r', render: (p) => <div className="row-actions"><button className="icon-btn" aria-label={`Editar ${p.razonSocial}`} title="Editar" onClick={() => setDraft({ ...p })}><Edit3 size={16} /></button><button className="icon-btn danger-icon" aria-label={`Eliminar ${p.razonSocial}`} title="Eliminar" onClick={() => void del(p)}><Trash2 size={16} /></button></div> },
      ]} />
    </div>
    <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Editar proveedor' : 'Registrar proveedor'} size="lg" footer={null}>
      {draft && <form onSubmit={save}>
        <div className="form-section-title"><span className="section-icon"><Building2 size={16} /></span><div><b>Identificación del proveedor</b><span>Información fiscal y comercial</span></div></div>
        <div className="form-grid">
          <Field label="RUC"><input autoFocus className="input" value={draft.ruc} maxLength={11} onChange={(e) => setDraft({ ...draft, ruc: e.target.value.replace(/\D/g, '') })} required /></Field>
          <Field label="Razón social"><input className="input" value={draft.razonSocial} onChange={(e) => setDraft({ ...draft, razonSocial: e.target.value })} required /></Field>
        </div>
        <div className="form-section-title space-top"><span className="section-icon"><Building2 size={16} /></span><div><b>Contacto y ubicación</b><span>Datos utilizados en órdenes y compras</span></div></div>
        <div className="form-grid">
          <Field label="Persona de contacto"><input className="input" value={draft.contacto} onChange={(e) => setDraft({ ...draft, contacto: e.target.value })} /></Field>
          <Field label="Correo electrónico"><input className="input" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
          <Field label="Teléfono"><input className="input" value={draft.telefono} onChange={(e) => setDraft({ ...draft, telefono: e.target.value })} /></Field>
          <Field label="Dirección"><input className="input" value={draft.direccion} onChange={(e) => setDraft({ ...draft, direccion: e.target.value })} /></Field>
        </div>
        <div className="modal-f form-footer"><button type="button" className="btn" onClick={() => setDraft(null)}>Cancelar</button><button type="submit" className="btn btn-primary">Guardar proveedor</button></div>
      </form>}
    </Modal>
  </>;
}
