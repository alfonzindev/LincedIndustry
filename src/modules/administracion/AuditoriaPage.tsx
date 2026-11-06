import { useState } from 'react';
import { PageHeader, SearchBox, Table, matches } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Auditoria } from '../../core/types';
import { fmtDateTime } from '../../core/format';

export default function AuditoriaPage() {
  const log = useCollection<Auditoria>('auditoria');
  const [q, setQ] = useState('');
  return (
    <>
      <PageHeader title="Auditoría" subtitle="Registro de operaciones críticas: quién, qué, cuándo" />
      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 0 }}><div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por usuario, acción o módulo" /></div></div>
        <Table rows={[...log].reverse().filter((l) => matches(l, q)).slice(0, 300)} empty={<><b>Sin registros</b></>}
          columns={[
            { header: 'Fecha', render: (l) => fmtDateTime(l.fecha) }, { header: 'Usuario', render: (l) => l.usuario },
            { header: 'Módulo', render: (l) => l.modulo }, { header: 'Acción', render: (l) => <b>{l.accion}</b> }, { header: 'Detalle', render: (l) => l.detalle },
          ]} />
      </div>
    </>
  );
}
