import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowRight, ChevronDown, Eye, FileText, Plus, ShoppingCart } from 'lucide-react';
import { Badge, PageHeader, SearchBox, Table, matches } from '../../core/ui/Kit';
import { useCollection } from '../../core/store';
import type { Cliente, Cotizacion, Producto, Venta } from '../../core/types';
import { fmtDate, money, num } from '../../core/format';
import { cotizacionPDFBlob } from '../../core/pdf';
import { PdfPreviewButton } from '../../core/components/PdfPreviewButton';
import { NuevaVentaModal } from './NuevaVentaModal';
import { ModalDetalleCotizacion } from './ModalDetalleCotizacion';

export default function CotizacionesPage() {
  const cotizaciones = useCollection<Cotizacion>('cotizaciones');
  const clientes = useCollection<Cliente>('clientes');
  const productos = useCollection<Producto>('productos');
  const ventas = useCollection<Venta>('ventas');

  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalModo, setModalModo] = useState<'venta' | 'cotizacion'>('cotizacion');
  const [cotizacionAConvertir, setCotizacionAConvertir] = useState<Cotizacion | null>(null);
  const [cotizacionSeleccionada, setCotizacionSeleccionada] = useState<Cotizacion | null>(null);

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

  const nombreCliente = (id: string) => clientes.find((c) => c.id === id)?.nombre ?? '—';

  const rows = [...cotizaciones].reverse().filter((c) =>
    matches([c.numero, nombreCliente(c.clienteId), c.ventaNumero, c.observaciones], q)
  );

  const abrirVenta = () => {
    setCotizacionAConvertir(null);
    setModalModo('venta');
    setModalOpen(true);
    setDropdownOpen(false);
  };

  const abrirCotizacion = () => {
    setCotizacionAConvertir(null);
    setModalModo('cotizacion');
    setModalOpen(true);
    setDropdownOpen(false);
  };

  const pasarAVentas = (cot: Cotizacion) => {
    setCotizacionAConvertir(cot);
    setModalModo('venta');
    setModalOpen(true);
  };

  const totalPendientes = cotizaciones.filter((c) => c.estado === 'pendiente').length;

  return (
    <>
      <PageHeader
        title="Cotizaciones"
        subtitle="Administración y conversión de cotizaciones comerciales"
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
          {totalPendientes > 0 && (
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
              {totalPendientes} pend.
            </span>
          )}
        </NavLink>
      </div>

      <div className="panel">
        <div className="panel-b" style={{ paddingBottom: 0 }}>
          <div className="toolbar">
            <SearchBox value={q} onChange={setQ} placeholder="Buscar por código, cliente o venta relacionada" />
          </div>
        </div>

        <Table
          rows={rows}
          empty={
            <>
              <b>Aún no hay cotizaciones registradas</b>
              Usa el botón «+ Nueva operación» y selecciona «Cotización» para registrar la primera propuesta comercial.
            </>
          }
          columns={[
            {
              header: 'Código',
              render: (c) => (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <b>{c.numero}</b>
                  {c.ventaNumero && <span className="hint">Venta: {c.ventaNumero}</span>}
                </div>
              ),
            },
            {
              header: 'Fecha',
              render: (c) => fmtDate(c.fecha),
            },
            {
              header: 'Cliente',
              render: (c) => nombreCliente(c.clienteId),
            },
            {
              header: 'Artículos',
              align: 'r',
              render: (c) => {
                const totalUnidades = c.items.reduce((s, it) => s + it.cantidad, 0);
                return `${num(totalUnidades)} u. (${c.items.length} ${c.items.length === 1 ? 'prod.' : 'prods.'})`;
              },
            },
            {
              header: 'Costo envío',
              align: 'r',
              render: (c) => (
                <span style={{ color: c.costoEnvio > 0 ? '#0284c7' : '#94a3b8', fontWeight: c.costoEnvio > 0 ? 600 : 400 }}>
                  {money(c.costoEnvio || 0)}
                </span>
              ),
            },
            {
              header: 'Total',
              align: 'r',
              render: (c) => <b>{money(c.total)}</b>,
            },
            {
              header: 'Estado',
              render: (c) => {
                if (c.estado === 'convertida') {
                  return (
                    <span title={`Convertida a la venta ${c.ventaNumero ?? ''}`}>
                      <Badge tone="ok">
                        Convertida {c.ventaNumero ? `(${c.ventaNumero})` : ''}
                      </Badge>
                    </span>
                  );
                }
                if (c.estado === 'anulada') {
                  return <Badge tone="bad">Anulada</Badge>;
                }
                return <Badge tone="warn">Pendiente</Badge>;
              },
            },
            {
              header: 'Acciones',
              align: 'r',
              render: (c) => {
                const cli = clientes.find((x) => x.id === c.clienteId);
                return (
                  <div className="actions" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap', gap: 6 }}>
                    {/* Acción 1: Ver detalle */}
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Ver detalle de la cotización"
                      onClick={() => setCotizacionSeleccionada(c)}
                    >
                      <Eye size={13} /> Ver
                    </button>

                    {/* Acción 2: Vista previa PDF imprimible */}
                    <PdfPreviewButton
                      title={`Cotización ${c.numero}`}
                      filename={`${c.numero}.pdf`}
                      label="Vista previa"
                      makePdf={() => cotizacionPDFBlob(c, cli, productos)}
                    />

                    {/* Acción 3: Pasar a ventas */}
                    {c.estado === 'pendiente' ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        title="Convertir esta cotización en una venta real"
                        onClick={() => pasarAVentas(c)}
                      >
                        <ArrowRight size={13} /> Pasar a ventas
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled
                        style={{ opacity: 0.6 }}
                        title={
                          c.estado === 'convertida'
                            ? `Esta cotización ya fue convertida a la venta ${c.ventaNumero}`
                            : 'Cotización anulada'
                        }
                      >
                        <ArrowRight size={13} /> {c.estado === 'convertida' ? 'Convertida' : 'Anulada'}
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      {/* Modal de Detalle */}
      <ModalDetalleCotizacion
        open={Boolean(cotizacionSeleccionada)}
        onClose={() => setCotizacionSeleccionada(null)}
        cotizacion={cotizacionSeleccionada}
        onPasarAVenta={pasarAVentas}
      />

      {/* Modal de Nueva Venta / Cotización */}
      <NuevaVentaModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setCotizacionAConvertir(null);
        }}
        modo={modalModo}
        cotizacionInicial={cotizacionAConvertir}
      />
    </>
  );
}
