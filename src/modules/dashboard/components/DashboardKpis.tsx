import { ArrowUpRight, CheckCircle2, Clock, DollarSign, Package, Radio, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { money, num } from '../../../core/format';

interface Props {
  ventasTotal: number;
  ventasCount: number;
  cotizacionesPendientesCount: number;
  cotizacionesPendientesMonto: number;
  tasaConversionCotizaciones: number;
  comprasTotal: number;
  comprasCount: number;
  saldoCaja: number;
  porCobrar: number;
  porPagar: number;
  valorInventario: number;
  productosCriticosCount: number;
  despachosActivosCount: number;
  conductoresLiveCount: number;
}

export function DashboardKpis({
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
}: Props) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: 14,
        marginBottom: 18,
      }}
    >
      {/* 1. Comercial & Conversión */}
      <div
        className="panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderLeft: '4px solid #2563eb',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Comercial
          </span>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
            <ShoppingCart size={15} />
          </div>
        </div>

        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
            {money(ventasTotal)}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            <b>{ventasCount}</b> {ventasCount === 1 ? 'venta emitida' : 'ventas emitidas'}
          </div>
        </div>

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 10, paddingTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Clock size={12} color="#f59e0b" />
            <span>{cotizacionesPendientesCount} cotiz. ({money(cotizacionesPendientesMonto)})</span>
          </span>
          <span style={{ fontWeight: 700, color: tasaConversionCotizaciones > 0 ? '#16a34a' : '#64748b' }}>
            {tasaConversionCotizaciones.toFixed(0)}% conv.
          </span>
        </div>
      </div>

      {/* 2. Logística & Telemetría en Vivo */}
      <div
        className="panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderLeft: '4px solid #0284c7',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Logística & Despachos
          </span>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: '#f0f9ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284c7' }}>
            <Truck size={15} />
          </div>
        </div>

        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
            {despachosActivosCount}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {despachosActivosCount === 1 ? 'despacho en curso' : 'despachos activos en ruta / almacén'}
          </div>
        </div>

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 10, paddingTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: conductoresLiveCount > 0 ? '#059669' : '#64748b', fontWeight: 600 }}>
            <Radio size={12} className={conductoresLiveCount > 0 ? 'gps-pulse-icon' : ''} />
            <span>{conductoresLiveCount} {conductoresLiveCount === 1 ? 'conductor GPS en vivo' : 'conductores GPS en vivo'}</span>
          </span>
          <span style={{ color: '#0284c7', fontWeight: 600 }}>Torre de control</span>
        </div>
      </div>

      {/* 3. Inventario & Stock */}
      <div
        className="panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderLeft: '4px solid #f59e0b',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Inventario & Bodega
          </span>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b45309' }}>
            <Package size={15} />
          </div>
        </div>

        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
            {money(valorInventario)}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            Valor total del stock en Kardex
          </div>
        </div>

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 10, paddingTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: productosCriticosCount > 0 ? '#dc2626' : '#16a34a', fontWeight: 700 }}>
            {productosCriticosCount > 0 ? `⚠️ ${productosCriticosCount} en stock crítico` : '✓ Stock saludable'}
          </span>
          <span style={{ color: '#64748b' }}>Estado actual</span>
        </div>
      </div>

      {/* 4. Finanzas & Tesorería */}
      <div
        className="panel"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderLeft: '4px solid #10b981',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Tesorería & Saldos
          </span>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669' }}>
            <Wallet size={15} />
          </div>
        </div>

        <div>
          <div style={{ fontSize: 22, fontWeight: 800, color: saldoCaja >= 0 ? '#0f172a' : '#dc2626', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
            {money(saldoCaja)}
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            Saldo neto disponible en caja
          </div>
        </div>

        <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 10, paddingTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 }}>
          <span style={{ color: '#2563eb' }}>Por cobrar: {money(porCobrar)}</span>
          <span style={{ color: '#64748b' }}>Por pagar: {money(porPagar)}</span>
        </div>
      </div>
    </div>
  );
}
