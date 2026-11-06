import type { Compra, Cotizacion, EnvioDespacho, Kardex, Producto, Venta, Auditoria } from '../../core/types';
import { stockDe } from '../inventario/inventario.service';
import type { EstadoConductorGps } from '../logistica/gps.service';

export type PeriodoFiltro = 'hoy' | '7d' | '30d' | '6m' | '12m' | 'personalizado';
export type Granularidad = 'horas' | 'dias' | 'meses';

export interface RangoFechas {
  desde: string; // YYYY-MM-DD
  hasta: string; // YYYY-MM-DD
}

export interface PuntoGrafico {
  clave: string;
  label: string;
  Ventas: number;
  Compras: number;
  numVentas: number;
  numCompras: number;
}

export interface NotificacionDashboard {
  id: string;
  tipo: 'comercial' | 'inventario' | 'logistica' | 'finanzas';
  titulo: string;
  descripcion: string;
  fecha: string;
  link?: string;
  nivel: 'info' | 'advertencia' | 'critico' | 'exito';
  leida?: boolean;
}

// Claves de persistencia de alertas y lecturas
const KEY_LEIDAS = 'lincedindustry:notificaciones_leidas';
const KEY_DESCARTADAS = 'lincedindustry:notificaciones_descartadas';

export function obtenerIdsLeidos(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY_LEIDAS);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function marcarIdLeido(id: string) {
  try {
    const set = obtenerIdsLeidos();
    set.add(id);
    localStorage.setItem(KEY_LEIDAS, JSON.stringify([...set]));
  } catch (err) {
    console.warn('[dashboard.service] Error al guardar notificación leída:', err);
  }
}

export function marcarTodosIdsLeidos(ids: string[]) {
  try {
    const set = obtenerIdsLeidos();
    ids.forEach((id) => set.add(id));
    localStorage.setItem(KEY_LEIDAS, JSON.stringify([...set]));
  } catch (err) {
    console.warn('[dashboard.service] Error al marcar todas las notificaciones:', err);
  }
}

export function obtenerIdsDescartados(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY_DESCARTADAS);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function descartarNotificacionId(id: string) {
  try {
    const set = obtenerIdsDescartados();
    set.add(id);
    localStorage.setItem(KEY_DESCARTADAS, JSON.stringify([...set]));
  } catch (err) {
    console.warn('[dashboard.service] Error al descartar notificación:', err);
  }
}

/**
 * Determina las opciones de granularidad válidas según el período seleccionado
 */
export function obtenerGranularidadesValidas(
  periodo: PeriodoFiltro,
  rangoPersonalizado?: RangoFechas
): Granularidad[] {
  switch (periodo) {
    case 'hoy':
      return ['horas'];
    case '7d':
      return ['dias'];
    case '30d':
      return ['dias', 'meses'];
    case '6m':
    case '12m':
      return ['meses'];
    case 'personalizado': {
      if (!rangoPersonalizado?.desde || !rangoPersonalizado?.hasta) return ['dias'];
      const diffMs = new Date(rangoPersonalizado.hasta).getTime() - new Date(rangoPersonalizado.desde).getTime();
      const diffDias = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      if (diffDias <= 2) return ['horas', 'dias'];
      if (diffDias <= 60) return ['dias', 'meses'];
      return ['meses'];
    }
    default:
      return ['dias'];
  }
}

/**
 * Calcula los límites de fecha (inicio y fin) para un período dado
 */
export function calcularLimitesPeriodo(
  periodo: PeriodoFiltro,
  rangoPersonalizado?: RangoFechas
): { inicio: Date; fin: Date } {
  const ahora = new Date();

  switch (periodo) {
    case 'hoy': {
      const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 0, 0, 0, 0);
      const fin = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 23, 59, 59, 999);
      return { inicio, fin };
    }
    case '7d': {
      const inicio = new Date(ahora.getTime() - 6 * 24 * 60 * 60 * 1000);
      inicio.setHours(0, 0, 0, 0);
      const fin = new Date(ahora);
      fin.setHours(23, 59, 59, 999);
      return { inicio, fin };
    }
    case '30d': {
      const inicio = new Date(ahora.getTime() - 29 * 24 * 60 * 60 * 1000);
      inicio.setHours(0, 0, 0, 0);
      const fin = new Date(ahora);
      fin.setHours(23, 59, 59, 999);
      return { inicio, fin };
    }
    case '6m': {
      const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - 5, 1, 0, 0, 0, 0);
      const fin = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0, 23, 59, 59, 999);
      return { inicio, fin };
    }
    case '12m': {
      const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - 11, 1, 0, 0, 0, 0);
      const fin = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0, 23, 59, 59, 999);
      return { inicio, fin };
    }
    case 'personalizado': {
      const desde = rangoPersonalizado?.desde ? new Date(`${rangoPersonalizado.desde}T00:00:00`) : new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000);
      const hasta = rangoPersonalizado?.hasta ? new Date(`${rangoPersonalizado.hasta}T23:59:59`) : new Date();
      return { inicio: desde, fin: hasta };
    }
  }
}

/**
 * Agrupa cronológicamente ventas y compras en función del período y la granularidad
 */
export function agruparVentasYCompras(
  ventas: Venta[],
  compras: Compra[],
  periodo: PeriodoFiltro,
  granularidad: Granularidad,
  rangoPersonalizado?: RangoFechas
): PuntoGrafico[] {
  const { inicio, fin } = calcularLimitesPeriodo(periodo, rangoPersonalizado);

  // Filtrado estricto: solo ventas emitidas y compras registradas
  const ventasValidas = ventas.filter((v) => {
    if (v.estado !== 'emitida') return false;
    const f = new Date(v.fecha);
    return f >= inicio && f <= fin;
  });

  const comprasValidas = compras.filter((c) => {
    if (c.estado !== 'registrada') return false;
    const f = new Date(c.fecha);
    return f >= inicio && f <= fin;
  });

  // Generación de baldes de tiempo según la granularidad
  if (granularidad === 'horas') {
    // Horas estándar del día (00:00 a 23:00)
    const puntos: PuntoGrafico[] = [];
    for (let h = 0; h < 24; h++) {
      const horaStr = `${h.toString().padStart(2, '0')}:00`;
      const vEnHora = ventasValidas.filter((v) => new Date(v.fecha).getHours() === h);
      const cEnHora = comprasValidas.filter((c) => new Date(c.fecha).getHours() === h);

      puntos.push({
        clave: horaStr,
        label: horaStr,
        Ventas: Math.round(vEnHora.reduce((s, v) => s + v.total, 0) * 100) / 100,
        Compras: Math.round(cEnHora.reduce((s, c) => s + c.total, 0) * 100) / 100,
        numVentas: vEnHora.length,
        numCompras: cEnHora.length,
      });
    }
    return puntos;
  }

  if (granularidad === 'dias') {
    const puntos: PuntoGrafico[] = [];
    const curr = new Date(inicio);
    curr.setHours(0, 0, 0, 0);

    while (curr <= fin) {
      const year = curr.getFullYear();
      const month = curr.getMonth();
      const day = curr.getDate();
      const fechaClave = `${year}-${(month + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      const label = curr.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });

      const vEnDia = ventasValidas.filter((v) => {
        const d = new Date(v.fecha);
        return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
      });

      const cEnDia = comprasValidas.filter((c) => {
        const d = new Date(c.fecha);
        return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
      });

      puntos.push({
        clave: fechaClave,
        label,
        Ventas: Math.round(vEnDia.reduce((s, v) => s + v.total, 0) * 100) / 100,
        Compras: Math.round(cEnDia.reduce((s, c) => s + c.total, 0) * 100) / 100,
        numVentas: vEnDia.length,
        numCompras: cEnDia.length,
      });

      curr.setDate(curr.getDate() + 1);
    }
    return puntos;
  }

  // granularidad === 'meses'
  const puntos: PuntoGrafico[] = [];
  const curr = new Date(inicio.getFullYear(), inicio.getMonth(), 1);

  while (curr <= fin) {
    const year = curr.getFullYear();
    const month = curr.getMonth();
    const clave = `${year}-${(month + 1).toString().padStart(2, '0')}`;
    const label = curr.toLocaleDateString('es-PE', { month: 'short', year: '2-digit' });

    const vEnMes = ventasValidas.filter((v) => {
      const d = new Date(v.fecha);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    const cEnMes = comprasValidas.filter((c) => {
      const d = new Date(c.fecha);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    puntos.push({
      clave,
      label,
      Ventas: Math.round(vEnMes.reduce((s, v) => s + v.total, 0) * 100) / 100,
      Compras: Math.round(cEnMes.reduce((s, c) => s + c.total, 0) * 100) / 100,
      numVentas: vEnMes.length,
      numCompras: cEnMes.length,
    });

    curr.setMonth(curr.getMonth() + 1);
  }

  return puntos;
}

/**
 * Sintetiza el centro de notificaciones a partir de la información real del ERP
 */
export function sintetizarNotificaciones(params: {
  ventas: Venta[];
  cotizaciones: Cotizacion[];
  productos: Producto[];
  kardex: Kardex[];
  envios: EnvioDespacho[];
  conductoresLive: EstadoConductorGps[];
  auditoria: Auditoria[];
}): NotificacionDashboard[] {
  const { ventas, cotizaciones, productos, kardex, envios, conductoresLive, auditoria } = params;
  const descartados = obtenerIdsDescartados();
  const leidos = obtenerIdsLeidos();
  const lista: NotificacionDashboard[] = [];

  // 1. Notificaciones de Stock Crítico y Agotado (en tiempo real desde Kardex)
  for (const p of productos) {
    const stock = stockDe(kardex, p.id);
    if (stock <= 0) {
      const id = `stock-agotado-${p.id}`;
      if (!descartados.has(id)) {
        lista.push({
          id,
          tipo: 'inventario',
          titulo: `Producto agotado: ${p.nombre}`,
          descripcion: `No hay unidades disponibles en bodega. Stock crítico establecido en ${p.stockMin} ${p.unidad}.`,
          fecha: new Date().toISOString(),
          link: '/inventario/kardex',
          nivel: 'critico',
          leida: leidos.has(id),
        });
      }
    } else if (stock <= p.stockMin) {
      const id = `stock-minimo-${p.id}`;
      if (!descartados.has(id)) {
        lista.push({
          id,
          tipo: 'inventario',
          titulo: `Stock crítico: ${p.nombre}`,
          descripcion: `Quedan ${stock} ${p.unidad} (umbral mínimo: ${p.stockMin} ${p.unidad}). Se recomienda reposición.`,
          fecha: new Date().toISOString(),
          link: '/inventario/kardex',
          nivel: 'advertencia',
          leida: leidos.has(id),
        });
      }
    }
  }

  // 2. Cotizaciones convertidas a ventas
  const convertidas = cotizaciones.filter((c) => c.estado === 'convertida');
  for (const c of convertidas.slice(0, 5)) {
    const id = `cot-conv-${c.id}`;
    if (!descartados.has(id)) {
      lista.push({
        id,
        tipo: 'comercial',
        titulo: `Cotización ${c.numero} convertida`,
        descripcion: `Propuesta comercial exitosa. Generó la venta oficial ${c.ventaNumero || 'emitida'} por S/ ${c.total.toFixed(2)}.`,
        fecha: c.fechaConversion || c.fecha,
        link: '/cotizaciones',
        nivel: 'exito',
        leida: leidos.has(id),
      });
    }
  }

  // 3. Cotizaciones pendientes importantes
  const pendientes = cotizaciones.filter((c) => c.estado === 'pendiente');
  for (const c of pendientes.slice(0, 3)) {
    const id = `cot-pend-${c.id}`;
    if (!descartados.has(id)) {
      lista.push({
        id,
        tipo: 'comercial',
        titulo: `Cotización ${c.numero} en espera`,
        descripcion: `Propuesta comercial pendiente de confirmación por S/ ${c.total.toFixed(2)}.`,
        fecha: c.fecha,
        link: '/cotizaciones',
        nivel: 'info',
        leida: leidos.has(id),
      });
    }
  }

  // 4. Últimas ventas emitidas
  const ultimasVentas = ventas.filter((v) => v.estado === 'emitida').slice(-5).reverse();
  for (const v of ultimasVentas) {
    const id = `venta-emitida-${v.id}`;
    if (!descartados.has(id)) {
      lista.push({
        id,
        tipo: 'comercial',
        titulo: `Venta emitida: ${v.numero}`,
        descripcion: `Comprobante ${v.tipoComprobante === 'factura' ? 'Factura' : 'Boleta'} emitido por S/ ${v.total.toFixed(2)}.`,
        fecha: v.fecha,
        link: '/ventas',
        nivel: 'info',
        leida: leidos.has(id),
      });
    }
  }

  // 5. Despachos logísticos en curso o entregados recientemente
  for (const e of envios.slice(-6).reverse()) {
    if (e.estado === 'en_transito') {
      const id = `envio-ruta-${e.id}`;
      if (!descartados.has(id)) {
        lista.push({
          id,
          tipo: 'logistica',
          titulo: `Despacho en ruta: ${e.id}`,
          descripcion: `Conductor ${e.conductorNombre || 'asignado'} transportando pedido hacia ${e.destinoDireccion || 'destino'}.`,
          fecha: e.fechaActualizacion || e.fechaCreacion,
          link: '/logistica/mapa',
          nivel: 'info',
          leida: leidos.has(id),
        });
      }
    } else if (e.estado === 'entregado') {
      const id = `envio-ok-${e.id}`;
      if (!descartados.has(id)) {
        lista.push({
          id,
          tipo: 'logistica',
          titulo: `Entrega completada: ${e.id}`,
          descripcion: `Mercadería entregada en destino por ${e.conductorNombre || 'conductor'}.`,
          fecha: e.fechaEntrega || e.fechaActualizacion || e.fechaCreacion,
          link: '/logistica/mapa',
          nivel: 'exito',
          leida: leidos.has(id),
        });
      }
    }
  }

  // 6. Telemetría GPS en Vivo (conductores conectados)
  const enVivo = conductoresLive.filter((c) => c.estadoConexion === 'activo');
  for (const c of enVivo) {
    const uid = c.telemetria?.conductorUid || 'chofer';
    const id = `gps-online-${uid}`;
    if (!descartados.has(id)) {
      lista.push({
        id,
        tipo: 'logistica',
        titulo: `GPS en vivo: ${c.telemetria?.conductorNombre || 'Conductor'}`,
        descripcion: `Transmitiendo telemetría en tiempo real a ${(c.telemetria?.velocidad || 0).toFixed(0)} km/h.`,
        fecha: c.telemetria?.ultimaActualizacion || new Date().toISOString(),
        link: '/logistica/mapa',
        nivel: 'info',
        leida: leidos.has(id),
      });
    }
  }

  // Ordenar por fecha cronológica descendente (más recientes primero)
  lista.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

  return lista;
}
