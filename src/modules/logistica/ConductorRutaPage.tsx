import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../core/auth';
import { auth } from '../../core/firebase';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FastForward,
  FileText,
  History,
  Layers,
  MapPin,
  Navigation,
  Package,
  Pause,
  Play,
  PlayCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Square,
  Truck,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import MapaPeru from './components/MapaPeru';
import {
  calcularDistanciaKm,
  obtenerUbicacionesLogistica,
  type PuntoLogistico,
} from './logistica.service';
import {
  consultarHistorialGpsConductor,
  gpsManager,
  type DatosConductorSesion,
} from './gps.service';
import {
  consultarRecorridosHistoricos,
} from './historial-recorridos.service';
import {
  actualizarEstadoEnvio,
  cerrarEntregaEnvio,
  normalizarEstadoEnvio,
  suscribirEnvios,
} from './envios.service';
import { obtenerRutaVialOSRM, type RutaVial } from './simulador.service';
import { ModalDetalleDespachoConductor } from './components/ModalDetalleDespachoConductor';
import { ModalConfirmacionEntregaSimulador } from './components/ModalConfirmacionEntregaSimulador';
import type {
  CoordenadaGps,
  EnvioDespacho,
  EstadoSeguimientoGps,
  FiltroPeriodoHistorial,
  RecorridoHistorico,
  RegistroHistorialGps,
  TelemetriaConductorLive,
} from '../../core/types';
import { Badge } from '../../core/ui/Kit';
import { fmtDateTime } from '../../core/format';

/**
 * =========================================================================
 * PORTAL DEL CONDUCTOR — SEGUIMIENTO GPS REAL (LINCEDINDUSTRY ERP)
 * =========================================================================
 * - Panel destacado «Mi ubicación GPS» con botones explícitos:
 *   «Compartir mi ubicación» y «Dejar de compartir mi ubicación».
 * - Detección real con navigator.geolocation.watchPosition y telemetría satelital.
 * - Sincronización instantánea con Firestore (/conductores_ubicacion/{uid}).
 * - Gestión completa de «Mis despachos asignados»:
 *   Pendiente -> Aceptado (Preparado) -> En Tránsito -> Llegada -> Entregado.
 * - Modal detallado de despacho con visualización de comprobante e items.
 * - Sección «Mi historial de recorridos» con filtros temporales y reproductor
 *   con velocidades x1, x2, x3, x4 en mapa.
 * - Proximidad a destino (<250m) y confirmación de entrega sin duplicar kardex.
 * - Diseño 100% responsive optimizado para smartphones y pantallas de escritorio.
 */
export default function ConductorRutaPage() {
  const { user, uid, rol, perfil } = useAuth();
  const authUid = auth?.currentUser?.uid || (uid && !uid.includes('@') ? uid : '') || perfil?.uid || user || '';
  const [ubicaciones] = useState(() => obtenerUbicacionesLogistica());
  const [mostrarMapa, setMostrarMapa] = useState(true);

  // Estados de telemetría y sensor GPS
  const [estadoGps, setEstadoGps] = useState<EstadoSeguimientoGps>('inactivo');
  const [telemetriaLive, setTelemetriaLive] = useState<TelemetriaConductorLive | null>(null);
  const [iniciandoGps, setIniciandoGps] = useState(false);
  const [deteniendoGps, setDeteniendoGps] = useState(false);

  const esActivo = estadoGps === 'activo' || estadoGps === 'rastreando' || estadoGps === 'en_vivo';
  const esErrorEscritura = estadoGps === 'error_escritura' || estadoGps === 'error_firestore';

  // Historial de posiciones en vivo
  const [filtroPeriodoLive, setFiltroPeriodoLive] = useState<FiltroPeriodoHistorial>('24h');
  const [historialPuntosLive, setHistorialPuntosLive] = useState<RegistroHistorialGps[]>([]);
  const [cargandoHistorialLive, setCargandoHistorialLive] = useState(false);

  // Estados de Envíos Asignados
  const [misEnvios, setMisEnvios] = useState<EnvioDespacho[]>([]);
  const [actualizandoEnvioId, setActualizandoEnvioId] = useState<string | null>(null);

  // Modales y Ruta Vial
  const [despachoModal, setDespachoModal] = useState<EnvioDespacho | null>(null);
  const [envioConfirmacion, setEnvioConfirmacion] = useState<EnvioDespacho | null>(null);
  const [envioEnfocado, setEnvioEnfocado] = useState<EnvioDespacho | null>(null);
  const [rutaVialActiva, setRutaVialActiva] = useState<RutaVial | null>(null);
  const [cargandoRutaVial, setCargandoRutaVial] = useState(false);

  // Estados de «Mi historial de recorridos»
  const [misRecorridos, setMisRecorridos] = useState<RecorridoHistorico[]>([]);
  const [filtroPeriodoRecorridos, setFiltroPeriodoRecorridos] = useState<'12h' | '24h' | '48h' | '3d' | 'todos'>('24h');
  const [cargandoRecorridos, setCargandoRecorridos] = useState(false);

  // Reproductor de Recorrido Histórico en Mapa
  const [recorridoEnReproduccion, setRecorridoEnReproduccion] = useState<RecorridoHistorico | null>(null);
  const [indiceReproduccion, setIndiceReproduccion] = useState(0);
  const [estaReproduciendo, setEstaReproduciendo] = useState(false);
  const [velocidadReproduccion, setVelocidadReproduccion] = useState<1 | 2 | 3 | 4>(1);
  const timerReproduccionRef = useRef<any>(null);

  const sedeCentral = ubicaciones.find((u) => u.tipo === 'sede_central');

  // Suscripción reactiva a los envíos asignados a este conductor
  useEffect(() => {
    if (!user) return;
    const desuscribir = suscribirEnvios(
      (lista) => {
        setMisEnvios(lista);
      },
      user,
      perfil?.email
    );
    return () => desuscribir();
  }, [user, perfil?.email]);

  // Envío activo en tránsito
  const envioEnTransito = useMemo(() => {
    return misEnvios.find((e) => normalizarEstadoEnvio(e.estado) === 'en_transito');
  }, [misEnvios]);

  // Suscripción a cambios de estado del GPS sin auto-iniciar
  useEffect(() => {
    if (!user && !authUid) return;

    const desuscribirEstado = gpsManager.onEstadoChange((nuevoEstado, pos) => {
      setEstadoGps(nuevoEstado);
      if (pos) {
        setTelemetriaLive(pos);
      }
    });

    return () => {
      desuscribirEstado();
    };
  }, [user, authUid]);

  // Acción explícita: Compartir mi ubicación GPS
  const handleCompartirUbicacion = async () => {
    if ((!user && !authUid) || iniciandoGps) return;
    setIniciandoGps(true);
    try {
      const effectiveUid = auth?.currentUser?.uid || (uid && !uid.includes('@') ? uid : '') || perfil?.uid || user || 'conductor-anon';
      const userEmail = perfil?.email || auth?.currentUser?.email || (user?.includes('@') ? user : '');
      const userNombre = perfil?.nombre || auth?.currentUser?.displayName || (userEmail ? userEmail.split('@')[0] : 'Conductor');
      const datosConductor: DatosConductorSesion = {
        uid: effectiveUid,
        nombre: userNombre,
        email: userEmail,
        vehiculoId: perfil?.vehiculoAsignadoId || envioEnTransito?.vehiculoId,
        vehiculoPlaca: envioEnTransito?.vehiculoPlaca,
        envioId: envioEnTransito?.id,
      };
      await gpsManager.iniciarRastreo(datosConductor);
    } catch (err: any) {
      console.warn('[ConductorRutaPage] Error al iniciar rastreo GPS:', err);
      alert(`No se pudo activar el GPS: ${err.message || 'Verifica los permisos de tu navegador.'}`);
    } finally {
      setIniciandoGps(false);
    }
  };

  // Acción explícita: Dejar de compartir mi ubicación GPS
  const handleDejarDeCompartirUbicacion = async () => {
    if (deteniendoGps) return;
    setDeteniendoGps(true);
    try {
      await gpsManager.detenerRastreo();
      setEstadoGps('inactivo');
      // Refrescar historial de recorridos automáticamente
      cargarMisRecorridos(filtroPeriodoRecorridos);
    } catch (err: any) {
      console.warn('[ConductorRutaPage] Error al detener rastreo GPS:', err);
    } finally {
      setDeteniendoGps(false);
    }
  };

  // Detección de proximidad al destino de entrega (< 250m)
  const distanciaADestinoKm = useMemo(() => {
    if (!envioEnTransito?.destinoCoordenadas || !telemetriaLive) return null;
    return calcularDistanciaKm(
      { lat: telemetriaLive.lat, lng: telemetriaLive.lng },
      envioEnTransito.destinoCoordenadas
    );
  }, [envioEnTransito?.destinoCoordenadas, telemetriaLive]);

  const cercaDelDestino = typeof distanciaADestinoKm === 'number' && distanciaADestinoKm <= 0.25;

  // Cargar geometría vial real de carretera (OSRM) para el envío activo o enfocado
  useEffect(() => {
    const target = envioEnTransito || envioEnfocado;
    if (target?.origenCoordenadas && target?.destinoCoordenadas) {
      let cancelado = false;
      setCargandoRutaVial(true);
      obtenerRutaVialOSRM(target.origenCoordenadas, target.destinoCoordenadas)
        .then((r) => {
          if (!cancelado) setRutaVialActiva(r);
        })
        .catch((err) => {
          console.warn('[ConductorRutaPage] No se pudo obtener ruta vial OSRM:', err);
        })
        .finally(() => {
          if (!cancelado) setCargandoRutaVial(false);
        });
      return () => {
        cancelado = true;
      };
    } else {
      setRutaVialActiva(null);
    }
  }, [envioEnTransito?.id, envioEnfocado?.id]);

  // Aceptar despacho asignado (pasa de 'pendiente' a 'preparado')
  const aceptarDespachoAsignado = async (envio: EnvioDespacho) => {
    setActualizandoEnvioId(envio.id);
    try {
      const envioActualizado = await actualizarEstadoEnvio(
        envio.id,
        'preparado',
        {
          uid: user || 'conductor-anon',
          nombre: perfil?.nombre || 'Conductor',
          email: perfil?.email,
          rol: rol || undefined,
        },
        { notas: 'Conductor aceptó la orden de despacho asignada.' }
      );
      if (despachoModal && (despachoModal.id === envio.id || despachoModal.id === envioActualizado.id)) {
        setDespachoModal(envioActualizado);
      }
    } catch (err: any) {
      alert(`Error al aceptar despacho: ${err.message}`);
    } finally {
      setActualizandoEnvioId(null);
    }
  };

  // Iniciar recorrido GPS del despacho (pasa de 'preparado' a 'en_transito')
  const iniciarRutaDespacho = async (envio: EnvioDespacho) => {
    setActualizandoEnvioId(envio.id);
    try {
      if (!esActivo) {
        try {
          const effectiveUid = authUid || auth?.currentUser?.uid || user || 'conductor-anon';
          await gpsManager.iniciarRastreo({
            uid: effectiveUid,
            nombre: perfil?.nombre || user || 'Conductor',
            email: perfil?.email || '',
            vehiculoId: perfil?.vehiculoAsignadoId || envio.vehiculoId,
            vehiculoPlaca: envio.vehiculoPlaca,
            envioId: envio.id,
          });
        } catch (gpsErr: any) {
          console.warn('[ConductorRutaPage] Aviso al inicializar sensor GPS:', gpsErr);
        }
      }

      const envioActualizado = await actualizarEstadoEnvio(
        envio.id,
        'en_transito',
        {
          uid: authUid || user || 'conductor-anon',
          nombre: perfil?.nombre || 'Conductor',
          email: perfil?.email,
          rol: rol || undefined,
        },
        { notas: 'Conductor inició el recorrido hacia el punto de entrega con GPS activo.' }
      );

      if (despachoModal && (despachoModal.id === envio.id || despachoModal.id === envioActualizado.id)) {
        setDespachoModal(envioActualizado);
      }
      handleVerRutaCompleta(envioActualizado);
    } catch (err: any) {
      alert(`Error al iniciar ruta: ${err.message}`);
    } finally {
      setActualizandoEnvioId(null);
    }
  };

  // Ver ruta completa: centra el mapa y desplaza suavemente
  const handleVerRutaCompleta = (envio: EnvioDespacho) => {
    setMostrarMapa(true);
    setEnvioEnfocado(envio);
    setRecorridoEnReproduccion(null);
    setTimeout(() => {
      const el = document.getElementById('mapa-conductor-contenedor');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
  };

  // Cargar historial de posiciones en vivo del conductor
  const cargarHistorialLive = async (periodo: FiltroPeriodoHistorial) => {
    const targetUid = authUid || user;
    if (!targetUid) return;
    setCargandoHistorialLive(true);
    try {
      const registros = await consultarHistorialGpsConductor(targetUid, periodo);
      setHistorialPuntosLive(registros);
    } catch (err) {
      console.error('[ConductorRutaPage] Error al cargar historial GPS live:', err);
    } finally {
      setCargandoHistorialLive(false);
    }
  };

  useEffect(() => {
    cargarHistorialLive(filtroPeriodoLive);
  }, [user, authUid, filtroPeriodoLive]);

  // Cargar «Mis recorridos históricos» desde Firestore
  const cargarMisRecorridos = async (periodo: '12h' | '24h' | '48h' | '3d' | 'todos') => {
    const targetUid = authUid || user;
    if (!targetUid) return;
    setCargandoRecorridos(true);
    try {
      const res = await consultarRecorridosHistoricos({
        conductorUid: targetUid,
        conductorEmail: perfil?.email || user || undefined,
        periodo: periodo,
      });
      setMisRecorridos(res);
    } catch (err) {
      console.error('[ConductorRutaPage] Error al cargar mis recorridos históricos:', err);
    } finally {
      setCargandoRecorridos(false);
    }
  };

  useEffect(() => {
    cargarMisRecorridos(filtroPeriodoRecorridos);
  }, [user, authUid, filtroPeriodoRecorridos]);

  // Puntos del recorrido en reproducción actual
  const puntosReproduccion = useMemo(() => {
    if (!recorridoEnReproduccion) return [];
    if (recorridoEnReproduccion.posiciones && recorridoEnReproduccion.posiciones.length > 0) {
      return recorridoEnReproduccion.posiciones.map((p) => ({
        lat: p.lat,
        lng: p.lng,
        velocidadKmH: p.velocidadKmH ?? 35,
        rumbo: p.rumbo ?? 0,
      }));
    }
    if (recorridoEnReproduccion.geometriaRuta && recorridoEnReproduccion.geometriaRuta.length > 0) {
      return recorridoEnReproduccion.geometriaRuta.map((c) => ({
        lat: c.lat,
        lng: c.lng,
        velocidadKmH: 35,
        rumbo: 0,
      }));
    }
    return [];
  }, [recorridoEnReproduccion]);

  // Timer para la animación de reproducción en mapa
  useEffect(() => {
    if (!estaReproduciendo || puntosReproduccion.length === 0) {
      if (timerReproduccionRef.current) {
        clearInterval(timerReproduccionRef.current);
        timerReproduccionRef.current = null;
      }
      return;
    }

    const intervaloMs = Math.max(100, Math.round(900 / velocidadReproduccion));

    timerReproduccionRef.current = setInterval(() => {
      setIndiceReproduccion((prev) => {
        if (prev >= puntosReproduccion.length - 1) {
          setEstaReproduciendo(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervaloMs);

    return () => {
      if (timerReproduccionRef.current) {
        clearInterval(timerReproduccionRef.current);
        timerReproduccionRef.current = null;
      }
    };
  }, [estaReproduciendo, velocidadReproduccion, puntosReproduccion.length]);

  const iniciarReproduccion = (rec: RecorridoHistorico) => {
    setRecorridoEnReproduccion(rec);
    setIndiceReproduccion(0);
    setEstaReproduciendo(true);
    setMostrarMapa(true);
    setTimeout(() => {
      const el = document.getElementById('mapa-conductor-contenedor');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
  };

  const detenerReproduccion = () => {
    setEstaReproduciendo(false);
  };

  const reiniciarReproduccion = () => {
    setIndiceReproduccion(0);
    setEstaReproduciendo(true);
  };

  const cerrarReproduccion = () => {
    setEstaReproduciendo(false);
    setRecorridoEnReproduccion(null);
    setIndiceReproduccion(0);
  };

  // Coordenadas para el trazado de la trayectoria en Leaflet
  const coordenadasTrayectoria = useMemo(() => {
    if (recorridoEnReproduccion && puntosReproduccion.length > 0) {
      return puntosReproduccion.slice(0, indiceReproduccion + 1).map((p) => ({ lat: p.lat, lng: p.lng }));
    }
    return historialPuntosLive
      .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
      .map((p) => ({ lat: p.lat, lng: p.lng }));
  }, [recorridoEnReproduccion, puntosReproduccion, indiceReproduccion, historialPuntosLive]);

  // Punto logístico virtual del conductor o del camión animado en reproducción
  const puntoConductorEnMapa = useMemo((): PuntoLogistico | null => {
    if (recorridoEnReproduccion && puntosReproduccion.length > 0) {
      const pActual = puntosReproduccion[indiceReproduccion] || puntosReproduccion[0];
      return {
        id: `reproduccion-camion-${recorridoEnReproduccion.id}`,
        nombre: `Reproducción (${recorridoEnReproduccion.conductorNombre || 'Conductor'})`,
        tipo: 'conductor',
        direccion: `Punto ${indiceReproduccion + 1} de ${puntosReproduccion.length} · Vel: ${pActual.velocidadKmH} km/h`,
        coordenadas: { lat: pActual.lat, lng: pActual.lng },
        estadoGeoloc: 'geolocalizado',
        detalles: {
          placa: recorridoEnReproduccion.vehiculoPlaca || 'LNC-001',
          notas: `Modo: ${recorridoEnReproduccion.proveedorTrazado || 'GPS_REAL'} · ${velocidadReproduccion}x`,
          esSimulado: false,
        },
      };
    }

    if (!telemetriaLive || typeof telemetriaLive.lat !== 'number' || typeof telemetriaLive.lng !== 'number') {
      return null;
    }
    return {
      id: `conductor-self-${user}`,
      nombre: `Mi Ubicación (${perfil?.nombre || 'Conductor'})`,
      tipo: 'conductor',
      direccion: `Posición GPS en tiempo real · Precisión ±${telemetriaLive.precision ?? 10}m`,
      coordenadas: { lat: telemetriaLive.lat, lng: telemetriaLive.lng },
      estadoGeoloc: 'geolocalizado',
      detalles: {
        contacto: perfil?.email || user || undefined,
        telefono: undefined,
        email: perfil?.email || user || undefined,
        placa: telemetriaLive.vehiculoPlaca || 'Sin asignar',
        notas: `Velocidad: ${telemetriaLive.velocidad ?? 0} km/h | Rumbo: ${telemetriaLive.rumbo ?? 0}° | Transmitiendo a Torre de Control`,
        esSimulado: false,
      },
    };
  }, [recorridoEnReproduccion, puntosReproduccion, indiceReproduccion, velocidadReproduccion, telemetriaLive, user, perfil?.nombre, perfil?.email]);

  // Conjunto de puntos a renderizar en el mapa
  const puntosParaMapa = useMemo(() => {
    const base = [...ubicaciones];
    if (puntoConductorEnMapa) {
      base.push(puntoConductorEnMapa);
    }
    // Si estamos reproduciendo, agregar punto de inicio y fin como hitos
    if (recorridoEnReproduccion && puntosReproduccion.length > 1) {
      const pInicio = puntosReproduccion[0];
      const pFin = puntosReproduccion[puntosReproduccion.length - 1];
      base.push({
        id: `rep-inicio-${recorridoEnReproduccion.id}`,
        nombre: `Inicio: ${recorridoEnReproduccion.origenNombre || 'Punto de partida'}`,
        tipo: 'almacen',
        direccion: `Coordenadas: ${pInicio.lat.toFixed(4)}, ${pInicio.lng.toFixed(4)}`,
        coordenadas: { lat: pInicio.lat, lng: pInicio.lng },
        estadoGeoloc: 'geolocalizado',
        detalles: { notas: 'Punto de partida del viaje histórico' },
      });
      base.push({
        id: `rep-fin-${recorridoEnReproduccion.id}`,
        nombre: `Destino: ${recorridoEnReproduccion.destinoNombre || 'Llegada'}`,
        tipo: 'cliente',
        direccion: `Coordenadas: ${pFin.lat.toFixed(4)}, ${pFin.lng.toFixed(4)}`,
        coordenadas: { lat: pFin.lat, lng: pFin.lng },
        estadoGeoloc: 'geolocalizado',
        detalles: { notas: 'Punto final del viaje histórico' },
      });
    }
    return base;
  }, [ubicaciones, puntoConductorEnMapa, recorridoEnReproduccion, puntosReproduccion]);

  // Cálculo de vigencia de la señal
  const esSenalVigente = useMemo(() => {
    if (!telemetriaLive?.ultimaActualizacion) return false;
    const diffMs = Date.now() - new Date(telemetriaLive.ultimaActualizacion).getTime();
    return diffMs <= 300000; // 5 minutos
  }, [telemetriaLive?.ultimaActualizacion]);

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Encabezado del conductor */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: 12,
          padding: '24px 28px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: esActivo ? 'rgba(34, 197, 94, 0.2)' : 'rgba(59, 130, 246, 0.2)',
              border: `2px solid ${esActivo ? '#22c55e' : '#3b82f6'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: esActivo ? '#4ade80' : '#60a5fa',
              position: 'relative',
            }}
          >
            <Navigation size={28} />
            {esActivo && (
              <span
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: '#22c55e',
                  boxShadow: '0 0 8px #22c55e',
                }}
              />
            )}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#f8fafc' }}>
                Mi Ruta — Portal del Conductor
              </h1>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  background: '#1e3a8a',
                  color: '#93c5fd',
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: '1px solid #2563eb',
                }}
              >
                {rol ?? 'Conductor'}
              </span>
              {/* Badge de estado del GPS */}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 6,
                  background:
                    esActivo
                      ? '#14532d'
                      : estadoGps === 'solicitando_permiso'
                      ? '#713f12'
                      : estadoGps === 'permiso_denegado'
                      ? '#7f1d1d'
                      : '#334155',
                  color:
                    esActivo
                      ? '#86efac'
                      : estadoGps === 'solicitando_permiso'
                      ? '#fde047'
                      : estadoGps === 'permiso_denegado'
                      ? '#fca5a5'
                      : '#cbd5e1',
                  border: `1px solid ${
                    esActivo
                      ? '#16a34a'
                      : estadoGps === 'solicitando_permiso'
                      ? '#ca8a04'
                      : estadoGps === 'permiso_denegado'
                      ? '#dc2626'
                      : '#475569'
                  }`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {esActivo && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />}
                {esActivo
                  ? 'GPS EN VIVO'
                  : estadoGps === 'solicitando_permiso'
                  ? 'SOLICITANDO ACCESO'
                  : estadoGps === 'permiso_denegado'
                  ? 'PERMISO DENEGADO'
                  : estadoGps === 'sin_conexion'
                  ? 'SIN CONEXIÓN'
                  : 'GPS INACTIVO'}
              </span>
            </div>
            <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#94a3b8' }}>
              LincedIndustry ERP · Monitoreo y distribución satelital en ruta
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => setMostrarMapa(!mostrarMapa)}
            style={{
              background: mostrarMapa ? '#2563eb' : '#334155',
              color: '#ffffff',
              border: 'none',
              padding: '8px 14px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Compass size={16} />
            {mostrarMapa ? 'Ocultar mapa' : 'Ver mapa de Perú'}
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECCIÓN 1: PANEL DESTACADO: MI UBICACIÓN GPS             */}
      {/* ======================================================== */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          border: `2px solid ${esActivo ? '#86efac' : '#cbd5e1'}`,
          padding: '20px 24px',
          boxShadow: esActivo ? '0 4px 16px rgba(34, 197, 94, 0.12)' : '0 2px 8px rgba(0, 0, 0, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: esActivo ? '#dcfce7' : '#f1f5f9',
                color: esActivo ? '#16a34a' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Radio size={22} className={esActivo ? 'pulse' : ''} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
                Mi Ubicación GPS
              </h2>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Transmisión física en tiempo real para la Torre de Control y Administradores
              </span>
            </div>
          </div>

          {/* Botones principales de acción: Compartir / Dejar de compartir */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {!esActivo ? (
              <button
                type="button"
                onClick={handleCompartirUbicacion}
                disabled={iniciandoGps}
                style={{
                  background: 'linear-gradient(135deg, #15803d 0%, #16a34a 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '10px 20px',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: iniciandoGps ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow: '0 2px 8px rgba(22, 163, 74, 0.3)',
                }}
              >
                <Radio size={18} />
                {iniciandoGps ? 'Conectando satélite…' : 'Compartir mi ubicación'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDejarDeCompartirUbicacion}
                disabled={deteniendoGps}
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '10px 18px',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: deteniendoGps ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  boxShadow: '0 2px 8px rgba(220, 38, 38, 0.25)',
                }}
              >
                <Square size={16} />
                {deteniendoGps ? 'Deteniendo sesión…' : 'Dejar de compartir mi ubicación'}
              </button>
            )}
          </div>
        </div>

        {/* Métricas en vivo del sensor GPS */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            background: esActivo ? '#f0fdf4' : '#f8fafc',
            border: `1px solid ${esActivo ? '#bbf7d0' : '#e2e8f0'}`,
            borderRadius: 8,
            padding: 14,
          }}
        >
          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>ESTADO TRANSMISIÓN:</span>
            <strong
              style={{
                fontSize: 13,
                color: esErrorEscritura
                  ? '#dc2626'
                  : esActivo
                  ? '#16a34a'
                  : estadoGps === 'solicitando_permiso'
                  ? '#ca8a04'
                  : estadoGps === 'sin_conexion'
                  ? '#ea580c'
                  : '#64748b',
              }}
            >
              {esErrorEscritura
                ? 'Error al guardar en Firestore'
                : esActivo
                ? 'Transmitiendo a Firestore'
                : estadoGps === 'solicitando_permiso'
                ? 'Solicitando permiso satelital...'
                : estadoGps === 'sin_conexion'
                ? 'Sin conexión a Internet'
                : 'GPS Detenido / Inactivo'}
            </strong>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>VELOCIDAD ACTUAL:</span>
            <strong style={{ fontSize: 15, color: '#0f172a' }}>
              {telemetriaLive?.velocidad ?? 0} km/h
            </strong>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>PRECISIÓN GPS:</span>
            <span style={{ fontSize: 13, color: '#0f172a', fontWeight: 600 }}>
              {telemetriaLive?.precision ? `±${telemetriaLive.precision.toFixed(1)} m` : '—'}
            </span>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>DISTANCIA DE SESIÓN:</span>
            <strong style={{ fontSize: 14, color: '#0369a1' }}>
              {telemetriaLive?.distanciaRecorridaKm?.toFixed(2) ?? '0.00'} km
            </strong>
          </div>

          <div>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', fontWeight: 600 }}>ÚLTIMA POSICIÓN:</span>
            <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#0284c7', fontWeight: 600 }}>
              {telemetriaLive ? `${telemetriaLive.lat.toFixed(5)}, ${telemetriaLive.lng.toFixed(5)}` : 'Sin fijar'}
            </span>
          </div>
        </div>

        {/* Mensajes y aclaraciones importantes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12, color: '#64748b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} color="#16a34a" />
            <span>
              <strong>Nota sobre permisos:</strong> Tener permiso concedido en el navegador no comparte tu ubicación automáticamente;
              solo se transmite mientras presiones <strong>«Compartir mi ubicación»</strong>.
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b45309' }}>
            <AlertTriangle size={15} color="#d97706" />
            <span>
              <strong>Restricción en móviles:</strong> Los navegadores en Android e iOS pueden suspender la geolocalización
              si se apaga la pantalla o se cambia de pestaña. Mantén la pantalla activa mientras estés en ruta.
            </span>
          </div>
        </div>

        {/* Alertas de error de Firestore */}
        {esErrorEscritura && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 8,
              padding: '12px 16px',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13, color: '#991b1b', lineHeight: 1.5 }}>
              <strong>Error de sincronización con Firestore:</strong> No se pudo registrar la posición en la nube.
              Verifica tu conexión a Internet o inicia sesión nuevamente con tu cuenta autorizada.
            </div>
          </div>
        )}

        {/* Alertas de error de permisos */}
        {(estadoGps === 'permiso_denegado' || estadoGps === 'sin_permiso') && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 8,
              padding: '12px 16px',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <ShieldAlert size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13, color: '#991b1b', lineHeight: 1.5 }}>
              <strong>Permiso de ubicación denegado:</strong> El navegador tiene bloqueado el acceso a la geolocalización.
              Toca el candado o icono de permisos a la izquierda de la URL, habilita <strong>Ubicación</strong> y pulsa
              «Compartir mi ubicación» nuevamente.
            </div>
          </div>
        )}
      </div>

      {/* Banner de Proximidad al Destino (< 250m) */}
      {cercaDelDestino && envioEnTransito && (
        <div
          style={{
            background: 'linear-gradient(135deg, #14532d 0%, #166534 100%)',
            border: '2px solid #22c55e',
            borderRadius: 12,
            padding: '16px 20px',
            color: '#ffffff',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            boxShadow: '0 4px 16px rgba(22, 101, 52, 0.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255, 255, 255, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MapPin size={24} color="#86efac" />
            </div>
            <div>
              <strong style={{ fontSize: 16, display: 'block', color: '#f0fdf4' }}>
                ¡Has llegado a proximidades del destino!
              </strong>
              <span style={{ fontSize: 13, color: '#bbf7d0' }}>
                Estás a menos de {Math.round(distanciaADestinoKm! * 1000)} metros de{' '}
                <strong>{envioEnTransito.destinoNombre || envioEnTransito.clienteNombre}</strong>.
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEnvioConfirmacion(envioEnTransito)}
            style={{
              background: '#22c55e',
              borderColor: '#16a34a',
              color: '#052e16',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 14,
            }}
          >
            <CheckCircle2 size={18} />
            Finalizar viaje y confirmar entrega
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* SECCIÓN 2: MIS DESPACHOS ASIGNADOS                       */}
      {/* ======================================================== */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          border: '1px solid #cbd5e1',
          padding: '20px 24px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
              <Package size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                Mis Despachos Asignados ({misEnvios.length})
              </h2>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                Órdenes comerciales y transferencias asignadas a tu cuenta
              </span>
            </div>
          </div>

          {envioEnTransito && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#166534', background: '#dcfce7', padding: '4px 10px', borderRadius: 20, border: '1px solid #86efac' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
              Viaje en curso: {envioEnTransito.id}
            </span>
          )}
        </div>

        {misEnvios.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 16px', background: '#f8fafc', borderRadius: 8, border: '1px dashed #cbd5e1' }}>
            <Truck size={32} color="#94a3b8" style={{ marginBottom: 6 }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>
              No tienes órdenes de despacho asignadas en este momento
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              Cuando la Torre de Control asigne una carga comercial o transferencia a tu usuario, aparecerá automáticamente aquí.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {misEnvios.map((envio) => {
              const st = normalizarEstadoEnvio(envio.estado);
              const estaEnCurso = st === 'en_transito';
              const estaCargandoEste = actualizandoEnvioId === envio.id;

              return (
                <div
                  key={envio.id}
                  style={{
                    borderRadius: 10,
                    border: `1px solid ${estaEnCurso ? '#93c5fd' : '#e2e8f0'}`,
                    background: estaEnCurso ? '#f0f9ff' : '#f8fafc',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <b style={{ fontSize: 14, color: '#0f172a' }}>{envio.id}</b>
                      <Badge tone={envio.tipoOrigen === 'venta' ? 'navy' : 'warn'}>
                        {envio.tipoOrigen === 'venta' ? 'Venta Comercial' : 'Transferencia'}
                      </Badge>
                      <span style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
                        Operación: {envio.numeroOperacion || envio.referenciaOrigenId}
                      </span>
                      <span style={{ fontSize: 11, color: '#64748b', background: '#e2e8f0', padding: '2px 6px', borderRadius: 4 }}>
                        {(envio as any).comprobanteTipo || (envio.tipoOrigen === 'venta' ? 'Factura / Boleta' : 'Guía de Remisión')}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {st === 'pendiente' && <Badge tone="warn">Pendiente de Aceptación</Badge>}
                      {st === 'preparado' && <Badge tone="navy">Aceptado · Preparado</Badge>}
                      {st === 'en_transito' && <Badge tone="navy">En ruta activa</Badge>}
                      {st === 'entregado' && <Badge tone="ok">Entregado Conforme</Badge>}
                      {st === 'cancelado' && <Badge tone="bad">Cancelado</Badge>}

                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setDespachoModal(envio)}
                        style={{ fontSize: 12, padding: '3px 8px', display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <FileText size={13} />
                        Detalles
                      </button>
                    </div>
                  </div>

                  {/* Origen, Destino y Asignación */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, fontSize: 12 }}>
                    <div>
                      <span style={{ color: '#64748b', display: 'block', fontSize: 11 }}>Almacén de origen:</span>
                      <b style={{ color: '#0f172a' }}>{envio.origenNombre}</b>
                      <div style={{ color: '#475569' }}>{envio.origenDireccion || 'Almacén central'}</div>
                    </div>

                    <div>
                      <span style={{ color: '#64748b', display: 'block', fontSize: 11 }}>Cliente y entrega:</span>
                      <b style={{ color: '#0f172a' }}>{envio.destinoNombre || envio.clienteNombre || 'Destino'}</b>
                      <div style={{ color: '#475569' }}>{envio.destinoDireccion}</div>
                    </div>

                    <div>
                      <span style={{ color: '#64748b', display: 'block', fontSize: 11 }}>Vehículo & Asignación:</span>
                      <b style={{ color: '#0f172a' }}>{envio.vehiculoPlaca || envio.vehiculoId || 'Unidad asignada'}</b>
                      <div style={{ color: '#475569' }}>
                        Fecha: {fmtDateTime(envio.fechaAsignacion || envio.fechaCreacion)}
                      </div>
                    </div>
                  </div>

                  {/* Productos y cantidades */}
                  <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <div>
                      <span style={{ color: '#64748b', fontSize: 11, display: 'block' }}>Contenido de la carga:</span>
                      <span style={{ color: '#0f172a', fontWeight: 600 }}>{envio.itemsResumen}</span>
                    </div>

                    {envio.distanciaEstimadaKm && (
                      <span style={{ fontSize: 11, color: '#0284c7', fontWeight: 600 }}>
                        {envio.distanciaEstimadaKm.toFixed(1)} km estimados
                      </span>
                    )}
                  </div>

                  {/* Botones de Acción según estado */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => handleVerRutaCompleta(envio)}
                      style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 5, color: '#0284c7', borderColor: '#bae6fd' }}
                    >
                      <Route size={14} />
                      Ver ruta en mapa
                    </button>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {st === 'pendiente' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => aceptarDespachoAsignado(envio)}
                          disabled={estaCargandoEste}
                          style={{ fontSize: 13, gap: 6 }}
                        >
                          <CheckCircle2 size={15} />
                          {estaCargandoEste ? 'Aceptando…' : 'Aceptar despacho'}
                        </button>
                      )}

                      {st === 'preparado' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => iniciarRutaDespacho(envio)}
                          disabled={estaCargandoEste || Boolean(envioEnTransito && envioEnTransito.id !== envio.id)}
                          style={{ fontSize: 13, gap: 6, background: '#2563eb' }}
                        >
                          <Truck size={15} />
                          {estaCargandoEste ? 'Iniciando viaje…' : 'Iniciar recorrido GPS'}
                        </button>
                      )}

                      {st === 'en_transito' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ background: '#059669', borderColor: '#059669', fontSize: 13, gap: 6 }}
                          onClick={() => setEnvioConfirmacion(envio)}
                          disabled={estaCargandoEste}
                        >
                          <CheckCircle2 size={15} />
                          Finalizar viaje y confirmar entrega
                        </button>
                      )}

                      {st === 'entregado' && (
                        <span style={{ fontSize: 12, color: '#059669', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <CheckCircle2 size={15} />
                          Entregado conforme {envio.fechaEntrega ? `el ${fmtDateTime(envio.fechaEntrega)}` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* SECCIÓN 3: MAPA INTERACTIVO Y REPRODUCTOR DE HISTORIAL  */}
      {/* ======================================================== */}
      {mostrarMapa && (
        <div
          id="mapa-conductor-contenedor"
          style={{
            background: '#ffffff',
            borderRadius: 12,
            border: '1px solid #cbd5e1',
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0f172a', fontWeight: 600 }}>
              <MapPin size={18} color="#dc2626" />
              <span>
                {recorridoEnReproduccion
                  ? `Reproduciendo Recorrido: ${recorridoEnReproduccion.numeroOperacion || recorridoEnReproduccion.id}`
                  : 'Visor Cartográfico del Conductor · Trazado en Vivo y Red Nacional'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, flexWrap: 'wrap' }}>
              {recorridoEnReproduccion && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={cerrarReproduccion}
                  style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <X size={13} />
                  Cerrar reproducción
                </button>
              )}
              {rutaVialActiva && !recorridoEnReproduccion && (
                <span style={{ color: '#0284c7', background: '#eff6ff', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                  Ruta vial OSRM: {rutaVialActiva.distanciaTotalKm.toFixed(1)} km
                </span>
              )}
              <span style={{ color: '#64748b' }}>
                Base Operativa: {sedeCentral?.nombre ?? 'Sede Central Ate'}
              </span>
            </div>
          </div>

          {/* Barra de Controles de Reproducción Histórica */}
          {recorridoEnReproduccion && puntosReproduccion.length > 0 && (
            <div
              style={{
                background: '#0f172a',
                color: '#ffffff',
                borderRadius: 8,
                padding: '12px 16px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!estaReproduciendo ? (
                  <button
                    type="button"
                    onClick={() => setEstaReproduciendo(true)}
                    style={{
                      background: '#22c55e',
                      color: '#052e16',
                      border: 'none',
                      borderRadius: 6,
                      padding: '6px 14px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Play size={14} /> Reproducir
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={detenerReproduccion}
                    style={{
                      background: '#f59e0b',
                      color: '#451a03',
                      border: 'none',
                      borderRadius: 6,
                      padding: '6px 14px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Pause size={14} /> Pausar
                  </button>
                )}

                <button
                  type="button"
                  onClick={reiniciarReproduccion}
                  style={{
                    background: '#334155',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 6,
                    padding: '6px 10px',
                    fontSize: 12,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RotateCcw size={13} /> Reiniciar
                </button>
              </div>

              {/* Barra de progreso */}
              <div style={{ flex: 1, minWidth: 160, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: '#94a3b8' }}>
                  {indiceReproduccion + 1}/{puntosReproduccion.length}
                </span>
                <input
                  type="range"
                  min={0}
                  max={puntosReproduccion.length - 1}
                  value={indiceReproduccion}
                  onChange={(e) => setIndiceReproduccion(Number(e.target.value))}
                  style={{ flex: 1, cursor: 'pointer' }}
                />
              </div>

              {/* Selector de velocidad de reproducción x1, x2, x3, x4 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>Velocidad:</span>
                {([1, 2, 3, 4] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVelocidadReproduccion(v)}
                    style={{
                      background: velocidadReproduccion === v ? '#2563eb' : '#334155',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 4,
                      padding: '3px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {v}x
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ height: 480, borderRadius: 8, overflow: 'hidden' }}>
            <MapaPeru
              puntos={puntosParaMapa}
              historialCoordenadas={coordenadasTrayectoria}
              rutaVialSimulada={recorridoEnReproduccion ? null : rutaVialActiva?.coordenadas}
              altura={480}
              zoomInicial={recorridoEnReproduccion ? 12 : telemetriaLive ? 13 : 6}
              centroInicial={
                recorridoEnReproduccion && puntosReproduccion[indiceReproduccion]
                  ? [puntosReproduccion[indiceReproduccion].lat, puntosReproduccion[indiceReproduccion].lng]
                  : telemetriaLive
                  ? [telemetriaLive.lat, telemetriaLive.lng]
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SECCIÓN 4: MI HISTORIAL DE RECORRIDOS                    */}
      {/* ======================================================== */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: 12,
          border: '1px solid #cbd5e1',
          padding: '20px 24px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
              <History size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                Mi Historial de Recorridos ({misRecorridos.length})
              </h2>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                Sesiones GPS y entregas registradas exclusivamente por tu cuenta
              </span>
            </div>
          </div>

          {/* Filtros de periodo: 12h, 24h, 48h, 3d, todas */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Periodo:</span>
            {(
              [
                { id: '12h', label: '12 horas' },
                { id: '24h', label: '24 horas' },
                { id: '48h', label: '48 horas' },
                { id: '3d', label: '3 días' },
                { id: 'todos', label: 'Todas mis rutas' },
              ] as const
            ).map((item) => {
              const activo = filtroPeriodoRecorridos === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFiltroPeriodoRecorridos(item.id)}
                  style={{
                    background: activo ? '#2563eb' : '#f8fafc',
                    color: activo ? '#ffffff' : '#475569',
                    border: `1px solid ${activo ? '#1d4ed8' : '#cbd5e1'}`,
                    borderRadius: 6,
                    padding: '5px 10px',
                    fontSize: 12,
                    fontWeight: activo ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => cargarMisRecorridos(filtroPeriodoRecorridos)}
              title="Refrescar historial"
              style={{
                background: '#f1f5f9',
                border: '1px solid #cbd5e1',
                borderRadius: 6,
                padding: '6px 10px',
                cursor: 'pointer',
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <RefreshCw size={14} className={cargandoRecorridos ? 'spin' : ''} />
            </button>
          </div>
        </div>

        {cargandoRecorridos ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: 13 }}>
            Cargando historial de recorridos desde Firestore…
          </div>
        ) : misRecorridos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 16px', background: '#f8fafc', borderRadius: 8, border: '1px dashed #cbd5e1', color: '#64748b', fontSize: 13 }}>
            No se encontraron sesiones de recorrido para el periodo seleccionado.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
            {misRecorridos.map((rec) => {
              const estaSeleccionado = recorridoEnReproduccion?.id === rec.id;
              const duracionMin = Math.round((rec.duracionSegundos || 60) / 60);

              return (
                <div
                  key={rec.id}
                  style={{
                    borderRadius: 8,
                    border: `1px solid ${estaSeleccionado ? '#2563eb' : '#e2e8f0'}`,
                    background: estaSeleccionado ? '#eff6ff' : '#ffffff',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <b style={{ fontSize: 13, color: '#0f172a' }}>{rec.numeroOperacion || rec.id}</b>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        Fecha: {fmtDateTime(rec.fechaInicio)}
                      </div>
                    </div>
                    <Badge tone={rec.modo === 'gps_real' ? 'ok' : 'navy'}>
                      {rec.modo === 'gps_real' ? 'GPS REAL' : 'SIMULACIÓN'}
                    </Badge>
                  </div>

                  <div style={{ fontSize: 12, color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>
                      <strong style={{ color: '#0f172a' }}>Origen: </strong>
                      {rec.origenNombre || 'Partida'}
                    </div>
                    <div>
                      <strong style={{ color: '#0f172a' }}>Destino: </strong>
                      {rec.destinoNombre || 'Llegada'}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11, background: '#f8fafc', padding: '6px 8px', borderRadius: 6 }}>
                    <div>
                      <span style={{ color: '#64748b' }}>Distancia: </span>
                      <strong>{rec.distanciaKm?.toFixed(1) ?? '0.0'} km</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b' }}>Duración: </span>
                      <strong>{duracionMin} min</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b' }}>Vehículo: </span>
                      <strong>{rec.vehiculoPlaca || 'LNC-001'}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b' }}>Puntos: </span>
                      <strong>{rec.posiciones?.length || rec.geometriaRuta?.length || 0} pts</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => iniciarReproduccion(rec)}
                    style={{
                      background: estaSeleccionado ? '#2563eb' : '#f1f5f9',
                      color: estaSeleccionado ? '#ffffff' : '#1e293b',
                      border: `1px solid ${estaSeleccionado ? '#1d4ed8' : '#cbd5e1'}`,
                      borderRadius: 6,
                      padding: '7px 12px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <PlayCircle size={15} />
                    {estaSeleccionado ? 'Reproduciendo en mapa' : 'Reproducir recorrido'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Detallado de Despacho y Comprobante */}
      {despachoModal && (
        <ModalDetalleDespachoConductor
          open={Boolean(despachoModal)}
          onClose={() => setDespachoModal(null)}
          envio={despachoModal}
          onAceptarDespacho={aceptarDespachoAsignado}
          onIniciarRecorrido={iniciarRutaDespacho}
          onFinalizarViaje={(envio) => {
            setDespachoModal(null);
            setEnvioConfirmacion(envio);
          }}
          onVerRutaCompleta={handleVerRutaCompleta}
          procesandoAccion={Boolean(actualizandoEnvioId)}
          gpsAutorizado={esActivo}
        />
      )}

      {/* Modal de Confirmación de Entrega en Destino */}
      {envioConfirmacion && (
        <ModalConfirmacionEntregaSimulador
          open={Boolean(envioConfirmacion)}
          onClose={() => setEnvioConfirmacion(null)}
          envio={envioConfirmacion}
          rutaVial={rutaVialActiva}
          tiempoTranscurridoSeg={telemetriaLive?.tiempoViajeSegundos || 60}
          usuarioActual={{
            uid: user || 'conductor-linced',
            nombre: perfil?.nombre || 'Conductor',
            email: perfil?.email,
            rol: rol || 'conductor',
          }}
          onEntregaConfirmada={() => {
            setEnvioConfirmacion(null);
            gpsManager.detenerRastreo().catch(() => {});
            cargarMisRecorridos(filtroPeriodoRecorridos);
          }}
        />
      )}
    </div>
  );
}
