import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, Eye, EyeOff } from 'lucide-react';
import type { Compra, Venta } from '../../../core/types';
import { money, num } from '../../../core/format';
import {
  type Granularidad,
  type PeriodoFiltro,
  type PuntoGrafico,
  type RangoFechas,
  agruparVentasYCompras,
  obtenerGranularidadesValidas,
} from '../dashboard.service';

interface Props {
  ventas: Venta[];
  compras: Compra[];
}

export function DashboardGraficoPrincipal({ ventas, compras }: Props) {
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('6m');
  const [granularidad, setGranularidad] = useState<Granularidad>('meses');
  const [serieVentasVisible, setSerieVentasVisible] = useState(true);
  const [serieComprasVisible, setSerieComprasVisible] = useState(true);

  // Rango personalizado de fechas
  const hoyStr = new Date().toISOString().slice(0, 10);
  const treintaDiasAtrasStr = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [rangoCustom, setRangoCustom] = useState<RangoFechas>({
    desde: treintaDiasAtrasStr,
    hasta: hoyStr,
  });

  // Ajuste automático de granularidad válida si cambia el período
  const granularidadesValidas = useMemo(() => {
    return obtenerGranularidadesValidas(periodo, rangoCustom);
  }, [periodo, rangoCustom]);

  const cambiarPeriodo = (nuevo: PeriodoFiltro) => {
    setPeriodo(nuevo);
    const validas = obtenerGranularidadesValidas(nuevo, rangoCustom);
    if (!validas.includes(granularidad)) {
      setGranularidad(validas[0]);
    }
  };

  // Cálculo de los datos del gráfico
  const datosGrafico: PuntoGrafico[] = useMemo(() => {
    return agruparVentasYCompras(ventas, compras, periodo, granularidad, rangoCustom);
  }, [ventas, compras, periodo, granularidad, rangoCustom]);

  const hasOperaciones = useMemo(() => {
    return datosGrafico.some((d) => d.Ventas > 0 || d.Compras > 0);
  }, [datosGrafico]);

  const totalVentasPeriodo = useMemo(() => {
    return datosGrafico.reduce((s, p) => s + p.Ventas, 0);
  }, [datosGrafico]);

  const totalComprasPeriodo = useMemo(() => {
    return datosGrafico.reduce((s, p) => s + p.Compras, 0);
  }, [datosGrafico]);

  return (
    <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* Cabecera y controles integrados del gráfico */}
      <div
        className="panel-h"
        style={{
          flexWrap: 'wrap',
          gap: 12,
          paddingBottom: 14,
          borderBottom: '1px solid #f1f5f9',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Ventas vs. Compras</h3>
            <span
              style={{
                fontSize: 11,
                padding: '2px 8px',
                borderRadius: 999,
                background: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: 700,
              }}
            >
              Ventas: {money(totalVentasPeriodo)} · Compras: {money(totalComprasPeriodo)}
            </span>
          </div>
          <p className="panel-subtitle" style={{ margin: '3px 0 0' }}>
            Comparativa de ingresos por ventas emitidas frente a egresos por compras registradas
          </p>
        </div>

        {/* Barra de controles: Período y Granularidad */}
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {/* Selector de Período */}
          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: 3,
              borderRadius: 8,
              gap: 2,
            }}
          >
            {[
              { id: 'hoy', label: 'Hoy' },
              { id: '7d', label: '7 días' },
              { id: '30d', label: '30 días' },
              { id: '6m', label: '6 meses' },
              { id: '12m', label: '12 meses' },
              { id: 'personalizado', label: 'Rango…' },
            ].map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => cambiarPeriodo(op.id as PeriodoFiltro)}
                style={{
                  border: 'none',
                  background: periodo === op.id ? '#ffffff' : 'transparent',
                  color: periodo === op.id ? '#0f172a' : '#64748b',
                  fontWeight: periodo === op.id ? 700 : 500,
                  fontSize: 12,
                  padding: '4px 10px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  boxShadow: periodo === op.id ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                {op.label}
              </button>
            ))}
          </div>

          {/* Selector de Granularidad (adaptado al período) */}
          <div
            style={{
              display: 'inline-flex',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              padding: 2,
              borderRadius: 8,
              gap: 2,
            }}
          >
            {(['horas', 'dias', 'meses'] as const).map((g) => {
              const permitida = granularidadesValidas.includes(g);
              if (!permitida) return null;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularidad(g)}
                  style={{
                    border: 'none',
                    background: granularidad === g ? '#0f172a' : 'transparent',
                    color: granularidad === g ? '#ffffff' : '#64748b',
                    fontWeight: granularidad === g ? 700 : 500,
                    fontSize: 11,
                    padding: '3px 8px',
                    borderRadius: 5,
                    cursor: 'pointer',
                    textTransform: 'capitalize',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {g}
                </button>
              );
            })}
          </div>

          {/* Selector de Visibilidad de Series */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSerieVentasVisible(!serieVentasVisible)}
              style={{
                fontSize: 11,
                padding: '3px 8px',
                height: 28,
                background: serieVentasVisible ? '#eff6ff' : '#f8fafc',
                color: serieVentasVisible ? '#1d4ed8' : '#94a3b8',
                borderColor: serieVentasVisible ? '#bfdbfe' : '#e2e8f0',
              }}
              title="Mostrar / ocultar serie Ventas"
            >
              {serieVentasVisible ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>Ventas</span>
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSerieComprasVisible(!serieComprasVisible)}
              style={{
                fontSize: 11,
                padding: '3px 8px',
                height: 28,
                background: serieComprasVisible ? '#f1f5f9' : '#f8fafc',
                color: serieComprasVisible ? '#334155' : '#94a3b8',
                borderColor: serieComprasVisible ? '#cbd5e1' : '#e2e8f0',
              }}
              title="Mostrar / ocultar serie Compras"
            >
              {serieComprasVisible ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>Compras</span>
            </button>
          </div>
        </div>
      </div>

      {/* Selector de Rango Personalizado si está activo */}
      {periodo === 'personalizado' && (
        <div
          style={{
            padding: '10px 16px',
            background: '#fafcff',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#0369a1', fontWeight: 600 }}>
            <Calendar size={15} />
            <span>Rango de fechas:</span>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#64748b' }}>Desde:</span>
            <input
              type="date"
              className="input"
              style={{ fontSize: 12, padding: '3px 8px', width: 140 }}
              value={rangoCustom.desde}
              max={rangoCustom.hasta || hoyStr}
              onChange={(e) => setRangoCustom({ ...rangoCustom, desde: e.target.value })}
            />
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#64748b' }}>Hasta:</span>
            <input
              type="date"
              className="input"
              style={{ fontSize: 12, padding: '3px 8px', width: 140 }}
              value={rangoCustom.hasta}
              min={rangoCustom.desde}
              max={hoyStr}
              onChange={(e) => setRangoCustom({ ...rangoCustom, hasta: e.target.value })}
            />
          </label>
        </div>
      )}

      {/* Área del gráfico */}
      <div className="panel-b" style={{ height: 350, paddingTop: 16 }}>
        {!hasOperaciones ? (
          <div
            style={{
              height: '100%',
              minHeight: 280,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#64748b',
              textAlign: 'center',
              padding: 20,
              background: '#fafcff',
              border: '1px dashed #e2e8f0',
              borderRadius: 8,
            }}
          >
            <Calendar size={32} color="#94a3b8" style={{ marginBottom: 8, opacity: 0.7 }} />
            <b style={{ color: '#1e293b', fontSize: 13, marginBottom: 4 }}>
              Sin operaciones en el período seleccionado
            </b>
            <p style={{ margin: 0, fontSize: 12, color: '#64748b', maxWidth: 380 }}>
              No se encontraron ventas emitidas ni compras registradas en este intervalo. Selecciona otro rango o registra una nueva operación comercial.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={datosGrafico} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ventasGradiente" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="comprasGradiente" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#64748b" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#64748b" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#f1f5f9" strokeDasharray="3 3" vertical={false} />

              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                tick={{ fill: '#64748b', fontSize: 11, fontWeight: 500 }}
                dy={6}
              />

              <YAxis
                tickLine={false}
                axisLine={false}
                width={72}
                tick={{ fill: '#64748b', fontSize: 11 }}
                tickFormatter={(v: number) => num(v)}
              />

              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0]?.payload as PuntoGrafico | undefined;
                  const vMonto = item?.Ventas ?? 0;
                  const cMonto = item?.Compras ?? 0;
                  const balance = vMonto - cMonto;

                  return (
                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                        boxShadow: '0 8px 20px rgba(15, 23, 42, 0.12)',
                        padding: '10px 14px',
                        fontSize: 12,
                        minWidth: 200,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          color: '#071a38',
                          marginBottom: 6,
                          borderBottom: '1px solid #f1f5f9',
                          paddingBottom: 4,
                        }}
                      >
                        Período: {label}
                      </div>

                      <div style={{ display: 'grid', gap: 6 }}>
                        {serieVentasVisible && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#2563eb', fontWeight: 600 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563eb' }} />
                              Ventas ({item?.numVentas ?? 0} op.):
                            </span>
                            <b>{money(vMonto)}</b>
                          </div>
                        )}

                        {serieComprasVisible && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748b', fontWeight: 600 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#64748b' }} />
                              Compras ({item?.numCompras ?? 0} op.):
                            </span>
                            <b>{money(cMonto)}</b>
                          </div>
                        )}

                        {serieVentasVisible && serieComprasVisible && (
                          <div
                            style={{
                              borderTop: '1px dashed #e2e8f0',
                              paddingTop: 4,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: 11,
                              color: balance >= 0 ? '#16a34a' : '#dc2626',
                            }}
                          >
                            <span>Margen operativo:</span>
                            <b>{balance >= 0 ? `+${money(balance)}` : money(balance)}</b>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }}
              />

              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{
                  paddingBottom: 16,
                  fontSize: 12,
                  color: '#64748b',
                  fontWeight: 500,
                }}
              />

              {serieVentasVisible && (
                <Area
                  type="monotone"
                  dataKey="Ventas"
                  name="Ventas"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#ventasGradiente)"
                  dot={{ r: 3.5, fill: '#ffffff', stroke: '#2563eb', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#2563eb', stroke: '#ffffff', strokeWidth: 2 }}
                />
              )}

              {serieComprasVisible && (
                <Area
                  type="monotone"
                  dataKey="Compras"
                  name="Compras"
                  stroke="#64748b"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="url(#comprasGradiente)"
                  dot={{ r: 3, fill: '#ffffff', stroke: '#64748b', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#64748b', stroke: '#ffffff', strokeWidth: 2 }}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
