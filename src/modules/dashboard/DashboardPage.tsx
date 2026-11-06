import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Compass,
  FileSpreadsheet,
  Layers,
  MapPin,
  RefreshCw,
  Sparkles,
  Truck,
} from 'lucide-react';
import { PageHeader } from '../../core/ui/Kit';
import { useAuth } from '../../core/auth';
import { useCollection } from '../../core/store';
import type {
  Auditoria,
  Compra,
  Cotizacion,
  EnvioDespacho,
  Kardex,
  Pago,
  Producto,
  Venta,
} from '../../core/types';
import { saldoCompra, saldoVenta } from '../finanzas/finanzas.service';
import { stockDe } from '../inventario/inventario.service';
import { type EstadoConductorGps, suscribirConductoresEnVivo } from '../logistica/gps.service';
import {
  type NotificacionDashboard,
  descartarNotificacionId,
  marcarIdLeido,
  marcarTodosIdsLeidos,
  sintetizarNotificaciones,
} from './dashboard.service';
import { CentroNotificaciones } from './components/CentroNotificaciones';
import { DashboardKpis } from './components/DashboardKpis';
import { DashboardGraficoPrincipal } from './components/DashboardGraficoPrincipal';
import { DashboardGraficosSecundarios } from './components/DashboardGraficosSecundarios';
import { DashboardLogisticaLive } from './components/DashboardLogisticaLive';
import { DashboardActividadReciente } from './components/DashboardActividadReciente';

export default function DashboardPage() {
  const { user, rol, esConductor } = useAuth();

  // 1. Colecciones existentes en localStorage (Capa de consulta exclusiva)
  const ventas = useCollection<Venta>('ventas');
  const compras = useCollection<Compra>('compras');
  const cotizaciones = useCollection<Cotizacion>('cotizaciones');
  const productos = useCollection<Producto>('productos');
  const kardex = useCollection<Kardex>('kardex');
  const pagos = useCollection<Pago>('pagos');
  const envios = useCollection<EnvioDespacho>('envios_despacho' as any);
  const auditoria = useCollection<Auditoria>('auditoria');

  // 2. Suscripción en vivo al monitoreo GPS de Firestore
  const [conductoresLive, setConductoresLive] = useState<EstadoConductorGps[]>([]);
  useEffect(() => {
    const unsub = suscribirConductoresEnVivo((lista) => {
      setConductoresLive(lista);
    });
    return () => {
      unsub();
    };
  }, []);

  // 3. Filtrar registros válidos según el modelo de negocio
  // Ventas exclusivamente emitidas (no cotizaciones ni ventas anuladas)
  const ventasValidas = useMemo(
    () => ventas.filter((v) => v.estado === 'emitida'),
    [ventas]
  );
  // Compras exclusivamente registradas (no compras anuladas)
  const comprasValidas = useMemo(
    () => compras.filter((c) => c.estado === 'registrada'),
    [compras]
  );

  // 4. Métricas consolidadas ejecutivas para los KPIs
  const metricasKpi = useMemo(() => {
    // Ventas totales y cantidad
    const ventasTotal = ventasValidas.reduce((sum, v) => sum + (Number(v.total) || 0), 0);
    const ventasCount = ventasValidas.length;

    // Cotizaciones
    const cotiPendientes = cotizaciones.filter((c) => c.estado === 'pendiente');
    const cotizacionesPendientesCount = cotiPendientes.length;
    const cotizacionesPendientesMonto = cotiPendientes.reduce((sum, c) => sum + (Number(c.total) || 0), 0);
    const cotiConvertidasCount = cotizaciones.filter((c) => c.estado === 'convertida').length;
    const tasaConversionCotizaciones =
      cotizaciones.length > 0
        ? Math.round((cotiConvertidasCount / cotizaciones.length) * 100)
        : 0;

    // Compras totales y cantidad
    const comprasTotal = comprasValidas.reduce((sum, c) => sum + (Number(c.total) || 0), 0);
    const comprasCount = comprasValidas.length;

    // Tesorería y Flujo
    const saldoCaja = pagos.reduce((sum, p) => {
      const monto = Number(p.monto) || 0;
      return sum + (p.tipo === 'cobro' ? monto : -monto);
    }, 0);
    const porCobrar = ventasValidas.reduce((sum, v) => sum + saldoVenta(v), 0);
    const porPagar = comprasValidas.reduce((sum, c) => sum + saldoCompra(c), 0);

    // Inventario desde Kardex
    const valorInventario = productos.reduce((sum, p) => {
      const stk = stockDe(kardex, p.id);
      return sum + stk * (Number(p.costo) || 0);
    }, 0);
    const productosCriticosCount = productos.filter((p) => {
      const stk = stockDe(kardex, p.id);
      return stk <= (Number(p.stockMin) || 0);
    }).length;

    // Logística
    const despachosActivosCount = envios.filter(
      (e) => e.estado === 'en_transito' || e.estado === 'preparado' || e.estado === 'pendiente'
    ).length;
    const conductoresLiveCount = conductoresLive.filter(
      (c) => c.estadoConexion === 'activo'
    ).length;

    return {
      ventasTotal,
      ventasCount,
      cotizacionesPendientesCount,
      cotizacionesPendientesMonto,
      tasaConversionCotizaciones,
      comprasTotal,
      comprasCount,
      saldoCaja,
      porCobrar,
      porPagar,
      valorInventario,
      productosCriticosCount,
      despachosActivosCount,
      conductoresLiveCount,
    };
  }, [ventasValidas, comprasValidas, cotizaciones, productos, kardex, pagos, envios, conductoresLive]);

  // 5. Estado y síntesis reactiva de notificaciones ejecutivas
  const [notifTrigger, setNotifTrigger] = useState(0);
  const notificaciones: NotificacionDashboard[] = useMemo(() => {
    // Escucha trigger para forzar recálculo tras marcar leída o descartar
    void notifTrigger;
    return sintetizarNotificaciones({
      ventas: ventasValidas,
      cotizaciones,
      productos,
      kardex,
      envios,
      conductoresLive,
      auditoria,
    });
  }, [ventasValidas, cotizaciones, productos, kardex, envios, conductoresLive, auditoria, notifTrigger]);

  const handleMarcarLeida = (id: string) => {
    marcarIdLeido(id);
    setNotifTrigger((prev) => prev + 1);
  };

  const handleMarcarTodasLeidas = () => {
    marcarTodosIdsLeidos(notificaciones.map((n) => n.id));
    setNotifTrigger((prev) => prev + 1);
  };

  const handleDescartarNotificacion = (id: string) => {
    descartarNotificacionId(id);
    setNotifTrigger((prev) => prev + 1);
  };

  // Fecha actual formateada
  const fechaHoyStr = useMemo(() => {
    return new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  }, []);

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', paddingBottom: '32px' }}>
      {/* 1. Header Ejecutivo con Centro de Notificaciones integrado */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: '20px',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#4F46E5',
                background: '#EEF2FF',
                padding: '3px 8px',
                borderRadius: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              <Sparkles size={12} />
              Centro de Supervisión
            </span>
            <span
              style={{
                fontSize: '12px',
                color: '#64748B',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Calendar size={13} />
              {fechaHoyStr}
            </span>
          </div>

          <h1
            style={{
              margin: '0 0 4px 0',
              fontSize: '24px',
              fontWeight: 800,
              color: '#0F172A',
              letterSpacing: '-0.02em',
            }}
          >
            Dashboard Ejecutivo
          </h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
            Monitoreo en tiempo real de operaciones comerciales, compras, inventario y logística satelital.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Campana de Notificaciones con contador y panel interactivo */}
          <CentroNotificaciones
            notificaciones={notificaciones}
            onMarcarLeida={handleMarcarLeida}
            onMarcarTodasLeidas={handleMarcarTodasLeidas}
            onDescartar={handleDescartarNotificacion}
          />
        </div>
      </div>

      {/* 2. Banner de acceso rápido para Conductores si aplica */}
      {esConductor && (
        <div
          style={{
            background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 100%)',
            color: '#FFFFFF',
            padding: '14px 20px',
            borderRadius: '14px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 4px 14px rgba(30, 27, 75, 0.15)',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Truck size={22} color="#A5B4FC" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>
                Sesión activa como Conductor: {user || 'Conductor'}
              </div>
              <div style={{ fontSize: '12px', color: '#C7D2FE' }}>
                Tu módulo principal para compartir ubicación GPS y gestionar entregas es «Mi Ruta».
              </div>
            </div>
          </div>
          <Link
            to="/logistica/mi-ruta"
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: '#4F46E5',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
            }}
          >
            <Compass size={14} />
            Ir a Mi Ruta (GPS)
          </Link>
        </div>
      )}

      {/* 3. Aviso amigable si no hay productos cargados en el sistema */}
      {productos.length === 0 && (
        <div
          style={{
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            borderLeft: '4px solid #D97706',
            borderRadius: '10px',
            padding: '12px 18px',
            marginBottom: '18px',
            fontSize: '13px',
            color: '#92400E',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <strong>Aún no hay productos registrados en el sistema.</strong> Puedes importar los catálogos en CSV de productos, almacenes, clientes y proveedores desde Configuración.
          </div>
          <Link
            to="/configuracion"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#B45309',
              textDecoration: 'underline',
              whiteSpace: 'nowrap',
            }}
          >
            Ir a Configuración
          </Link>
        </div>
      )}

      {/* 4. Tarjetas KPI Ejecutivas Compactas (Comercial, Abastecimiento, Tesorería, Inventario y Logística) */}
      <DashboardKpis
        ventasTotal={metricasKpi.ventasTotal}
        ventasCount={metricasKpi.ventasCount}
        cotizacionesPendientesCount={metricasKpi.cotizacionesPendientesCount}
        cotizacionesPendientesMonto={metricasKpi.cotizacionesPendientesMonto}
        tasaConversionCotizaciones={metricasKpi.tasaConversionCotizaciones}
        comprasTotal={metricasKpi.comprasTotal}
        comprasCount={metricasKpi.comprasCount}
        saldoCaja={metricasKpi.saldoCaja}
        porCobrar={metricasKpi.porCobrar}
        porPagar={metricasKpi.porPagar}
        valorInventario={metricasKpi.valorInventario}
        productosCriticosCount={metricasKpi.productosCriticosCount}
        despachosActivosCount={metricasKpi.despachosActivosCount}
        conductoresLiveCount={metricasKpi.conductoresLiveCount}
      />

      {/* 5. Gráfico Principal Protagonista: Ventas vs. Compras con Selectores de Período y Granularidad */}
      <div style={{ marginBottom: '18px' }}>
        <DashboardGraficoPrincipal
          ventas={ventasValidas}
          compras={comprasValidas}
        />
      </div>

      {/* 6. Gráficos Secundarios: Distribución de Despachos, Pipeline Comercial y Ranking de Productos */}
      <div style={{ marginBottom: '18px' }}>
        <DashboardGraficosSecundarios
          ventas={ventasValidas}
          cotizaciones={cotizaciones}
          envios={envios}
          productos={productos}
        />
      </div>

      {/* 7. Monitor Logístico Satelital y Stock Crítico (Kardex) */}
      <div style={{ marginBottom: '18px' }}>
        <DashboardLogisticaLive
          productos={productos}
          kardex={kardex}
          conductoresLive={conductoresLive}
        />
      </div>

      {/* 8. Actividad Reciente y Bitácora de Auditoría */}
      <div style={{ marginBottom: '18px' }}>
        <DashboardActividadReciente auditoria={auditoria} />
      </div>
    </div>
  );
}
