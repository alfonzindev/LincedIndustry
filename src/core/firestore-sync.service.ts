import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { auth, db, firebaseEnabled } from './firebase';
import { audit, getAll, putMany, remove } from './store';
import type {
  Almacen,
  Cliente,
  Compra,
  Conductor,
  EnvioDespacho,
  Insumo,
  InsumoProveedor,
  Kardex,
  Producto,
  Proveedor,
  Vehiculo,
  Venta,
} from './types';

export type Entidad = 'almacenes' | 'clientes' | 'proveedores' | 'productos' | 'insumos' | 'conductores' | 'vehiculos';

export interface SyncResult {
  ok: boolean;
  enNube: boolean;
  total: number;
  mensaje: string;
  codigoError?: string;
}

export interface DetalleCatalogoResumen {
  remotos: number;
  importadosCsv: number;
  historicosSinEtiqueta: number;
  manualesUOtros: number;
  bloqueados: number;
  motivosBloqueo: string[];
  lotes: string[];
}

export interface ResumenLoteCsv {
  totalRemotos: number;
  totalImportadosCsv: number;
  totalHistoricosSinEtiqueta: number;
  totalOtros: number;
  totalBloqueados: number;
  detallesBloqueo: string[];
  porCatalogo: Record<Entidad, DetalleCatalogoResumen>;
}

/**
 * Genera un identificador determinista y estable para evitar duplicados en reintentos.
 */
export function generarIdEstable(
  entidad: Entidad,
  clave: string
): string {
  const limpia = clave.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
  switch (entidad) {
    case 'almacenes':
      return `ALM-${limpia}`;
    case 'clientes':
      return `CLI-${limpia}`;
    case 'proveedores':
      return `PRV-${limpia}`;
    case 'productos':
      return `PROD-${limpia}`;
    case 'insumos':
      return `INS-${limpia}`;
    case 'conductores':
      return `COND-${limpia}`;
    case 'vehiculos':
      return `VEH-${limpia}`;
    default:
      return limpia;
  }
}

/**
 * Normaliza y limpia de forma recursiva cualquier objeto antes de enviarlo a Cloud Firestore.
 * - Elimina cualquier propiedad con valor `undefined`.
 * - Si un campo de coordenadas no tiene números válidos, lo omite por completo del documento.
 * - Preserva valores numéricos (incluyendo 0), booleanos (incluyendo false), cadenas, arrays y fechas.
 * - No convierte tipos de datos ni elimina información comercial válida.
 */
export function limpiarParaFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => (typeof item === 'object' && item !== null ? limpiarParaFirestore(item) : item)) as unknown as T;
  }

  if (typeof data === 'object') {
    const limpio: Record<string, any> = {};
    for (const [key, val] of Object.entries(data as Record<string, any>)) {
      // Regla de geolocalización: el campo 'coordenadas' solo se incluye si contiene lat y lng numéricos válidos
      if (key === 'coordenadas') {
        if (
          val &&
          typeof val === 'object' &&
          typeof val.lat === 'number' &&
          typeof val.lng === 'number' &&
          !isNaN(val.lat) &&
          !isNaN(val.lng)
        ) {
          limpio[key] = { lat: val.lat, lng: val.lng };
        }
        // Si no son coordenadas válidas, se omite completamente el campo
        continue;
      }

      // Regla para coordenadas individuales (lat / lng)
      if (key === 'lat' || key === 'lng') {
        if (typeof val === 'number' && !isNaN(val)) {
          limpio[key] = val;
        }
        continue;
      }

      // Omitir cualquier propiedad con valor undefined
      if (val === undefined) {
        continue;
      }

      // Recursión para objetos anidados
      if (typeof val === 'object' && val !== null) {
        limpio[key] = limpiarParaFirestore(val);
      } else {
        limpio[key] = val;
      }
    }
    return limpio as T;
  }

  return data;
}

/**
 * Sincroniza un lote de registros hacia una colección de Cloud Firestore respetando los límites de 500 operaciones por lote.
 * Normaliza rigurosamente los datos antes de llamar a WriteBatch.set() para prevenir rechazos por valores undefined.
 * Registra trazabilidad de lote de importación CSV cuando corresponda.
 */
export async function sincronizarConFirestore<T extends { id: string }>(
  coleccionNombre: string,
  registros: T[],
  opciones?: {
    loteId?: string;
    catalogo?: string;
    origen?: 'csv' | 'manual';
  }
): Promise<SyncResult> {
  if (!firebaseEnabled || !db) {
    return {
      ok: true,
      enNube: false,
      total: registros.length,
      mensaje: 'Firebase no está configurado. Registros persistidos exclusivamente en almacenamiento local.',
    };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    return {
      ok: true,
      enNube: false,
      total: registros.length,
      mensaje: 'Sin sesión activa en Firebase Authentication. Para sincronizar con Cloud Firestore inicia sesión con tu cuenta oficial.',
    };
  }

  let totalConfirmados = 0;
  try {
    const CHUNK_SIZE = 400; // Margen de seguridad sobre el límite de 500 de Firestore
    const ahora = new Date().toISOString();
    const usuarioEmail = usuarioActual.email || usuarioActual.uid;
    const origenFinal = opciones?.origen ?? 'csv';

    for (let i = 0; i < registros.length; i += CHUNK_SIZE) {
      const lote = writeBatch(db);
      const bloque = registros.slice(i, i + CHUNK_SIZE);

      for (const item of bloque) {
        const docRef = doc(db, coleccionNombre, item.id);
        const dataParaGuardar = limpiarParaFirestore({
          ...item,
          origenImportacion: (item as any).origenImportacion ?? origenFinal,
          loteImportacionId: (item as any).loteImportacionId ?? opciones?.loteId,
          fechaImportacion: (item as any).fechaImportacion ?? ahora,
          catalogo: (item as any).catalogo ?? opciones?.catalogo ?? coleccionNombre,
          actualizadoEn: ahora,
          actualizadoPor: usuarioEmail,
        });
        lote.set(docRef, dataParaGuardar, { merge: true });
      }

      await lote.commit();
      totalConfirmados += bloque.length;
    }

    // Auditoría de sincronización en local
    audit(
      'Sincronización Cloud',
      'Configuración',
      `Colección ${coleccionNombre}: ${totalConfirmados} documentos sincronizados en Firestore (Lote: ${opciones?.loteId || 'manual'}).`
    );

    // Auditoría central en Firestore si corresponde a importación CSV
    if (origenFinal === 'csv' && totalConfirmados > 0) {
      try {
        const auditRef = doc(collection(db, 'auditoria_importaciones'));
        const batchAudit = writeBatch(db);
        batchAudit.set(auditRef, {
          id: auditRef.id,
          fecha: ahora,
          adminUid: usuarioActual.uid,
          adminEmail: usuarioEmail,
          accion: 'importacion_csv',
          catalogo: coleccionNombre,
          total: totalConfirmados,
          loteId: opciones?.loteId ?? null,
        });
        await batchAudit.commit();
      } catch (auditErr) {
        console.warn('[FirestoreSync] No se pudo persistir documento en auditoria_importaciones:', auditErr);
      }
    }

    return {
      ok: true,
      enNube: true,
      total: totalConfirmados,
      mensaje: `${totalConfirmados} registros sincronizados exitosamente en Cloud Firestore.`,
    };
  } catch (error: any) {
    console.error(`[FirestoreSync] Error al escribir en ${coleccionNombre}:`, error);
    return {
      ok: false,
      enNube: false,
      total: totalConfirmados,
      mensaje: `Firestore rechazó la sincronización tras confirmar ${totalConfirmados} de ${registros.length} registros: ${error.message || 'Error de permisos o red'}.`,
      codigoError: error.code,
    };
  }
}

/**
 * Descarga una colección completa de Cloud Firestore y actualiza el almacenamiento local,
 * recuperando de forma íntegra relaciones comerciales (insumo_proveedores) y movimientos de kardex iniciales.
 */
export async function hidratarDesdeFirestore<T extends { id: string }>(
  coleccionNombre: Entidad,
  nombreStore: any
): Promise<{ ok: boolean; descargados: number; mensaje: string }> {
  if (!firebaseEnabled || !db) {
    return { ok: false, descargados: 0, mensaje: 'Firebase no está configurado en este entorno.' };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    return {
      ok: false,
      descargados: 0,
      mensaje: 'Se requiere una sesión activa en Firebase Authentication para leer desde Cloud Firestore.',
    };
  }

  try {
    const snap = await getDocs(collection(db, coleccionNombre));
    if (snap.empty) {
      return { ok: true, descargados: 0, mensaje: `La colección «${coleccionNombre}» en Firestore está vacía.` };
    }

    const localesActuales = getAll<any>(nombreStore);
    const mapaLocales = new Map(localesActuales.map((item: any) => [item.id, item]));

    const docs: T[] = [];
    snap.forEach((d) => {
      const dataRemota = d.data() as any;
      const id = dataRemota.id || d.id;
      const local = mapaLocales.get(id);

      if (local && (local.lat || local.coordenadas) && !(dataRemota.lat || dataRemota.coordenadas)) {
        dataRemota.lat = local.lat;
        dataRemota.lng = local.lng;
        dataRemota.coordenadas = local.coordenadas;
        dataRemota.estadoGeoloc = local.estadoGeoloc;
      }

      docs.push({ ...dataRemota, id });
    });

    await putMany(nombreStore, docs);

    let infoExtra = '';

    // ==========================================
    // RECUPERACIÓN COMPLETA DE RELACIONES DE INSUMOS
    // ==========================================
    if (coleccionNombre === 'insumos') {
      try {
        const relSnap = await getDocs(collection(db, 'insumo_proveedores'));
        if (!relSnap.empty) {
          const relsDocs: InsumoProveedor[] = [];
          relSnap.forEach((rd) => {
            const rData = rd.data() as any;
            relsDocs.push({ ...rData, id: rData.id || rd.id });
          });
          await putMany('insumo_proveedores', relsDocs);
          infoExtra += ` y ${relsDocs.length} relaciones comerciales de costos con proveedores`;
        }
      } catch (errRel) {
        console.warn('[FirestoreSync] Advertencia al hidratar insumo_proveedores:', errRel);
      }
    }

    // ==========================================
    // RECUPERACIÓN COMPLETA DE INVENTARIO Y KARDEX
    // ==========================================
    if (coleccionNombre === 'productos' || coleccionNombre === 'almacenes') {
      try {
        const kardexSnap = await getDocs(collection(db, 'kardex'));
        if (!kardexSnap.empty) {
          const kardexDocs: Kardex[] = [];
          kardexSnap.forEach((kd) => {
            const kData = kd.data() as any;
            kardexDocs.push({ ...kData, id: kData.id || kd.id });
          });
          await putMany('kardex', kardexDocs);
          infoExtra += ` y ${kardexDocs.length} registros de inventario en kardex`;
        }
      } catch (errKdx) {
        console.warn('[FirestoreSync] Advertencia al hidratar kardex:', errKdx);
      }
    }

    audit(
      'Descarga Cloud',
      'Configuración',
      `Colección ${coleccionNombre}: ${docs.length} registros recuperados desde Firestore${infoExtra}.`
    );

    return {
      ok: true,
      descargados: docs.length,
      mensaje: `${docs.length} registros descargados de Cloud Firestore${infoExtra} y sincronizados en el ERP.`,
    };
  } catch (error: any) {
    console.error(`[FirestoreSync] Error al leer ${coleccionNombre}:`, error);
    return {
      ok: false,
      descargados: 0,
      mensaje: `No se pudo descargar ${coleccionNombre} de Firestore: ${error.message || 'Permiso denegado'}.`,
    };
  }
}

/**
 * Analiza de forma exhaustiva los documentos en Firestore para los catálogos seleccionados,
 * clasificando los registros por origen (etiquetados CSV vs manuales) y verificando si están referenciados
 * en operaciones comerciales reales (ventas, compras, envíos y kardex operativo) para impedir su eliminación accidental.
 */
export async function obtenerResumenLoteCsvFirestore(catalogos: Entidad[]): Promise<ResumenLoteCsv> {
  const resumen: ResumenLoteCsv = {
    totalRemotos: 0,
    totalImportadosCsv: 0,
    totalHistoricosSinEtiqueta: 0,
    totalOtros: 0,
    totalBloqueados: 0,
    detallesBloqueo: [],
    porCatalogo: {
      almacenes: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      clientes: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      proveedores: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      productos: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      insumos: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      conductores: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
      vehiculos: { remotos: 0, importadosCsv: 0, historicosSinEtiqueta: 0, manualesUOtros: 0, bloqueados: 0, motivosBloqueo: [], lotes: [] },
    },
  };

  if (!firebaseEnabled || !db) return resumen;

  // Cargar operaciones comerciales para validación estricta de integridad relacional
  const ventasLocales = getAll<Venta>('ventas');
  const comprasLocales = getAll<Compra>('compras');
  let enviosLocales: EnvioDespacho[] = [];
  try {
    const rawEnv = localStorage.getItem('lincedindustry:envios');
    enviosLocales = rawEnv ? JSON.parse(rawEnv) : [];
    if (!Array.isArray(enviosLocales)) enviosLocales = [];
  } catch {
    enviosLocales = [];
  }
  const kardexLocal = getAll<Kardex>('kardex');

  // Intentar complementar con operaciones de Firestore si están disponibles
  let ventasRemotas: Venta[] = [];
  let comprasRemotas: Compra[] = [];
  let enviosRemotos: EnvioDespacho[] = [];
  let kardexRemoto: Kardex[] = [];

  try {
    const [vSnap, cSnap, eSnap, kSnap] = await Promise.allSettled([
      getDocs(collection(db, 'ventas')),
      getDocs(collection(db, 'compras')),
      getDocs(collection(db, 'envios')),
      getDocs(collection(db, 'kardex')),
    ]);

    if (vSnap.status === 'fulfilled') vSnap.value.forEach((d) => ventasRemotas.push(d.data() as Venta));
    if (cSnap.status === 'fulfilled') cSnap.value.forEach((d) => comprasRemotas.push(d.data() as Compra));
    if (eSnap.status === 'fulfilled') eSnap.value.forEach((d) => enviosRemotos.push(d.data() as EnvioDespacho));
    if (kSnap.status === 'fulfilled') kSnap.value.forEach((d) => kardexRemoto.push(d.data() as Kardex));
  } catch (err) {
    console.warn('[FirestoreSync] Consulta preventiva de transacciones parcial:', err);
  }

  const todasVentas = [...ventasLocales, ...ventasRemotas];
  const todasCompras = [...comprasLocales, ...comprasRemotas];
  const todosEnvios = [...enviosLocales, ...enviosRemotos];
  const todoKardexOperativo = [...kardexLocal, ...kardexRemoto].filter(
    (k) => k.documento !== 'IMPORT-CSV' && k.origenImportacion !== 'csv'
  );

  for (const cat of catalogos) {
    try {
      const snap = await getDocs(collection(db, cat));
      const detalle = resumen.porCatalogo[cat];
      const lotesSet = new Set<string>();

      snap.forEach((d) => {
        const item = d.data() as any;
        const id = item.id || d.id;
        detalle.remotos++;
        resumen.totalRemotos++;

        const esCsvConfirmado = item.origenImportacion === 'csv' || Boolean(item.loteImportacionId);
        const esPrefijoDeterminista =
          id.startsWith('ALM-') ||
          id.startsWith('CLI-') ||
          id.startsWith('PRV-') ||
          id.startsWith('PROD-') ||
          id.startsWith('INS-') ||
          id.startsWith('COND-') ||
          id.startsWith('VEH-');

        if (esCsvConfirmado) {
          detalle.importadosCsv++;
          resumen.totalImportadosCsv++;
          if (item.loteImportacionId) lotesSet.add(item.loteImportacionId);
        } else if (esPrefijoDeterminista) {
          detalle.historicosSinEtiqueta++;
          resumen.totalHistoricosSinEtiqueta++;
        } else {
          detalle.manualesUOtros++;
          resumen.totalOtros++;
        }

        // ==========================================
        // VALIDACIÓN DE REFERENCIAS EN OPERACIONES
        // ==========================================
        let estaEnUso = false;
        let motivoUso = '';

        if (cat === 'productos') {
          const ventaUso = todasVentas.find((v) => v.items?.some((it) => it.productoId === id));
          if (ventaUso) {
            estaEnUso = true;
            motivoUso = `Producto «${item.nombre || item.sku || id}» referenciado en la Venta ${ventaUso.numero || ventaUso.id}.`;
          }
          const kdxUso = todoKardexOperativo.find((k) => k.productoId === id);
          if (!estaEnUso && kdxUso) {
            estaEnUso = true;
            motivoUso = `Producto «${item.nombre || item.sku || id}» cuenta con movimientos reales de kardex (${kdxUso.documento}).`;
          }
        } else if (cat === 'clientes') {
          const ventaUso = todasVentas.find((v) => v.clienteId === id);
          if (ventaUso) {
            estaEnUso = true;
            motivoUso = `Cliente «${item.nombre || item.numDoc || id}» tiene ventas emitidas (${ventaUso.numero || ventaUso.id}).`;
          }
        } else if (cat === 'proveedores') {
          const compraUso = todasCompras.find((c) => c.proveedorId === id);
          if (compraUso) {
            estaEnUso = true;
            motivoUso = `Proveedor «${item.razonSocial || item.ruc || id}» tiene órdenes de compra asociadas (${compraUso.numero || compraUso.id}).`;
          }
        } else if (cat === 'almacenes') {
          const ventaUso = todasVentas.find((v) => v.almacenId === id);
          const compraUso = todasCompras.find((c) => c.almacenId === id);
          const kdxUso = todoKardexOperativo.find((k) => k.almacenId === id);
          if (ventaUso || compraUso || kdxUso) {
            estaEnUso = true;
            motivoUso = `Almacén «${item.nombre || id}» está vinculado a operaciones comerciales y movimientos de inventario activos.`;
          }
        } else if (cat === 'insumos') {
          const compraUso = todasCompras.find((c) => c.items?.some((it) => (it.insumoId || it.productoId) === id));
          if (compraUso) {
            estaEnUso = true;
            motivoUso = `Insumo «${item.nombre || item.sku || id}» utilizado en Compras (${compraUso.numero || compraUso.id}).`;
          }
          const kdxUso = todoKardexOperativo.find((k) => k.productoId === id);
          if (!estaEnUso && kdxUso) {
            estaEnUso = true;
            motivoUso = `Insumo «${item.nombre || item.sku || id}» cuenta con movimientos reales de kardex (${kdxUso.documento}).`;
          }
        } else if (cat === 'conductores') {
          const envioUso = todosEnvios.find((e) => e.conductorUid === (item.usuarioUid || id) || e.conductorNombre === `${item.nombres} ${item.apellidos}`);
          if (envioUso) {
            estaEnUso = true;
            motivoUso = `Conductor «${item.nombres} ${item.apellidos}» figura como responsable de despachos logísticos (${envioUso.id}).`;
          }
        } else if (cat === 'vehiculos') {
          const envioUso = todosEnvios.find((e) => e.vehiculoId === id || e.vehiculoPlaca === item.placa);
          if (envioUso) {
            estaEnUso = true;
            motivoUso = `Vehículo «${item.placa || item.codigo || id}» asignado en rutas o despachos de transporte (${envioUso.id}).`;
          }
        }

        if (estaEnUso) {
          detalle.bloqueados++;
          resumen.totalBloqueados++;
          detalle.motivosBloqueo.push(motivoUso);
          resumen.detallesBloqueo.push(motivoUso);
        }
      });

      detalle.lotes = Array.from(lotesSet);
    } catch (errCat: any) {
      console.warn(`[FirestoreSync] Error al analizar ${cat}:`, errCat);
    }
  }

  return resumen;
}

/**
 * Ejecuta el borrado por lotes de los registros importados por CSV en Cloud Firestore,
 * eliminando de forma consistente los documentos principales, relaciones de insumos e inventario inicial en kardex,
 * y manteniendo intactos los registros manuales, operaciones comerciales y perfiles de usuarios.
 */
export async function eliminarLoteCsvFirestore(
  catalogos: Entidad[],
  opciones?: {
    incluirHistoricosSinEtiqueta?: boolean;
  }
): Promise<{ ok: boolean; eliminados: number; mensaje: string; desglose: Record<string, number> }> {
  if (!firebaseEnabled || !db) {
    return { ok: false, eliminados: 0, mensaje: 'Firebase no está configurado.', desglose: {} };
  }

  const usuarioActual = auth?.currentUser;
  if (!usuarioActual) {
    return {
      ok: false,
      eliminados: 0,
      mensaje: 'Acceso denegado: Se requiere una sesión activa como Administrador en Firebase Authentication.',
      desglose: {},
    };
  }

  // Análisis previo de seguridad e integridad relacional
  const analisis = await obtenerResumenLoteCsvFirestore(catalogos);
  if (analisis.totalBloqueados > 0) {
    return {
      ok: false,
      eliminados: 0,
      mensaje: `Operación cancelada por seguridad: Se encontraron ${analisis.totalBloqueados} registro(s) vinculados a operaciones comerciales reales (ventas, compras, envíos o kardex). Detalle: ${analisis.detallesBloqueo[0]}`,
      desglose: {},
    };
  }

  const incluirHistoricos = Boolean(opciones?.incluirHistoricosSinEtiqueta);
  const CHUNK_SIZE = 400;
  const desglose: Record<string, number> = {};
  let totalEliminadosGlobal = 0;
  const ahora = new Date().toISOString();
  const adminEmail = usuarioActual.email || usuarioActual.uid;

  for (const cat of catalogos) {
    desglose[cat] = 0;
    try {
      const snap = await getDocs(collection(db, cat));
      const docsABorrar: { id: string; ref: any }[] = [];

      snap.forEach((d) => {
        const item = d.data() as any;
        const id = item.id || d.id;
        const esCsvConfirmado = item.origenImportacion === 'csv' || Boolean(item.loteImportacionId);
        const esHistoricoDeterminista =
          incluirHistoricos &&
          (id.startsWith('ALM-') ||
            id.startsWith('CLI-') ||
            id.startsWith('PRV-') ||
            id.startsWith('PROD-') ||
            id.startsWith('INS-') ||
            id.startsWith('COND-') ||
            id.startsWith('VEH-'));

        if (esCsvConfirmado || esHistoricoDeterminista) {
          docsABorrar.push({ id, ref: d.ref });
        }
      });

      if (docsABorrar.length > 0) {
        for (let i = 0; i < docsABorrar.length; i += CHUNK_SIZE) {
          const lote = writeBatch(db);
          const bloque = docsABorrar.slice(i, i + CHUNK_SIZE);
          for (const item of bloque) {
            lote.delete(item.ref);
          }
          await lote.commit();
        }
        desglose[cat] = docsABorrar.length;
        totalEliminadosGlobal += docsABorrar.length;

        // Limpieza reactiva correspondiente en localStorage
        for (const item of docsABorrar) {
          remove(cat as any, item.id);
        }
      }

      // ==========================================
      // LIMPIEZA CONSISTENTE DE INVENTARIO INICIAL EN KARDEX
      // ==========================================
      if (cat === 'productos') {
        try {
          const kdxSnap = await getDocs(collection(db, 'kardex'));
          const kdxABorrar: any[] = [];
          kdxSnap.forEach((kd) => {
            const kData = kd.data() as any;
            if (kData.documento === 'IMPORT-CSV' || kData.origenImportacion === 'csv') {
              kdxABorrar.push({ id: kd.id, ref: kd.ref });
            }
          });
          if (kdxABorrar.length > 0) {
            for (let i = 0; i < kdxABorrar.length; i += CHUNK_SIZE) {
              const lote = writeBatch(db);
              const bloque = kdxABorrar.slice(i, i + CHUNK_SIZE);
              for (const k of bloque) {
                lote.delete(k.ref);
              }
              await lote.commit();
            }
            desglose['kardex_inicial'] = kdxABorrar.length;
            totalEliminadosGlobal += kdxABorrar.length;

            // Limpiar en kardex local
            for (const k of kdxABorrar) {
              remove('kardex', k.id);
            }
          }
        } catch (errKdx) {
          console.warn('[FirestoreSync] Advertencia al depurar kardex importado:', errKdx);
        }
      }

      // ==========================================
      // LIMPIEZA CONSISTENTE DE RELACIONES INSUMO-PROVEEDOR
      // ==========================================
      if (cat === 'insumos') {
        try {
          const relSnap = await getDocs(collection(db, 'insumo_proveedores'));
          const relsABorrar: any[] = [];
          relSnap.forEach((rd) => {
            const rData = rd.data() as any;
            if (rData.origenImportacion === 'csv' || Boolean(rData.loteImportacionId)) {
              relsABorrar.push({ id: rd.id, ref: rd.ref });
            }
          });
          if (relsABorrar.length > 0) {
            for (let i = 0; i < relsABorrar.length; i += CHUNK_SIZE) {
              const lote = writeBatch(db);
              const bloque = relsABorrar.slice(i, i + CHUNK_SIZE);
              for (const r of bloque) {
                lote.delete(r.ref);
              }
              await lote.commit();
            }
            desglose['insumo_proveedores'] = relsABorrar.length;
            totalEliminadosGlobal += relsABorrar.length;

            for (const r of relsABorrar) {
              remove('insumo_proveedores', r.id);
            }
          }
        } catch (errRel) {
          console.warn('[FirestoreSync] Advertencia al depurar insumo_proveedores:', errRel);
        }
      }
    } catch (errCat: any) {
      console.error(`[FirestoreSync] Error al eliminar documentos de ${cat}:`, errCat);
    }
  }

  // Registrar auditoría de la eliminación masiva en local y en Firestore
  audit(
    'Eliminación Lote CSV',
    'Configuración',
    `Se eliminaron ${totalEliminadosGlobal} registros CSV de Cloud Firestore por el administrador ${adminEmail}.`
  );

  try {
    const auditRef = doc(collection(db, 'auditoria_importaciones'));
    const batchAudit = writeBatch(db);
    batchAudit.set(auditRef, {
      id: auditRef.id,
      fecha: ahora,
      adminUid: usuarioActual.uid,
      adminEmail,
      accion: 'eliminacion_lote_csv',
      catalogos,
      totalEliminados: totalEliminadosGlobal,
      desglose,
    });
    await batchAudit.commit();
  } catch (errAudit) {
    console.warn('[FirestoreSync] No se pudo guardar auditoria de eliminación en Firestore:', errAudit);
  }

  return {
    ok: true,
    eliminados: totalEliminadosGlobal,
    mensaje: `Se eliminaron exitosamente ${totalEliminadosGlobal} registros importados por CSV de Cloud Firestore y del ERP local.`,
    desglose,
  };
}

/**
 * Hidrata de forma segura los catálogos principales desde Cloud Firestore hacia el almacenamiento local.
 */
export async function hidratarTodosLosCatalogos(): Promise<void> {
  if (!firebaseEnabled || !db || !auth?.currentUser) return;
  try {
    await Promise.allSettled([
      hidratarDesdeFirestore('clientes', 'clientes'),
      hidratarDesdeFirestore('almacenes', 'almacenes'),
      hidratarDesdeFirestore('proveedores', 'proveedores'),
      hidratarDesdeFirestore('productos', 'productos'),
      hidratarDesdeFirestore('insumos', 'insumos'),
      hidratarDesdeFirestore('conductores', 'conductores'),
      hidratarDesdeFirestore('vehiculos', 'vehiculos'),
    ]);
  } catch (err) {
    console.warn('[FirestoreSync] Advertencia en hidratación global:', err);
  }
}
