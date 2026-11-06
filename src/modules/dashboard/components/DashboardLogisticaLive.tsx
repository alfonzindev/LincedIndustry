import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, MapPin, Radio, Truck } from 'lucide-react';
import { Badge } from '../../../core/ui/Kit';
import type { Kardex, Producto } from '../../../core/types';
import { money, num } from '../../../core/format';
import { stockDe } from '../../inventario/inventario.service';
import { type EstadoConductorGps, suscribirConductoresEnVivo } from '../../logistica/gps.service';

interface Props {
  productos: Producto[];
  kardex: Kardex[];
  conductoresLive?: EstadoConductorGps[];
}

export function DashboardLogisticaLive({ productos, kardex, conductoresLive: propConductores }: Props) {
  const [internalConductores, setInternalConductores] = useState<EstadoConductorGps[]>([]);

  // Suscripción reactiva y limpia a Firestore para GPS en vivo sólo si no se proporciona desde el padre
  useEffect(() => {
    if (propConductores !== undefined) return;
    const unsub = suscribirConductoresEnVivo((lista) => {
      setInternalConductores(lista);
    });
    return () => {
      unsub();
    };
  }, [propConductores]);

  const conductoresLive = propConductores !== undefined ? propConductores : internalConductores;

  // Productos con stock crítico o agotado calculado desde Kardex
  const criticos = productos
    .map((p) => ({
      p,
      stock: stockDe(kardex, p.id),
    }))
    .filter((x) => x.stock <= x.p.stockMin)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 5);

  const conductoresActivos = conductoresLive.filter((c) => c.estadoConexion === 'activo');

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
        gap: 16,
        marginBottom: 16,
      }}
    >
      {/* 1. Monitor Logístico y GPS en Vivo */}
      <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          className="panel-h"
          style={{
            paddingBottom: 10,
            borderBottom: '1px solid #f1f5f9',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Radio size={16} color={conductoresActivos.length > 0 ? '#10b981' : '#64748b'} className={conductoresActivos.length > 0 ? 'gps-pulse-icon' : ''} />
              <span>Monitoreo GPS en Vivo</span>
            </h3>
            <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
              Telemetría satelital directa desde dispositivos móviles
            </p>
          </div>

          <Link
            to="/logistica/mapa"
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#0284c7',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span>Torre de Control</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="panel-b" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {conductoresLive.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: '24px 16px', margin: 'auto' }}>
              <Radio size={28} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
              <b style={{ fontSize: 12, color: '#1e293b' }}>Sin conductores transmitiendo</b>
              <p style={{ margin: '2px 0 0', fontSize: 11 }}>
                Cuando los conductores activen «Compartir ubicación» en Mi Ruta, aparecerán aquí en tiempo real.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {conductoresLive.slice(0, 4).map((c) => {
                const tel = c.telemetria;
                const enVivo = c.estadoConexion === 'activo';
                return (
                  <div
                    key={tel?.conductorUid || Math.random().toString()}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: enVivo ? '#f0fdf4' : '#f8fafc',
                      border: `1px solid ${enVivo ? '#bbf7d0' : '#e2e8f0'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          background: enVivo ? '#10b981' : '#94a3b8',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: 12,
                          flexShrink: 0,
                        }}
                      >
                        {tel?.conductorNombre?.charAt(0).toUpperCase() || 'C'}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 12, color: '#0f172a', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tel?.conductorNombre || 'Conductor asignado'}
                        </b>
                        <span style={{ fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Truck size={11} />
                          {tel?.vehiculoPlaca || 'Sin vehículo'} · {(tel?.velocidad ?? 0).toFixed(0)} km/h
                        </span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <Badge tone={enVivo ? 'ok' : 'warn'}>
                        {enVivo ? 'En vivo' : 'Señal antigua'}
                      </Badge>
                      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                        {c.minutosDesdeUltimaSenal === 0 ? 'Ahora mismo' : `Hace ${c.minutosDesdeUltimaSenal} min`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. Resumen de Stock Crítico y Quiebres */}
      <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
        <div
          className="panel-h"
          style={{
            paddingBottom: 10,
            borderBottom: '1px solid #f1f5f9',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}>
              <AlertTriangle size={16} color="#d97706" />
              <span>Stock Crítico en Bodega</span>
            </h3>
            <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
              Productos con existencia menor o igual al umbral mínimo
            </p>
          </div>

          <Link
            to="/inventario/kardex"
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#0284c7',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span>Ver Kardex</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="panel-b" style={{ flex: 1, padding: 0 }}>
          {criticos.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#16a34a', padding: '32px 16px' }}>
              <CheckCircle2 size={32} color="#16a34a" style={{ margin: '0 auto 8px', opacity: 0.8 }} />
              <b style={{ fontSize: 13, color: '#0f172a' }}>Todos los productos superan su stock mínimo</b>
              <p style={{ margin: '4px 0 0', fontSize: 11, color: '#64748b' }}>
                No existen quiebres de inventario en ninguno de los almacenes activos.
              </p>
            </div>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className="r">Stock</th>
                    <th className="r">Mínimo</th>
                    <th className="r">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {criticos.map((item) => (
                    <tr key={item.p.id}>
                      <td>
                        <b style={{ fontSize: 12 }}>{item.p.nombre}</b>
                        <div className="hint">{item.p.sku}</div>
                      </td>
                      <td className="r">
                        <b>{num(item.stock)}</b> <span style={{ color: '#64748b', fontSize: 10 }}>{item.p.unidad}</span>
                      </td>
                      <td className="r" style={{ color: '#64748b' }}>
                        {num(item.p.stockMin)}
                      </td>
                      <td className="r">
                        <Badge tone={item.stock <= 0 ? 'bad' : 'warn'}>
                          {item.stock <= 0 ? 'Agotado' : 'Crítico'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
