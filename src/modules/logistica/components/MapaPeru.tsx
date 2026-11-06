import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Layers,
  MapPin,
  Maximize2,
  Navigation,
  Plus,
  Minus,
  RefreshCw,
  Route as RouteIcon,
  Warehouse,
  Building2,
  Users,
  Truck,
  Info,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
} from 'lucide-react';
import {
  CENTRO_PERU,
  CENTROS_REGIONALES,
  calcularDistanciaKm,
  type PuntoLogistico,
} from '../logistica.service';
import type { CoordenadaGps, EnvioDespacho, RegistroHistorialGps } from '../../../core/types';
import { MarcadorDetalleCard } from './MarcadorDetalleCard';
import { PlayCircle, History } from 'lucide-react';
import { fmtDateTime } from '../../../core/format';

interface MapaPeruProps {
  puntos?: PuntoLogistico[];
  ubicaciones?: PuntoLogistico[];
  puntoSeleccionado?: PuntoLogistico | null;
  onSeleccionarPunto?: (p: PuntoLogistico | null) => void;
  origenRuta?: PuntoLogistico | null;
  destinoRuta?: PuntoLogistico | null;
  onSeleccionarOrigen?: (p: PuntoLogistico) => void;
  onSeleccionarDestino?: (p: PuntoLogistico) => void;
  historialCoordenadas?: { lat: number; lng: number }[];
  altura?: number | string;
  zoomInicial?: number;
  centroInicial?: [number, number];

  // Modo Selección Geográfica Interactiva
  modoSeleccion?: boolean;
  puntoEnSeleccion?: PuntoLogistico | null;
  coordenadaProvisional?: CoordenadaGps | null;
  onCambiarCoordenadaProvisional?: (c: CoordenadaGps | null) => void;
  onConfirmarSeleccion?: () => void;
  onCancelarSeleccion?: () => void;
  guardandoSeleccion?: boolean;
  onIniciarSeleccionUbicacion?: (p: PuntoLogistico) => void;
  esAdmin?: boolean;

  // Fase 5: Modo Simulador de Camiones
  modoSimulacion?: boolean;
  rutaVialSimulada?: CoordenadaGps[] | null;
  posicionCamionSimulado?: CoordenadaGps | null;
  rumboCamionSimulado?: number;
  envioSimulado?: EnvioDespacho | null;
  estadoSimulacion?: string;
  progresoSimulacion?: number;
  onAbrirDetalleSimulado?: () => void;

  // Fase 6: Modo Historial GPS y Reproductor Cronológico
  modoHistorial?: boolean;
  recorridoHistorial?: RegistroHistorialGps[];
  puntoHistorialSeleccionado?: RegistroHistorialGps | null;
  onSeleccionarPuntoHistorial?: (punto: RegistroHistorialGps) => void;
  seguirPuntoHistorial?: boolean;
}

export function MapaPeru({
  puntos: puntosProp,
  ubicaciones,
  puntoSeleccionado,
  onSeleccionarPunto = () => {},
  origenRuta,
  destinoRuta,
  onSeleccionarOrigen,
  onSeleccionarDestino,
  historialCoordenadas,
  altura = 560,
  zoomInicial = 6,
  centroInicial = [CENTRO_PERU.lat, CENTRO_PERU.lng],
  modoSeleccion = false,
  puntoEnSeleccion = null,
  coordenadaProvisional = null,
  onCambiarCoordenadaProvisional = () => {},
  onConfirmarSeleccion,
  onCancelarSeleccion,
  guardandoSeleccion = false,
  onIniciarSeleccionUbicacion,
  esAdmin = false,
  modoSimulacion = false,
  rutaVialSimulada = null,
  posicionCamionSimulado = null,
  rumboCamionSimulado = 0,
  envioSimulado = null,
  estadoSimulacion = 'no_iniciada',
  progresoSimulacion = 0,
  onAbrirDetalleSimulado,
  modoHistorial = false,
  recorridoHistorial = [],
  puntoHistorialSeleccionado = null,
  onSeleccionarPuntoHistorial,
  seguirPuntoHistorial = false,
}: MapaPeruProps) {
  const puntos = puntosProp || ubicaciones || [];
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const routeLayerRef = useRef<any>(null);
  const selectionLayerRef = useRef<any>(null);
  const simulacionLayerRef = useRef<any>(null);
  const camionMarkerRef = useRef<any>(null);
  const rutaPolylineRef = useRef<any>(null);
  const ultimaRutaKeyRef = useRef<string>('');
  const [seguirCamion, setSeguirCamion] = useState(false);

  // Fase 6: Capa y referencias de Reproductor Histórico
  const historialGpsLayerRef = useRef<any>(null);
  const reproductorMarkerRef = useRef<any>(null);
  const historialPolylineRef = useRef<any>(null);
  const ultimaRutaHistorialKeyRef = useRef<string>('');
  const modoSeleccionRef = useRef(modoSeleccion);
  modoSeleccionRef.current = modoSeleccion;
  const onCambiarCoordenadaProvisionalRef = useRef(onCambiarCoordenadaProvisional);
  onCambiarCoordenadaProvisionalRef.current = onCambiarCoordenadaProvisional;
  // P-02: Seguimiento de teselas por lote para evitar avisos inconsistentes
  const loteTeselasRef = useRef<{ errores: number; cargadas: number }>({ errores: 0, cargadas: 0 });

  const [cargandoLibreria, setCargandoLibreria] = useState(true);
  const [errorLibreria, setErrorLibreria] = useState<string | null>(null);
  const [errorTeselas, setErrorTeselas] = useState<string | null>(null);
  const [mostrarLeyenda, setMostrarLeyenda] = useState(true);

  // Filtros de visibilidad de capas
  const [capasVisibles, setCapasVisibles] = useState({
    sede: true,
    almacenes: true,
    proveedores: true,
    clientes: true,
    vehiculos: true,
    conductores: true,
    rutas: true,
  });

  // Puntos con coordenadas verificadas
  const puntosGeolocalizados = puntos.filter((p) => p.coordenadas && p.estadoGeoloc === 'geolocalizado');
  const puntosPendientes = puntos.filter((p) => p.estadoGeoloc === 'pendiente_geolocalizacion');

  // Función para cargar Leaflet desde CDN con reintentos limpios (P-03)
  const cargarLeaflet = async () => {
    if (typeof window === 'undefined') return;

    // Si ya existe en window.L
    if ((window as any).L) {
      setCargandoLibreria(false);
      setErrorLibreria(null);
      return;
    }

    setCargandoLibreria(true);
    setErrorLibreria(null);

    // Carga de CSS con promesa controlada y limpieza DOM en caso de error (P-03)
    const cargarCss = () =>
      new Promise<void>((resolve, reject) => {
        const existente = document.getElementById('leaflet-css-cdn') as HTMLLinkElement | null;
        if (existente) {
          resolve();
          return;
        }

        const link = document.createElement('link');
        link.id = 'leaflet-css-cdn';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        link.onload = () => resolve();
        link.onerror = () => {
          link.remove(); // Retirar elemento fallido para permitir reintento real
          reject(new Error('No se pudo descargar la hoja de estilos de Leaflet (leaflet.css). Verifique su conexión a Internet.'));
        };
        document.head.appendChild(link);
      });

    // Carga de Script JS con promesa controlada y limpieza DOM en caso de error (P-03)
    const cargarScript = () =>
      new Promise<void>((resolve, reject) => {
        const existente = document.getElementById('leaflet-js-cdn') as HTMLScriptElement | null;
        if (existente) {
          if ((window as any).L) {
            resolve();
            return;
          }
          existente.remove(); // Retirar elemento fallido previo
        }

        const script = document.createElement('script');
        script.id = 'leaflet-js-cdn';
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.async = true;
        script.onload = () => {
          if ((window as any).L) {
            resolve();
          } else {
            script.remove();
            reject(new Error('Leaflet se descargó pero no se inicializó en el entorno global.'));
          }
        };
        script.onerror = () => {
          script.remove(); // Retirar elemento fallido para permitir reintento real
          reject(new Error('No se pudo conectar con el servidor CDN de Leaflet (leaflet.js). Verifique su conexión a Internet.'));
        };
        document.head.appendChild(script);
      });

    try {
      await Promise.all([cargarCss(), cargarScript()]);
      setCargandoLibreria(false);
      setErrorLibreria(null);
    } catch (err: any) {
      console.warn('[MapaPeru] Fallo al cargar Leaflet CDN:', err);
      setCargandoLibreria(false);
      setErrorLibreria(err.message || 'No se pudo cargar el motor cartográfico. Se requiere conexión a Internet.');
    }
  };

  useEffect(() => {
    let cancelado = false;
    void cargarLeaflet();
    return () => {
      cancelado = true;
    };
  }, []);

  const reintentarCargaLibreria = () => {
    // P-03: Limpiar elementos DOM fallidos antes de reintentar
    const cssFallido = document.getElementById('leaflet-css-cdn');
    if (cssFallido && !(window as any).L) {
      cssFallido.remove();
    }
    const jsFallido = document.getElementById('leaflet-js-cdn');
    if (jsFallido && !(window as any).L) {
      jsFallido.remove();
    }
    setErrorLibreria(null);
    setCargandoLibreria(true);
    void cargarLeaflet();
  };

  // Inicialización del mapa Leaflet cuando la librería está lista (P-02, P-04)
  useEffect(() => {
    if (cargandoLibreria || errorLibreria || !containerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    // Destruir instancia previa si existiera antes de volver a montar (P-04)
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Crear instancia de mapa centrado en el encuadre inicial
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: false,
    }).setView(centroInicial, zoomInicial);

    // Teselas oficiales de OpenStreetMap con gestión por lote (P-02)
    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c'],
    });

    const handleLoading = () => {
      // Inicia la carga de un lote de teselas (movimiento, zoom o reintento).
      // Se reinician los contadores del lote para aislarlo de vistas anteriores (P-02).
      loteTeselasRef.current = { errores: 0, cargadas: 0 };
    };

    const handleTileError = () => {
      loteTeselasRef.current.errores++;
      if (loteTeselasRef.current.errores >= 2) {
        setErrorTeselas('Dificultad para descargar teselas de OpenStreetMap. Verifique su conexión a Internet.');
      }
    };

    const handleTileLoad = () => {
      loteTeselasRef.current.cargadas++;
    };

    const handleLoad = () => {
      // P-02: Limpiar el aviso ÚNICAMENTE si el lote completó sin incidencias (0 errores)
      // y se cargó al menos una tesela. Si persisten fallos, mantener el aviso.
      if (loteTeselasRef.current.errores === 0 && loteTeselasRef.current.cargadas > 0) {
        setErrorTeselas(null);
      }
    };

    tileLayer.on('loading', handleLoading);
    tileLayer.on('tileerror', handleTileError);
    tileLayer.on('tileload', handleTileLoad);
    tileLayer.on('load', handleLoad);
    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    // Atribución compacta
    L.control.attribution({ position: 'bottomright', prefix: '© OpenStreetMap contributors' }).addTo(map);

    // Capas de marcadores, rutas, selección geográfica y simulación vial
    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    selectionLayerRef.current = L.layerGroup().addTo(map);
    simulacionLayerRef.current = L.layerGroup().addTo(map);
    historialGpsLayerRef.current = L.layerGroup().addTo(map);

    // Escuchador de clics interactivos en el mapa para selección geográfica
    const handleMapClick = (e: any) => {
      if (modoSeleccionRef.current && onCambiarCoordenadaProvisionalRef.current) {
        const lat = Math.round(e.latlng.lat * 1000000) / 1000000;
        const lng = Math.round(e.latlng.lng * 1000000) / 1000000;
        onCambiarCoordenadaProvisionalRef.current({ lat, lng });
      }
    };
    map.on('click', handleMapClick);

    mapInstanceRef.current = map;

    // P-04: Retirar listeners y destruir la instancia del mapa en desmontaje
    return () => {
      map.off('click', handleMapClick);
      if (tileLayerRef.current) {
        tileLayerRef.current.off('loading', handleLoading);
        tileLayerRef.current.off('tileerror', handleTileError);
        tileLayerRef.current.off('tileload', handleTileLoad);
        tileLayerRef.current.off('load', handleLoad);
      }
      if (markersLayerRef.current) {
        markersLayerRef.current.clearLayers();
      }
      if (routeLayerRef.current) {
        routeLayerRef.current.clearLayers();
      }
      if (selectionLayerRef.current) {
        selectionLayerRef.current.clearLayers();
      }
      if (simulacionLayerRef.current) {
        simulacionLayerRef.current.clearLayers();
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      selectionLayerRef.current = null;
      simulacionLayerRef.current = null;
    };
  }, [cargandoLibreria, errorLibreria]);

  // Dibujar marcadores y rutas en Leaflet
  useEffect(() => {
    if (!mapInstanceRef.current || errorLibreria) return;
    const L = (window as any).L;
    if (!L || !markersLayerRef.current || !routeLayerRef.current) return;

    // Limpiar capas previas
    markersLayerRef.current.clearLayers();
    routeLayerRef.current.clearLayers();

    // Función auxiliar para iconos vectoriales diferenciados
    const crearIcono = (tipo: string, seleccionado: boolean) => {
      let bg = '#2563eb';
      let borde = '#1d4ed8';
      let etiqueta = 'A';

      if (tipo === 'sede_central') {
        bg = '#0f172a';
        borde = '#f59e0b';
        etiqueta = '★';
      } else if (tipo === 'almacen') {
        bg = '#2563eb';
        borde = '#1e40af';
        etiqueta = 'ALM';
      } else if (tipo === 'proveedor') {
        bg = '#d97706';
        borde = '#b45309';
        etiqueta = 'PRV';
      } else if (tipo === 'cliente') {
        bg = '#059669';
        borde = '#047857';
        etiqueta = 'CLI';
      } else if (tipo === 'vehiculo') {
        bg = '#475569';
        borde = '#334155';
        etiqueta = 'CAM';
      } else if (tipo === 'conductor') {
        bg = '#16a34a';
        borde = '#15803d';
        etiqueta = 'GPS';
      }

      const size = seleccionado ? 38 : 32;

      return L.divIcon({
        className: 'linced-map-marker',
        html: `
          <div style="
            background: ${bg};
            border: 2px solid ${seleccionado ? '#ffffff' : borde};
            box-shadow: 0 4px 10px rgba(0,0,0,0.3)${seleccionado ? ', 0 0 0 3px #2563eb' : ''};
            color: #ffffff;
            width: ${size}px;
            height: ${size}px;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
          ">
            <span style="
              transform: rotate(45deg);
              font-size: ${tipo === 'sede_central' ? '14px' : '9px'};
              font-weight: 800;
              letter-spacing: -0.05em;
            ">${etiqueta}</span>
          </div>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
        popupAnchor: [0, -size],
      });
    };

    // Renderizar puntos geolocalizados
    puntosGeolocalizados.forEach((p) => {
      if (!p.coordenadas) return;

      // Filtrado por capas activas
      if (p.tipo === 'sede_central' && !capasVisibles.sede) return;
      if (p.tipo === 'almacen' && !capasVisibles.almacenes) return;
      if (p.tipo === 'proveedor' && !capasVisibles.proveedores) return;
      if (p.tipo === 'cliente' && !capasVisibles.clientes) return;
      if (p.tipo === 'vehiculo' && !capasVisibles.vehiculos) return;
      if (p.tipo === 'conductor' && !capasVisibles.conductores) return;

      const isSel = puntoSeleccionado?.id === p.id;
      const marker = L.marker([p.coordenadas.lat, p.coordenadas.lng], {
        icon: crearIcono(p.tipo, isSel),
        title: p.nombre,
      });

      if (p.tipo === 'conductor') {
        marker.bindPopup(`
          <div style="font-family: system-ui, -apple-system, sans-serif; padding: 4px; min-width: 200px;">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
              <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 6px #22c55e;"></span>
              <strong style="color: #0f172a; font-size: 13px;">${p.nombre}</strong>
            </div>
            <div style="font-size: 11px; color: #64748b; margin-bottom: 6px;">${p.detalles?.email || ''}</div>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 6px 8px; border-radius: 6px; font-size: 11px; color: #334155; line-height: 1.4;">
              <div><strong>Estado:</strong> ${p.direccion || 'En ruta'}</div>
              <div>${p.detalles?.notas || ''}</div>
              <div><strong>Vehículo:</strong> ${p.detalles?.placa || 'Sin asignar'}</div>
            </div>
          </div>
        `);
      }

      marker.on('click', () => {
        onSeleccionarPunto(p);
      });

      marker.addTo(markersLayerRef.current);
    });

    // Dibujar trayectoria histórica de GPS si se proporciona
    if (historialCoordenadas && historialCoordenadas.length > 1) {
      const latlngs = historialCoordenadas.map((c) => [c.lat, c.lng]);
      const trayectoria = L.polyline(latlngs, {
        color: '#0284c7',
        weight: 4,
        opacity: 0.85,
        lineJoin: 'round',
      }).addTo(routeLayerRef.current);

      // Marcador de inicio de recorrido
      L.circleMarker(latlngs[0], {
        radius: 6,
        fillColor: '#64748b',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 1,
      }).addTo(routeLayerRef.current);

      // Si no hay ruta origen/destino explícita, ajustar encuadre a la trayectoria del conductor
      if (!origenRuta && !destinoRuta) {
        mapInstanceRef.current.fitBounds(trayectoria.getBounds(), { padding: [40, 40] });
      }
    }

    // Dibujar ruta entre origen y destino si ambos tienen coordenadas válidas
    if (capasVisibles.rutas && origenRuta?.coordenadas && destinoRuta?.coordenadas) {
      const p1 = [origenRuta.coordenadas.lat, origenRuta.coordenadas.lng];
      const p2 = [destinoRuta.coordenadas.lat, destinoRuta.coordenadas.lng];

      // Marcador de Origen (A - Verde)
      const iconoOrigen = L.divIcon({
        className: 'linced-pin-origen',
        html: `
          <div style="background:#059669; border:2px solid #ffffff; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:bold; box-shadow:0 3px 8px rgba(0,0,0,0.4);">
            A
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker(p1, { icon: iconoOrigen }).addTo(routeLayerRef.current);

      // Marcador de Destino (B - Rojo/Ámbar)
      const iconoDestino = L.divIcon({
        className: 'linced-pin-destino',
        html: `
          <div style="background:#dc2626; border:2px solid #ffffff; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:bold; box-shadow:0 3px 8px rgba(0,0,0,0.4);">
            B
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker(p2, { icon: iconoDestino }).addTo(routeLayerRef.current);

      // Línea de trazo aproximado (Directa discontinua en ámbar para advertir que no es ruta vial aún)
      const polyline = L.polyline([p1, p2], {
        color: '#d97706',
        weight: 4,
        opacity: 0.85,
        dashArray: '8, 8',
      }).addTo(routeLayerRef.current);

      // Ajustar encuadre para que se vean ambos puntos
      mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });
    }
  }, [puntosGeolocalizados, puntoSeleccionado, origenRuta, destinoRuta, historialCoordenadas, capasVisibles, errorLibreria]);

  // Dibujar marcador provisional en modo de selección geográfica interactiva
  useEffect(() => {
    if (!mapInstanceRef.current || errorLibreria || !selectionLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    selectionLayerRef.current.clearLayers();

    if (modoSeleccion && coordenadaProvisional) {
      const { lat, lng } = coordenadaProvisional;

      const iconoProvisional = L.divIcon({
        className: 'linced-marker-provisional',
        html: `
          <div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
            <div style="
              position: absolute;
              width: 44px;
              height: 44px;
              border-radius: 50%;
              background: rgba(245, 158, 11, 0.35);
              border: 2px dashed #d97706;
              box-sizing: border-box;
            "></div>
            <div style="
              width: 32px;
              height: 32px;
              border-radius: 50% 50% 50% 0;
              transform: rotate(-45deg);
              background: #f59e0b;
              border: 3px solid #ffffff;
              box-shadow: 0 4px 12px rgba(0,0,0,0.4);
              display: flex;
              align-items: center;
              justify-content: center;
            ">
              <span style="transform: rotate(45deg); font-size: 14px; color: #ffffff; font-weight: 800;">📍</span>
            </div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 38],
        popupAnchor: [0, -38],
      });

      const marker = L.marker([lat, lng], {
        icon: iconoProvisional,
        draggable: true,
        zIndexOffset: 1000,
        title: puntoEnSeleccion?.nombre || 'Ubicación provisional seleccionada',
      });

      marker.bindTooltip(
        `<b>${puntoEnSeleccion?.nombre || 'Selección de Ubicación'}</b><br/><span style="color:#b45309;font-weight:600;">(Selección provisional - Pendiente de guardar)</span><br/>Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`,
        { permanent: true, direction: 'top', offset: [0, -32] }
      );

      marker.on('dragend', (e: any) => {
        const pos = e.target.getLatLng();
        if (onCambiarCoordenadaProvisionalRef.current) {
          onCambiarCoordenadaProvisionalRef.current({
            lat: Math.round(pos.lat * 1000000) / 1000000,
            lng: Math.round(pos.lng * 1000000) / 1000000,
          });
        }
      });

      marker.addTo(selectionLayerRef.current);
    }
  }, [modoSeleccion, coordenadaProvisional, puntoEnSeleccion, errorLibreria]);

  // Enfoque cartográfico al activar el modo de selección
  useEffect(() => {
    if (modoSeleccion && mapInstanceRef.current) {
      if (coordenadaProvisional) {
        mapInstanceRef.current.setView([coordenadaProvisional.lat, coordenadaProvisional.lng], 14, { animate: true });
      } else if (puntoEnSeleccion?.tipo === 'sede_central') {
        // Enfoque por defecto en Lima y Callao / Ate
        mapInstanceRef.current.setView([CENTROS_REGIONALES.limaCallao.lat, CENTROS_REGIONALES.limaCallao.lng], 12, { animate: true });
      }
    }
  }, [modoSeleccion]);

  // Función constructora del icono del camión orientado al frente vial (Norte = 0°)
  const crearIconoCamion = (rumbo: number) => {
    const L = (window as any).L;
    if (!L) return null;
    return L.divIcon({
      className: 'linced-camion-simulado',
      html: `
        <div style="position:relative; width:52px; height:52px; display:flex; align-items:center; justify-content:center; cursor:pointer;">
          <div style="
            position:absolute;
            width:48px;
            height:48px;
            border-radius:50%;
            background:rgba(124, 58, 237, 0.25);
            border:2px solid #7c3aed;
            box-shadow:0 0 16px rgba(124, 58, 237, 0.7);
          "></div>
          <div class="camion-rotacion-wrapper" style="
            width:38px;
            height:38px;
            border-radius:50%;
            background:#6d28d9;
            border:2.5px solid #ffffff;
            display:flex;
            align-items:center;
            justify-content:center;
            box-shadow:0 4px 12px rgba(0,0,0,0.35);
            transform: rotate(${rumbo}deg);
            transition: transform 0.15s ease-out;
            position:relative;
          ">
            <div style="
              position:absolute;
              top:-5px;
              left:50%;
              transform:translateX(-50%);
              width:0;
              height:0;
              border-left:4px solid transparent;
              border-right:4px solid transparent;
              border-bottom:7px solid #38bdf8;
              filter:drop-shadow(0 1px 2px rgba(0,0,0,0.5));
            "></div>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="transform: rotate(-90deg);">
              <rect x="1" y="3" width="15" height="13"></rect>
              <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
              <circle cx="5.5" cy="18.5" r="2.5"></circle>
              <circle cx="18.5" cy="18.5" r="2.5"></circle>
            </svg>
          </div>
          <div style="
            position:absolute;
            bottom:-9px;
            background:#4c1d95;
            color:#f5f3ff;
            font-size:9px;
            font-weight:800;
            padding:1px 5px;
            border-radius:3px;
            white-space:nowrap;
            border:1px solid #c4b5fd;
            letter-spacing:0.02em;
            box-shadow:0 2px 4px rgba(0,0,0,0.3);
          ">
            SIMULACIÓN
          </div>
        </div>
      `,
      iconSize: [52, 52],
      iconAnchor: [26, 26],
      popupAnchor: [0, -28],
    });
  };

  // 1. Efecto de Geometría Vial y Marcadores de Extremo (Solo se redibuja si cambia la ruta o el envío)
  useEffect(() => {
    if (!mapInstanceRef.current || !simulacionLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (!modoSimulacion && !rutaVialSimulada) {
      simulacionLayerRef.current.clearLayers();
      camionMarkerRef.current = null;
      rutaPolylineRef.current = null;
      ultimaRutaKeyRef.current = '';
      return;
    }

    if (rutaVialSimulada && rutaVialSimulada.length >= 2) {
      const rutaKey = `${envioSimulado?.id || ''}_${rutaVialSimulada.length}_${rutaVialSimulada[0].lat}_${rutaVialSimulada[rutaVialSimulada.length - 1].lat}`;
      if (rutaKey !== ultimaRutaKeyRef.current) {
        ultimaRutaKeyRef.current = rutaKey;
        simulacionLayerRef.current.clearLayers();
        camionMarkerRef.current = null;

        const latlngs = rutaVialSimulada.map((c) => [c.lat, c.lng]);

        // Sombra vial decorativa púrpura
        L.polyline(latlngs, {
          color: '#4c1d95',
          weight: 10,
          opacity: 0.3,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(simulacionLayerRef.current);

        // Trazo principal de la ruta vial OSRM
        const rutaPolyline = L.polyline(latlngs, {
          color: '#7c3aed',
          weight: 6,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(simulacionLayerRef.current);
        rutaPolylineRef.current = rutaPolyline;

        // Marcador de Origen A (Almacén - Verde vibrante)
        const pOrigen = latlngs[0];
        const iconoOrigen = L.divIcon({
          className: 'linced-sim-origen',
          html: `
            <div style="background:#059669; border:2px solid #ffffff; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; font-size:12px; box-shadow:0 3px 10px rgba(0,0,0,0.4);">
              A
            </div>
          `,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        L.marker(pOrigen, { icon: iconoOrigen, title: 'Origen de la ruta' })
          .bindTooltip(`<b>Origen:</b> ${envioSimulado?.origenNombre || 'Almacén de Despacho'}`, { direction: 'top' })
          .addTo(simulacionLayerRef.current);

        // Marcador de Destino B (Cliente - Rojo)
        const pDestino = latlngs[latlngs.length - 1];
        const iconoDestino = L.divIcon({
          className: 'linced-sim-destino',
          html: `
            <div style="background:#dc2626; border:2px solid #ffffff; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; font-size:12px; box-shadow:0 3px 10px rgba(0,0,0,0.4);">
              B
            </div>
          `,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        L.marker(pDestino, { icon: iconoDestino, title: 'Destino de la ruta' })
          .bindTooltip(`<b>Destino:</b> ${envioSimulado?.destinoNombre || 'Cliente Receptor'}`, { direction: 'top' })
          .addTo(simulacionLayerRef.current);

        // Ajuste de encuadre inicial en la ruta vial
        try {
          mapInstanceRef.current.fitBounds(rutaPolyline.getBounds(), { padding: [50, 50], maxZoom: 16 });
        } catch {
          // Si el mapa aún no está listo
        }
      }
    }
  }, [modoSimulacion, rutaVialSimulada, envioSimulado?.id]);

  // 2. Efecto de Animación del Camión y Seguimiento de Cámara (Actualiza posición y rotación a 60 FPS sin parpadeos)
  useEffect(() => {
    if (!mapInstanceRef.current || !simulacionLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (!posicionCamionSimulado) {
      if (camionMarkerRef.current) {
        simulacionLayerRef.current.removeLayer(camionMarkerRef.current);
        camionMarkerRef.current = null;
      }
      return;
    }

    const rumbo = rumboCamionSimulado ?? 0;

    if (camionMarkerRef.current) {
      // 2a. Desplazar posición suavemente
      camionMarkerRef.current.setLatLng([posicionCamionSimulado.lat, posicionCamionSimulado.lng]);

      // 2b. Rotar el cabezal del camión según el rumbo del tramo vial
      const el = camionMarkerRef.current.getElement();
      if (el) {
        const wrapper = el.querySelector('.camion-rotacion-wrapper') as HTMLElement | null;
        if (wrapper) {
          wrapper.style.transform = `rotate(${rumbo}deg)`;
        }
      }

      // 2c. Seguimiento activo de la cámara si el usuario lo habilitó
      if (seguirCamion && mapInstanceRef.current) {
        mapInstanceRef.current.panTo([posicionCamionSimulado.lat, posicionCamionSimulado.lng], {
          animate: true,
          duration: 0.15,
        });
      }
    } else {
      // Crear marcador por primera vez
      const iconoCamion = crearIconoCamion(rumbo);
      if (!iconoCamion) return;

      const camionMarker = L.marker([posicionCamionSimulado.lat, posicionCamionSimulado.lng], {
        icon: iconoCamion,
        zIndexOffset: 3000,
        title: `Camión Simulado - Envío ${envioSimulado?.id || ''}`,
      });

      const popupHtml = `
        <div style="font-family:inherit; min-width:220px; padding:2px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="background:#ede9fe; color:#6d28d9; font-weight:800; font-size:10px; padding:2px 6px; border-radius:4px; border:1px solid #c4b5fd;">
              MODO SIMULACIÓN
            </span>
            <span style="font-weight:800; font-size:11px; color:#7c3aed;">
              ${(progresoSimulacion ?? 0).toFixed(0)}%
            </span>
          </div>
          <div style="font-weight:800; font-size:13px; color:#0f172a; margin-bottom:4px;">
            ${envioSimulado?.id || 'Envío Linced'}
          </div>
          <div style="font-size:11px; color:#475569; margin-bottom:2px;">
            Conductor: <b>${envioSimulado?.conductorNombre || 'Asignado'}</b>
          </div>
          <div style="font-size:11px; color:#475569; margin-bottom:2px;">
            Vehículo: <b>${envioSimulado?.vehiculoPlaca || 'Camión Linced'}</b>
          </div>
          <div style="font-size:11px; color:#475569; margin-bottom:4px;">
            Ruta: <b>${envioSimulado?.origenNombre || 'Origen'}</b> ➔ <b>${envioSimulado?.destinoNombre || 'Destino'}</b>
          </div>
          <div style="font-size:10px; color:#64748b; background:#f8fafc; padding:4px 6px; border-radius:4px; margin-bottom:8px; border:1px solid #e2e8f0;">
            Carga: ${envioSimulado?.itemsResumen || 'Productos comerciales'}
          </div>
          <button id="btn-detalle-camion-sim" style="width:100%; background:#7c3aed; color:#ffffff; border:none; border-radius:6px; padding:6px 10px; font-size:11px; font-weight:700; cursor:pointer;">
            Ver detalle completo del envío
          </button>
        </div>
      `;

      camionMarker.bindPopup(popupHtml);
      camionMarker.on('popupopen', () => {
        setTimeout(() => {
          const btn = document.getElementById('btn-detalle-camion-sim');
          if (btn && onAbrirDetalleSimulado) {
            btn.onclick = () => {
              camionMarker.closePopup();
              onAbrirDetalleSimulado();
            };
          }
        }, 50);
      });

      camionMarker.addTo(simulacionLayerRef.current);
      camionMarkerRef.current = camionMarker;

      if (seguirCamion && mapInstanceRef.current) {
        mapInstanceRef.current.panTo([posicionCamionSimulado.lat, posicionCamionSimulado.lng], {
          animate: true,
          duration: 0.15,
        });
      }
    }
  }, [
    posicionCamionSimulado,
    rumboCamionSimulado,
    progresoSimulacion,
    seguirCamion,
    envioSimulado,
    onAbrirDetalleSimulado,
  ]);

  // Controles de cámara de simulación
  const centrarEnCamion = () => {
    if (mapInstanceRef.current && posicionCamionSimulado) {
      mapInstanceRef.current.setView([posicionCamionSimulado.lat, posicionCamionSimulado.lng], 16, { animate: true });
    }
  };

  const verRutaCompleta = () => {
    if (mapInstanceRef.current && rutaPolylineRef.current) {
      try {
        mapInstanceRef.current.fitBounds(rutaPolylineRef.current.getBounds(), { padding: [50, 50], maxZoom: 16 });
      } catch {
        // Ignorar si aún no hay bounds
      }
    }
  };

  // =========================================================================
  // FASE 6: REPRODUCTOR CRONOLÓGICO Y TRAZADO DE HISTORIAL GPS
  // =========================================================================

  const crearIconoReproductor = (rumbo: number, modo: 'gps_real' | 'simulado' = 'gps_real') => {
    const L = (window as any).L;
    if (!L) return null;
    const esReal = modo === 'gps_real';
    const colorPrimario = esReal ? '#0284c7' : '#7c3aed';
    const colorBg = esReal ? '#0369a1' : '#6d28d9';
    const textoModo = esReal ? 'GPS REAL' : 'SIMULACIÓN';

    return L.divIcon({
      className: 'linced-reproductor-historico',
      html: `
        <div style="position:relative; width:52px; height:52px; display:flex; align-items:center; justify-content:center; cursor:pointer;">
          <div style="
            position:absolute;
            width:48px;
            height:48px;
            border-radius:50%;
            background:${esReal ? 'rgba(2, 132, 199, 0.25)' : 'rgba(124, 58, 237, 0.25)'};
            border:2px solid ${colorPrimario};
            box-shadow:0 0 16px ${esReal ? 'rgba(2, 132, 199, 0.7)' : 'rgba(124, 58, 237, 0.7)'};
          "></div>
          <div class="reproductor-rotacion-wrapper" style="
            width:38px;
            height:38px;
            border-radius:50%;
            background:${colorBg};
            border:2.5px solid #ffffff;
            display:flex;
            align-items:center;
            justify-content:center;
            box-shadow:0 4px 12px rgba(0,0,0,0.35);
            transform: rotate(${rumbo}deg);
            transition: transform 0.15s ease-out;
            position:relative;
          ">
            <div style="
              position:absolute;
              top:-5px;
              left:50%;
              transform:translateX(-50%);
              width:0;
              height:0;
              border-left:4px solid transparent;
              border-right:4px solid transparent;
              border-bottom:7px solid #38bdf8;
              filter:drop-shadow(0 1px 2px rgba(0,0,0,0.5));
            "></div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </div>
          <div style="
            position:absolute;
            bottom:-9px;
            background:${esReal ? '#075985' : '#4c1d95'};
            color:#f0f9ff;
            font-size:9px;
            font-weight:800;
            padding:1px 5px;
            border-radius:3px;
            white-space:nowrap;
            border:1px solid ${esReal ? '#7dd3fc' : '#c4b5fd'};
            letter-spacing:0.02em;
            box-shadow:0 2px 4px rgba(0,0,0,0.3);
          ">
            ${textoModo}
          </div>
        </div>
      `,
      iconSize: [52, 52],
      iconAnchor: [26, 26],
      popupAnchor: [0, -28],
    });
  };

  // 1. Trazo del Historial GPS y Marcadores Cronológicos (Fase 6)
  useEffect(() => {
    if (!mapInstanceRef.current || !historialGpsLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (!modoHistorial || !recorridoHistorial || recorridoHistorial.length === 0) {
      historialGpsLayerRef.current.clearLayers();
      reproductorMarkerRef.current = null;
      historialPolylineRef.current = null;
      ultimaRutaHistorialKeyRef.current = '';
      return;
    }

    const key = `${recorridoHistorial.length}_${recorridoHistorial[0].id || recorridoHistorial[0].timestamp}_${recorridoHistorial[recorridoHistorial.length - 1].timestamp}`;
    if (key === ultimaRutaHistorialKeyRef.current) return;
    ultimaRutaHistorialKeyRef.current = key;

    historialGpsLayerRef.current.clearLayers();
    reproductorMarkerRef.current = null;

    const esSimulado = recorridoHistorial.some((p) => p.modo === 'simulado');
    const colorTrazo = esSimulado ? '#8b5cf6' : '#0284c7';
    const colorSombra = esSimulado ? '#4c1d95' : '#0369a1';

    // Agrupar en segmentos continuos respetando discontinuidades (>= 15 min sin señal)
    const segmentosContinuos: [number, number][][] = [];
    let segmentoActual: [number, number][] = [];

    for (let i = 0; i < recorridoHistorial.length; i++) {
      const p = recorridoHistorial[i];
      segmentoActual.push([p.lat, p.lng]);

      if (i < recorridoHistorial.length - 1) {
        const siguiente = recorridoHistorial[i + 1];
        const t1 = new Date(p.timestamp || 0).getTime();
        const t2 = new Date(siguiente.timestamp || 0).getTime();
        const diffMin = Math.round((t2 - t1) / 60000);

        if (diffMin >= 15) {
          segmentosContinuos.push(segmentoActual);
          segmentoActual = [];

          // Dibujar línea punteada indicadora de discontinuidad
          const lineaDiscontinua = L.polyline([[p.lat, p.lng], [siguiente.lat, siguiente.lng]], {
            color: '#f59e0b',
            weight: 3,
            dashArray: '6, 8',
            opacity: 0.8,
          }).addTo(historialGpsLayerRef.current);

          lineaDiscontinua.bindTooltip(
            `<b>⚠️ Discontinuidad Satelital:</b> ${diffMin} min sin telemetría entre lecturas consecutivas.`,
            { direction: 'top' }
          );
        }
      }
    }

    if (segmentoActual.length > 0) {
      segmentosContinuos.push(segmentoActual);
    }

    // Dibujar cada segmento continuo sobre el mapa
    let primerPolyline: any = null;
    segmentosContinuos.forEach((seg) => {
      if (seg.length >= 2) {
        L.polyline(seg, {
          color: colorSombra,
          weight: 8,
          opacity: 0.25,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(historialGpsLayerRef.current);

        const poly = L.polyline(seg, {
          color: colorTrazo,
          weight: 5,
          opacity: 0.9,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(historialGpsLayerRef.current);

        if (!primerPolyline) primerPolyline = poly;
      }
    });

    historialPolylineRef.current = primerPolyline;

    // Marcador de Inicio / Origen (A)
    const pIni = recorridoHistorial[0];
    const iconoIni = L.divIcon({
      className: 'linced-hist-inicio',
      html: `
        <div style="background:#059669; border:2.5px solid #ffffff; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; font-size:12px; box-shadow:0 3px 10px rgba(0,0,0,0.35);">
          A
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    L.marker([pIni.lat, pIni.lng], { icon: iconoIni })
      .bindTooltip(`<b>Origen (Punto A):</b> ${fmtDateTime(pIni.timestamp)}<br>${pIni.conductorNombre || ''}`, { direction: 'top' })
      .addTo(historialGpsLayerRef.current);

    // Marcador de Fin / Destino (B)
    const pFin = recorridoHistorial[recorridoHistorial.length - 1];
    const iconoFin = L.divIcon({
      className: 'linced-hist-fin',
      html: `
        <div style="background:#dc2626; border:2.5px solid #ffffff; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; font-weight:800; font-size:12px; box-shadow:0 3px 10px rgba(0,0,0,0.35);">
          B
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    L.marker([pFin.lat, pFin.lng], { icon: iconoFin })
      .bindTooltip(`<b>Destino (Punto B):</b> ${fmtDateTime(pFin.timestamp)}<br>${pFin.conductorNombre || ''}`, { direction: 'top' })
      .addTo(historialGpsLayerRef.current);

    // Marcadores circulares para cada punto intermedio
    recorridoHistorial.forEach((pt, idx) => {
      if (idx === 0 || idx === recorridoHistorial.length - 1) return;

      const circle = L.circleMarker([pt.lat, pt.lng], {
        radius: 4,
        fillColor: '#ffffff',
        fillOpacity: 1,
        color: colorTrazo,
        weight: 2,
      });

      circle.bindTooltip(
        `<b>Punto ${idx + 1} de ${recorridoHistorial.length}</b><br>Hora: ${fmtDateTime(pt.timestamp)}<br>Velocidad: ${pt.velocidad ?? 0} km/h · Precisión: ±${pt.precision ?? 0}m`,
        { direction: 'top' }
      );

      circle.on('click', () => {
        if (onSeleccionarPuntoHistorial) onSeleccionarPuntoHistorial(pt);
      });

      circle.addTo(historialGpsLayerRef.current);
    });

    // Ajuste de encuadre en el historial completo
    try {
      const todosLatLngs = recorridoHistorial.map((p) => [p.lat, p.lng]);
      const bounds = L.latLngBounds(todosLatLngs);
      mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    } catch {
      // Ignorar si aún no está montado
    }
  }, [modoHistorial, recorridoHistorial]);

  // 2. Marcador del Reproductor Cronológico (Fase 6)
  useEffect(() => {
    if (!mapInstanceRef.current || !historialGpsLayerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (!modoHistorial || !puntoHistorialSeleccionado) {
      if (reproductorMarkerRef.current) {
        historialGpsLayerRef.current.removeLayer(reproductorMarkerRef.current);
        reproductorMarkerRef.current = null;
      }
      return;
    }

    const rumbo = puntoHistorialSeleccionado.rumbo ?? 0;
    const modo = puntoHistorialSeleccionado.modo || 'gps_real';

    if (reproductorMarkerRef.current) {
      reproductorMarkerRef.current.setLatLng([puntoHistorialSeleccionado.lat, puntoHistorialSeleccionado.lng]);

      const el = reproductorMarkerRef.current.getElement();
      if (el) {
        const wrapper = el.querySelector('.reproductor-rotacion-wrapper') as HTMLElement | null;
        if (wrapper) {
          wrapper.style.transform = `rotate(${rumbo}deg)`;
        }
      }

      if (seguirPuntoHistorial && mapInstanceRef.current) {
        mapInstanceRef.current.panTo([puntoHistorialSeleccionado.lat, puntoHistorialSeleccionado.lng], {
          animate: true,
          duration: 0.2,
        });
      }
    } else {
      const icono = crearIconoReproductor(rumbo, modo);
      if (!icono) return;

      const marker = L.marker([puntoHistorialSeleccionado.lat, puntoHistorialSeleccionado.lng], {
        icon: icono,
        zIndexOffset: 3500,
        title: `Historial GPS - ${fmtDateTime(puntoHistorialSeleccionado.timestamp)}`,
      });

      const popupHtml = `
        <div style="font-family:inherit; min-width:210px; padding:2px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="background:${modo === 'gps_real' ? '#e0f2fe' : '#ede9fe'}; color:${modo === 'gps_real' ? '#0369a1' : '#6d28d9'}; font-weight:800; font-size:10px; padding:2px 6px; border-radius:4px; border:1px solid ${modo === 'gps_real' ? '#7dd3fc' : '#c4b5fd'};">
              ${modo === 'gps_real' ? '🛰️ GPS REAL SATELITAL' : '🧪 SIMULACIÓN VIAL'}
            </span>
          </div>
          <div style="font-size:12px; font-weight:800; color:#0f172a; margin-bottom:4px;">
            ${fmtDateTime(puntoHistorialSeleccionado.timestamp)}
          </div>
          <div style="font-size:11px; color:#475569; margin-bottom:2px;">
            Conductor: <b>${puntoHistorialSeleccionado.conductorNombre || 'Conductor'}</b>
          </div>
          ${puntoHistorialSeleccionado.envioId ? `<div style="font-size:11px; color:#475569; margin-bottom:2px;">Envío: <b>${puntoHistorialSeleccionado.envioId}</b></div>` : ''}
          <div style="font-size:11px; color:#0369a1; margin-bottom:2px;">
            Velocidad: <b>${puntoHistorialSeleccionado.velocidad ?? 0} km/h</b> · Rumbo: <b>${rumbo}°</b>
          </div>
          <div style="font-size:11px; color:#64748b; margin-bottom:4px;">
            Precisión satelital: <b>±${puntoHistorialSeleccionado.precision ?? 0} m</b>
          </div>
          <div style="font-size:10px; color:#94a3b8; background:#f8fafc; padding:3px 6px; border-radius:4px; border:1px solid #e2e8f0;">
            Coords: ${puntoHistorialSeleccionado.lat.toFixed(5)}, ${puntoHistorialSeleccionado.lng.toFixed(5)}
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.addTo(historialGpsLayerRef.current);
      reproductorMarkerRef.current = marker;

      if (seguirPuntoHistorial && mapInstanceRef.current) {
        mapInstanceRef.current.panTo([puntoHistorialSeleccionado.lat, puntoHistorialSeleccionado.lng], {
          animate: true,
          duration: 0.2,
        });
      }
    }
  }, [modoHistorial, puntoHistorialSeleccionado, seguirPuntoHistorial]);

  // Controles de cámara de historial
  const centrarEnPuntoHistorial = () => {
    if (mapInstanceRef.current && puntoHistorialSeleccionado) {
      mapInstanceRef.current.setView([puntoHistorialSeleccionado.lat, puntoHistorialSeleccionado.lng], 16, { animate: true });
    }
  };

  const verRecorridoHistorialCompleto = () => {
    if (mapInstanceRef.current && recorridoHistorial && recorridoHistorial.length > 0) {
      const L = (window as any).L;
      if (!L) return;
      const bounds = L.latLngBounds(recorridoHistorial.map((p) => [p.lat, p.lng]));
      try {
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
      } catch {
        // Ignorar
      }
    }
  };

  // Centrar mapa en un punto específico
  const centrarEn = (lat: number, lng: number, zoom = 14) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], zoom, { animate: true });
    }
  };

  // Controles de zoom manuales
  const zoomIn = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomIn();
  };
  const zoomOut = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomOut();
  };

  // H-02: Si falla la descarga de Leaflet, mostrar estado honesto de no disponibilidad en vez de un mapa ficticio
  if (errorLibreria) {
    return (
      <div
        style={{
          width: '100%',
          height: typeof altura === 'number' ? `${altura}px` : altura,
          borderRadius: '12px',
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: '#fef3c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#d97706',
          }}
        >
          <AlertTriangle size={28} />
        </div>
        <b style={{ fontSize: '16px', color: '#0f172a' }}>Mapa cartográfico no disponible</b>
        <p style={{ margin: 0, fontSize: '13px', color: '#64748b', maxWidth: '440px', lineHeight: 1.5 }}>
          No se pudo conectar con el servicio cartográfico externo. Se requiere conexión a Internet para descargar la biblioteca cartográfica y visualizar las teselas de OpenStreetMap.
        </p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={reintentarCargaLibreria}
          style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <RefreshCw size={14} /> Reintentar conexión
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: typeof altura === 'number' ? `${altura}px` : altura,
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid #cbd5e1',
        background: '#f8fafc',
      }}
    >
      {/* Contenedor del Mapa Leaflet */}
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          zIndex: 1,
          cursor: modoSeleccion ? 'crosshair' : undefined,
        }}
      />

      {/* Estado de carga */}
      {cargandoLibreria && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(255, 255, 255, 0.92)',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
          }}
        >
          <RefreshCw size={28} className="spin" color="#2563eb" />
          <b style={{ color: '#0f172a', fontSize: '14px' }}>Cargando cartografía interactiva de Perú…</b>
          <span style={{ fontSize: '12px', color: '#64748b' }}>Conectando con teselas de OpenStreetMap</span>
        </div>
      )}

      {/* H-03: Alerta visible de error en la descarga de teselas de OpenStreetMap */}
      {errorTeselas && (
        <div
          style={{
            position: 'absolute',
            top: '12px',
            left: '12px',
            right: '12px',
            zIndex: 90,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            padding: '8px 12px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: '12px',
            color: '#92400e',
            boxShadow: '0 2px 4px rgba(0,0,0,0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>{errorTeselas}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorTeselas(null);
              loteTeselasRef.current = { errores: 0, cargadas: 0 };
              if (tileLayerRef.current) tileLayerRef.current.redraw();
            }}
            style={{
              background: '#fef3c7',
              border: '1px solid #f59e0b',
              padding: '2px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 600,
              color: '#78350f',
            }}
          >
            Reintentar teselas
          </button>
        </div>
      )}



      {/* Banner Flotante de Modo Selección Geográfica */}
      {modoSeleccion && (
        <div
          style={{
            position: 'absolute',
            top: errorTeselas ? '56px' : '14px',
            left: '14px',
            right: '14px',
            zIndex: 80,
            background: 'rgba(255, 255, 255, 0.98)',
            border: '2px solid #f59e0b',
            borderRadius: '12px',
            padding: '12px 18px',
            boxShadow: '0 10px 25px -5px rgba(245, 158, 11, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '280px', flex: 1 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Crosshair size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <b style={{ fontSize: '14px', color: '#0f172a' }}>
                  Fijar ubicación: {puntoEnSeleccion?.nombre || 'Sede / Almacén'}
                </b>
                <span
                  style={{
                    fontSize: '11px',
                    background: '#fef3c7',
                    color: '#92400e',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontWeight: 600,
                    border: '1px solid #fde68a',
                  }}
                >
                  Modo Selección en Mapa
                </span>
              </div>
              <div style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#475569' }}>
                {coordenadaProvisional ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        color: '#065f46',
                        fontWeight: 600,
                        background: '#ecfdf5',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border: '1px solid #a7f3d0',
                      }}
                    >
                      📍 Lat: {coordenadaProvisional.lat.toFixed(6)}, Lng: {coordenadaProvisional.lng.toFixed(6)}
                    </span>
                    <span style={{ color: '#b45309', fontSize: '11px' }}>
                      (Provisional · Haz clic en otro punto o arrastra el marcador para reubicar)
                    </span>
                  </span>
                ) : (
                  <span>Haz clic directamente sobre el punto exacto del mapa para colocar el marcador.</span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {onCancelarSeleccion && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={onCancelarSeleccion}
                disabled={guardandoSeleccion}
                style={{ fontSize: '12px', padding: '6px 12px' }}
              >
                Cancelar
              </button>
            )}

            {onConfirmarSeleccion && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={onConfirmarSeleccion}
                disabled={!coordenadaProvisional || guardandoSeleccion}
                style={{
                  fontSize: '12px',
                  padding: '6px 16px',
                  background: '#059669',
                  borderColor: '#047857',
                  color: '#ffffff',
                  fontWeight: 600,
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
                    <span>Confirmar y Guardar en Firestore</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra de herramientas: Enfoques rápidos a regiones de Perú */}
      <div
        style={{
          position: 'absolute',
          top: modoSeleccion ? (errorTeselas ? '160px' : '108px') : errorTeselas ? '56px' : '14px',
          left: '14px',
          zIndex: 50,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          background: 'rgba(255, 255, 255, 0.95)',
          padding: '6px',
          borderRadius: '8px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          backdropFilter: 'blur(4px)',
          border: '1px solid #e2e8f0',
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          style={{ fontSize: '11px', padding: '4px 8px', height: '28px' }}
          onClick={() => centrarEn(CENTROS_REGIONALES.limaCallao.lat, CENTROS_REGIONALES.limaCallao.lng, 11)}
        >
          Lima y Callao
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          style={{ fontSize: '11px', padding: '4px 8px', height: '28px' }}
          onClick={() => centrarEn(CENTROS_REGIONALES.norte.lat, CENTROS_REGIONALES.norte.lng, 9)}
        >
          Costa Norte
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          style={{ fontSize: '11px', padding: '4px 8px', height: '28px' }}
          onClick={() => centrarEn(CENTROS_REGIONALES.sur.lat, CENTROS_REGIONALES.sur.lng, 8)}
        >
          Ica y Sur
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          style={{ fontSize: '11px', padding: '4px 8px', height: '28px' }}
          onClick={() => centrarEn(CENTROS_REGIONALES.peru.lat, CENTROS_REGIONALES.peru.lng, 6)}
        >
          Todo el Perú
        </button>
      </div>

      {/* Controles de Cámara exclusivos del Modo Simulación (Fase 5) */}
      {modoSimulacion && (
        <div
          style={{
            position: 'absolute',
            top: modoSeleccion ? '160px' : errorTeselas ? '96px' : '14px',
            right: '16px',
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '6px',
            background: 'rgba(255, 255, 255, 0.96)',
            padding: '5px 10px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(109, 40, 217, 0.15)',
            backdropFilter: 'blur(4px)',
            border: '1.5px solid #c4b5fd',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '4px' }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#7c3aed',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#5b21b6', letterSpacing: '0.02em' }}>
              CÁMARA VIAL
            </span>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            style={{
              fontSize: '11px',
              padding: '4px 9px',
              height: '28px',
              background: '#7c3aed',
              color: '#ffffff',
              border: 'none',
              fontWeight: 600,
            }}
            onClick={centrarEnCamion}
            disabled={!posicionCamionSimulado}
            title="Centrar mapa en la posición actual del camión"
          >
            🎯 Centrar en camión
          </button>

          <button
            type="button"
            className="btn btn-sm"
            style={{
              fontSize: '11px',
              padding: '4px 9px',
              height: '28px',
              background: seguirCamion ? '#059669' : '#f8fafc',
              color: seguirCamion ? '#ffffff' : '#334155',
              border: seguirCamion ? '1px solid #047857' : '1px solid #cbd5e1',
              fontWeight: 700,
            }}
            onClick={() => setSeguirCamion((prev) => !prev)}
            title="Seguir continuamente al camión en movimiento por las curvas de la carretera"
          >
            {seguirCamion ? '📹 Seguir: ACTIVO' : '📹 Seguir: OFF'}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline"
            style={{ fontSize: '11px', padding: '4px 9px', height: '28px' }}
            onClick={verRutaCompleta}
            disabled={!rutaVialSimulada || rutaVialSimulada.length < 2}
            title="Ver toda la geometría vial del trayecto"
          >
            🗺️ Ver ruta completa
          </button>
        </div>
      )}

      {/* Controles de Cámara exclusivos del Modo Historial GPS (Fase 6) */}
      {modoHistorial && (
        <div
          style={{
            position: 'absolute',
            top: modoSeleccion ? '160px' : errorTeselas ? '96px' : '14px',
            right: '16px',
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '6px',
            background: 'rgba(255, 255, 255, 0.96)',
            padding: '5px 10px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(2, 132, 199, 0.15)',
            backdropFilter: 'blur(4px)',
            border: '1.5px solid #7dd3fc',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '4px' }}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#0284c7',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#0369a1', letterSpacing: '0.02em' }}>
              HISTORIAL GPS
            </span>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            style={{
              fontSize: '11px',
              padding: '4px 9px',
              height: '28px',
              background: '#0284c7',
              color: '#ffffff',
              border: 'none',
              fontWeight: 600,
            }}
            onClick={centrarEnPuntoHistorial}
            disabled={!puntoHistorialSeleccionado}
            title="Centrar mapa en la posición activa del reproductor"
          >
            🎯 Centrar posición
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline"
            style={{ fontSize: '11px', padding: '4px 9px', height: '28px' }}
            onClick={verRecorridoHistorialCompleto}
            disabled={!recorridoHistorial || recorridoHistorial.length === 0}
            title="Ver todo el recorrido registrado en el periodo"
          >
            🗺️ Ver recorrido completo
          </button>
        </div>
      )}

      {/* Controles de Zoom Flotantes */}
      <div
        style={{
          position: 'absolute',
          bottom: '24px',
          right: '16px',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <button
          type="button"
          onClick={zoomIn}
          style={{
            width: '34px',
            height: '34px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            color: '#1e293b',
          }}
          title="Acercar mapa"
          aria-label="Acercar zoom"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          onClick={zoomOut}
          style={{
            width: '34px',
            height: '34px',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            color: '#1e293b',
          }}
          title="Alejar mapa"
          aria-label="Alejar zoom"
        >
          <Minus size={18} />
        </button>
      </div>

      {/* Panel de Leyenda Cartográfica Flotante */}
      <div
        style={{
          position: 'absolute',
          bottom: '16px',
          left: '16px',
          zIndex: 50,
          background: 'rgba(255, 255, 255, 0.96)',
          border: '1px solid #cbd5e1',
          borderRadius: '10px',
          padding: '10px 14px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
          maxWidth: '280px',
          fontSize: '11px',
          backdropFilter: 'blur(4px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
          <b style={{ color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '10px' }}>
            Leyenda de Puntos Logísticos
          </b>
          <button
            onClick={() => setMostrarLeyenda(!mostrarLeyenda)}
            style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '10px', padding: 0 }}
          >
            {mostrarLeyenda ? 'Ocultar' : 'Ver'}
          </button>
        </div>

        {mostrarLeyenda && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#334155' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#0f172a', border: '2px solid #f59e0b' }} />
              <span>Sede Central Ate (Planta)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#2563eb' }} />
              <span>Almacenes de Inventario</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#d97706' }} />
              <span>Proveedores de Insumos</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#059669' }} />
              <span>Clientes / Destinos</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#475569' }} />
              <span>Vehículos de Flota</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#0284c7', border: '1px solid #0369a1' }} />
              <span>Conductores (GPS en Vivo)</span>
            </div>
            {origenRuta && destinoRuta && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '4px', borderTop: '1px solid #e2e8f0' }}>
                <div style={{ width: '18px', height: '3px', background: '#d97706', borderStyle: 'dashed' }} />
                <span style={{ color: '#b45309', fontWeight: 600 }}>Trazo aproximado (Línea directa)</span>
              </div>
            )}
            <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px solid #e2e8f0', fontSize: '10px', color: '#64748b' }}>
              <span>{puntosGeolocalizados.length} en mapa · </span>
              <span style={{ color: '#d97706' }}>{puntosPendientes.length} pendientes</span>
            </div>
          </div>
        )}
      </div>

      {/* Ficha Flotante del Marcador Seleccionado */}
      {!modoSeleccion && puntoSeleccionado && (
        <div
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            zIndex: 60,
          }}
        >
          <MarcadorDetalleCard
            punto={puntoSeleccionado}
            onClose={() => onSeleccionarPunto(null)}
            onSeleccionarOrigen={onSeleccionarOrigen}
            onSeleccionarDestino={onSeleccionarDestino}
            onCentrarEnMapa={(p) => {
              if (p.coordenadas) centrarEn(p.coordenadas.lat, p.coordenadas.lng, 14);
            }}
            onIniciarSeleccionUbicacion={onIniciarSeleccionUbicacion}
            esAdmin={esAdmin}
          />
        </div>
      )}
    </div>
  );
}

export default MapaPeru;
