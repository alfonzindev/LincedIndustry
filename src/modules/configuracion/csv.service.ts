import Papa from 'papaparse';
import { audit, getAll, putMany, uid } from '../../core/store';
import type { Almacen, Cliente, Conductor, Insumo, InsumoProveedor, Kardex, Producto, Proveedor, TipoVehiculo, Vehiculo } from '../../core/types';
import { esConceptoServicio } from '../compras/compras.service';
import { generarIdEstable, sincronizarConFirestore, type SyncResult, type Entidad } from '../../core/firestore-sync.service';
import { nowIso } from '../../core/format';

export type { Entidad };

export const SPECS: Record<
  Entidad,
  { label: string; paso: number; headers: string[]; ejemplo: string; ayuda: string }
> = {
  almacenes: {
    label: 'Almacenes',
    paso: 1,
    headers: ['nombre', 'ubicacion'],
    ejemplo: 'Planta LincedIndustry,Ate Lima - zona de producción',
    ayuda: 'Impórtalos primero: el stock inicial de los productos se asigna a un almacén.',
  },
  clientes: {
    label: 'Clientes',
    paso: 2,
    headers: ['tipo_doc', 'num_doc', 'nombre', 'email', 'telefono', 'direccion', 'limite_credito'],
    ejemplo: 'DNI,45871236,Juan Pérez,juan@mail.com,987654321,Av. Lima 123,0',
    ayuda: 'tipo_doc: DNI, RUC o CE. Se actualiza si el documento ya existe.',
  },
  proveedores: {
    label: 'Proveedores',
    paso: 3,
    headers: ['ruc', 'razon_social', 'contacto', 'email', 'telefono', 'direccion'],
    ejemplo: '20512345678,Distribuidora Andina S.A.C.,María Soto,ventas@andina.pe,014445566,Av. Industrial 456',
    ayuda: 'RUC de 11 dígitos. Se actualiza si el RUC ya existe.',
  },
  productos: {
    label: 'Productos terminados (Bebidas)',
    paso: 4,
    headers: ['sku', 'nombre', 'categoria', 'unidad', 'costo', 'precio', 'stock_min', 'stock_inicial', 'almacen'],
    ejemplo: 'AGU-001,Agua sin gas Linced Aqua 625 ml,Agua embotellada,BOT,0.48,1.50,180,2400,Planta y Almacén Central',
    ayuda: 'Catálogo de bebidas comerciales terminadas para el módulo de Ventas. stock_inicial genera entrada inicial en kardex.',
  },
  insumos: {
    label: 'Productos de proveedores (Insumos)',
    paso: 5,
    headers: ['sku_insumo', 'nombre', 'categoria', 'unidad', 'costo_unitario', 'stock_minimo', 'proveedor_ruc', 'proveedor_razon_social'],
    ejemplo: 'INS-PET-500,Botellas PET 500 ml cristal,Envases y tapas,UND,0.18,5000,20601478529,Envases y Tapas del Perú S.A.C.',
    ayuda: 'Insumos y materiales para Compras asociados a proveedores por RUC. Un insumo puede tener varios proveedores con costos distintos.',
  },
  conductores: {
    label: 'Conductores de transporte',
    paso: 6,
    headers: [
      'codigo_conductor',
      'nombres',
      'apellidos',
      'tipo_documento',
      'numero_documento',
      'telefono',
      'correo',
      'licencia_conducir',
      'categoria_licencia',
      'fecha_vencimiento_licencia',
      'estado',
      'observaciones',
    ],
    ejemplo:
      'CON-001,Carlos Alberto,Ramirez Soto,DNI,70000001,900100101,carlos.ramirez.demo@example.com,Q70000001,A-IIb,2027-12-31,activo,Datos ficticios de demostracion; vincular cuenta real si corresponde',
    ayuda:
      'Catálogo de conductores de la flota. Se actualiza si el código o documento ya existe. No crea cuentas de usuario automáticamente.',
  },
  vehiculos: {
    label: 'Vehículos de transporte',
    paso: 7,
    headers: [
      'codigo_vehiculo',
      'placa',
      'marca',
      'modelo',
      'anio',
      'tipo_vehiculo',
      'capacidad_kg',
      'capacidad_m3',
      'estado',
      'observaciones',
    ],
    ejemplo:
      'VEH-001,DEMO-01,Hino,300,2023,Camion de reparto,3500,18,disponible,Datos ficticios; reemplazar por datos reales',
    ayuda:
      'Catálogo de unidades vehiculares de flota para distribución y simulador vial. Se actualiza si la placa o código ya existe.',
  },
};

export const norm = (h: string) =>
  h.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_');

export const n = (v: string | undefined) => {
  const x = parseFloat((v ?? '').replace(',', '.'));
  return isNaN(x) ? 0 : x;
};

export const s = (v: string | undefined) => (v ?? '').trim();

export const plantilla = (e: Entidad) =>
  '\uFEFF' + SPECS[e].headers.join(',') + '\n' + SPECS[e].ejemplo + '\n';

export function leerCsv(file: File): Promise<Record<string, string>[]> {
  return new Promise((res, rej) =>
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: norm,
      encoding: 'UTF-8',
      complete: (r) => res(r.data),
      error: (err) => rej(err),
    })
  );
}

export interface FilaPreview {
  indice: number;
  datos: Record<string, string>;
  estado: 'nuevo' | 'actualizado' | 'error';
  errorDetalle?: string;
}

export type DestinoImportacion = 'local' | 'firestore';

export interface Resultado {
  nuevos: number;
  actualizados: number;
  errores: string[];
  filasPreview: FilaPreview[];
  columnas: string[];
  destino: DestinoImportacion;
  setDestino: (d: DestinoImportacion) => void;
  commit: (destinoOverride?: DestinoImportacion) => Promise<SyncResult>;
}

export function descargarCsv(nombre: string, contenido: string) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + contenido], { type: 'text/csv;charset=utf-8' }));
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 800);
}

export function preparar(
  e: Entidad,
  filas: Record<string, string>[],
  destinoInicial: DestinoImportacion = 'firestore'
): Resultado {
  let destinoActual: DestinoImportacion = destinoInicial;
  const errores: string[] = [];
  const filasPreview: FilaPreview[] = [];
  const columnas = filas[0] ? Object.keys(filas[0]) : SPECS[e].headers;

  const setDestino = (d: DestinoImportacion) => {
    destinoActual = d;
  };

  if (filas.length === 0) {
    errores.push('El archivo seleccionado está vacío.');
    return {
      nuevos: 0,
      actualizados: 0,
      errores,
      filasPreview: [],
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async () => ({
        ok: true,
        enNube: false,
        total: 0,
        mensaje: 'Sin registros para procesar.',
      }),
    };
  }

  const loteId = uid();
  const fechaLote = nowIso();

  // --- 1. ALMACENES ---
  if (e === 'almacenes') {
    const existentes = getAll<Almacen>('almacenes');
    const mapaExistentes = new Map(existentes.map((x) => [x.nombre.toLowerCase(), x]));
    const listos: Almacen[] = [];
    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const nombre = s(r.nombre);
      const ubicacion = s(r.ubicacion);
      if (!nombre) {
        const msg = `Fila ${i + 2}: falta el nombre del almacén.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      const prev = mapaExistentes.get(nombre.toLowerCase());
      if (prev) {
        actualizados++;
        const almRow: Almacen = {
          id: prev.id,
          nombre,
          ubicacion: ubicacion || (prev.ubicacion ?? ''),
          origenImportacion: 'csv',
          loteImportacionId: loteId,
          fechaImportacion: fechaLote,
          catalogo: 'almacenes',
        };
        const prevLat = (prev as any).lat ?? prev.coordenadas?.lat;
        const prevLng = (prev as any).lng ?? prev.coordenadas?.lng;
        if (typeof prevLat === 'number' && typeof prevLng === 'number' && !isNaN(prevLat) && !isNaN(prevLng)) {
          almRow.lat = prevLat;
          almRow.lng = prevLng;
          almRow.coordenadas = { lat: prevLat, lng: prevLng };
          almRow.estadoGeoloc = 'geolocalizado';
        } else {
          almRow.estadoGeoloc = prev.estadoGeoloc ?? 'pendiente_geolocalizacion';
        }
        listos.push(almRow);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        nuevos++;
        const nuevo: Almacen = {
          id: generarIdEstable('almacenes', nombre),
          nombre,
          ubicacion,
          estadoGeoloc: 'pendiente_geolocalizacion',
          origenImportacion: 'csv',
          loteImportacionId: loteId,
          fechaImportacion: fechaLote,
          catalogo: 'almacenes',
        };
        mapaExistentes.set(nombre.toLowerCase(), nuevo);
        listos.push(nuevo);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
      }
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        if (d === 'firestore') {
          const resSync = await sincronizarConFirestore('almacenes', listos, { loteId, catalogo: 'almacenes' });
          if (!resSync.ok) throw new Error(resSync.mensaje);
          await putMany('almacenes', listos);
          audit('Importación CSV (Cloud)', 'Configuración', `Almacenes: ${listos.length} guardados en Firestore y localStorage.`);
          return resSync;
        } else {
          await putMany('almacenes', listos);
          audit('Importación CSV (Local)', 'Configuración', `Almacenes: ${listos.length} guardados exclusivamente en localStorage.`);
          return {
            ok: true,
            enNube: false,
            total: listos.length,
            mensaje: `${listos.length} almacenes guardados exclusivamente en almacenamiento local (sin modificar Firestore).`,
          };
        }
      },
    };
  }

  // --- 2. CLIENTES ---
  if (e === 'clientes') {
    const existentes = getAll<Cliente>('clientes');
    const mapaExistentes = new Map(existentes.map((x) => [x.numDoc, x]));
    existentes.forEach((x) => mapaExistentes.set(x.id, x));
    const listos: Cliente[] = [];
    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const tipo = s(r.tipo_doc).toUpperCase() as Cliente['tipoDoc'];
      const numDoc = s(r.num_doc);
      const nombre = s(r.nombre);

      if (!['DNI', 'RUC', 'CE'].includes(tipo)) {
        const msg = `Fila ${i + 2}: tipo_doc debe ser DNI, RUC o CE.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      if (!numDoc || !nombre) {
        const msg = `Fila ${i + 2}: faltan número de documento o nombre del cliente.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const idDeterminista = generarIdEstable('clientes', `${tipo}_${numDoc}`);
      const prev = mapaExistentes.get(numDoc) || mapaExistentes.get(idDeterminista);

      const emailCsv = s(r.email);
      const telCsv = s(r.telefono);
      const dirCsv = s(r.direccion);
      const limCsv = n(r.limite_credito);

      const clienteRow: Cliente = {
        id: prev?.id ?? idDeterminista,
        tipoDoc: tipo,
        numDoc,
        nombre,
        email: emailCsv || (prev?.email ?? ''),
        telefono: telCsv || (prev?.telefono ?? ''),
        direccion: dirCsv || (prev?.direccion ?? ''),
        limiteCredito: limCsv > 0 ? limCsv : (prev?.limiteCredito ?? 0),
        origenImportacion: 'csv',
        loteImportacionId: loteId,
        fechaImportacion: fechaLote,
        catalogo: 'clientes',
      };

      const prevLat = (prev as any)?.lat ?? prev?.coordenadas?.lat;
      const prevLng = (prev as any)?.lng ?? prev?.coordenadas?.lng;
      if (typeof prevLat === 'number' && typeof prevLng === 'number' && !isNaN(prevLat) && !isNaN(prevLng)) {
        clienteRow.lat = prevLat;
        clienteRow.lng = prevLng;
        clienteRow.coordenadas = { lat: prevLat, lng: prevLng };
        clienteRow.estadoGeoloc = 'geolocalizado';
      } else {
        clienteRow.estadoGeoloc = prev?.estadoGeoloc ?? 'pendiente_geolocalizacion';
      }

      if (prev) {
        actualizados++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        nuevos++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
      }
      mapaExistentes.set(numDoc, clienteRow);
      mapaExistentes.set(clienteRow.id, clienteRow);
      listos.push(clienteRow);
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        if (d === 'firestore') {
          const resSync = await sincronizarConFirestore('clientes', listos, { loteId, catalogo: 'clientes' });
          if (!resSync.ok) throw new Error(resSync.mensaje);
          await putMany('clientes', listos);
          audit('Importación CSV (Cloud)', 'Configuración', `Clientes: ${listos.length} guardados en Firestore y localStorage.`);
          return resSync;
        } else {
          await putMany('clientes', listos);
          audit('Importación CSV (Local)', 'Configuración', `Clientes: ${listos.length} guardados exclusivamente en localStorage.`);
          return {
            ok: true,
            enNube: false,
            total: listos.length,
            mensaje: `${listos.length} clientes guardados exclusivamente en almacenamiento local (sin modificar Firestore).`,
          };
        }
      },
    };
  }

  // --- 3. PROVEEDORES ---
  if (e === 'proveedores') {
    const existentes = getAll<Proveedor>('proveedores');
    const mapaExistentes = new Map(existentes.map((x) => [x.ruc, x]));
    const listos: Proveedor[] = [];
    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const ruc = s(r.ruc);
      const razonSocial = s(r.razon_social);

      if (!/^\d{11}$/.test(ruc)) {
        const msg = `Fila ${i + 2}: el RUC debe tener exactamente 11 dígitos (${ruc || 'vacío'}).`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      if (!razonSocial) {
        const msg = `Fila ${i + 2}: falta la razón social del proveedor.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const prev = mapaExistentes.get(ruc);
      const provRow: Proveedor = {
        id: prev?.id ?? generarIdEstable('proveedores', ruc),
        ruc,
        razonSocial,
        contacto: s(r.contacto),
        email: s(r.email),
        telefono: s(r.telefono),
        direccion: s(r.direccion),
        origenImportacion: 'csv',
        loteImportacionId: loteId,
        fechaImportacion: fechaLote,
        catalogo: 'proveedores',
      };

      if (prev) {
        actualizados++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        nuevos++;
        mapaExistentes.set(ruc, provRow);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
      }
      listos.push(provRow);
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        if (d === 'firestore') {
          const resSync = await sincronizarConFirestore('proveedores', listos, { loteId, catalogo: 'proveedores' });
          if (!resSync.ok) throw new Error(resSync.mensaje);
          await putMany('proveedores', listos);
          audit('Importación CSV (Cloud)', 'Configuración', `Proveedores: ${listos.length} guardados en Firestore y localStorage.`);
          return resSync;
        } else {
          await putMany('proveedores', listos);
          audit('Importación CSV (Local)', 'Configuración', `Proveedores: ${listos.length} guardados exclusivamente en localStorage.`);
          return {
            ok: true,
            enNube: false,
            total: listos.length,
            mensaje: `${listos.length} proveedores guardados exclusivamente en almacenamiento local (sin modificar Firestore).`,
          };
        }
      },
    };
  }

  // --- 4. PRODUCTOS TERMINADOS (BEBIDAS) ---
  if (e === 'productos') {
    const almacenes = getAll<Almacen>('almacenes');
    const existentes = getAll<Producto>('productos');
    const mapaExistentes = new Map(existentes.map((x) => [x.sku.toLowerCase(), x]));
    const listos: (Producto & { _stock: number; _alm: string })[] = [];
    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const sku = s(r.sku);
      const nombre = s(r.nombre);

      if (!sku || !nombre) {
        const msg = `Fila ${i + 2}: faltan SKU o nombre del producto terminado.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const stock = n(r.stock_inicial);
      const alm = almacenes.find((a) => a.nombre.toLowerCase() === s(r.almacen).toLowerCase()) ?? almacenes[0];

      if (stock > 0 && !alm) {
        const msg = `Fila ${i + 2}: se especificó stock_inicial pero no existen almacenes registrados. Importa primero los almacenes.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const prev = mapaExistentes.get(sku.toLowerCase());
      const prodRow: Producto = {
        id: prev?.id ?? generarIdEstable('productos', sku),
        sku,
        nombre,
        categoria: s(r.categoria) || 'Bebidas',
        unidad: s(r.unidad) || 'BOT',
        costo: n(r.costo),
        precio: n(r.precio),
        stockMin: n(r.stock_min),
        origenImportacion: 'csv',
        loteImportacionId: loteId,
        fechaImportacion: fechaLote,
        catalogo: 'productos',
      };

      if (prev) {
        actualizados++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        nuevos++;
        mapaExistentes.set(sku.toLowerCase(), prodRow);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
      }

      listos.push({ ...prodRow, _stock: stock, _alm: alm?.id ?? '' });
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        const kxExistente = getAll<Kardex>('kardex');
        const productosFinales = listos.map(({ _stock, _alm, ...p }) => p);

        // Generar movimientos de kardex iniciales garantizando trazabilidad y saldo
        const nuevosKardex: Kardex[] = [];
        listos.forEach((p) => {
          if (p._stock > 0 && p._alm) {
            // Evitar duplicar inventario inicial si ya existe un movimiento inicial para este producto en ese almacén
            const yaTieneInicial = kxExistente.some(
              (k) => k.productoId === p.id && k.almacenId === p._alm && k.motivo === 'Inventario inicial'
            );
            if (!yaTieneInicial) {
              nuevosKardex.push({
                id: uid(),
                fecha: fechaLote,
                productoId: p.id,
                almacenId: p._alm,
                tipo: 'entrada',
                motivo: 'Inventario inicial',
                documento: 'IMPORT-CSV',
                cantidad: p._stock,
                costo: p.costo,
                saldo: p._stock,
                origenImportacion: 'csv',
                loteImportacionId: loteId,
                fechaImportacion: fechaLote,
                catalogo: 'kardex',
              });
            }
          }
        });

        if (d === 'firestore') {
          // 1. Guardar productos en Firestore
          const resSyncProd = await sincronizarConFirestore('productos', productosFinales, { loteId, catalogo: 'productos' });
          if (!resSyncProd.ok) throw new Error(resSyncProd.mensaje);

          // 2. Guardar kardex inicial en Firestore para consistencia de stock en todos los dispositivos
          if (nuevosKardex.length > 0) {
            const resSyncKdx = await sincronizarConFirestore('kardex', nuevosKardex, { loteId, catalogo: 'kardex' });
            if (!resSyncKdx.ok) {
              console.warn('[csv.service] Advertencia al sincronizar kardex en Firestore:', resSyncKdx.mensaje);
            }
          }

          // 3. Persistir en localStorage
          await putMany('productos', productosFinales);
          if (nuevosKardex.length > 0) {
            await putMany('kardex', nuevosKardex);
          }

          audit(
            'Importación CSV (Cloud)',
            'Configuración',
            `Productos terminados: ${productosFinales.length} productos y ${nuevosKardex.length} entradas de kardex sincronizados en Firestore.`
          );

          return {
            ok: true,
            enNube: true,
            total: productosFinales.length,
            mensaje: `${productosFinales.length} productos y ${nuevosKardex.length} registros de inventario inicial guardados en Cloud Firestore y sincronizados localmente.`,
          };
        } else {
          // Guardar exclusivamente en almacenamiento local
          await putMany('productos', productosFinales);
          if (nuevosKardex.length > 0) {
            await putMany('kardex', nuevosKardex);
          }

          audit(
            'Importación CSV (Local)',
            'Configuración',
            `Productos terminados: ${productosFinales.length} productos y ${nuevosKardex.length} entradas de kardex guardados exclusivamente en localStorage.`
          );

          return {
            ok: true,
            enNube: false,
            total: productosFinales.length,
            mensaje: `${productosFinales.length} productos y ${nuevosKardex.length} entradas de kardex inicial persistidos exclusivamente en almacenamiento local.`,
          };
        }
      },
    };
  }

  // --- 5. PRODUCTOS DE PROVEEDORES (INSUMOS / MATERIALES) ---
  if (e === 'insumos') {
    const proveedoresActuales = getAll<Proveedor>('proveedores');
    const insumosExistentes = getAll<Insumo>('insumos');
    const relacionesExistentes = getAll<InsumoProveedor>('insumo_proveedores');

    const insumosMap = new Map<string, Insumo>(insumosExistentes.map((x) => [x.sku.toLowerCase(), x]));
    const relacionesMap = new Map<string, InsumoProveedor>(
      relacionesExistentes.map((r) => [`${r.insumoId}::${r.proveedorId}`, r])
    );

    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const sku = s(r.sku_insumo || r.sku);
      const nombre = s(r.nombre);
      const categoria = s(r.categoria) || 'Insumos';
      const unidad = s(r.unidad) || 'UND';
      const ruc = s(r.proveedor_ruc || r.ruc);
      const costo = n(r.costo_unitario || r.costo);
      const stockMin = n(r.stock_minimo || r.stock_min);

      if (!sku) {
        const msg = `Fila ${i + 2}: falta sku_insumo.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      if (!nombre) {
        const msg = `Fila ${i + 2}: falta nombre del insumo.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      if (!/^\d{11}$/.test(ruc)) {
        const msg = `Fila ${i + 2}: el RUC del proveedor debe tener 11 dígitos (${ruc || 'vacío'}).`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const prov = proveedoresActuales.find((p) => p.ruc === ruc);
      if (!prov) {
        const msg = `Fila ${i + 2}: el proveedor con RUC ${ruc} (${s(r.proveedor_razon_social) || 'desconocido'}) no está registrado en el sistema. Registra o importa primero los proveedores.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      if (costo < 0) {
        const msg = `Fila ${i + 2}: el costo unitario no puede ser negativo.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }
      if (stockMin < 0) {
        const msg = `Fila ${i + 2}: el stock mínimo no puede ser negativo.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      let insumo = insumosMap.get(sku.toLowerCase());
      let esInsumoNuevo = false;
      if (!insumo) {
        insumo = {
          id: generarIdEstable('insumos', sku),
          sku,
          nombre,
          categoria,
          unidad,
          stockMin,
          esServicio: esConceptoServicio(categoria, unidad, nombre),
          costoReferencial: costo,
          proveedorPrincipalId: prov.id,
          proveedorPrincipalRuc: prov.ruc,
          proveedorPrincipalNombre: prov.razonSocial,
          origenImportacion: 'csv',
          loteImportacionId: loteId,
          fechaImportacion: fechaLote,
          catalogo: 'insumos',
        };
        insumosMap.set(sku.toLowerCase(), insumo);
        esInsumoNuevo = true;
      } else {
        insumo.nombre = nombre;
        insumo.categoria = categoria;
        insumo.unidad = unidad;
        insumo.stockMin = stockMin;
        insumo.esServicio = esConceptoServicio(categoria, unidad, nombre);
        insumo.costoReferencial = costo > 0 ? costo : (insumo.costoReferencial ?? costo);
        insumo.proveedorPrincipalId = prov.id;
        insumo.proveedorPrincipalRuc = prov.ruc;
        insumo.proveedorPrincipalNombre = prov.razonSocial;
        insumo.origenImportacion = 'csv';
        insumo.loteImportacionId = loteId;
        insumo.fechaImportacion = fechaLote;
        insumo.catalogo = 'insumos';
      }

      const relKey = `${insumo.id}::${prov.id}`;
      const relExistente = relacionesMap.get(relKey);

      if (relExistente) {
        relExistente.costoUnitario = costo;
        relExistente.origenImportacion = 'csv';
        relExistente.loteImportacionId = loteId;
        relExistente.fechaImportacion = fechaLote;
        relExistente.catalogo = 'insumo_proveedores';
        actualizados++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        const nuevaRel: InsumoProveedor = {
          id: uid(),
          insumoId: insumo.id,
          proveedorId: prov.id,
          costoUnitario: costo,
          origenImportacion: 'csv',
          loteImportacionId: loteId,
          fechaImportacion: fechaLote,
          catalogo: 'insumo_proveedores',
        };
        relacionesMap.set(relKey, nuevaRel);
        nuevos++;
        filasPreview.push({
          indice: i + 1,
          datos: r,
          estado: esInsumoNuevo ? 'nuevo' : 'actualizado',
        });
      }
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        const finalInsumos = Array.from(insumosMap.values());
        const finalRelaciones = Array.from(relacionesMap.values());

        if (d === 'firestore') {
          // 1. Guardar insumos en Firestore
          const resSyncInsumos = await sincronizarConFirestore('insumos', finalInsumos, { loteId, catalogo: 'insumos' });
          if (!resSyncInsumos.ok) throw new Error(resSyncInsumos.mensaje);

          // 2. Guardar relaciones comerciales con costos de proveedores en Firestore
          const resSyncRels = await sincronizarConFirestore('insumo_proveedores', finalRelaciones, { loteId, catalogo: 'insumo_proveedores' });
          if (!resSyncRels.ok) throw new Error(resSyncRels.mensaje);

          // 3. Persistir en localStorage
          await putMany('insumos', finalInsumos);
          await putMany('insumo_proveedores', finalRelaciones);

          audit(
            'Importación CSV (Cloud)',
            'Configuración',
            `Insumos de proveedores: ${finalInsumos.length} insumos y ${finalRelaciones.length} relaciones comerciales sincronizados en Firestore.`
          );

          return {
            ok: true,
            enNube: true,
            total: finalInsumos.length,
            mensaje: `${finalInsumos.length} insumos y ${finalRelaciones.length} relaciones comerciales de costos guardados exitosamente en Cloud Firestore.`,
          };
        } else {
          // Guardar exclusivamente en almacenamiento local
          await putMany('insumos', finalInsumos);
          await putMany('insumo_proveedores', finalRelaciones);

          audit(
            'Importación CSV (Local)',
            'Configuración',
            `Insumos de proveedores: ${finalInsumos.length} insumos y ${finalRelaciones.length} relaciones guardados exclusivamente en localStorage.`
          );

          return {
            ok: true,
            enNube: false,
            total: finalInsumos.length,
            mensaje: `${finalInsumos.length} insumos y ${finalRelaciones.length} relaciones guardados exclusivamente en almacenamiento local.`,
          };
        }
      },
    };
  }

  // --- 6. CONDUCTORES DE TRANSPORTE ---
  if (e === 'conductores') {
    const existentes = getAll<Conductor>('conductores');
    const mapaCodigo = new Map(existentes.map((c) => [(c.codigo || '').toLowerCase(), c]));
    const mapaDoc = new Map(existentes.map((c) => [c.numeroDocumento, c]));
    const listos: Conductor[] = [];
    let nuevos = 0;
    let actualizados = 0;

    filas.forEach((r, i) => {
      const codigo = s(r.codigo_conductor) || s(r.codigo);
      const nombres = s(r.nombres);
      const apellidos = s(r.apellidos);
      const numDoc = s(r.numero_documento) || s(r.num_doc);
      const licencia = s(r.licencia_conducir) || s(r.licencia);

      if (!codigo || !nombres || !apellidos || !numDoc) {
        const msg = `Fila ${i + 2}: faltan código (${codigo || 'vacío'}), nombres o número de documento.`;
        errores.push(msg);
        filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
        return;
      }

      const prev = mapaCodigo.get(codigo.toLowerCase()) || mapaDoc.get(numDoc);
      const conductorRow: Conductor = {
        id: prev?.id || generarIdEstable('conductores', codigo),
        codigo,
        nombres,
        apellidos,
        tipoDocumento: s(r.tipo_documento) || prev?.tipoDocumento || 'DNI',
        numeroDocumento: numDoc,
        telefono: s(r.telefono) || prev?.telefono || '',
        correo: s(r.correo) || s(r.email) || prev?.correo || '',
        licenciaConducir: licencia || prev?.licenciaConducir || '',
        categoriaLicencia: s(r.categoria_licencia) || prev?.categoriaLicencia || 'A-IIb',
        fechaVencimientoLicencia: s(r.fecha_vencimiento_licencia) || prev?.fechaVencimientoLicencia || '',
        estado: s(r.estado).toLowerCase() === 'inactivo' ? 'inactivo' : 'activo',
        observaciones: s(r.observaciones) || prev?.observaciones || '',
        usuarioUid: prev?.usuarioUid,
        usuarioEmail: prev?.usuarioEmail,
        esDemo: true,
        origenImportacion: 'csv',
        loteImportacionId: loteId,
        fechaImportacion: fechaLote,
        catalogo: 'conductores',
      };

      if (prev) {
        actualizados++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
      } else {
        nuevos++;
        filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
      }

      mapaCodigo.set(codigo.toLowerCase(), conductorRow);
      mapaDoc.set(numDoc, conductorRow);
      listos.push(conductorRow);
    });

    return {
      nuevos,
      actualizados,
      errores,
      filasPreview,
      columnas,
      destino: destinoActual,
      setDestino,
      commit: async (destOverride) => {
        const d = destOverride ?? destinoActual;
        if (d === 'firestore') {
          const resSync = await sincronizarConFirestore('conductores', listos, { loteId, catalogo: 'conductores' });
          if (!resSync.ok) throw new Error(resSync.mensaje);
          await putMany('conductores', listos);
          audit('Importación CSV (Cloud)', 'Configuración', `Conductores: ${listos.length} guardados en Firestore y localStorage.`);
          return resSync;
        } else {
          await putMany('conductores', listos);
          audit('Importación CSV (Local)', 'Configuración', `Conductores: ${listos.length} guardados exclusivamente en localStorage.`);
          return {
            ok: true,
            enNube: false,
            total: listos.length,
            mensaje: `${listos.length} conductores guardados exclusivamente en almacenamiento local.`,
          };
        }
      },
    };
  }

  // --- 7. VEHÍCULOS DE TRANSPORTE ---
  const existentesVeh = getAll<Vehiculo>('vehiculos');
  const mapaPlaca = new Map(existentesVeh.map((v) => [(v.placa || '').toLowerCase(), v]));
  const mapaCodVeh = new Map(existentesVeh.map((v) => [(v.codigo || '').toLowerCase(), v]));
  const listosVeh: Vehiculo[] = [];
  let nuevosVeh = 0;
  let actualizadosVeh = 0;

  filas.forEach((r, i) => {
    const codigo = s(r.codigo_vehiculo) || s(r.codigo);
    const placa = s(r.placa).toUpperCase();
    const marca = s(r.marca);
    const capKg = n(r.capacidad_kg);

    if (!codigo || !placa || !marca || capKg <= 0) {
      const msg = `Fila ${i + 2}: faltan código, placa (${placa || 'vacía'}), marca o capacidad en kg válida (> 0).`;
      errores.push(msg);
      filasPreview.push({ indice: i + 1, datos: r, estado: 'error', errorDetalle: msg });
      return;
    }

    const prev = mapaPlaca.get(placa.toLowerCase()) || mapaCodVeh.get(codigo.toLowerCase());
    const tipoRaw = s(r.tipo_vehiculo).toLowerCase();
    const tipoValido: TipoVehiculo =
      tipoRaw.includes('pesado')
        ? 'camion_pesado'
        : tipoRaw.includes('mediano')
        ? 'camion_mediano'
        : tipoRaw.includes('furgon')
        ? 'furgon_reparto'
        : tipoRaw.includes('camioneta')
        ? 'camioneta'
        : 'camion_reparto';

    const estadoRaw = s(r.estado).toLowerCase();
    const estadoValido =
      estadoRaw === 'inactivo'
        ? 'inactivo'
        : estadoRaw === 'en_mantenimiento'
        ? 'en_mantenimiento'
        : estadoRaw === 'asignado'
        ? 'asignado'
        : estadoRaw === 'en_ruta'
        ? 'en_ruta'
        : 'disponible';

    const vehRow: Vehiculo = {
      id: prev?.id || generarIdEstable('vehiculos', placa || codigo),
      codigo,
      placa,
      marca,
      modelo: s(r.modelo) || prev?.modelo || '',
      anio: n(r.anio) || prev?.anio || new Date().getFullYear(),
      tipo: tipoValido,
      capacidadKg: capKg,
      capacidadM3: n(r.capacidad_m3) || prev?.capacidadM3 || undefined,
      estado: estadoValido,
      activo: estadoValido !== 'inactivo',
      observaciones: s(r.observaciones) || prev?.observaciones || '',
      conductorUid: prev?.conductorUid,
      conductorNombre: prev?.conductorNombre,
      esSimulado: prev?.esSimulado ?? true,
      ubicacionActual: prev?.ubicacionActual || { lat: -12.0464, lng: -77.0428 },
      origenImportacion: 'csv',
      loteImportacionId: loteId,
      fechaImportacion: fechaLote,
      catalogo: 'vehiculos',
    };

    if (prev) {
      actualizadosVeh++;
      filasPreview.push({ indice: i + 1, datos: r, estado: 'actualizado' });
    } else {
      nuevosVeh++;
      filasPreview.push({ indice: i + 1, datos: r, estado: 'nuevo' });
    }

    mapaPlaca.set(placa.toLowerCase(), vehRow);
    mapaCodVeh.set(codigo.toLowerCase(), vehRow);
    listosVeh.push(vehRow);
  });

  return {
    nuevos: nuevosVeh,
    actualizados: actualizadosVeh,
    errores,
    filasPreview,
    columnas,
    destino: destinoActual,
    setDestino,
    commit: async (destOverride) => {
      const d = destOverride ?? destinoActual;
      if (d === 'firestore') {
        const resSync = await sincronizarConFirestore('vehiculos', listosVeh, { loteId, catalogo: 'vehiculos' });
        if (!resSync.ok) throw new Error(resSync.mensaje);
        await putMany('vehiculos', listosVeh);
        audit('Importación CSV (Cloud)', 'Configuración', `Vehículos: ${listosVeh.length} guardados en Firestore y localStorage.`);
        return resSync;
      } else {
        await putMany('vehiculos', listosVeh);
        audit('Importación CSV (Local)', 'Configuración', `Vehículos: ${listosVeh.length} guardados exclusivamente en localStorage.`);
        return {
          ok: true,
          enNube: false,
          total: listosVeh.length,
          mensaje: `${listosVeh.length} vehículos guardados exclusivamente en almacenamiento local.`,
        };
      }
    },
  };
}

// ==========================================
// EXPORTACIONES DINÁMICAS DESDE LOCALSTORAGE
// ==========================================

export function exportarAlmacenesCsv(): string {
  const almacenes = getAll<Almacen>('almacenes');
  const lineas = ['nombre,ubicacion'];
  almacenes.forEach((a) => {
    lineas.push(`"${a.nombre.replace(/"/g, '""')}","${(a.ubicacion || '').replace(/"/g, '""')}"`);
  });
  return lineas.join('\n') + '\n';
}

export function exportarClientesCsv(): string {
  const clientes = getAll<Cliente>('clientes');
  const lineas = ['tipo_doc,num_doc,nombre,email,telefono,direccion,limite_credito'];
  clientes.forEach((c) => {
    lineas.push(
      [
        c.tipoDoc,
        c.numDoc,
        `"${c.nombre.replace(/"/g, '""')}"`,
        `"${(c.email || '').replace(/"/g, '""')}"`,
        `"${(c.telefono || '').replace(/"/g, '""')}"`,
        `"${(c.direccion || '').replace(/"/g, '""')}"`,
        c.limiteCredito ?? 0,
      ].join(',')
    );
  });
  return lineas.join('\n') + '\n';
}

export function exportarProveedoresCsv(): string {
  const proveedores = getAll<Proveedor>('proveedores');
  const lineas = ['ruc,razon_social,contacto,email,telefono,direccion'];
  proveedores.forEach((p) => {
    lineas.push(
      [
        p.ruc,
        `"${p.razonSocial.replace(/"/g, '""')}"`,
        `"${(p.contacto || '').replace(/"/g, '""')}"`,
        `"${(p.email || '').replace(/"/g, '""')}"`,
        `"${(p.telefono || '').replace(/"/g, '""')}"`,
        `"${(p.direccion || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
  });
  return lineas.join('\n') + '\n';
}

export function exportarProductosTerminadosCsv(): string {
  const productos = getAll<Producto>('productos');
  const lineas = ['sku,nombre,categoria,unidad,costo,precio,stock_min'];
  productos.forEach((p) => {
    lineas.push(
      [
        p.sku,
        `"${p.nombre.replace(/"/g, '""')}"`,
        `"${(p.categoria || '').replace(/"/g, '""')}"`,
        p.unidad || 'BOT',
        p.costo ?? 0,
        p.precio ?? 0,
        p.stockMin ?? 0,
      ].join(',')
    );
  });
  return lineas.join('\n') + '\n';
}

export function exportarProductosProveedoresCsv(): string {
  const insumos = getAll<Insumo>('insumos');
  const relaciones = getAll<InsumoProveedor>('insumo_proveedores');
  const proveedores = getAll<Proveedor>('proveedores');

  const lineas = [
    'sku_insumo,nombre,categoria,unidad,costo_unitario,stock_minimo,proveedor_ruc,proveedor_razon_social',
  ];

  if (relaciones.length > 0) {
    relaciones.forEach((rel) => {
      const ins = insumos.find((x) => x.id === rel.insumoId);
      const prov = proveedores.find((x) => x.id === rel.proveedorId);
      if (!ins) return;

      lineas.push(
        [
          ins.sku,
          `"${ins.nombre.replace(/"/g, '""')}"`,
          `"${(ins.categoria || '').replace(/"/g, '""')}"`,
          ins.unidad || 'UND',
          rel.costoUnitario ?? 0,
          ins.stockMin ?? 0,
          prov?.ruc ?? '',
          `"${(prov?.razonSocial ?? '').replace(/"/g, '""')}"`,
        ].join(',')
      );
    });
  } else {
    // Si hay insumos sin relaciones comerciales aún
    insumos.forEach((ins) => {
      lineas.push(
        [
          ins.sku,
          `"${ins.nombre.replace(/"/g, '""')}"`,
          `"${(ins.categoria || '').replace(/"/g, '""')}"`,
          ins.unidad || 'UND',
          ins.costoReferencial ?? 0,
          ins.stockMin ?? 0,
          ins.proveedorPrincipalRuc ?? '',
          `"${(ins.proveedorPrincipalNombre ?? '').replace(/"/g, '""')}"`,
        ].join(',')
      );
    });
  }

  return lineas.join('\n') + '\n';
}

export function exportarConductoresCsv(): string {
  const conductores = getAll<Conductor>('conductores');
  const lineas = [
    'codigo_conductor,nombres,apellidos,tipo_documento,numero_documento,telefono,correo,licencia_conducir,categoria_licencia,fecha_vencimiento_licencia,estado,observaciones',
  ];
  conductores.forEach((c) => {
    lineas.push(
      [
        c.codigo,
        `"${c.nombres.replace(/"/g, '""')}"`,
        `"${c.apellidos.replace(/"/g, '""')}"`,
        c.tipoDocumento || 'DNI',
        c.numeroDocumento,
        `"${(c.telefono || '').replace(/"/g, '""')}"`,
        `"${(c.correo || '').replace(/"/g, '""')}"`,
        c.licenciaConducir,
        c.categoriaLicencia || 'A-IIb',
        c.fechaVencimientoLicencia || '',
        c.estado || 'activo',
        `"${(c.observaciones || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
  });
  return lineas.join('\n') + '\n';
}

export function exportarVehiculosCsv(): string {
  const vehiculos = getAll<Vehiculo>('vehiculos');
  const lineas = [
    'codigo_vehiculo,placa,marca,modelo,anio,tipo_vehiculo,capacidad_kg,capacidad_m3,estado,observaciones',
  ];
  vehiculos.forEach((v) => {
    lineas.push(
      [
        v.codigo || v.id,
        v.placa,
        `"${v.marca.replace(/"/g, '""')}"`,
        `"${(v.modelo || '').replace(/"/g, '""')}"`,
        v.anio || new Date().getFullYear(),
        v.tipo || 'camion_reparto',
        v.capacidadKg || 0,
        v.capacidadM3 || '',
        v.estado || 'disponible',
        `"${(v.observaciones || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
  });
  return lineas.join('\n') + '\n';
}

export function exportarCsvActual(e: Entidad): string {
  switch (e) {
    case 'almacenes':
      return exportarAlmacenesCsv();
    case 'clientes':
      return exportarClientesCsv();
    case 'proveedores':
      return exportarProveedoresCsv();
    case 'productos':
      return exportarProductosTerminadosCsv();
    case 'insumos':
      return exportarProductosProveedoresCsv();
    case 'conductores':
      return exportarConductoresCsv();
    case 'vehiculos':
      return exportarVehiculosCsv();
  }
}
