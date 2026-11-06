import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, firebaseEnabled } from '../../core/firebase';
import { limpiarParaFirestore } from '../../core/firestore-sync.service';
import { guardarRecorridoHistorico } from './historial-recorridos.service';
import type {
  CoordenadaGps,
  EstadoSeguimientoGps,
  FiltroPeriodoHistorial,
  PosicionRecorrido,
  RecorridoHistorico,
  RegistroHistorialGps,
  TelemetriaConductorLive,
} from '../../core/types';
import { calcularDistanciaKm } from './logistica.service';

/**
 * =========================================================================
 * SERVICIO CENTRAL DE GPS REAL PARA CONDUCTORES (FASE 3 — LINCEDINDUSTRY ERP)
 * =========================================================================
 * Gestiona la captura satelital mediante Geolocation API, control de costos
 * de Firestore mediante estrangulamiento (throttling) inteligente y distribución
 * en tiempo real entre el dispositivo móvil del conductor y la Torre de Control.
 */

// Parámetros de optimización de costos y consumo de batería
export const GPS_CONFIG = {
  MIN_DISTANCIA_METROS: 5, // Desplazamiento mínimo (5 metros) para actualización fluida
  MIN_INTERVALO_MS: 5000, // Intervalo mínimo entre escrituras activas (5 segundos)
  MAX_HEARTBEAT_MS: 45000, // Heartbeat en reposo (45 segundos) para mantener señal en vivo
  TIEMPO_VIGENCIA_ACTIVA_MS: 300000, // 5 minutos: tiempo tras el cual se considera desactualizado (ubicacion_antigua)
  TIEMPO_OFFLINE_MS: 900000, // 15 minutos: tiempo tras el cual se considera inactivo / sin_conexion
  MAX_VELOCIDAD_PERMITIDA_KMH: 140, // Filtrado de saltos absurdos de GPS (teletransportación)
  PRECISION_MAXIMA_ACEPTABLE_M: 100, // Precisión máxima aceptable antes de filtrar
};

export interface DatosConductorSesion {
  uid: string;
  nombre: string;
  email: string;
  vehiculoId?: string;
  vehiculoPlaca?: string;
  envioId?: string;
  sessionId?: string;
}

export interface EstadoConductorGps {
  telemetria: TelemetriaConductorLive | null;
  estadoConexion: 'activo' | 'desactualizado' | 'inactivo';
  minutosDesdeUltimaSenal: number;
}

class GpsTrackingManager {
  private watchId: number | null = null;
  private estadoActual: EstadoSeguimientoGps = 'inactivo';
  private ultimaPosicion: { lat: number; lng: number; tiempo: number } | null = null;
  private datosConductor: DatosConductorSesion | null = null;
  private listenersEstado: Set<(estado: EstadoSeguimientoGps, pos?: TelemetriaConductorLive) => void> = new Set();
  private ultimaTelemetria: TelemetriaConductorLive | null = null;
  private onlineListener: (() => void) | null = null;
  private offlineListener: (() => void) | null = null;
  private persistenciaConfirmada: boolean = false;

  // Seguimiento de sesión y odometría acumulada
  private sessionId: string = '';
  private tiempoInicioMs: number = 0;
  private horaInicioIso: string = '';
  private distanciaAcumuladaKm: number = 0;
  private velocidadMaxima: number = 0;
  private posicionesSesion: PosicionRecorrido[] = [];

  /**
   * Suscribe un callback a las transiciones de estado del GPS
   */
  public onEstadoChange(cb: (estado: EstadoSeguimientoGps, pos?: TelemetriaConductorLive) => void): () => void {
    this.listenersEstado.add(cb);
    // Notificación inmediata del estado actual
    cb(this.estadoActual, this.ultimaTelemetria || undefined);
    return () => {
      this.listenersEstado.delete(cb);
    };
  }

  private notificar(estado: EstadoSeguimientoGps, pos?: TelemetriaConductorLive) {
    this.estadoActual = estado;
    if (pos) this.ultimaTelemetria = pos;
    this.listenersEstado.forEach((cb) => {
      try {
        cb(estado, pos || this.ultimaTelemetria || undefined);
      } catch (err) {
        console.warn('[GPS Manager] Error en callback de estado:', err);
      }
    });
  }

  /**
   * Inicia el rastreo satelital real del conductor con watchPosition
   */
  public async iniciarRastreo(conductor: DatosConductorSesion): Promise<void> {
    const effectiveUid = auth?.currentUser?.uid || (conductor.uid && !conductor.uid.includes('@') ? conductor.uid : '') || conductor.uid;
    this.datosConductor = {
      ...conductor,
      uid: effectiveUid,
    };
    this.sessionId = conductor.sessionId || `${effectiveUid}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.tiempoInicioMs = Date.now();
    this.horaInicioIso = new Date(this.tiempoInicioMs).toISOString();
    this.distanciaAcumuladaKm = 0;
    this.velocidadMaxima = 0;
    this.posicionesSesion = [];
    this.ultimaPosicion = null;
    this.persistenciaConfirmada = false;

    if (typeof window === 'undefined' || !navigator.geolocation) {
      this.notificar('gps_desactivado');
      return;
    }

    // Si ya existe un observador activo para este mismo conductor, no duplicar
    if (this.watchId !== null) {
      return;
    }

    // Verificar estado de red
    if (!navigator.onLine) {
      this.notificar('sin_conexion');
    } else {
      this.notificar('solicitando_permiso');
    }

    // Configurar observadores de conectividad de red
    this.configurarListenersRed();

    // Comprobar permisos si la API Permissions está disponible
    if (navigator.permissions && navigator.permissions.query) {
      try {
        const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        if (status.state === 'denied') {
          this.notificar('sin_permiso');
          return;
        }
      } catch {
        // En navegadores que no admitan query de geolocalización, continuar a watchPosition
      }
    }

    const opciones: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 5000,
    };

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handleSuccess(pos),
      (err) => this.handleError(err),
      opciones
    );
  }

  private async handleSuccess(pos: GeolocationPosition) {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const precision = Math.round(pos.coords.accuracy || 0);

    // Filtrar lecturas con precisión completamente inaceptable (> 100m) si ya tenemos lectura previa
    if (precision > GPS_CONFIG.PRECISION_MAXIMA_ACEPTABLE_M && this.ultimaPosicion) {
      console.warn(`[GPS Manager] Posición descartada por baja precisión satelital (±${precision}m)`);
      return;
    }

    const ahoraMs = Date.now();
    const ahoraIso = new Date(ahoraMs).toISOString();

    // Cálculo y filtrado de velocidad real
    let velocidadCalculadaKmH: number | undefined = undefined;
    let saltoGpsInvalido = false;

    if (this.ultimaPosicion) {
      const distDeltaKm = calcularDistanciaKm(
        { lat: this.ultimaPosicion.lat, lng: this.ultimaPosicion.lng },
        { lat, lng }
      );
      const deltaSegundos = Math.max(0.5, (ahoraMs - this.ultimaPosicion.tiempo) / 1000);
      const velKmH = (distDeltaKm / (deltaSegundos / 3600));

      // Detección de saltos GPS o teletransportación irreal (> 140 km/h)
      if (velKmH > GPS_CONFIG.MAX_VELOCIDAD_PERMITIDA_KMH && distDeltaKm > 0.4) {
        console.warn(`[GPS Manager] Salto satelital anómalo detectado: ${velKmH.toFixed(1)} km/h en ${distDeltaKm.toFixed(2)} km. Descartado.`);
        saltoGpsInvalido = true;
      } else {
        velocidadCalculadaKmH = Math.round(velKmH * 10) / 10;
        // Acumular odometría solo si no es salto anómalo y supera 5 metros
        if (distDeltaKm * 1000 >= 5) {
          this.distanciaAcumuladaKm += distDeltaKm;
        }
      }
    }

    if (saltoGpsInvalido) {
      return;
    }

    // Preferir velocidad reportada por hardware si es válida, sino usar calculada
    let velocidadKmH: number | undefined = undefined;
    if (pos.coords.speed !== null && pos.coords.speed >= 0) {
      velocidadKmH = Math.round(pos.coords.speed * 3.6 * 10) / 10;
      if (velocidadKmH > GPS_CONFIG.MAX_VELOCIDAD_PERMITIDA_KMH) {
        velocidadKmH = velocidadCalculadaKmH;
      }
    } else {
      velocidadKmH = velocidadCalculadaKmH;
    }

    const rumbo = pos.coords.heading !== null && pos.coords.heading >= 0
      ? Math.round(pos.coords.heading)
      : undefined;

    const tiempoViajeSeg = this.tiempoInicioMs > 0 ? Math.round((ahoraMs - this.tiempoInicioMs) / 1000) : 0;
    const enMovimiento = (velocidadKmH ?? 0) > 3;

    if (velocidadKmH && velocidadKmH > this.velocidadMaxima) {
      this.velocidadMaxima = velocidadKmH;
    }

    // Almacenar posición de la sesión para el recorrido automático
    this.posicionesSesion.push({
      lat,
      lng,
      timestamp: ahoraIso,
      segundoRelativo: tiempoViajeSeg,
      velocidadKmH: velocidadKmH ?? 0,
      rumbo: rumbo ?? 0,
    });

    const effectiveUid = auth?.currentUser?.uid || this.datosConductor?.uid || 'anonimo';

    const telemetria: TelemetriaConductorLive = {
      conductorUid: effectiveUid,
      conductorNombre: this.datosConductor?.nombre || 'Conductor',
      conductorEmail: this.datosConductor?.email || '',
      vehiculoId: this.datosConductor?.vehiculoId,
      vehiculoPlaca: this.datosConductor?.vehiculoPlaca,
      envioId: this.datosConductor?.envioId,
      sessionId: this.sessionId,
      lat,
      lng,
      precision,
      velocidad: velocidadKmH,
      rumbo,
      ultimaActualizacion: ahoraIso,
      online: true,
      modo: 'gps_real',
      estado: 'en_vivo',
      distanciaRecorridaKm: Math.round(this.distanciaAcumuladaKm * 100) / 100,
      tiempoViajeSegundos: tiempoViajeSeg,
      enMovimiento,
      horaInicio: this.horaInicioIso,
    };

    // Evaluación de throttling para persistencia en Firestore
    const debeEnviarAFirestore = this.evaluarThrottling(lat, lng, ahoraMs);
    if (!debeEnviarAFirestore) {
      if (this.persistenciaConfirmada && this.estadoActual !== 'error_escritura') {
        this.notificar('en_vivo', telemetria);
      }
      return;
    }

    this.ultimaPosicion = { lat, lng, tiempo: ahoraMs };

    // Persistir en Firestore de forma segura
    const guardadoExitoso = await this.persistirEnFirestore(telemetria, ahoraIso);
    if (guardadoExitoso) {
      this.persistenciaConfirmada = true;
      this.notificar('en_vivo', telemetria);
    } else {
      this.persistenciaConfirmada = false;
    }
  }

  private evaluarThrottling(lat: number, lng: number, ahoraMs: number): boolean {
    if (!this.ultimaPosicion) return true; // Primera lectura siempre se persiste

    const tiempoTranscurridoMs = ahoraMs - this.ultimaPosicion.tiempo;
    const distanciaKm = calcularDistanciaKm(
      { lat: this.ultimaPosicion.lat, lng: this.ultimaPosicion.lng },
      { lat, lng }
    );
    const distanciaMetros = distanciaKm * 1000;

    // Condición 1: Movimiento significativo y tiempo mínimo cumplido
    if (distanciaMetros >= GPS_CONFIG.MIN_DISTANCIA_METROS && tiempoTranscurridoMs >= GPS_CONFIG.MIN_INTERVALO_MS) {
      return true;
    }

    // Condición 2: Heartbeat en reposo para certificar conexión activa
    if (tiempoTranscurridoMs >= GPS_CONFIG.MAX_HEARTBEAT_MS) {
      return true;
    }

    return false;
  }

  private async persistirEnFirestore(telemetria: TelemetriaConductorLive, ahoraIso: string): Promise<boolean> {
    const effectiveUid = auth?.currentUser?.uid || (this.datosConductor?.uid && !this.datosConductor.uid.includes('@') ? this.datosConductor.uid : '') || this.datosConductor?.uid;
    if (!firebaseEnabled || !db || !effectiveUid) {
      console.warn('[GPS Manager] No se puede persistir en Firestore: falta auth/db/uid');
      this.notificar('error_escritura', telemetria);
      return false;
    }

    try {
      // 1. Actualizar documento de posición en vivo: /conductores_ubicacion/{conductorUid}
      const liveRef = doc(db, 'conductores_ubicacion', effectiveUid);
      const telemetriaNormalizada: TelemetriaConductorLive = {
        ...telemetria,
        conductorUid: effectiveUid,
        conductorNombre: this.datosConductor?.nombre || auth?.currentUser?.displayName || telemetria.conductorNombre || 'Conductor',
        conductorEmail: this.datosConductor?.email || auth?.currentUser?.email || telemetria.conductorEmail || '',
        modo: 'gps_real',
        online: true,
        estado: 'en_vivo',
      };
      const telemetriaLimpia = limpiarParaFirestore(telemetriaNormalizada);
      await setDoc(liveRef, telemetriaLimpia, { merge: true });

      // 2. Si el conductor tiene un vehículo asignado, sincronizar la flota: /vehiculos/{vehiculoId}
      if (this.datosConductor?.vehiculoId) {
        try {
          const vehRef = doc(db, 'vehiculos', this.datosConductor.vehiculoId);
          await updateDoc(vehRef, limpiarParaFirestore({
            ubicacionActual: { lat: telemetria.lat, lng: telemetria.lng },
            velocidad: telemetria.velocidad ?? 0,
            rumbo: telemetria.rumbo ?? 0,
            ultimaActualizacion: ahoraIso,
          }));
        } catch (vehErr) {
          // Si el vehículo aún no existe en Firestore o falla, no interrumpir el GPS del conductor
          console.warn('[GPS Manager] Vehículo no actualizado en Firestore:', vehErr);
        }
      }

      // 3. Registrar en bitácora histórica append-only: /historial_gps/{autoId}
      try {
        const histCol = collection(db, 'historial_gps');
        const registroHist: RegistroHistorialGps = {
          id: '',
          vehiculoId: this.datosConductor?.vehiculoId,
          conductorUid: effectiveUid,
          conductorNombre: this.datosConductor?.nombre || telemetria.conductorNombre,
          conductorEmail: this.datosConductor?.email || telemetria.conductorEmail,
          envioId: this.datosConductor?.envioId,
          lat: telemetria.lat,
          lng: telemetria.lng,
          precision: telemetria.precision,
          velocidad: telemetria.velocidad,
          rumbo: telemetria.rumbo,
          modo: 'gps_real',
          timestamp: ahoraIso,
          expiraEn: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString(), // 4 días de retención máxima
        };
        const histLimpio = limpiarParaFirestore(registroHist);
        await addDoc(histCol, histLimpio);
      } catch (histErr) {
        console.warn('[GPS Manager] Error al escribir en historial_gps:', histErr);
      }

      return true;
    } catch (err: any) {
      console.error('[GPS Manager] Error crítico al persistir telemetría en Firestore:', err);
      this.notificar('error_escritura', telemetria);
      return false;
    }
  }

  private handleError(err: GeolocationPositionError) {
    switch (err.code) {
      case err.PERMISSION_DENIED:
        this.notificar('sin_permiso');
        break;
      case err.POSITION_UNAVAILABLE:
        this.notificar('posicion_no_disponible');
        break;
      case err.TIMEOUT:
        this.notificar('gps_desactivado');
        break;
      default:
        this.notificar('posicion_no_disponible');
        break;
    }
  }

  private configurarListenersRed() {
    if (typeof window === 'undefined') return;

    if (!this.onlineListener) {
      this.onlineListener = () => {
        if (this.watchId !== null) {
          this.notificar('rastreando', this.ultimaTelemetria || undefined);
        }
      };
      window.addEventListener('online', this.onlineListener);
    }

    if (!this.offlineListener) {
      this.offlineListener = () => {
        this.notificar('sin_conexion');
      };
      window.addEventListener('offline', this.offlineListener);
    }
  }

  /**
   * Detiene el observador satelital, actualiza el estado a inactivo en Firestore
   * y guarda de forma automática la sesión en el historial persistente de recorridos.
   */
  public async detenerRastreo(): Promise<void> {
    if (this.watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }

    const ahoraFinalIso = new Date().toISOString();
    const effectiveUid = auth?.currentUser?.uid || (this.datosConductor?.uid && !this.datosConductor.uid.includes('@') ? this.datosConductor.uid : '') || this.datosConductor?.uid;
    this.persistenciaConfirmada = false;

    // 1. Marcar conductor como offline y finalizado en Firestore
    if (firebaseEnabled && db && effectiveUid) {
      try {
        const liveRef = doc(db, 'conductores_ubicacion', effectiveUid);
        const latFinal = this.ultimaPosicion?.lat ?? (this.posicionesSesion[this.posicionesSesion.length - 1]?.lat ?? -12.046374);
        const lngFinal = this.ultimaPosicion?.lng ?? (this.posicionesSesion[this.posicionesSesion.length - 1]?.lng ?? -77.042793);

        const payloadOffline = limpiarParaFirestore({
          conductorUid: effectiveUid,
          conductorNombre: this.datosConductor?.nombre || 'Conductor',
          conductorEmail: this.datosConductor?.email || '',
          online: false,
          modo: 'gps_real',
          estado: 'finalizado',
          enMovimiento: false,
          velocidad: 0,
          lat: latFinal,
          lng: lngFinal,
          ultimaActualizacion: ahoraFinalIso,
        });
        await setDoc(liveRef, payloadOffline, { merge: true });
      } catch (err) {
        console.warn('[GPS Manager] No se pudo marcar offline:', err);
      }
    }

    // 2. Si se registraron posiciones en la sesión, persistir automáticamente en /historial_recorridos
    if (this.posicionesSesion.length > 0 && effectiveUid) {
      try {
        const duracion = Math.max(1, Math.round((Date.now() - this.tiempoInicioMs) / 1000));
        const distKm = Math.round(this.distanciaAcumuladaKm * 100) / 100;
        const velProm = duracion > 0 ? Math.round((distKm / (duracion / 3600)) * 10) / 10 : 0;

        const recorrido: RecorridoHistorico = {
          id: `REC-GPS-${this.sessionId}`,
          envioId: this.datosConductor?.envioId || `SESION-${this.sessionId}`,
          numeroOperacion: this.datosConductor?.envioId || `GPS-${this.sessionId.slice(-6).toUpperCase()}`,
          codigoEnvio: this.datosConductor?.envioId || `GPS-${this.sessionId.slice(-6).toUpperCase()}`,
          conductorUid: effectiveUid,
          conductorNombre: this.datosConductor?.nombre || 'Conductor',
          conductorEmail: this.datosConductor?.email || '',
          vehiculoPlaca: this.datosConductor?.vehiculoPlaca || 'Sin asignar',
          origenNombre: 'Punto de partida GPS',
          destinoNombre: this.datosConductor?.envioId ? 'Destino de entrega' : 'Finalización GPS',
          destinoDireccion: 'Ruta satelital física registrada',
          fechaInicio: this.horaInicioIso || ahoraFinalIso,
          fechaFin: ahoraFinalIso,
          duracionSegundos: duracion,
          distanciaKm: distKm,
          estado: 'entregado',
          proveedorTrazado: 'OSRM',
          modo: 'gps_real',
          geometriaRuta: this.posicionesSesion.map((p) => ({ lat: p.lat, lng: p.lng })),
          posiciones: this.posicionesSesion,
          creadoEn: this.horaInicioIso || ahoraFinalIso,
          creadoPorUid: effectiveUid,
          creadoPorNombre: this.datosConductor?.nombre || 'Conductor',
        };

        await guardarRecorridoHistorico(recorrido);
      } catch (recErr) {
        console.warn('[GPS Manager] Error al persistir recorrido automático de sesión:', recErr);
      }
    }

    this.ultimaPosicion = null;
    this.posicionesSesion = [];
    this.notificar('finalizado');
  }

  public getEstado(): EstadoSeguimientoGps {
    return this.estadoActual;
  }

  public getUltimaTelemetria(): TelemetriaConductorLive | null {
    return this.ultimaTelemetria;
  }

  public isActivo(): boolean {
    return this.watchId !== null;
  }

  public getDistanciaAcumuladaKm(): number {
    return Math.round(this.distanciaAcumuladaKm * 100) / 100;
  }

  public getVelocidadMaxima(): number {
    return this.velocidadMaxima;
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public getPosicionesSesion(): PosicionRecorrido[] {
    return [...this.posicionesSesion];
  }
}

// Instancia singleton para el ciclo de vida de la aplicación
export const gpsManager = new GpsTrackingManager();

/**
 * Hook / Suscripción en tiempo real a las posiciones de todos los conductores activos.
 * Utilizado por la Torre de Control y el Mapa de Logística para reflejar ubicaciones entre dispositivos.
 */
export function suscribirConductoresEnVivo(
  onActualizacion: (conductores: EstadoConductorGps[]) => void
): () => void {
  if (!firebaseEnabled || !db) {
    onActualizacion([]);
    return () => {};
  }

  try {
    const colRef = collection(db, 'conductores_ubicacion');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const ahora = Date.now();
        const lista: EstadoConductorGps[] = [];

        snapshot.forEach((d) => {
          const data = d.data() as TelemetriaConductorLive;
          if (
            typeof data.lat !== 'number' ||
            typeof data.lng !== 'number' ||
            isNaN(data.lat) ||
            isNaN(data.lng)
          ) {
            return;
          }

          const msActualizacion = new Date(data.ultimaActualizacion || 0).getTime();
          const diferenciaMs = Math.max(0, ahora - msActualizacion);
          const minutos = Math.round(diferenciaMs / 60000);

          let estadoConexion: 'activo' | 'desactualizado' | 'inactivo' = 'inactivo';
          let estadoSeguimiento: EstadoSeguimientoGps = data.estado || 'sin_conexion';

          if (!data.online || data.estado === 'finalizado') {
            estadoConexion = 'inactivo';
            estadoSeguimiento = 'finalizado';
          } else if (diferenciaMs <= GPS_CONFIG.TIEMPO_VIGENCIA_ACTIVA_MS) {
            estadoConexion = 'activo';
            estadoSeguimiento = 'en_vivo';
          } else if (diferenciaMs <= GPS_CONFIG.TIEMPO_OFFLINE_MS) {
            estadoConexion = 'desactualizado';
            estadoSeguimiento = 'ubicacion_antigua';
          } else {
            estadoConexion = 'inactivo';
            estadoSeguimiento = 'sin_conexion';
          }

          const telemetriaNormalizada: TelemetriaConductorLive = {
            ...data,
            conductorUid: data.conductorUid || d.id,
            estado: estadoSeguimiento,
            enMovimiento: (data.velocidad ?? 0) > 3,
          };

          lista.push({
            telemetria: telemetriaNormalizada,
            estadoConexion,
            minutosDesdeUltimaSenal: minutos,
          });
        });

        onActualizacion(lista);
      },
      (err) => {
        console.warn('[GPS Service] Error en listener de conductores_ubicacion:', err);
        onActualizacion([]);
      }
    );

    return unsub;
  } catch (err) {
    console.warn('[GPS Service] No se pudo suscribir a conductores_ubicacion:', err);
    onActualizacion([]);
    return () => {};
  }
}

/**
 * Consulta el historial de posiciones de un conductor filtrado por ventana temporal.
 * Admite: '24h', '2d', '3d', '4d'.
 * El filtrado no borra ni modifica ningún registro almacenado en Firestore.
 */
export async function consultarHistorialGpsConductor(
  conductorUid: string,
  periodo: FiltroPeriodoHistorial = '24h'
): Promise<RegistroHistorialGps[]> {
  return consultarHistorialGpsAvanzado({
    periodo,
    conductorUid,
    modo: 'todos',
  });
}

/**
 * =========================================================================
 * FASE 6: CONSULTA MULTIDIMENSIONAL DE HISTORIAL GPS Y RECORRIDOS
 * =========================================================================
 * - Filtros temporales estrictos de 24h, 2d, 3d y 4d (política máxima de 4 días).
 * - Filtros por conductor, envío y modalidad (GPS Real vs Simulación).
 * - Restricciones de acceso basadas en roles (RBAC).
 * - Detección de discontinuidades temporales (pérdida de señal o paradas).
 */

export interface FiltrosHistorialGps {
  periodo: FiltroPeriodoHistorial; // '12h' | '24h' | '48h' | '2d' | '3d' | '4d' | 'personalizado'
  conductorUid?: string; // UID o 'todos'
  envioId?: string; // ID de envío o 'todos'
  modo?: 'todos' | 'gps_real' | 'simulado';
  usuarioActual?: { uid: string; rol?: string };
  fechaDesde?: string;
  fechaHasta?: string;
}

export interface DiscontinuidadGps {
  indice: number;
  puntoAnterior: RegistroHistorialGps;
  puntoSiguiente: RegistroHistorialGps;
  minutosSinSenal: number;
}

export interface MetricasRecorridoGps {
  totalPuntos: number;
  distanciaTotalKm: number;
  duracionMinutos: number;
  velocidadMaximaKmH: number;
  velocidadPromedioKmH: number;
  fechaInicio?: string;
  fechaFin?: string;
  discontinuidades: DiscontinuidadGps[];
}

/**
 * Umbral a partir del cual dos puntos consecutivos se consideran discontinuidad temporal
 * (por ejemplo, pérdida de cobertura en carretera o dispositivo apagado).
 */
export const UMBRAL_DISCONTINUIDAD_MINUTOS = 15;

/**
 * Calcula estadísticas y discontinuidades sobre una secuencia de puntos reales
 */
export function calcularMetricasRecorrido(puntos: RegistroHistorialGps[]): MetricasRecorridoGps {
  if (!puntos || puntos.length === 0) {
    return {
      totalPuntos: 0,
      distanciaTotalKm: 0,
      duracionMinutos: 0,
      velocidadMaximaKmH: 0,
      velocidadPromedioKmH: 0,
      discontinuidades: [],
    };
  }

  let distAcumuladaKm = 0;
  let velMax = 0;
  let sumaVel = 0;
  let conteoVel = 0;
  const discontinuidades: DiscontinuidadGps[] = [];

  for (let i = 0; i < puntos.length; i++) {
    const actual = puntos[i];
    if (actual.velocidad !== undefined && actual.velocidad >= 0) {
      if (actual.velocidad > velMax) velMax = actual.velocidad;
      sumaVel += actual.velocidad;
      conteoVel++;
    }

    if (i > 0) {
      const previo = puntos[i - 1];
      const d = calcularDistanciaKm(
        { lat: previo.lat, lng: previo.lng },
        { lat: actual.lat, lng: actual.lng }
      );
      distAcumuladaKm += d;

      // Evaluar salto temporal entre lecturas consecutivas
      const tPrevio = new Date(previo.timestamp || 0).getTime();
      const tActual = new Date(actual.timestamp || 0).getTime();
      if (tPrevio > 0 && tActual > tPrevio) {
        const diffMinutos = Math.round((tActual - tPrevio) / 60000);
        if (diffMinutos >= UMBRAL_DISCONTINUIDAD_MINUTOS) {
          discontinuidades.push({
            indice: i,
            puntoAnterior: previo,
            puntoSiguiente: actual,
            minutosSinSenal: diffMinutos,
          });
        }
      }
    }
  }

  const tInicio = new Date(puntos[0].timestamp || 0).getTime();
  const tFin = new Date(puntos[puntos.length - 1].timestamp || 0).getTime();
  const duracionMin = tFin > tInicio ? Math.round((tFin - tInicio) / 60000) : 0;
  const velProm = conteoVel > 0 ? Math.round((sumaVel / conteoVel) * 10) / 10 : 0;

  return {
    totalPuntos: puntos.length,
    distanciaTotalKm: Math.round(distAcumuladaKm * 100) / 100,
    duracionMinutos: duracionMin,
    velocidadMaximaKmH: Math.round(velMax * 10) / 10,
    velocidadPromedioKmH: velProm,
    fechaInicio: puntos[0].timestamp,
    fechaFin: puntos[puntos.length - 1].timestamp,
    discontinuidades,
  };
}

/**
 * Consulta avanzada del historial GPS conforme a las reglas:
 * - Filtra por 12h, 24h, 48h, 2d, 3d, 4d o rango personalizado.
 * - Aplica RBAC: si el usuario tiene rol 'conductor', únicamente puede consultar su propio historial.
 * - Filtra por conductor, envío y modalidad ('gps_real' vs 'simulado').
 * - Preserva el orden cronológico ascendente exacto sin inventar posiciones.
 */
export async function consultarHistorialGpsAvanzado(
  filtros: FiltrosHistorialGps
): Promise<RegistroHistorialGps[]> {
  const { periodo = '24h', conductorUid, envioId, modo = 'todos', usuarioActual, fechaDesde, fechaHasta } = filtros;

  // Cálculo de la marca de tiempo límite
  let fechaLimiteIso = '';
  let fechaHastaIso = '';

  if (periodo === 'personalizado' && fechaDesde) {
    fechaLimiteIso = new Date(fechaDesde).toISOString();
    if (fechaHasta) {
      fechaHastaIso = new Date(new Date(fechaHasta).getTime() + 86400000).toISOString();
    }
  } else {
    const horas = periodo === '12h' ? 12 : periodo === '24h' ? 24 : (periodo === '48h' || periodo === '2d') ? 48 : periodo === '3d' ? 72 : 96;
    const fechaLimiteMs = Date.now() - horas * 3600 * 1000;
    fechaLimiteIso = new Date(fechaLimiteMs).toISOString();
  }

  // Control RBAC: Si el usuario es conductor, restringir obligatoriamente a su propio UID
  const esConductor = usuarioActual?.rol === 'conductor';
  const targetConductorUid = esConductor ? usuarioActual?.uid : conductorUid;

  const puntos: RegistroHistorialGps[] = [];

  if (firebaseEnabled && db) {
    try {
      const colRef = collection(db, 'historial_gps');
      let snap;

      // Si se filtra por conductor (o es conductor logueado), usar query filtrada por índice
      if (targetConductorUid && targetConductorUid !== 'todos') {
        const q = query(colRef, where('conductorUid', '==', targetConductorUid));
        snap = await getDocs(q);
      } else {
        // Staff logístico / administrador consultando a todos los conductores
        snap = await getDocs(colRef);
      }

      snap.forEach((d) => {
        const data = d.data() as RegistroHistorialGps;
        if (!data.lat || !data.lng) return;

        // 1. Filtro temporal
        if (fechaLimiteIso && (!data.timestamp || data.timestamp < fechaLimiteIso)) return;
        if (fechaHastaIso && data.timestamp && data.timestamp > fechaHastaIso) return;

        // 2. Filtro por envío
        if (envioId && envioId !== 'todos' && data.envioId !== envioId) return;

        // 3. Filtro por modalidad (diferenciación estricta entre GPS Real y Simulación)
        if (modo !== 'todos' && data.modo !== modo) return;

        puntos.push({
          ...data,
          id: d.id,
        });
      });
    } catch (err) {
      console.warn('[GPS Service] Error al consultar Firestore /historial_gps:', err);
    }
  }

  // Ordenar cronológicamente (más antiguo al más reciente para reproducción y polilínea)
  puntos.sort((a, b) => (a.timestamp || '').localeCompare(b.timestamp || ''));

  return puntos;
}
