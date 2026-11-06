export interface MetadatosImportacion {
  origenImportacion?: 'csv' | 'manual';
  loteImportacionId?: string;
  fechaImportacion?: string;
  catalogo?: string;
}

export interface Cliente extends MetadatosImportacion {
  id: string;
  tipoDoc: 'DNI' | 'RUC' | 'CE';
  numDoc: string;
  nombre: string;
  email: string;
  telefono: string;
  direccion: string;
  limiteCredito: number;
  diasCredito?: number;
  coordenadas?: CoordenadaGps;
  lat?: number;
  lng?: number;
  estadoGeoloc?: 'geolocalizado' | 'pendiente_geolocalizacion' | 'ubicacion_no_disponible';
}
export interface Proveedor extends MetadatosImportacion { id: string; ruc: string; razonSocial: string; contacto: string; email: string; telefono: string; direccion: string }
export interface Producto extends MetadatosImportacion { id: string; sku: string; nombre: string; categoria: string; unidad: string; costo: number; precio: number; stockMin: number }
export interface Insumo extends MetadatosImportacion {
  id: string;
  sku: string;
  nombre: string;
  categoria: string;
  unidad: string;
  stockMin: number;
  esServicio?: boolean;
  costoReferencial?: number;
  proveedorPrincipalId?: string;
  proveedorPrincipalRuc?: string;
  proveedorPrincipalNombre?: string;
}
export interface InsumoProveedor extends MetadatosImportacion {
  id: string;
  insumoId: string;
  proveedorId: string;
  costoUnitario: number;
}
export interface Almacen extends MetadatosImportacion {
  id: string;
  nombre: string;
  ubicacion: string;
  tipo?: string;
  capacidadM3?: number;
  responsable?: string;
  coordenadas?: CoordenadaGps;
  lat?: number;
  lng?: number;
  estadoGeoloc?: 'geolocalizado' | 'pendiente_geolocalizacion' | 'ubicacion_no_disponible';
}
export interface Linea { productoId: string; cantidad: number; precio: number; insumoId?: string }
export type FormaPago = 'contado' | 'credito';
export type EstadoCotizacion = 'pendiente' | 'convertida' | 'anulada';

export interface Cotizacion {
  id: string;
  numero: string; // formato "COT-000001"
  fecha: string;
  clienteId: string;
  items: Linea[];
  subtotal: number;
  igv: number;
  costoEnvio: number;
  total: number;
  observaciones?: string;
  estado: EstadoCotizacion;
  ventaId?: string;
  ventaNumero?: string;
  fechaConversion?: string;
  creadoPor?: string;
}

export interface Venta {
  id: string; numero: string; fecha: string; clienteId: string; almacenId: string; items: Linea[];
  subtotal: number; igv: number; total: number; formaPago: FormaPago; diasCredito: number;
  tipoComprobante: 'boleta' | 'factura'; comprobanteId: string; estado: 'emitida' | 'anulada';
  estadoEntrega?: 'pendiente' | 'en_ruta' | 'entregada';
  fechaEntrega?: string;
  envioId?: string;
  costoEnvio?: number;
  cotizacionId?: string;
  observaciones?: string;
}
export interface Compra {
  id: string; numero: string; fecha: string; proveedorId: string; almacenId: string; items: Linea[];
  subtotal: number; igv: number; total: number; formaPago: FormaPago; diasCredito: number;
  documentoRef: string; facturaProveedor?: string; estado: 'registrada' | 'anulada';
}
export interface Kardex extends MetadatosImportacion {
  id: string; fecha: string; productoId: string; almacenId: string; tipo: 'entrada' | 'salida';
  motivo: string; documento: string; cantidad: number; costo: number; saldo: number;
}
export interface Pago { id: string; fecha: string; tipo: 'cobro' | 'pago'; documentoId: string; documento: string; monto: number; metodo: string }
export interface Comprobante { id: string; tipo: 'boleta' | 'factura'; serie: string; numero: string; ventaId: string; fecha: string; estado: 'emitido' | 'anulado' }
export interface Auditoria { id: string; fecha: string; usuario: string; accion: string; modulo: string; detalle: string }
export interface Config {
  id: string;
  razonSocial: string;
  ruc: string;
  direccion: string;
  telefono: string;
  email: string;
  igv: number;
  lat?: number;
  lng?: number;
  coordenadas?: CoordenadaGps;
  estadoGeoloc?: 'geolocalizado' | 'pendiente_geolocalizacion' | 'ubicacion_no_disponible';
}

export type TipoDocumentoEmpresa = 'Contrato' | 'Orden de compra' | 'Guía interna' | 'Acta' | 'Otro';
export type EstadoDocumentoEmpresa = 'Vigente' | 'Pendiente' | 'Archivado';
export interface DocumentoEmpresa {
  id: string; codigo: string; tipo: TipoDocumentoEmpresa; titulo: string; fecha: string;
  referencia: string; contraparte: string; estado: EstadoDocumentoEmpresa; observaciones: string;
}

// ==========================================
// MÓDULO LOGÍSTICA Y TELEMETRÍA (FASE 1 Y 2) & ROLES Y PERMISOS (FASE 2.6)
// ==========================================

export type RolUsuario =
  | 'administrador'
  | 'operador'
  | 'operador_logistico' // alias retrocompatible
  | 'conductor'
  | 'ventas'
  | 'compras'
  | 'almacen'
  | 'almacenero'; // alias retrocompatible

export interface PerfilUsuario {
  id: string;
  uid: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
  vehiculoAsignadoId?: string;
  telefono?: string;
  creadoEn: string;
  ultimaConexion?: string;
  actualizadoEn?: string;
  actualizadoPor?: string;
}

export interface DefinicionRol {
  id: RolUsuario;
  nombre: string;
  descripcion: string;
  badgeTone: 'ok' | 'warn' | 'bad' | 'navy';
  areasPermitidas: string[];
}

export interface RegistroAuditoriaRol {
  id: string;
  adminUid: string;
  adminEmail: string;
  usuarioAfectadoUid: string;
  usuarioAfectadoEmail: string;
  rolAnterior: string;
  rolNuevo: string;
  motivo?: string;
  fecha: string;
}

export interface CoordenadaGps {
  lat: number;
  lng: number;
}

export type TipoVehiculo =
  | 'camion_pesado'
  | 'furgon_reparto'
  | 'camioneta'
  | 'camion_mediano'
  | 'camion_reparto'
  | 'trailer'
  | 'furgoneta';

export type EstadoVehiculo =
  | 'disponible'
  | 'en_ruta'
  | 'en_mantenimiento'
  | 'inactivo'
  | 'asignado'
  | 'mantenimiento'
  | 'taller';

export interface Vehiculo extends MetadatosImportacion {
  id: string;
  codigo?: string;
  placa: string;
  marca: string;
  modelo?: string;
  anio?: number;
  capacidadKg: number;
  capacidadM3?: number;
  tipo: TipoVehiculo;
  estado: EstadoVehiculo;
  activo?: boolean;
  observaciones?: string;
  conductorUid?: string;
  conductorNombre?: string;
  esSimulado?: boolean;
  ubicacionActual?: CoordenadaGps;
  rumbo?: number;
  velocidad?: number;
  ultimaActualizacion?: string;
  creadoEn?: string;
  actualizadoEn?: string;
}

export interface Conductor extends MetadatosImportacion {
  id: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  telefono: string;
  correo: string;
  licenciaConducir: string;
  categoriaLicencia: string;
  fechaVencimientoLicencia: string;
  estado: 'activo' | 'inactivo';
  usuarioUid?: string;
  usuarioEmail?: string;
  observaciones?: string;
  esDemo?: boolean;
  creadoEn?: string;
  actualizadoEn?: string;
}

export type EstadoEnvio =
  | 'pendiente'
  | 'preparado'
  | 'en_transito'
  | 'entregado'
  | 'cancelado'
  // Alias retrocompatibles de la Fase 3
  | 'pendiente_asignacion'
  | 'asignado'
  | 'en_ruta';

export type TipoOrigenEnvio = 'venta' | 'transferencia';

export interface LineaEnvio {
  productoId: string;
  nombre: string;
  cantidad: number;
  unidad?: string;
  sku?: string;
  descripcion?: string;
}

export interface EventoEnvio {
  id: string;
  fecha: string;
  estado: EstadoEnvio;
  usuarioUid?: string;
  usuarioNombre?: string;
  usuarioEmail?: string;
  nota: string;
  evento?: string;
  detalles?: string;
  timestamp?: string;
}

export interface EnvioDespacho {
  id: string; // Formato idempotente: ENV-VTA-{id} o ENV-TRF-{id}
  tipoOrigen: TipoOrigenEnvio;
  referenciaOrigenId: string;
  numeroOperacion?: string;
  ventaId?: string;
  comprobanteRef?: string;
  clienteId?: string;
  clienteNombre?: string;
  clienteDocumento?: string;
  clienteTelefono?: string;
  almacenOrigenId?: string;
  origenNombre: string;
  origenDireccion?: string;
  origenCoordenadas?: CoordenadaGps;
  almacenDestinoId?: string;
  destinoNombre?: string;
  destinoDireccion: string;
  destinoCoordenadas?: CoordenadaGps;
  distanciaEstimadaKm?: number;
  tiempoEstimadoMinutos?: number;
  itemsResumen: string;
  items?: LineaEnvio[];
  conductorUid?: string;
  conductorNombre?: string;
  conductorEmail?: string;
  vehiculoId?: string;
  vehiculoPlaca?: string;
  vehiculoMarca?: string;
  vehiculoModelo?: string;
  estado: EstadoEnvio;
  fechaCreacion: string;
  fechaAsignacion?: string;
  fechaSalida?: string;
  fechaEstimadaLlegada?: string;
  fechaEntrega?: string;
  notasEntrega?: string;
  receptorNombre?: string;
  receptorDocumento?: string;
  fechaActualizacion?: string;
  historialEventos?: EventoEnvio[];
  sincronizadoFirestore?: boolean;
  errorSincronizacion?: string;
}

export interface RegistroHistorialGps {
  id: string;
  vehiculoId?: string;
  conductorUid: string;
  conductorNombre?: string;
  conductorEmail?: string;
  envioId?: string;
  lat: number;
  lng: number;
  precision?: number;
  velocidad?: number;
  rumbo?: number;
  modo: 'gps_real' | 'simulado';
  timestamp: string;
  expiraEn?: string;
}

export type EstadoSeguimientoGps =
  | 'inactivo'
  | 'solicitando_permiso'
  | 'permiso_denegado'
  | 'rastreando'
  | 'activo'
  | 'gps_desactivado'
  | 'posicion_no_disponible'
  | 'sin_conexion'
  | 'error_escritura'
  | 'error_firestore'
  | 'sin_permiso'
  | 'esperando_gps'
  | 'en_vivo'
  | 'ubicacion_antigua'
  | 'finalizado';

export type FiltroPeriodoHistorial = '12h' | '24h' | '48h' | '2d' | '3d' | '4d' | 'personalizado';

export interface TelemetriaConductorLive {
  conductorUid: string;
  conductorNombre: string;
  conductorEmail: string;
  vehiculoId?: string;
  vehiculoPlaca?: string;
  envioId?: string;
  lat: number;
  lng: number;
  precision?: number;
  velocidad?: number;
  rumbo?: number;
  ultimaActualizacion: string;
  online: boolean;
  modo: 'gps_real';
  estado?: 'en_vivo' | 'esperando_gps' | 'sin_conexion' | 'ubicacion_antigua' | 'finalizado' | 'sin_permiso';
  sessionId?: string;
  distanciaRecorridaKm?: number;
  tiempoViajeSegundos?: number;
  enMovimiento?: boolean;
  horaInicio?: string;
}

export interface PosicionRecorrido {
  lat: number;
  lng: number;
  timestamp?: string;
  segundoRelativo?: number;
  velocidadKmH?: number;
  rumbo?: number;
  progreso?: number; // 0 a 100
}

export interface RecorridoHistorico {
  id: string; // Formato idempotente: REC-{envioId}
  envioId: string;
  ventaId?: string;
  numeroOperacion: string;
  codigoEnvio: string;
  tipoOrigen?: TipoOrigenEnvio;
  
  // Conductor
  conductorUid: string;
  conductorNombre: string;
  conductorEmail?: string;
  
  // Vehículo
  vehiculoId?: string;
  vehiculoPlaca: string;
  vehiculoMarca?: string;
  
  // Origen
  almacenOrigenId?: string;
  origenNombre: string;
  origenDireccion?: string;
  origenCoordenadas?: CoordenadaGps;
  
  // Destino
  destinoNombre: string;
  destinoDireccion: string;
  destinoCoordenadas?: CoordenadaGps;
  
  // Tiempos y distancias
  fechaInicio: string;
  fechaFin: string;
  fechaEntrega?: string;
  duracionSegundos: number;
  distanciaKm: number;
  
  // Estado y recepción
  estado: 'entregado' | 'cancelado' | 'interrumpido';
  receptorNombre?: string;
  receptorDocumento?: string;
  notas?: string;
  
  // Geometría y telemetría
  proveedorTrazado: 'OSRM';
  modo?: 'simulado' | 'gps_real';
  geometriaRuta: CoordenadaGps[];
  posiciones?: PosicionRecorrido[];
  
  // Auditoría
  creadoEn: string;
  creadoPorUid?: string;
  creadoPorNombre?: string;
  sincronizadoFirestore?: boolean;
}

