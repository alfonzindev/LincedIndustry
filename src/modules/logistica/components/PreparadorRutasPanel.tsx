import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Compass,
  Info,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Trash2,
  User,
  Warehouse,
} from 'lucide-react';
import { Badge } from '../../../core/ui/Kit';
import type { Almacen, Cliente } from '../../../core/types';
import { calcularDistanciaKm, type PuntoLogistico } from '../logistica.service';
import { ModalSeleccionAlmacenOrigen } from './ModalSeleccionAlmacenOrigen';
import { ModalSeleccionClienteDestino } from './ModalSeleccionClienteDestino';

interface PreparadorRutasPanelProps {
  puntos: PuntoLogistico[];
  origen: PuntoLogistico | null;
  destino: PuntoLogistico | null;
  onCambiarOrigen: (p: PuntoLogistico | null) => void;
  onCambiarDestino: (p: PuntoLogistico | null) => void;
  onInvertir?: () => void;
  onLimpiar: () => void;
  onIniciarGeolocalizacion?: (punto: PuntoLogistico) => void;
}

export function PreparadorRutasPanel({
  puntos,
  origen,
  destino,
  onCambiarOrigen,
  onCambiarDestino,
  onInvertir,
  onLimpiar,
  onIniciarGeolocalizacion,
}: PreparadorRutasPanelProps) {
  const [modalOrigenAbierto, setModalOrigenAbierto] = useState(false);
  const [modalDestinoAbierto, setModalDestinoAbierto] = useState(false);

  // Distancia geodésica únicamente cuando ambos puntos tienen coordenadas válidas
  const distanciaKm =
    origen?.coordenadas && destino?.coordenadas
      ? calcularDistanciaKm(origen.coordenadas, destino.coordenadas)
      : null;

  // Conversión de Almacén seleccionado a PuntoLogistico con ID canónico 'alm-{id}'
  const handleSeleccionarAlmacen = (alm: Almacen) => {
    const almLat = (alm as any).lat ?? (alm as any).coordenadas?.lat;
    const almLng = (alm as any).lng ?? (alm as any).coordenadas?.lng;
    const tieneCoord =
      typeof almLat === 'number' &&
      typeof almLng === 'number' &&
      !isNaN(almLat) &&
      !isNaN(almLng);

    const puntoAlm: PuntoLogistico = {
      id: `alm-${alm.id}`,
      nombre: alm.nombre,
      tipo: 'almacen',
      direccion: alm.ubicacion || 'Dirección no especificada',
      coordenadas: tieneCoord ? { lat: almLat, lng: almLng } : undefined,
      estadoGeoloc: tieneCoord ? 'geolocalizado' : 'pendiente_geolocalizacion',
      detalles: {
        notas: tieneCoord
          ? 'Almacén con coordenadas explícitas verificadas.'
          : 'Almacén pendiente de geolocalización.',
      },
    };
    onCambiarOrigen(puntoAlm);
  };

  // Conversión de Cliente seleccionado a PuntoLogistico con ID canónico 'cli-{id}'
  const handleSeleccionarCliente = (cli: Cliente) => {
    const cliLat = (cli as any).lat ?? (cli as any).coordenadas?.lat;
    const cliLng = (cli as any).lng ?? (cli as any).coordenadas?.lng;
    const tieneCoord =
      typeof cliLat === 'number' &&
      typeof cliLng === 'number' &&
      !isNaN(cliLat) &&
      !isNaN(cliLng);

    const puntoCli: PuntoLogistico = {
      id: `cli-${cli.id}`,
      nombre: cli.nombre,
      tipo: 'cliente',
      direccion: cli.direccion || 'Sin dirección física registrada',
      coordenadas: tieneCoord ? { lat: cliLat, lng: cliLng } : undefined,
      estadoGeoloc: tieneCoord ? 'geolocalizado' : 'pendiente_geolocalizacion',
      detalles: {
        telefono: cli.telefono,
        email: cli.email,
        tipoDoc: cli.tipoDoc,
        numDoc: cli.numDoc,
        notas: tieneCoord
          ? 'Punto de entrega comercial geolocalizado.'
          : 'Punto de entrega comercial pendiente de geolocalización.',
      },
    };
    onCambiarDestino(puntoCli);
  };

  // Disparar la geolocalización en mapa para almacén
  const handleGeolocalizarAlmacen = (alm: Almacen) => {
    if (onIniciarGeolocalizacion) {
      const almLat = (alm as any).lat ?? (alm as any).coordenadas?.lat;
      const almLng = (alm as any).lng ?? (alm as any).coordenadas?.lng;
      const tieneCoord =
        typeof almLat === 'number' &&
        typeof almLng === 'number' &&
        !isNaN(almLat) &&
        !isNaN(almLng);

      const puntoAlm: PuntoLogistico = {
        id: `alm-${alm.id}`,
        nombre: alm.nombre,
        tipo: 'almacen',
        direccion: alm.ubicacion || 'Dirección no especificada',
        coordenadas: tieneCoord ? { lat: almLat, lng: almLng } : undefined,
        estadoGeoloc: tieneCoord ? 'geolocalizado' : 'pendiente_geolocalizacion',
        detalles: { notas: 'Almacén en geolocalización manual.' },
      };
      onIniciarGeolocalizacion(puntoAlm);
    }
  };

  // Disparar la geolocalización en mapa para cliente
  const handleGeolocalizarCliente = (cli: Cliente) => {
    if (onIniciarGeolocalizacion) {
      const cliLat = (cli as any).lat ?? (cli as any).coordenadas?.lat;
      const cliLng = (cli as any).lng ?? (cli as any).coordenadas?.lng;
      const tieneCoord =
        typeof cliLat === 'number' &&
        typeof cliLng === 'number' &&
        !isNaN(cliLat) &&
        !isNaN(cliLng);

      const puntoCli: PuntoLogistico = {
        id: `cli-${cli.id}`,
        nombre: cli.nombre,
        tipo: 'cliente',
        direccion: cli.direccion || 'Sin dirección física registrada',
        coordenadas: tieneCoord ? { lat: cliLat, lng: cliLng } : undefined,
        estadoGeoloc: tieneCoord ? 'geolocalizado' : 'pendiente_geolocalizacion',
        detalles: {
          telefono: cli.telefono,
          email: cli.email,
          tipoDoc: cli.tipoDoc,
          numDoc: cli.numDoc,
          notas: 'Cliente en geolocalización manual.',
        },
      };
      onIniciarGeolocalizacion(puntoCli);
    }
  };

  const idAlmacenSeleccionado = origen?.id?.replace(/^alm-/, '') || '';
  const idClienteSeleccionado = destino?.id?.replace(/^cli-/, '') || '';

  const ambosGeolocalizados = Boolean(origen?.coordenadas && destino?.coordenadas);
  const origenPendiente = Boolean(origen && !origen.coordenadas);
  const destinoPendiente = Boolean(destino && !destino.coordenadas);

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '12px',
        padding: '20px',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
      }}
    >
      {/* Título de la sección */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <RouteIcon size={20} color="#2563eb" />
          <h3 style={{ margin: 0, fontSize: '16px', color: '#0f172a', fontWeight: 700 }}>
            Trazado Cartográfico y Preparación de Rutas
          </h3>
        </div>

        {(origen || destino) && (
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={onLimpiar}
            style={{ fontSize: '11px', color: '#64748b' }}
          >
            <Trash2 size={13} />
            <span>Limpiar selección</span>
          </button>
        )}
      </div>

      {/* Selectores dinámicos mediante ventana modal (Reutilizando patrón de Compras y Ventas) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', alignItems: 'stretch' }}>
        {/* Campo Dinámico de Origen (Almacenes LincedIndustry) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#059669', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700 }}>A</span>
            <span>Punto de Origen (Almacén de LincedIndustry)</span>
          </label>

          <div
            className="almacen-form-trigger"
            onClick={() => setModalOrigenAbierto(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setModalOrigenAbierto(true);
              }
            }}
            style={{
              minHeight: '84px',
              border: origen ? (origen.coordenadas ? '1px solid #86efac' : '1px solid #fde68a') : '1px solid #cbd5e1',
              background: origen ? (origen.coordenadas ? '#f0fdf4' : '#fffbeb') : '#ffffff',
            }}
          >
            <div className="almacen-trigger-main">
              <div
                className="almacen-trigger-avatar"
                style={{
                  background: origen ? (origen.coordenadas ? '#dcfce7' : '#fef3c7') : '#edf5fd',
                  color: origen ? (origen.coordenadas ? '#15803d' : '#b45309') : '#1e4f88',
                  borderColor: origen ? (origen.coordenadas ? '#86efac' : '#fde68a') : '#d0e4f7',
                }}
              >
                <Warehouse size={18} />
              </div>
              <div className="almacen-trigger-info">
                <div className="almacen-trigger-title">
                  <b>{origen ? origen.nombre : 'Seleccionar almacén de origen…'}</b>
                  {origen?.coordenadas ? (
                    <span style={{ fontSize: '10px', color: '#059669', background: '#dcfce7', padding: '1px 6px', borderRadius: '4px', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                      <CheckCircle2 size={11} />
                      En mapa [{origen.coordenadas.lat.toFixed(4)}, {origen.coordenadas.lng.toFixed(4)}]
                    </span>
                  ) : origen ? (
                    <span style={{ fontSize: '10px', color: '#d97706', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                      <Clock size={11} />
                      Sin coordenadas
                    </span>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Ventana dinámica</span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {origen ? origen.direccion : 'Haz clic para explorar los almacenes registrados'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={(e) => {
                e.stopPropagation();
                setModalOrigenAbierto(true);
              }}
              style={{ fontSize: '11px', padding: '4px 8px', flexShrink: 0 }}
            >
              {origen ? 'Cambiar' : 'Explorar'}
            </button>
          </div>

          {/* Acción rápida de geolocalización si el origen seleccionado carece de coordenadas */}
          {origenPendiente && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '6px 10px', fontSize: '11px' }}>
              <span style={{ color: '#92400e' }}>
                Este almacén no tiene coordenadas registradas en Firestore.
              </span>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onIniciarGeolocalizacion && origen && onIniciarGeolocalizacion(origen)}
                style={{ background: '#d97706', borderColor: '#b45309', fontSize: '10px', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <Compass size={12} />
                <span>Geolocalizar almacén</span>
              </button>
            </div>
          )}
        </div>

        {/* Campo Dinámico de Destino (Clientes Registrados) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#dc2626', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700 }}>B</span>
            <span>Punto de Destino (Cliente Registrado en ERP)</span>
          </label>

          <div
            className="almacen-form-trigger"
            onClick={() => setModalDestinoAbierto(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setModalDestinoAbierto(true);
              }
            }}
            style={{
              minHeight: '84px',
              border: destino ? (destino.coordenadas ? '1px solid #86efac' : '1px solid #fde68a') : '1px solid #cbd5e1',
              background: destino ? (destino.coordenadas ? '#f0fdf4' : '#fffbeb') : '#ffffff',
            }}
          >
            <div className="almacen-trigger-main">
              <div
                className="almacen-trigger-avatar"
                style={{
                  background: destino ? (destino.coordenadas ? '#dcfce7' : '#fee2e2') : '#f1f5f9',
                  color: destino ? (destino.coordenadas ? '#15803d' : '#dc2626') : '#475569',
                  borderColor: destino ? (destino.coordenadas ? '#86efac' : '#fca5a5') : '#e2e8f0',
                }}
              >
                <User size={18} />
              </div>
              <div className="almacen-trigger-info">
                <div className="almacen-trigger-title">
                  <b>{destino ? destino.nombre : 'Seleccionar cliente de destino…'}</b>
                  {destino?.coordenadas ? (
                    <span style={{ fontSize: '10px', color: '#059669', background: '#dcfce7', padding: '1px 6px', borderRadius: '4px', border: '1px solid #86efac', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                      <CheckCircle2 size={11} />
                      En mapa [{destino.coordenadas.lat.toFixed(4)}, {destino.coordenadas.lng.toFixed(4)}]
                    </span>
                  ) : destino ? (
                    <span style={{ fontSize: '10px', color: '#d97706', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px', border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                      <Clock size={11} />
                      Sin coordenadas
                    </span>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>Ventana dinámica</span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {destino ? destino.direccion : 'Haz clic para consultar el catálogo de clientes'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={(e) => {
                e.stopPropagation();
                setModalDestinoAbierto(true);
              }}
              style={{ fontSize: '11px', padding: '4px 8px', flexShrink: 0 }}
            >
              {destino ? 'Cambiar' : 'Explorar'}
            </button>
          </div>

          {/* Acción rápida de geolocalización si el destino seleccionado carece de coordenadas */}
          {destinoPendiente && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '6px 10px', fontSize: '11px' }}>
              <span style={{ color: '#92400e' }}>
                Este cliente no tiene coordenadas registradas en Firestore.
              </span>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onIniciarGeolocalizacion && destino && onIniciarGeolocalizacion(destino)}
                style={{ background: '#d97706', borderColor: '#b45309', fontSize: '10px', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <Compass size={12} />
                <span>Geolocalizar cliente</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Panel de resultados y validación estricta de coordenadas */}
      {origen && destino && (
        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
          {ambosGeolocalizados ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Badge tone="ok">Ruta lista para despacho</Badge>
                  <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: 700 }}>
                    Distancia geodésica: ~{distanciaKm} km
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#334155', fontWeight: 600 }}>
                  {origen.nombre} ➔ {destino.nombre}
                </div>
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  fontSize: '12px',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <Info size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <b style={{ color: '#0f172a' }}>Trazado cartográfico georreferenciado:</b>
                  <p style={{ margin: '4px 0 0 0' }}>
                    Ambos puntos cuentan con coordenadas verificadas en Cloud Firestore.
                    La línea discontinua en el mapa de Perú representa la trayectoria geodésica entre el almacén <b>{origen.nombre}</b> ({origen.direccion}) y el cliente <b>{destino.nombre}</b> ({destino.direccion}).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                background: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: '8px',
                padding: '14px',
                fontSize: '12px',
                color: '#92400e',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <AlertTriangle size={20} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: '13px', color: '#78350f' }}>
                  Preparación de ruta bloqueada — Coordenadas GPS pendientes:
                </b>
                <p style={{ margin: '4px 0 10px 0', color: '#92400e' }}>
                  {origenPendiente && destinoPendiente
                    ? `Tanto el almacén de origen «${origen.nombre}» como el cliente de destino «${destino.nombre}» carecen de coordenadas geográficas. No se puede generar una ruta vial ficticia sin geolocalización previa.`
                    : origenPendiente
                    ? `El almacén de origen «${origen.nombre}» está pendiente de geolocalización en Firestore. Solo cuenta con dirección de texto.`
                    : `El cliente de destino «${destino.nombre}» está pendiente de geolocalización en Firestore. Solo cuenta con dirección de texto.`}
                </p>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {origenPendiente && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onIniciarGeolocalizacion && onIniciarGeolocalizacion(origen)}
                      style={{ background: '#d97706', borderColor: '#b45309', fontSize: '11px' }}
                    >
                      <Compass size={13} />
                      <span>Geolocalizar almacén «{origen.nombre}»</span>
                    </button>
                  )}

                  {destinoPendiente && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onIniciarGeolocalizacion && onIniciarGeolocalizacion(destino)}
                      style={{ background: '#d97706', borderColor: '#b45309', fontSize: '11px' }}
                    >
                      <Compass size={13} />
                      <span>Geolocalizar cliente «{destino.nombre}»</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ventanas Modales Dinámicas */}
      <ModalSeleccionAlmacenOrigen
        open={modalOrigenAbierto}
        onClose={() => setModalOrigenAbierto(false)}
        selectedId={idAlmacenSeleccionado}
        onSelect={handleSeleccionarAlmacen}
        onGeolocalizarAlmacen={handleGeolocalizarAlmacen}
      />

      <ModalSeleccionClienteDestino
        open={modalDestinoAbierto}
        onClose={() => setModalDestinoAbierto(false)}
        selectedId={idClienteSeleccionado}
        onSelect={handleSeleccionarCliente}
        onGeolocalizarCliente={handleGeolocalizarCliente}
      />
    </div>
  );
}
