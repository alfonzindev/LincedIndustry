import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ArrowRight, CheckCircle2, FileText, Package, ShoppingCart, Truck } from 'lucide-react';
import type { Cotizacion, EnvioDespacho, Producto, Venta } from '../../../core/types';
import { money, num } from '../../../core/format';

interface Props {
  ventas: Venta[];
  cotizaciones: Cotizacion[];
  envios: EnvioDespacho[];
  productos: Producto[];
}

export function DashboardGraficosSecundarios({
  ventas,
  cotizaciones,
  envios,
  productos,
}: Props) {
  const [criterioTop, setCriterioTop] = useState<'importe' | 'unidades'>('importe');

  // 1. Datos para Donut de Despachos
  const estadosDespachoData = useMemo(() => {
    const conteo = {
      pendiente: 0,
      preparado: 0,
      en_transito: 0,
      entregado: 0,
      cancelado: 0,
    };

    envios.forEach((e) => {
      const st = e.estado || 'pendiente';
      if (st in conteo) {
        conteo[st as keyof typeof conteo]++;
      } else {
        conteo.pendiente++;
      }
    });

    const colores: Record<string, string> = {
      pendiente: '#f59e0b',
      preparado: '#0284c7',
      en_transito: '#2563eb',
      entregado: '#10b981',
      cancelado: '#ef4444',
    };

    const etiquetas: Record<string, string> = {
      pendiente: 'Pendientes',
      preparado: 'Preparados',
      en_transito: 'En ruta',
      entregado: 'Entregados',
      cancelado: 'Cancelados',
    };

    return Object.entries(conteo)
      .map(([key, valor]) => ({
        key,
        name: etiquetas[key] || key,
        value: valor,
        color: colores[key] || '#94a3b8',
      }))
      .filter((d) => d.value > 0);
  }, [envios]);

  const totalDespachos = envios.length;

  // 2. Datos para Pipeline Comercial (Cotizaciones vs Ventas)
  const pipelineComercial = useMemo(() => {
    const cotsPendientes = cotizaciones.filter((c) => c.estado === 'pendiente');
    const cotsConvertidas = cotizaciones.filter((c) => c.estado === 'convertida');
    const ventasEmitidas = ventas.filter((v) => v.estado === 'emitida');
    const ventasDesdeCot = ventasEmitidas.filter((v) => Boolean(v.cotizacionId));
    const ventasDirectas = ventasEmitidas.filter((v) => !v.cotizacionId);

    const totalCots = cotizaciones.length;
    const tasaConversion = totalCots > 0 ? (cotsConvertidas.length / totalCots) * 100 : 0;

    return {
      totalCots,
      cotsPendientesCount: cotsPendientes.length,
      cotsPendientesMonto: cotsPendientes.reduce((s, c) => s + c.total, 0),
      cotsConvertidasCount: cotsConvertidas.length,
      cotsConvertidasMonto: cotsConvertidas.reduce((s, c) => s + c.total, 0),
      ventasDesdeCotCount: ventasDesdeCot.length,
      ventasDirectasCount: ventasDirectas.length,
      tasaConversion,
    };
  }, [cotizaciones, ventas]);

  // 3. Top Productos más vendidos
  const topProductos = useMemo(() => {
    const mapa: Record<string, { cantidad: number; importe: number }> = {};

    ventas
      .filter((v) => v.estado === 'emitida')
      .forEach((v) => {
        v.items.forEach((l) => {
          if (!mapa[l.productoId]) {
            mapa[l.productoId] = { cantidad: 0, importe: 0 };
          }
          mapa[l.productoId].cantidad += l.cantidad;
          mapa[l.productoId].importe += l.cantidad * l.precio;
        });
      });

    return Object.entries(mapa)
      .map(([id, stats]) => {
        const prod = productos.find((p) => p.id === id);
        return {
          id,
          nombre: prod?.nombre ?? 'Producto',
          sku: prod?.sku ?? '',
          unidad: prod?.unidad ?? 'u.',
          cantidad: stats.cantidad,
          importe: stats.importe,
        };
      })
      .sort((a, b) => (criterioTop === 'importe' ? b.importe - a.importe : b.cantidad - a.cantidad))
      .slice(0, 5);
  }, [ventas, productos, criterioTop]);

  const maxValTop = useMemo(() => {
    if (topProductos.length === 0) return 1;
    return Math.max(
      ...topProductos.map((p) => (criterioTop === 'importe' ? p.importe : p.cantidad))
    );
  }, [topProductos, criterioTop]);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 16,
        marginBottom: 16,
      }}
    >
      {/* 1. Estado de Despachos Logísticos (Gráfico de Dona) */}
      <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="panel-h" style={{ paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Truck size={17} color="#2563eb" />
              <span>Estado de Despachos</span>
            </h3>
            <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
              Distribución operativa de las órdenes de entrega
            </p>
          </div>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#0f172a' }}>
            {totalDespachos} total
          </span>
        </div>

        <div className="panel-b" style={{ minHeight: 250, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {totalDespachos === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>
              <Truck size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
              <b style={{ fontSize: 12, color: '#1e293b' }}>Sin despachos registrados</b>
              <p style={{ margin: '2px 0 0', fontSize: 11 }}>Aparecen al emitir ventas con solicitud de entrega.</p>
            </div>
          ) : (
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 14 }}>
              <div style={{ width: 170, height: 170, position: 'relative' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={estadosDespachoData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {estadosDespachoData.map((entry) => (
                        <Cell key={`cell-${entry.key}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [
                        `${val} pedidos (${((val / totalDespachos) * 100).toFixed(0)}%)`,
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Texto central en el hueco de la dona */}
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <span style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', display: 'block', lineHeight: 1 }}>
                    {totalDespachos}
                  </span>
                  <span style={{ fontSize: 10, color: '#64748b' }}>órdenes</span>
                </div>
              </div>

              {/* Leyenda interactiva */}
              <div style={{ display: 'grid', gap: 6, minWidth: 140 }}>
                {estadosDespachoData.map((d) => (
                  <div key={d.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 11 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                      <span style={{ color: '#475569' }}>{d.name}:</span>
                    </div>
                    <b>
                      {d.value} <span style={{ color: '#94a3b8', fontWeight: 400 }}>({((d.value / totalDespachos) * 100).toFixed(0)}%)</span>
                    </b>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Pipeline Comercial & Cotizaciones */}
      <div className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="panel-h" style={{ paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileText size={17} color="#059669" />
              <span>Pipeline & Cotizaciones</span>
            </h3>
            <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
              Conversión de propuestas a facturación real
            </p>
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 6,
              background: '#ecfdf5',
              color: '#059669',
            }}
          >
            {pipelineComercial.tasaConversion.toFixed(0)}% conversión
          </span>
        </div>

        <div className="panel-b" style={{ display: 'flex', flexDirection: 'column', gap: 12, justifyContent: 'center' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: 8, padding: '10px 12px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#92400e', display: 'block' }}>
                Cotizaciones Pendientes
              </span>
              <b style={{ fontSize: 18, color: '#b45309' }}>{pipelineComercial.cotsPendientesCount}</b>
              <div style={{ fontSize: 11, color: '#78350f', marginTop: 2 }}>
                {money(pipelineComercial.cotsPendientesMonto)}
              </div>
            </div>

            <div style={{ background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 8, padding: '10px 12px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#065f46', display: 'block' }}>
                Convertidas a Venta
              </span>
              <b style={{ fontSize: 18, color: '#047857' }}>{pipelineComercial.cotsConvertidasCount}</b>
              <div style={{ fontSize: 11, color: '#064e3b', marginTop: 2 }}>
                {money(pipelineComercial.cotsConvertidasMonto)}
              </div>
            </div>
          </div>

          {/* Barra de progreso de conversión visual */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
              <span style={{ color: '#64748b' }}>Efectividad de propuestas comerciales</span>
              <b>{pipelineComercial.tasaConversion.toFixed(1)}%</b>
            </div>
            <div style={{ width: '100%', height: 8, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, Math.max(0, pipelineComercial.tasaConversion))}%`,
                  background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                  borderRadius: 999,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>

          <div style={{ fontSize: 11, color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
            <span>Ventas desde cotización: <b>{pipelineComercial.ventasDesdeCotCount}</b></span>
            <span>Ventas directas: <b>{pipelineComercial.ventasDirectasCount}</b></span>
          </div>
        </div>
      </div>

      {/* 3. Top Productos más vendidos */}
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
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Package size={17} color="#b45309" />
              <span>Top 5 Productos</span>
            </h3>
            <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
              Líderes de venta en el catálogo
            </p>
          </div>

          <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: 2, borderRadius: 6, gap: 2 }}>
            <button
              type="button"
              onClick={() => setCriterioTop('importe')}
              style={{
                border: 'none',
                background: criterioTop === 'importe' ? '#ffffff' : 'transparent',
                color: criterioTop === 'importe' ? '#0f172a' : '#64748b',
                fontWeight: criterioTop === 'importe' ? 700 : 500,
                fontSize: 10,
                padding: '2px 7px',
                borderRadius: 4,
                cursor: 'pointer',
              }}
            >
              Por importe
            </button>
            <button
              type="button"
              onClick={() => setCriterioTop('unidades')}
              style={{
                border: 'none',
                background: criterioTop === 'unidades' ? '#ffffff' : 'transparent',
                color: criterioTop === 'unidades' ? '#0f172a' : '#64748b',
                fontWeight: criterioTop === 'unidades' ? 700 : 500,
                fontSize: 10,
                padding: '2px 7px',
                borderRadius: 4,
                cursor: 'pointer',
              }}
            >
              Por unidades
            </button>
          </div>
        </div>

        <div className="panel-b" style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 250 }}>
          {topProductos.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>
              <Package size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
              <b style={{ fontSize: 12, color: '#1e293b' }}>Sin ventas todavía</b>
              <p style={{ margin: '2px 0 0', fontSize: 11 }}>Los productos más demandados aparecerán aquí.</p>
            </div>
          ) : (
            topProductos.map((p, idx) => {
              const valorActual = criterioTop === 'importe' ? p.importe : p.cantidad;
              const porcentaje = Math.round((valorActual / maxValTop) * 100);

              return (
                <div key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', width: 14 }}>
                        #{idx + 1}
                      </span>
                      <b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#0f172a' }}>
                        {p.nombre}
                      </b>
                    </div>
                    <span style={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {criterioTop === 'importe' ? money(p.importe) : `${num(p.cantidad)} ${p.unidad}`}
                    </span>
                  </div>

                  <div style={{ width: '100%', height: 6, background: '#f1f5f9', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${porcentaje}%`,
                        background: idx === 0 ? '#2563eb' : idx === 1 ? '#0284c7' : '#94a3b8',
                        borderRadius: 999,
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
