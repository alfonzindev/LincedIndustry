import { useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  Eye,
  FileText,
  FileUp,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge, Field, PageHeader } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { audit, clearAll, getConfig, put, useCollection } from '../../core/store';
import type { Config } from '../../core/types';
import { useAuth } from '../../core/auth';
import { auth, firebaseEnabled } from '../../core/firebase';
import { hidratarDesdeFirestore } from '../../core/firestore-sync.service';
import {
  Entidad,
  Resultado,
  DestinoImportacion,
  SPECS,
  descargarCsv,
  exportarCsvActual,
  leerCsv,
  plantilla,
  preparar,
} from './csv.service';
import { VistaPreviaImportacionModal } from './VistaPreviaImportacionModal';
import { ConsultaCatalogoModal } from './ConsultaCatalogoModal';
import { ModalEliminarCsv } from './ModalEliminarCsv';

export default function ConfiguracionPage() {
  const fb = useFeedback();
  const navigate = useNavigate();
  const { user, rol, esAdmin } = useAuth();
  useCollection('config');
  const [cfg, setCfg] = useState<Config>(getConfig());
  const [prev, setPrev] = useState<{ e: Entidad; r: Resultado } | null>(null);
  const [consulta, setConsulta] = useState<Entidad | null>(null);
  const [modalEliminarCsv, setModalEliminarCsv] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputs = useRef<Partial<Record<Entidad, HTMLInputElement | null>>>({});

  // Destino configurado por catálogo (Requisito 2: Opción A - Solo local vs Opción B - Guardar en Firestore)
  const [destinos, setDestinos] = useState<Record<Entidad, DestinoImportacion>>({
    almacenes: 'firestore',
    clientes: 'firestore',
    proveedores: 'firestore',
    productos: 'firestore',
    insumos: 'firestore',
    conductores: 'firestore',
    vehiculos: 'firestore',
  });

  const cambiarDestino = (e: Entidad, d: DestinoImportacion) => {
    setDestinos((prev) => ({ ...prev, [e]: d }));
  };

  const elegir = async (e: Entidad, file?: File) => {
    if (!file) return;
    try {
      const datos = await leerCsv(file);
      const res = preparar(e, datos, destinos[e]);
      setPrev({ e, r: res });
    } catch {
      fb.err('No se pudo leer el archivo CSV. Verifica que sea un archivo CSV válido.');
    }
    if (inputs.current[e]) inputs.current[e]!.value = '';
  };

  const importar = async (destino?: DestinoImportacion) => {
    if (!prev) return;
    setBusy(true);
    try {
      const resSync = await prev.r.commit(destino);
      if (resSync.enNube) {
        fb.ok(
          `${SPECS[prev.e].label}: ${prev.r.nuevos} nuevos, ${prev.r.actualizados} actualizados guardados y sincronizados en Cloud Firestore y localStorage.`
        );
      } else {
        fb.ok(
          `${SPECS[prev.e].label}: ${prev.r.nuevos} nuevos, ${prev.r.actualizados} actualizados guardados exclusivamente en almacenamiento local (sin modificar Firestore).`
        );
      }
      setPrev(null);
    } catch (e: any) {
      fb.err(e.message ?? 'Error al importar.');
    } finally {
      setBusy(false);
    }
  };

  const descargarNube = async (e: Entidad) => {
    setBusy(true);
    try {
      const res = await hidratarDesdeFirestore(e, e);
      if (res.ok) {
        fb.ok(res.mensaje);
      } else {
        fb.err(res.mensaje);
      }
    } catch (err: any) {
      fb.err(err.message ?? 'Error al descargar de Firestore');
    } finally {
      setBusy(false);
    }
  };

  const guardarEmpresa = () => {
    if (!cfg.razonSocial.trim() || !/^\d{11}$/.test(cfg.ruc))
      return fb.err('Revisa la razón social y el RUC (11 dígitos).');
    put('config', { ...cfg, igv: Number(cfg.igv) || 18 });
    audit('Datos de empresa actualizados', 'Configuración', cfg.razonSocial);
    fb.ok('Datos de LincedIndustry guardados.');
  };

  const borrarTodo = async () => {
    if (
      !(await fb.confirm({
        title: 'Borrar todos los datos locales',
        tone: 'danger',
        confirmText: 'Borrar datos locales',
        message:
          'Se eliminarán los clientes, proveedores, insumos, productos, ventas, compras, kardex, pagos, comprobantes y registros de auditoría guardados exclusivamente en este navegador (localStorage). No afecta Cloud Firestore.',
      }))
    )
      return;
    setBusy(true);
    try {
      await clearAll();
      fb.ok('Los datos locales fueron eliminados.');
    } catch (e: any) {
      fb.err(e.message ?? 'No se pudieron eliminar los datos.');
    } finally {
      setBusy(false);
    }
  };


  return (
    <>
      <PageHeader
        title="Configuración"
        subtitle="Identidad de LincedIndustry, importación y exportación de catálogos e insumos, y persistencia local y remota"
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {esAdmin && (
              <button
                className="btn btn-danger btn-sm"
                onClick={() => setModalEliminarCsv(true)}
                title="Abre el asistente de eliminación segura de registros importados por CSV en Firestore"
              >
                <Trash2 size={14} /> Eliminar datos importados por CSV de Firestore
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/configuracion/roles')}>
              <Users size={14} /> Gestión de Roles y Permisos
            </button>
          </div>
        }
      />

      {/* Submódulo de Roles y Permisos */}
      <div className="panel" style={{ marginBottom: 16, borderLeft: '4px solid #1e3a8a' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ margin: '0 0 4px 0' }}>Seguridad y Control de Acceso (RBAC)</h3>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              Administra las identidades registradas en Cloud Firestore, asigna roles empresariales (Administrador, Operador, Conductor, Ventas, Compras, Almacén) y controla el estado de las cuentas.
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/configuracion/roles')}>
            <Users size={15} /> Abrir panel de Roles y Permisos
          </button>
        </div>
      </div>

      {/* Catálogos del sistema e importación / exportación */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-h" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3>Catálogos del sistema e importación / exportación</h3>
            <p className="panel-subtitle">
              Gestiona los siete catálogos base de LincedIndustry. Cada catálogo cuenta con selector de destino independiente:
              <b> Opción A (Solo local)</b> para pruebas o sesión local sin tocar la nube, u <b>Opción B (Guardar en Firestore)</b> con validación previa y consistencia de costos, stock y relaciones.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Badge>{Object.keys(SPECS).length} catálogos disponibles</Badge>
            {esAdmin && (
              <button
                className="btn btn-sm btn-danger"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setModalEliminarCsv(true)}
              >
                <Trash2 size={13} /> Eliminar datos CSV de Firestore
              </button>
            )}
          </div>
        </div>

        <div className="panel-b grid g2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          {(Object.keys(SPECS) as Entidad[])
            .sort((a, b) => SPECS[a].paso - SPECS[b].paso)
            .map((e) => {
              const destino = destinos[e];
              return (
                <div key={e} className="side-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0 }}>
                      {SPECS[e].paso}. {SPECS[e].label}
                    </h4>
                    <Badge tone={e === 'insumos' ? 'navy' : undefined}>
                      Paso {SPECS[e].paso} de {Object.keys(SPECS).length}
                    </Badge>
                  </div>

                  <p className="hint" style={{ margin: 0, minHeight: 38 }}>
                    {SPECS[e].ayuda}
                  </p>

                  {/* Selector de destino de importación por catálogo (Requisito 2) */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: destino === 'firestore' ? '#eff6ff' : '#f0fdf4',
                      border: `1px solid ${destino === 'firestore' ? '#bfdbfe' : '#bbf7d0'}`,
                      borderRadius: 6,
                      padding: '6px 10px',
                    }}
                  >
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: destino === 'firestore' ? '#1e40af' : '#166534' }}>
                      Destino:
                    </span>

                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${destino === 'local' ? 'btn-primary' : ''}`}
                        style={{
                          padding: '2px 8px',
                          fontSize: 11,
                          background: destino === 'local' ? '#059669' : '#ffffff',
                          borderColor: destino === 'local' ? '#047857' : '#cbd5e1',
                          color: destino === 'local' ? '#ffffff' : '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        onClick={() => cambiarDestino(e, 'local')}
                        title="Opción A: Importar y guardar en localStorage sin modificar Firestore"
                      >
                        <HardDrive size={12} /> Solo local
                      </button>

                      <button
                        type="button"
                        className={`btn btn-sm ${destino === 'firestore' ? 'btn-primary' : ''}`}
                        style={{
                          padding: '2px 8px',
                          fontSize: 11,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        onClick={() => cambiarDestino(e, 'firestore')}
                        title="Opción B: Guardar en Firestore con relaciones completas y actualizar localmente"
                      >
                        <Cloud size={12} /> En Firestore
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    <button
                      className="btn btn-primary btn-sm"
                      title={`Importar archivo CSV (${destino === 'firestore' ? 'Destino: Cloud Firestore' : 'Destino: Solo local'})`}
                      onClick={() => inputs.current[e]?.click()}
                    >
                      <FileUp size={14} /> Elegir CSV
                    </button>

                    <button
                      className="btn btn-sm"
                      title="Ver los registros guardados actualmente en localStorage"
                      onClick={() => setConsulta(e)}
                    >
                      <Eye size={14} /> Ver datos guardados
                    </button>

                    <button
                      className="btn btn-sm"
                      title="Exportar los datos actuales almacenados a CSV"
                      onClick={() =>
                        descargarCsv(
                          `${e}_actuales_lincedindustry.csv`,
                          exportarCsvActual(e)
                        )
                      }
                    >
                      <Download size={14} /> Descargar actuales
                    </button>

                    <button
                      className="btn btn-sm"
                      title="Recupera la colección completa de Cloud Firestore (incluye relaciones y kardex)"
                      onClick={() => descargarNube(e)}
                      disabled={busy}
                    >
                      <Cloud size={14} /> Cargar de Firestore
                    </button>

                    <button
                      className="btn btn-sm"
                      title="Descargar plantilla CSV con encabezados oficiales"
                      onClick={() =>
                        descargarCsv(`plantilla-${e}.csv`, plantilla(e))
                      }
                    >
                      <FileText size={14} /> Plantilla
                    </button>

                    <a
                      className="btn btn-sm"
                      href={
                        e === 'insumos'
                          ? '/LincedIndustry_CSV_3_Almacenes/productos_proveedores_lincedindustry.csv'
                          : e === 'conductores'
                          ? '/LincedIndustry_CSV_3_Almacenes/conductores_lincedindustry.csv'
                          : e === 'vehiculos'
                          ? '/LincedIndustry_CSV_3_Almacenes/vehiculos_lincedindustry.csv'
                          : `/LincedIndustry_CSV_3_Almacenes/${e}.csv`
                      }
                      download
                      title="Descargar archivo de ejemplo del sistema"
                    >
                      Datos de ejemplo
                    </a>
                  </div>

                  <input
                    ref={(el) => {
                      inputs.current[e] = el;
                    }}
                    type="file"
                    accept=".csv,text/csv"
                    hidden
                    onChange={(ev) => elegir(e, ev.target.files?.[0])}
                  />
                </div>
              );
            })}
        </div>
      </div>

      {/* Datos de la empresa */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-h">
          <h3>Datos de la empresa</h3>
        </div>
        <div className="panel-b">
          <div className="form-grid">
            <Field label="Razón social">
              <input
                className="input"
                value={cfg.razonSocial}
                onChange={(e) => setCfg({ ...cfg, razonSocial: e.target.value })}
              />
            </Field>
            <Field label="RUC">
              <input
                className="input"
                value={cfg.ruc}
                onChange={(e) => setCfg({ ...cfg, ruc: e.target.value })}
              />
            </Field>
            <Field label="Dirección" span>
              <input
                className="input"
                value={cfg.direccion}
                onChange={(e) => setCfg({ ...cfg, direccion: e.target.value })}
              />
            </Field>
            <Field label="Teléfono">
              <input
                className="input"
                value={cfg.telefono}
                onChange={(e) => setCfg({ ...cfg, telefono: e.target.value })}
              />
            </Field>
            <Field label="Correo">
              <input
                className="input"
                value={cfg.email}
                onChange={(e) => setCfg({ ...cfg, email: e.target.value })}
              />
            </Field>
            <Field label="IGV (%)">
              <input
                className="input"
                type="number"
                value={cfg.igv}
                onChange={(e) => setCfg({ ...cfg, igv: Number(e.target.value) })}
              />
            </Field>
          </div>
          <div style={{ marginTop: 16 }}>
            <button className="btn btn-primary" onClick={guardarEmpresa}>
              Guardar datos
            </button>
          </div>
          <p className="hint">Estos datos aparecen en el encabezado de todos los comprobantes y documentos PDF.</p>
        </div>
      </div>

      {/* Persistencia y sincronización de datos */}
      <div className="panel storage-panel" style={{ marginBottom: 16 }}>
        <div className="panel-h">
          <div>
            <h3>Persistencia y sincronización de datos</h3>
            <p className="panel-subtitle">Arquitectura híbrida: almacenamiento local reactivo y persistencia central en Cloud Firestore</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <Badge tone="ok">localStorage activo</Badge>
            <Badge tone={auth?.currentUser ? 'ok' : 'warn'}>
              {auth?.currentUser ? `Conectado: ${auth.currentUser.email}` : 'Modo local sin sesión remota'}
            </Badge>
          </div>
        </div>
        <div className="panel-b storage-grid">
          <div className="storage-symbol">
            <Database size={23} />
          </div>
          <div className="storage-copy">
            <b>Separación estricta entre almacenamiento local y remoto</b>
            <p>
              El ERP mantiene copias en tu navegador para una respuesta ultrarrápida. Al iniciar sesión, el ERP <b>no descarga automáticamente catálogos remotos</b>, dándote control absoluto sobre tus datos. Puedes elegir cuándo importar un archivo solo localmente o cuándo registrarlo en <b>Cloud Firestore</b> con metadatos de lote y auditoría.
            </p>
            <div className="storage-note">
              <ShieldAlert size={15} />
              <span>
                {auth?.currentUser
                  ? `Sesión en Firebase Authentication activa (${auth.currentUser.email}). Rol: ${rol || 'usuario'}.`
                  : 'Modo local activo. Para autorizar escrituras en las reglas estrictas de Cloud Firestore, inicia sesión con tu cuenta oficial de Google.'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Zona de riesgo y gestión administrativa de lotes */}
      <div className="panel" style={{ borderColor: '#E3C2C2' }}>
        <div className="panel-h">
          <div>
            <h3 style={{ color: '#b91c1c' }}>Zona de administración y depuración de datos</h3>
            <p className="panel-subtitle">
              Opciones de mantenimiento para eliminar lotes CSV remotos o purgar almacenamiento local de pruebas.
            </p>
          </div>
        </div>
        <div className="panel-b" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {esAdmin && (
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => setModalEliminarCsv(true)}
            >
              <Trash2 size={16} /> Eliminar datos importados por CSV de Firestore
            </button>
          )}

          <button className="btn" disabled={busy} onClick={borrarTodo} style={{ color: '#b91c1c', borderColor: '#fca5a5' }}>
            <Trash2 size={16} /> Borrar todos los datos locales (localStorage)
          </button>
        </div>
      </div>

      {/* Modal de Vista Previa Dinámica e Importación */}
      <VistaPreviaImportacionModal
        open={!!prev}
        onClose={() => setPrev(null)}
        title={prev ? `${SPECS[prev.e].label}` : ''}
        resultado={prev?.r ?? null}
        onConfirm={importar}
        busy={busy}
      />

      {/* Modal de Consulta de Datos Guardados en localStorage */}
      <ConsultaCatalogoModal
        open={!!consulta}
        onClose={() => setConsulta(null)}
        entidad={consulta}
      />

      {/* Modal de Eliminación de Lote CSV en Firestore (Requisito 4) */}
      <ModalEliminarCsv
        open={modalEliminarCsv}
        onClose={() => setModalEliminarCsv(false)}
        onSuccess={(msg) => fb.ok(msg)}
        onError={(msg) => fb.err(msg)}
      />
    </>
  );
}
