import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  disableNetwork,
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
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

// Singleton Firebase app guard prevents duplicate initialization across HMR/tab lifecycles
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Use memoryLocalCache in Firestore SDK because Bitácora CBLS already persists 100% of
// species, sightings, pending outbox queue, and offline media in its own IndexedDB
// (bitacora_cbls_db) + Cache Storage (cbls-especies-v1). This prevents parallel multi-tab
// Firestore IndexedDB persistence races that trigger INTERNAL ASSERTION FAILED (ID: b815).
const globalStore = globalThis as typeof globalThis & {
  __cblsFirestoreInstance?: Firestore;
};

function getOrInitializeFirestoreSingleton(): Firestore {
  if (globalStore.__cblsFirestoreInstance) {
    return globalStore.__cblsFirestoreInstance;
  }
  try {
    const instance = initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId,
    );
    globalStore.__cblsFirestoreInstance = instance;
    return instance;
  } catch {
    const existing = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    globalStore.__cblsFirestoreInstance = existing;
    return existing;
  }
}

export const db = getOrInitializeFirestoreSingleton();

export const auth = getAuth(app);
export const storage = getStorage(app);
storage.maxUploadRetryTime = 5000;
storage.maxOperationRetryTime = 5000;

// Serialized Firestore network state coordinator: avoids overlapping disableNetwork/enableNetwork
// calls when toggling "En vivo" or recovering across tabs (major trigger of b815 assertion).
let firestoreNetworkPaused = false;
let firestoreNetworkTransitionQueue: Promise<void> = Promise.resolve();

export function isFirestoreNetworkPaused(): boolean {
  return firestoreNetworkPaused;
}

export function safeDisableFirestoreNetwork(): Promise<void> {
  firestoreNetworkTransitionQueue = firestoreNetworkTransitionQueue
    .catch(() => undefined)
    .then(async () => {
      if (firestoreNetworkPaused) return;
      firestoreNetworkPaused = true;
      try {
        await disableNetwork(db);
      } catch (err) {
        // Keep paused flag active so automatic retries stay halted even if SDK threw b815
        console.warn('Firestore disableNetwork capturado de forma segura:', err);
      }
    });
  return firestoreNetworkTransitionQueue;
}

export function safeEnableFirestoreNetwork(force = false): Promise<void> {
  firestoreNetworkTransitionQueue = firestoreNetworkTransitionQueue
    .catch(() => undefined)
    .then(async () => {
      if (!force && !firestoreNetworkPaused) return;
      try {
        await enableNetwork(db);
        firestoreNetworkPaused = false;
      } catch (err) {
        if (isFirestoreInternalAssertionError(err)) {
          firestoreNetworkPaused = true;
        }
        throw err;
      }
    });
  return firestoreNetworkTransitionQueue;
}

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
  if (firestoreNetworkPaused) return;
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

/**
 * Recursively strips `undefined` values, `NaN`, and raw binary `Blob`/`File`
 * objects so Firestore never rejects a document payload.
 */
export function stripUndefinedAndBinary<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return undefined as unknown as T;
  }
  if (typeof File !== 'undefined' && value instanceof File) {
    return undefined as unknown as T;
  }
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripUndefinedAndBinary(item))
      .filter((item) => item !== undefined) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof Blob !== 'undefined' && v instanceof Blob) continue;
      if (typeof File !== 'undefined' && v instanceof File) continue;
      const cleaned = stripUndefinedAndBinary(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out as T;
  }
  return value;
}

export interface FormattedFirebaseError {
  code: string;
  message: string;
}

/**
 * Detects Firestore SDK internal state crashes such as
 * `FIRESTORE (...) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)` or `(ID: ca9)`
 * so the app can stop network retry loops, enter cooldown, and keep local IndexedDB safe.
 */
export function extractFirestoreAssertionId(error: unknown): string | null {
  const rawObj =
    error && typeof error === 'object'
      ? (error as { message?: string; stack?: string })
      : null;
  const text =
    error instanceof Error
      ? `${error.message || ''} ${error.stack || ''}`
      : typeof rawObj?.message === 'string'
        ? `${rawObj.message} ${rawObj.stack || ''}`
        : String(error || '');
  const match = text.match(/\(?\s*ID:\s*([a-zA-Z0-9_-]{2,16})\s*\)?/i);
  return match?.[1] || null;
}

export function isFirestoreInternalAssertionError(error: unknown): boolean {
  const rawObj =
    error && typeof error === 'object'
      ? (error as { code?: string; message?: string; name?: string; stack?: string })
      : null;
  const code = String(rawObj?.code || '').trim().toLowerCase();
  const msg = (
    error instanceof Error
      ? `${error.name || ''} ${error.message || ''} ${error.stack || ''}`
      : typeof rawObj?.message === 'string'
        ? `${rawObj.name || ''} ${rawObj.message} ${rawObj.stack || ''}`
        : String(error || '')
  ).toLowerCase();

  return (
    msg.includes('internal assertion failed') ||
    (msg.includes('firestore') && msg.includes('unexpected state')) ||
    msg.includes('id: b815') ||
    msg.includes('id: ca9') ||
    msg.includes('(b815)') ||
    msg.includes('(ca9)') ||
    (code === 'internal' &&
      (msg.includes('assertion') || msg.includes('unexpected state') || msg.includes('firestore')))
  );
}

/**
 * Detects Firestore quota/rate-limit exhaustion errors (`resource-exhausted`,
 * `quota-exceeded`, HTTP 429, or "Quota exceeded") so callers can switch
 * silently to local IndexedDB cache with exponential cooldown backoff.
 */
export function isFirestoreQuotaExhaustedError(error: unknown): boolean {
  const rawObj =
    error && typeof error === 'object'
      ? (error as { code?: string; message?: string })
      : null;
  const code = String(rawObj?.code || '').trim().toLowerCase();
  const msg = (
    error instanceof Error
      ? error.message
      : typeof rawObj?.message === 'string'
        ? rawObj.message
        : String(error || '')
  ).toLowerCase();

  return (
    code === 'resource-exhausted' ||
    code === 'quota-exceeded' ||
    code === 'storage/quota-exceeded' ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota-exceeded') ||
    msg.includes('quota exceeded') ||
    msg.includes('free daily') ||
    msg.includes('429')
  );
}

/**
 * Translates exact Firebase Firestore / Storage errors into clear, actionable
 * Spanish diagnostics preserving the exact error code.
 */
export function formatFirebaseSyncError(error: unknown): FormattedFirebaseError {
  if (isFirestoreInternalAssertionError(error)) {
    const assertionId = extractFirestoreAssertionId(error);
    return {
      code: 'internal-assertion',
      message: `Error interno de sincronización Firestore${
        assertionId ? ` (ID: ${assertionId})` : ''
      }. Se detuvieron los reintentos automáticos; tu cola local y archivos permanecen seguros en IndexedDB.`,
    };
  }

  const rawObj =
    error && typeof error === 'object'
      ? (error as { code?: string; message?: string; name?: string })
      : null;
  const rawCode = String(rawObj?.code || '').trim().toLowerCase();
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof rawObj?.message === 'string'
        ? rawObj.message
        : String(error || 'Error desconocido');
  const lowerMsg = rawMessage.toLowerCase();

  const code =
    rawCode ||
    (lowerMsg.includes('permission-denied') || lowerMsg.includes('missing or insufficient permissions')
      ? 'permission-denied'
      : lowerMsg.includes('storage/unauthorized') || lowerMsg.includes('403')
        ? 'storage/unauthorized'
        : lowerMsg.includes('storage/unauthenticated') || lowerMsg.includes('401')
          ? 'storage/unauthenticated'
          : lowerMsg.includes('storage/retry-limit-exceeded')
            ? 'storage/retry-limit-exceeded'
            : lowerMsg.includes('storage/quota-exceeded')
              ? 'storage/quota-exceeded'
              : lowerMsg.includes('resource-exhausted') ||
                  lowerMsg.includes('quota-exceeded') ||
                  lowerMsg.includes('quota exceeded') ||
                  lowerMsg.includes('free daily') ||
                  lowerMsg.includes('429')
                ? 'resource-exhausted'
                : lowerMsg.includes('deadline-exceeded') || lowerMsg.includes('timeout') || lowerMsg.includes('timed out')
                  ? 'deadline-exceeded'
                  : lowerMsg.includes('unavailable') || lowerMsg.includes('offline') || lowerMsg.includes('failed to fetch') || lowerMsg.includes('network')
                    ? 'unavailable'
                    : lowerMsg.includes('invalid-argument') || lowerMsg.includes('unsupported field value')
                      ? 'invalid-argument'
                      : lowerMsg.includes('file-too-large')
                        ? 'file-too-large'
                        : 'sync-error');

  if (code === 'permission-denied') {
    return {
      code,
      message: `Permisos rechazados por Firestore (${code}). Verifica sesión o reglas de escritura.`,
    };
  }
  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return {
      code,
      message: `Firebase Storage rechazó la subida por permisos (${code}). El archivo permanece seguro en IndexedDB.`,
    };
  }
  if (code === 'storage/retry-limit-exceeded' || code === 'deadline-exceeded') {
    return {
      code,
      message: `Tiempo de espera agotado en red móvil/LTE (${code}). Reintenta con mejor señal o Wi‑Fi.`,
    };
  }
  if (code === 'storage/quota-exceeded' || code === 'resource-exhausted' || code === 'quota-exceeded') {
    return {
      code: code === 'quota-exceeded' ? 'resource-exhausted' : code,
      message: `Cuota o límite temporal alcanzado en Firebase (${code}).`,
    };
  }
  if (
    code === 'storage/unknown' ||
    code === 'storage/object-not-found' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found'
  ) {
    return {
      code,
      message: `Firebase Storage no está habilitado en este proyecto (${code}). Las fotografías se sincronizan directamente vía Firestore.`,
    };
  }
  if (code === 'unavailable') {
    return {
      code,
      message: `Sin conexión estable con Firebase (${code}). Tus registros siguen seguros localmente.`,
    };
  }
  if (code === 'invalid-argument' || code === 'failed-precondition') {
    return {
      code,
      message: `Formato de documento rechazado por Firebase (${code}): ${rawMessage.slice(0, 140)}`,
    };
  }
  if (code === 'file-too-large') {
    return {
      code,
      message: rawMessage,
    };
  }
  return {
    code,
    message: `Error de Firebase (${code}): ${rawMessage.slice(0, 160)}`,
  };
}

export function isFirebaseStorageUnavailableError(
  code?: string,
  message?: string,
): boolean {
  const c = String(code || '').toLowerCase();
  const m = String(message || '').toLowerCase();
  return (
    c === 'storage/unknown' ||
    c === 'storage/bucket-not-found' ||
    c === 'storage/project-not-found' ||
    c === 'storage/unauthorized' ||
    c === 'storage/unauthenticated' ||
    c === 'storage/retry-limit-exceeded' ||
    c === 'storage/unavailable' ||
    c === 'storage/timeout' ||
    m.includes('storage/unknown') ||
    m.includes('retry-limit') ||
    m.includes('bucket') ||
    m.includes('server response') ||
    m.includes('no está habilitado') ||
    m.includes('no respondió a tiempo')
  );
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
  if (raw.taxon === 'Mamíferos') {
    if (typeof raw.huellaUrl === 'string' && raw.huellaUrl.trim()) {
      payload.huellaUrl = raw.huellaUrl.trim().slice(0, 2000);
    }
    if (
      typeof raw.huellaDescripcion === 'string' &&
      raw.huellaDescripcion.trim()
    ) {
      payload.huellaDescripcion = raw.huellaDescripcion.trim().slice(0, 2000);
    }
    if (typeof raw.huellaTamano === 'string' && raw.huellaTamano.trim()) {
      payload.huellaTamano = raw.huellaTamano.trim().slice(0, 160);
    }
    if (typeof raw.huellaNotas === 'string' && raw.huellaNotas.trim()) {
      payload.huellaNotas = raw.huellaNotas.trim().slice(0, 2000);
    }
  }
  if (typeof raw.sonidoUrl === 'string' && raw.sonidoUrl.trim()) {
    payload.sonidoUrl = raw.sonidoUrl.trim().slice(0, 2000);
  }
  if (typeof raw.sonidoDescripcion === 'string' && raw.sonidoDescripcion.trim()) {
    payload.sonidoDescripcion = raw.sonidoDescripcion.trim().slice(0, 1000);
  }
  if (typeof raw.sonidoCredito === 'string' && raw.sonidoCredito.trim()) {
    payload.sonidoCredito = raw.sonidoCredito.trim().slice(0, 300);
  }
  if (typeof raw.fotoCredito === 'string' && raw.fotoCredito.trim()) {
    payload.fotoCredito = raw.fotoCredito.trim().slice(0, 300);
  }
  if (typeof raw.fotoLicencia === 'string' && raw.fotoLicencia.trim()) {
    payload.fotoLicencia = raw.fotoLicencia.trim().slice(0, 160);
  }
  if (typeof raw.fotoFuenteUrl === 'string' && raw.fotoFuenteUrl.trim()) {
    payload.fotoFuenteUrl = raw.fotoFuenteUrl.trim().slice(0, 2000);
  }
  if (typeof raw.dimorfismoSexual === 'boolean') {
    payload.dimorfismoSexual = raw.dimorfismoSexual;
  }
  if (typeof raw.fotoMachoUrl === 'string' && raw.fotoMachoUrl.trim()) {
    payload.fotoMachoUrl = raw.fotoMachoUrl.trim().slice(0, 380000);
  }
  if (typeof raw.fotoMachoCredito === 'string' && raw.fotoMachoCredito.trim()) {
    payload.fotoMachoCredito = raw.fotoMachoCredito.trim().slice(0, 300);
  }
  if (typeof raw.fotoHembraUrl === 'string' && raw.fotoHembraUrl.trim()) {
    payload.fotoHembraUrl = raw.fotoHembraUrl.trim().slice(0, 380000);
  }
  if (typeof raw.fotoHembraCredito === 'string' && raw.fotoHembraCredito.trim()) {
    payload.fotoHembraCredito = raw.fotoHembraCredito.trim().slice(0, 300);
  }
  if (typeof raw.diferenciasSexuales === 'string' && raw.diferenciasSexuales.trim()) {
    payload.diferenciasSexuales = raw.diferenciasSexuales.trim().slice(0, 1500);
  }
  if (typeof raw.tieneMelanismo === 'boolean') {
    payload.tieneMelanismo = raw.tieneMelanismo;
  }
  if (typeof raw.fotoMelanismoUrl === 'string' && raw.fotoMelanismoUrl.trim()) {
    payload.fotoMelanismoUrl = raw.fotoMelanismoUrl.trim().slice(0, 380000);
  }
  if (typeof raw.fotoMelanismoCredito === 'string' && raw.fotoMelanismoCredito.trim()) {
    payload.fotoMelanismoCredito = raw.fotoMelanismoCredito.trim().slice(0, 300);
  }
  if (typeof raw.notaMelanismo === 'string' && raw.notaMelanismo.trim()) {
    payload.notaMelanismo = raw.notaMelanismo.trim().slice(0, 1500);
  }
  if (typeof raw.registroRaro === 'boolean') {
    payload.registroRaro = raw.registroRaro;
  }
  if (typeof raw.creatorName === 'string' && raw.creatorName.trim()) {
    payload.creatorName = raw.creatorName.trim().slice(0, 120);
  }
  if (
    raw.estatusMigratorio &&
    ['residente', 'migratoria_boreal', 'de_paso', 'por_confirmar'].includes(
      raw.estatusMigratorio,
    )
  ) {
    payload.estatusMigratorio = raw.estatusMigratorio;
  }
  payload.regionBiogeografica =
    raw.regionBiogeografica &&
    [
      'CBLS / Montano',
      'Caribe / Llanuras del Norte',
      'Pacífico Seco',
      'Pacífico Sur / Osa',
      'Tierras Bajas (Ambas Vertientes)',
      'Dulceacuícola',
      'Marino / Costero',
    ].includes(raw.regionBiogeografica)
      ? raw.regionBiogeografica
      : 'CBLS / Montano';

  return stripUndefinedAndBinary(payload);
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
  if (
    raw.tipoEvidencia &&
    [
      'Avistamiento directo',
      'Huella / Rastro',
      'Excreta',
      'Muda / Restos',
      'Canto / Vocalización',
    ].includes(raw.tipoEvidencia)
  ) {
    payload.tipoEvidencia = raw.tipoEvidencia;
  }
  if (raw.preSugeridaPorIA === true) {
    payload.preSugeridaPorIA = true;
    if (
      raw.confianzaSugerenciaIA &&
      ['Alta', 'Media', 'Baja'].includes(raw.confianzaSugerenciaIA)
    ) {
      payload.confianzaSugerenciaIA = raw.confianzaSugerenciaIA;
    }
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
  if (
    raw.estadoCuraduria === 'verificado' ||
    raw.estadoCuraduria === 'pendiente_sp' ||
    raw.estadoCuraduria === 'devuelto'
  ) {
    payload.estadoCuraduria = raw.estadoCuraduria;
  }
  const VALID_CURATION_CODES = [
    'foto_borrosa',
    'sin_angulos',
    'sin_contexto',
    'complejo_sp',
    'audio_incompleto',
    'bioseguridad_revision',
    'otro',
  ];
  if (
    typeof raw.motivoCuraduriaCodigo === 'string' &&
    VALID_CURATION_CODES.includes(raw.motivoCuraduriaCodigo)
  ) {
    payload.motivoCuraduriaCodigo = raw.motivoCuraduriaCodigo;
  }
  if (Array.isArray(raw.motivosCuraduriaCodigos)) {
    const cleanCodes = Array.from(
      new Set(
        (raw.motivosCuraduriaCodigos as unknown[]).filter(
          (code): code is NonNullable<SightingEntry['motivoCuraduriaCodigo']> =>
            typeof code === 'string' && VALID_CURATION_CODES.includes(code),
        ),
      ),
    ).slice(0, 7);
    if (cleanCodes.length > 0) {
      payload.motivosCuraduriaCodigos = cleanCodes;
      if (!payload.motivoCuraduriaCodigo) {
        payload.motivoCuraduriaCodigo = cleanCodes[0];
      }
    }
  }
  if (
    typeof raw.motivoCuraduriaDetalle === 'string' &&
    raw.motivoCuraduriaDetalle.trim()
  ) {
    payload.motivoCuraduriaDetalle = raw.motivoCuraduriaDetalle.trim().slice(0, 600);
  }
  if (
    typeof raw.sugerenciaRecaptura === 'string' &&
    raw.sugerenciaRecaptura.trim()
  ) {
    payload.sugerenciaRecaptura = raw.sugerenciaRecaptura.trim().slice(0, 600);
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
  payload.estatusMigratorio =
    raw.estatusMigratorio &&
    ['residente', 'migratoria_boreal', 'de_paso', 'por_confirmar'].includes(
      raw.estatusMigratorio,
    )
      ? raw.estatusMigratorio
      : 'por_confirmar';
  if (
    raw.regionBiogeografica &&
    [
      'CBLS / Montano',
      'Caribe / Llanuras del Norte',
      'Pacífico Seco',
      'Pacífico Sur / Osa',
      'Tierras Bajas (Ambas Vertientes)',
      'Dulceacuícola',
      'Marino / Costero',
    ].includes(raw.regionBiogeografica)
  ) {
    payload.regionBiogeografica = raw.regionBiogeografica;
  }
  if (typeof raw.alertaRangoGeografico === 'boolean') {
    payload.alertaRangoGeografico = raw.alertaRangoGeografico;
  }
  if (typeof raw.revisionPrioritaria === 'boolean') {
    payload.revisionPrioritaria = raw.revisionPrioritaria;
  }
  if (raw.ambitoRegistro === 'cbls' || raw.ambitoRegistro === 'externo') {
    payload.ambitoRegistro = raw.ambitoRegistro;
    payload.enCbls = raw.ambitoRegistro === 'cbls';
  } else if (typeof raw.enCbls === 'boolean') {
    payload.enCbls = raw.enCbls;
    payload.ambitoRegistro = raw.enCbls ? 'cbls' : 'externo';
  }
  if (typeof raw.corredorNombre === 'string' && raw.corredorNombre.trim()) {
    payload.corredorNombre = raw.corredorNombre.trim().slice(0, 180);
  }
  if (typeof raw.sitioExterno === 'string' && raw.sitioExterno.trim()) {
    payload.sitioExterno = raw.sitioExterno.trim().slice(0, 240);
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
  if (
    typeof raw.photoUrl === 'string' &&
    raw.photoUrl.trim() &&
    raw.photoUrl.trim() !== 'firestore:fotoTemporal'
  ) {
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
  if (raw.destacadoEnMapa === true) {
    payload.destacadoEnMapa = true;
    if (
      typeof raw.destacadoEnMapaPor === 'string' &&
      raw.destacadoEnMapaPor.trim()
    ) {
      payload.destacadoEnMapaPor = raw.destacadoEnMapaPor.trim().slice(0, 120);
    }
    if (
      typeof raw.fechaDestacadoEnMapa === 'string' &&
      raw.fechaDestacadoEnMapa.trim()
    ) {
      payload.fechaDestacadoEnMapa = raw.fechaDestacadoEnMapa
        .trim()
        .slice(0, 64);
    }
  } else if (raw.destacadoEnMapa === false) {
    payload.destacadoEnMapa = false;
  }

  return stripUndefinedAndBinary(payload);
}

const MAX_PHOTO_COMPRESS_BYTES = 600 * 1024; // 600 KB
const MAX_VIDEO_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_AUDIO_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export interface PreparedMediaResult {
  ok: boolean;
  capture: LocalMediaCapture;
  compressed?: boolean;
  errorCode?: string;
  errorMessage?: string;
}

async function compressPhotoBlobForUpload(
  blob: Blob,
  maxDim = 1280,
  quality = 0.8,
): Promise<Blob | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  try {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('No se pudo decodificar la imagen para compresión.'));
        el.src = objectUrl;
      });
      const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round((img.width || maxDim) * ratio));
      const height = Math.max(1, Math.round((img.height || maxDim) * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, width, height);
      const outBlob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((res) => resolve(res), 'image/jpeg', quality);
      });
      if (!outBlob || outBlob.size === 0) return null;
      return outBlob;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Encodes a photo Blob into a compact JPEG Data URL (<= 480 KB chars) suitable for
 * syncing in Firestore `fotoTemporal` when Firebase Storage bucket is not enabled.
 */
export async function encodePhotoBlobToFirestoreDataUrl(
  blob: Blob,
): Promise<string | null> {
  const MAX_DATA_URL_CHARS = 480_000;
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1024, quality: 0.78 },
    { maxDim: 840, quality: 0.68 },
    { maxDim: 640, quality: 0.58 },
  ];

  for (const step of attempts) {
    const compressed = await compressPhotoBlobForUpload(
      blob,
      step.maxDim,
      step.quality,
    );
    const candidate = compressed || blob;
    const dataUrl = await blobToDataUrl(candidate);
    if (
      dataUrl &&
      dataUrl.startsWith('data:image/') &&
      dataUrl.length <= MAX_DATA_URL_CHARS
    ) {
      return dataUrl;
    }
  }

  return null;
}

/**
 * Validates size limits and compresses oversized local photo blobs before upload
 * so slow LTE connections on iPhone/Android succeed reliably.
 */
export async function prepareLocalMediaForUpload(
  capture: LocalMediaCapture,
): Promise<PreparedMediaResult> {
  if (!capture.blob || capture.blob.size === 0) {
    return {
      ok: false,
      capture,
      errorCode: 'empty-media',
      errorMessage: `El archivo "${capture.fileName}" está vacío o dañado en almacenamiento local.`,
    };
  }

  if (capture.kind === 'photo') {
    const needsCompression =
      capture.blob.size > MAX_PHOTO_COMPRESS_BYTES ||
      (capture.mimeType && !capture.mimeType.includes('jpeg') && capture.blob.size > 300 * 1024);

    if (needsCompression) {
      const compressedBlob = await compressPhotoBlobForUpload(capture.blob, 1280, 0.8);
      if (compressedBlob && compressedBlob.size < capture.blob.size) {
        return {
          ok: true,
          compressed: true,
          capture: {
            ...capture,
            blob: compressedBlob,
            mimeType: 'image/jpeg',
            sizeBytes: compressedBlob.size,
          },
        };
      }
    }

    if (capture.blob.size > 10 * 1024 * 1024) {
      const mb = (capture.blob.size / (1024 * 1024)).toFixed(1);
      return {
        ok: false,
        capture,
        errorCode: 'file-too-large',
        errorMessage: `Foto "${capture.fileName}" pesa ${mb} MB (máximo 10 MB tras compresión).`,
      };
    }
    return { ok: true, capture };
  }

  if (capture.kind === 'video' && capture.blob.size > MAX_VIDEO_UPLOAD_BYTES) {
    const mb = (capture.blob.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      capture,
      errorCode: 'file-too-large',
      errorMessage: `Video "${capture.fileName}" pesa ${mb} MB (límite de subida móvil: 15 MB).`,
    };
  }

  if (capture.kind === 'audio' && capture.blob.size > MAX_AUDIO_UPLOAD_BYTES) {
    const mb = (capture.blob.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      capture,
      errorCode: 'file-too-large',
      errorMessage: `Audio "${capture.fileName}" pesa ${mb} MB (límite de subida móvil: 8 MB).`,
    };
  }

  return { ok: true, capture };
}

export interface MediaUploadResult {
  ok: boolean;
  url?: string;
  errorCode?: string;
  errorMessage?: string;
  updatedCapture?: LocalMediaCapture;
}

export async function uploadSightingMediaCapture(
  capture: LocalMediaCapture,
): Promise<MediaUploadResult> {
  if (capture.uploadedUrl) {
    return { ok: true, url: capture.uploadedUrl, updatedCapture: capture };
  }

  const prepared = await prepareLocalMediaForUpload(capture);
  if (!prepared.ok) {
    return {
      ok: false,
      errorCode: prepared.errorCode || 'file-too-large',
      errorMessage: prepared.errorMessage || 'Archivo multimedia no válido para subida.',
      updatedCapture: prepared.capture,
    };
  }

  const targetCapture = prepared.capture;
  try {
    const safeName = targetCapture.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(
      storage,
      `cbls-sightings/${targetCapture.sightingId}/${targetCapture.id}_${safeName}`,
    );
    const uploadPromise = (async () => {
      const snapshot = await uploadBytes(storageRef, targetCapture.blob, {
        contentType: targetCapture.mimeType || 'application/octet-stream',
      });
      return getDownloadURL(snapshot.ref);
    })();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        const err = new Error(
          'Firebase Storage no respondió a tiempo; se respaldará directamente en Firestore.',
        ) as Error & { code?: string };
        err.code = 'storage/timeout';
        reject(err);
      }, 6000);
    });
    const url = await Promise.race([uploadPromise, timeoutPromise]).finally(() => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    });
    return {
      ok: true,
      url,
      updatedCapture: prepared.compressed ? targetCapture : undefined,
    };
  } catch (error) {
    const formatted = formatFirebaseSyncError(error);
    return {
      ok: false,
      errorCode: formatted.code,
      errorMessage: formatted.message,
      updatedCapture: prepared.compressed ? targetCapture : undefined,
    };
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
  return stripUndefinedAndBinary(payload);
}

export function toFirestoreSyncLogPayload(raw: SyncBatchLog): SyncBatchLog {
  return stripUndefinedAndBinary({
    batchHash: sanitizeFirestoreId(raw.batchHash, 'batch').slice(0, 64),
    timestamp: String(raw.timestamp || new Date().toISOString()).slice(0, 64),
    recordsSynced: Math.max(0, Math.min(50000, Math.round(Number(raw.recordsSynced) || 0))),
    deviceProfile:
      String(raw.deviceProfile || 'Dispositivo CBLS').trim().slice(0, 120) || 'Dispositivo CBLS',
  });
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
  if (raw.esBaseInicial === true) {
    payload.esBaseInicial = true;
  }
  if (typeof raw.enLinea === 'boolean') {
    payload.enLinea = raw.enLinea;
  }
  if (typeof raw.ultimaConexion === 'string' && raw.ultimaConexion.trim()) {
    payload.ultimaConexion = raw.ultimaConexion.trim().slice(0, 64);
  }

  return stripUndefinedAndBinary(payload);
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

  return stripUndefinedAndBinary(payload);
}

