import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Info,
  Package,
  ShoppingCart,
  Truck,
  X,
} from 'lucide-react';
import type { NotificacionDashboard } from '../dashboard.service';
import { fmtDateTime } from '../../../core/format';

interface Props {
  notificaciones: NotificacionDashboard[];
  onMarcarLeida: (id: string) => void;
  onMarcarTodasLeidas: () => void;
  onDescartar: (id: string) => void;
}

export function CentroNotificaciones({
  notificaciones,
  onMarcarLeida,
  onMarcarTodasLeidas,
  onDescartar,
}: Props) {
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<'todas' | 'comercial' | 'inventario' | 'logistica'>('todas');
  const panelRef = useRef<HTMLDivElement>(null);

  // Cerrar al hacer clic fuera del panel
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    }
    if (abierto) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [abierto]);

  const noLeidasCount = notificaciones.filter((n) => !n.leida).length;

  const filtradas = notificaciones.filter((n) => {
    if (filtroTipo === 'todas') return true;
    return n.tipo === filtroTipo;
  });

  const getIcono = (notif: NotificacionDashboard) => {
    if (notif.nivel === 'critico') return <AlertCircle size={16} color="#ef4444" />;
    if (notif.nivel === 'advertencia') return <AlertTriangle size={16} color="#f59e0b" />;
    if (notif.nivel === 'exito') return <CheckCircle2 size={16} color="#10b981" />;
    return <Info size={16} color="#3b82f6" />;
  };

  const getTipoBadge = (tipo: string) => {
    switch (tipo) {
      case 'comercial':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#eff6ff', color: '#1d4ed8' }}>
            <ShoppingCart size={10} /> Comercial
          </span>
        );
      case 'inventario':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#fffbeb', color: '#b45309' }}>
            <Package size={10} /> Inventario
          </span>
        );
      case 'logistica':
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#f5f3ff', color: '#6d28d9' }}>
            <Truck size={10} /> Logística
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={panelRef}>
      {/* Botón discreto de campana */}
      <button
        type="button"
        className="btn"
        onClick={() => setAbierto(!abierto)}
        aria-label="Abrir centro de notificaciones y alertas"
        title="Centro de alertas operativas"
        style={{
          position: 'relative',
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          background: abierto ? '#f1f5f9' : '#ffffff',
          borderColor: noLeidasCount > 0 ? '#38bdf8' : '#e2e8f0',
        }}
      >
        <Bell size={17} color={noLeidasCount > 0 ? '#0284c7' : '#64748b'} />
        <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>Alertas</span>
        {noLeidasCount > 0 && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              padding: '1px 6px',
              borderRadius: 999,
              background: '#ef4444',
              color: '#ffffff',
              minWidth: 18,
              textAlign: 'center',
            }}
          >
            {noLeidasCount > 99 ? '99+' : noLeidasCount}
          </span>
        )}
      </button>

      {/* Popover elegante del Centro de Notificaciones */}
      {abierto && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 420,
            maxWidth: '92vw',
            background: '#ffffff',
            borderRadius: 12,
            boxShadow: '0 20px 30px -10px rgba(15, 23, 42, 0.2), 0 10px 15px -5px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Cabecera del panel */}
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={16} color="#0284c7" />
              <b style={{ fontSize: 13, color: '#0f172a' }}>Centro de Notificaciones</b>
              {noLeidasCount > 0 && (
                <span style={{ fontSize: 11, color: '#64748b' }}>({noLeidasCount} nuevas)</span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {noLeidasCount > 0 && (
                <button
                  type="button"
                  onClick={onMarcarTodasLeidas}
                  className="btn btn-sm"
                  style={{ fontSize: 11, padding: '2px 8px', height: 26 }}
                  title="Marcar todas como leídas"
                >
                  <CheckCheck size={13} />
                  <span>Leídas</span>
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setAbierto(false)}
                aria-label="Cerrar panel"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Filtros por módulo */}
          <div
            style={{
              padding: '6px 12px',
              borderBottom: '1px solid #f1f5f9',
              display: 'flex',
              gap: 4,
              background: '#ffffff',
            }}
          >
            {(['todas', 'comercial', 'inventario', 'logistica'] as const).map((tipo) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setFiltroTipo(tipo)}
                style={{
                  padding: '3px 9px',
                  borderRadius: 6,
                  border: 'none',
                  background: filtroTipo === tipo ? '#0f172a' : '#f1f5f9',
                  color: filtroTipo === tipo ? '#ffffff' : '#64748b',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                  transition: 'background 0.15s ease',
                }}
              >
                {tipo}
              </button>
            ))}
          </div>

          {/* Lista de alertas */}
          <div
            style={{
              maxHeight: 380,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {filtradas.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  color: '#94a3b8',
                  fontSize: 13,
                }}
              >
                <CheckCircle2 size={32} color="#10b981" style={{ margin: '0 auto 8px', opacity: 0.6 }} />
                <b>No hay alertas pendientes</b>
                <p style={{ margin: '4px 0 0', fontSize: 11 }}>
                  Las operaciones y notificaciones se reflejarán automáticamente en esta bandeja.
                </p>
              </div>
            ) : (
              filtradas.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 14px',
                    borderBottom: '1px solid #f8fafc',
                    display: 'flex',
                    alignItems: 'start',
                    gap: 10,
                    background: item.leida ? '#ffffff' : '#f0f9ff',
                    transition: 'background 0.15s ease',
                    position: 'relative',
                  }}
                  onMouseEnter={(e) => {
                    if (item.leida) e.currentTarget.style.background = '#f8fafc';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = item.leida ? '#ffffff' : '#f0f9ff';
                  }}
                >
                  <div style={{ marginTop: 2, flexShrink: 0 }}>{getIcono(item)}</div>

                  <div
                    style={{ flex: 1, minWidth: 0, cursor: item.link ? 'pointer' : 'default' }}
                    onClick={() => {
                      onMarcarLeida(item.id);
                      if (item.link) {
                        setAbierto(false);
                        navigate(item.link);
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      {getTipoBadge(item.tipo)}
                      <span style={{ fontSize: 10, color: '#94a3b8' }}>
                        {fmtDateTime(item.fecha)}
                      </span>
                    </div>

                    <b
                      style={{
                        fontSize: 12,
                        color: '#0f172a',
                        display: 'block',
                        lineHeight: 1.3,
                        marginBottom: 2,
                      }}
                    >
                      {item.titulo}
                    </b>

                    <p
                      style={{
                        margin: 0,
                        fontSize: 11,
                        color: '#475569',
                        lineHeight: 1.4,
                      }}
                    >
                      {item.descripcion}
                    </p>

                    {item.link && (
                      <span
                        style={{
                          fontSize: 11,
                          color: '#0284c7',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 2,
                          marginTop: 4,
                        }}
                      >
                        Ir al registro <ChevronRight size={12} />
                      </span>
                    )}
                  </div>

                  {/* Botón individual X para descartar de la lista */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDescartar(item.id);
                    }}
                    className="icon-btn"
                    title="Descartar notificación"
                    style={{
                      width: 22,
                      height: 22,
                      color: '#94a3b8',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
