import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Ban, ChevronDown, FileText, Plus, ShoppingCart, Truck } from 'lucide-react';
import { Badge, PageHeader, SearchBox, Table, matches } from '../../core/ui/Kit';
import { useFeedback } from '../../core/ui/Feedback';
import { useCollection } from '../../core/store';
import { useAuth } from '../../core/auth';
import type { Cliente, Comprobante, Cotizacion, EnvioDespacho, Producto, Venta } from '../../core/types';
import { fmtDate, money } from '../../core/format';
import { comprobantePDFBlob } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';
import { NuevaVentaModal } from './NuevaVentaModal';
import { anularVenta } from './ventas.service';
import { crearEnvioDesdeVenta, normalizarEstadoEnvio } from '../logistica/envios.service';

export default function VentasPage() {
  const fb = useFeedback();
  const { user, perfil } = useAuth();
  const ventas = useCollection<Venta>('ventas');
  const cotizaciones = useCollection<Cotizacion>('cotizaciones');
  const clientes = useCollection<Cliente>('clientes');
  const comps = useCollection<Comprobante>('comprobantes');
  const productos = useCollection<Producto>('productos');
  const envios = useCollection<EnvioDespacho>('envios_despacho' as any);

  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalModo, setModalModo] = useState<'venta' | 'cotizacion'>('venta');

  // Menú desplegable para botón "+"
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const nombre = (id: string) => clientes.find((c) => c.id === id)?.nombre ?? '—';
  const rows = [...ventas]
    .reverse()
    .filter((v) => matches([v.numero, nombre(v.clienteId), comps.find((c) => c.id === v.comprobanteId)?.numero], q));

  const anular = async (v: Venta) => {
    const ok = await fb.confirm({
      title: 'Anular venta',
      tone: 'danger',
      confirmText: 'Anular venta',
      message: 'El comprobante quedará anulado y el stock volverá al almacén mediante una entrada en el kardex.',
      details: [
        ['Venta', v.numero],
        ['Total', money(v.total)],
      ],
    });
    if (!ok) return;
    try {
      anularVenta(v.id, { uid: user || 'usuario-erp', nombre: perfil?.nombre, email: perfil?.email });
      fb.ok('Venta anulada. El stock fue revertido y el despacho cancelado.');
    } catch (e: any) {
      fb.err(e.message);
    }
  };

  const solicitarDespacho = async (v: Venta) => {
    try {
      const res = await crearEnvioDesdeVenta(v, {
        uid: user || 'usuario-erp',
        nombre: perfil?.nombre,
        email: perfil?.email,
      });
      if (res.esNuevo) {
        fb.ok(`Solicitud de envío ${res.envio.id} generada en Torre de Control.`);
      } else {
        fb.ok(`La venta ${v.numero} ya cuenta con la solicitud de envío ${res.envio.id}.`);
      }
    } catch (err: any) {
      fb.err(`Error al crear despacho: ${err.message}`);
    }
  };

  const abrirVenta = () => {
    setModalModo('venta');
    setModalOpen(true);
    setDropdownOpen(false);
  };

  const abrirCotizacion = () => {
    setModalModo('cotizacion');
    setModalOpen(true);
    setDropdownOpen(false);
  };

  const totalCotizacionesPendientes = cotizaciones.filter((c) => c.estado === 'pendiente').length;

  return (
    <>
      <PageHeader
        title="Ventas"
        subtitle="Registro de ventas y emisión de comprobantes"
        actions={
          <div className="dropdown-action-wrapper" ref={dropdownRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
              aria-label="Nueva operación comercial"
              aria-expanded={dropdownOpen}
            >
              <Plus size={17} />
              <span>Nueva operación</span>
              <ChevronDown
                size={14}
                style={{
                  transform: dropdownOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.15s ease',
                }}
              />
            </button>

            {dropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: 6,
                  width: 240,
                  background: '#ffffff',
                  borderRadius: 10,
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                  border: '1px solid #e2e8f0',
                  padding: 6,
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <button
                  type="button"
                  onClick={abrirVenta}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: '#0f172a',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 6,
                      background: '#eff6ff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#2563eb',
                      flexShrink: 0,
                    }}
                  >
                    <ShoppingCart size={16} />
                  </div>
                  <div>
                    <b style={{ fontSize: 13, display: 'block' }}>Venta</b>
                    <span style={{ fontSize: 11, color: '#64748b' }}>Emitir comprobante y descargar stock</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={abrirCotizacion}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: '#0f172a',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 6,
                      background: '#f0fdf4',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#16a34a',
                      flexShrink: 0,
                    }}
                  >
                    <FileText size={16} />
                  </div>
                  <div>
                    <b style={{ fontSize: 13, display: 'block' }}>Cotización</b>
                    <span style={{ fontSize: 11, color: '#64748b' }}>Propuesta comercial sin afectar kardex</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        }
      />

      {/* Selector de pestañas Comercial */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          borderBottom: '2px solid #e2e8f0',
          marginBottom: 16,
          paddingBottom: 2,
        }}
      >
        <NavLink
          to="/ventas"
          style={({ isActive }) => ({
            padding: '8px 16px',
            textDecoration: 'none',
            fontSize: 13,
            fontWeight: 600,
            borderRadius: '6px 6px 0 0',
            color: isActive ? '#0f172a' : '#64748b',
            borderBottom: isActive ? '3px solid #0284c7' : '3px solid transparent',
            marginBottom: -4,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          })}
        >
          <ShoppingCart size={15} />
          <span>Registro de ventas ({ventas.length})</span>
        </NavLink>

        <NavLink
          to="/cotizaciones"
          style={({ isActive }) => ({
            padding: '8px 16px',
            textDecoration: 'none',
            fontSize: 13,
            fontWeight: 600,
            borderRadius: '6px 6px 0 0',
            color: isActive ? '#0f172a' : '#64748b',
            borderBottom: isActive ? '3px solid #0284c7' : '3px solid transparent',
            marginBottom: -4,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          })}
        >
          <FileText size={15} />
          <span>Cotizaciones ({cotizaciones.length})</span>
          {totalCotizacionesPendientes > 0 && (
            <span
              style={{
                fontSize: 10,
                padding: '1px 6px',
                borderRadius: 999,
                background: '#fef3c7',
                color: '#92400e',
                fontWeight: 700,
              }}
            >
              {totalCotizacionesPendientes} pend.
            </span>
          )}
        </NavLink>
      </div>

      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 0 }}>
          <div className="toolbar">
            <SearchBox value={q} onChange={setQ} placeholder="Buscar por venta, cliente o comprobante" />
          </div>
        </div>
        <Table
          rows={rows}
          empty={
            <>
              <b>Aún no hay ventas</b>Importa clientes, almacenes y productos desde Configuración y registra tu primera venta.
            </>
          }
          columns={[
            {
              header: 'Venta',
              render: (v) => (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <b>{v.numero}</b>
                  {v.cotizacionId && <span className="hint">Cotización origen</span>}
                </div>
              ),
            },
            { header: 'Fecha', render: (v) => fmtDate(v.fecha) },
            { header: 'Cliente', render: (v) => nombre(v.clienteId) },
            { header: 'Comprobante', render: (v) => comps.find((c) => c.id === v.comprobanteId)?.numero ?? '—' },
            {
              header: 'Pago',
              render: (v) => (
                <Badge tone={v.formaPago === 'credito' ? 'warn' : 'navy'}>
                  {v.formaPago === 'credito' ? `Crédito ${v.diasCredito} d` : 'Contado'}
                </Badge>
              ),
            },
            {
              header: 'Costo envío',
              align: 'r',
              render: (v) => (
                <span style={{ color: (v.costoEnvio || 0) > 0 ? '#0284c7' : '#94a3b8', fontWeight: (v.costoEnvio || 0) > 0 ? 600 : 400 }}>
                  {money(v.costoEnvio || 0)}
                </span>
              ),
            },
            { header: 'Total', align: 'r', render: (v) => <b>{money(v.total)}</b> },
            {
              header: 'Estado',
              render: (v) => (
                <Badge tone={v.estado === 'emitida' ? 'ok' : 'bad'}>
                  {v.estado === 'emitida' ? 'Emitida' : 'Anulada'}
                </Badge>
              ),
            },
            {
              header: 'Logística',
              render: (v) => {
                const envio = envios.find((e) => e.tipoOrigen === 'venta' && e.referenciaOrigenId === v.id);
                const st = envio ? normalizarEstadoEnvio(envio.estado) : v.estadoEntrega;
                if (!envio && !st) {
                  return v.estado === 'emitida' ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ fontSize: 11, padding: '2px 8px' }}
                      title="Generar orden de despacho en Torre de Control"
                      onClick={() => solicitarDespacho(v)}
                    >
                      <Truck size={12} /> Despachar
                    </button>
                  ) : (
                    <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>
                  );
                }
                if (st === 'pendiente') return <Badge tone="warn">Envío pendiente</Badge>;
                if (st === 'preparado') return <Badge tone="navy">Preparado</Badge>;
                if (st === 'en_transito' || st === 'en_ruta') return <Badge tone="navy">En ruta</Badge>;
                if (st === 'entregado' || st === 'entregada') {
                  const fecha = v.fechaEntrega || envio?.fechaEntrega;
                  return (
                    <span title={fecha ? `Entregado: ${fmtDate(fecha)}` : undefined}>
                      <Badge tone="ok">Entregado</Badge>
                    </span>
                  );
                }
                return <Badge tone="bad">Cancelado</Badge>;
              },
            },
            {
              header: '',
              align: 'r',
              render: (v) => {
                const c = comps.find((x) => x.id === v.comprobanteId);
                return (
                  <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                    {c && (
                      <PdfPreviewButton
                        title={`Comprobante ${c.numero}`}
                        filename={`${c.numero}.pdf`}
                        label="Ver PDF"
                        makePdf={() =>
                          comprobantePDFBlob(c, v, clientes.find((x) => x.id === v.clienteId), productos)
                        }
                      />
                    )}
                    {v.estado === 'emitida' && (
                      <button className="btn btn-sm" onClick={() => anular(v)}>
                        <Ban size={14} /> Anular
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      <NuevaVentaModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        modo={modalModo}
      />
    </>
  );
}
