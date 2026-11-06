import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Database,
  Filter,
  HardDrive,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { Badge } from '../../core/ui/Kit';
import type { DestinoImportacion, Resultado } from './csv.service';
import { auth } from '../../core/firebase';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  resultado: Resultado | null;
  onConfirm: (destino: DestinoImportacion) => Promise<void>;
  busy?: boolean;
}

export function VistaPreviaImportacionModal({
  open,
  onClose,
  title,
  resultado,
  onConfirm,
  busy,
}: Props) {
  const [q, setQ] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'nuevos' | 'actualizados' | 'errores'>('todos');
  const [destino, setDestino] = useState<DestinoImportacion>(resultado?.destino ?? 'firestore');

  // Mantener sincronizado el destino interno si cambia el resultado
  const destinoActual = destino;

  const filas = resultado?.filasPreview ?? [];
  const columnas = resultado?.columnas ?? [];

  const filtradas = useMemo(() => {
    return filas.filter((f) => {
      if (filtroEstado === 'nuevos' && f.estado !== 'nuevo') return false;
      if (filtroEstado === 'actualizados' && f.estado !== 'actualizado') return false;
      if (filtroEstado === 'errores' && f.estado !== 'error') return false;

      if (!q.trim()) return true;
      const term = q.toLowerCase();
      return (
        Object.values(f.datos).some((val) => val?.toLowerCase().includes(term)) ||
        f.errorDetalle?.toLowerCase().includes(term) ||
        String(f.indice).includes(term)
      );
    });
  }, [filas, filtroEstado, q]);

  if (!resultado) return null;

  const totalFilas = filas.length;
  const cantNuevos = resultado.nuevos;
  const cantActualizados = resultado.actualizados;
  const cantErrores = resultado.errores.length;
  const totalValidos = cantNuevos + cantActualizados;

  const usuarioAutenticado = Boolean(auth?.currentUser);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Previsualización dinámica de importación: ${title}`}
      footer={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {totalValidos > 0 ? (
              <span>
                Listo para procesar <b>{totalValidos}</b> fila(s) válida(s) hacia{' '}
                <b style={{ color: destinoActual === 'firestore' ? '#1e40af' : '#047857' }}>
                  {destinoActual === 'firestore' ? 'Cloud Firestore y Local' : 'Almacenamiento Local'}
                </b>.
                {cantErrores > 0 && <span style={{ color: '#dc2626', marginLeft: 6 }}>({cantErrores} fila(s) con error serán omitidas)</span>}
              </span>
            ) : (
              <span style={{ color: '#dc2626' }}>No hay registros válidos para importar en este archivo.</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={onClose}>
              Cancelar sin guardar
            </button>
            <button
              type="button"
              className={`btn ${destinoActual === 'firestore' ? 'btn-primary' : 'btn-success'}`}
              disabled={busy || totalValidos === 0}
              onClick={() => onConfirm(destinoActual)}
            >
              {busy
                ? 'Procesando cambios…'
                : destinoActual === 'firestore'
                ? `Confirmar e importar en FIRESTORE (${totalValidos})`
                : `Confirmar e importar en LOCAL (${totalValidos})`}
            </button>
          </div>
        </div>
      }
    >
      <div>
        {/* Selector de Destino de Importación (Requisito 2) */}
        <div
          style={{
            background: destinoActual === 'firestore' ? '#eff6ff' : '#f0fdf4',
            border: `1px solid ${destinoActual === 'firestore' ? '#bfdbfe' : '#bbf7d0'}`,
            borderRadius: 8,
            padding: '12px 16px',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span style={{ fontSize: 13, fontWeight: 700, color: destinoActual === 'firestore' ? '#1e3a8a' : '#14532d' }}>
                Destino de importación seleccionado:
              </span>
              <p style={{ margin: '4px 0 0 0', fontSize: 12, color: '#475569' }}>
                {destinoActual === 'firestore'
                  ? 'Opción B: Guardar en Cloud Firestore y actualizar localmente de forma coherente con trazabilidad de lote.'
                  : 'Opción A: Solo local. Persistir los registros en localStorage sin escribir ni modificar documentos en Cloud Firestore.'}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn btn-sm ${destinoActual === 'local' ? 'btn-primary' : ''}`}
                style={{
                  background: destinoActual === 'local' ? '#059669' : '#ffffff',
                  borderColor: destinoActual === 'local' ? '#047857' : '#cbd5e1',
                  color: destinoActual === 'local' ? '#ffffff' : '#334155',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
                onClick={() => {
                  setDestino('local');
                  resultado.setDestino('local');
                }}
              >
                <HardDrive size={14} /> Opción A: Solo local
              </button>

              <button
                type="button"
                className={`btn btn-sm ${destinoActual === 'firestore' ? 'btn-primary' : ''}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
                onClick={() => {
                  setDestino('firestore');
                  resultado.setDestino('firestore');
                }}
              >
                <Cloud size={14} /> Opción B: Guardar en Firestore
              </button>
            </div>
          </div>

          {destinoActual === 'firestore' && !usuarioAutenticado && (
            <div
              style={{
                marginTop: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
                color: '#b45309',
                background: '#fffbeb',
                padding: '6px 10px',
                borderRadius: 6,
              }}
            >
              <ShieldAlert size={15} />
              <span>
                Atención: No hay sesión activa en Firebase Authentication. Para autorizar la escritura remota en Firestore inicia sesión como Administrador. Si continúas, los datos se guardarán localmente.
              </span>
            </div>
          )}
        </div>

        {/* Métricas y resumen de validación */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 10,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
            }}
          >
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>TOTAL FILAS</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginTop: 2 }}>
              {totalFilas}
            </div>
          </div>

          <div
            onClick={() => setFiltroEstado('nuevos')}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid #bbf7d0',
              background: '#f0fdf4',
              cursor: 'pointer',
              boxShadow: filtroEstado === 'nuevos' ? '0 0 0 2px #22c55e' : 'none',
            }}
          >
            <div style={{ fontSize: 11, color: '#166534', fontWeight: 600 }}>REGISTROS NUEVOS</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#15803d', marginTop: 2 }}>
              {cantNuevos}
            </div>
          </div>

          <div
            onClick={() => setFiltroEstado('actualizados')}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid #bae6fd',
              background: '#f0f9ff',
              cursor: 'pointer',
              boxShadow: filtroEstado === 'actualizados' ? '0 0 0 2px #0284c7' : 'none',
            }}
          >
            <div style={{ fontSize: 11, color: '#0369a1', fontWeight: 600 }}>SE ACTUALIZARÁN</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#0284c7', marginTop: 2 }}>
              {cantActualizados}
            </div>
          </div>

          <div
            onClick={() => setFiltroEstado('errores')}
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid #fecaca',
              background: '#fef2f2',
              cursor: 'pointer',
              boxShadow: filtroEstado === 'errores' ? '0 0 0 2px #ef4444' : 'none',
            }}
          >
            <div style={{ fontSize: 11, color: '#991b1b', fontWeight: 600 }}>RECHAZADOS / ERROR</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#b91c1c', marginTop: 2 }}>
              {cantErrores}
            </div>
          </div>
        </div>

        {/* Barra de herramientas: Búsqueda y Filtros de estado */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 11, top: 11, color: '#94a3b8' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar en celdas de la hoja de cálculo..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Filter size={15} color="#64748b" />
            <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>Filtrar vista:</span>
            <button
              type="button"
              className={`btn btn-sm ${filtroEstado === 'todos' ? 'btn-primary' : ''}`}
              onClick={() => setFiltroEstado('todos')}
            >
              Todos ({filas.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filtroEstado === 'nuevos' ? 'btn-primary' : ''}`}
              onClick={() => setFiltroEstado('nuevos')}
            >
              Nuevos ({cantNuevos})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filtroEstado === 'actualizados' ? 'btn-primary' : ''}`}
              onClick={() => setFiltroEstado('actualizados')}
            >
              Actualizados ({cantActualizados})
            </button>
            {cantErrores > 0 && (
              <button
                type="button"
                className={`btn btn-sm ${filtroEstado === 'errores' ? 'btn-danger' : ''}`}
                onClick={() => setFiltroEstado('errores')}
              >
                Observados ({cantErrores})
              </button>
            )}
          </div>
        </div>

        {/* Tabla tipo hoja de cálculo con scroll bidireccional */}
        <div
          style={{
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            overflowX: 'auto',
            overflowY: 'auto',
            maxHeight: '400px',
            background: '#ffffff',
            boxShadow: 'inset 0 1px 3px rgba(0,0,0,.04)',
          }}
        >
          <table
            className="tbl"
            style={{
              margin: 0,
              width: 'max-content',
              minWidth: '100%',
              fontSize: 12,
            }}
          >
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f1f5f9' }}>
              <tr>
                <th style={{ width: 45, textAlign: 'center', background: '#e2e8f0', color: '#475569' }}>#</th>
                <th style={{ width: 115, background: '#e2e8f0', color: '#475569' }}>Estado</th>
                {columnas.map((col) => (
                  <th key={col} style={{ background: '#f1f5f9', color: '#334155' }}>
                    {col.toUpperCase()}
                  </th>
                ))}
                <th style={{ background: '#f1f5f9', color: '#334155' }}>Detalle de validación</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.length === 0 ? (
                <tr>
                  <td colSpan={columnas.length + 3} style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
                    No hay filas que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                filtradas.map((f) => {
                  const esError = f.estado === 'error';
                  const esNuevo = f.estado === 'nuevo';

                  return (
                    <tr
                      key={f.indice}
                      style={{
                        background: esError ? '#fff5f5' : esNuevo ? '#fafffb' : '#ffffff',
                      }}
                    >
                      <td style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 600 }}>
                        {f.indice}
                      </td>
                      <td>
                        {esError ? (
                          <Badge tone="bad">
                            <AlertCircle size={12} style={{ marginRight: 3 }} /> Error
                          </Badge>
                        ) : esNuevo ? (
                          <Badge tone="ok">
                            <CheckCircle2 size={12} style={{ marginRight: 3 }} /> Nuevo
                          </Badge>
                        ) : (
                          <Badge tone="navy">
                            <RefreshCw size={12} style={{ marginRight: 3 }} /> Actualiza
                          </Badge>
                        )}
                      </td>
                      {columnas.map((col) => (
                        <td key={col} style={{ whiteSpace: 'nowrap' }}>
                          {f.datos[col] ?? '—'}
                        </td>
                      ))}
                      <td style={{ color: esError ? '#b91c1c' : '#64748b', fontSize: 11.5 }}>
                        {f.errorDetalle ? <b>{f.errorDetalle}</b> : <span style={{ color: '#16a34a' }}>Listo para procesar</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', textAlign: 'right' }}>
          Mostrando {filtradas.length} de {filas.length} filas analizadas en el archivo.
        </div>
      </div>
    </Modal>
  );
}
