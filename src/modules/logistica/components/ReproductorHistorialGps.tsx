import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FastForward,
  Filter,
  History,
  Layers,
  MapPin,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  SkipBack,
  SkipForward,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '../../../core/ui/Kit';
import type {
  CoordenadaGps,
  EnvioDespacho,
  RecorridoHistorico,
  RegistroHistorialGps,
} from '../../../core/types';
import { fmtDateTime } from '../../../core/format';
import {
  consultarRecorridosHistoricos,
  obtenerConductoresConHistorial,
  type ConductorConHistorial,
} from '../historial-recorridos.service';
import { ModalSeleccionConductorHistorial } from './ModalSeleccionConductorHistorial';

export interface ReproductorHistorialGpsProps {
  usuarioActual: { uid: string; nombre?: string; email?: string; rol?: string };
  onCargarRecorrido?: (puntos: RegistroHistorialGps[]) => void;
  onSeleccionarPunto?: (punto: RegistroHistorialGps | null) => void;
  puntoSeleccionado?: RegistroHistorialGps | null;
  mapaComponent?: (props: {
    puntosHistorial: RegistroHistorialGps[];
    puntoActivo: RegistroHistorialGps | null;
    onSeleccionarPunto: (punto: RegistroHistorialGps) => void;
  }) => React.ReactNode;
}

/**
 * Convierte un recorrido histórico persistido en una lista de puntos de telemetría
 * compatibles con Leaflet y MapaPeru para renderizar polilínea y marcador móvil.
 */
function convertirRecorridoAPuntosGps(rec: RecorridoHistorico): RegistroHistorialGps[] {
  const modoRecorrido = rec.modo || 'simulado';

  if (rec.posiciones && rec.posiciones.length > 0) {
    return rec.posiciones.map((pos, idx) => ({
      id: `${rec.id}-${idx}`,
      vehiculoId: rec.vehiculoId,
      conductorUid: rec.conductorUid,
      conductorNombre: rec.conductorNombre,
      conductorEmail: rec.conductorEmail,
      envioId: rec.envioId,
      lat: pos.lat,
      lng: pos.lng,
      velocidad: pos.velocidadKmH ?? 35,
      rumbo: pos.rumbo ?? 0,
      modo: modoRecorrido,
      timestamp: pos.timestamp || rec.fechaInicio,
    }));
  }

  if (rec.geometriaRuta && rec.geometriaRuta.length > 0) {
    return rec.geometriaRuta.map((coord, idx) => ({
      id: `${rec.id}-${idx}`,
      vehiculoId: rec.vehiculoId,
      conductorUid: rec.conductorUid,
      conductorNombre: rec.conductorNombre,
      conductorEmail: rec.conductorEmail,
      envioId: rec.envioId,
      lat: coord.lat,
      lng: coord.lng,
      velocidad: 35,
      rumbo: 0,
      modo: modoRecorrido,
      timestamp: rec.fechaInicio,
    }));
  }

  return [];
}

export function ReproductorHistorialGps({
  usuarioActual,
  onCargarRecorrido,
  onSeleccionarPunto,
  puntoSeleccionado,
  mapaComponent,
}: ReproductorHistorialGpsProps) {
  // Lista de recorridos y estado de carga
  const [recorridos, setRecorridos] = useState<RecorridoHistorico[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);

  // Recorrido seleccionado y puntos de la ruta
  const [recorridoActivo, setRecorridoActivo] = useState<RecorridoHistorico | null>(null);
  const [puntosRuta, setPuntosRuta] = useState<RegistroHistorialGps[]>([]);
  const [indiceActual, setIndiceActual] = useState<number>(0);

  // Filtros
  const [busqueda, setBusqueda] = useState<string>('');
  const [conductorFiltroUid, setConductorFiltroUid] = useState<string>('todos');
  const [conductorFiltroNombre, setConductorFiltroNombre] = useState<string>('Todos los conductores');
  const [modalConductorAbierto, setModalConductorAbierto] = useState<boolean>(false);
  const [conductoresConHistorial, setConductoresConHistorial] = useState<ConductorConHistorial[]>([]);
  const [cargandoConductores, setCargandoConductores] = useState<boolean>(false);
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroPeriodo, setFiltroPeriodo] = useState<'todos' | '12h' | '24h' | '48h' | 'personalizado'>('todos');
  const [filtroModo, setFiltroModo] = useState<'todos' | 'gps_real' | 'simulado'>('todos');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  // Reproductor
  const [reproduciendo, setReproduciendo] = useState<boolean>(false);
  const [velocidad, setVelocidad] = useState<1 | 2 | 3 | 4>(1);
  const timerRef = useRef<any>(null);

  // Cargar conductores con historial desde Firestore
  const cargarConductores = async () => {
    setCargandoConductores(true);
    try {
      const data = await obtenerConductoresConHistorial();
      setConductoresConHistorial(data);
    } catch (err) {
      console.warn('[ReproductorHistorial] Error al obtener conductores con historial:', err);
    } finally {
      setCargandoConductores(false);
    }
  };

  // Cargar recorridos según los filtros activos
  const cargarRecorridos = async () => {
    setCargando(true);
    setErrorConsulta(null);
    detenerReproduccion();

    try {
      const data = await consultarRecorridosHistoricos({
        conductorUid: conductorFiltroUid !== 'todos' ? conductorFiltroUid : undefined,
        busqueda: busqueda.trim() || undefined,
        estado: filtroEstado !== 'todos' ? filtroEstado : undefined,
        periodo: filtroPeriodo !== 'todos' ? filtroPeriodo : undefined,
        modo: filtroModo !== 'todos' ? filtroModo : undefined,
        fechaDesde: fechaDesde || undefined,
        fechaHasta: fechaHasta || undefined,
      });

      setRecorridos(data);

      // Si el recorrido actualmente activo sigue en la lista, conservarlo; de lo contrario seleccionar el primero
      if (data.length > 0) {
        const siguePresente = recorridoActivo ? data.find((r) => r.id === recorridoActivo.id) : null;
        seleccionarRecorrido(siguePresente || data[0], false);
      } else {
        setRecorridoActivo(null);
        setPuntosRuta([]);
        setIndiceActual(0);
        onCargarRecorrido?.([]);
        onSeleccionarPunto?.(null);
      }
    } catch (err: any) {
      console.error('[ReproductorHistorial] Error al consultar recorridos:', err);
      setErrorConsulta(err.message || 'Error al consultar historial de recorridos.');
      setRecorridos([]);
      setRecorridoActivo(null);
      setPuntosRuta([]);
      onCargarRecorrido?.([]);
      onSeleccionarPunto?.(null);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarConductores();
  }, []);

  useEffect(() => {
    cargarRecorridos();
  }, [conductorFiltroUid, filtroEstado, filtroPeriodo, filtroModo, fechaDesde, fechaHasta]);

  // Selección de un recorrido histórico
  const seleccionarRecorrido = (rec: RecorridoHistorico, autoIniciarReproduccion = false) => {
    detenerReproduccion();
    setRecorridoActivo(rec);

    const puntos = convertirRecorridoAPuntosGps(rec);
    setPuntosRuta(puntos);
    setIndiceActual(0);

    onCargarRecorrido?.(puntos);
    if (puntos.length > 0) {
      onSeleccionarPunto?.(puntos[0]);
    } else {
      onSeleccionarPunto?.(null);
    }

    if (autoIniciarReproduccion && puntos.length > 1) {
      setTimeout(() => setReproduciendo(true), 200);
    }
  };

  // Temporizador de reproducción
  const detenerReproduccion = () => {
    setReproduciendo(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (!reproduciendo) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (puntosRuta.length <= 1) {
      setReproduciendo(false);
      return;
    }

    // Intervalo de avance según velocidad (base: 600ms a 1x)
    const intervaloMs = Math.max(80, Math.round(600 / velocidad));

    timerRef.current = setInterval(() => {
      setIndiceActual((prev) => {
        if (prev >= puntosRuta.length - 1) {
          detenerReproduccion();
          return prev;
        }
        const siguiente = prev + 1;
        onSeleccionarPunto?.(puntosRuta[siguiente]);
        return siguiente;
      });
    }, intervaloMs);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [reproduciendo, velocidad, puntosRuta]);

  // Controles del reproductor
  const handleTogglePlay = () => {
    if (puntosRuta.length === 0) return;

    if (reproduciendo) {
      detenerReproduccion();
    } else {
      if (indiceActual >= puntosRuta.length - 1) {
        setIndiceActual(0);
        onSeleccionarPunto?.(puntosRuta[0]);
      }
      setReproduciendo(true);
    }
  };

  const handlePasoAnterior = () => {
    detenerReproduccion();
    if (indiceActual > 0) {
      const nuevo = indiceActual - 1;
      setIndiceActual(nuevo);
      onSeleccionarPunto?.(puntosRuta[nuevo]);
    }
  };

  const handlePasoSiguiente = () => {
    detenerReproduccion();
    if (indiceActual < puntosRuta.length - 1) {
      const nuevo = indiceActual + 1;
      setIndiceActual(nuevo);
      onSeleccionarPunto?.(puntosRuta[nuevo]);
    }
  };

  const handleReiniciar = () => {
    detenerReproduccion();
    if (puntosRuta.length > 0) {
      setIndiceActual(0);
      onSeleccionarPunto?.(puntosRuta[0]);
    }
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    detenerReproduccion();
    const idx = parseInt(e.target.value, 10);
    if (!isNaN(idx) && idx >= 0 && idx < puntosRuta.length) {
      setIndiceActual(idx);
      onSeleccionarPunto?.(puntosRuta[idx]);
    }
  };

  const puntoActivo = puntosRuta[indiceActual] || puntoSeleccionado || null;

  // Cálculos dinámicos de telemetría para el Panel de Reproducción (Zona C)
  const metricasReproduccion = useMemo(() => {
    if (!recorridoActivo || puntosRuta.length === 0) {
      return {
        distanciaRecorrida: 0,
        segundosTranscurridos: 0,
        porcentaje: 0,
      };
    }
    const factor = puntosRuta.length > 1 ? indiceActual / (puntosRuta.length - 1) : 1;
    const distancia = Number((recorridoActivo.distanciaKm * factor).toFixed(2));
    const segundos = Math.round(recorridoActivo.duracionSegundos * factor);
    const porcentaje = Math.round(factor * 100);

    return {
      distanciaRecorrida: distancia,
      segundosTranscurridos: segundos,
      porcentaje,
    };
  }, [recorridoActivo, indiceActual, puntosRuta.length]);

  const formatearSegundos = (seg: number) => {
    const s = Math.max(0, Math.round(seg));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) {
      return `${h}h ${m.toString().padStart(2, '0')}m ${sec.toString().padStart(2, '0')}s`;
    }
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  // Renderizado del Panel de Reproducción (Zona C)
  const renderPanelReproduccion = () => {
    if (!recorridoActivo) {
      return (
        <div
          style={{
            background: 'var(--bg-card, #ffffff)',
            borderRadius: '10px',
            border: '1px dashed var(--border-color, #cbd5e1)',
            padding: '24px',
            textAlign: 'center',
            color: 'var(--text-muted, #64748b)',
            fontSize: '13px',
          }}
        >
          <Route size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
          <b>Selecciona un recorrido histórico</b> para visualizar la telemetría y reproducir el trayecto sobre el mapa.
        </div>
      );
    }

    return (
      <div
        style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: '10px',
          border: '1.5px solid #0284c7',
          padding: '16px',
          boxShadow: '0 4px 14px rgba(2, 132, 199, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {/* Cabecera de Telemetría y Badge de Modo Histórico */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: reproduciendo ? '#059669' : '#0284c7',
                animation: reproduciendo ? 'pulse 1.2s infinite' : 'none',
              }}
            />
            <b style={{ fontSize: '13px', color: 'var(--text-color, #0f172a)' }}>
              {reproduciendo ? 'Reproduciendo Recorrido Histórico…' : 'Panel de Reproducción Cronológica'}
            </b>
            <Badge tone="navy">RUTA HISTÓRICA — {recorridoActivo.proveedorTrazado || 'OSRM'}</Badge>
          </div>

          {/* Selector de Velocidad */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>Velocidad:</span>
            {([1, 2, 3, 4] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVelocidad(v)}
                style={{
                  background: velocidad === v ? '#0284c7' : '#f1f5f9',
                  color: velocidad === v ? '#ffffff' : '#475569',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {v}x
              </button>
            ))}
          </div>
        </div>

        {/* Datos Clave del Viaje en Tarjeta Compacta */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: '8px',
            background: 'var(--bg-subtle, #f8fafc)',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid var(--border-color, #e2e8f0)',
          }}
        >
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>OPERACIÓN / VENTA</span>
            <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>
              {recorridoActivo.numeroOperacion || recorridoActivo.codigoEnvio}
            </b>
          </div>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>CONDUCTOR</span>
            <b style={{ fontSize: '12px', color: '#0284c7' }}>{recorridoActivo.conductorNombre}</b>
          </div>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>VEHÍCULO</span>
            <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>{recorridoActivo.vehiculoPlaca}</b>
          </div>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>DESTINATARIO</span>
            <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>{recorridoActivo.destinoNombre}</b>
          </div>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>DISTANCIA TOTAL</span>
            <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>{recorridoActivo.distanciaKm} km</b>
          </div>
          <div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)', display: 'block' }}>DURACIÓN VIAJE</span>
            <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>
              {formatearSegundos(recorridoActivo.duracionSegundos)}
            </b>
          </div>
        </div>

        {/* Barra Deslizante (Progress Slider) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted, #64748b)', marginBottom: '4px' }}>
            <span>
              Punto <b>{puntosRuta.length > 0 ? indiceActual + 1 : 0}</b> de <b>{puntosRuta.length}</b> ·{' '}
              <b style={{ color: '#0284c7' }}>{metricasReproduccion.distanciaRecorrida} km</b> recorridos
            </span>
            <span style={{ color: '#0284c7', fontWeight: 700 }}>{metricasReproduccion.porcentaje}%</span>
            <span>
              Tiempo: <b>{formatearSegundos(metricasReproduccion.segundosTranscurridos)}</b> /{' '}
              {formatearSegundos(recorridoActivo.duracionSegundos)}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0, puntosRuta.length - 1)}
            value={indiceActual}
            onChange={handleSliderChange}
            disabled={puntosRuta.length <= 1}
            style={{
              width: '100%',
              cursor: puntosRuta.length > 1 ? 'pointer' : 'default',
              accentColor: '#0284c7',
            }}
          />
        </div>

        {/* Controles Interactivos de Reproducción */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={handleReiniciar}
            disabled={puntosRuta.length <= 1}
            title="Reiniciar reproducción desde el primer punto"
            style={{ padding: '6px 12px' }}
          >
            <RotateCcw size={15} />
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={handlePasoAnterior}
            disabled={indiceActual <= 0}
            title="Retroceder al punto anterior"
            style={{ padding: '6px 12px' }}
          >
            <SkipBack size={16} />
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleTogglePlay}
            disabled={puntosRuta.length <= 1}
            style={{
              background: reproduciendo ? '#d97706' : '#0284c7',
              borderColor: reproduciendo ? '#b45309' : '#0369a1',
              padding: '6px 24px',
              height: '38px',
              fontSize: '13px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {reproduciendo ? (
              <>
                <Pause size={16} /> Pausar
              </>
            ) : (
              <>
                <Play size={16} /> {indiceActual >= puntosRuta.length - 1 ? 'Reiniciar y reproducir' : 'Reproducir recorrido'}
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={handlePasoSiguiente}
            disabled={indiceActual >= puntosRuta.length - 1}
            title="Avanzar al siguiente punto"
            style={{ padding: '6px 12px' }}
          >
            <SkipForward size={16} />
          </button>
        </div>
      </div>
    );
  };

  // Renderizado del Panel de Filtros e Historial (Zona A)
  const renderPanelFiltrosEHistorial = () => {
    return (
      <div
        style={{
          background: 'var(--bg-card, #ffffff)',
          borderRadius: '10px',
          border: '1px solid var(--border-color, #cbd5e1)',
          padding: '16px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* Cabecera Zona A */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#e0f2fe',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <History size={18} />
            </div>
            <div>
              <b style={{ fontSize: '14px', color: 'var(--text-color, #0f172a)' }}>Historial de recorridos</b>
              <span style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', display: 'block' }}>
                Viajes persistidos en Cloud Firestore
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={cargarRecorridos}
            disabled={cargando}
            style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Refrescar historial desde Firestore"
          >
            <RefreshCw size={13} className={cargando ? 'spin' : ''} />
            <span>{cargando ? 'Cargando…' : 'Refrescar'}</span>
          </button>
        </div>

        {/* Filtro por Conductor con Botón para Abrir Modal */}
        <div>
          <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px' }}>
            CONDUCTOR ASIGNADO
          </label>
          <div
            onClick={() => setModalConductorAbierto(true)}
            style={{
              border: '1px solid var(--border-color, #cbd5e1)',
              borderRadius: '6px',
              padding: '8px 12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-subtle, #f8fafc)',
              transition: 'border-color 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <User size={15} color="#0284c7" />
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-color, #0f172a)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {conductorFiltroNombre}
              </span>
            </div>
            <span style={{ fontSize: '11px', color: '#0284c7', fontWeight: 700, flexShrink: 0 }}>
              Cambiar conductor
            </span>
          </div>
        </div>

        {/* Buscador de Recorridos */}
        <div style={{ position: 'relative' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted, #94a3b8)',
            }}
          />
          <input
            type="text"
            className="input"
            placeholder="Buscar por operación, destino, placa..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') cargarRecorridos();
            }}
            style={{
              width: '100%',
              paddingLeft: '32px',
              paddingRight: busqueda ? '32px' : '10px',
              height: '34px',
              fontSize: '12px',
            }}
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                setTimeout(cargarRecorridos, 50);
              }}
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted, #94a3b8)',
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filtro por Tipo de Recorrido: GPS Real vs Simulado */}
        <div>
          <label style={{ fontSize: '10px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
            ORIGEN DE DATOS
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'gps_real', label: 'GPS Real' },
              { id: 'simulado', label: 'Simulador' },
            ].map((opc) => (
              <button
                key={opc.id}
                type="button"
                onClick={() => setFiltroModo(opc.id as any)}
                style={{
                  padding: '5px 8px',
                  borderRadius: '5px',
                  border: `1px solid ${filtroModo === opc.id ? '#0284c7' : '#cbd5e1'}`,
                  background: filtroModo === opc.id ? '#0284c7' : '#f8fafc',
                  color: filtroModo === opc.id ? '#ffffff' : '#475569',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {opc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtro Rápido por Período: 12h, 24h, 48h, Todos, Personalizado */}
        <div>
          <label style={{ fontSize: '10px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>
            PERÍODO DE TIEMPO
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
            {[
              { id: 'todos', label: 'Todo' },
              { id: '12h', label: '12h' },
              { id: '24h', label: '24h' },
              { id: '48h', label: '48h' },
              { id: 'personalizado', label: 'Rango' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setFiltroPeriodo(p.id as any)}
                style={{
                  padding: '4px 6px',
                  borderRadius: '5px',
                  border: `1px solid ${filtroPeriodo === p.id ? '#0f172a' : '#cbd5e1'}`,
                  background: filtroPeriodo === p.id ? '#0f172a' : '#ffffff',
                  color: filtroPeriodo === p.id ? '#ffffff' : '#475569',
                  fontSize: '10px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtros Secundarios: Fechas cuando es Personalizado */}
        {filtroPeriodo === 'personalizado' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ fontSize: '10px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: '2px' }}>
                DESDE
              </label>
              <input
                type="date"
                className="input"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                style={{ width: '100%', height: '30px', fontSize: '11px', padding: '2px 6px' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '10px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: '2px' }}>
                HASTA
              </label>
              <input
                type="date"
                className="input"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                style={{ width: '100%', height: '30px', fontSize: '11px', padding: '2px 6px' }}
              />
            </div>
          </div>
        )}

        {/* Lista de Recorridos Encontrados */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>
              RECORRIDOS ENCONTRADOS ({recorridos.length})
            </span>
            {errorConsulta && (
              <span style={{ fontSize: '10px', color: '#dc2626' }}>Error de conexión</span>
            )}
          </div>

          <div
            style={{
              maxHeight: '440px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              paddingRight: '4px',
            }}
          >
            {cargando ? (
              <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                Consultando viajes en Firestore...
              </div>
            ) : recorridos.length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  background: 'var(--bg-subtle, #f8fafc)',
                  borderRadius: '8px',
                  border: '1px dashed var(--border-color, #cbd5e1)',
                }}
              >
                <Route size={24} color="#94a3b8" style={{ margin: '0 auto 6px' }} />
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-color, #0f172a)' }}>
                  No se encontraron recorridos históricos
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted, #64748b)', marginTop: '4px' }}>
                  Los viajes completados en el simulador se guardan automáticamente en Firestore al confirmar la entrega.
                </div>
              </div>
            ) : (
              recorridos.map((rec) => {
                const esActivo = recorridoActivo?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    style={{
                      border: `1.5px solid ${esActivo ? '#0284c7' : 'var(--border-color, #e2e8f0)'}`,
                      background: esActivo ? '#f0f9ff' : 'var(--bg-card, #ffffff)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {/* Fila 1: Operación, Fecha y Estado */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <b style={{ fontSize: '12px', color: 'var(--text-color, #0f172a)' }}>
                          {rec.numeroOperacion || rec.codigoEnvio}
                        </b>
                        <Badge tone={rec.modo === 'gps_real' ? 'ok' : 'navy'}>
                          {rec.modo === 'gps_real' ? 'GPS REAL' : 'SIMULADO'}
                        </Badge>
                        <Badge tone={rec.estado === 'entregado' ? 'ok' : undefined}>
                          {rec.estado.toUpperCase()}
                        </Badge>
                      </div>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)' }}>
                        {fmtDateTime(rec.fechaFin || rec.fechaEntrega || rec.fechaInicio || rec.creadoEn)}
                      </span>
                    </div>

                    {/* Fila 2: Conductor y Vehículo */}
                    <div style={{ fontSize: '11px', color: 'var(--text-muted, #475569)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <User size={12} color="#0284c7" /> <b>{rec.conductorNombre}</b>
                      </span>
                      <span>·</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Truck size={12} /> {rec.vehiculoPlaca}
                      </span>
                    </div>

                    {/* Fila 3: Origen ➔ Destino */}
                    <div style={{ fontSize: '11px', color: 'var(--text-color, #0f172a)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={12} color="#059669" />
                      <span style={{ fontWeight: 600 }}>{rec.origenNombre || 'Origen'}</span>
                      <span style={{ color: 'var(--text-muted, #94a3b8)' }}>➔</span>
                      <MapPin size={12} color="#dc2626" />
                      <span style={{ fontWeight: 600 }}>{rec.destinoNombre || 'Destino'}</span>
                    </div>

                    {/* Fila 4: Distancia, Duración y Acciones */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderTop: '1px solid var(--border-color, #e2e8f0)',
                        paddingTop: '6px',
                        marginTop: '2px',
                      }}
                    >
                      <div style={{ fontSize: '10px', color: 'var(--text-muted, #64748b)' }}>
                        <b>{rec.distanciaKm} km</b> · {formatearSegundos(rec.duracionSegundos)}
                      </div>

                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => seleccionarRecorrido(rec, false)}
                          style={{
                            fontSize: '11px',
                            padding: '3px 8px',
                            fontWeight: 600,
                            background: esActivo ? '#ffffff' : undefined,
                          }}
                        >
                          Ver recorrido
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => seleccionarRecorrido(rec, true)}
                          style={{
                            fontSize: '11px',
                            padding: '3px 8px',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          <Play size={11} /> Reproducir
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {mapaComponent ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(380px, 440px) 1fr', gap: '20px', alignItems: 'start' }}>
          {/* Zona A: Panel de filtros e historial */}
          {renderPanelFiltrosEHistorial()}

          {/* Zona B y C: Mapa geográfico y Panel de reproducción */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {mapaComponent({
              puntosHistorial: puntosRuta,
              puntoActivo,
              onSeleccionarPunto: (pt) => {
                const idx = puntosRuta.findIndex((p) => p.id === pt.id);
                if (idx >= 0) setIndiceActual(idx);
                onSeleccionarPunto?.(pt);
              },
            })}
            {renderPanelReproduccion()}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {renderPanelFiltrosEHistorial()}
          {renderPanelReproduccion()}
        </div>
      )}

      {/* Modal de Selección de Conductores con Historial */}
      <ModalSeleccionConductorHistorial
        open={modalConductorAbierto}
        onClose={() => setModalConductorAbierto(false)}
        conductores={conductoresConHistorial}
        conductorSeleccionadoUid={conductorFiltroUid}
        onSeleccionarConductor={(uid, nombre) => {
          setConductorFiltroUid(uid);
          setConductorFiltroNombre(nombre);
        }}
        cargando={cargandoConductores}
      />
    </>
  );
}
