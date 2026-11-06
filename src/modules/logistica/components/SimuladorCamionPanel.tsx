import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  FastForward,
  Info,
  MapPin,
  Maximize2,
  Navigation,
  Pause,
  Play,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Route as RouteIcon,
  ShieldAlert,
  StopCircle,
  Truck,
  User,
  Warehouse,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../../core/ui/Kit';
import type { CoordenadaGps, EnvioDespacho } from '../../../core/types';
import {
  calcularPosicionInterpolada,
  DURACION_BASE_SIMULACION_SEG,
  obtenerRutaVialOSRM,
  registrarEventoSimulacion,
  validarRequisitosSimulacion,
  type EstadoSimulacion,
  type EstadoSimulador,
  type RutaVial,
  type VelocidadSimulacion,
} from '../simulador.service';
import { normalizarEstadoEnvio, actualizarEstadoEnvio } from '../envios.service';
import { fmtDateTime } from '../../../core/format';
import { ModalDetalleEnvioSimulado } from './ModalDetalleEnvioSimulado';
import { ModalConfirmacionEntregaSimulador } from './ModalConfirmacionEntregaSimulador';
import { ModalSeleccionRecorrido } from './ModalSeleccionRecorrido';

interface SimuladorCamionPanelProps {
  envios: EnvioDespacho[];
  envioSeleccionado: EnvioDespacho | null;
  onSeleccionarEnvio: (e: EnvioDespacho | null) => void;
  onActualizarEstadoSimulador: (st: EstadoSimulador) => void;
  onAbrirGestionEnvio?: (e: EnvioDespacho) => void;
  onIniciarGeolocalizacion?: (punto: any) => void;
  usuarioActual: { uid?: string; nombre?: string; email?: string; rol?: string };
}

export function SimuladorCamionPanel({
  envios,
  envioSeleccionado,
  onSeleccionarEnvio,
  onActualizarEstadoSimulador,
  onAbrirGestionEnvio,
  onIniciarGeolocalizacion,
  usuarioActual,
}: SimuladorCamionPanelProps) {
  const [rutaVial, setRutaVial] = useState<RutaVial | null>(null);
  const [cargandoRuta, setCargandoRuta] = useState(false);
  const [errorRuta, setErrorRuta] = useState<string | null>(null);

  // Estados de control del motor de animación
  const [estadoSim, setEstadoSim] = useState<EstadoSimulacion>('no_iniciada');
  const [velocidad, setVelocidad] = useState<VelocidadSimulacion>(1);
  const [progreso, setProgreso] = useState<number>(0); // 0 a 100
  const [tiempoTranscurridoSeg, setTiempoTranscurridoSeg] = useState<number>(0);
  const [horaSalida, setHoraSalida] = useState<string | null>(null);
  const [horaEstimadaLlegada, setHoraEstimadaLlegada] = useState<string | null>(null);

  // Posición actual interpolada
  const [posicionActual, setPosicionActual] = useState<CoordenadaGps | null>(null);
  const [rumboActual, setRumboActual] = useState<number>(0);

  // Modal de 13 puntos
  const [modalDetalleAbierto, setModalDetalleAbierto] = useState(false);
  // Modal de confirmación de entrega al llegar a destino
  const [modalConfirmacionEntregaAbierto, setModalConfirmacionEntregaAbierto] = useState(false);
  // Modal de selección visual de recorrido
  const [modalSeleccionRecorridoAbierto, setModalSeleccionRecorridoAbierto] = useState(false);

  // Referencias para la animación por requestAnimationFrame
  const animFrameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);
  const progresoRef = useRef<number>(0);
  progresoRef.current = progreso;
  const velocidadRef = useRef<VelocidadSimulacion>(1);
  velocidadRef.current = velocidad;
  const estadoSimRef = useRef<EstadoSimulacion>('no_iniciada');
  estadoSimRef.current = estadoSim;
  const rutaVialRef = useRef<RutaVial | null>(null);
  rutaVialRef.current = rutaVial;

  // Diagnóstico de requisitos
  const diagnostico = validarRequisitosSimulacion(envioSeleccionado);

  // Cargar ruta vial desde OSRM cuando cambie el envío y tenga requisitos válidos
  useEffect(() => {
    detenerAnimacion();
    setEstadoSim('no_iniciada');
    setProgreso(0);
    setTiempoTranscurridoSeg(0);
    setHoraSalida(null);
    setHoraEstimadaLlegada(null);
    setPosicionActual(null);
    setRutaVial(null);
    setErrorRuta(null);

    if (
      envioSeleccionado &&
      diagnostico.valido &&
      envioSeleccionado.origenCoordenadas &&
      envioSeleccionado.destinoCoordenadas
    ) {
      void cargarRuta(envioSeleccionado.origenCoordenadas, envioSeleccionado.destinoCoordenadas);
    }
  }, [envioSeleccionado?.id]);

  const cargarRuta = async (origen: CoordenadaGps, destino: CoordenadaGps) => {
    setCargandoRuta(true);
    setErrorRuta(null);
    try {
      const ruta = await obtenerRutaVialOSRM(origen, destino);
      setRutaVial(ruta);
      if (ruta.puntosDetallados.length > 0) {
        setPosicionActual({
          lat: ruta.puntosDetallados[0].lat,
          lng: ruta.puntosDetallados[0].lng,
        });
        setRumboActual(ruta.puntosDetallados[0].rumbo);
      }
    } catch (err: any) {
      console.warn('[SimuladorCamionPanel] Error obteniendo ruta vial:', err);
      setErrorRuta(err.message || 'No se pudo obtener la ruta vial real.');
    } finally {
      setCargandoRuta(false);
    }
  };

  // Notificar al componente padre de cada actualización del estado del simulador
  useEffect(() => {
    const distTotal = rutaVial?.distanciaTotalKm ?? envioSeleccionado?.distanciaEstimadaKm ?? 0;
    const distRecorrida = Number(((distTotal * progreso) / 100).toFixed(2));
    const distRestante = Number((distTotal - distRecorrida).toFixed(2));

    const duracionSimSeg = DURACION_BASE_SIMULACION_SEG / velocidad;
    const tRestanteSeg = Math.max(0, Math.round(duracionSimSeg * (1 - progreso / 100)));

    onActualizarEstadoSimulador({
      envioId: envioSeleccionado?.id ?? null,
      estado: estadoSim,
      velocidad,
      progreso,
      posicionActual,
      rumboActual,
      distanciaRecorridaKm: distRecorrida,
      distanciaRestanteKm: distRestante,
      tiempoTranscurridoSeg,
      tiempoRestanteSeg: tRestanteSeg,
      horaSalidaEstimada: horaSalida,
      horaLlegadaEstimada: horaEstimadaLlegada,
      error: errorRuta,
      rutaVial,
    });
  }, [
    envioSeleccionado?.id,
    estadoSim,
    velocidad,
    progreso,
    posicionActual,
    rumboActual,
    tiempoTranscurridoSeg,
    horaSalida,
    horaEstimadaLlegada,
    errorRuta,
    rutaVial,
  ]);

  // Bucle de animación suave con requestAnimationFrame
  const iniciarAnimacion = () => {
    if (!rutaVial || rutaVial.puntosDetallados.length < 2) return;

    // Garantizar que no existan bucles de animación duplicados corriendo en paralelo
    detenerAnimacion();

    if (!horaSalida) {
      const salidaIso = new Date().toISOString();
      setHoraSalida(salidaIso);

      // Calcular ETA estimada demostrativa
      const duracionRealMin = rutaVial.duracionEstimadaMinutos;
      const llegada = new Date();
      llegada.setMinutes(llegada.getMinutes() + duracionRealMin);
      setHoraEstimadaLlegada(llegada.toISOString());

      // Registrar inicio en el historial del envío y avanzar a en_transito si corresponde
      if (envioSeleccionado) {
        const st = normalizarEstadoEnvio(envioSeleccionado.estado);
        if (st === 'pendiente' || st === 'preparado') {
          void actualizarEstadoEnvio(
            envioSeleccionado.id,
            'en_transito',
            {
              uid: usuarioActual.uid || 'simulador-vial',
              nombre: usuarioActual.nombre || 'Simulador Vial',
              email: usuarioActual.email,
              rol: usuarioActual.rol,
            },
            {
              notas: `Ruta iniciada en el Simulador Vial (Distancia: ${rutaVial.distanciaTotalKm.toFixed(1)} km).`,
            }
          )
            .then((envActualizado) => {
              onSeleccionarEnvio(envActualizado);
            })
            .catch((err) => {
              console.warn('[SimuladorCamionPanel] Advertencia al avanzar estado a en_transito:', err?.message);
            });
        }

        void registrarEventoSimulacion(envioSeleccionado.id, 'inicio', usuarioActual, {
          progreso: 0,
          distanciaKm: rutaVial.distanciaTotalKm,
        });
      }
    }

    setEstadoSim('en_curso');
    lastTimestampRef.current = null;

    const animar = (timestamp: number) => {
      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }

      const deltaMs = timestamp - lastTimestampRef.current;
      lastTimestampRef.current = timestamp;

      // Duración de la simulación a velocidad actual (75s base / velocidad)
      const duracionTotalSeg = DURACION_BASE_SIMULACION_SEG / velocidadRef.current;
      const incrementoProgreso = (deltaMs / (duracionTotalSeg * 1000)) * 100;

      const nuevoProgreso = Math.min(100, progresoRef.current + incrementoProgreso);
      progresoRef.current = nuevoProgreso;
      setProgreso(nuevoProgreso);
      setTiempoTranscurridoSeg((prev) => prev + deltaMs / 1000);

      // Calcular posición y rumbo interpolados en la carretera
      if (rutaVialRef.current) {
        const distTotal = rutaVialRef.current.distanciaTotalKm;
        const distRecorrida = (distTotal * nuevoProgreso) / 100;
        const { posicion, rumbo } = calcularPosicionInterpolada(
          rutaVialRef.current.puntosDetallados,
          distRecorrida
        );
        setPosicionActual(posicion);
        setRumboActual(rumbo);
      }

      if (nuevoProgreso >= 100) {
        // LLEGADA AL DESTINO (100% de la ruta vial)
        detenerAnimacion();
        setEstadoSim('completada');

        if (rutaVialRef.current && rutaVialRef.current.puntosDetallados.length > 0) {
          const ultimoPunto = rutaVialRef.current.puntosDetallados[rutaVialRef.current.puntosDetallados.length - 1];
          setPosicionActual({ lat: ultimoPunto.lat, lng: ultimoPunto.lng });
          setRumboActual(ultimoPunto.rumbo);
        }

        if (envioSeleccionado && rutaVialRef.current) {
          void registrarEventoSimulacion(envioSeleccionado.id, 'completada', usuarioActual, {
            progreso: 100,
            distanciaKm: rutaVialRef.current.distanciaTotalKm,
          });

          // Si el envío aún no está marcado como entregado, abrir modal de confirmación
          if (normalizarEstadoEnvio(envioSeleccionado.estado) !== 'entregado') {
            setModalConfirmacionEntregaAbierto(true);
          }
        }
      } else {
        animFrameRef.current = requestAnimationFrame(animar);
      }
    };

    animFrameRef.current = requestAnimationFrame(animar);
  };

  const pausarAnimacion = () => {
    detenerAnimacion();
    setEstadoSim('pausada');
  };

  const reanudarAnimacion = () => {
    iniciarAnimacion();
  };

  const reiniciarAnimacion = () => {
    detenerAnimacion();
    progresoRef.current = 0;
    setProgreso(0);
    setTiempoTranscurridoSeg(0);
    setEstadoSim('no_iniciada');
    setHoraSalida(null);
    setHoraEstimadaLlegada(null);
    if (rutaVial && rutaVial.puntosDetallados.length > 0) {
      setPosicionActual({
        lat: rutaVial.puntosDetallados[0].lat,
        lng: rutaVial.puntosDetallados[0].lng,
      });
      setRumboActual(rutaVial.puntosDetallados[0].rumbo);
    }
  };

  const finalizarAnimacionManual = () => {
    const progresoFinal = progresoRef.current;
    detenerAnimacion();
    setEstadoSim('finalizada_manual');

    if (envioSeleccionado && rutaVialRef.current) {
      void registrarEventoSimulacion(envioSeleccionado.id, 'finalizada_manual', usuarioActual, {
        progreso: progresoFinal,
        distanciaKm: (rutaVialRef.current.distanciaTotalKm * progresoFinal) / 100,
      });
    }
  };

  const detenerAnimacion = () => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    lastTimestampRef.current = null;
  };

  // Liberar recursos al desmontar
  useEffect(() => {
    return () => {
      detenerAnimacion();
    };
  }, []);

  const formatSegundos = (seg: number) => {
    const s = Math.max(0, Math.round(seg));
    const m = Math.floor(s / 60);
    const resto = s % 60;
    return `${m.toString().padStart(2, '0')}:${resto.toString().padStart(2, '0')}`;
  };

  const distTotalKm = rutaVial?.distanciaTotalKm ?? envioSeleccionado?.distanciaEstimadaKm ?? 0;
  const distRecorridaKm = Number(((distTotalKm * progreso) / 100).toFixed(2));
  const distRestanteKm = Number(Math.max(0, distTotalKm - distRecorridaKm).toFixed(2));
  const distanciaRecorridaKm = distRecorridaKm;
  const distanciaRestanteKm = distRestanteKm;

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '12px',
        padding: '18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
      }}
    >
      {/* Encabezado Profesional de Seguimiento de Transporte */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                background: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '11px',
                fontWeight: 800,
                padding: '3px 8px',
                borderRadius: '6px',
                border: '1px solid #bfdbfe',
              }}
            >
              SEGUIMIENTO DE TRANSPORTE
            </span>
            <span style={{ fontSize: '11px', color: '#64748b' }}>
              Geometría vial OSRM · Monitoreo de rutas de distribución
            </span>
          </div>
          <h3 style={{ margin: '6px 0 2px 0', color: '#0f172a', fontSize: '18px' }}>
            Monitoreo y Seguimiento de Rutas de Entrega
          </h3>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setModalSeleccionRecorridoAbierto(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontWeight: 700,
              fontSize: '12px',
              padding: '6px 14px',
              background: '#0284c7',
              borderColor: '#0369a1',
            }}
          >
            <Compass size={14} />
            {envioSeleccionado ? 'Cambiar recorrido' : 'Seleccionar recorrido'}
          </button>

          {envioSeleccionado && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setModalDetalleAbierto(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#f8fafc',
                color: '#334155',
                border: '1px solid #cbd5e1',
                fontWeight: 600,
                fontSize: '12px',
              }}
            >
              <Maximize2 size={13} /> Ficha del envío
            </button>
          )}
        </div>
      </div>

      {/* Tarjeta del Recorrido Activo / Selección Visual */}
      {envioSeleccionado ? (
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', fontFamily: 'monospace' }}>
                  {envioSeleccionado.numeroOperacion || envioSeleccionado.referenciaOrigenId || 'OPERACIÓN'}
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  Código: <b style={{ color: '#334155' }}>{envioSeleccionado.id}</b>
                </span>
                <Badge tone="navy">{envioSeleccionado.tipoOrigen.toUpperCase()}</Badge>
                {normalizarEstadoEnvio(envioSeleccionado.estado) === 'entregado' ? (
                  <Badge tone="ok">Entregado</Badge>
                ) : normalizarEstadoEnvio(envioSeleccionado.estado) === 'en_transito' ? (
                  <Badge tone="navy">En tránsito</Badge>
                ) : normalizarEstadoEnvio(envioSeleccionado.estado) === 'preparado' ? (
                  <Badge tone="warn">Preparado</Badge>
                ) : (
                  <Badge>Pendiente</Badge>
                )}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginTop: '4px' }}>
                {envioSeleccionado.destinoNombre || envioSeleccionado.clienteNombre || 'Cliente Registrado'}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  background: '#ffffff',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#0369a1',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <RouteIcon size={13} />
                <span>Distancia estimada: {distTotalKm.toFixed(1)} km</span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setModalSeleccionRecorridoAbierto(true)}
                style={{ fontSize: '11px', padding: '4px 10px' }}
              >
                Cambiar
              </button>
            </div>
          </div>

          {/* Trayecto Origen ➔ Destino */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '10px 12px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '10px',
              fontSize: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <Warehouse size={15} style={{ color: '#0284c7', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                  Origen (Almacén)
                </span>
                <div style={{ fontWeight: 650, color: '#1e293b' }}>{envioSeleccionado.origenNombre}</div>
                {envioSeleccionado.origenDireccion && (
                  <div style={{ fontSize: '11px', color: '#64748b' }}>{envioSeleccionado.origenDireccion}</div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <MapPin size={15} style={{ color: '#dc2626', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                  Destino (Entrega)
                </span>
                <div style={{ fontWeight: 650, color: '#1e293b' }}>
                  {envioSeleccionado.destinoDireccion || 'Dirección de destino registrada'}
                </div>
              </div>
            </div>
          </div>

          {/* Conductor y Vehículo */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '12px',
              color: '#475569',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={14} style={{ color: '#0284c7' }} />
              <span>Conductor: <b style={{ color: '#0f172a' }}>{envioSeleccionado.conductorNombre || 'Sin asignar'}</b></span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Truck size={14} style={{ color: '#0284c7' }} />
              <span>Placa: <b style={{ color: '#0f172a' }}>{envioSeleccionado.vehiculoPlaca || 'Sin asignar'}</b> {envioSeleccionado.vehiculoMarca ? `(${envioSeleccionado.vehiculoMarca})` : ''}</span>
            </div>
          </div>

          {/* Aviso contextual si el envío ya fue entregado */}
          {normalizarEstadoEnvio(envioSeleccionado.estado) === 'entregado' && (
            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '6px',
                padding: '8px 10px',
                fontSize: '11px',
                color: '#166534',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <CheckCircle2 size={15} color="#16a34a" style={{ flexShrink: 0 }} />
              <div>
                <b>Envío entregado en operaciones reales:</b> Puedes revisar el trazado completo y monitorear el recorrido realizado. El estado de entrega física y el historial del ERP permanecen 100% protegidos e intactos.
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Estado vacío cuando no hay envío seleccionado */
        <div
          style={{
            padding: '24px 20px',
            textAlign: 'center',
            background: '#f8fafc',
            border: '2px dashed #cbd5e1',
            borderRadius: '10px',
            color: '#64748b',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <RouteIcon size={32} color="#94a3b8" />
          <div>
            <div style={{ fontWeight: 700, color: '#334155', fontSize: '14px' }}>
              Ningún recorrido seleccionado
            </div>
            <div style={{ fontSize: '12px', marginTop: '4px', maxWidth: '420px' }}>
              Consulta las órdenes de despacho y ventas disponibles para trazar su ruta vial en el mapa geográfico.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModalSeleccionRecorridoAbierto(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 700,
              padding: '8px 18px',
              background: '#0284c7',
              borderColor: '#0369a1',
            }}
          >
            <Compass size={15} />
            Seleccionar recorrido
          </button>
        </div>
      )}

      {/* DIAGNÓSTICO DE REQUISITOS (Sección 1) */}
      {envioSeleccionado && !diagnostico.valido && (
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '10px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400e', fontWeight: 700, fontSize: '13px' }}>
            <AlertTriangle size={17} />
            <span>Requisitos obligatorios pendientes para iniciar el recorrido:</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
            {diagnostico.requisitos.map((req) => (
              <div
                key={req.clave}
                style={{
                  background: req.cumplido ? '#f0fdf4' : '#ffffff',
                  border: `1px solid ${req.cumplido ? '#bbf7d0' : '#fecaca'}`,
                  borderRadius: '6px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                }}
              >
                {req.cumplido ? (
                  <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                ) : (
                  <XCircle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                )}
                <div style={{ fontSize: '12px', flex: 1 }}>
                  <div style={{ fontWeight: 700, color: req.cumplido ? '#166534' : '#991b1b' }}>
                    {req.titulo}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px' }}>
                    {req.detalle}
                  </div>
                  {!req.cumplido && req.accionSugerida === 'asignar_personal' && onAbrirGestionEnvio && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onAbrirGestionEnvio(envioSeleccionado)}
                      style={{ marginTop: '6px', fontSize: '11px', padding: '2px 8px' }}
                    >
                      Asignar conductor y vehículo
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: '11px', color: '#b45309', fontWeight: 600 }}>
            ⚠️ El seguimiento del recorrido permanece bloqueado hasta que se completen todos los requisitos obligatorios.
          </div>
        </div>
      )}

      {/* ESTADO DE ERROR DE RUTA VIAL OSRM */}
      {errorRuta && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            padding: '12px 14px',
            color: '#991b1b',
            fontSize: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginBottom: '4px' }}>
            <ShieldAlert size={16} />
            <span>Fallo al obtener la ruta vial real desde el proveedor cartográfico OSRM:</span>
          </div>
          <div>{errorRuta}</div>
          <div style={{ marginTop: '6px', fontSize: '11px', color: '#7f1d1d' }}>
            <b>Regla obligatoria:</b> No se sustituirá la carretera real por una línea recta ni una geometría inventada. Verifique su conexión y reintente.
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (envioSeleccionado?.origenCoordenadas && envioSeleccionado?.destinoCoordenadas) {
                void cargarRuta(envioSeleccionado.origenCoordenadas, envioSeleccionado.destinoCoordenadas);
              }
            }}
            style={{ marginTop: '8px' }}
          >
            <RefreshCw size={12} /> Reintentar consulta OSRM
          </button>
        </div>
      )}

      {/* PANEL ACTIVO CUANDO LOS REQUISITOS ESTÁN CUMPLIDOS */}
      {envioSeleccionado && diagnostico.valido && (
        <>
          {/* Información de la Ruta Vial Obtenida */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
                PROVEEDOR VIAL OSRM · GEOMETRÍA REAL
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
                {rutaVial ? (
                  <span>
                    Ruta vial calculada: <b>{rutaVial.distanciaTotalKm} km</b> · ~{rutaVial.duracionEstimadaMinutos} min de viaje real estimado
                  </span>
                ) : cargandoRuta ? (
                  <span>Consultando carreteras en OSRM…</span>
                ) : (
                  <span>Ruta pendiente de carga</span>
                )}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                Origen: <b>{envioSeleccionado.origenNombre}</b> ➔ Destino: <b>{envioSeleccionado.destinoNombre || 'Cliente'}</b>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {cargandoRuta && <RefreshCw size={16} className="spin" color="#7c3aed" />}
              {rutaVial && (
                <span style={{ fontSize: '11px', background: '#ecfdf5', color: '#065f46', padding: '3px 8px', borderRadius: '4px', fontWeight: 700, border: '1px solid #a7f3d0' }}>
                  {rutaVial.coordenadas.length} vértices viales trazados
                </span>
              )}
            </div>
          </div>

          {/* BARRA DE PROGRESO Y MÉTRICAS EN VIVO */}
          <div
            style={{
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    background:
                      estadoSim === 'en_curso'
                        ? '#dcfce7'
                        : estadoSim === 'pausada'
                        ? '#fef3c7'
                        : estadoSim === 'completada'
                        ? '#dcfce7'
                        : '#f1f5f9',
                    color:
                      estadoSim === 'en_curso'
                        ? '#166534'
                        : estadoSim === 'pausada'
                        ? '#92400e'
                        : estadoSim === 'completada'
                        ? '#166534'
                        : '#475569',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  ESTADO: {estadoSim.toUpperCase()}
                </span>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Velocidad: <b>x{velocidad}</b>
                </span>
              </div>

              <div style={{ fontSize: '15px', fontWeight: 800, color: '#7c3aed' }}>
                {progreso.toFixed(1)}%
              </div>
            </div>

            {/* Barra de Progreso visual */}
            <div style={{ height: '10px', background: '#f1f5f9', borderRadius: '5px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.min(100, Math.max(0, progreso))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #7c3aed 0%, #a855f7 100%)',
                  transition: 'width 0.15s linear',
                }}
              />
            </div>

            {/* Métricas Numéricas en Tiempo Real (Sección 6) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '8px',
                marginTop: '4px',
              }}
            >
              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>DISTANCIA RECORRIDA</div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  {distRecorridaKm.toFixed(2)} km
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>DISTANCIA RESTANTE</div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  {distRestanteKm.toFixed(2)} km
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>TIEMPO TRANSCURRIDO</div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  {formatSegundos(tiempoTranscurridoSeg)}
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>HORA DE SALIDA</div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  {horaSalida ? fmtDateTime(horaSalida).split(' ')[1] : '—'}
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>LLEGADA ESTIMADA (ETA)</div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0284c7' }}>
                  {horaEstimadaLlegada ? fmtDateTime(horaEstimadaLlegada).split(' ')[1] : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* CONTROLES DE RECORRIDO Y MULTIPLICADORES DE VELOCIDAD */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              borderTop: '1px solid #f1f5f9',
              paddingTop: '12px',
            }}
          >
            {/* Botones de Acción */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {estadoSim === 'no_iniciada' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={iniciarAnimacion}
                  disabled={cargandoRuta || !rutaVial}
                  style={{
                    background: '#0284c7',
                    borderColor: '#0369a1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                  }}
                >
                  <Play size={16} /> Iniciar recorrido
                </button>
              )}

              {estadoSim === 'en_curso' && (
                <button
                  type="button"
                  className="btn"
                  onClick={pausarAnimacion}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fef3c7', color: '#92400e', borderColor: '#f59e0b', fontWeight: 600 }}
                >
                  <Pause size={16} /> Pausar recorrido
                </button>
              )}

              {estadoSim === 'pausada' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={reanudarAnimacion}
                  style={{ background: '#0284c7', borderColor: '#0369a1', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}
                >
                  <Play size={16} /> Reanudar recorrido
                </button>
              )}

              {(estadoSim === 'en_curso' || estadoSim === 'pausada') && (
                <button
                  type="button"
                  className="btn"
                  onClick={finalizarAnimacionManual}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#dc2626' }}
                >
                  <StopCircle size={16} /> Detener recorrido
                </button>
              )}

              {estadoSim === 'completada' &&
                envioSeleccionado &&
                normalizarEstadoEnvio(envioSeleccionado.estado) !== 'entregado' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setModalConfirmacionEntregaAbierto(true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: '#059669',
                      borderColor: '#047857',
                      color: '#ffffff',
                      fontWeight: 700,
                    }}
                  >
                    <CheckCircle2 size={16} /> Confirmar Entrega en Destino
                  </button>
                )}

              {(estadoSim === 'completada' || estadoSim === 'finalizada_manual' || progreso > 0) && (
                <button
                  type="button"
                  className="btn"
                  onClick={reiniciarAnimacion}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <RotateCcw size={15} /> Restablecer al origen
                </button>
              )}
            </div>

            {/* Selector de Velocidades de Demostración x1, x2, x3 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginRight: '4px' }}>
                Velocidad:
              </span>
              {([1, 2, 3] as VelocidadSimulacion[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVelocidad(v)}
                  style={{
                    background: velocidad === v ? '#0284c7' : '#f1f5f9',
                    color: velocidad === v ? '#ffffff' : '#475569',
                    border: `1px solid ${velocidad === v ? '#0369a1' : '#cbd5e1'}`,
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  x{v}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Modal con la ficha técnica del envío */}
      <ModalDetalleEnvioSimulado
        open={modalDetalleAbierto}
        onClose={() => setModalDetalleAbierto(false)}
        envio={envioSeleccionado}
        simulador={{
          envioId: envioSeleccionado?.id ?? null,
          estado: estadoSim,
          velocidad,
          progreso,
          posicionActual,
          rumboActual,
          distanciaRecorridaKm,
          distanciaRestanteKm,
          tiempoTranscurridoSeg,
          tiempoRestanteSeg: Math.max(0, Math.round((DURACION_BASE_SIMULACION_SEG / velocidad) * (1 - progreso / 100))),
          horaSalidaEstimada: horaSalida,
          horaLlegadaEstimada: horaEstimadaLlegada,
          error: errorRuta,
          rutaVial,
        }}
      />

      {/* Modal de Selección Visual de Recorridos */}
      <ModalSeleccionRecorrido
        open={modalSeleccionRecorridoAbierto}
        onClose={() => setModalSeleccionRecorridoAbierto(false)}
        envios={envios}
        envioSeleccionado={envioSeleccionado}
        onSeleccionarEnvio={(env) => {
          onSeleccionarEnvio(env);
        }}
      />

      {/* Modal de Confirmación de Entrega al completar la ruta vial */}
      <ModalConfirmacionEntregaSimulador
        open={modalConfirmacionEntregaAbierto}
        onClose={() => setModalConfirmacionEntregaAbierto(false)}
        envio={envioSeleccionado}
        rutaVial={rutaVial}
        tiempoTranscurridoSeg={tiempoTranscurridoSeg}
        usuarioActual={usuarioActual}
        onEntregaConfirmada={(envioActualizado) => {
          onSeleccionarEnvio(envioActualizado);
        }}
      />
    </div>
  );
}
