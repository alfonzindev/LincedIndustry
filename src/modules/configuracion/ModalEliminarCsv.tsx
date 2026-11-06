import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Modal } from '../../core/ui/Modal';
import { Badge } from '../../core/ui/Kit';
import {
  eliminarLoteCsvFirestore,
  obtenerResumenLoteCsvFirestore,
  type Entidad,
  type ResumenLoteCsv,
} from '../../core/firestore-sync.service';
import { SPECS } from './csv.service';
import { useAuth } from '../../core/auth';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: (mensaje: string) => void;
  onError: (mensaje: string) => void;
}

const CATALOGOS_DISPONIBLES: Entidad[] = [
  'almacenes',
  'clientes',
  'proveedores',
  'productos',
  'insumos',
  'conductores',
  'vehiculos',
];

export function ModalEliminarCsv({ open, onClose, onSuccess, onError }: Props) {
  const { user, esAdmin } = useAuth();

  const [seleccionados, setSeleccionados] = useState<Entidad[]>([...CATALOGOS_DISPONIBLES]);
  const [incluirHistoricos, setIncluirHistoricos] = useState(false);
  const [analizando, setAnalizando] = useState(false);
  const [resumen, setResumen] = useState<ResumenLoteCsv | null>(null);
  const [textoConfirmacion, setTextoConfirmacion] = useState('');
  const [ejecutando, setEjecutando] = useState(false);

  // Ejecutar análisis cada vez que se abra el modal o cambie la selección
  const ejecutarAnalisis = async (cats: Entidad[]) => {
    if (cats.length === 0) {
      setResumen(null);
      return;
    }
    setAnalizando(true);
    try {
      const res = await obtenerResumenLoteCsvFirestore(cats);
      setResumen(res);
    } catch (err: any) {
      console.error('Error al analizar registros en Firestore:', err);
      onError('No se pudo analizar los registros en Firestore.');
    } finally {
      setAnalizando(false);
    }
  };

  useEffect(() => {
    if (open) {
      setTextoConfirmacion('');
      ejecutarAnalisis(seleccionados);
    } else {
      setResumen(null);
      setTextoConfirmacion('');
    }
  }, [open]);

  const toggleCatalogo = (cat: Entidad) => {
    const nueva = seleccionados.includes(cat)
      ? seleccionados.filter((c) => c !== cat)
      : [...seleccionados, cat];
    setSeleccionados(nueva);
    ejecutarAnalisis(nueva);
  };

  const seleccionarTodos = () => {
    setSeleccionados([...CATALOGOS_DISPONIBLES]);
    ejecutarAnalisis([...CATALOGOS_DISPONIBLES]);
  };

  const deseleccionarTodos = () => {
    setSeleccionados([]);
    setResumen(null);
  };

  const totalABorrar = resumen
    ? resumen.totalImportadosCsv + (incluirHistoricos ? resumen.totalHistoricosSinEtiqueta : 0)
    : 0;

  const hayBloqueos = resumen ? resumen.totalBloqueados > 0 : false;
  const confirmacionValida = textoConfirmacion.trim().toUpperCase() === 'ELIMINAR-CSV';

  const handleEliminar = async () => {
    if (!esAdmin) {
      return onError('Operación denegada: solo los administradores pueden eliminar lotes de Cloud Firestore.');
    }
    if (seleccionados.length === 0) {
      return onError('Selecciona al menos un catálogo para depurar.');
    }
    if (hayBloqueos) {
      return onError(
        `Eliminación bloqueada: Hay ${resumen?.totalBloqueados} registro(s) utilizados en operaciones comerciales reales (ventas, compras, envíos o kardex).`
      );
    }
    if (!confirmacionValida) {
      return onError('Escribe exactamente «ELIMINAR-CSV» para confirmar la operación.');
    }

    setEjecutando(true);
    try {
      const res = await eliminarLoteCsvFirestore(seleccionados, {
        incluirHistoricosSinEtiqueta: incluirHistoricos,
      });

      if (res.ok) {
        onSuccess(res.mensaje);
        onClose();
      } else {
        onError(res.mensaje);
      }
    } catch (err: any) {
      onError(err?.message || 'Error al ejecutar la eliminación masiva en Firestore.');
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Eliminar datos importados por CSV de Cloud Firestore"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <button type="button" className="btn" disabled={ejecutando} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={
              ejecutando ||
              analizando ||
              totalABorrar === 0 ||
              hayBloqueos ||
              !confirmacionValida ||
              !esAdmin
            }
            onClick={handleEliminar}
          >
            {ejecutando ? (
              <>
                <Loader2 size={15} className="spin" style={{ marginRight: 6 }} /> Depurando Firestore…
              </>
            ) : (
              `Confirmar y eliminar (${totalABorrar} registros)`
            )}
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Advertencia y reglas de seguridad */}
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: 8,
            padding: '12px 16px',
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
          }}
        >
          <ShieldAlert size={22} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12.5, color: '#991b1b', lineHeight: 1.5 }}>
            <b>Protección de datos empresariales:</b> Esta operación elimina de forma definitiva los documentos de Cloud Firestore que provienen de importaciones CSV.
            <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
              <li>
                <b>No afecta cuentas de usuario</b>, perfiles de Firebase Authentication, auditorías ni colecciones ajenas a catálogos.
              </li>
              <li>
                <b>No se borrarán ventas, compras, guías de envío ni movimientos de kardex operativos.</b>
              </li>
              <li>
                Si algún producto, cliente, proveedor o almacén ya está referenciado en transacciones comerciales, el sistema <b>bloqueará su eliminación</b> automáticamente para evitar referencias rotas.
              </li>
            </ul>
          </div>
        </div>

        {/* Selección de catálogos */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
              Catálogos a depurar ({seleccionados.length} seleccionados):
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={seleccionarTodos}
                disabled={analizando || ejecutando}
              >
                Seleccionar todos
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={deseleccionarTodos}
                disabled={analizando || ejecutando}
              >
                Limpiar
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: 8,
            }}
          >
            {CATALOGOS_DISPONIBLES.map((cat) => {
              const sel = seleccionados.includes(cat);
              const det = resumen?.porCatalogo[cat];
              return (
                <label
                  key={cat}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: `1px solid ${sel ? '#93c5fd' : '#e2e8f0'}`,
                    background: sel ? '#eff6ff' : '#f8fafc',
                    cursor: 'pointer',
                    fontSize: 12.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sel}
                    onChange={() => toggleCatalogo(cat)}
                    disabled={analizando || ejecutando}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, color: '#1e293b' }}>{SPECS[cat].label}</div>
                    {det && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {det.importadosCsv} CSV {det.bloqueados > 0 && <b style={{ color: '#dc2626' }}>({det.bloqueados} en uso)</b>}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Opción de registros históricos no etiquetados */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '10px 14px',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={incluirHistoricos}
              onChange={(e) => setIncluirHistoricos(e.target.checked)}
              disabled={analizando || ejecutando}
              style={{ marginTop: 3 }}
            />
            <div style={{ fontSize: 12, color: '#334155' }}>
              <b>Incluir registros históricos detectados por prefijos CSV deterministas ({resumen?.totalHistoricosSinEtiqueta ?? 0})</b>
              <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: 11.5 }}>
                Aplica a documentos cargados previamente que no cuentan con la etiqueta explícita <code>origenImportacion: 'csv'</code>, pero cuyos IDs coinciden con los prefijos deterministas (<code>PROD-...</code>, <code>INS-...</code>, <code>ALM-...</code>, etc.). Si está desmarcado, se preservarán de manera segura.
              </p>
            </div>
          </label>
        </div>

        {/* Resumen de análisis de Firestore */}
        <div style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '12px 16px', background: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={16} color="#0284c7" />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                Resumen de documentos analizados en Cloud Firestore
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => ejecutarAnalisis(seleccionados)}
              disabled={analizando || ejecutando}
            >
              <RefreshCw size={13} className={analizando ? 'spin' : ''} /> Reanalizar
            </button>
          </div>

          {analizando ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: '#64748b', fontSize: 12.5 }}>
              <Loader2 size={24} className="spin" style={{ margin: '0 auto 8px auto', display: 'block' }} />
              Inspeccionando colecciones de Firestore y verificando integridad relacional…
            </div>
          ) : resumen ? (
            <div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: 11, color: '#64748b' }}>TOTAL EN NUBE</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}>{resumen.totalRemotos}</div>
                </div>
                <div style={{ padding: '8px 12px', background: '#eff6ff', borderRadius: 6, border: '1px solid #bfdbfe' }}>
                  <div style={{ fontSize: 11, color: '#1e40af' }}>CONFIRMADOS CSV</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#1d4ed8' }}>{resumen.totalImportadosCsv}</div>
                </div>
                <div style={{ padding: '8px 12px', background: '#fefce8', borderRadius: 6, border: '1px solid #fef08a' }}>
                  <div style={{ fontSize: 11, color: '#854d0e' }}>HISTÓRICOS PREFIJO</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#a16207' }}>
                    {resumen.totalHistoricosSinEtiqueta}
                  </div>
                </div>
                <div style={{ padding: '8px 12px', background: '#f0fdf4', borderRadius: 6, border: '1px solid #bbf7d0' }}>
                  <div style={{ fontSize: 11, color: '#166534' }}>MANUALES (INTACTOS)</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#15803d' }}>{resumen.totalOtros}</div>
                </div>
              </div>

              {/* Bloqueo por integridad si hay documentos en uso */}
              {hayBloqueos && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fca5a5',
                    borderRadius: 6,
                    padding: '10px 14px',
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b91c1c', fontWeight: 700, fontSize: 12.5 }}>
                    <AlertTriangle size={16} /> Eliminación bloqueada por integridad comercial:
                  </div>
                  <p style={{ margin: '4px 0 6px 0', fontSize: 12, color: '#991b1b' }}>
                    Se detectaron <b>{resumen.totalBloqueados}</b> registros vinculados a ventas, compras, envíos o movimientos reales de kardex. Para evitar corrupción del historial comercial, estos registros no pueden ser eliminados.
                  </p>
                  <div style={{ maxHeight: 90, overflowY: 'auto', fontSize: 11.5, color: '#7f1d1d' }}>
                    {resumen.detallesBloqueo.slice(0, 5).map((motivo, idx) => (
                      <div key={idx} style={{ marginBottom: 2 }}>
                        • {motivo}
                      </div>
                    ))}
                    {resumen.detallesBloqueo.length > 5 && (
                      <div>… y {resumen.detallesBloqueo.length - 5} registro(s) más.</div>
                    )}
                  </div>
                </div>
              )}

              {totalABorrar === 0 && !hayBloqueos && (
                <div style={{ color: '#64748b', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
                  No se encontraron registros importados por CSV pendientes de depuración en los catálogos seleccionados.
                </div>
              )}
            </div>
          ) : (
            <div style={{ color: '#64748b', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
              Selecciona al menos un catálogo para analizar los documentos en Firestore.
            </div>
          )}
        </div>

        {/* Doble confirmación explícita (Requisito 4) */}
        {totalABorrar > 0 && !hayBloqueos && (
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 8,
              padding: '12px 16px',
            }}
          >
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#92400e' }}>
              Segunda confirmación de seguridad del Administrador:
            </span>
            <p style={{ margin: '4px 0 8px 0', fontSize: 12, color: '#78350f' }}>
              Para proceder con la eliminación definitiva de los <b>{totalABorrar}</b> registros en Cloud Firestore, escribe la palabra clave <code>ELIMINAR-CSV</code> a continuación:
            </p>
            <input
              className="input"
              style={{ maxWidth: 300, textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}
              placeholder="Escribe ELIMINAR-CSV"
              value={textoConfirmacion}
              onChange={(e) => setTextoConfirmacion(e.target.value)}
              disabled={ejecutando}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
