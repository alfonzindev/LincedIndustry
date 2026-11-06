import { Building2, CheckCircle2, Clock, MapPin, Navigation, Phone, ShieldAlert, Truck, User, Warehouse, X } from 'lucide-react';
import { Badge } from '../../../core/ui/Kit';
import type { PuntoLogistico } from '../logistica.service';

interface MarcadorDetalleCardProps {
  punto: PuntoLogistico;
  onClose: () => void;
  onSeleccionarOrigen?: (punto: PuntoLogistico) => void;
  onSeleccionarDestino?: (punto: PuntoLogistico) => void;
  onCentrarEnMapa?: (punto: PuntoLogistico) => void;
  onIniciarSeleccionUbicacion?: (punto: PuntoLogistico) => void;
  esAdmin?: boolean;
}

export function MarcadorDetalleCard({
  punto,
  onClose,
  onSeleccionarOrigen,
  onSeleccionarDestino,
  onCentrarEnMapa,
  onIniciarSeleccionUbicacion,
  esAdmin = false,
}: MarcadorDetalleCardProps) {
  const getIcono = () => {
    switch (punto.tipo) {
      case 'sede_central':
        return <Building2 size={20} color="#0f172a" />;
      case 'almacen':
        return <Warehouse size={20} color="#2563eb" />;
      case 'proveedor':
        return <Building2 size={20} color="#d97706" />;
      case 'cliente':
        return <User size={20} color="#059669" />;
      case 'vehiculo':
        return <Truck size={20} color="#475569" />;
      case 'conductor':
        return <Navigation size={20} color="#0891b2" />;
      default:
        return <MapPin size={20} color="#64748b" />;
    }
  };

  const getTipoEtiqueta = () => {
    switch (punto.tipo) {
      case 'sede_central':
        return 'Sede Corporativa Linced';
      case 'almacen':
        return 'Almacén de Inventario';
      case 'proveedor':
        return 'Proveedor de Insumos';
      case 'cliente':
        return 'Destino de Entrega (Cliente)';
      case 'vehiculo':
        return 'Unidad de Transporte';
      case 'conductor':
        return 'Conductor de Flota';
      default:
        return 'Punto Logístico';
    }
  };

  return (
    <div
      style={{
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '12px',
        padding: '18px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
        maxWidth: '380px',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              background: '#f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {getIcono()}
          </div>
          <div>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: 600 }}>
              {getTipoEtiqueta()}
            </span>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#0f172a', fontWeight: 700 }}>
              {punto.nombre}
            </h4>
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '4px',
            borderRadius: '6px',
          }}
          title="Cerrar ficha"
          aria-label="Cerrar ficha de ubicación"
        >
          <X size={18} />
        </button>
      </div>

      {/* Estado de geolocalización */}
      <div style={{ marginBottom: '14px' }}>
        {punto.estadoGeoloc === 'geolocalizado' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ecfdf5', padding: '6px 10px', borderRadius: '6px', border: '1px solid #a7f3d0' }}>
            <CheckCircle2 size={15} color="#059669" />
            <span style={{ fontSize: '12px', color: '#065f46', fontWeight: 600 }}>
              Geolocalizado en el mapa
            </span>
          </div>
        )}

        {punto.estadoGeoloc === 'pendiente_geolocalizacion' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fffbeb', padding: '6px 10px', borderRadius: '6px', border: '1px solid #fde68a' }}>
            <Clock size={15} color="#d97706" />
            <span style={{ fontSize: '12px', color: '#92400e', fontWeight: 600 }}>
              Pendiente de geolocalización
            </span>
          </div>
        )}

        {punto.estadoGeoloc === 'ubicacion_no_disponible' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '6px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <ShieldAlert size={15} color="#64748b" />
            <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>
              Ubicación no disponible (Sin GPS)
            </span>
          </div>
        )}
      </div>

      {/* Datos físicos de la ubicación */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: '#334155', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <MapPin size={16} color="#64748b" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{punto.direccion}</span>
        </div>

        {punto.coordenadas && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'monospace', fontSize: '11px', color: '#475569', background: '#f8fafc', padding: '4px 8px', borderRadius: '4px' }}>
            <span>Lat: {punto.coordenadas.lat.toFixed(5)}</span>
            <span>·</span>
            <span>Lng: {punto.coordenadas.lng.toFixed(5)}</span>
          </div>
        )}

        {punto.detalles.contacto && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={15} color="#64748b" />
            <span>{punto.detalles.contacto}</span>
          </div>
        )}

        {punto.detalles.telefono && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Phone size={15} color="#64748b" />
            <span>{punto.detalles.telefono}</span>
          </div>
        )}

        {punto.detalles.numDoc && (
          <div style={{ fontSize: '12px', color: '#64748b' }}>
            {punto.detalles.tipoDoc || 'DOC'}: <b>{punto.detalles.numDoc}</b>
          </div>
        )}

        {punto.detalles.notas && (
          <div style={{ fontSize: '12px', fontStyle: 'italic', color: '#64748b', background: '#f8fafc', padding: '6px 8px', borderRadius: '6px' }}>
            {punto.detalles.notas}
          </div>
        )}
      </div>

      {/* Acciones */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {/* Acción de Selección y Registro Geográfico en Mapa */}
        {(punto.tipo === 'sede_central' || punto.tipo === 'almacen' || punto.tipo === 'cliente') && onIniciarSeleccionUbicacion && esAdmin && (
          <button
            type="button"
            className={punto.estadoGeoloc === 'geolocalizado' ? 'btn btn-sm btn-outline' : 'btn btn-sm btn-primary'}
            onClick={() => onIniciarSeleccionUbicacion(punto)}
            style={{
              width: '100%',
              justifyContent: 'center',
              fontSize: '12px',
              gap: '6px',
              ...(punto.estadoGeoloc !== 'geolocalizado'
                ? { background: '#d97706', borderColor: '#b45309', color: '#ffffff' }
                : {}),
            }}
          >
            <MapPin size={14} />
            <span>
              {punto.estadoGeoloc === 'geolocalizado'
                ? 'Corregir ubicación en mapa'
                : 'Fijar ubicación en el mapa'}
            </span>
          </button>
        )}

        {punto.coordenadas && onCentrarEnMapa && (
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => onCentrarEnMapa(punto)}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <MapPin size={14} />
            <span>Centrar en mapa</span>
          </button>
        )}

        <div style={{ display: 'flex', gap: '6px' }}>
          {onSeleccionarOrigen && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onSeleccionarOrigen(punto)}
              style={{ flex: 1, justifyContent: 'center', fontSize: '11px' }}
            >
              Fijar como Origen
            </button>
          )}

          {onSeleccionarDestino && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => onSeleccionarDestino(punto)}
              style={{ flex: 1, justifyContent: 'center', fontSize: '11px' }}
            >
              Fijar como Destino
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
