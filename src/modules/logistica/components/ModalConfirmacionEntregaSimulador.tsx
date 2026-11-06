import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Package,
  Route,
  ShieldAlert,
  Truck,
  User,
  X,
} from 'lucide-react';
import { Modal } from '../../../core/ui/Modal';
import { Badge } from '../../../core/ui/Kit';
import type { EnvioDespacho, PosicionRecorrido, RecorridoHistorico } from '../../../core/types';
import type { RutaVial } from '../simulador.service';
import { cerrarEntregaEnvio } from '../envios.service';
import { guardarRecorridoHistorico } from '../historial-recorridos.service';
import { fmtDateTime } from '../../../core/format';

interface ModalConfirmacionEntregaSimuladorProps {
  open: boolean;
  onClose: () => void;
  envio: EnvioDespacho | null;
  rutaVial: RutaVial | null;
  tiempoTranscurridoSeg: number;
  usuarioActual: { uid?: string; nombre?: string; email?: string; rol?: string };
  onEntregaConfirmada?: (envioActualizado: EnvioDespacho) => void;
}

export function ModalConfirmacionEntregaSimulador({
  open,
  onClose,
  envio,
  rutaVial,
  tiempoTranscurridoSeg,
  usuarioActual,
  onEntregaConfirmada,
}: ModalConfirmacionEntregaSimuladorProps) {
  const [receptorNombre, setReceptorNombre] = useState<string>('');
  const [receptorDocumento, setReceptorDocumento] = useState<string>('');
  const [notas, setNotas] = useState<string>('');
  const [procesando, setProcesando] = useState<boolean>(false);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);

  // Inicializar receptor por defecto cuando se abre con un envío
  const receptorDefault = envio?.destinoNombre || envio?.clienteNombre || '';
  const receptorActual = receptorNombre !== '' ? receptorNombre : receptorDefault;

  if (!open || !envio) return null;

  const formatSegundos = (seg: number) => {
    const s = Math.max(0, Math.round(seg));
    const m = Math.floor(s / 60);
    const resto = s % 60;
    return `${m.toString().padStart(2, '0')}:${resto.toString().padStart(2, '0')}`;
  };

  const handleConfirmar = async () => {
    if (procesando) return; // Protección anti-doble clic

    const nombreFinal = receptorActual.trim();
    if (!nombreFinal) {
      setErrorMensaje('Por favor ingresa el nombre de la persona o contacto que recepciona la entrega.');
      return;
    }

    setProcesando(true);
    setErrorMensaje(null);

    try {
      const ahora = new Date().toISOString();
      const resultado = await cerrarEntregaEnvio(
        envio.id,
        {
          receptorNombre: nombreFinal,
          receptorDocumento: receptorDocumento.trim() || undefined,
          notas: notas.trim() || 'Entrega confirmada y completada mediante recorrido de transporte vial.',
          fechaEntrega: ahora,
        },
        {
          uid: usuarioActual.uid || 'logistica-transporte',
          nombre: usuarioActual.nombre || 'Monitoreo Logístico',
          email: usuarioActual.email,
          rol: usuarioActual.rol,
        }
      );

      onEntregaConfirmada?.(resultado.envio);

      // Persistencia automática e idempotente del recorrido en Firestore
      try {
        const coords =
          rutaVial?.coordenadas && rutaVial.coordenadas.length > 0
            ? rutaVial.coordenadas
            : envio.origenCoordenadas && envio.destinoCoordenadas
            ? [envio.origenCoordenadas, envio.destinoCoordenadas]
            : [];

        const duracion = Math.max(1, Math.round(tiempoTranscurridoSeg));
        const totalPuntos = coords.length;
        const posiciones: PosicionRecorrido[] = coords.map((c, i) => {
          const progreso = totalPuntos > 1 ? Math.round((i / (totalPuntos - 1)) * 100) : 100;
          const segundoRelativo = totalPuntos > 1 ? Math.round((i / (totalPuntos - 1)) * duracion) : duracion;
          const tMsec = new Date(ahora).getTime() - (duracion - segundoRelativo) * 1000;
          return {
            lat: c.lat,
            lng: c.lng,
            progreso,
            segundoRelativo,
            timestamp: new Date(tMsec).toISOString(),
            velocidadKmH: Math.round(distanciaKm / (duracion / 3600) || 35),
            rumbo: i < totalPuntos - 1 ? rutaVial?.puntosDetallados?.[i]?.rumbo ?? 0 : 0,
          };
        });

        const fechaInicio =
          envio.fechaSalida ||
          envio.fechaCreacion ||
          new Date(new Date(ahora).getTime() - duracion * 1000).toISOString();

        const recorridoHistorico: RecorridoHistorico = {
          id: `REC-${envio.id}`,
          envioId: envio.id,
          ventaId: envio.referenciaOrigenId,
          numeroOperacion: envio.numeroOperacion || envio.id,
          codigoEnvio: envio.id,
          tipoOrigen: envio.tipoOrigen,
          conductorUid: envio.conductorUid || usuarioActual.uid || 'conductor-general',
          conductorNombre: envio.conductorNombre || 'Conductor Linced',
          conductorEmail: envio.conductorEmail || usuarioActual.email,
          vehiculoId: envio.vehiculoId,
          vehiculoPlaca: envio.vehiculoPlaca || 'LNC-001',
          vehiculoMarca: envio.vehiculoMarca,
          almacenOrigenId: envio.almacenOrigenId,
          origenNombre: envio.origenNombre || 'Almacén Central',
          origenDireccion: envio.origenDireccion,
          origenCoordenadas: envio.origenCoordenadas,
          destinoNombre: envio.destinoNombre || envio.clienteNombre || nombreFinal,
          destinoDireccion: envio.destinoDireccion || 'Dirección de Entrega',
          destinoCoordenadas: envio.destinoCoordenadas,
          fechaInicio,
          fechaFin: ahora,
          fechaEntrega: ahora,
          duracionSegundos: duracion,
          distanciaKm: Number(distanciaKm.toFixed(2)),
          estado: 'entregado',
          receptorNombre: nombreFinal,
          receptorDocumento: receptorDocumento.trim() || undefined,
          notas: notas.trim() || undefined,
          proveedorTrazado: 'OSRM',
          geometriaRuta: coords,
          posiciones,
          creadoEn: ahora,
          creadoPorUid: usuarioActual.uid,
          creadoPorNombre: usuarioActual.nombre || usuarioActual.email,
        };

        const resGuardado = await guardarRecorridoHistorico(recorridoHistorico);
        if (!resGuardado.ok && resGuardado.error) {
          console.warn('[ModalConfirmacionEntrega] Advertencia al persistir recorrido:', resGuardado.error);
        }
      } catch (errRec: any) {
        console.error('[ModalConfirmacionEntrega] Error al generar registro histórico:', errRec);
      }

      onClose();
    } catch (err: any) {
      console.error('[ModalConfirmacionEntrega] Error al confirmar entrega:', err);
      setErrorMensaje(err.message || 'Ocurrió un error al registrar la entrega. Intenta nuevamente.');
    } finally {
      setProcesando(false);
    }
  };

  const handleCancelar = () => {
    if (procesando) return;
    setErrorMensaje(null);
    onClose();
  };

  const distanciaKm = rutaVial?.distanciaTotalKm ?? envio.distanciaEstimadaKm ?? 0;

  return (
    <Modal
      open={open}
      onClose={handleCancelar}
      title="🏁 Llegada a Destino — Confirmación de Entrega"
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Banner de llegada exitosa */}
        <div
          style={{
            background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
            border: '1px solid #a7f3d0',
            borderRadius: '8px',
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              background: '#059669',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CheckCircle2 size={24} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#065f46' }}>
              ¡El vehículo ha completado el 100% de la ruta de distribución!
            </div>
            <div style={{ fontSize: '12px', color: '#047857', marginTop: '2px' }}>
              El transporte ha arribado al punto de entrega programado. Confirma la recepción para registrar la entrega oficial en Ventas y liberar la unidad de la flota.
            </div>
          </div>
        </div>

        {/* Ficha de Identificación de la Operación y la Venta */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '16px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '14px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Operación / Venta
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
              {envio.numeroOperacion || envio.referenciaOrigenId || 'Venta asociada'}
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
              Código de envío: <b>{envio.id}</b>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Comprobante de Pago
            </div>
            <div style={{ fontSize: '14px', fontWeight: 650, color: '#0f172a', marginTop: '4px' }}>
              {envio.comprobanteRef || 'Emisión registrada en Ventas'}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              Tipo de origen: <Badge tone="navy">{envio.tipoOrigen.toUpperCase()}</Badge>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Cliente / Destinatario
            </div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
              {envio.destinoNombre || envio.clienteNombre || 'Cliente Registrado'}
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MapPin size={13} style={{ flexShrink: 0, color: '#dc2626' }} />
              <span>{envio.destinoDireccion || 'Dirección de entrega'}</span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Transporte Asignado
            </div>
            <div style={{ fontSize: '13px', fontWeight: 650, color: '#0f172a', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <User size={13} style={{ color: '#0284c7' }} />
              <span>{envio.conductorNombre || 'Conductor asignado'}</span>
            </div>
            <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Truck size={13} style={{ color: '#0284c7' }} />
              <span>Placa: <b>{envio.vehiculoPlaca || '—'}</b> {envio.vehiculoMarca ? `(${envio.vehiculoMarca})` : ''}</span>
            </div>
          </div>
        </div>

        {/* Resumen del Recorrido Vial */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Route size={16} style={{ color: '#2563eb' }} />
            <span style={{ fontSize: '12px', color: '#334155' }}>
              Distancia recorrida: <b>{distanciaKm.toFixed(1)} km</b>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={16} style={{ color: '#2563eb' }} />
            <span style={{ fontSize: '12px', color: '#334155' }}>
              Tiempo transcurrido: <b>{formatSegundos(tiempoTranscurridoSeg)}</b>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Package size={16} style={{ color: '#2563eb' }} />
            <span style={{ fontSize: '12px', color: '#334155' }}>
              Carga: <b>{envio.itemsResumen || 'Productos terminados'}</b>
            </span>
          </div>
        </div>

        {/* Formulario de Confirmación y Conformidad */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
            Datos de Recepción y Conformidad
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Receptor / Persona de Contacto <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <input
                type="text"
                className="input"
                style={{ width: '100%', fontSize: '13px' }}
                value={receptorActual}
                onChange={(e) => setReceptorNombre(e.target.value)}
                placeholder="Nombre completo de quien recibe"
                disabled={procesando}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                N° Documento del Receptor (Opcional)
              </label>
              <input
                type="text"
                className="input"
                style={{ width: '100%', fontSize: '13px' }}
                value={receptorDocumento}
                onChange={(e) => setReceptorDocumento(e.target.value)}
                placeholder="DNI / Carnet de extranjería"
                disabled={procesando}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Notas u Observaciones de Entrega
            </label>
            <input
              type="text"
              className="input"
              style={{ width: '100%', fontSize: '13px' }}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Mercadería verificada y recepcionada conforme..."
              disabled={procesando}
            />
          </div>

          {/* Advertencia / Garantía de no duplicación de kardex */}
          <div style={{ fontSize: '11px', color: '#64748b', background: '#f8fafc', padding: '8px 10px', borderRadius: '6px' }}>
            ℹ️ <b>Garantía de integridad contable:</b> La salida de stock ya fue registrada en kardex al emitir la venta. Al confirmar, solo se actualizará el estado de entrega a <b>«Entregado»</b>, la fecha real de entrega y se liberará el vehículo a disponible. No se descuentan existencias dos veces.
          </div>
        </div>

        {/* Mensaje de error si falla */}
        {errorMensaje && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '6px',
              padding: '10px 14px',
              color: '#991b1b',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMensaje}</span>
          </div>
        )}

        {/* Botones de acción explícitos */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '6px' }}>
          <button
            type="button"
            className="btn"
            onClick={handleCancelar}
            disabled={procesando}
            style={{ padding: '8px 18px', fontSize: '13px', cursor: 'pointer' }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirmar}
            disabled={procesando}
            style={{
              padding: '8px 22px',
              fontSize: '13px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: '#059669',
              borderColor: '#047857',
              cursor: procesando ? 'not-allowed' : 'pointer',
              opacity: procesando ? 0.7 : 1,
            }}
          >
            <CheckCircle2 size={16} />
            {procesando ? 'Confirmando entrega...' : 'Confirmar entrega'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
