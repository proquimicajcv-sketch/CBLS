import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  AlertaEmergenciaCBLS,
  BrigadistaProfile,
  ChangeLogEntry,
  LocalMediaCapture,
  NotificacionInternaCBLS,
  SightingEntry,
  SpeciesRecord,
  SyncBatchLog,
} from './types/cbls';

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  },
  firebaseConfig.firestoreDatabaseId,
);

export const auth = getAuth(app);
export const storage = getStorage(app);
storage.maxUploadRetryTime = 5000;
storage.maxOperationRetryTime = 5000;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function sanitizeFirestoreId(raw: string, fallbackPrefix: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  if (!cleaned) {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  return cleaned.slice(0, 128);
}

export function toFirestoreSpeciesPayload(
  raw: SpeciesRecord,
  nowIso: string,
): SpeciesRecord {
  const id = sanitizeFirestoreId(raw.id, 'sp');
  const rawBioNotes =
    typeof raw.bioacoustics?.notes === 'string' ? raw.bioacoustics.notes.trim() : '';
  const bio: SpeciesRecord['bioacoustics'] = {
    hasCall: Boolean(raw.bioacoustics?.hasCall),
    notes: rawBioNotes.slice(0, 2000),
  };

  if (typeof raw.bioacoustics?.audioUrl === 'string' && raw.bioacoustics.audioUrl.trim()) {
    bio.audioUrl = raw.bioacoustics.audioUrl.trim().slice(0, 2000);
  }
  if (
    typeof raw.bioacoustics?.dominantFreqKhz === 'number' &&
    Number.isFinite(raw.bioacoustics.dominantFreqKhz)
  ) {
    bio.dominantFreqKhz = Math.max(0, Math.min(50, raw.bioacoustics.dominantFreqKhz));
  }
  if (
    raw.bioacoustics?.pulsePattern &&
    ['flute', 'pulse', 'whistle', 'chirp'].includes(raw.bioacoustics.pulsePattern)
  ) {
    bio.pulsePattern = raw.bioacoustics.pulsePattern;
  }

  const payload: SpeciesRecord = {
    id,
    catalogCode: String(raw.catalogCode || 'CBLS-SP-001').trim().slice(0, 64) || 'CBLS-SP-001',
    scientificName: String(raw.scientificName || '').trim().slice(0, 200),
    commonName: String(raw.commonName || '').trim().slice(0, 200),
    taxon: raw.taxon,
    iucn: raw.iucn,
    medicalAlert: Boolean(raw.medicalAlert),
    curationStatus: raw.curationStatus || 'Borrador local',
    isSample: true,
    photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl.trim().slice(0, 2000) : '',
    photoTag: raw.photoTag || 'Vista general',
    bioacoustics: bio,
    activityCycle:
      raw.activityCycle &&
      [
        'Diurna',
        'Nocturna',
        'Crepuscular',
        'Crepuscular/Nocturna',
        'Diurno/nocturno',
        'Permanente (Flora)',
        'Permanente (Fungi/Liquen)',
        'Floración',
        'Fructificación',
        'Vegetativa',
        'Con esporofitos',
        'Floración y brotes',
      ].includes(raw.activityCycle)
        ? raw.activityCycle
        : raw.taxon === 'Plantas'
          ? 'Permanente (Flora)'
          : raw.taxon === 'Hongos'
            ? 'Fructificación'
            : 'Diurna',
    ecology: {
      chromaticsAnatomy: String(raw.ecology?.chromaticsAnatomy || '').slice(0, 8000),
      ethologyBehavior: String(raw.ecology?.ethologyBehavior || '').slice(0, 8000),
      courtshipReproduction: String(raw.ecology?.courtshipReproduction || '').slice(0, 8000),
      interIntraRelations: String(raw.ecology?.interIntraRelations || '').slice(0, 8000),
      confirmedReferences: String(raw.ecology?.confirmedReferences || '').slice(0, 8000),
    },
    updatedAt: (raw.updatedAt || nowIso).slice(0, 64),
    synced: true,
  };

  if (typeof raw.botanicalGroup === 'string' && raw.botanicalGroup.trim()) {
    payload.botanicalGroup = raw.botanicalGroup.trim().slice(0, 160);
  }
  if (typeof raw.macroPhotoUrl === 'string' && raw.macroPhotoUrl.trim()) {
    payload.macroPhotoUrl = raw.macroPhotoUrl.trim().slice(0, 2000);
  }
  if (typeof raw.initialAbundanceNote === 'string' && raw.initialAbundanceNote.trim()) {
    payload.initialAbundanceNote = raw.initialAbundanceNote.trim().slice(0, 200);
  }
  if (typeof raw.videoUrl === 'string' && raw.videoUrl.trim()) {
    payload.videoUrl = raw.videoUrl.trim().slice(0, 2000);
  }
  if (typeof raw.featuredNote === 'string' && raw.featuredNote.trim()) {
    payload.featuredNote = raw.featuredNote.trim().slice(0, 500);
  }
  if (typeof raw.creatorName === 'string' && raw.creatorName.trim()) {
    payload.creatorName = raw.creatorName.trim().slice(0, 120);
  }

  return payload;
}

export function toFirestoreSightingPayload(raw: SightingEntry): SightingEntry {
  const id = sanitizeFirestoreId(raw.id, 'obs');
  const isPorIdentificar =
    raw.esPorIdentificar === true ||
    raw.especieId === null ||
    !raw.speciesId ||
    raw.speciesId === 'por-identificar';
  const resolvedSpeciesId = isPorIdentificar
    ? 'por-identificar'
    : sanitizeFirestoreId(raw.speciesId, 'sp');
  const payload: SightingEntry = {
    id,
    occurrenceId: String(
      raw.occurrenceId || `urn:catalog:CBLS:${new Date().getFullYear()}:OBS-${Date.now().toString().slice(-4)}`,
    ).slice(0, 160),
    speciesId: resolvedSpeciesId,
    individualCount: Math.max(1, Math.min(5000, Math.round(Number(raw.individualCount) || 1))),
    observedDate: String(raw.observedDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
    observedTime: String(raw.observedTime || '08:00').slice(0, 16),
    observer: String(raw.observer || 'Observador CBLS').trim().slice(0, 120) || 'Observador CBLS',
    latitude: Math.max(-90, Math.min(90, Number(raw.latitude) || 9.5525)),
    longitude: Math.max(-180, Math.min(180, Number(raw.longitude) || -83.8065)),
    elevationM: Math.max(0, Math.min(6000, Math.round(Number(raw.elevationM) || 1800))),
    locality:
      String(raw.locality || 'Sector Corredor Biológico Los Santos').trim().slice(0, 240) ||
      'Sector Corredor Biológico Los Santos',
    holdridgeZone: raw.holdridgeZone || 'bmh-MB',
    microhabitat: String(raw.microhabitat || '').trim().slice(0, 400),
    weatherCondition: raw.weatherCondition || 'Despejado',
    synced: true,
    createdAt: String(raw.createdAt || new Date().toISOString()).slice(0, 64),
  };

  if (
    raw.observationMethod &&
    [
      'En persona',
      'Bioacústica / Canto',
      'Rastro indirecto',
      'Cámara trampa',
      'Reporte de tercero',
    ].includes(raw.observationMethod)
  ) {
    payload.observationMethod = raw.observationMethod;
  }
  if (typeof raw.sourceDetail === 'string' && raw.sourceDetail.trim()) {
    payload.sourceDetail = raw.sourceDetail.trim().slice(0, 300);
  }
  if (
    raw.vitalStatus &&
    ['Vivo', 'Muerto / Atropellado', 'Herido / Rescate', 'Rastro sin individuo'].includes(
      raw.vitalStatus,
    )
  ) {
    payload.vitalStatus = raw.vitalStatus;
  }
  const isMortalityStatus =
    payload.vitalStatus === 'Muerto / Atropellado' ||
    payload.vitalStatus === 'Herido / Rescate';
  if (isMortalityStatus && raw.mortality) {
    const cause = String(raw.mortality.cause || '').trim().slice(0, 160);
    const roadType = String(raw.mortality.roadType || '').trim().slice(0, 160);
    const siteAction = String(raw.mortality.siteAction || '').trim().slice(0, 160);
    if (cause && roadType && siteAction) {
      payload.mortality = { cause, roadType, siteAction };
    }
  }
  if (
    raw.canton &&
    ['Tarrazú', 'Dota', 'León Cortés Castro', 'Zona de amortiguamiento'].includes(raw.canton)
  ) {
    payload.canton = raw.canton;
  }
  if (
    raw.brigadaUsuario &&
    [
      'Tarrazú',
      'Dota',
      'León Cortés',
      'Coordinador General',
      'Aliado Comunitario',
    ].includes(raw.brigadaUsuario)
  ) {
    payload.brigadaUsuario = raw.brigadaUsuario;
  }
  if (
    raw.rolObservador &&
    [
      'admin',
      'coordinador',
      'delegado_sector',
      'curador',
      'brigadista',
      'aliado',
    ].includes(raw.rolObservador)
  ) {
    payload.rolObservador = raw.rolObservador;
  }
  if (
    raw.estadoValidacion === 'pendiente_revision' ||
    raw.estadoValidacion === 'verificado'
  ) {
    payload.estadoValidacion = raw.estadoValidacion;
  }
  if (typeof raw.validadoPor === 'string' && raw.validadoPor.trim()) {
    payload.validadoPor = raw.validadoPor.trim().slice(0, 120);
  }
  if (typeof raw.rolValidador === 'string' && raw.rolValidador.trim()) {
    payload.rolValidador = raw.rolValidador.trim().slice(0, 64);
  }
  if (
    typeof raw.especialidadCurador === 'string' &&
    raw.especialidadCurador.trim()
  ) {
    payload.especialidadCurador = raw.especialidadCurador.trim().slice(0, 120);
  }
  if (typeof raw.fechaValidacion === 'string' && raw.fechaValidacion.trim()) {
    payload.fechaValidacion = raw.fechaValidacion.trim().slice(0, 64);
  }
  if (typeof raw.notaCurador === 'string' && raw.notaCurador.trim()) {
    payload.notaCurador = raw.notaCurador.trim().slice(0, 1000);
  }
  if (
    typeof raw.gpsAccuracyM === 'number' &&
    Number.isFinite(raw.gpsAccuracyM) &&
    raw.gpsAccuracyM >= 1
  ) {
    payload.gpsAccuracyM = Math.max(1, Math.min(5000, Math.round(raw.gpsAccuracyM)));
  }
  if (
    raw.idCertainty &&
    [
      'Confirmada en campo',
      'Requiere revisión curatorial',
      'Solo género / familia',
    ].includes(raw.idCertainty)
  ) {
    payload.idCertainty = raw.idCertainty;
  }
  if (typeof raw.demography === 'string' && raw.demography.trim()) {
    payload.demography = raw.demography.trim().slice(0, 200);
  }
  if (typeof raw.behavior === 'string' && raw.behavior.trim()) {
    payload.behavior = raw.behavior.trim().slice(0, 300);
  }
  if (typeof raw.notes === 'string' && raw.notes.trim()) {
    payload.notes = raw.notes.trim().slice(0, 2000);
  }
  if (typeof raw.photoUrl === 'string' && raw.photoUrl.trim()) {
    payload.photoUrl = raw.photoUrl.trim().slice(0, 2000);
  }
  if (typeof raw.videoUrl === 'string' && raw.videoUrl.trim()) {
    payload.videoUrl = raw.videoUrl.trim().slice(0, 2000);
  }
  if (typeof raw.audioUrl === 'string' && raw.audioUrl.trim()) {
    payload.audioUrl = raw.audioUrl.trim().slice(0, 2000);
  }
  if (typeof raw.localPhotoId === 'string' && raw.localPhotoId.trim()) {
    payload.localPhotoId = sanitizeFirestoreId(raw.localPhotoId, 'img');
  }
  if (typeof raw.localVideoId === 'string' && raw.localVideoId.trim()) {
    payload.localVideoId = sanitizeFirestoreId(raw.localVideoId, 'vid');
  }
  if (typeof raw.localAudioId === 'string' && raw.localAudioId.trim()) {
    payload.localAudioId = sanitizeFirestoreId(raw.localAudioId, 'aud');
  }
  if (typeof raw.localMediaSummary === 'string' && raw.localMediaSummary.trim()) {
    payload.localMediaSummary = raw.localMediaSummary.trim().slice(0, 300);
  }
  if (isPorIdentificar) {
    payload.esPorIdentificar = true;
    payload.requiereCuraduria = true;
    payload.nombreComun =
      (typeof raw.nombreComun === 'string' && raw.nombreComun.trim().slice(0, 160)) ||
      'Por identificar';
    payload.nombreCientifico =
      (typeof raw.nombreCientifico === 'string' &&
        raw.nombreCientifico.trim().slice(0, 160)) ||
      'Taxonomía pendiente';
  } else {
    if (typeof raw.esPorIdentificar === 'boolean') {
      payload.esPorIdentificar = false;
    }
    if (typeof raw.requiereCuraduria === 'boolean') {
      payload.requiereCuraduria = raw.requiereCuraduria;
    }
    if (typeof raw.nombreComun === 'string' && raw.nombreComun.trim()) {
      payload.nombreComun = raw.nombreComun.trim().slice(0, 160);
    }
    if (typeof raw.nombreCientifico === 'string' && raw.nombreCientifico.trim()) {
      payload.nombreCientifico = raw.nombreCientifico.trim().slice(0, 160);
    }
  }
  if (raw.modoCaptura === 'express' || raw.modoCaptura === 'completo') {
    payload.modoCaptura = raw.modoCaptura;
  }
  if (
    typeof raw.fotoTemporal === 'string' &&
    raw.fotoTemporal.startsWith('data:image/') &&
    raw.fotoTemporal.length <= 510_000
  ) {
    payload.fotoTemporal = raw.fotoTemporal;
  }
  if (typeof raw.fotoNombreArchivo === 'string' && raw.fotoNombreArchivo.trim()) {
    payload.fotoNombreArchivo = raw.fotoNombreArchivo.trim().slice(0, 160);
  }
  if (raw.ubicacionOculta === true) {
    payload.ubicacionOculta = true;
    const radius =
      typeof raw.radioProteccionKm === 'number' &&
      Number.isFinite(raw.radioProteccionKm) &&
      raw.radioProteccionKm >= 0.5 &&
      raw.radioProteccionKm <= 10
        ? Number(raw.radioProteccionKm.toFixed(2))
        : 1;
    payload.radioProteccionKm = radius;
    if (
      typeof raw.latitudAproximada === 'number' &&
      Number.isFinite(raw.latitudAproximada)
    ) {
      payload.latitudAproximada = Math.max(
        -90,
        Math.min(90, Number(raw.latitudAproximada.toFixed(4))),
      );
    }
    if (
      typeof raw.longitudAproximada === 'number' &&
      Number.isFinite(raw.longitudAproximada)
    ) {
      payload.longitudAproximada = Math.max(
        -180,
        Math.min(180, Number(raw.longitudAproximada.toFixed(4))),
      );
    }
    if (
      typeof raw.ubicacionOcultaPor === 'string' &&
      raw.ubicacionOcultaPor.trim()
    ) {
      payload.ubicacionOcultaPor = raw.ubicacionOcultaPor.trim().slice(0, 120);
    }
    if (
      typeof raw.fechaOcultacionUbicacion === 'string' &&
      raw.fechaOcultacionUbicacion.trim()
    ) {
      payload.fechaOcultacionUbicacion = raw.fechaOcultacionUbicacion
        .trim()
        .slice(0, 64);
    }
  } else if (raw.ubicacionOculta === false) {
    payload.ubicacionOculta = false;
  }
  if (
    typeof raw.coordenadasEditadasPor === 'string' &&
    raw.coordenadasEditadasPor.trim()
  ) {
    payload.coordenadasEditadasPor = raw.coordenadasEditadasPor
      .trim()
      .slice(0, 120);
  }
  if (
    typeof raw.fechaEdicionCoordenadas === 'string' &&
    raw.fechaEdicionCoordenadas.trim()
  ) {
    payload.fechaEdicionCoordenadas = raw.fechaEdicionCoordenadas
      .trim()
      .slice(0, 64);
  }

  return payload;
}

export async function uploadSightingMediaCapture(
  capture: LocalMediaCapture,
): Promise<string | null> {
  if (capture.uploadedUrl) return capture.uploadedUrl;
  try {
    const safeName = capture.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(
      storage,
      `cbls-sightings/${capture.sightingId}/${capture.id}_${safeName}`,
    );
    const snapshot = await uploadBytes(storageRef, capture.blob, {
      contentType: capture.mimeType || 'application/octet-stream',
    });
    const url = await getDownloadURL(snapshot.ref);
    return url;
  } catch {
    // Firebase Storage bucket may not allow unauthenticated uploads;
    // keep binary media safely stored in IndexedDB without blocking Firestore text/GPS sync.
    return null;
  }
}

export async function deleteSightingStoragePhotoIfOwned(
  photoUrl?: string | null,
): Promise<void> {
  if (!photoUrl || !photoUrl.includes('cbls-sightings/')) return;
  try {
    const storageRef = ref(storage, photoUrl);
    await deleteObject(storageRef);
  } catch {
    // Ignore if already deleted, local-only, or bucket permissions disallow delete
  }
}

export function toFirestoreChangeLogPayload(raw: ChangeLogEntry): ChangeLogEntry {
  const payload: ChangeLogEntry = {
    id: sanitizeFirestoreId(raw.id, 'chg'),
    actorName: String(raw.actorName || 'Observador CBLS').trim().slice(0, 120) || 'Observador CBLS',
    action: raw.action,
    target: String(raw.target || 'Registro').trim().slice(0, 240) || 'Registro',
    timestamp: String(raw.timestamp || new Date().toISOString()).slice(0, 64),
  };
  if (typeof raw.details === 'string' && raw.details.trim()) {
    payload.details = raw.details.trim().slice(0, 400);
  }
  return payload;
}

export function toFirestoreSyncLogPayload(raw: SyncBatchLog): SyncBatchLog {
  return {
    batchHash: sanitizeFirestoreId(raw.batchHash, 'batch').slice(0, 64),
    timestamp: String(raw.timestamp || new Date().toISOString()).slice(0, 64),
    recordsSynced: Math.max(0, Math.min(50000, Math.round(Number(raw.recordsSynced) || 0))),
    deviceProfile:
      String(raw.deviceProfile || 'Dispositivo CBLS').trim().slice(0, 120) || 'Dispositivo CBLS',
  };
}

export function toFirestoreBrigadistaPayload(
  raw: BrigadistaProfile,
): BrigadistaProfile {
  const id = sanitizeFirestoreId(raw.id, 'usr');
  const nowIso = new Date().toISOString();
  const cleanName = String(raw.nombre || '').trim().toLowerCase();
  const rawRol = String(raw.rol || '').trim().toLowerCase();
  const resolvedRol =
    cleanName === 'jorge c' || rawRol === 'admin' || Boolean(raw.isAdmin)
      ? 'admin'
      : cleanName === 'eriks' ||
          rawRol === 'coordinador' ||
          rawRol === 'coordinador_general'
        ? 'coordinador'
        : rawRol === 'delegado_sector' || rawRol === 'delegado de sector'
          ? 'delegado_sector'
          : rawRol === 'curador' ||
              rawRol === 'curador taxonómico' ||
              rawRol === 'curador taxonomico'
            ? 'curador'
            : rawRol === 'aliado' || rawRol === 'aliado comunitario'
              ? 'aliado'
              : 'brigadista';
  const isAdmin = resolvedRol === 'admin';
  const brigada =
    cleanName === 'eriks' || raw.brigada === 'Coordinador General'
      ? 'Coordinador General'
      : resolvedRol === 'aliado' || raw.brigada === 'Aliado Comunitario'
        ? 'Aliado Comunitario'
        : raw.brigada === 'Dota' || raw.brigada === 'León Cortés'
          ? raw.brigada
          : 'Tarrazú';
  const estadoAprobacion =
    resolvedRol === 'admin' || resolvedRol === 'coordinador'
      ? 'aprobado'
      : raw.estadoAprobacion === 'pendiente' ||
          raw.estadoAprobacion === 'rechazado' ||
          raw.estadoAprobacion === 'eliminado'
        ? raw.estadoAprobacion
        : 'aprobado';
  const cleanPin = String(raw.pin || '')
    .replace(/\D/g, '')
    .slice(0, 4)
    .padStart(4, '0');

  const payload: BrigadistaProfile = {
    id,
    nombre: String(raw.nombre || 'Brigadista CBLS').trim().slice(0, 80) || 'Brigadista CBLS',
    brigada,
    pin: cleanPin,
    rol: resolvedRol,
    isAdmin,
    estadoAprobacion,
    creadoEn: String(raw.creadoEn || nowIso).slice(0, 64),
    actualizadoEn: String(raw.actualizadoEn || nowIso).slice(0, 64),
  };

  if (typeof raw.aprobadoPor === 'string' && raw.aprobadoPor.trim()) {
    payload.aprobadoPor = raw.aprobadoPor.trim().slice(0, 120);
  }
  if (
    resolvedRol === 'curador' &&
    typeof raw.especialidadCurador === 'string' &&
    raw.especialidadCurador.trim()
  ) {
    payload.especialidadCurador = raw.especialidadCurador.trim().slice(0, 120);
  }
  if (
    resolvedRol === 'curador' &&
    typeof raw.designadoPor === 'string' &&
    raw.designadoPor.trim()
  ) {
    payload.designadoPor = raw.designadoPor.trim().slice(0, 120);
  }
  if (Array.isArray(raw.notificaciones) && raw.notificaciones.length > 0) {
    const cleanNotifs: NotificacionInternaCBLS[] = raw.notificaciones
      .slice(0, 20)
      .map((n, index) => {
        const item: NotificacionInternaCBLS = {
          id: sanitizeFirestoreId(n.id || `notif_${Date.now()}_${index}`, 'notif'),
          mensaje: String(n.mensaje || 'Actualización CBLS').trim().slice(0, 400) || 'Actualización CBLS',
          leido: Boolean(n.leido),
          fecha: String(n.fecha || nowIso).slice(0, 64),
        };
        if (
          n.tipo === 'validacion' ||
          n.tipo === 'emergencia' ||
          n.tipo === 'rol' ||
          n.tipo === 'sistema'
        ) {
          item.tipo = n.tipo;
        }
        return item;
      });
    payload.notificaciones = cleanNotifs;
  } else if (Array.isArray(raw.notificaciones)) {
    payload.notificaciones = [];
  }
  if (raw.esBaseInicial !== undefined) {
    payload.esBaseInicial = Boolean(raw.esBaseInicial);
  }

  return payload;
}

export function toFirestoreEmergencyAlertPayload(
  raw: AlertaEmergenciaCBLS,
): AlertaEmergenciaCBLS {
  const id = sanitizeFirestoreId(raw.id, 'alerta');
  const nowIso = new Date().toISOString();
  const validBrigada =
    raw.brigada === 'Tarrazú' ||
    raw.brigada === 'Dota' ||
    raw.brigada === 'León Cortés' ||
    raw.brigada === 'Coordinador General' ||
    raw.brigada === 'Aliado Comunitario'
      ? raw.brigada
      : 'Tarrazú';
  const validRol =
    raw.rol === 'admin' ||
    raw.rol === 'coordinador' ||
    raw.rol === 'delegado_sector' ||
    raw.rol === 'curador' ||
    raw.rol === 'brigadista'
      ? raw.rol
      : 'brigadista';

  const payload: AlertaEmergenciaCBLS = {
    id,
    emisor: String(raw.emisor || 'Brigadista CBLS').trim().slice(0, 120) || 'Brigadista CBLS',
    brigada: validBrigada,
    rol: validRol,
    lat: Math.max(-90, Math.min(90, Number(raw.lat) || 9.5525)),
    lng: Math.max(-180, Math.min(180, Number(raw.lng) || -83.8065)),
    altitud: Math.max(-500, Math.min(6000, Math.round(Number(raw.altitud) || 0))),
    precisionMetros: Math.max(
      0,
      Math.min(50000, Math.round(Number(raw.precisionMetros) || 0)),
    ),
    estado: raw.estado === 'atendida' ? 'atendida' : 'activa',
    timestamp: String(raw.timestamp || nowIso).slice(0, 64),
  };

  if (typeof raw.nota === 'string' && raw.nota.trim()) {
    payload.nota = raw.nota.trim().slice(0, 400);
  }
  if (typeof raw.atendidaPor === 'string' && raw.atendidaPor.trim()) {
    payload.atendidaPor = raw.atendidaPor.trim().slice(0, 120);
  }
  if (typeof raw.fechaAtencion === 'string' && raw.fechaAtencion.trim()) {
    payload.fechaAtencion = raw.fechaAtencion.trim().slice(0, 64);
  }

  return payload;
}

