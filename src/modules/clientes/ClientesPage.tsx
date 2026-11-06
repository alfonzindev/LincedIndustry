import { FormEvent, useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, Users } from 'lucide-react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from '../../core/firebase';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';
import { Badge, Field, PageHeader, SearchBox, Stat, Table, matches } from '../../core/ui/Kit';
import { Modal } from '../../core/ui/Modal';
import { useFeedback } from '../../core/ui/Feedback';
import { audit, getAll, put, remove, uid, useCollection } from '../../core/store';
import type { Cliente, Venta } from '../../core/types';
import { money } from '../../core/format';

type ClienteDraft = Omit<Cliente, 'id'> & { id?: string };
const blank = (): ClienteDraft => ({ tipoDoc: 'DNI', numDoc: '', nombre: '', email: '', telefono: '', direccion: '', limiteCredito: 0 });

export default function ClientesPage() {
  const fb = useFeedback();
  const clientes = useCollection<Cliente>('clientes');
  const ventas = useCollection<Venta>('ventas');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<ClienteDraft | null>(null);

  const rows = useMemo(() => [...clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).filter((c) => matches([c.nombre, c.numDoc, c.email, c.telefono, c.direccion], q)), [clientes, q]);
  const creditoTotal = clientes.reduce((s, c) => s + (Number(c.limiteCredito) || 0), 0);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const numDocLimpio = draft.numDoc.trim();
    const name = draft.nombre.trim();
    if (!name || !numDocLimpio) return fb.err('Completa el nombre y el número de documento.');
    if (draft.tipoDoc === 'DNI' && !/^\d{8}$/.test(numDocLimpio)) return fb.err('El DNI debe tener 8 dígitos.');
    if (draft.tipoDoc === 'RUC' && !/^\d{11}$/.test(numDocLimpio)) return fb.err('El RUC debe tener 11 dígitos.');
    if (draft.tipoDoc === 'CE' && !/^[a-zA-Z0-9-]{5,15}$/.test(numDocLimpio)) return fb.err('Revisa el número de carné de extranjería.');
    if (getAll<Cliente>('clientes').some((c) => c.numDoc === numDocLimpio && c.id !== draft.id)) return fb.err('Ya existe un cliente con ese documento.');
    if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) return fb.err('Ingresa un correo válido.');
    if (Number(draft.limiteCredito) < 0) return fb.err('El límite de crédito no puede ser negativo.');
    const isEdit = Boolean(draft.id);
    const prev = draft.id ? getAll<Cliente>('clientes').find((c) => c.id === draft.id) : undefined;
    const row: Cliente = {
      ...draft,
      id: draft.id || uid(),
      numDoc: numDocLimpio,
      nombre: name,
      limiteCredito: Number(draft.limiteCredito) || 0,
      lat: prev?.lat,
      lng: prev?.lng,
      coordenadas: prev?.coordenadas,
      estadoGeoloc: prev?.estadoGeoloc,
    };
    put('clientes', row);

    if (firebaseEnabled && db && auth?.currentUser) {
      setDoc(
        doc(db, 'clientes', row.id),
        limpiarParaFirestore({
          ...row,
          actualizadoEn: new Date().toISOString(),
          actualizadoPor: auth.currentUser.email || auth.currentUser.uid,
        }),
        { merge: true }
      ).catch((err) => {
        console.warn('[ClientesPage] No se pudo sincronizar cliente individual con Firestore:', err);
      });
    }

    audit(isEdit ? 'Cliente actualizado' : 'Cliente creado', 'Clientes', `${row.nombre} · ${row.tipoDoc} ${row.numDoc}`);
    fb.ok(isEdit ? 'Cliente actualizado correctamente.' : 'Cliente registrado correctamente.');
    setDraft(null);
  };

  const del = async (c: Cliente) => {
    if (ventas.some((v) => v.clienteId === c.id)) return fb.err('No se puede eliminar: el cliente tiene ventas asociadas. Puedes conservar su historial o corregir sus datos.');
    const ok = await fb.confirm({ title: 'Eliminar cliente', tone: 'danger', confirmText: 'Eliminar cliente', message: 'El registro se quitará del catálogo de clientes.', details: [['Cliente', c.nombre], ['Documento', `${c.tipoDoc} ${c.numDoc}`]] });
    if (!ok) return;
    remove('clientes', c.id);
    if (firebaseEnabled && db && auth?.currentUser) {
      deleteDoc(doc(db, 'clientes', c.id)).catch((err) => {
        console.warn('[ClientesPage] No se pudo eliminar cliente de Firestore:', err);
      });
    }
    audit('Cliente eliminado', 'Clientes', `${c.nombre} · ${c.numDoc}`);
    fb.ok('Cliente eliminado.');
  };

  return <>
    <PageHeader title="Clientes" subtitle="Maestro de clientes, datos de contacto y condiciones comerciales" actions={<button className="btn btn-primary" onClick={() => setDraft(blank())}><Plus size={16} /> Nuevo cliente</button>} />
    <div className="grid g3 stats-row">
      <Stat label="Clientes registrados" value={String(clientes.length)} note="Registros disponibles para operaciones" />
      <Stat label="Clientes con RUC" value={String(clientes.filter((c) => c.tipoDoc === 'RUC').length)} note="Habilitados para facturas internas" />
      <Stat label="Límites de crédito configurados" value={money(creditoTotal)} note="Suma de límites indicados en el catálogo" accent />
    </div>
    <div className="panel">
      <div className="panel-h panel-h-wrap"><div><h3>Directorio de clientes</h3><p className="panel-subtitle">Selecciona un registro para editar sus datos o revisa su documento.</p></div><Badge>{rows.length} registros</Badge></div>
      <div className="panel-b toolbar-row"><SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre, documento, correo o teléfono" /></div>
      <Table rows={rows} empty={<><b>{q ? 'No se encontraron coincidencias' : 'Todavía no hay clientes'}</b>{q ? 'Prueba con otro criterio de búsqueda.' : 'Registra un cliente aquí o impórtalo desde Configuración → Importar datos CSV.'}</>} columns={[
        { header: 'Cliente', render: (c) => <div className="entity-cell"><div className="entity-avatar"><Users size={16} /></div><div><b>{c.nombre}</b><span>{c.email || 'Sin correo registrado'}</span></div></div> },
        { header: 'Documento', render: (c) => <div><Badge tone={c.tipoDoc === 'RUC' ? 'navy' : undefined}>{c.tipoDoc}</Badge><span className="doc-number">{c.numDoc}</span></div> },
        { header: 'Teléfono', render: (c) => c.telefono || '—' },
        { header: 'Dirección', render: (c) => c.direccion || '—' },
        { header: 'Límite de crédito', align: 'r', render: (c) => c.limiteCredito > 0 ? money(c.limiteCredito) : <span className="hint">No definido</span> },
        { header: 'Ventas', align: 'r', render: (c) => String(ventas.filter((v) => v.clienteId === c.id).length) },
        { header: 'Acciones', align: 'r', render: (c) => <div className="row-actions"><button className="icon-btn" aria-label={`Editar ${c.nombre}`} title="Editar" onClick={() => setDraft({ ...c })}><Edit3 size={16} /></button><button className="icon-btn danger-icon" aria-label={`Eliminar ${c.nombre}`} title="Eliminar" onClick={() => void del(c)}><Trash2 size={16} /></button></div> },
      ]} />
    </div>
    <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Editar cliente' : 'Registrar cliente'} size="lg" footer={null}>
      {draft && <form onSubmit={save}>
        <div className="form-section-title"><span className="section-icon"><Users size={16} /></span><div><b>Datos de identificación</b><span>Información principal del cliente</span></div></div>
        <div className="form-grid">
          <Field label="Tipo de documento"><select className="select" value={draft.tipoDoc} onChange={(e) => setDraft({ ...draft, tipoDoc: e.target.value as Cliente['tipoDoc'] })}><option value="DNI">DNI</option><option value="RUC">RUC</option><option value="CE">Carné de extranjería</option></select></Field>
          <Field label="Número de documento"><input autoFocus className="input" value={draft.numDoc} maxLength={15} onChange={(e) => setDraft({ ...draft, numDoc: e.target.value.trim() })} required /></Field>
          <Field label="Nombre o razón social" span><input className="input" value={draft.nombre} onChange={(e) => setDraft({ ...draft, nombre: e.target.value })} required /></Field>
        </div>
        <div className="form-section-title space-top"><span className="section-icon"><Search size={16} /></span><div><b>Contacto y condiciones</b><span>Se mostrarán en las operaciones de venta</span></div></div>
        <div className="form-grid">
          <Field label="Correo electrónico"><input className="input" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
          <Field label="Teléfono"><input className="input" value={draft.telefono} onChange={(e) => setDraft({ ...draft, telefono: e.target.value })} /></Field>
          <Field label="Dirección" span><input className="input" value={draft.direccion} onChange={(e) => setDraft({ ...draft, direccion: e.target.value })} /></Field>
          <Field label="Límite de crédito (S/)" ><input className="input" type="number" min="0" step="0.01" value={draft.limiteCredito} onChange={(e) => setDraft({ ...draft, limiteCredito: Number(e.target.value) })} /></Field>
        </div>
        <div className="modal-f form-footer"><button type="button" className="btn" onClick={() => setDraft(null)}>Cancelar</button><button type="submit" className="btn btn-primary">Guardar cliente</button></div>
      </form>}
    </Modal>
  </>;
}
