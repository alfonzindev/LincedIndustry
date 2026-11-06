import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, User, Clock, Activity } from 'lucide-react';
import type { Auditoria } from '../../../core/types';
import { fmtDateTime } from '../../../core/format';

interface Props {
  auditoria: Auditoria[];
}

function getModuloBadgeStyle(modulo: string): { bg: string; text: string; border: string } {
  const modLower = (modulo || '').toLowerCase();
  if (modLower.includes('venta') || modLower.includes('coti')) {
    return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0' };
  }
  if (modLower.includes('compra')) {
    return { bg: '#EFF6FF', text: '#2563EB', border: '#BFDBFE' };
  }
  if (modLower.includes('kardex') || modLower.includes('alma') || modLower.includes('stock')) {
    return { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A' };
  }
  if (modLower.includes('logis') || modLower.includes('despacho') || modLower.includes('ruta')) {
    return { bg: '#F5F3FF', text: '#7C3AED', border: '#DDD6FE' };
  }
  if (modLower.includes('pago') || modLower.includes('tesor') || modLower.includes('finan')) {
    return { bg: '#ECFEFF', text: '#0891B2', border: '#A5F3FC' };
  }
  return { bg: '#F3F4F6', text: '#4B5563', border: '#E5E7EB' };
}

export const DashboardActividadReciente: React.FC<Props> = ({ auditoria }) => {
  // Ordenar cronológicamente descendente y tomar las últimas 6 actividades
  const actividades = [...(auditoria || [])]
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime())
    .slice(0, 6);

  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: '16px',
        border: '1px solid #E2E8F0',
        padding: '20px 24px',
        boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.04)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          paddingBottom: '12px',
          borderBottom: '1px solid #F1F5F9',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: '#EEF2FF',
              color: '#4F46E5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={18} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0F172A' }}>
              Actividad Reciente y Auditoría
            </h3>
            <span style={{ fontSize: '12px', color: '#64748B' }}>
              Últimas transacciones y cambios registrados
            </span>
          </div>
        </div>

        <Link
          to="/administracion/auditoria"
          style={{
            fontSize: '12px',
            color: '#4F46E5',
            fontWeight: 600,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 10px',
            borderRadius: '6px',
            background: '#F5F3FF',
            transition: 'background 0.15s ease',
          }}
        >
          Ver todo el registro
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* Lista de actividades */}
      {actividades.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '32px 16px',
            background: '#F8FAFC',
            borderRadius: '12px',
            border: '1px dashed #CBD5E1',
            color: '#64748B',
          }}
        >
          <Activity size={28} style={{ margin: '0 auto 8px', color: '#94A3B8' }} />
          <p style={{ margin: 0, fontWeight: 600, fontSize: '13px', color: '#475569' }}>
            Sin actividad reciente de auditoría
          </p>
          <span style={{ fontSize: '12px' }}>
            Las operaciones operativas se reflejarán automáticamente en esta bitácora.
          </span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {actividades.map((act) => {
            const badge = getModuloBadgeStyle(act.modulo);
            return (
              <div
                key={act.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#F8FAFC',
                  border: '1px solid #F1F5F9',
                  transition: 'background 0.15s ease',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      padding: '3px 7px',
                      borderRadius: '5px',
                      background: badge.bg,
                      color: badge.text,
                      border: `1px solid ${badge.border}`,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {act.modulo || 'General'}
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: '#1E293B',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {act.accion}
                    </div>
                    {act.detalle && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: '#64748B',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '480px',
                        }}
                      >
                        {act.detalle}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    fontSize: '11px',
                    color: '#64748B',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <User size={12} color="#94A3B8" />
                    <strong style={{ color: '#475569' }}>{act.usuario || 'Sistema'}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={12} color="#94A3B8" />
                    {fmtDateTime(act.fecha)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
