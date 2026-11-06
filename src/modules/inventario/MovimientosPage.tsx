import { useState } from 'react';
import { Truck } from 'lucide-react';
import { Field, PageHeader, Table, Badge } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { ProductPicker } from '../../core/components/ProductPicker';
import { useCollection } from '../../core/store';
import { useAuth } from '../../core/auth';
import type { Almacen, EnvioDespacho, Kardex, Producto } from '../../core/types';
import { fmtDateTime, num } from '../../core/format';
import { ajustar, stockDe, transferir } from './inventario.service';
import { normalizarEstadoEnvio } from '../logistica/envios.service';

type Tipo = 'ingreso' | 'salida' | 'transferencia';

export default function MovimientosPage() {
  const fb = useFeedback();
  const { user, perfil } = useAuth();
  const almacenes = useCollection<Almacen>('almacenes');
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');
  const envios = useCollection<EnvioDespacho>('envios_despacho' as any);
  const [tipo, setTipo] = useState<Tipo>('ingreso');
  const [prodId, setProdId] = useState('');
  const [origen, setOrigen] = useState('');
  const [destino, setDestino] = useState('');
  const [cant, setCant] = useState(1);
  const [motivo, setMotivo] = useState('');
  const [generarEnvio, setGenerarEnvio] = useState(true);
  const [pick, setPick] = useState(false);
  const prod = productos.find((p) => p.id === prodId);
  const alm = origen || almacenes[0]?.id || '';
  const nombreAlm = (id: string) => almacenes.find((a) => a.id === id)?.nombre ?? '—';

  const registrar = async () => {
    if (!prod) return fb.err('Selecciona un producto.');
    if (!motivo.trim()) return fb.err('Indica el motivo del movimiento.');
    if (!(cant > 0)) return fb.err('La cantidad debe ser mayor a cero.');
    if (tipo === 'transferencia' && (!destino || destino === alm)) return fb.err('Elige un almacén de destino distinto al de origen.');
    const ok = await fb.confirm({
      title: tipo === 'transferencia' ? 'Confirmar transferencia' : 'Confirmar ajuste de inventario',
      message: 'El movimiento quedará registrado en el kardex y no se puede editar.',
      details: [
        ['Producto', prod.nombre],
        ['Cantidad', num(cant)],
        ['Almacén', tipo === 'transferencia' ? `${nombreAlm(alm)} → ${nombreAlm(destino)}` : nombreAlm(alm)],
        ['Stock actual', num(stockDe(kardex, prod.id, alm))],
        ['Despacho Logístico', tipo === 'transferencia' ? (generarEnvio ? 'Generar solicitud en Torre de Control' : 'Sin orden de transporte') : 'No aplica'],
      ],
    });
    if (!ok) return;
    try {
      if (tipo === 'transferencia') {
        const res = transferir(prod.id, alm, destino, cant, motivo, {
          generarSolicitudLogistica: generarEnvio,
          usuarioActual: { uid: user || 'usuario-erp', nombre: perfil?.nombre, email: perfil?.email },
        });
        fb.ok(`Transferencia ${res.doc} registrada en el kardex.${generarEnvio ? ' Solicitud logística creada en Torre de Control.' : ''}`);
      } else {
        ajustar(prod.id, alm, tipo === 'ingreso' ? 'entrada' : 'salida', cant, motivo);
        fb.ok('Movimiento registrado en el kardex.');
      }
      setProdId(''); setMotivo(''); setCant(1);
    } catch (e: any) { fb.err(e.message); }
  };

  const hist = [...kardex].filter((k) => /^(Ajuste|Transferencia)/.test(k.motivo)).reverse().slice(0, 30);
  return (
    <>
      <PageHeader title="Ajustes y transferencias" subtitle="Correcciones de stock y movimientos entre almacenes" />
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-h"><h3>Nuevo movimiento</h3></div>
        <div className="panel-b">
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
            <Field label="Tipo"><select className="select" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}>
              <option value="ingreso">Ajuste de ingreso</option><option value="salida">Ajuste de salida</option><option value="transferencia">Transferencia entre almacenes</option></select></Field>
            <Field label="Producto"><button className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => setPick(true)}>{prod ? prod.nombre : 'Seleccionar producto'}</button></Field>
            <Field label="Cantidad"><input className="input" type="number" min={1} value={cant} onChange={(e) => setCant(Number(e.target.value))} /></Field>
            <Field label={tipo === 'transferencia' ? 'Almacén de origen' : 'Almacén'}><select className="select" value={alm} onChange={(e) => setOrigen(e.target.value)}>{almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></Field>
            {tipo === 'transferencia' && <Field label="Almacén de destino"><select className="select" value={destino} onChange={(e) => setDestino(e.target.value)}><option value="">Seleccionar…</option>{almacenes.filter((a) => a.id !== alm).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></Field>}
            <Field label="Motivo"><input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Merma, conteo físico, reposición…" /></Field>
            {tipo === 'transferencia' && (
              <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 10 }}>
                <Truck size={16} color="#2563eb" />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#0f172a' }}>
                  <input
                    type="checkbox"
                    checked={generarEnvio}
                    onChange={(e) => setGenerarEnvio(e.target.checked)}
                  />
                  <span>Generar solicitud de transporte logístico entre almacenes en Torre de Control</span>
                </label>
              </div>
            )}
          </div>
          <div style={{ marginTop: 16 }}><button className="btn btn-primary" onClick={registrar}>Registrar movimiento</button></div>
        </div>
      </div>
      <div className="panel"><div className="panel-h"><h3>Últimos movimientos manuales</h3></div>
        <Table rows={hist} empty={<><b>Sin movimientos manuales</b></>}
          columns={[
            { header: 'Fecha', render: (k) => fmtDateTime(k.fecha) },
            { header: 'Producto', render: (k) => productos.find((p) => p.id === k.productoId)?.nombre ?? '—' },
            { header: 'Almacén', render: (k) => nombreAlm(k.almacenId) },
            { header: 'Tipo', render: (k) => <Badge tone={k.tipo === 'entrada' ? 'ok' : 'warn'}>{k.tipo === 'entrada' ? 'Entrada' : 'Salida'}</Badge> },
            { header: 'Motivo', render: (k) => k.motivo },
            { header: 'Cantidad', align: 'r', render: (k) => num(k.cantidad) },
            {
              header: 'Logística',
              render: (k) => {
                if (!k.documento?.startsWith('TRF-')) return <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>;
                const envio = envios.find((e) => e.tipoOrigen === 'transferencia' && e.referenciaOrigenId === k.documento);
                if (!envio) return <span style={{ color: '#94a3b8', fontSize: 12 }}>Sin orden</span>;
                const st = normalizarEstadoEnvio(envio.estado);
                if (st === 'pendiente') return <Badge tone="warn">Pendiente</Badge>;
                if (st === 'preparado') return <Badge tone="navy">Preparado</Badge>;
                if (st === 'en_transito') return <Badge tone="navy">En ruta</Badge>;
                if (st === 'entregado') return <Badge tone="ok">Entregado</Badge>;
                return <Badge tone="bad">Cancelado</Badge>;
              },
            },
          ]} /></div>
      <ProductPicker open={pick} onClose={() => setPick(false)} modo="inventario" almacenId={alm} onPick={(p) => { setProdId(p.id); setPick(false); }} />
    </>
  );
}
