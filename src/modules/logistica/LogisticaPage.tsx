import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  Filter,
  Layers,
  MapPin,
  Navigation,
  Package,
  Radio,
  RefreshCw,
  Route as RouteIcon,
  ShieldAlert,
  Truck,
  Users,
  Warehouse,
  PlayCircle,
  History,
} from 'lucide-react';
import { Badge, PageHeader, Stat, Table } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import { useAuth } from '../../core/auth';
import { useFeedback } from '../../core/ui/Feedback';
import type { Almacen, Cliente, Config, CoordenadaGps, EnvioDespacho, Proveedor, RegistroHistorialGps } from '../../core/types';
import { fmtDateTime } from '../../core/format';
import {
  guardarUbicacionPuntoLogistico,
  mapearConductorAPuntoLogistico,
  obtenerPuntosLogisticos,
  obtenerVehiculosFlota,
  suscribirUbicacionesFirestore,
  type PuntoLogistico,
  type TipoUbicacionLogistica,
} from './logistica.service';
import {
  normalizarEstadoEnvio,
  sincronizarEnviosPendientes,
  suscribirEnvios,
} from './envios.service';
import {
  consultarHistorialGpsConductor,
  suscribirConductoresEnVivo,
  type EstadoConductorGps,
} from './gps.service';
import { MapaPeru } from './components/MapaPeru';
import { MarcadorDetalleCard } from './components/MarcadorDetalleCard';
import { PreparadorRutasPanel } from './components/PreparadorRutasPanel';
import { ModalGestionEnvio } from './components/ModalGestionEnvio';
import { ModalDetalleEnvioSimulado } from './components/ModalDetalleEnvioSimulado';
import { ModalSeleccionConductoresMonitoreo } from './components/ModalSeleccionConductoresMonitoreo';
import { SimuladorCamionPanel } from './components/SimuladorCamionPanel';
import { ReproductorHistorialGps } from './components/ReproductorHistorialGps';
import type { EstadoSimulador } from './simulador.service';
import { obtenerConductoresAutorizados } from '../transporte/transporte.service';

type TabLogistica = 'mapa' | 'ubicaciones' | 'rutas' | 'envios' | 'simulador' | 'historial';

interface LogisticaPageProps {
  tabInicial?: TabLogistica;
  pestanaInicial?: TabLogistica;
}

export default function LogisticaPage({ tabInicial, pestanaInicial }: LogisticaPageProps) {
  const fb = useFeedback();
  const { user, perfil, rol } = useAuth();
  const esAdmin = rol === 'administrador' || perfil?.rol === 'administrador';
  const tabEfectiva = pestanaInicial || tabInicial || 'mapa';

  // Suscripción reactiva al almacén local para refrescar ante cualquier cambio en datos existentes
  const almacenesList = useCollection<Almacen>('almacenes');
  useCollection('proveedores');
  useCollection('clientes');
  const configList = useCollection<Config>('config');
  useCollection('envios_despacho' as any);

  const [tabActiva, setTabActiva] = useState<TabLogistica>(tabEfectiva);
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [busqueda, setBusqueda] = useState<string>('');

  const [puntoSeleccionado, setPuntoSeleccionado] = useState<PuntoLogistico | null>(null);
  const [origenRuta, setOrigenRuta] = useState<PuntoLogistico | null>(null);
  const [destinoRuta, setDestinoRuta] = useState<PuntoLogistico | null>(null);

  // Estados de Selección Geográfica Interactiva en Mapa (Fase Registro Ubicaciones)
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [puntoEnSeleccion, setPuntoEnSeleccion] = useState<PuntoLogistico | null>(null);
  const [coordenadaProvisional, setCoordenadaProvisional] = useState<CoordenadaGps | null>(null);
  const [guardandoSeleccion, setGuardandoSeleccion] = useState(false);

  // Estados de Envíos y Despachos (Fase 4)
  const [enviosList, setEnviosList] = useState<EnvioDespacho[]>([]);
  const [envioGestion, setEnvioGestion] = useState<EnvioDespacho | null>(null);
  const [filtroEstadoEnvio, setFiltroEstadoEnvio] = useState<string>('todos');
  const [filtroOrigenEnvio, setFiltroOrigenEnvio] = useState<string>('todos');
  const [busquedaEnvio, setBusquedaEnvio] = useState<string>('');
  const [sincronizando, setSincronizando] = useState(false);

  // Suscripción reactiva a conductores en vivo (Fase 3 — GPS Real)
  const [conductoresLive, setConductoresLive] = useState<EstadoConductorGps[]>([]);
  const [conductoresRegistrados, setConductoresRegistrados] = useState<{ uid: string; nombre: string; email?: string }[]>([]);
  const [subTabSeguimiento, setSubTabSeguimiento] = useState<'live' | 'simulador'>('live');
  const [uidsMonitoreoLive, setUidsMonitoreoLive] = useState<string[]>(['todos']);
  const [modalSeleccionConductoresAbierto, setModalSeleccionConductoresAbierto] = useState(false);
  const [conductorEnfocadoLive, setConductorEnfocadoLive] = useState<EstadoConductorGps | null>(null);
  const [puntosLiveConductor, setPuntosLiveConductor] = useState<CoordenadaGps[]>([]);

  // Cargar lista completa de conductores autorizados de la empresa
  useEffect(() => {
    obtenerConductoresAutorizados()
      .then((lista) => {
        setConductoresRegistrados(
          lista.map((c) => ({
            uid: c.uid,
            nombre: c.nombre,
            email: c.email,
          }))
        );
      })
      .catch((err) => console.warn('[LogisticaPage] Error cargando conductores autorizados:', err));
  }, []);

  // Cargar trayectoria reciente (24h) del conductor seleccionado para visualizar su rastro sobre el mapa
  useEffect(() => {
    const uid = conductorEnfocadoLive?.telemetria?.conductorUid;
    if (!uid) {
      setPuntosLiveConductor([]);
      return;
    }
    consultarHistorialGpsConductor(uid, '24h')
      .then((pts) => {
        setPuntosLiveConductor(pts.map((p) => ({ lat: p.lat, lng: p.lng })));
      })
      .catch(() => setPuntosLiveConductor([]));
  }, [conductorEnfocadoLive?.telemetria?.conductorUid]);

  // Estados del Simulador de Camiones (Fase 5 — Independiente del GPS Real)
  const [simuladorState, setSimuladorState] = useState<EstadoSimulador | null>(null);
  const [envioParaSimulacion, setEnvioParaSimulacion] = useState<EnvioDespacho | null>(null);
  const [modalDetalleSimuladoAbierto, setModalDetalleSimuladoAbierto] = useState(false);

  // Estados del Historial GPS y Reproductor Cronológico (Fase 6)
  const [historialPuntos, setHistorialPuntos] = useState<RegistroHistorialGps[]>([]);
  const [puntoHistorialSeleccionado, setPuntoHistorialSeleccionado] = useState<RegistroHistorialGps | null>(null);
  const [seguirCamaraHistorial, setSeguirCamaraHistorial] = useState(true);

  useEffect(() => {
    const desuscribirConductores = suscribirConductoresEnVivo((lista) => {
      setConductoresLive(lista);
    });

    const desuscribirEnvios = suscribirEnvios((lista) => {
      setEnviosList(lista);
    });

    // Suscripción en tiempo real a coordenadas de Sede y Almacenes en Firestore
    const desuscribirUbicaciones = suscribirUbicacionesFirestore();

    return () => {
      desuscribirConductores();
      desuscribirEnvios();
      desuscribirUbicaciones();
    };
  }, []);

  const iniciarSeleccionUbicacion = (p: PuntoLogistico) => {
    setPuntoEnSeleccion(p);
    setPuntoSeleccionado(p);
    setCoordenadaProvisional(p.coordenadas || null);
    setModoSeleccion(true);
    setTabActiva('mapa');
  };

  const cancelarSeleccionUbicacion = () => {
    setModoSeleccion(false);
    setPuntoEnSeleccion(null);
    setCoordenadaProvisional(null);
  };

  const confirmarSeleccionUbicacion = async () => {
    if (!puntoEnSeleccion || !coordenadaProvisional) return;
    setGuardandoSeleccion(true);
    try {
      const res = await guardarUbicacionPuntoLogistico(
        puntoEnSeleccion.id,
        puntoEnSeleccion.tipo,
        coordenadaProvisional
      );
      fb.ok(res.mensaje);

      // Actualizar reactivamente puntoSeleccionado, origenRuta o destinoRuta con las coordenadas confirmadas
      const puntoActualizado: PuntoLogistico = {
        ...puntoEnSeleccion,
        coordenadas: coordenadaProvisional,
        estadoGeoloc: 'geolocalizado',
      };

      if (puntoSeleccionado?.id === puntoEnSeleccion.id) {
        setPuntoSeleccionado(puntoActualizado);
      }
      if (origenRuta?.id === puntoEnSeleccion.id) {
        setOrigenRuta(puntoActualizado);
      }
      if (destinoRuta?.id === puntoEnSeleccion.id) {
        setDestinoRuta(puntoActualizado);
      }

      setModoSeleccion(false);
      setPuntoEnSeleccion(null);
      setCoordenadaProvisional(null);
    } catch (err: any) {
      console.error('[LogisticaPage] Error guardando ubicación:', err);
      fb.err(err.message || 'Error al persistir la ubicación geográfica en Cloud Firestore.');
    } finally {
      setGuardandoSeleccion(false);
    }
  };

  // Recopilar todos los puntos logísticos reales (incluyendo conductores satelitales en vivo)
  const todosLosPuntos = useMemo(() => {
    const pts = obtenerPuntosLogisticos();
    const veh = obtenerVehiculosFlota();
    const conductores = conductoresLive
      .map(mapearConductorAPuntoLogistico)
      .filter((p): p is PuntoLogistico => p !== null);
    return [...pts, ...veh, ...conductores];
  }, [conductoresLive, almacenesList, configList]);

  // Puntos específicos para el Monitoreo GPS Real en Vivo respetando la selección activa
  const puntosSeguimientoLive = useMemo(() => {
    const pts = obtenerPuntosLogisticos();
    const veh = obtenerVehiculosFlota();
    const conductoresFiltrados = (
      uidsMonitoreoLive.includes('todos')
        ? conductoresLive
        : conductoresLive.filter(
            (c) =>
              c.telemetria &&
              (uidsMonitoreoLive.includes(c.telemetria.conductorUid) ||
                (c.telemetria.conductorEmail &&
                  uidsMonitoreoLive.some(
                    (u) => u.toLowerCase().trim() === c.telemetria!.conductorEmail.toLowerCase().trim()
                  )))
          )
    )
      .map(mapearConductorAPuntoLogistico)
      .filter((p): p is PuntoLogistico => p !== null);
    return [...pts, ...veh, ...conductoresFiltrados];
  }, [conductoresLive, uidsMonitoreoLive, almacenesList, configList]);

  // Métricas
  const totalGeolocalizados = useMemo(
    () => todosLosPuntos.filter((p) => p.estadoGeoloc === 'geolocalizado').length,
    [todosLosPuntos]
  );
  const totalPendientes = useMemo(
    () => todosLosPuntos.filter((p) => p.estadoGeoloc === 'pendiente_geolocalizacion').length,
    [todosLosPuntos]
  );
  const totalVehiculos = useMemo(
    () => todosLosPuntos.filter((p) => p.tipo === 'vehiculo').length,
    [todosLosPuntos]
  );
  const totalConductoresActivos = useMemo(
    () => conductoresLive.filter((c) => c.estadoConexion === 'activo').length,
    [conductoresLive]
  );

  // Filtrado de puntos para la tabla y listado
  const puntosFiltrados = useMemo(() => {
    return todosLosPuntos.filter((p) => {
      if (filtroTipo !== 'todos' && p.tipo !== filtroTipo) return false;
      if (filtroEstado !== 'todos' && p.estadoGeoloc !== filtroEstado) return false;
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase();
        const coincide =
          p.nombre.toLowerCase().includes(q) ||
          p.direccion.toLowerCase().includes(q) ||
          (p.detalles.contacto && p.detalles.contacto.toLowerCase().includes(q));
        if (!coincide) return false;
      }
      return true;
    });
  }, [todosLosPuntos, filtroTipo, filtroEstado, busqueda]);

  const enviosFiltrados = useMemo(() => {
    return enviosList.filter((e) => {
      const st = normalizarEstadoEnvio(e.estado);
      if (filtroEstadoEnvio !== 'todos' && st !== filtroEstadoEnvio) return false;
      if (filtroOrigenEnvio !== 'todos' && e.tipoOrigen !== filtroOrigenEnvio) return false;
      if (busquedaEnvio.trim()) {
        const q = busquedaEnvio.toLowerCase();
        const coincide =
          e.id.toLowerCase().includes(q) ||
          (e.numeroOperacion && e.numeroOperacion.toLowerCase().includes(q)) ||
          (e.clienteNombre && e.clienteNombre.toLowerCase().includes(q)) ||
          e.destinoDireccion.toLowerCase().includes(q) ||
          e.origenNombre.toLowerCase().includes(q) ||
          (e.conductorNombre && e.conductorNombre.toLowerCase().includes(q)) ||
          (e.vehiculoPlaca && e.vehiculoPlaca.toLowerCase().includes(q));
        if (!coincide) return false;
      }
      return true;
    });
  }, [enviosList, filtroEstadoEnvio, filtroOrigenEnvio, busquedaEnvio]);

  const seleccionarOrigen = (p: PuntoLogistico) => {
    if (p.tipo !== 'almacen') {
      fb.err('Regla obligatoria: El origen de un despacho debe ser exclusivamente uno de los almacenes de LincedIndustry.');
      return;
    }
    setOrigenRuta(p);
    setTabActiva('rutas');
  };

  const seleccionarDestino = (p: PuntoLogistico) => {
    if (p.tipo !== 'cliente') {
      fb.err('Regla obligatoria: El destino de un despacho debe ser exclusivamente un cliente registrado en el ERP.');
      return;
    }
    setDestinoRuta(p);
    setTabActiva('rutas');
  };

  const trazarRutaDeEnvio = (envio: EnvioDespacho) => {
    // Buscar puntos en todosLosPuntos
    const origenP = todosLosPuntos.find(
      (p) => (envio.almacenOrigenId && p.id === `alm-${envio.almacenOrigenId}`) || p.nombre === envio.origenNombre
    );
    const destinoP = todosLosPuntos.find(
      (p) => (envio.clienteId && p.id === `cli-${envio.clienteId}`) ||
             (envio.almacenDestinoId && p.id === `alm-${envio.almacenDestinoId}`) ||
             p.nombre === envio.destinoNombre
    );

    if (origenP) setOrigenRuta(origenP);
    if (destinoP) setDestinoRuta(destinoP);
    setTabActiva('rutas');
  };

  const ejecutarSincronizacion = async () => {
    setSincronizando(true);
    try {
      const res = await sincronizarEnviosPendientes();
      fb.ok(`Sincronización completada: ${res.sincronizados} envíos actualizados en Firestore.`);
    } catch (err: any) {
      fb.err(err.message || 'Error al sincronizar con Firestore.');
    } finally {
      setSincronizando(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <PageHeader
        title="Torre de Control Logística"
        subtitle="Monitoreo de rutas, almacenes, conductores y destinos de distribución"
        actions={
          <button
            type="button"
            className="btn btn-sm"
            onClick={ejecutarSincronizacion}
            disabled={sincronizando}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={14} className={sincronizando ? 'spin' : ''} />
            {sincronizando ? 'Sincronizando...' : 'Sincronizar Firestore'}
          </button>
        }
      />

      {/* Franja de Indicadores Compacta — Dashboard Logístico */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '10px',
          background: '#ffffff',
          padding: '10px 14px',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 8px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <MapPin size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
              Puntos en mapa
            </div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              {totalGeolocalizados}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 8px', borderLeft: '1px solid #f1f5f9' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: totalConductoresActivos > 0 ? '#ecfdf5' : '#f8fafc',
              color: totalConductoresActivos > 0 ? '#16a34a' : '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Radio size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
              Conductores en ruta
            </div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: totalConductoresActivos > 0 ? '#16a34a' : '#0f172a', lineHeight: 1.2 }}>
              {totalConductoresActivos > 0 ? `${totalConductoresActivos} activo(s)` : '0 en ruta'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 8px', borderLeft: '1px solid #f1f5f9' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#f0fdf4',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Building2 size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
              Ubicaciones registradas
            </div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              {todosLosPuntos.length}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 8px', borderLeft: '1px solid #f1f5f9' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#fdf4ff',
              color: '#9333ea',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Truck size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
              Vehículos de la flota
            </div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
              {totalVehiculos} unidades
            </div>
          </div>
        </div>
      </div>

      {/* Selector de Pestañas de Navegación del Módulo */}
      <div style={{ display: 'flex', borderBottom: '1px solid #cbd5e1', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setTabActiva('mapa')}
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'mapa' ? '3px solid #2563eb' : '3px solid transparent',
            color: tabActiva === 'mapa' ? '#2563eb' : '#64748b',
            fontWeight: tabActiva === 'mapa' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <Compass size={17} />
          <span>Torre de Control (Mapa de Perú)</span>
        </button>

        <button
          type="button"
          onClick={() => setTabActiva('ubicaciones')}
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'ubicaciones' ? '3px solid #2563eb' : '3px solid transparent',
            color: tabActiva === 'ubicaciones' ? '#2563eb' : '#64748b',
            fontWeight: tabActiva === 'ubicaciones' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <MapPin size={17} />
          <span>Directorio de Ubicaciones</span>
          <span style={{ background: '#e2e8f0', borderRadius: '10px', padding: '1px 8px', fontSize: '11px' }}>
            {todosLosPuntos.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTabActiva('rutas')}
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'rutas' ? '3px solid #2563eb' : '3px solid transparent',
            color: tabActiva === 'rutas' ? '#2563eb' : '#64748b',
            fontWeight: tabActiva === 'rutas' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <RouteIcon size={17} />
          <span>Trazado de Rutas</span>
          {origenRuta && destinoRuta && (
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d97706' }} />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTabActiva('envios')}
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'envios' ? '3px solid #2563eb' : '3px solid transparent',
            color: tabActiva === 'envios' ? '#2563eb' : '#64748b',
            fontWeight: tabActiva === 'envios' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <Truck size={17} />
          <span>Gestión de Envíos y Despachos</span>
          {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'pendiente').length > 0 ? (
            <span style={{ background: '#fef3c7', color: '#92400e', borderRadius: '10px', padding: '1px 8px', fontSize: '11px', fontWeight: 700 }}>
              {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'pendiente').length} pend.
            </span>
          ) : (
            <span style={{ background: '#e2e8f0', borderRadius: '10px', padding: '1px 8px', fontSize: '11px' }}>
              {enviosList.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTabActiva('simulador')}
          style={{
            background: tabActiva === 'simulador' ? '#eff6ff' : 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'simulador' ? '3px solid #0284c7' : '3px solid transparent',
            color: tabActiva === 'simulador' ? '#0284c7' : '#64748b',
            fontWeight: tabActiva === 'simulador' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <RouteIcon size={17} color={tabActiva === 'simulador' ? '#0284c7' : '#64748b'} />
          <span>Seguimiento de Rutas</span>
        </button>

        <button
          type="button"
          onClick={() => setTabActiva('historial')}
          style={{
            background: tabActiva === 'historial' ? '#ecfeff' : 'transparent',
            border: 'none',
            borderBottom: tabActiva === 'historial' ? '3px solid #0891b2' : '3px solid transparent',
            color: tabActiva === 'historial' ? '#0891b2' : '#64748b',
            fontWeight: tabActiva === 'historial' ? 700 : 500,
            padding: '10px 16px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '14px',
          }}
        >
          <History size={17} color={tabActiva === 'historial' ? '#0891b2' : '#64748b'} />
          <span>Historial GPS y Recorridos</span>
        </button>
      </div>

      {/* PESTAÑA 1: TORRE DE CONTROL Y MAPA */}
      {tabActiva === 'mapa' && (
        <div className="logistica-dashboard-grid">
          {/* Columna Izquierda: Visor Cartográfico */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <MapaPeru
              puntos={todosLosPuntos}
              puntoSeleccionado={puntoSeleccionado}
              onSeleccionarPunto={(p) => {
                if (!modoSeleccion) setPuntoSeleccionado(p);
              }}
              origenRuta={origenRuta}
              destinoRuta={destinoRuta}
              onSeleccionarOrigen={seleccionarOrigen}
              onSeleccionarDestino={seleccionarDestino}
              modoSeleccion={modoSeleccion}
              puntoEnSeleccion={puntoEnSeleccion}
              coordenadaProvisional={coordenadaProvisional}
              onCambiarCoordenadaProvisional={setCoordenadaProvisional}
              onConfirmarSeleccion={confirmarSeleccionUbicacion}
              onCancelarSeleccion={cancelarSeleccionUbicacion}
              guardandoSeleccion={guardandoSeleccion}
              onIniciarSeleccionUbicacion={iniciarSeleccionUbicacion}
              esAdmin={esAdmin}
            />
          </div>

          {/* Columna Derecha: Panel Lateral de Puntos y Ficha */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Buscador Rápido del Panel */}
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '14px' }}>
              <b style={{ fontSize: '13px', color: '#0f172a', display: 'block', marginBottom: '8px' }}>
                Explorador de Puntos Logísticos
              </b>
              <input
                type="text"
                className="input"
                placeholder="Buscar por nombre o dirección…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                style={{ width: '100%', fontSize: '12px', marginBottom: '8px' }}
              />

              {/* Filtro por tipo de ubicación */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['todos', 'sede_central', 'almacen', 'proveedor', 'cliente', 'conductor'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFiltroTipo(t)}
                    style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      border: '1px solid',
                      borderColor: filtroTipo === t ? '#2563eb' : '#cbd5e1',
                      background: filtroTipo === t ? '#eff6ff' : '#ffffff',
                      color: filtroTipo === t ? '#1d4ed8' : '#64748b',
                      cursor: 'pointer',
                      fontWeight: filtroTipo === t ? 700 : 500,
                    }}
                  >
                    {t === 'todos'
                      ? 'Todos'
                      : t === 'sede_central'
                      ? 'Sede'
                      : t === 'almacen'
                      ? 'Almacén'
                      : t === 'proveedor'
                      ? 'Proveedor'
                      : t === 'cliente'
                      ? 'Cliente'
                      : 'Conductores (GPS)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Ficha Activa o Panel de Selección Geográfica */}
            {modoSeleccion ? (
              <div
                style={{
                  background: '#ffffff',
                  border: '2px solid #f59e0b',
                  borderRadius: '10px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.15)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Crosshair size={20} color="#d97706" />
                  <b style={{ fontSize: '14px', color: '#0f172a' }}>Fijar posición en mapa</b>
                </div>

                <div style={{ fontSize: '13px', color: '#334155' }}>
                  <b>{puntoEnSeleccion?.nombre}</b>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    {puntoEnSeleccion?.direccion}
                  </div>
                </div>

                <div
                  style={{
                    background: '#f8fafc',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                >
                  {coordenadaProvisional ? (
                    <div>
                      <div style={{ color: '#059669', fontWeight: 600, marginBottom: '4px' }}>
                        ✓ Coordenadas seleccionadas:
                      </div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px', color: '#334155', fontWeight: 600 }}>
                        Lat: {coordenadaProvisional.lat.toFixed(6)}<br />
                        Lng: {coordenadaProvisional.lng.toFixed(6)}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                        Haz clic en otro punto para mover el pin si es necesario.
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: '#d97706', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <MapPin size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>Haz clic directamente sobre el mapa para situar la ubicación geográfica.</span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={confirmarSeleccionUbicacion}
                    disabled={!coordenadaProvisional || guardandoSeleccion}
                    style={{
                      background: '#059669',
                      borderColor: '#047857',
                      justifyContent: 'center',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {guardandoSeleccion ? (
                      <>
                        <RefreshCw size={14} className="spin" />
                        <span>Guardando en Firestore…</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        <span>Confirmar y Guardar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={cancelarSeleccionUbicacion}
                    disabled={guardandoSeleccion}
                    style={{ justifyContent: 'center' }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : puntoSeleccionado ? (
              <MarcadorDetalleCard
                punto={puntoSeleccionado}
                onClose={() => setPuntoSeleccionado(null)}
                onSeleccionarOrigen={seleccionarOrigen}
                onSeleccionarDestino={seleccionarDestino}
                onIniciarSeleccionUbicacion={iniciarSeleccionUbicacion}
                esAdmin={esAdmin}
              />
            ) : (
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '10px',
                  padding: '14px',
                  maxHeight: '440px',
                  overflowY: 'auto',
                }}
              >
                <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px' }}>
                  Selecciona una ubicación para abrir su ficha o haz clic sobre un marcador del mapa:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {puntosFiltrados.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setPuntoSeleccionado(p)}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <b style={{ fontSize: '13px', color: '#0f172a' }}>{p.nombre}</b>
                        {p.estadoGeoloc === 'geolocalizado' ? (
                          <span style={{ fontSize: '10px', color: '#059669', background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                            En mapa
                          </span>
                        ) : (
                          <span style={{ fontSize: '10px', color: '#d97706', background: '#fffbeb', padding: '1px 6px', borderRadius: '4px', border: '1px solid #fde68a' }}>
                            Pendiente
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '2px' }}>
                        {p.direccion}
                      </span>
                    </div>
                  ))}
                  {puntosFiltrados.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '20px 0', color: '#94a3b8', fontSize: '12px' }}>
                      No se encontraron ubicaciones con los filtros seleccionados.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: DIRECTORIO DE UBICACIONES Y ESTADO DE GEORREFERENCIACIÓN */}
      {tabActiva === 'ubicaciones' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Barra de Filtros del Directorio */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', background: '#ffffff', padding: '14px 18px', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
            <div style={{ flex: 1, minWidth: '240px' }}>
              <input
                type="text"
                className="input"
                placeholder="Filtrar por nombre, dirección o contacto…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <select
                className="select"
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                style={{ fontSize: '13px' }}
              >
                <option value="todos">Todos los tipos</option>
                <option value="sede_central">Sede Corporativa</option>
                <option value="almacen">Almacenes</option>
                <option value="proveedor">Proveedores</option>
                <option value="cliente">Clientes</option>
                <option value="vehiculo">Vehículos</option>
                <option value="conductor">Conductores (GPS en Vivo)</option>
              </select>

              <select
                className="select"
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                style={{ fontSize: '13px' }}
              >
                <option value="todos">Todos los estados</option>
                <option value="geolocalizado">Geolocalizado en mapa</option>
                <option value="pendiente_geolocalizacion">Pendiente de geolocalización</option>
                <option value="ubicacion_no_disponible">Ubicación no disponible</option>
              </select>
            </div>
          </div>

          {/* Tabla de Ubicaciones */}
          <Table<PuntoLogistico>
            rows={puntosFiltrados}
            empty={
              <>
                <b>No hay ubicaciones coincidentes</b>
                Importa almacenes, clientes o proveedores desde Configuración para gestionar su logística.
              </>
            }
            columns={[
              {
                header: 'Tipo',
                render: (p: PuntoLogistico) => {
                  if (p.tipo === 'sede_central') return <Badge tone="navy">Sede Corporativa</Badge>;
                  if (p.tipo === 'almacen') return <Badge tone="navy">Almacén</Badge>;
                  if (p.tipo === 'proveedor') return <Badge tone="warn">Proveedor</Badge>;
                  if (p.tipo === 'cliente') return <Badge tone="ok">Cliente</Badge>;
                  return <Badge>Vehículo</Badge>;
                },
              },
              {
                header: 'Nombre / Razón Social',
                render: (p: PuntoLogistico) => (
                  <div>
                    <b>{p.nombre}</b>
                    {p.detalles.contacto && (
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Contacto: {p.detalles.contacto}</div>
                    )}
                  </div>
                ),
              },
              {
                header: 'Dirección física registrada',
                render: (p: PuntoLogistico) => <span style={{ fontSize: '12px' }}>{p.direccion}</span>,
              },
              {
                header: 'Estado Geográfico',
                render: (p: PuntoLogistico) => {
                  if (p.estadoGeoloc === 'geolocalizado') {
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={14} color="#059669" />
                        <span style={{ color: '#065f46', fontSize: '12px', fontWeight: 600 }}>
                          En mapa ({p.coordenadas?.lat.toFixed(4)}, {p.coordenadas?.lng.toFixed(4)})
                        </span>
                      </div>
                    );
                  }
                  if (p.estadoGeoloc === 'pendiente_geolocalizacion') {
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={14} color="#d97706" />
                        <span style={{ color: '#92400e', fontSize: '12px' }}>Pendiente de geolocalización</span>
                      </div>
                    );
                  }
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ShieldAlert size={14} color="#64748b" />
                      <span style={{ color: '#475569', fontSize: '12px' }}>Ubicación no disponible</span>
                    </div>
                  );
                },
              },
              {
                header: 'Acciones',
                render: (p: PuntoLogistico) => (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        if (
                          esAdmin &&
                          (p.tipo === 'sede_central' || p.tipo === 'almacen' || p.tipo === 'cliente') &&
                          p.estadoGeoloc === 'pendiente_geolocalizacion'
                        ) {
                          iniciarSeleccionUbicacion(p);
                        } else {
                          setPuntoSeleccionado(p);
                          setTabActiva('mapa');
                        }
                      }}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                    >
                      Ver en mapa
                    </button>

                    {esAdmin && (p.tipo === 'sede_central' || p.tipo === 'almacen' || p.tipo === 'cliente') && (
                      <button
                        type="button"
                        className={
                          p.estadoGeoloc === 'pendiente_geolocalizacion'
                            ? 'btn btn-sm btn-primary'
                            : 'btn btn-sm btn-outline'
                        }
                        onClick={() => iniciarSeleccionUbicacion(p)}
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          ...(p.estadoGeoloc === 'pendiente_geolocalizacion'
                            ? { background: '#d97706', borderColor: '#b45309', color: '#ffffff' }
                            : {}),
                        }}
                      >
                        {p.estadoGeoloc === 'pendiente_geolocalizacion' ? 'Geolocalizar' : 'Editar GPS'}
                      </button>
                    )}

                    {/* Origen solo para almacenes registrados */}
                    {p.tipo === 'almacen' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => seleccionarOrigen(p)}
                        style={{ fontSize: '11px', padding: '3px 8px' }}
                        title="Fijar como origen en preparación de ruta"
                      >
                        Origen
                      </button>
                    )}

                    {/* Destino solo para clientes registrados */}
                    {p.tipo === 'cliente' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => seleccionarDestino(p)}
                        style={{ fontSize: '11px', padding: '3px 8px', background: '#dc2626', borderColor: '#b91c1c', color: '#ffffff' }}
                        title="Fijar como destino en preparación de ruta"
                      >
                        Destino
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* PESTAÑA 3: TRAZADO CARTOGRÁFICO DE RUTAS */}
      {tabActiva === 'rutas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <PreparadorRutasPanel
            puntos={todosLosPuntos}
            origen={origenRuta}
            destino={destinoRuta}
            onCambiarOrigen={setOrigenRuta}
            onCambiarDestino={setDestinoRuta}
            onLimpiar={() => {
              setOrigenRuta(null);
              setDestinoRuta(null);
            }}
            onIniciarGeolocalizacion={iniciarSeleccionUbicacion}
          />

          <MapaPeru
            puntos={todosLosPuntos}
            puntoSeleccionado={puntoSeleccionado}
            onSeleccionarPunto={setPuntoSeleccionado}
            origenRuta={origenRuta}
            destinoRuta={destinoRuta}
            onSeleccionarOrigen={seleccionarOrigen}
            onSeleccionarDestino={seleccionarDestino}
          />
        </div>
      )}

      {/* PESTAÑA 4: GESTIÓN DE ENVÍOS Y DESPACHOS (FASE 4) */}
      {tabActiva === 'envios' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Métricas específicas del flujo de envíos */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '14px' }}>
              <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Total Órdenes</span>
              <b style={{ fontSize: '20px', color: '#0f172a' }}>{enviosList.length}</b>
              <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Ventas y transferencias</span>
            </div>

            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '14px' }}>
              <span style={{ fontSize: '11px', color: '#92400e', display: 'block' }}>Pendientes de Asignación</span>
              <b style={{ fontSize: '20px', color: '#b45309' }}>
                {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'pendiente').length}
              </b>
              <span style={{ fontSize: '11px', color: '#92400e', display: 'block' }}>Requieren chofer / vehículo</span>
            </div>

            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '14px' }}>
              <span style={{ fontSize: '11px', color: '#1e40af', display: 'block' }}>Preparados</span>
              <b style={{ fontSize: '20px', color: '#1d4ed8' }}>
                {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'preparado').length}
              </b>
              <span style={{ fontSize: '11px', color: '#1e40af', display: 'block' }}>Listos para partir</span>
            </div>

            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '14px' }}>
              <span style={{ fontSize: '11px', color: '#166534', display: 'block' }}>En Tránsito</span>
              <b style={{ fontSize: '20px', color: '#15803d' }}>
                {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'en_transito').length}
              </b>
              <span style={{ fontSize: '11px', color: '#166534', display: 'block' }}>Con telemetría activa</span>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px' }}>
              <span style={{ fontSize: '11px', color: '#475569', display: 'block' }}>Entregados</span>
              <b style={{ fontSize: '20px', color: '#334155' }}>
                {enviosList.filter((e) => normalizarEstadoEnvio(e.estado) === 'entregado').length}
              </b>
              <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Completados</span>
            </div>
          </div>

          {/* Barra de Filtros de Envíos */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
              background: '#ffffff',
              padding: '14px 18px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
            }}
          >
            <div style={{ flex: 1, minWidth: '240px' }}>
              <input
                type="text"
                className="input"
                placeholder="Buscar por ID, comprobante, cliente, dirección o chofer…"
                value={busquedaEnvio}
                onChange={(e) => setBusquedaEnvio(e.target.value)}
                style={{ width: '100%', fontSize: '13px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <select
                className="select"
                value={filtroEstadoEnvio}
                onChange={(e) => setFiltroEstadoEnvio(e.target.value)}
                style={{ fontSize: '13px' }}
              >
                <option value="todos">Todos los estados</option>
                <option value="pendiente">Pendientes</option>
                <option value="preparado">Preparados</option>
                <option value="en_transito">En tránsito</option>
                <option value="entregado">Entregados</option>
                <option value="cancelado">Cancelados</option>
              </select>

              <select
                className="select"
                value={filtroOrigenEnvio}
                onChange={(e) => setFiltroOrigenEnvio(e.target.value)}
                style={{ fontSize: '13px' }}
              >
                <option value="todos">Todo tipo de origen</option>
                <option value="venta">Ventas Comerciales</option>
                <option value="transferencia">Transferencias de Almacén</option>
              </select>

              <button
                type="button"
                className="btn btn-outline"
                onClick={ejecutarSincronizacion}
                disabled={sincronizando}
                title="Sincronizar solicitudes locales con Cloud Firestore"
                style={{ fontSize: '12px', gap: '6px' }}
              >
                <RefreshCw size={14} className={sincronizando ? 'spin' : ''} />
                <span>Sincronizar Firestore</span>
              </button>
            </div>
          </div>

          {/* Tabla de Envíos */}
          <Table<EnvioDespacho>
            rows={enviosFiltrados}
            empty={
              <>
                <b>No hay órdenes de envío registradas</b>
                Emite una venta con despacho a domicilio o genera una transferencia entre almacenes para iniciar el flujo logístico.
              </>
            }
            columns={[
              {
                header: 'ID / Operación',
                render: (e: EnvioDespacho) => (
                  <div>
                    <b style={{ color: '#0f172a', fontSize: '13px' }}>{e.id}</b>
                    <div style={{ fontSize: '11px', color: '#2563eb', fontWeight: 600 }}>
                      {e.tipoOrigen === 'venta' ? 'Venta: ' : 'Transferencia: '}
                      {e.numeroOperacion || e.referenciaOrigenId}
                    </div>
                  </div>
                ),
              },
              {
                header: 'Tipo',
                render: (e: EnvioDespacho) => (
                  <Badge tone={e.tipoOrigen === 'venta' ? 'navy' : 'warn'}>
                    {e.tipoOrigen === 'venta' ? 'Venta' : 'Transferencia'}
                  </Badge>
                ),
              },
              {
                header: 'Destino / Dirección',
                render: (e: EnvioDespacho) => (
                  <div style={{ maxWidth: '280px' }}>
                    <b style={{ fontSize: '12px', color: '#0f172a' }}>
                      {e.destinoNombre || e.clienteNombre || 'Destino'}
                    </b>
                    <div style={{ fontSize: '11px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {e.destinoDireccion}
                    </div>
                  </div>
                ),
              },
              {
                header: 'Conductor / Vehículo',
                render: (e: EnvioDespacho) => {
                  if (!e.conductorNombre && !e.vehiculoPlaca) {
                    return <span style={{ color: '#d97706', fontSize: '12px', fontStyle: 'italic' }}>Sin asignar</span>;
                  }
                  return (
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '12px', color: '#0f172a' }}>
                        {e.conductorNombre || 'Conductor no especificado'}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {e.vehiculoPlaca ? `Placa: ${e.vehiculoPlaca}` : 'Sin vehículo'}
                      </div>
                    </div>
                  );
                },
              },
              {
                header: 'Salida / Estimación',
                render: (e: EnvioDespacho) => (
                  <div style={{ fontSize: '11px', color: '#475569' }}>
                    <div>
                      Salida: {e.fechaSalida ? fmtDateTime(e.fechaSalida) : 'Pendiente'}
                    </div>
                    <div>
                      Estimada: {e.fechaEstimadaLlegada ? fmtDateTime(e.fechaEstimadaLlegada) : '—'}
                    </div>
                  </div>
                ),
              },
              {
                header: 'Estado',
                render: (e: EnvioDespacho) => {
                  const st = normalizarEstadoEnvio(e.estado);
                  if (st === 'pendiente') return <Badge tone="warn">Pendiente</Badge>;
                  if (st === 'preparado') return <Badge tone="navy">Preparado</Badge>;
                  if (st === 'en_transito') return <Badge tone="navy">En ruta</Badge>;
                  if (st === 'entregado') return <Badge tone="ok">Entregado</Badge>;
                  return <Badge tone="bad">Cancelado</Badge>;
                },
              },
              {
                header: 'Acciones',
                render: (e: EnvioDespacho) => (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => setEnvioGestion(e)}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                    >
                      Gestionar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => trazarRutaDeEnvio(e)}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      title="Trazar ruta entre origen y destino"
                    >
                      Ruta
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        setEnvioParaSimulacion(e);
                        setTabActiva('simulador');
                      }}
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        color: '#0284c7',
                        borderColor: '#bae6fd',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: 650,
                      }}
                      title="Monitorear y ver recorrido de este envío"
                    >
                      <RouteIcon size={12} />
                      Ver recorrido
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* PESTAÑA 5: SEGUIMIENTO DE RUTAS Y MONITOREO VIAL */}
      {tabActiva === 'simulador' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Selector de Modalidad: Monitoreo GPS Real vs Simulador de Camiones */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={() => setSubTabSeguimiento('live')}
                style={{
                  background: subTabSeguimiento === 'live' ? '#1e3a8a' : '#f8fafc',
                  color: subTabSeguimiento === 'live' ? '#ffffff' : '#475569',
                  border: `1px solid ${subTabSeguimiento === 'live' ? '#1e40af' : '#cbd5e1'}`,
                  borderRadius: 6,
                  padding: '7px 14px',
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  transition: 'all 0.15s ease',
                }}
              >
                <Radio size={16} color={subTabSeguimiento === 'live' ? '#4ade80' : '#64748b'} />
                <span>Monitoreo GPS Real en Vivo</span>
                <span
                  style={{
                    background: subTabSeguimiento === 'live' ? '#22c55e' : '#e2e8f0',
                    color: subTabSeguimiento === 'live' ? '#052e16' : '#475569',
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: 10,
                  }}
                >
                  {conductoresLive.filter((c) => c.estadoConexion === 'activo').length} en vivo
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSubTabSeguimiento('simulador')}
                style={{
                  background: subTabSeguimiento === 'simulador' ? '#0284c7' : '#f8fafc',
                  color: subTabSeguimiento === 'simulador' ? '#ffffff' : '#475569',
                  border: `1px solid ${subTabSeguimiento === 'simulador' ? '#0369a1' : '#cbd5e1'}`,
                  borderRadius: 6,
                  padding: '7px 14px',
                  fontSize: 13,
                  fontWeight: 650,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  transition: 'all 0.15s ease',
                }}
              >
                <Truck size={16} />
                <span>Simulador de Camiones (Virtual OSRM)</span>
              </button>
            </div>

            {subTabSeguimiento === 'live' && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setModalSeleccionConductoresAbierto(true)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
              >
                <Users size={15} />
                Seleccionar conductores ({uidsMonitoreoLive.includes('todos') ? 'Todos' : `${uidsMonitoreoLive.length} selec.`})
              </button>
            )}
          </div>

          {/* MODO 1: MONITOREO GPS REAL EN VIVO */}
          {subTabSeguimiento === 'live' && (
            <div className="logistica-seguimiento-grid">
              {/* Columna Izquierda: Panel de Conductores Seleccionados */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    borderRadius: 10,
                    padding: '14px 16px',
                    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Radio size={16} color="#16a34a" />
                      <strong style={{ fontSize: 14, color: '#0f172a' }}>Conductores en Monitoreo</strong>
                    </div>
                    <span style={{ fontSize: 11, color: '#64748b' }}>
                      {uidsMonitoreoLive.includes('todos') ? 'Todos los activos' : `${uidsMonitoreoLive.length} seleccionado(s)`}
                    </span>
                  </div>

                  {(() => {
                    const listaFiltrada = uidsMonitoreoLive.includes('todos')
                      ? conductoresLive
                      : conductoresLive.filter(
                          (c) =>
                            c.telemetria &&
                            (uidsMonitoreoLive.includes(c.telemetria.conductorUid) ||
                              (c.telemetria.conductorEmail &&
                                uidsMonitoreoLive.some(
                                  (u) => u.toLowerCase().trim() === c.telemetria!.conductorEmail.toLowerCase().trim()
                                )))
                        );

                    if (listaFiltrada.length === 0) {
                      return (
                        <div style={{ textAlign: 'center', padding: '24px 12px', background: '#f8fafc', borderRadius: 8, border: '1px dashed #cbd5e1', color: '#64748b', fontSize: 13 }}>
                          No hay conductores transmitiendo señal GPS para la selección actual.
                          <div style={{ marginTop: 8 }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              onClick={() => setModalSeleccionConductoresAbierto(true)}
                              style={{ fontSize: 12 }}
                            >
                              Seleccionar otros conductores
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '65vh', overflowY: 'auto' }}>
                        {listaFiltrada.map((c) => {
                          const data = c.telemetria!;
                          const estaEnfocado = conductorEnfocadoLive?.telemetria?.conductorUid === data.conductorUid;
                          const envioAsoc = enviosList.find((e) => e.id === data.envioId);
                          const enMov = data.enMovimiento ?? ((data.velocidad ?? 0) > 3);

                          return (
                            <div
                              key={data.conductorUid}
                              style={{
                                borderRadius: 8,
                                border: `1px solid ${estaEnfocado ? '#2563eb' : '#e2e8f0'}`,
                                background: estaEnfocado ? '#f0f9ff' : '#f8fafc',
                                padding: 12,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 8,
                                transition: 'all 0.15s ease',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <div>
                                  <b style={{ fontSize: 13, color: '#0f172a' }}>{data.conductorNombre}</b>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>{data.conductorEmail}</div>
                                </div>

                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    background: c.estadoConexion === 'activo' ? '#dcfce7' : '#fef9c3',
                                    color: c.estadoConexion === 'activo' ? '#166534' : '#854d0e',
                                    border: `1px solid ${c.estadoConexion === 'activo' ? '#86efac' : '#fde047'}`,
                                  }}
                                >
                                  {c.estadoConexion === 'activo' ? 'EN VIVO' : 'UBICACIÓN ANTIGUA'}
                                </span>
                              </div>

                              {/* Datos operativos del conductor */}
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 11, color: '#334155' }}>
                                <div>
                                  <span style={{ color: '#64748b' }}>Vehículo: </span>
                                  <strong>{data.vehiculoPlaca || 'Sin asignar'}</strong>
                                </div>
                                <div>
                                  <span style={{ color: '#64748b' }}>Velocidad: </span>
                                  <strong>{data.velocidad ?? 0} km/h</strong>
                                </div>
                                <div>
                                  <span style={{ color: '#64748b' }}>Estado: </span>
                                  <span style={{ color: enMov ? '#16a34a' : '#d97706', fontWeight: 600 }}>
                                    {enMov ? 'En movimiento' : 'Detenido'}
                                  </span>
                                </div>
                                <div>
                                  <span style={{ color: '#64748b' }}>Precisión: </span>
                                  <span>±{data.precision ?? 10}m</span>
                                </div>
                              </div>

                              {/* Distancia recorrida y duración si están presentes */}
                              {(typeof data.distanciaRecorridaKm === 'number' || typeof data.tiempoViajeSegundos === 'number') && (
                                <div style={{ fontSize: 11, color: '#0369a1', background: '#eff6ff', padding: '4px 8px', borderRadius: 4, display: 'flex', justifyContent: 'space-between' }}>
                                  {typeof data.distanciaRecorridaKm === 'number' && (
                                    <span>Recorrido: <strong>{data.distanciaRecorridaKm.toFixed(1)} km</strong></span>
                                  )}
                                  {typeof data.tiempoViajeSegundos === 'number' && (
                                    <span>Tiempo: <strong>{Math.round(data.tiempoViajeSegundos / 60)} min</strong></span>
                                  )}
                                </div>
                              )}

                              {/* Despacho asociado */}
                              {data.envioId && (
                                <div style={{ fontSize: 11, color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px dashed #cbd5e1', paddingTop: 6 }}>
                                  <span>
                                    Despacho: <strong>{data.envioId}</strong>
                                    {envioAsoc ? ` (${envioAsoc.destinoNombre || envioAsoc.clienteNombre})` : ''}
                                  </span>
                                  {envioAsoc && (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      onClick={() => setEnvioGestion(envioAsoc)}
                                      style={{ fontSize: 10, padding: '2px 6px' }}
                                    >
                                      Ver orden
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Botón Ver en tiempo real */}
                              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 4 }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => setConductorEnfocadoLive(c)}
                                  style={{
                                    fontSize: 11,
                                    padding: '4px 8px',
                                    background: estaEnfocado ? '#2563eb' : '#f1f5f9',
                                    color: estaEnfocado ? '#ffffff' : '#334155',
                                    borderColor: estaEnfocado ? '#1d4ed8' : '#cbd5e1',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Navigation size={12} />
                                  {estaEnfocado ? 'Enfocado en mapa' : 'Ver en tiempo real'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Columna Derecha: Mapa Administrativo en Tiempo Real */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 8,
                    border: '1px solid #bfdbfe',
                    padding: '12px 16px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 1px 3px rgba(2, 132, 199, 0.08)',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <Radio size={14} color="#2563eb" /> MONITOREO GPS REAL EN VIVO
                    </span>
                    <span style={{ fontSize: 12, color: '#64748b' }}>
                      {conductorEnfocadoLive?.telemetria
                        ? `Enfocando a: ${conductorEnfocadoLive.telemetria.conductorNombre} · ${conductorEnfocadoLive.telemetria.velocidad ?? 0} km/h`
                        : 'Visualizando posiciones satelitales reportadas por los dispositivos autorizados'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '3px 8px',
                        borderRadius: 4,
                        background: '#f8fafc',
                        color: '#166534',
                        fontWeight: 650,
                        border: '1px solid #86efac',
                      }}
                    >
                      SINCRONIZACIÓN FIRESTORE EN TIEMPO REAL
                    </span>
                  </div>
                </div>

                <MapaPeru
                  puntos={puntosSeguimientoLive}
                  puntoSeleccionado={null}
                  origenRuta={null}
                  destinoRuta={null}
                  modoSeleccion={false}
                  puntoEnSeleccion={null}
                  modoSimulacion={false}
                  historialCoordenadas={puntosLiveConductor}
                  centroInicial={
                    conductorEnfocadoLive?.telemetria?.lat && conductorEnfocadoLive?.telemetria?.lng
                      ? [conductorEnfocadoLive.telemetria.lat, conductorEnfocadoLive.telemetria.lng]
                      : undefined
                  }
                  zoomInicial={conductorEnfocadoLive ? 14 : 7}
                  esAdmin={esAdmin}
                />
              </div>
            </div>
          )}

          {/* MODO 2: SIMULADOR DE CAMIONES (VIRTUAL OSRM) */}
          {subTabSeguimiento === 'simulador' && (
            <div className="logistica-seguimiento-grid">
              {/* Columna Izquierda: Panel de Control del Recorrido */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <SimuladorCamionPanel
                  envios={enviosList}
                  envioSeleccionado={envioParaSimulacion}
                  onSeleccionarEnvio={(e) => setEnvioParaSimulacion(e)}
                  onActualizarEstadoSimulador={(estado) => {
                    setSimuladorState(estado);
                  }}
                  onAbrirGestionEnvio={(e) => setEnvioGestion(e)}
                  usuarioActual={{
                    uid: user || 'usuario-erp',
                    nombre: perfil?.nombre || 'Usuario Autorizado',
                    email: perfil?.email,
                    rol: rol || perfil?.rol,
                  }}
                />
              </div>

              {/* Columna Derecha: Mapa en Modo Seguimiento de Ruta */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  style={{
                    background: '#fff',
                    borderRadius: '8px',
                    border: '1px solid #bfdbfe',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 1px 3px rgba(2, 132, 199, 0.08)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 700,
                      }}
                    >
                      <RouteIcon size={14} /> MODO SIMULADOR VIRTUAL
                    </span>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      {simuladorState?.rutaVial
                        ? `Ruta vial OSRM: ${simuladorState.rutaVial.distanciaTotalKm.toFixed(1)} km · ${simuladorState.rutaVial.coordenadas.length} vértices de carretera`
                        : 'Seleccione un recorrido para visualizar el trayecto vial del vehículo'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        background: '#f8fafc',
                        color: '#334155',
                        fontWeight: 650,
                        border: '1px solid #cbd5e1',
                      }}
                    >
                      GEOMETRÍA CARTOGRÁFICA OSRM
                    </span>
                  </div>
                </div>

                <MapaPeru
                  puntos={todosLosPuntos}
                  puntoSeleccionado={null}
                  origenRuta={null}
                  destinoRuta={null}
                  modoSeleccion={false}
                  puntoEnSeleccion={null}
                  modoSimulacion={true}
                  rutaVialSimulada={simuladorState?.rutaVial?.coordenadas}
                  posicionCamionSimulado={simuladorState?.posicionActual}
                  rumboCamionSimulado={simuladorState?.rumboActual}
                  envioSimulado={envioParaSimulacion}
                  estadoSimulacion={simuladorState?.estado}
                  progresoSimulacion={simuladorState?.progreso}
                  onAbrirDetalleSimulado={() => setModalDetalleSimuladoAbierto(true)}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 6: HISTORIAL GPS Y REPRODUCTOR CRONOLÓGICO */}
      {tabActiva === 'historial' && (
        <ReproductorHistorialGps
          usuarioActual={{
            uid: user || 'usuario-erp',
            nombre: perfil?.nombre || 'Usuario Autorizado',
            email: perfil?.email,
            rol: rol || perfil?.rol,
          }}
          mapaComponent={({ puntosHistorial, puntoActivo, onSeleccionarPunto }) => (
            <MapaPeru
              puntos={todosLosPuntos}
              modoHistorial={true}
              recorridoHistorial={puntosHistorial}
              puntoHistorialSeleccionado={puntoActivo}
              onSeleccionarPuntoHistorial={onSeleccionarPunto}
              seguirPuntoHistorial={seguirCamaraHistorial}
              esAdmin={esAdmin}
            />
          )}
        />
      )}

      {/* Modal de Detalle, Asignación y Ciclo de Vida del Envío */}
      {envioGestion && (
        <ModalGestionEnvio
          envio={envioGestion}
          open={Boolean(envioGestion)}
          onClose={() => setEnvioGestion(null)}
          onActualizado={(actualizado) => {
            setEnvioGestion(actualizado);
            setEnviosList((prev) =>
              prev.map((item) => (item.id === actualizado.id ? actualizado : item))
            );
          }}
          usuarioActual={{
            uid: user || 'usuario-erp',
            nombre: perfil?.nombre || 'Usuario Autorizado',
            email: perfil?.email,
            rol: rol || perfil?.rol,
          }}
        />
      )}

      {/* Modal de Detalle de Envío en Simulación (13 puntos completos) */}
      {modalDetalleSimuladoAbierto && envioParaSimulacion && (
        <ModalDetalleEnvioSimulado
          open={modalDetalleSimuladoAbierto}
          onClose={() => setModalDetalleSimuladoAbierto(false)}
          envio={envioParaSimulacion}
          simulador={simuladorState}
        />
      )}

      {/* Modal de Selección de Conductores en Monitoreo Real */}
      {modalSeleccionConductoresAbierto && (
        <ModalSeleccionConductoresMonitoreo
          open={modalSeleccionConductoresAbierto}
          onClose={() => setModalSeleccionConductoresAbierto(false)}
          conductoresLive={conductoresLive}
          conductoresRegistrados={conductoresRegistrados}
          envios={enviosList}
          seleccionadosUids={uidsMonitoreoLive}
          onSeleccionarConductores={(uids) => {
            setUidsMonitoreoLive(uids);
            if (uids.length === 1 && uids[0] !== 'todos') {
              const cond = conductoresLive.find((c) => c.telemetria?.conductorUid === uids[0]);
              if (cond) setConductorEnfocadoLive(cond);
            }
          }}
        />
      )}
    </div>
  );
}

