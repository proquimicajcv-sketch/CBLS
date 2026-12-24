import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocsFromServer,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  deleteSightingStoragePhotoIfOwned,
  encodePhotoBlobToFirestoreDataUrl,
  extractFirestoreAssertionId,
  formatFirebaseSyncError,
  handleFirestoreError,
  isFirebaseStorageUnavailableError,
  isFirestoreInternalAssertionError,
  isFirestoreQuotaExhaustedError,
  OperationType,
  safeDisableFirestoreNetwork,
  safeEnableFirestoreNetwork,
  sanitizeFirestoreId,
  toFirestoreBrigadistaPayload,
  toFirestoreChangeLogPayload,
  toFirestoreEmergencyAlertPayload,
  toFirestoreSightingPayload,
  toFirestoreSpeciesPayload,
  toFirestoreSyncLogPayload,
  uploadSightingMediaCapture,
} from '../firebase';
import type {
  AlertaEmergenciaCBLS,
  AmbitoRegistroCBLS,
  BrigadaCanton,
  BrigadistaProfile,
  ChangeLogAction,
  ChangeLogEntry,
  EstadoAprobacionBrigadista,
  EstadoCuraduriaAvistamiento,
  EstatusMigratorioCBLS,
  HoldridgeZoneId,
  LocalMediaCapture,
  MotivoCuraduriaCodigoCBLS,
  NotificacionInternaCBLS,
  OfflineOutboxItem,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  SyncBatchLog,
  SyncDiagnosticSummary,
  TipoNotificacionCBLS,
  UserSession,
} from '../types/cbls';
import {
  generarSugerenciaRecapturaCBLS,
  MOTIVOS_CURADURIA_MAP,
  normalizarMotivosCuraduriaCodigos,
  obtenerEtiquetaEstadoCuraduriaCBLS,
} from '../utils/curationReasons';
import {
  actualizarAprobacionUsuarioCBLS,
  actualizarRolUsuarioCBLS,
  ALIADO_COMUNITARIO_LABEL,
  aplicarPermisosEnInterfazCBLS,
  asignarRolCuradorCBLS,
  autenticarBrigadistaCBLS,
  COORDINADOR_GENERAL_LABEL,
  crearNuevoBrigadistaCBLS,
  editarPerfilUsuarioCBLS,
  type EditarPerfilUsuarioInput,
  eliminarUsuarioCBLS,
  esAdministradorCatalogoCBLS,
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  ESTADOS_APROBACION_CBLS,
  ESTADOS_VALIDACION_CBLS,
  formatBrigadaLabel,
  getInitialBaseBrigadistas,
  MENSAJE_SOLO_ADMIN_CATALOGO_CBLS,
  mergeBrigadistasWithBase,
  normalizeBrigadistaKey,
  normalizeRolCBLS,
  obtenerPermisosUsuarioCBLS,
  resolveBrigadaForObserver,
  resolveRolForObserver,
  restablecerPinUsuarioCBLS,
  ROLES_CBLS,
  validarAvistamientoCBLS,
  verificarCodigoPropioEliminacionAvistamientoCBLS,
  verificarPermisoAccionCBLS,
  verificarPinAutorizadoEspeciesCBLS,
} from '../utils/brigadistas';
import { MIGRATORY_STATUS_BY_SCIENTIFIC_NAME } from '../utils/migratoryBirdsCatalog';
import {
  computeMelanismPatch,
  computeSexualDimorphismPatch,
} from '../utils/sexualDimorphismCatalog';
import { computeRegistroRaroPatch } from '../utils/rareSpeciesCatalog';
import {
  AMBITO_REGISTRO_CBLS,
  esAvistamientoOficialCBLS,
  esUbicacionExternaCBLS,
  evaluarAlertaRangoGeograficoCBLS,
  REGION_CBLS_DEFAULT,
  resolverAmbitoRegistroCBLS,
} from '../utils/biogeographicRegion';
import {
  calcularCentroAproximado1KmCBLS,
  DEFAULT_PROTECTION_RADIUS_KM,
  puedeDescartarBorradorPropioCBLS,
  puedeDestacarHallazgoEnMapaCBLS,
  puedeEditarAvistamientoCBLS,
  puedeEditarCoordenadasAvistamientoCBLS,
  puedeOcultarUbicacionCBLS,
  puedeReasignarObservadorAvistamientoCBLS,
} from '../utils/locationPrivacy';
import { normalizarTipoEvidenciaCBLS } from '../utils/evidencia';
import {
  estimarHoldridgeIdPorAltitudCBLS,
  normalizarAltitudCBLS,
} from '../utils/mapPointSync';
import {
  comprimirFotoTemporalCBLS,
  esAvistamientoPorIdentificar,
  generarNombreFotoTemporalCBLS,
  UNIDENTIFIED_SPECIES_ID,
} from '../utils/expressPhoto';
import {
  agregarNotificacionCBLS,
  esRegistroCamaraTrampaCBLS,
  puedeEmitirAlertaEmergenciaCBLS,
  puedeSupervisarAlertasCBLS,
  refrescarFotoEspecieCacheCBLS,
  SPECIES_IMAGE_CACHE_NAME,
  type UbicacionForzadaCBLS,
} from '../utils/platformCore';
import {
  computeDatasetChecksum,
  isPersonalAdminCode,
  validateAccessCode,
} from '../utils/ecology';
import {
  idbDeleteMediaBySighting,
  idbDeleteMediaCapture,
  idbDeleteSighting,
  idbDeleteSpecies,
  idbEnqueueOutboxItem,
  idbGetAllBrigadistas,
  idbGetAllChangeLogs,
  idbGetAllMediaCaptures,
  idbGetAllOutboxItems,
  idbGetAllSightings,
  idbGetAllSpecies,
  idbGetAllSyncLogs,
  idbGetMediaBySighting,
  idbGetMediaCapture,
  idbRemoveOutboxItem,
  idbReplaceAll,
  idbReplaceBrigadistas,
  idbSaveBrigadista,
  idbSaveChangeLog,
  idbSaveMediaCapture,
  idbSaveSighting,
  idbSaveSpecies,
  idbUpdateMediaSyncStatus,
  idbUpdateMediaUploadedUrl,
  idbUpdateOutboxItem,
} from '../utils/indexedDb';

const SESSION_STORAGE_KEY = 'cbls_active_observer_session';
const CLOUD_MIGRATED_KEY = 'cbls_firestore_migrated_v1';

// Known broken/rate-limited/hotlink-blocked external species photos replaced by verified local assets
const BROKEN_SPECIES_PHOTO_REPAIRS: Record<
  string,
  { brokenMatch: string; replacementUrl: string }
> = {
  'sp-1795026022399': {
    brokenMatch: 'upload.wikimedia.org',
    replacementUrl: '/species/eugenes-spectabilis.jpg',
  },
  'sp-cbls-100-duellmanohyla-uranochroa': {
    brokenMatch: 'researchgate.net',
    replacementUrl: '/species/duellmanohyla-uranochroa.jpg',
  },
  'sp-1795401273692': {
    brokenMatch: 'researchgate.net',
    replacementUrl: '/species/erythrolamprus-bizona.jpg',
  },
  'sp-1795092843229': {
    brokenMatch: 'aquaportail.com',
    replacementUrl: '/species/dynastes-hercules.jpg',
  },
};

function normalizeSpeciesNameKey(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

interface MammalTrackDefaultEntry {
  huellaUrl: string;
  replaceLegacyUrl?: string;
  huellaTamano?: string;
  huellaDescripcion?: string;
  huellaNotas?: string;
}

const MAMMAL_TRACK_CATALOG_DEFAULTS: Record<string, MammalTrackDefaultEntry> = {
  'dasypus novemcinctus': {
    huellaUrl: '/huellas/armadillo.png',
    huellaTamano: '3–5 cm de largo (según sustrato)',
    huellaDescripcion:
      'Delantera con 4 dedos y garras largas/rectas (las 2 centrales más marcadas); trasera con 5 dedos y almohadilla compacta.',
    huellaNotas:
      'Útil en veredas húmedas y bordes de quebrada; comparar con patrón de marcha en Captura Express (Huella / Rastro).',
  },
  'canis latrans': {
    huellaUrl: '/huellas/coyote.png',
    huellaTamano: '5,5–7 cm de largo',
    huellaDescripcion:
      '4 dedos ovalados con garras visibles; almohadilla plantar triangular.',
    huellaNotas:
      'Más estrecha y alargada que la de un perro doméstico similar.',
  },
  'tapirus bairdii': {
    huellaUrl: '/huellas/danta.png',
    huellaTamano: '15–20 cm de ancho',
    huellaDescripcion:
      '3 dedos anteriores grandes y redondeados con pezuñas marcadas (en pata delantera puede marcarse un cuarto dedo externo en lodo blando).',
    huellaNotas:
      'Inconfundible por su gran tamaño; común en barro y orillas de quebradas en bosque nuboso.',
  },
  'dasyprocta punctata': {
    huellaUrl: '/huellas/guatusa.png',
    huellaTamano: '3–5 cm de largo',
    huellaDescripcion:
      'Pata trasera alargada con 3 dedos en punta de flecha; delantera con 3–4 dedos.',
    huellaNotas:
      'No confundir con ave por la forma tridáctila alargada de la pata trasera.',
  },
  'panthera onca': {
    huellaUrl: '/huellas/jaguar.png',
    huellaTamano: '8–11 cm de largo',
    huellaDescripcion:
      '4 dedos anchos y redondeados sin uñas; almohadilla central grande y trilobulada.',
    huellaNotas:
      'Huella de felino más grande de Costa Rica; suele ser más ancha que larga.',
  },
  'procyon lotor': {
    huellaUrl: '/huellas/mapache.png',
    huellaTamano: '5–8 cm de largo',
    huellaDescripcion:
      '5 dedos largos y delgados en forma de mano humana; talón largo en pata trasera.',
    huellaNotas: 'Común en lodo y arena junto a quebradas y ríos.',
  },
  'leopardus pardalis': {
    huellaUrl: '/huellas/ocelote.png',
    huellaTamano: '4–5 cm de ancho',
    huellaDescripcion:
      '4 dedos redondeados sin marcas de garras; almohadilla plantar trilobulada.',
    huellaNotas:
      'Similar a gato doméstico pero más grande y robusta; sin uñas visibles.',
  },
  'nasua narica': {
    huellaUrl: '/huellas/pizote.png',
    huellaTamano: '4–6 cm de largo',
    huellaDescripcion:
      '5 dedos paralelos con garras prominentes y almohadilla ancha.',
    huellaNotas:
      'A diferencia del mapache, los dedos están menos abiertos en abanico y marcan más uña.',
  },
  'puma concolor': {
    huellaUrl: '/huellas/puma.png',
    huellaTamano: '7–9,5 cm de largo',
    huellaDescripcion:
      '4 dedos ovalados asimétricos sin marcas de garras; almohadilla plantar trilobulada en la base y bilobulada al frente.',
    huellaNotas:
      'Más estrecha y alargada que la del jaguar; sin uñas visibles, con el dedo central ligeramente adelantado.',
  },
  'pecari tajacu': {
    huellaUrl: '/huellas/saino.png',
    huellaTamano: '3,5–5 cm de largo',
    huellaDescripcion:
      'Dos pezuñas redondeadas y juntas; en lodo profundo pueden marcarse las pezuñas accesorias superiores.',
    huellaNotas:
      'Más redondeada y pequeña que la del venado; suele aparecer en grupos en veredas húmedas.',
  },
  'dicotyles tajacu': {
    huellaUrl: '/huellas/saino.png',
    huellaTamano: '3,5–5 cm de largo',
    huellaDescripcion:
      'Dos pezuñas redondeadas y juntas; en lodo profundo pueden marcarse las pezuñas accesorias superiores.',
    huellaNotas:
      'Más redondeada y pequeña que la del venado; suele aparecer en grupos en veredas húmedas.',
  },
  'cuniculus paca': {
    huellaUrl: '/huellas/tepezcuintle.png',
    huellaTamano: '4–6 cm (trasera más larga)',
    huellaDescripcion:
      '4 dedos cortos delante y pata trasera alargada con 3 dedos principales.',
    huellaNotas:
      'Frecuente cerca de quebradas y bajo árboles con frutos caídos.',
  },
  'mazama temama': {
    huellaUrl: '/huellas/venado.png',
    huellaTamano: '3,5–4,5 cm de largo',
    huellaDescripcion:
      'Dos pezuñas estrechas y puntiagudas en forma de corazón o gota.',
    huellaNotas:
      'Más pequeña y fina que la huella de venado cola blanca o ganado.',
  },
  'odocoileus virginianus': {
    huellaUrl: '/huellas/venado-cola-blanca.png',
    replaceLegacyUrl: '/huellas/venado.png',
    huellaTamano: '5–7 cm de largo',
    huellaDescripcion:
      'Dos pezuñas en forma de corazón o gota alargada, más grandes y anchas que las del cabro de monte.',
    huellaNotas:
      'Diferencia con Mazama temama: mayor tamaño y puntas ligeramente más separadas.',
  },
  'didelphis marsupialis': {
    huellaUrl: '/huellas/zorro-pelon.png',
    huellaTamano: '4–6 cm de largo',
    huellaDescripcion:
      '5 dedos; la pata trasera presenta un pulgar oponible muy abierto.',
    huellaNotas:
      'El pulgar separado en la huella trasera es inconfundible en senderos húmedos.',
  },
  'leopardus wiedii': {
    huellaUrl: '/huellas/caucel.png',
    huellaTamano: '~3 cm (delantera y trasera)',
    huellaDescripcion:
      '4 dedos finos y redondeados sin marcas de uñas; almohadilla compacta.',
    huellaNotas:
      'En Costa Rica se llama caucel o margay (no manigordo). Peso típico: 2.6–4.5 kg; largo: 0.48–0.75 m.',
  },
  'leopardus tigrinus': {
    huellaUrl: '/huellas/oncilla.jpeg',
    huellaTamano: '~2–2.5 cm (delantera y trasera)',
    huellaDescripcion:
      '4 dedos pequeños sin marcas de uñas; almohadilla proporcionalmente estrecha.',
    huellaNotas:
      'Requiere escala en campo. Peso típico: 1.5–3.5 kg; largo: 0.45–0.65 m. Considerar revisión taxonómica L. pardinoides.',
  },
  'leopardus pardinoides': {
    huellaUrl: '/huellas/oncilla.jpeg',
    huellaTamano: '~2–2.5 cm (delantera y trasera)',
    huellaDescripcion:
      '4 dedos pequeños sin marcas de uñas; almohadilla proporcionalmente estrecha.',
    huellaNotas:
      'Requiere escala en campo. Peso típico: 1.5–3.5 kg; largo: 0.45–0.65 m. Considerar revisión taxonómica L. pardinoides.',
  },
  'herpailurus yagouaroundi': {
    huellaUrl: '/huellas/yaguarundi.png',
    huellaTamano: '~3.5–4.5 cm (delantera y trasera)',
    huellaDescripcion:
      '4 dedos algo más alargados que en gatos moteados, sin marcas de garras visibles.',
    huellaNotas: 'Peso típico: 3.5–6 kg; largo: 0.55–0.77 m.',
  },
  'puma yagouaroundi': {
    huellaUrl: '/huellas/yaguarundi.png',
    huellaTamano: '~3.5–4.5 cm (delantera y trasera)',
    huellaDescripcion:
      '4 dedos algo más alargados que en gatos moteados, sin marcas de garras visibles.',
    huellaNotas: 'Peso típico: 3.5–6 kg; largo: 0.55–0.77 m.',
  },
};

function computeMammalTrackPatch(sp: SpeciesRecord): Record<string, string> {
  if (sp.taxon !== 'Mamíferos') return {};
  const sciKey = normalizeSpeciesNameKey(sp.scientificName);
  const defaults = MAMMAL_TRACK_CATALOG_DEFAULTS[sciKey];
  if (!defaults) return {};

  const patch: Record<string, string> = {};
  const currentUrl = (sp.huellaUrl || '').trim();
  const upgradedFromLegacy = Boolean(
    defaults.replaceLegacyUrl && currentUrl === defaults.replaceLegacyUrl,
  );
  if (!currentUrl || upgradedFromLegacy) {
    patch.huellaUrl = defaults.huellaUrl;
  }
  if (defaults.huellaTamano && (!sp.huellaTamano?.trim() || upgradedFromLegacy)) {
    patch.huellaTamano = defaults.huellaTamano;
  }
  if (
    defaults.huellaDescripcion &&
    (!sp.huellaDescripcion?.trim() || upgradedFromLegacy)
  ) {
    patch.huellaDescripcion = defaults.huellaDescripcion;
  }
  if (defaults.huellaNotas && (!sp.huellaNotas?.trim() || upgradedFromLegacy)) {
    patch.huellaNotas = defaults.huellaNotas;
  }
  return patch;
}

interface SpeciesSoundDefaultEntry {
  sonidoUrl: string;
  sonidoDescripcion: string;
  sonidoCredito?: string;
}

const SPECIES_SOUND_CATALOG_DEFAULTS: Record<string, SpeciesSoundDefaultEntry> = {
  'alouatta palliata': {
    sonidoUrl: '/sonidos/alouatta-palliata.mp3',
    sonidoDescripcion: 'Aullido / vocalización territorial de mono congo (0:31).',
    sonidoCredito: 'Marc Nassivera · Xeno-canto (XC1083791, CC)',
  },
  'panthera onca': {
    sonidoUrl: '/sonidos/Panthera-onca.mp3',
    sonidoDescripcion: 'Vocalización / rugido de jaguar.',
  },
  'pharomachrus mocinno': {
    sonidoUrl: '/sonidos/Pharomachrus-mocinno.mp3',
    sonidoDescripcion:
      'Canto / llamado característico de quetzal resplandeciente.',
  },
};

function computeSpeciesSoundPatch(sp: SpeciesRecord): Record<string, string> {
  const sciKey = normalizeSpeciesNameKey(sp.scientificName);
  const defaults = SPECIES_SOUND_CATALOG_DEFAULTS[sciKey];
  if (!defaults) return {};

  const patch: Record<string, string> = {};
  if (!sp.sonidoUrl?.trim()) {
    patch.sonidoUrl = defaults.sonidoUrl;
  }
  if (!sp.sonidoDescripcion?.trim()) {
    patch.sonidoDescripcion = defaults.sonidoDescripcion;
  }
  if (defaults.sonidoCredito && !sp.sonidoCredito?.trim()) {
    patch.sonidoCredito = defaults.sonidoCredito;
  }
  return patch;
}

interface SpeciesPhotoCreditDefaultEntry {
  fotoCredito: string;
  fotoLicencia?: string;
  fotoFuenteUrl?: string;
}

const SPECIES_PHOTO_CREDIT_DEFAULTS: Record<
  string,
  SpeciesPhotoCreditDefaultEntry
> = {
  'zonotrichia capensis': {
    fotoCredito:
      'Cornell Lab of Ornithology / Macaulay Library (Asset 321114171)',
    fotoFuenteUrl:
      'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/321114171/900',
  },
};

function computeSpeciesPhotoCreditPatch(
  sp: SpeciesRecord,
): Record<string, string> {
  const sciKey = normalizeSpeciesNameKey(sp.scientificName);
  const defaults = SPECIES_PHOTO_CREDIT_DEFAULTS[sciKey];
  if (!defaults) return {};

  const patch: Record<string, string> = {};
  if (!sp.fotoCredito?.trim()) {
    patch.fotoCredito = defaults.fotoCredito;
  }
  if (defaults.fotoLicencia && !sp.fotoLicencia?.trim()) {
    patch.fotoLicencia = defaults.fotoLicencia;
  }
  if (defaults.fotoFuenteUrl && !sp.fotoFuenteUrl?.trim()) {
    patch.fotoFuenteUrl = defaults.fotoFuenteUrl;
  }
  return patch;
}

function normalizeSpeciesPhotoRecord(sp: SpeciesRecord): SpeciesRecord {
  let next = sp;
  const repair = BROKEN_SPECIES_PHOTO_REPAIRS[sp.id];
  if (
    repair &&
    typeof sp.photoUrl === 'string' &&
    sp.photoUrl.toLowerCase().includes(repair.brokenMatch)
  ) {
    next = {
      ...next,
      photoUrl: repair.replacementUrl,
    };
  }
  const trackPatch = computeMammalTrackPatch(next);
  if (Object.keys(trackPatch).length > 0) {
    next = {
      ...next,
      ...trackPatch,
    };
  }
  const soundPatch = computeSpeciesSoundPatch(next);
  if (Object.keys(soundPatch).length > 0) {
    next = {
      ...next,
      ...soundPatch,
    };
  }
  const creditPatch = computeSpeciesPhotoCreditPatch(next);
  if (Object.keys(creditPatch).length > 0) {
    next = {
      ...next,
      ...creditPatch,
    };
  }
  const dimorphismPatch = computeSexualDimorphismPatch(next);
  if (Object.keys(dimorphismPatch).length > 0) {
    next = {
      ...next,
      ...dimorphismPatch,
    };
  }
  const melanismPatch = computeMelanismPatch(next);
  if (Object.keys(melanismPatch).length > 0) {
    next = {
      ...next,
      ...melanismPatch,
    };
  }
  const rarePatch = computeRegistroRaroPatch(next);
  if (Object.keys(rarePatch).length > 0) {
    next = {
      ...next,
      ...rarePatch,
    };
  }
  return next;
}

async function evictSpeciesPhotoFromOfflineCache(photoUrl?: string | null): Promise<void> {
  if (!photoUrl || typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(SPECIES_IMAGE_CACHE_NAME);
    await cache.delete(photoUrl, { ignoreVary: true }).catch(() => undefined);
  } catch {
    // Cache API unavailable or restricted
  }
}

export interface SightingMediaInput {
  photoFile?: File | null;
  videoFile?: File | null;
  audioBlob?: Blob | null;
  audioMimeType?: string;
  removeExistingPhoto?: boolean;
  removeExistingVideo?: boolean;
  removeExistingAudio?: boolean;
}

function stripPhotoFromMediaSummary(summary?: string): string | undefined {
  if (!summary) return undefined;
  const remaining = summary
    .split(' + ')
    .map((part) => part.trim())
    .filter((part) => part && !part.toLowerCase().startsWith('foto'));
  return remaining.length > 0 ? remaining.join(' + ') : undefined;
}

function mergePendingSpecies(
  cloudItems: SpeciesRecord[],
  outbox: OfflineOutboxItem[],
): SpeciesRecord[] {
  const deletedIds = new Set(
    outbox.filter((o) => o.kind === 'species_delete').map((o) => o.entityId),
  );
  const byId = new Map<string, SpeciesRecord>();
  for (const sp of cloudItems) {
    if (!deletedIds.has(sp.id)) {
      byId.set(sp.id, sp);
    }
  }
  for (const item of outbox) {
    if (item.kind === 'species_upsert') {
      const sp = item.payload as SpeciesRecord;
      if (sp && sp.id && !deletedIds.has(sp.id)) {
        const existingCloud = byId.get(sp.id);
        const cloudUpdatedAt = existingCloud?.updatedAt || '';
        const pendingUpdatedAt = sp.updatedAt || item.createdAt || '';
        // If another device already pushed a strictly newer version to Firestore, never revert it with a stale outbox item
        if (!existingCloud || pendingUpdatedAt >= cloudUpdatedAt) {
          byId.set(sp.id, { ...sp, synced: false });
        }
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || ''),
  );
}

function mergePendingSightings(
  cloudItems: SightingEntry[],
  outbox: OfflineOutboxItem[],
  localDrafts: SightingEntry[] = [],
): SightingEntry[] {
  const deletedSpeciesIds = new Set(
    outbox.filter((o) => o.kind === 'species_delete').map((o) => o.entityId),
  );
  const deletedSightingIds = new Set(
    outbox.filter((o) => o.kind === 'sighting_delete').map((o) => o.entityId),
  );
  const byId = new Map<string, SightingEntry>();
  for (const si of cloudItems) {
    if (!deletedSpeciesIds.has(si.speciesId) && !deletedSightingIds.has(si.id)) {
      byId.set(si.id, si);
    }
  }
  for (const item of outbox) {
    if (item.kind === 'sighting_create' || item.kind === 'sighting_update') {
      const si = item.payload as SightingEntry;
      if (
        si &&
        si.id &&
        !esAvistamientoBorradorPendiente(si) &&
        !deletedSpeciesIds.has(si.speciesId) &&
        !deletedSightingIds.has(si.id)
      ) {
        byId.set(si.id, { ...si, synced: false });
      }
    }
  }
  for (const draft of localDrafts) {
    if (
      draft &&
      draft.id &&
      esAvistamientoBorradorPendiente(draft) &&
      !deletedSpeciesIds.has(draft.speciesId) &&
      !deletedSightingIds.has(draft.id) &&
      !byId.has(draft.id)
    ) {
      byId.set(draft.id, {
        ...draft,
        estadoValidacion: ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE,
        synced: false,
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
}

function mergePendingChangeLogs(
  cloudItems: ChangeLogEntry[],
  outbox: OfflineOutboxItem[],
): ChangeLogEntry[] {
  const byId = new Map<string, ChangeLogEntry>();
  for (const ch of cloudItems) {
    byId.set(ch.id, ch);
  }
  for (const item of outbox) {
    if (item.kind === 'changelog_create') {
      const ch = item.payload as ChangeLogEntry;
      if (ch && ch.id) {
        byId.set(ch.id, ch);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.timestamp || '').localeCompare(a.timestamp || ''),
  );
}

function mergePendingBrigadistas(
  cloudItems: BrigadistaProfile[],
  outbox: OfflineOutboxItem[],
): BrigadistaProfile[] {
  const combined = [...cloudItems];
  for (const item of outbox) {
    if (item.kind === 'brigadista_upsert') {
      const profile = item.payload as BrigadistaProfile;
      if (profile && profile.id) {
        const idx = combined.findIndex((u) => u.id === profile.id);
        if (idx >= 0) {
          combined[idx] = profile;
        } else {
          combined.push(profile);
        }
      }
    }
  }
  return mergeBrigadistasWithBase(combined);
}

function formatMb(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type FirestoreFallbackReason = 'quota' | 'assertion' | 'sync-error';

const CBLS_SYNC_GUARD_CHANNEL = 'cbls-firestore-sync-guard-v1';
const CBLS_COOLDOWN_STORAGE_KEY = 'cbls_firestore_cooldown_guard_v1';
const CBLS_OUTBOX_LEASE_KEY = 'cbls_outbox_sync_lease_v1';
const OUTBOX_LEASE_TTL_MS = 25_000;

interface SharedCooldownRecord {
  until: number;
  reason: FirestoreFallbackReason;
  detail?: string | null;
  sourceTabId: string;
}

function readSharedFirestoreCooldown(): SharedCooldownRecord | null {
  try {
    const raw = localStorage.getItem(CBLS_COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SharedCooldownRecord>;
    if (
      typeof parsed.until === 'number' &&
      parsed.until > Date.now() &&
      (parsed.reason === 'quota' ||
        parsed.reason === 'assertion' ||
        parsed.reason === 'sync-error')
    ) {
      return {
        until: parsed.until,
        reason: parsed.reason,
        detail: typeof parsed.detail === 'string' ? parsed.detail : null,
        sourceTabId: typeof parsed.sourceTabId === 'string' ? parsed.sourceTabId : '',
      };
    }
    localStorage.removeItem(CBLS_COOLDOWN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return null;
}

function persistSharedFirestoreCooldown(record: SharedCooldownRecord | null): void {
  try {
    if (!record || record.until <= Date.now()) {
      localStorage.removeItem(CBLS_COOLDOWN_STORAGE_KEY);
      return;
    }
    localStorage.setItem(CBLS_COOLDOWN_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

function acquireOutboxSyncLease(tabId: string): boolean {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(CBLS_OUTBOX_LEASE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { tabId?: string; expiresAt?: number };
      if (
        parsed.tabId &&
        parsed.tabId !== tabId &&
        typeof parsed.expiresAt === 'number' &&
        parsed.expiresAt > now
      ) {
        return false;
      }
    }
    localStorage.setItem(
      CBLS_OUTBOX_LEASE_KEY,
      JSON.stringify({ tabId, expiresAt: now + OUTBOX_LEASE_TTL_MS }),
    );
    return true;
  } catch {
    return true;
  }
}

function releaseOutboxSyncLease(tabId: string): void {
  try {
    const raw = localStorage.getItem(CBLS_OUTBOX_LEASE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { tabId?: string };
    if (parsed.tabId === tabId) {
      localStorage.removeItem(CBLS_OUTBOX_LEASE_KEY);
    }
  } catch {
    // ignore
  }
}

export function useCblsStore() {
  const [species, setSpecies] = useState<SpeciesRecord[]>([]);
  const [sightings, setSightings] = useState<SightingEntry[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncBatchLog[]>([]);
  const [changeLogs, setChangeLogs] = useState<ChangeLogEntry[]>([]);
  const [brigadistas, setBrigadistas] = useState<BrigadistaProfile[]>(() =>
    getInitialBaseBrigadistas(),
  );
  const [emergencyAlerts, setEmergencyAlerts] = useState<AlertaEmergenciaCBLS[]>(() => {
    try {
      const raw = localStorage.getItem('cbls_alertas');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AlertaEmergenciaCBLS[]) : [];
    } catch {
      return [];
    }
  });
  const [outboxItems, setOutboxItems] = useState<OfflineOutboxItem[]>([]);
  const [localMediaStats, setLocalMediaStats] = useState<{
    count: number;
    totalBytes: number;
  }>({ count: 0, totalBytes: 0 });
  const [pendingMediaCaptures, setPendingMediaCaptures] = useState<
    LocalMediaCapture[]
  >([]);
  const [lastSyncDiagnostic, setLastSyncDiagnostic] =
    useState<SyncDiagnosticSummary | null>(null);
  const [isAutoSyncing, setIsAutoSyncing] = useState<boolean>(false);

  const [offlineAutonomousMode, setOfflineAutonomousMode] = useState<boolean>(false);
  const [isTogglingLiveMode, setIsTogglingLiveMode] = useState<boolean>(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [cloudConnected, setCloudConnected] = useState<boolean>(false);
  const [quotaCacheMode, setQuotaCacheMode] = useState<boolean>(false);
  const [firestoreFallbackReason, setFirestoreFallbackReason] =
    useState<FirestoreFallbackReason | null>(null);
  const [firestoreFallbackDetail, setFirestoreFallbackDetail] = useState<string | null>(
    null,
  );
  const [quotaCooldownUntil, setQuotaCooldownUntil] = useState<number>(0);
  const [pendingCloudWrites, setPendingCloudWrites] = useState<number>(0);
  const [lastSavedIso, setLastSavedIso] = useState<string>(() => new Date().toISOString());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [userSession, setUserSession] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<UserSession>;
        if (parsed.observerName && parsed.observerCode) {
          const check = validateAccessCode(parsed.observerCode);
          if (check.valid) {
            const resolvedName = check.assignedName || parsed.observerName.trim();
            const resolvedRol = normalizeRolCBLS(parsed.rol, resolvedName, check.isAdmin);
            const resolvedBrigada =
              normalizeBrigadistaKey(resolvedName) === 'eriks'
                ? COORDINADOR_GENERAL_LABEL
                : resolvedRol === ROLES_CBLS.ALIADO
                  ? ALIADO_COMUNITARIO_LABEL
                  : parsed.brigada || 'Tarrazú';
            return {
              userId: parsed.userId,
              observerName: resolvedName,
              observerCode: check.normalized,
              brigada: resolvedBrigada,
              rol: resolvedRol,
              especialidadCurador:
                resolvedRol === ROLES_CBLS.CURADOR
                  ? parsed.especialidadCurador || 'General'
                  : null,
              isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
              estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
            };
          }
          // Preserve newly created approved brigadista, curator, coordinator & ally sessions across reloads
          if (
            /^\d{4}$/.test(String(parsed.observerCode).trim()) &&
            parsed.estadoAprobacion !== ESTADOS_APROBACION_CBLS.PENDIENTE &&
            parsed.estadoAprobacion !== ESTADOS_APROBACION_CBLS.RECHAZADO
          ) {
            const resolvedName = parsed.observerName.trim();
            const resolvedRol = normalizeRolCBLS(parsed.rol, resolvedName, parsed.isAdmin);
            const resolvedBrigada =
              normalizeBrigadistaKey(resolvedName) === 'eriks'
                ? COORDINADOR_GENERAL_LABEL
                : resolvedRol === ROLES_CBLS.ALIADO
                  ? ALIADO_COMUNITARIO_LABEL
                  : parsed.brigada || 'Tarrazú';
            return {
              userId: parsed.userId,
              observerName: resolvedName,
              observerCode: String(parsed.observerCode).trim(),
              brigada: resolvedBrigada,
              rol: resolvedRol,
              especialidadCurador:
                resolvedRol === ROLES_CBLS.CURADOR
                  ? parsed.especialidadCurador || 'General'
                  : null,
              isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
              estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
            };
          }
        }
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    return null;
  });

  const userSessionRef = useRef(userSession);
  userSessionRef.current = userSession;

  const brigadistasRef = useRef<BrigadistaProfile[]>(brigadistas);
  brigadistasRef.current = brigadistas;
  const rawCloudBrigadistasRef = useRef<BrigadistaProfile[]>([]);

  const outboxRef = useRef<OfflineOutboxItem[]>([]);
  outboxRef.current = outboxItems;

  const localDraftsRef = useRef<SightingEntry[]>([]);

  const offlineAutonomousRef = useRef(offlineAutonomousMode);
  offlineAutonomousRef.current = offlineAutonomousMode;
  const cloudConnectedRef = useRef(cloudConnected);
  cloudConnectedRef.current = cloudConnected;
  const quotaCooldownUntilRef = useRef<number>(0);
  const quotaBackoffStepRef = useRef<number>(0);
  const quotaCooldownTimerRef = useRef<number | null>(null);
  const firestoreFallbackReasonRef = useRef<FirestoreFallbackReason | null>(null);
  const listenerEpochRef = useRef<number>(0);
  const liveTransitionLockRef = useRef<Promise<void>>(Promise.resolve());
  const tabIdRef = useRef<string>(
    `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  );
  const syncGuardChannelRef = useRef<BroadcastChannel | null>(null);
  const listenerRegistryRef = useRef<Map<string, () => void>>(new Map());
  const detachAllListenersRef = useRef<(() => void) | null>(null);
  const reconnectAllListenersRef = useRef<(() => Promise<void>) | null>(null);

  const syncInFlightRef = useRef<Promise<SyncDiagnosticSummary> | null>(null);
  const lastServerCatalogSyncRef = useRef<number>(0);
  const migrationRanRef = useRef(false);
  const catalogMaintenanceRanRef = useRef(false);
  const storageBucketUnavailableRef = useRef(false);
  const cleanedVerifiedPhotosRef = useRef<Set<string>>(new Set());
  const idbMirrorReadyRef = useRef(false);
  const initialIdbPromiseRef = useRef<Promise<{
    species: SpeciesRecord[];
    sightings: SightingEntry[];
  }> | null>(null);
  const latestDataRef = useRef({
    species: [] as SpeciesRecord[],
    sightings: [] as SightingEntry[],
    syncLogs: [] as SyncBatchLog[],
    changeLogs: [] as ChangeLogEntry[],
  });

  const refreshMediaStats = useCallback(async () => {
    try {
      const allMedia = await idbGetAllMediaCaptures();
      setLocalMediaStats({
        count: allMedia.length,
        totalBytes: allMedia.reduce((acc, m) => acc + (m.sizeBytes || 0), 0),
      });
      const pending = allMedia
        .filter((m) => !m.uploadedUrl)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setPendingMediaCaptures(pending);
    } catch {
      // ignore
    }
  }, []);

  const discardPendingMediaCapture = useCallback(
    async (captureId: string) => {
      try {
        await idbDeleteMediaCapture(captureId);
        await refreshMediaStats();
        setStatusMessage('Archivo multimedia local descartado de la cola de sincronización.');
      } catch {
        setStorageError('No se pudo descartar el archivo multimedia local.');
      }
    },
    [refreshMediaStats],
  );

  // Load local IndexedDB snapshot + outbox + media stats immediately on boot
  const reloadFromIdb = useCallback(async () => {
    const readPromise = (async () => {
      try {
        const [spList, siList, logs, history, queued, mediaList, localBrigadistas] =
          await Promise.all([
            idbGetAllSpecies(),
            idbGetAllSightings(),
            idbGetAllSyncLogs(),
            idbGetAllChangeLogs(),
            idbGetAllOutboxItems(),
            idbGetAllMediaCaptures(),
            idbGetAllBrigadistas().catch(() => []),
          ]);

        outboxRef.current = queued;
        setOutboxItems(queued);
        setLocalMediaStats({
          count: mediaList.length,
          totalBytes: mediaList.reduce((acc, m) => acc + (m.sizeBytes || 0), 0),
        });
        setPendingMediaCaptures(
          mediaList
            .filter((m) => !m.uploadedUrl)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        );

        const cleanSi = siList.filter(
          (s) => s.microhabitat !== 'Registro primario al catalogar la especie',
        );
        const draftsFromIdb = cleanSi.filter((s) =>
          esAvistamientoBorradorPendiente(s),
        );
        localDraftsRef.current = draftsFromIdb;
        const mergedSp = mergePendingSpecies(spList, queued).map(
          normalizeSpeciesPhotoRecord,
        );
        const mergedSi = mergePendingSightings(cleanSi, queued, draftsFromIdb);
        const mergedCh = mergePendingChangeLogs(history, queued);
        const mergedBr = mergePendingBrigadistas(localBrigadistas, queued);

        setSpecies(mergedSp);
        setSightings(mergedSi);
        setSyncLogs(logs);
        setChangeLogs(mergedCh);
        setBrigadistas(mergedBr);
        brigadistasRef.current = mergedBr;
        return { species: mergedSp, sightings: mergedSi };
      } catch (err) {
        console.error('Error al leer IndexedDB:', err);
        return { species: [], sightings: [] };
      }
    })();
    initialIdbPromiseRef.current = readPromise;
    return readPromise;
  }, []);

  // Mirror cloud state into IndexedDB for offline readiness
  const syncIdbMirror = useCallback(
    (partial: Partial<typeof latestDataRef.current>) => {
      latestDataRef.current = { ...latestDataRef.current, ...partial };
      if (!idbMirrorReadyRef.current) return;
      void idbReplaceAll(latestDataRef.current).catch(() => undefined);
    },
    [],
  );

  const clearQuotaCacheMode = useCallback(() => {
    quotaBackoffStepRef.current = 0;
    quotaCooldownUntilRef.current = 0;
    firestoreFallbackReasonRef.current = null;
    if (quotaCooldownTimerRef.current !== null) {
      window.clearTimeout(quotaCooldownTimerRef.current);
      quotaCooldownTimerRef.current = null;
    }
    persistSharedFirestoreCooldown(null);
    setQuotaCooldownUntil(0);
    setQuotaCacheMode(false);
    setFirestoreFallbackReason(null);
    setFirestoreFallbackDetail(null);
  }, []);

  // Unified circuit-breaker for Firestore INTERNAL ASSERTION FAILED (e.g. ID: b815),
  // sync-error, and resource-exhausted/quota-exceeded:
  // - Immediately unsubscribes all active listeners and halts Firestore automatic network retries.
  // - Activates exponential cooldown (60s -> 5m -> 30m) without reloading the page.
  // - Keeps the entire local outbox queue & media safe in IndexedDB / cbls-especies-v1.
  const activateFirestoreSafetyFallback = useCallback(
    (
      reason: FirestoreFallbackReason,
      detail?: string | null,
      options?: { broadcast?: boolean; explicitUntil?: number },
    ) => {
      const COOLDOWN_STEPS_MS = [60_000, 5 * 60_000, 30 * 60_000] as const;

      // Invalidate current listener epoch and unsubscribe every active Firestore listener immediately
      listenerEpochRef.current += 1;
      detachAllListenersRef.current?.();

      // For INTERNAL ASSERTION FAILED (e.g. b815), explicitly pause Firestore network transport
      // so internal SDK retry streams stop immediately without risking a crash loop.
      if (reason === 'assertion') {
        void safeDisableFirestoreNetwork();
      }

      setCloudConnected(false);
      setQuotaCacheMode(true);
      firestoreFallbackReasonRef.current = reason;
      setFirestoreFallbackReason(reason);
      if (detail) {
        setFirestoreFallbackDetail(detail);
      }

      // Clear noisy transient live-read errors while preserving real permission/validation errors
      setStorageError((prev) =>
        prev &&
        (prev.includes('Error de lectura en tiempo real') ||
          prev.includes('Cuota diaria de Firestore') ||
          prev.includes('resource-exhausted') ||
          prev.includes('INTERNAL ASSERTION FAILED') ||
          prev.includes('sync-error'))
          ? null
          : prev,
      );

      // Keep local sightings, species, pending outbox & media visible from IndexedDB without blocking UI
      void reloadFromIdb();

      const now = Date.now();
      const alreadyCooling = quotaCooldownUntilRef.current > now;

      let until = quotaCooldownUntilRef.current;
      let cooldownMs = Math.max(1000, until - now);

      if (typeof options?.explicitUntil === 'number' && options.explicitUntil > now) {
        until = Math.max(until, options.explicitUntil);
        cooldownMs = until - now;
      } else if (!alreadyCooling) {
        const stepIndex = Math.min(
          quotaBackoffStepRef.current,
          COOLDOWN_STEPS_MS.length - 1,
        );
        cooldownMs = COOLDOWN_STEPS_MS[stepIndex];
        quotaBackoffStepRef.current = Math.min(
          quotaBackoffStepRef.current + 1,
          COOLDOWN_STEPS_MS.length - 1,
        );
        until = now + cooldownMs;
      }

      quotaCooldownUntilRef.current = until;
      setQuotaCooldownUntil(until);

      if (options?.broadcast !== false) {
        const record: SharedCooldownRecord = {
          until,
          reason,
          detail: detail || null,
          sourceTabId: tabIdRef.current,
        };
        persistSharedFirestoreCooldown(record);
        try {
          syncGuardChannelRef.current?.postMessage({
            type: 'cooldown',
            payload: record,
          });
        } catch {
          // ignore BroadcastChannel errors
        }
      }

      if (quotaCooldownTimerRef.current !== null) {
        window.clearTimeout(quotaCooldownTimerRef.current);
      }
      quotaCooldownTimerRef.current = window.setTimeout(() => {
        quotaCooldownTimerRef.current = null;
        if (
          navigator.onLine &&
          !offlineAutonomousRef.current &&
          document.visibilityState === 'visible'
        ) {
          void reconnectAllListenersRef.current?.();
        }
      }, cooldownMs);
    },
    [reloadFromIdb],
  );

  const activateQuotaCacheFallback = useCallback(() => {
    activateFirestoreSafetyFallback('quota');
  }, [activateFirestoreSafetyFallback]);

  // Force-fetch live species, sightings & brigadistas directly from Firestore server
  // so iOS Safari PWAs never stay pinned to an older snapshot
  // and brigadista approvals synchronize immediately across all devices.
  const refreshCatalogFromServer = useCallback(
    async (force = false): Promise<{ speciesCount: number; sightingsCount: number; brigadistasCount: number } | null> => {
      if (offlineAutonomousRef.current || !navigator.onLine) return null;
      const now = Date.now();
      // Respect active cooldown backoff (60s -> 5m -> 30m)
      if (quotaCooldownUntilRef.current > now) {
        return null;
      }
      if (!force && now - lastServerCatalogSyncRef.current < 25_000) {
        return null;
      }
      lastServerCatalogSyncRef.current = now;

      try {
        await safeEnableFirestoreNetwork();
        const speciesQuery = query(
          collection(db, 'species'),
          where('isSample', '==', true),
        );
        const sightingsQuery = query(
          collection(db, 'sightings'),
          where('individualCount', '>=', 1),
        );
        const brigadistasQuery = query(
          collection(db, 'brigadistas'),
          where('brigada', 'in', [
            'Tarrazú',
            'Dota',
            'León Cortés',
            COORDINADOR_GENERAL_LABEL,
            ALIADO_COMUNITARIO_LABEL,
          ]),
        );

        const [spSnap, siSnap, brSnap] = await Promise.all([
          getDocsFromServer(speciesQuery),
          getDocsFromServer(sightingsQuery),
          getDocsFromServer(brigadistasQuery),
        ]);

        const cloudSpecies = spSnap.docs.map((d) =>
          normalizeSpeciesPhotoRecord({
            ...(d.data() as SpeciesRecord),
            isSample: true,
            synced: true,
          }),
        );
        const cloudSightings = siSnap.docs
          .map((d) => {
            const data = d.data() as SightingEntry;
            const isPorId =
              data.esPorIdentificar === true ||
              data.speciesId === UNIDENTIFIED_SPECIES_ID;
            return {
              ...data,
              especieId: isPorId ? null : data.speciesId,
              synced: true,
            };
          })
          .filter((s) => s.microhabitat !== 'Registro primario al catalogar la especie');
        const cloudBrigadistas = brSnap.docs.map((d) => d.data() as BrigadistaProfile);

        rawCloudBrigadistasRef.current = cloudBrigadistas;

        const mergedSp = mergePendingSpecies(cloudSpecies, outboxRef.current);
        const mergedSi = mergePendingSightings(
          cloudSightings,
          outboxRef.current,
          localDraftsRef.current,
        );
        const mergedBr = mergePendingBrigadistas(cloudBrigadistas, outboxRef.current);

        setSpecies(mergedSp);
        setSightings(mergedSi);
        setBrigadistas(mergedBr);
        brigadistasRef.current = mergedBr;
        setCloudConnected(true);
        clearQuotaCacheMode();
        setStorageError((prev) =>
          prev && prev.includes('Error de lectura en tiempo real') ? null : prev,
        );
        setLastSavedIso(new Date().toISOString());
        // Always mirror authoritative server state (including Admin deletions) into IndexedDB
        idbMirrorReadyRef.current = true;
        syncIdbMirror({ species: mergedSp, sightings: mergedSi });
        void idbReplaceBrigadistas(mergedBr).catch(() => undefined);

        return {
          speciesCount: mergedSp.length,
          sightingsCount: mergedSi.length,
          brigadistasCount: mergedBr.length,
        };
      } catch (err) {
        if (isFirestoreInternalAssertionError(err)) {
          const assertionId = extractFirestoreAssertionId(err);
          activateFirestoreSafetyFallback(
            'assertion',
            assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
          );
          return null;
        }
        if (isFirestoreQuotaExhaustedError(err)) {
          activateFirestoreSafetyFallback('quota');
          return null;
        }
        const formatted = formatFirebaseSyncError(err);
        if (formatted.code === 'sync-error') {
          activateFirestoreSafetyFallback('sync-error', formatted.message);
          return null;
        }
        console.warn('No se pudo refrescar el catálogo desde el servidor:', err);
        return null;
      }
    },
    [syncIdbMirror, activateFirestoreSafetyFallback, clearQuotaCacheMode],
  );

  // One-time idempotent repair of broken/403 species photo URLs + metadata backfill on EXISTING cloud docs only.
  // IMPORTANT: Never auto-insert static species arrays into Firestore from client loads,
  // so Admin deletions propagate permanently across all participants' devices and never resurrect.
  const runCloudCatalogMaintenance = useCallback(
    async (rawCloudSpecies: SpeciesRecord[]) => {
      // Only ADMIN devices execute cloud metadata backfills so field phones never multiply Firestore writes on mount.
      if (
        catalogMaintenanceRanRef.current ||
        !navigator.onLine ||
        offlineAutonomousRef.current ||
        !userSessionRef.current?.isAdmin
      ) {
        return;
      }
      catalogMaintenanceRanRef.current = true;
      const nowIso = new Date().toISOString();

      try {
        // 1. Repair known broken/403 external photos directly in Firestore so every device reaches 100% cache
        for (const sp of rawCloudSpecies) {
          const repair = BROKEN_SPECIES_PHOTO_REPAIRS[sp.id];
          if (
            repair &&
            typeof sp.photoUrl === 'string' &&
            sp.photoUrl.toLowerCase().includes(repair.brokenMatch)
          ) {
            const repaired = toFirestoreSpeciesPayload(
              { ...sp, photoUrl: repair.replacementUrl, updatedAt: nowIso },
              nowIso,
            );
            await setDoc(doc(db, 'species', repaired.id), repaired).catch((err) => {
              console.warn('No se pudo reparar foto de especie en Firestore:', sp.id, err);
            });
          }
        }

        // 2. Backfill `estatusMigratorio`, `regionBiogeografica`, tracks, sounds, credits, sexual dimorphism & melanism on pre-existing species without altering prior fields
        const toBackfill: Array<{
          id: string;
          patch: Record<string, string | boolean>;
        }> = [];
        for (const sp of rawCloudSpecies) {
          const patch: Record<string, string | boolean> = {};
          if (!sp.estatusMigratorio) {
            const sciKey = normalizeSpeciesNameKey(sp.scientificName);
            const expectedStatus = MIGRATORY_STATUS_BY_SCIENTIFIC_NAME[sciKey];
            if (expectedStatus) {
              patch.estatusMigratorio = expectedStatus;
            }
          }
          if (!sp.regionBiogeografica) {
            patch.regionBiogeografica = REGION_CBLS_DEFAULT;
          }
          const trackPatch = computeMammalTrackPatch(sp);
          if (Object.keys(trackPatch).length > 0) {
            Object.assign(patch, trackPatch);
          }
          const soundPatch = computeSpeciesSoundPatch(sp);
          if (Object.keys(soundPatch).length > 0) {
            Object.assign(patch, soundPatch);
          }
          const creditPatch = computeSpeciesPhotoCreditPatch(sp);
          if (Object.keys(creditPatch).length > 0) {
            Object.assign(patch, creditPatch);
          }
          const dimorphismPatch = computeSexualDimorphismPatch(sp);
          if (Object.keys(dimorphismPatch).length > 0) {
            Object.assign(patch, dimorphismPatch);
          }
          const melanismPatch = computeMelanismPatch(sp);
          if (Object.keys(melanismPatch).length > 0) {
            Object.assign(patch, melanismPatch);
          }
          const rarePatch = computeRegistroRaroPatch(sp);
          if (Object.keys(rarePatch).length > 0) {
            Object.assign(patch, rarePatch);
          }
          if (Object.keys(patch).length > 0) {
            toBackfill.push({ id: sp.id, patch });
          }
        }
        for (let i = 0; i < toBackfill.length; i += 40) {
          const chunk = toBackfill.slice(i, i + 40);
          const batch = writeBatch(db);
          for (const item of chunk) {
            batch.update(doc(db, 'species', item.id), item.patch);
          }
          await batch.commit().catch(async () => {
            for (const item of chunk) {
              await updateDoc(doc(db, 'species', item.id), item.patch).catch((err) => {
                console.warn('No se pudo actualizar metadatos de especie en Firestore:', item.id, err);
              });
            }
          });
        }
      } catch (err) {
        console.warn('Mantenimiento de catálogo omitido:', err);
      }
    },
    [],
  );

  // Uploads a single LocalMediaCapture with compression/size check and Firestore photo fallback
  // when Firebase Storage bucket is unavailable (storage/unknown or 404).
  const uploadSingleMediaWithTracking = useCallback(
    async (
      capture: LocalMediaCapture,
      options?: { skipStorageIfKnownUnavailable?: boolean },
    ): Promise<{
      ok: boolean;
      url?: string;
      firestoreFotoTemporal?: string;
      storageUnavailable?: boolean;
      errorCode?: string;
      errorMessage?: string;
    }> => {
      if (capture.uploadedUrl) {
        if (capture.uploadedUrl === 'firestore:fotoTemporal') {
          return { ok: true, storageUnavailable: true };
        }
        return { ok: true, url: capture.uploadedUrl };
      }

      const tryPhotoFirestoreFallback = async (): Promise<{
        ok: boolean;
        firestoreFotoTemporal?: string;
        storageUnavailable: boolean;
        errorCode?: string;
        errorMessage?: string;
      }> => {
        if (capture.kind === 'photo' && capture.blob && capture.blob.size > 0) {
          const compactDataUrl = await encodePhotoBlobToFirestoreDataUrl(capture.blob);
          if (compactDataUrl) {
            return {
              ok: true,
              firestoreFotoTemporal: compactDataUrl,
              storageUnavailable: true,
            };
          }
        }
        return {
          ok: false,
          storageUnavailable: true,
          errorCode: 'storage/unavailable',
          errorMessage:
            capture.kind === 'photo'
              ? 'No se pudo comprimir la fotografía para respaldo directo en Firestore.'
              : 'Firebase Storage no está habilitado en este proyecto; este video/audio permanece guardado localmente en este dispositivo.',
        };
      };

      if (
        options?.skipStorageIfKnownUnavailable !== false &&
        storageBucketUnavailableRef.current
      ) {
        return tryPhotoFirestoreFallback();
      }

      const result = await uploadSightingMediaCapture(capture);
      if (result.ok && result.url) {
        if (result.updatedCapture) {
          await idbUpdateMediaSyncStatus(capture.id, {
            blob: result.updatedCapture.blob,
            mimeType: result.updatedCapture.mimeType,
            sizeBytes: result.updatedCapture.sizeBytes,
            uploadedUrl: result.url,
          });
        } else {
          await idbUpdateMediaUploadedUrl(capture.id, result.url);
        }
        return { ok: true, url: result.url };
      }

      const errorCode = result.errorCode || 'sync-error';
      const errorMessage =
        result.errorMessage || `No se pudo subir "${capture.fileName}".`;

      if (isFirebaseStorageUnavailableError(errorCode, errorMessage)) {
        storageBucketUnavailableRef.current = true;
        const fallback = await tryPhotoFirestoreFallback();
        if (fallback.ok && fallback.firestoreFotoTemporal) {
          return fallback;
        }
        await idbUpdateMediaSyncStatus(capture.id, {
          errorCode: fallback.errorCode || 'storage/unavailable',
          lastError: fallback.errorMessage || errorMessage,
          retries: (capture.retries || 0) + 1,
          lastAttemptAt: new Date().toISOString(),
        }).catch(() => undefined);
        return fallback;
      }

      await idbUpdateMediaSyncStatus(capture.id, {
        ...(result.updatedCapture
          ? {
              blob: result.updatedCapture.blob,
              mimeType: result.updatedCapture.mimeType,
              sizeBytes: result.updatedCapture.sizeBytes,
            }
          : {}),
        errorCode,
        lastError: errorMessage,
        retries: (capture.retries || 0) + 1,
        lastAttemptAt: new Date().toISOString(),
      }).catch(() => undefined);

      return { ok: false, errorCode, errorMessage };
    },
    [],
  );

  // Automatic sequential synchronization: record-by-record AND file-by-file with isolated try/catch
  const syncOfflineOutboxToFirebase = useCallback(
    async (options?: { silentIfEmpty?: boolean }): Promise<SyncDiagnosticSummary> => {
      const emptySummary: SyncDiagnosticSummary = {
        syncedRecords: 0,
        failedRecords: 0,
        syncedMedia: 0,
        failedMedia: 0,
        timestamp: new Date().toISOString(),
      };

      if (
        offlineAutonomousRef.current ||
        !navigator.onLine ||
        Date.now() < quotaCooldownUntilRef.current
      ) {
        return emptySummary;
      }

      if (syncInFlightRef.current) {
        return syncInFlightRef.current;
      }

      // Cross-tab lease prevents two open tabs from flushing the same IndexedDB outbox in parallel
      if (!acquireOutboxSyncLease(tabIdRef.current)) {
        return emptySummary;
      }

      const task = (async (): Promise<SyncDiagnosticSummary> => {
        const [queue, allCapturesBefore] = await Promise.all([
          idbGetAllOutboxItems(),
          idbGetAllMediaCaptures().catch(() => [] as LocalMediaCapture[]),
        ]);
        const pendingCapturesBefore = allCapturesBefore.filter((c) => !c.uploadedUrl);

        if (queue.length === 0 && pendingCapturesBefore.length === 0) {
          outboxRef.current = [];
          setOutboxItems([]);
          setPendingMediaCaptures([]);
          releaseOutboxSyncLease(tabIdRef.current);
          return emptySummary;
        }

        setIsAutoSyncing(true);
        let syncedRecords = 0;
        let failedRecords = 0;
        let syncedMedia = 0;
        let failedMedia = 0;
        let firstErrorCode: string | undefined;
        let firstErrorMessage: string | undefined;
        let circuitBroken = false;
        const attemptedMediaIds = new Set<string>();

        const recordError = (code?: string, message?: string) => {
          if (!firstErrorMessage && message) {
            firstErrorCode = code || 'sync-error';
            firstErrorMessage = message;
          }
        };

        try {
          try {
            await safeEnableFirestoreNetwork();
          } catch (netErr) {
            const formatted = formatFirebaseSyncError(netErr);
            if (isFirestoreInternalAssertionError(netErr)) {
              const assertionId = extractFirestoreAssertionId(netErr);
              activateFirestoreSafetyFallback(
                'assertion',
                assertionId ? `Firestore ID: ${assertionId}` : formatted.message,
              );
            } else if (isFirestoreQuotaExhaustedError(netErr)) {
              activateFirestoreSafetyFallback('quota', formatted.message);
            } else if (formatted.code === 'sync-error') {
              activateFirestoreSafetyFallback('sync-error', formatted.message);
            }
            return {
              ...emptySummary,
              failedRecords: queue.length,
              failedMedia: pendingCapturesBefore.length,
              firstErrorCode: formatted.code,
              firstErrorMessage: formatted.message,
            };
          }

          // Phase A: Sequential Outbox sync (brigadistas -> species -> sightings -> updates -> deletes -> changelogs)
          const orderWeight: Record<OfflineOutboxItem['kind'], number> = {
            brigadista_upsert: 0,
            species_upsert: 1,
            sighting_create: 2,
            sighting_update: 3,
            sighting_delete: 4,
            species_delete: 5,
            changelog_create: 6,
          };
          const sorted = [...queue].sort(
            (a, b) =>
              orderWeight[a.kind] - orderWeight[b.kind] ||
              a.createdAt.localeCompare(b.createdAt),
          );

          for (const item of sorted) {
            if (!navigator.onLine || offlineAutonomousRef.current) break;

            try {
              if (item.kind === 'species_upsert') {
                const rawSp = item.payload as SpeciesRecord;
                const cleanSp = toFirestoreSpeciesPayload(
                  rawSp,
                  rawSp.updatedAt || new Date().toISOString(),
                );
                await setDoc(doc(db, 'species', cleanSp.id), cleanSp);
                await idbSaveSpecies({ ...cleanSp, synced: true });
                await idbRemoveOutboxItem(item.id);
                outboxRef.current = outboxRef.current.filter((o) => o.id !== item.id);
                syncedRecords += 1;
              } else if (item.kind === 'sighting_create' || item.kind === 'sighting_update') {
                const rawSi = item.payload as SightingEntry;
                if (esAvistamientoBorradorPendiente(rawSi)) {
                  await idbRemoveOutboxItem(item.id).catch(() => undefined);
                  continue;
                }
                let nextPhotoUrl = rawSi.photoUrl;
                let nextVideoUrl = rawSi.videoUrl;
                let nextAudioUrl = rawSi.audioUrl;
                let nextFotoTemporal = rawSi.fotoTemporal;
                let syncedPhotoViaFirestoreId: string | null = null;

                // Upload each attached media file in its own try/catch so a slow/failed file never blocks the sighting
                const mediaSlots: Array<{
                  kind: 'photo' | 'video' | 'audio';
                  localId?: string;
                  currentUrl?: string;
                  apply: (url: string) => void;
                }> = [
                  {
                    kind: 'photo',
                    localId: rawSi.localPhotoId,
                    currentUrl: nextPhotoUrl,
                    apply: (url) => {
                      nextPhotoUrl = url;
                    },
                  },
                  {
                    kind: 'video',
                    localId: rawSi.localVideoId,
                    currentUrl: nextVideoUrl,
                    apply: (url) => {
                      nextVideoUrl = url;
                    },
                  },
                  {
                    kind: 'audio',
                    localId: rawSi.localAudioId,
                    currentUrl: nextAudioUrl,
                    apply: (url) => {
                      nextAudioUrl = url;
                    },
                  },
                ];

                for (const slot of mediaSlots) {
                  if (!slot.localId || slot.currentUrl) continue;
                  attemptedMediaIds.add(slot.localId);
                  try {
                    const cap = await idbGetMediaCapture(slot.localId);
                    if (!cap) continue;
                    // If this photo is already embedded in fotoTemporal and Storage is unavailable, sync via Firestore directly
                    if (
                      slot.kind === 'photo' &&
                      nextFotoTemporal &&
                      storageBucketUnavailableRef.current
                    ) {
                      syncedPhotoViaFirestoreId = cap.id;
                      continue;
                    }
                    const uploadRes = await uploadSingleMediaWithTracking(cap);
                    if (uploadRes.ok && uploadRes.url) {
                      slot.apply(uploadRes.url);
                      syncedMedia += 1;
                    } else if (uploadRes.ok && uploadRes.firestoreFotoTemporal) {
                      nextFotoTemporal = nextFotoTemporal || uploadRes.firestoreFotoTemporal;
                      syncedPhotoViaFirestoreId = cap.id;
                      syncedMedia += 1;
                    } else if (slot.kind === 'photo' && nextFotoTemporal && uploadRes.storageUnavailable) {
                      syncedPhotoViaFirestoreId = cap.id;
                      syncedMedia += 1;
                    } else if (!uploadRes.storageUnavailable) {
                      failedMedia += 1;
                      recordError(uploadRes.errorCode, uploadRes.errorMessage);
                    }
                  } catch (mediaErr) {
                    const formatted = formatFirebaseSyncError(mediaErr);
                    failedMedia += 1;
                    recordError(formatted.code, formatted.message);
                  }
                }

                const cleanSi = toFirestoreSightingPayload({
                  ...rawSi,
                  photoUrl: nextPhotoUrl,
                  videoUrl: nextVideoUrl,
                  audioUrl: nextAudioUrl,
                  fotoTemporal: nextFotoTemporal,
                });
                const siRef = doc(db, 'sightings', cleanSi.id);
                if (
                  item.kind === 'sighting_update' &&
                  item.id.startsWith('outbox-si-prof-') &&
                  cleanSi.estadoValidacion !== 'verificado'
                ) {
                  const serverSnap = await getDoc(siRef).catch(() => null);
                  if (serverSnap && serverSnap.exists()) {
                    const serverSi = serverSnap.data() as SightingEntry;
                    if (serverSi.estadoValidacion === 'verificado') {
                      await idbSaveSighting({ ...serverSi, synced: true });
                      await idbRemoveOutboxItem(item.id);
                      syncedRecords += 1;
                      continue;
                    }
                  }
                }
                await setDoc(siRef, cleanSi);
                if (syncedPhotoViaFirestoreId) {
                  await idbUpdateMediaUploadedUrl(
                    syncedPhotoViaFirestoreId,
                    'firestore:fotoTemporal',
                  ).catch(() => undefined);
                }
                await idbSaveSighting({ ...cleanSi, synced: true });
                await idbRemoveOutboxItem(item.id);
                outboxRef.current = outboxRef.current.filter((o) => o.id !== item.id);
                syncedRecords += 1;
              } else if (item.kind === 'sighting_delete') {
                const target = item.payload as { sightingId: string };
                await deleteDoc(doc(db, 'sightings', target.sightingId));
                await idbRemoveOutboxItem(item.id);
                outboxRef.current = outboxRef.current.filter((o) => o.id !== item.id);
                syncedRecords += 1;
              } else if (item.kind === 'species_delete') {
                const target = item.payload as {
                  speciesId: string;
                  sightingIds: string[];
                };
                // Sequential deletes instead of an all-or-nothing batch
                for (const sid of target.sightingIds || []) {
                  try {
                    await deleteDoc(doc(db, 'sightings', sid));
                  } catch (delErr) {
                    console.warn('No se pudo eliminar avistamiento asociado:', sid, delErr);
                  }
                }
                await deleteDoc(doc(db, 'species', target.speciesId));
                await idbRemoveOutboxItem(item.id);
                syncedRecords += 1;
              } else if (item.kind === 'changelog_create') {
                const rawCh = item.payload as ChangeLogEntry;
                const cleanCh = toFirestoreChangeLogPayload(rawCh);
                await setDoc(doc(db, 'changelogs', cleanCh.id), cleanCh);
                await idbSaveChangeLog(cleanCh);
                await idbRemoveOutboxItem(item.id);
                syncedRecords += 1;
              } else if (item.kind === 'brigadista_upsert') {
                const rawBr = item.payload as BrigadistaProfile;
                let cleanBr = toFirestoreBrigadistaPayload(rawBr);
                const brRef = doc(db, 'brigadistas', cleanBr.id);
                const existingSnap = await getDoc(brRef).catch(() => null);
                if (existingSnap && existingSnap.exists()) {
                  const existingData = existingSnap.data() as Partial<BrigadistaProfile>;
                  // If another device already approved/updated this profile more recently, keep server state and clear stale pending outbox item
                  const serverAlreadyApproved =
                    existingData.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO &&
                    cleanBr.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE;
                  if (serverAlreadyApproved) {
                    await idbSaveBrigadista(existingData as BrigadistaProfile);
                    await idbRemoveOutboxItem(item.id);
                    syncedRecords += 1;
                    continue;
                  }
                  const existingLast =
                    typeof existingData.ultimaConexion === 'string'
                      ? existingData.ultimaConexion
                      : '';
                  const rawLast =
                    typeof rawBr.ultimaConexion === 'string'
                      ? rawBr.ultimaConexion
                      : '';
                  const keepExistingPresence = existingLast > rawLast;
                  cleanBr = toFirestoreBrigadistaPayload({
                    ...rawBr,
                    id: existingData.id || cleanBr.id,
                    creadoEn: existingData.creadoEn || cleanBr.creadoEn,
                    isAdmin:
                      typeof existingData.isAdmin === 'boolean'
                        ? existingData.isAdmin
                        : cleanBr.isAdmin,
                    esBaseInicial:
                      existingData.esBaseInicial === true ? true : undefined,
                    ...(keepExistingPresence
                      ? {
                          ...(typeof existingData.enLinea === 'boolean'
                            ? { enLinea: existingData.enLinea }
                            : {}),
                          ...(existingLast
                            ? { ultimaConexion: existingLast }
                            : {}),
                        }
                      : {}),
                  });
                }
                await setDoc(brRef, cleanBr);
                await idbSaveBrigadista(cleanBr);
                await idbRemoveOutboxItem(item.id);
                outboxRef.current = outboxRef.current.filter((o) => o.id !== item.id);
                syncedRecords += 1;
              }
            } catch (err) {
              const formatted = formatFirebaseSyncError(err);
              console.warn('Reintento pendiente para item offline:', item.id, formatted);
              failedRecords += 1;
              recordError(formatted.code, formatted.message);
              // NEVER drop pending outbox record on Firestore assertion/sync/quota errors
              await idbUpdateOutboxItem({
                ...item,
                retries: (item.retries || 0) + 1,
                lastError: formatted.message,
              }).catch(() => undefined);

              if (isFirestoreInternalAssertionError(err)) {
                const assertionId = extractFirestoreAssertionId(err);
                activateFirestoreSafetyFallback(
                  'assertion',
                  assertionId ? `Firestore ID: ${assertionId}` : formatted.message,
                );
                circuitBroken = true;
                break;
              }
              if (isFirestoreQuotaExhaustedError(err)) {
                activateFirestoreSafetyFallback('quota', formatted.message);
                circuitBroken = true;
                break;
              }
              if (formatted.code === 'sync-error') {
                activateFirestoreSafetyFallback('sync-error', formatted.message);
                circuitBroken = true;
                break;
              }
            }
          }

          // Phase B: Sequential retry of standalone local media captures (with Firestore fallback & verified/orphan cleanup)
          const freshCaptures = await idbGetAllMediaCaptures().catch(
            () => [] as LocalMediaCapture[],
          );
          const remainingPendingMedia = freshCaptures.filter(
            (c) => !c.uploadedUrl && !attemptedMediaIds.has(c.id),
          );

          if (remainingPendingMedia.length > 0) {
            const knownSightings = new Map<string, SightingEntry>();
            for (const si of latestDataRef.current.sightings) {
              knownSightings.set(si.id, si);
            }
            for (const draft of localDraftsRef.current) {
              knownSightings.set(draft.id, draft);
            }
            if (knownSightings.size === 0) {
              const idbSightings = await idbGetAllSightings().catch(() => []);
              for (const si of idbSightings) {
                knownSightings.set(si.id, si);
              }
            }

            for (const cap of remainingPendingMedia) {
              if (!navigator.onLine || offlineAutonomousRef.current) break;

              try {
                const parentSighting = knownSightings.get(cap.sightingId);

                // Never auto-upload media belonging to an unconfirmed local draft
                if (parentSighting && esAvistamientoBorradorPendiente(parentSighting)) {
                  continue;
                }

                // Auto-resolve photos that are already verified, already synced in Firestore fotoTemporal/photoUrl, or orphaned
                if (cap.kind === 'photo') {
                  if (!parentSighting && knownSightings.size > 0) {
                    await idbDeleteMediaCapture(cap.id).catch(() => undefined);
                    syncedMedia += 1;
                    continue;
                  }
                  if (parentSighting && esAvistamientoVerificado(parentSighting)) {
                    await idbDeleteMediaCapture(cap.id).catch(() => undefined);
                    syncedMedia += 1;
                    continue;
                  }
                  if (
                    parentSighting &&
                    (parentSighting.photoUrl || parentSighting.fotoTemporal)
                  ) {
                    await idbUpdateMediaUploadedUrl(
                      cap.id,
                      parentSighting.photoUrl || 'firestore:fotoTemporal',
                    ).catch(() => undefined);
                    syncedMedia += 1;
                    continue;
                  }
                }

                const uploadRes = await uploadSingleMediaWithTracking(cap);
                if (uploadRes.ok && uploadRes.url) {
                  syncedMedia += 1;
                  if (parentSighting) {
                    const patchedSighting: SightingEntry = {
                      ...parentSighting,
                      ...(cap.kind === 'photo' ? { photoUrl: uploadRes.url } : {}),
                      ...(cap.kind === 'video' ? { videoUrl: uploadRes.url } : {}),
                      ...(cap.kind === 'audio' ? { audioUrl: uploadRes.url } : {}),
                    };
                    knownSightings.set(parentSighting.id, patchedSighting);
                    try {
                      const cleanSi = toFirestoreSightingPayload(patchedSighting);
                      await setDoc(doc(db, 'sightings', cleanSi.id), cleanSi);
                      await idbSaveSighting({ ...cleanSi, synced: true });
                    } catch (patchErr) {
                      const formatted = formatFirebaseSyncError(patchErr);
                      console.warn(
                        'Media subida pero falló enlace con avistamiento en Firestore:',
                        cap.id,
                        formatted,
                      );
                    }
                  }
                } else if (uploadRes.ok && uploadRes.firestoreFotoTemporal) {
                  if (parentSighting) {
                    const patchedSighting: SightingEntry = {
                      ...parentSighting,
                      fotoTemporal: uploadRes.firestoreFotoTemporal,
                      fotoNombreArchivo:
                        parentSighting.fotoNombreArchivo || cap.fileName,
                    };
                    knownSightings.set(parentSighting.id, patchedSighting);
                    const cleanSi = toFirestoreSightingPayload(patchedSighting);
                    await setDoc(doc(db, 'sightings', cleanSi.id), cleanSi);
                    await idbSaveSighting({ ...cleanSi, synced: true });
                  }
                  await idbUpdateMediaUploadedUrl(
                    cap.id,
                    'firestore:fotoTemporal',
                  ).catch(() => undefined);
                  syncedMedia += 1;
                } else if (!uploadRes.storageUnavailable) {
                  failedMedia += 1;
                  recordError(uploadRes.errorCode, uploadRes.errorMessage);
                }
              } catch (mediaErr) {
                const formatted = formatFirebaseSyncError(mediaErr);
                failedMedia += 1;
                recordError(formatted.code, formatted.message);
                if (isFirestoreInternalAssertionError(mediaErr)) {
                  const assertionId = extractFirestoreAssertionId(mediaErr);
                  activateFirestoreSafetyFallback(
                    'assertion',
                    assertionId ? `Firestore ID: ${assertionId}` : formatted.message,
                  );
                  circuitBroken = true;
                  break;
                }
                if (isFirestoreQuotaExhaustedError(mediaErr)) {
                  activateFirestoreSafetyFallback('quota', formatted.message);
                  circuitBroken = true;
                  break;
                }
                if (formatted.code === 'sync-error') {
                  activateFirestoreSafetyFallback('sync-error', formatted.message);
                  circuitBroken = true;
                  break;
                }
              }
            }
          }

          const remainingOutbox = await idbGetAllOutboxItems();
          outboxRef.current = remainingOutbox;
          setOutboxItems(remainingOutbox);
          await refreshMediaStats();

          const totalSynced = syncedRecords + syncedMedia;
          if (totalSynced > 0 && !circuitBroken && Date.now() >= quotaCooldownUntilRef.current) {
            const hash = computeDatasetChecksum(
              latestDataRef.current.species,
              latestDataRef.current.sightings,
            );
            const actor =
              userSessionRef.current?.observerName || 'Dispositivo de campo';
            const syncLog = toFirestoreSyncLogPayload({
              batchHash: `${hash}-${Date.now().toString(36)}`,
              timestamp: new Date().toLocaleString('es-CR'),
              recordsSynced: totalSynced,
              deviceProfile: actor,
            });
            await setDoc(doc(db, 'synclogs', syncLog.batchHash), syncLog).catch(
              () => undefined,
            );
            setLastSavedIso(new Date().toISOString());
          }

          const summary: SyncDiagnosticSummary = {
            syncedRecords,
            failedRecords,
            syncedMedia,
            failedMedia,
            firstErrorCode,
            firstErrorMessage,
            timestamp: new Date().toISOString(),
          };
          setLastSyncDiagnostic(summary);

          if (!options?.silentIfEmpty && !circuitBroken) {
            if (failedRecords > 0 || failedMedia > 0) {
              setStorageError(
                `Sincronización parcial (${syncedRecords} reg. / ${syncedMedia} media subidos · ${failedRecords} reg. / ${failedMedia} media pendientes): ${firstErrorMessage || 'Revisa conexión o permisos de Firebase.'}`,
              );
            } else if (totalSynced > 0) {
              setStorageError(null);
              setStatusMessage(
                `Conexión recuperada: ${syncedRecords} registro(s) y ${syncedMedia} archivo(s) multimedia se sincronizaron con Firebase.`,
              );
            }
          }

          return summary;
        } finally {
          setIsAutoSyncing(false);
          syncInFlightRef.current = null;
          releaseOutboxSyncLease(tabIdRef.current);
        }
      })();

      syncInFlightRef.current = task;
      return task;
    },
    [refreshMediaStats, uploadSingleMediaWithTracking, activateFirestoreSafetyFallback],
  );

  // Cloud-authoritative IndexedDB sync readiness (never re-uploads deleted cloud species from old local IDB)
  const migrateLegacyLocalRecordsIfNeeded = useCallback(
    async (cloudSpeciesList: SpeciesRecord[]) => {
      if (migrationRanRef.current) return;
      migrationRanRef.current = true;
      idbMirrorReadyRef.current = true;

      if (cloudSpeciesList.length > 0 || localStorage.getItem(CLOUD_MIGRATED_KEY) === '1') {
        localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        void idbReplaceAll(latestDataRef.current).catch(() => undefined);
        return;
      }

      const session = userSessionRef.current;
      if (!session?.isAdmin) {
        void idbReplaceAll(latestDataRef.current).catch(() => undefined);
        return;
      }

      // Only bootstrap from legacy local IndexedDB if Firestore species collection is completely empty
      try {
        const legacy = initialIdbPromiseRef.current
          ? await initialIdbPromiseRef.current
          : { species: await idbGetAllSpecies(), sightings: await idbGetAllSightings() };
        const localSp = legacy.species.filter(
          (sp) => sp.scientificName?.trim() && sp.commonName?.trim(),
        );
        if (localSp.length > 0) {
          const nowIso = new Date().toISOString();
          for (const sp of localSp) {
            const cleanSp = toFirestoreSpeciesPayload(
              { ...sp, creatorName: sp.creatorName || session.observerName },
              nowIso,
            );
            await setDoc(doc(db, 'species', cleanSp.id), cleanSp);
          }
          const validSpeciesIds = new Set(localSp.map((s) => sanitizeFirestoreId(s.id, 'sp')));
          const cleanLocalSightings = legacy.sightings.filter(
            (si) =>
              si.microhabitat !== 'Registro primario al catalogar la especie' &&
              (si.speciesId === UNIDENTIFIED_SPECIES_ID ||
                si.esPorIdentificar === true ||
                validSpeciesIds.has(sanitizeFirestoreId(si.speciesId, 'sp'))),
          );
          for (const si of cleanLocalSightings) {
            const cleanSi = toFirestoreSightingPayload(si);
            await setDoc(doc(db, 'sightings', cleanSi.id), cleanSi);
          }
        }
        localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        void idbReplaceAll(latestDataRef.current).catch(() => undefined);
      } catch (err) {
        console.error('Error al migrar registros locales a la nube:', err);
      }
    },
    [],
  );

  // Real-time Firestore subscriptions + global INTERNAL ASSERTION FAILED (b815) shield
  // + cross-tab coordination + serialized listener lifecycle
  useEffect(() => {
    let disposed = false;
    let resumeDebounceTimer: number | null = null;
    const isQuotaCoolingDown = () => Date.now() < quotaCooldownUntilRef.current;

    // 1. Capture global asynchronous Firestore SDK crashes (e.g. INTERNAL ASSERTION FAILED ID: b815)
    //    so they NEVER freeze/white-screen the app or wipe the local IndexedDB queue.
    const onGlobalError = (event: ErrorEvent) => {
      const candidate = event.error || event.message;
      if (isFirestoreInternalAssertionError(candidate)) {
        event.preventDefault();
        const assertionId = extractFirestoreAssertionId(candidate);
        activateFirestoreSafetyFallback(
          'assertion',
          assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
        );
      }
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isFirestoreInternalAssertionError(event.reason)) {
        event.preventDefault();
        const assertionId = extractFirestoreAssertionId(event.reason);
        activateFirestoreSafetyFallback(
          'assertion',
          assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
        );
      }
    };
    window.addEventListener('error', onGlobalError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    // 2. Cross-tab sync guard (BroadcastChannel + localStorage fallback):
    //    if another tab hits b815 / resource-exhausted / sync-error, pause this tab too.
    let guardChannel: BroadcastChannel | null = null;
    const applyExternalCooldown = (record: SharedCooldownRecord | null) => {
      if (!record || record.sourceTabId === tabIdRef.current) return;
      if (record.until <= Date.now()) return;
      activateFirestoreSafetyFallback(record.reason, record.detail, {
        broadcast: false,
        explicitUntil: record.until,
      });
    };
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        guardChannel = new BroadcastChannel(CBLS_SYNC_GUARD_CHANNEL);
        syncGuardChannelRef.current = guardChannel;
        guardChannel.onmessage = (evt: MessageEvent) => {
          const data = evt.data as { type?: string; payload?: SharedCooldownRecord } | null;
          if (data?.type === 'cooldown' && data.payload) {
            applyExternalCooldown(data.payload);
          }
        };
      } catch {
        guardChannel = null;
      }
    }
    const onStorageSyncGuard = (evt: StorageEvent) => {
      if (evt.key === CBLS_COOLDOWN_STORAGE_KEY && evt.newValue) {
        applyExternalCooldown(readSharedFirestoreCooldown());
      }
    };
    window.addEventListener('storage', onStorageSyncGuard);

    // Respect any cooldown already active from another tab before opening listeners
    const initialSharedCooldown = readSharedFirestoreCooldown();
    if (initialSharedCooldown && initialSharedCooldown.until > Date.now()) {
      quotaCooldownUntilRef.current = initialSharedCooldown.until;
      firestoreFallbackReasonRef.current = initialSharedCooldown.reason;
      setQuotaCooldownUntil(initialSharedCooldown.until);
      setQuotaCacheMode(true);
      setFirestoreFallbackReason(initialSharedCooldown.reason);
      setFirestoreFallbackDetail(initialSharedCooldown.detail || null);
    }

    const flushAndRefresh = (forceServerSnapshot: boolean) => {
      if (
        disposed ||
        !navigator.onLine ||
        offlineAutonomousRef.current ||
        isQuotaCoolingDown()
      ) {
        return;
      }
      const needsOutboxFlush = outboxRef.current.length > 0;
      const flushPromise = needsOutboxFlush
        ? syncOfflineOutboxToFirebase({ silentIfEmpty: true })
        : Promise.resolve();
      void flushPromise.finally(() => {
        // Real-time onSnapshot listeners already stream live updates with minimal reads;
        // only fall back to a server collection fetch when explicitly forced (offline recovery)
        // or when the live stream is not yet connected from server.
        if (
          !disposed &&
          navigator.onLine &&
          !offlineAutonomousRef.current &&
          !isQuotaCoolingDown() &&
          (forceServerSnapshot || !cloudConnectedRef.current)
        ) {
          void refreshCatalogFromServer(forceServerSnapshot);
        }
      });
    };

    void reloadFromIdb().then(() => {
      if (
        !disposed &&
        outboxRef.current.length > 0 &&
        navigator.onLine &&
        !offlineAutonomousRef.current &&
        !isQuotaCoolingDown() &&
        document.visibilityState === 'visible'
      ) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
      }
    });

    // Periodic automatic outbox retry (zero Firestore reads when outbox is empty or during cooldown)
    const outboxAutoRetryTimer = window.setInterval(() => {
      if (
        !disposed &&
        outboxRef.current.length > 0 &&
        navigator.onLine &&
        !offlineAutonomousRef.current &&
        !isQuotaCoolingDown() &&
        document.visibilityState === 'visible'
      ) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
      }
    }, 20_000);

    const speciesQuery = query(
      collection(db, 'species'),
      where('isSample', '==', true),
    );
    const sightingsQuery = query(
      collection(db, 'sightings'),
      where('individualCount', '>=', 1),
    );
    const changelogsQuery = query(
      collection(db, 'changelogs'),
      where('timestamp', '>=', ''),
    );
    const synclogsQuery = query(
      collection(db, 'synclogs'),
      where('recordsSynced', '>=', 0),
    );
    const brigadistasQuery = query(
      collection(db, 'brigadistas'),
      where('brigada', 'in', [
        'Tarrazú',
        'Dota',
        'León Cortés',
        COORDINADOR_GENERAL_LABEL,
        ALIADO_COMUNITARIO_LABEL,
      ]),
    );
    const alertasQuery = query(
      collection(db, 'alertas'),
      where('estado', 'in', ['activa', 'atendida']),
    );

    const pendingCounts = { sp: 0, si: 0 };
    const updatePending = () => setPendingCloudWrites(pendingCounts.sp + pendingCounts.si);

    const retryTimers: number[] = [];
    const detachHooks: Array<() => void> = [];
    const reconnectHooks: Array<() => void> = [];

    const clearAllRetryTimers = () => {
      while (retryTimers.length > 0) {
        const t = retryTimers.pop();
        if (typeof t === 'number') {
          window.clearTimeout(t);
        }
      }
    };

    // Guarantee any lingering listener from a previous effect pass is cleaned up first
    listenerRegistryRef.current.forEach((unsub) => {
      try {
        unsub();
      } catch {
        // ignore
      }
    });
    listenerRegistryRef.current.clear();

    const subscribeResilient = (
      attach: (onError: (error: unknown) => void, onHealthy: () => void) => () => void,
      options: {
        label: string;
        onPermanentError?: (error: unknown) => void;
      },
    ) => {
      let attempts = 0;
      let isDetached = true;
      let lastPermanentErrorAt = 0;

      const clearCurrent = () => {
        const existingUnsub = listenerRegistryRef.current.get(options.label);
        if (existingUnsub) {
          listenerRegistryRef.current.delete(options.label);
          try {
            existingUnsub();
          } catch {
            // ignore
          }
        }
      };

      const detach = () => {
        clearCurrent();
        isDetached = true;
      };

      const connect = () => {
        if (disposed || offlineAutonomousRef.current || isQuotaCoolingDown()) {
          detach();
          return;
        }
        // Always unsubscribe previous listener for this label before opening a new one (prevents duplicates)
        clearCurrent();
        const epochAtConnect = listenerEpochRef.current;
        isDetached = false;
        try {
          const unsub = attach(
            (error) => {
              if (disposed || epochAtConnect !== listenerEpochRef.current) return;
              clearCurrent();
              isDetached = true;

              if (isFirestoreInternalAssertionError(error)) {
                lastPermanentErrorAt = Date.now();
                const assertionId = extractFirestoreAssertionId(error);
                activateFirestoreSafetyFallback(
                  'assertion',
                  assertionId
                    ? `Firestore ID: ${assertionId}`
                    : 'Firestore INTERNAL ASSERTION FAILED',
                );
                return;
              }

              if (isFirestoreQuotaExhaustedError(error)) {
                lastPermanentErrorAt = Date.now();
                activateFirestoreSafetyFallback('quota');
                return;
              }

              const formatted = formatFirebaseSyncError(error);
              if (formatted.code === 'sync-error') {
                lastPermanentErrorAt = Date.now();
                activateFirestoreSafetyFallback('sync-error', formatted.message);
                return;
              }

              if (formatted.code === 'permission-denied' || attempts >= 3) {
                lastPermanentErrorAt = Date.now();
                options.onPermanentError?.(error);
                return;
              }
              attempts += 1;
              const delayMs = Math.min(15_000, 2000 * Math.pow(2, attempts - 1));
              const timer = window.setTimeout(() => {
                if (
                  !disposed &&
                  epochAtConnect === listenerEpochRef.current &&
                  !offlineAutonomousRef.current &&
                  !isQuotaCoolingDown()
                ) {
                  connect();
                }
              }, delayMs);
              retryTimers.push(timer);
            },
            () => {
              if (epochAtConnect !== listenerEpochRef.current) return;
              attempts = 0;
              lastPermanentErrorAt = 0;
              clearQuotaCacheMode();
            },
          );
          listenerRegistryRef.current.set(options.label, unsub);
        } catch (syncAttachErr) {
          clearCurrent();
          isDetached = true;
          if (isFirestoreInternalAssertionError(syncAttachErr)) {
            const assertionId = extractFirestoreAssertionId(syncAttachErr);
            activateFirestoreSafetyFallback(
              'assertion',
              assertionId
                ? `Firestore ID: ${assertionId}`
                : 'Firestore INTERNAL ASSERTION FAILED',
            );
          } else if (isFirestoreQuotaExhaustedError(syncAttachErr)) {
            activateFirestoreSafetyFallback('quota');
          } else {
            const formatted = formatFirebaseSyncError(syncAttachErr);
            activateFirestoreSafetyFallback('sync-error', formatted.message);
          }
        }
      };

      detachHooks.push(detach);
      // Avoid racing parallel listener initialization from hidden background tabs;
      // background tabs attach cleanly when brought to foreground.
      if (document.visibilityState === 'visible' && !offlineAutonomousRef.current && !isQuotaCoolingDown()) {
        connect();
      }
      reconnectHooks.push(() => {
        if (isDetached && !disposed && !offlineAutonomousRef.current && !isQuotaCoolingDown()) {
          if (lastPermanentErrorAt > 0 && Date.now() - lastPermanentErrorAt < 45_000) {
            return;
          }
          attempts = 0;
          connect();
        }
      });
    };

    detachAllListenersRef.current = () => {
      clearAllRetryTimers();
      detachHooks.forEach((fn) => fn());
    };
    reconnectAllListenersRef.current = async () => {
      if (disposed || !navigator.onLine || offlineAutonomousRef.current || isQuotaCoolingDown()) {
        return;
      }
      try {
        await safeEnableFirestoreNetwork();
      } catch (err) {
        if (isFirestoreInternalAssertionError(err)) {
          const assertionId = extractFirestoreAssertionId(err);
          activateFirestoreSafetyFallback(
            'assertion',
            assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
          );
          return;
        }
        if (isFirestoreQuotaExhaustedError(err)) {
          activateFirestoreSafetyFallback('quota');
          return;
        }
        const formatted = formatFirebaseSyncError(err);
        activateFirestoreSafetyFallback('sync-error', formatted.message);
        return;
      }
      if (disposed || offlineAutonomousRef.current || isQuotaCoolingDown()) return;
      reconnectHooks.forEach((fn) => fn());
    };

    // Single unified debounced resume handler (eliminates duplicate parallel reconnect/enableNetwork storms)
    const scheduleResumeSync = (forceServerSnapshot: boolean) => {
      if (disposed || !navigator.onLine || offlineAutonomousRef.current || isQuotaCoolingDown()) {
        return;
      }
      if (resumeDebounceTimer !== null) {
        window.clearTimeout(resumeDebounceTimer);
      }
      resumeDebounceTimer = window.setTimeout(() => {
        resumeDebounceTimer = null;
        if (
          disposed ||
          !navigator.onLine ||
          offlineAutonomousRef.current ||
          isQuotaCoolingDown()
        ) {
          return;
        }
        void (reconnectAllListenersRef.current?.() ?? Promise.resolve()).finally(() => {
          flushAndRefresh(forceServerSnapshot);
        });
      }, 650);
    };

    const onOnline = () => {
      setBrowserOnline(true);
      scheduleResumeSync(true);
    };
    const onOffline = () => {
      setBrowserOnline(false);
      setCloudConnected(false);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleResumeSync(!cloudConnectedRef.current);
      }
    };
    const onPageShow = () => {
      scheduleResumeSync(!cloudConnectedRef.current);
    };
    const onFocus = () => {
      scheduleResumeSync(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          speciesQuery,
          { includeMetadataChanges: true },
          (snapshot) => {
            const rawItems = snapshot.docs.map((d) => ({
              ...(d.data() as SpeciesRecord),
              isSample: true,
              synced: !d.metadata.hasPendingWrites,
            }));
            const items = rawItems.map(normalizeSpeciesPhotoRecord);

            pendingCounts.sp = snapshot.docs.filter((d) => d.metadata.hasPendingWrites).length;
            updatePending();
            setCloudConnected(!snapshot.metadata.fromCache);
            if (!snapshot.metadata.fromCache) {
              onHealthy();
              setStorageError((prev) =>
                prev && prev.includes('Error de lectura en tiempo real de especies')
                  ? null
                  : prev,
              );
            }

            const merged = mergePendingSpecies(items, outboxRef.current);
            setSpecies(merged);
            setLastSavedIso(new Date().toISOString());

            if (!snapshot.metadata.fromCache) {
              // Ensure real-time cloud deletions are immediately mirrored into IndexedDB & offline cache on all devices
              idbMirrorReadyRef.current = true;
              for (const change of snapshot.docChanges()) {
                if (change.type === 'removed') {
                  const removedSp = change.doc.data() as Partial<SpeciesRecord> | undefined;
                  void evictSpeciesPhotoFromOfflineCache(removedSp?.photoUrl);
                }
              }
            }
            syncIdbMirror({ species: merged });

            if (!snapshot.metadata.fromCache) {
              void migrateLegacyLocalRecordsIfNeeded(items);
              void runCloudCatalogMaintenance(rawItems);
            }
          },
          onError,
        ),
      {
        label: 'species',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'species');
          } catch {
            const formatted = formatFirebaseSyncError(error);
            setStorageError(
              `Error de lectura en tiempo real de especies (${formatted.code}).`,
            );
          }
        },
      },
    );

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          sightingsQuery,
          { includeMetadataChanges: true },
          (snapshot) => {
            const items = snapshot.docs
              .map((d) => {
                const data = d.data() as SightingEntry;
                const isPorId =
                  data.esPorIdentificar === true ||
                  data.speciesId === UNIDENTIFIED_SPECIES_ID;
                return {
                  ...data,
                  especieId: isPorId ? null : data.speciesId,
                  synced: !d.metadata.hasPendingWrites,
                };
              })
              .filter((s) => s.microhabitat !== 'Registro primario al catalogar la especie');

            pendingCounts.si = snapshot.docs.filter((d) => d.metadata.hasPendingWrites).length;
            updatePending();
            if (!snapshot.metadata.fromCache) {
              onHealthy();
              idbMirrorReadyRef.current = true;
              for (const change of snapshot.docChanges()) {
                if (change.type === 'removed') {
                  void idbDeleteMediaBySighting(change.doc.id).catch(() => undefined);
                }
              }
              setStorageError((prev) =>
                prev && prev.includes('Error de lectura en tiempo real de avistamientos')
                  ? null
                  : prev,
              );
            }

            const merged = mergePendingSightings(
              items,
              outboxRef.current,
              localDraftsRef.current,
            );
            setSightings(merged);
            syncIdbMirror({ sightings: merged });

            // Auto-free temporary photo blobs from local IndexedDB on any device once a sighting is verified
            // OR already synced via fotoTemporal/photoUrl so verified/synced sightings never stay stuck in local queue
            const sightingsToClean = items.filter(
              (s) =>
                !cleanedVerifiedPhotosRef.current.has(s.id) &&
                (esAvistamientoVerificado(s) || Boolean(s.fotoTemporal || s.photoUrl)),
            );
            if (sightingsToClean.length > 0) {
              void (async () => {
                let changedAny = false;
                for (const s of sightingsToClean) {
                  cleanedVerifiedPhotosRef.current.add(s.id);
                  const caps = await idbGetMediaBySighting(s.id).catch(() => []);
                  for (const cap of caps) {
                    if (cap.kind !== 'photo') continue;
                    if (esAvistamientoVerificado(s)) {
                      await idbDeleteMediaCapture(cap.id).catch(() => undefined);
                      changedAny = true;
                    } else if (!cap.uploadedUrl && (s.fotoTemporal || s.photoUrl)) {
                      await idbUpdateMediaUploadedUrl(
                        cap.id,
                        s.photoUrl || 'firestore:fotoTemporal',
                      ).catch(() => undefined);
                      changedAny = true;
                    }
                  }
                }
                if (changedAny) {
                  void refreshMediaStats();
                }
              })();
            }
          },
          onError,
        ),
      {
        label: 'sightings',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'sightings');
          } catch {
            const formatted = formatFirebaseSyncError(error);
            setStorageError(
              `Error de lectura en tiempo real de avistamientos (${formatted.code}).`,
            );
          }
        },
      },
    );

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          changelogsQuery,
          (snapshot) => {
            if (!snapshot.metadata.fromCache) {
              onHealthy();
            }
            const items = snapshot.docs.map((d) => d.data() as ChangeLogEntry);
            const merged = mergePendingChangeLogs(items, outboxRef.current);
            setChangeLogs(merged);
            syncIdbMirror({ changeLogs: merged });
          },
          onError,
        ),
      {
        label: 'changelogs',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'changelogs');
          } catch {
            // keep UI running
          }
        },
      },
    );

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          synclogsQuery,
          (snapshot) => {
            if (!snapshot.metadata.fromCache) {
              onHealthy();
            }
            const items = snapshot.docs.map((d) => d.data() as SyncBatchLog);
            setSyncLogs(items);
            syncIdbMirror({ syncLogs: items });
          },
          onError,
        ),
      {
        label: 'synclogs',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'synclogs');
          } catch {
            // keep UI running
          }
        },
      },
    );

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          brigadistasQuery,
          (snapshot) => {
            if (!snapshot.metadata.fromCache) {
              onHealthy();
            }
            const cloudUsers = snapshot.docs.map((d) => d.data() as BrigadistaProfile);
            rawCloudBrigadistasRef.current = cloudUsers;
            const merged = mergePendingBrigadistas(cloudUsers, outboxRef.current);
            setBrigadistas(merged);
            brigadistasRef.current = merged;
            void idbReplaceBrigadistas(merged).catch(() => undefined);

            // Silently migrate legacy cloud ErikS record from any cantonal brigade to Coordinador General
            if (!snapshot.metadata.fromCache) {
              const staleCloudErik = cloudUsers.find(
                (u) =>
                  normalizeBrigadistaKey(u.nombre) === 'eriks' &&
                  u.brigada !== COORDINADOR_GENERAL_LABEL,
              );
              if (staleCloudErik) {
                const normalizedErik = merged.find(
                  (u) => normalizeBrigadistaKey(u.nombre) === 'eriks',
                );
                if (normalizedErik) {
                  const docId = sanitizeFirestoreId(staleCloudErik.id || normalizedErik.id, 'usr');
                  void setDoc(
                    doc(db, 'brigadistas', docId),
                    toFirestoreBrigadistaPayload({
                      ...normalizedErik,
                      id: docId,
                      brigada: COORDINADOR_GENERAL_LABEL,
                    }),
                    { merge: true },
                  ).catch(() => undefined);
                }
              }
            }
          },
          onError,
        ),
      {
        label: 'brigadistas',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'brigadistas');
          } catch {
            // keep UI running with local IndexedDB + base users
          }
        },
      },
    );

    subscribeResilient(
      (onError, onHealthy) =>
        onSnapshot(
          alertasQuery,
          (snapshot) => {
            if (!snapshot.metadata.fromCache) {
              onHealthy();
            }
            const cloudAlertas = snapshot.docs
              .map((d) => d.data() as AlertaEmergenciaCBLS)
              .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
            setEmergencyAlerts(cloudAlertas);
            try {
              localStorage.setItem('cbls_alertas', JSON.stringify(cloudAlertas.slice(0, 50)));
            } catch {
              // ignore localStorage quota errors
            }
          },
          onError,
        ),
      {
        label: 'alertas',
        onPermanentError: (error) => {
          if (isFirestoreQuotaExhaustedError(error)) {
            activateQuotaCacheFallback();
            return;
          }
          try {
            handleFirestoreError(error, OperationType.LIST, 'alertas');
          } catch {
            // keep local alerts available offline
          }
        },
      },
    );

    return () => {
      disposed = true;
      listenerEpochRef.current += 1;
      window.clearInterval(outboxAutoRetryTimer);
      if (resumeDebounceTimer !== null) {
        window.clearTimeout(resumeDebounceTimer);
        resumeDebounceTimer = null;
      }
      clearAllRetryTimers();
      if (quotaCooldownTimerRef.current !== null) {
        window.clearTimeout(quotaCooldownTimerRef.current);
        quotaCooldownTimerRef.current = null;
      }
      detachAllListenersRef.current = null;
      reconnectAllListenersRef.current = null;
      window.removeEventListener('error', onGlobalError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      window.removeEventListener('storage', onStorageSyncGuard);
      if (guardChannel) {
        try {
          guardChannel.close();
        } catch {
          // ignore
        }
        syncGuardChannelRef.current = null;
      }
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      listenerRegistryRef.current.forEach((u) => {
        try {
          u();
        } catch {
          // ignore
        }
      });
      listenerRegistryRef.current.clear();
    };
  }, [
    reloadFromIdb,
    syncIdbMirror,
    migrateLegacyLocalRecordsIfNeeded,
    runCloudCatalogMaintenance,
    syncOfflineOutboxToFirebase,
    refreshCatalogFromServer,
    refreshMediaStats,
    activateFirestoreSafetyFallback,
    activateQuotaCacheFallback,
    clearQuotaCacheMode,
  ]);

  // Trigger legacy migration immediately if user logs in as admin after initial load
  useEffect(() => {
    if (userSession?.isAdmin && cloudConnected && !migrationRanRef.current) {
      void migrateLegacyLocalRecordsIfNeeded(species);
    }
  }, [userSession, cloudConnected, species, migrateLegacyLocalRecordsIfNeeded]);

  const effectiveOffline = offlineAutonomousMode || !browserOnline;
  const wsConnected = !effectiveOffline && (cloudConnected || browserOnline);

  const enqueueOutbox = useCallback(async (item: OfflineOutboxItem) => {
    await idbEnqueueOutboxItem(item);
    const updated = await idbGetAllOutboxItems();
    outboxRef.current = updated;
    setOutboxItems(updated);
  }, []);

  const appendCloudChangeLog = useCallback(
    async (
      action: ChangeLogAction,
      target: string,
      details?: string,
      overrideActorName?: string,
    ) => {
      const id = `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const entry = toFirestoreChangeLogPayload({
        id,
        actorName: (overrideActorName || userSession?.observerName || 'Observador CBLS').trim(),
        action,
        target,
        details,
        timestamp: new Date().toISOString(),
      });

      await idbSaveChangeLog(entry).catch(() => undefined);
      setChangeLogs((prev) =>
        [entry, ...prev.filter((c) => c.id !== entry.id)].sort((a, b) =>
          b.timestamp.localeCompare(a.timestamp),
        ),
      );

      if (offlineAutonomousRef.current || !navigator.onLine) {
        await enqueueOutbox({
          id: `outbox-chg-${entry.id}`,
          kind: 'changelog_create',
          entityId: entry.id,
          payload: entry,
          createdAt: entry.timestamp,
          retries: 0,
        });
        return entry;
      }

      try {
        await Promise.race([
          setDoc(doc(db, 'changelogs', entry.id), entry),
          new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error('changelog-timeout')), 5000);
          }),
        ]);
      } catch (err) {
        console.warn('Changelog guardado offline en cola:', err);
        await enqueueOutbox({
          id: `outbox-chg-${entry.id}`,
          kind: 'changelog_create',
          entityId: entry.id,
          payload: entry,
          createdAt: entry.timestamp,
          retries: 0,
        });
      }
      return entry;
    },
    [userSession, enqueueOutbox],
  );

  // Keep active user session synchronized with silent migration (brigada: "Tarrazú") & approval updates
  useEffect(() => {
    setUserSession((prev) => {
      if (!prev) return prev;
      const matched = brigadistas.find(
        (u) =>
          (prev.userId && u.id === prev.userId) ||
          normalizeBrigadistaKey(u.nombre) === normalizeBrigadistaKey(prev.observerName),
      );
      if (!matched) {
        const expectedBrigada =
          normalizeBrigadistaKey(prev.observerName) === 'eriks'
            ? COORDINADOR_GENERAL_LABEL
            : prev.brigada || 'Tarrazú';
        if (prev.brigada !== expectedBrigada) {
          const updated: UserSession = {
            ...prev,
            brigada: expectedBrigada,
            estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
          };
          try {
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        }
        return prev;
      }

      if (matched.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO && !matched.isAdmin) {
        try {
          localStorage.removeItem(SESSION_STORAGE_KEY);
        } catch {
          // ignore
        }
        return null;
      }

      if (
        prev.userId === matched.id &&
        prev.brigada === matched.brigada &&
        prev.rol === matched.rol &&
        (prev.especialidadCurador ?? null) === (matched.especialidadCurador ?? null) &&
        prev.isAdmin === matched.isAdmin &&
        prev.estadoAprobacion === matched.estadoAprobacion &&
        prev.observerName === matched.nombre
      ) {
        return prev;
      }

      const syncedSession: UserSession = {
        userId: matched.id,
        observerName: matched.nombre,
        observerCode: matched.pin || prev.observerCode,
        brigada: matched.brigada,
        rol: matched.rol,
        especialidadCurador:
          matched.rol === ROLES_CBLS.CURADOR
            ? matched.especialidadCurador || 'General'
            : null,
        isAdmin: matched.isAdmin,
        estadoAprobacion: matched.estadoAprobacion,
      };
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(syncedSession));
      } catch {
        // ignore
      }
      return syncedSession;
    });
  }, [brigadistas]);

  // Apply visible DOM permission rules whenever active session changes
  useEffect(() => {
    aplicarPermisosEnInterfazCBLS(userSession);
  }, [userSession, brigadistas]);

  // Resolve stable active brigadista ID for presence tracking
  const activePresenceBrigadistaId = useMemo(() => {
    if (!userSession) return null;
    if (
      userSession.estadoAprobacion &&
      userSession.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
      !userSession.isAdmin
    ) {
      return null;
    }
    const matched = brigadistas.find(
      (u) =>
        (userSession.userId && u.id === userSession.userId) ||
        normalizeBrigadistaKey(u.nombre) ===
          normalizeBrigadistaKey(userSession.observerName),
    );
    return matched?.id ?? userSession.userId ?? null;
  }, [userSession, brigadistas]);

  // Quota-efficient real-time presence & last connection heartbeat (visible only to Admin in UI)
  useEffect(() => {
    if (!activePresenceBrigadistaId || !userSession) return;

    const HEARTBEAT_INTERVAL_MS = 90_000;
    const MIN_WRITE_GAP_MS = 20_000;
    let lastWriteAtMs = 0;
    let lastSentOnline: boolean | null = null;
    let disposed = false;

    const resolveTargetProfile = (): {
      docId: string;
      profile: BrigadistaProfile;
    } | null => {
      const currentList = brigadistasRef.current;
      const profile = currentList.find(
        (u) =>
          u.id === activePresenceBrigadistaId ||
          normalizeBrigadistaKey(u.nombre) ===
            normalizeBrigadistaKey(userSession.observerName),
      );
      if (!profile) return null;

      const cloudMatch = rawCloudBrigadistasRef.current.find(
        (c) =>
          c.id === profile.id ||
          normalizeBrigadistaKey(c.nombre) ===
            normalizeBrigadistaKey(profile.nombre),
      );
      const docId = sanitizeFirestoreId(cloudMatch?.id || profile.id, 'usr');
      return { docId, profile };
    };

    const publishPresence = async (online: boolean, force = false) => {
      const target = resolveTargetProfile();
      if (!target) return;

      const nowMs = Date.now();
      if (
        !force &&
        lastSentOnline === online &&
        nowMs - lastWriteAtMs < MIN_WRITE_GAP_MS
      ) {
        return;
      }

      const nowIso = new Date(nowMs).toISOString();
      lastWriteAtMs = nowMs;
      lastSentOnline = online;

      // Update local state optimistically so Admin sees live status immediately
      if (!disposed) {
        setBrigadistas((prev) => {
          const next = prev.map((u) =>
            u.id === target.profile.id
              ? { ...u, enLinea: online, ultimaConexion: nowIso }
              : u,
          );
          brigadistasRef.current = next;
          return next;
        });
      }

      if (offlineAutonomousRef.current || !navigator.onLine) {
        return;
      }

      const brRef = doc(db, 'brigadistas', target.docId);
      try {
        await updateDoc(brRef, {
          enLinea: online,
          ultimaConexion: nowIso,
        });
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: string }).code || '').toLowerCase()
            : '';
        // If base user doc does not exist in Firestore yet, seed it with presence fields
        if (code === 'not-found' || code.includes('not-found')) {
          try {
            const fullPayload = toFirestoreBrigadistaPayload({
              ...target.profile,
              id: target.docId,
              enLinea: online,
              ultimaConexion: nowIso,
            });
            await setDoc(brRef, fullPayload);
          } catch {
            // Silently ignore transient presence errors
          }
        }
      }
    };

    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      void publishPresence(true, true);
    }

    const heartbeatTimer = window.setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        !offlineAutonomousRef.current
      ) {
        void publishPresence(true, true);
      }
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void publishPresence(false, true);
      } else {
        void publishPresence(true, false);
      }
    };

    const handlePageHide = () => {
      void publishPresence(false, true);
    };

    const handleOnline = () => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible'
      ) {
        void publishPresence(true, false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('online', handleOnline);

    return () => {
      disposed = true;
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('online', handleOnline);
      void publishPresence(false, true);
    };
  }, [activePresenceBrigadistaId, userSession?.observerName, effectiveOffline]);

  const persistBrigadistaProfile = useCallback(
    async (
      profile: BrigadistaProfile,
    ): Promise<{ ok: boolean; syncedCloud: boolean; error?: string }> => {
      let clean = toFirestoreBrigadistaPayload(profile);
      await idbSaveBrigadista(clean).catch(() => undefined);

      setBrigadistas((prev) => {
        const exists = prev.some((u) => u.id === clean.id);
        const nextList = exists
          ? prev.map((u) => (u.id === clean.id ? clean : u))
          : [...prev, clean];
        const merged = mergeBrigadistasWithBase(nextList);
        brigadistasRef.current = merged;
        return merged;
      });

      const isOfflineNow = offlineAutonomousRef.current || !navigator.onLine;
      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-usr-${clean.id}`,
          kind: 'brigadista_upsert',
          entityId: clean.id,
          payload: clean,
          createdAt: clean.actualizadoEn,
          retries: 0,
        });
        return { ok: true, syncedCloud: false };
      }

      try {
        const brRef = doc(db, 'brigadistas', clean.id);
        const existingSnap = await getDoc(brRef).catch(() => null);
        if (existingSnap && existingSnap.exists()) {
          const existingData = existingSnap.data() as Partial<BrigadistaProfile>;
          const existingLast =
            typeof existingData.ultimaConexion === 'string'
              ? existingData.ultimaConexion
              : '';
          const profileLast =
            typeof profile.ultimaConexion === 'string'
              ? profile.ultimaConexion
              : '';
          const keepExistingPresence = existingLast > profileLast;
          clean = toFirestoreBrigadistaPayload({
            ...profile,
            id: existingData.id || clean.id,
            creadoEn: existingData.creadoEn || clean.creadoEn,
            isAdmin:
              typeof existingData.isAdmin === 'boolean'
                ? existingData.isAdmin
                : clean.isAdmin,
            esBaseInicial:
              existingData.esBaseInicial === true ? true : undefined,
            ...(keepExistingPresence
              ? {
                  ...(typeof existingData.enLinea === 'boolean'
                    ? { enLinea: existingData.enLinea }
                    : {}),
                  ...(existingLast ? { ultimaConexion: existingLast } : {}),
                }
              : {}),
          });
        }
        await setDoc(brRef, clean);
        await idbSaveBrigadista(clean).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-usr-${clean.id}`).catch(() => undefined);
        const remainingOutbox = await idbGetAllOutboxItems().catch(() => outboxRef.current);
        outboxRef.current = remainingOutbox;
        setOutboxItems(remainingOutbox);
        return { ok: true, syncedCloud: true };
      } catch (err) {
        const formatted = formatFirebaseSyncError(err);
        console.warn('Perfil de brigadista guardado en cola offline:', formatted);
        await enqueueOutbox({
          id: `outbox-usr-${clean.id}`,
          kind: 'brigadista_upsert',
          entityId: clean.id,
          payload: clean,
          createdAt: clean.actualizadoEn,
          retries: 1,
          lastError: formatted.message,
        });
        setStorageError(
          `No se pudo guardar el perfil de ${clean.nombre} en Firebase: ${formatted.message}`,
        );
        return { ok: false, syncedCloud: false, error: formatted.message };
      }
    },
    [enqueueOutbox],
  );

  const loginBrigadista = useCallback(
    (
      userIdOrName: string,
      pin: string,
    ): { ok: boolean; error?: string; isAdmin?: boolean; pending?: boolean } => {
      const cleanPin = String(pin || '').trim();
      const targetQuery = String(userIdOrName || '').trim();
      const currentUsers = brigadistasRef.current;

      let matched = currentUsers.find(
        (u) =>
          u.id === targetQuery ||
          normalizeBrigadistaKey(u.nombre) === normalizeBrigadistaKey(targetQuery),
      );

      // Compatibility: if user typed only a legacy assigned PIN without selecting from dropdown
      if (!matched && cleanPin) {
        matched = currentUsers.find(
          (u) =>
            u.pin === cleanPin &&
            (!targetQuery ||
              normalizeBrigadistaKey(u.nombre).startsWith(
                normalizeBrigadistaKey(targetQuery),
              )),
        );
      }

      if (!matched) {
        // Fallback to legacy code validation
        const check = validateAccessCode(cleanPin);
        if (!check.valid) {
          return {
            ok: false,
            error:
              'Selecciona tu perfil registrado e ingresa tu PIN de 4 dígitos.',
          };
        }
        const resolvedName = check.assignedName || targetQuery;
        if (!resolvedName) {
          return { ok: false, error: 'Por favor selecciona o indica tu nombre.' };
        }
        const resolvedRol = normalizeRolCBLS(undefined, resolvedName, check.isAdmin);
        const fallbackBrigada =
          normalizeBrigadistaKey(resolvedName) === 'eriks'
            ? COORDINADOR_GENERAL_LABEL
            : 'Tarrazú';
        const fallbackSession: UserSession = {
          observerName: resolvedName,
          observerCode: check.normalized,
          brigada: fallbackBrigada,
          rol: resolvedRol,
          isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
          estadoAprobacion: ESTADOS_APROBACION_CBLS.APROBADO,
        };
        setUserSession(fallbackSession);
        try {
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(fallbackSession));
        } catch {
          // ignore
        }
        const fallbackRoleSuffix =
          resolvedRol === ROLES_CBLS.ADMIN
            ? ' · Admin'
            : resolvedRol === ROLES_CBLS.COORDINADOR &&
                fallbackBrigada !== COORDINADOR_GENERAL_LABEL
              ? ' · Coordinador'
              : '';
        setStatusMessage(
          `Sesión activa: ${fallbackSession.observerName} · ${formatBrigadaLabel(fallbackBrigada)}${fallbackRoleSuffix}`,
        );
        return { ok: true, isAdmin: fallbackSession.isAdmin };
      }

      const authRes = autenticarBrigadistaCBLS(matched, cleanPin);
      if (!authRes.ok) {
        return {
          ok: false,
          error: authRes.error,
          pending: authRes.reason === 'pending',
        };
      }

      const resolvedRol = normalizeRolCBLS(matched.rol, matched.nombre, matched.isAdmin);
      const resolvedBrigada =
        normalizeBrigadistaKey(matched.nombre) === 'eriks'
          ? COORDINADOR_GENERAL_LABEL
          : resolvedRol === ROLES_CBLS.ALIADO
            ? ALIADO_COMUNITARIO_LABEL
            : matched.brigada || 'Tarrazú';
      const session: UserSession = {
        userId: matched.id,
        observerName: matched.nombre,
        observerCode: matched.pin || cleanPin,
        brigada: resolvedBrigada,
        rol: resolvedRol,
        especialidadCurador:
          resolvedRol === ROLES_CBLS.CURADOR
            ? matched.especialidadCurador || 'General'
            : null,
        isAdmin: resolvedRol === ROLES_CBLS.ADMIN,
        estadoAprobacion: matched.estadoAprobacion,
      };
      setUserSession(session);
      try {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // ignore
      }
      const roleSuffix =
        resolvedRol === ROLES_CBLS.ADMIN
          ? ' · Admin'
          : resolvedRol === ROLES_CBLS.COORDINADOR &&
              resolvedBrigada !== COORDINADOR_GENERAL_LABEL
            ? ' · Coordinador'
            : resolvedRol === ROLES_CBLS.CURADOR
              ? ` · Curador Taxonómico${session.especialidadCurador ? ` (${session.especialidadCurador})` : ''}`
              : '';
      setStatusMessage(
        `Sesión activa: ${session.observerName} · ${formatBrigadaLabel(session.brigada)}${roleSuffix}`,
      );
      return { ok: true, isAdmin: session.isAdmin };
    },
    [],
  );

  const registerNewBrigadista = useCallback(
    async (input: {
      nombre: string;
      brigada?: BrigadaCanton;
      pin: string;
      confirmarPin: string;
      tipoCuenta?: 'brigadista' | 'aliado';
    }): Promise<{ ok: boolean; error?: string; profile?: BrigadistaProfile }> => {
      try {
        const nuevo = crearNuevoBrigadistaCBLS(input, brigadistasRef.current);
        await persistBrigadistaProfile(nuevo);
        setStatusMessage(
          nuevo.rol === ROLES_CBLS.ALIADO
            ? `Perfil creado para ${nuevo.nombre} (Aliado Comunitario). Ya puedes iniciar sesión y aportar avistamientos ciudadanos.`
            : `Solicitud enviada para ${nuevo.nombre} (${formatBrigadaLabel(nuevo.brigada)}). Pendiente de aprobación por el Administrador o Coordinador.`,
        );
        return { ok: true, profile: nuevo };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo registrar el usuario.',
        };
      }
    },
    [persistBrigadistaProfile],
  );

  const approveOrRejectBrigadista = useCallback(
    async (
      usuarioId: string,
      nuevoEstado: EstadoAprobacionBrigadista,
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      try {
        verificarPermisoAccionCBLS(session, 'aprobar_usuario');
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Solo el Administrador o Coordinador puede aprobar o rechazar solicitudes.',
        };
      }

      try {
        const permisosActor = obtenerPermisosUsuarioCBLS(session);
        const actorTag = `${session?.observerName || 'Jorge C'} (${permisosActor.etiquetaRol})`;
        const updatedList = actualizarAprobacionUsuarioCBLS(
          brigadistasRef.current,
          usuarioId,
          nuevoEstado,
          actorTag,
          session,
        );
        const target = updatedList.find((u) => u.id === usuarioId);
        if (!target) {
          return { ok: false, error: 'No se encontró el usuario seleccionado.' };
        }

        const targetWithNotif: BrigadistaProfile =
          nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO
            ? {
                ...target,
                notificaciones: agregarNotificacionCBLS(
                  target.notificaciones,
                  `Tu solicitud de Brigadista CBLS (${formatBrigadaLabel(target.brigada)}) fue aprobada por ${actorTag}. ¡Bienvenido al equipo!`,
                  'rol',
                ),
              }
            : target;

        // Also update any duplicate cloud documents sharing the exact same normalized name
        // (e.g. if a user submitted their request twice from different devices) so NO other
        // admin or coordinator ever sees the request pending again.
        const normTargetName = normalizeBrigadistaKey(targetWithNotif.nombre);
        const duplicateCloudDocs = rawCloudBrigadistasRef.current.filter(
          (u) =>
            u.id !== targetWithNotif.id &&
            normalizeBrigadistaKey(u.nombre) === normTargetName &&
            u.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE,
        );

        const primaryRes = await persistBrigadistaProfile(targetWithNotif);

        for (const dup of duplicateCloudDocs) {
          await persistBrigadistaProfile({
            ...dup,
            estadoAprobacion: nuevoEstado,
            aprobadoPor:
              nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO ? actorTag : null,
            actualizadoEn: targetWithNotif.actualizadoEn,
          });
        }

        if (!primaryRes.ok && primaryRes.error) {
          return {
            ok: false,
            error: `No se pudo confirmar en Firebase: ${primaryRes.error}`,
          };
        }

        await appendCloudChangeLog(
          'Gestionó brigadista',
          `${target.nombre} (${formatBrigadaLabel(target.brigada)})`,
          nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO
            ? `Ingreso aprobado por ${actorTag}`
            : `Solicitud rechazada por ${actorTag}`,
          session?.observerName,
        );

        if (primaryRes.syncedCloud) {
          void refreshCatalogFromServer(true);
        }

        setStorageError(null);
        setStatusMessage(
          nuevoEstado === ESTADOS_APROBACION_CBLS.APROBADO
            ? primaryRes.syncedCloud
              ? `Ingreso aprobado y sincronizado en todos los dispositivos: ${target.nombre} ya puede iniciar sesión (${formatBrigadaLabel(target.brigada)}).`
              : `Ingreso aprobado localmente (sin señal): se sincronizará con todos los dispositivos al reconectar.`
            : `Solicitud de ${target.nombre} marcada como rechazada en todos los dispositivos.`,
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Error al actualizar aprobación.',
        };
      }
    },
    [persistBrigadistaProfile, appendCloudChangeLog, refreshCatalogFromServer],
  );

  const resetBrigadistaPin = useCallback(
    async (
      usuarioId: string,
      nuevoPin: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      const permisosActor = obtenerPermisosUsuarioCBLS(session);
      if (!permisosActor.puedeAprobarUsuarios) {
        return {
          ok: false,
          error: 'Solo el Administrador o Coordinador autorizado puede restablecer PINs.',
        };
      }

      try {
        const updatedList = restablecerPinUsuarioCBLS(
          brigadistasRef.current,
          usuarioId,
          nuevoPin,
          session,
        );
        const target = updatedList.find((u) => u.id === usuarioId);
        if (!target) {
          return { ok: false, error: 'No se encontró el brigadista seleccionado.' };
        }

        await persistBrigadistaProfile(target);
        await appendCloudChangeLog(
          'Gestionó brigadista',
          `${target.nombre} (${formatBrigadaLabel(target.brigada)})`,
          `PIN de 4 dígitos restablecido por ${session?.observerName || 'Admin'}`,
          session?.observerName,
        );
        setStatusMessage(
          `PIN actualizado correctamente para ${target.nombre} (${formatBrigadaLabel(target.brigada)}).`,
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'No se pudo actualizar el PIN.',
        };
      }
    },
    [persistBrigadistaProfile, appendCloudChangeLog],
  );

  const updateBrigadistaRole = useCallback(
    async (
      usuarioId: string,
      nuevoRol: 'coordinador' | 'brigadista',
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      try {
        verificarPermisoAccionCBLS(session, 'gestionar_roles');
        const updatedList = actualizarRolUsuarioCBLS(
          brigadistasRef.current,
          usuarioId,
          nuevoRol,
          session,
        );
        const target = updatedList.find((u) => u.id === usuarioId);
        if (!target) {
          return { ok: false, error: 'No se encontró el integrante seleccionado.' };
        }

        await persistBrigadistaProfile(target);
        await appendCloudChangeLog(
          'Gestionó brigadista',
          `${target.nombre} (${formatBrigadaLabel(target.brigada)})`,
          `Rol actualizado a ${nuevoRol === ROLES_CBLS.COORDINADOR ? 'Coordinador' : 'Brigadista'} por ${session?.observerName || 'Jorge C'}`,
          session?.observerName,
        );
        setStatusMessage(
          `Rol actualizado: ${target.nombre} ahora tiene rol de ${nuevoRol === ROLES_CBLS.COORDINADOR ? 'Coordinador' : 'Brigadista'}.`,
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'No se pudo actualizar el rol.',
        };
      }
    },
    [persistBrigadistaProfile, appendCloudChangeLog],
  );

  const assignCuratorRole = useCallback(
    async (
      usuarioId: string,
      esCurador: boolean,
      especialidad = 'General',
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      try {
        const updatedList = asignarRolCuradorCBLS(
          brigadistasRef.current,
          session,
          usuarioId,
          esCurador,
          especialidad,
        );
        const target = updatedList.find((u) => u.id === usuarioId);
        if (!target) {
          return { ok: false, error: 'No se encontró el integrante seleccionado.' };
        }

        await persistBrigadistaProfile(target);
        await appendCloudChangeLog(
          'Gestionó brigadista',
          `${target.nombre} (${formatBrigadaLabel(target.brigada)})`,
          esCurador
            ? `Designado Curador Taxonómico (${target.especialidadCurador || 'General'}) por ${session?.observerName || 'Jorge C'}`
            : `Rol de Curador Taxonómico revocado por ${session?.observerName || 'Jorge C'}`,
          session?.observerName,
        );
        setStatusMessage(
          esCurador
            ? `${target.nombre} fue designado como Curador Taxonómico (${target.especialidadCurador || 'General'}).`
            : `${target.nombre} regresó al rol de Brigadista.`,
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar la designación de Curador Taxonómico.',
        };
      }
    },
    [persistBrigadistaProfile, appendCloudChangeLog],
  );

  const updateBrigadistaProfile = useCallback(
    async (
      usuarioId: string,
      cambios: EditarPerfilUsuarioInput,
      opciones?: { pinActualVerificacion?: string },
    ): Promise<{ ok: boolean; error?: string; profile?: BrigadistaProfile }> => {
      const session = userSessionRef.current;
      try {
        const res = editarPerfilUsuarioCBLS(
          brigadistasRef.current,
          usuarioId,
          cambios,
          session,
          opciones,
        );

        if (res.camposModificados.length === 0) {
          return { ok: true, profile: res.actualizado };
        }

        const { anterior, actualizado, camposModificados } = res;
        await persistBrigadistaProfile(actualizado);

        // Immediately sync active session if the edited user is the currently logged-in user
        if (
          session &&
          ((session.userId && session.userId === actualizado.id) ||
            normalizeBrigadistaKey(session.observerName) ===
              normalizeBrigadistaKey(anterior.nombre))
        ) {
          if (
            actualizado.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO &&
            !actualizado.isAdmin
          ) {
            try {
              localStorage.removeItem(SESSION_STORAGE_KEY);
            } catch {
              // ignore
            }
            setUserSession(null);
          } else {
            const nextSession: UserSession = {
              userId: actualizado.id,
              observerName: actualizado.nombre,
              observerCode: actualizado.pin || session.observerCode,
              brigada: actualizado.brigada,
              rol: actualizado.rol,
              especialidadCurador:
                actualizado.rol === ROLES_CBLS.CURADOR
                  ? actualizado.especialidadCurador || 'General'
                  : null,
              isAdmin: actualizado.isAdmin,
              estadoAprobacion: actualizado.estadoAprobacion,
            };
            setUserSession(nextSession);
            try {
              localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
            } catch {
              // ignore
            }
          }
        }

        // Cascade-update observer name, brigade, or role on existing sightings so ranks & brigade stats stay accurate
        const nameChanged =
          normalizeBrigadistaKey(anterior.nombre) !==
          normalizeBrigadistaKey(actualizado.nombre);
        const brigadaChanged = anterior.brigada !== actualizado.brigada;
        const rolChanged = anterior.rol !== actualizado.rol;

        if (nameChanged || brigadaChanged || rolChanged) {
          const prevKey = normalizeBrigadistaKey(anterior.nombre);
          const affected = latestDataRef.current.sightings.filter(
            (s) => normalizeBrigadistaKey(s.observer) === prevKey,
          );
          if (affected.length > 0) {
            const nowIso = new Date().toISOString();
            const isOfflineNow = offlineAutonomousRef.current || !navigator.onLine;
            const updatedMap = new Map<string, SightingEntry>();

            for (const s of affected) {
              const nextSighting: SightingEntry = {
                ...s,
                observer: actualizado.nombre,
                brigadaUsuario: actualizado.brigada,
                rolObservador: actualizado.rol,
                synced: !isOfflineNow,
              };
              updatedMap.set(s.id, nextSighting);
              await idbSaveSighting(nextSighting).catch(() => undefined);
            }

            setSightings((prev) =>
              prev.map((s) => updatedMap.get(s.id) ?? s),
            );

            if (isOfflineNow) {
              for (const nextSighting of updatedMap.values()) {
                await enqueueOutbox({
                  id: `outbox-si-prof-${nextSighting.id}`,
                  kind: 'sighting_update',
                  entityId: nextSighting.id,
                  payload: { ...nextSighting, synced: false },
                  createdAt: nowIso,
                  retries: 0,
                });
              }
            } else {
              // Batch-write in chunks of 400 (Firestore batch limit is 500)
              const listToSync = Array.from(updatedMap.values());
              for (let i = 0; i < listToSync.length; i += 400) {
                const chunk = listToSync.slice(i, i + 400);
                try {
                  const batch = writeBatch(db);
                  for (const item of chunk) {
                    batch.set(
                      doc(db, 'sightings', item.id),
                      toFirestoreSightingPayload(item),
                      { merge: true },
                    );
                  }
                  await batch.commit();
                } catch {
                  for (const item of chunk) {
                    await enqueueOutbox({
                      id: `outbox-si-prof-${item.id}`,
                      kind: 'sighting_update',
                      entityId: item.id,
                      payload: { ...item, synced: false },
                      createdAt: nowIso,
                      retries: 0,
                    });
                  }
                }
              }
            }
          }
        }

        const actorLabel = opciones?.pinActualVerificacion
          ? actualizado.nombre
          : session?.observerName || actualizado.nombre;
        const resumenCampos = camposModificados.join(', ');
        await appendCloudChangeLog(
          'Editó perfil',
          `${actualizado.nombre} (${formatBrigadaLabel(actualizado.brigada)})`,
          `Campos actualizados: ${resumenCampos}${
            nameChanged ? ` (antes: ${anterior.nombre})` : ''
          }`,
          actorLabel,
        );

        setStatusMessage(
          `Perfil actualizado: ${actualizado.nombre} · ${formatBrigadaLabel(actualizado.brigada)}.`,
        );
        return { ok: true, profile: actualizado };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo actualizar el perfil de usuario.',
        };
      }
    },
    [persistBrigadistaProfile, enqueueOutbox, appendCloudChangeLog],
  );

  const deleteBrigadista = useCallback(
    async (
      usuarioIdOrName: string,
      overrideAdminCode?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      const permisosActor = obtenerPermisosUsuarioCBLS(session);
      if (permisosActor.rol !== ROLES_CBLS.ADMIN) {
        return {
          ok: false,
          error:
            'Solo el Administrador (Jorge C) con su código personal puede eliminar personas.',
        };
      }
      const pinCheck = verificarCodigoPropioEliminacionAvistamientoCBLS(
        overrideAdminCode,
        session,
        brigadistasRef.current,
      );
      if (!pinCheck.ok) {
        return {
          ok: false,
          error:
            pinCheck.error ||
            'Código personal de Administrador requerido para eliminar personas del equipo.',
        };
      }

      const queryStr = String(usuarioIdOrName || '').trim();
      const targetKey = normalizeBrigadistaKey(queryStr);
      const existing = brigadistasRef.current.find(
        (u) => u.id === queryStr || normalizeBrigadistaKey(u.nombre) === targetKey,
      );

      try {
        if (existing) {
          const { eliminado } = eliminarUsuarioCBLS(
            brigadistasRef.current,
            existing.id,
            session,
          );
          await persistBrigadistaProfile(eliminado);
          await appendCloudChangeLog(
            'Eliminó brigadista',
            `${eliminado.nombre} (${formatBrigadaLabel(eliminado.brigada)})`,
            `Retirado del equipo y ranking por ${session?.observerName || 'Admin'} (${permisosActor.etiquetaRol})`,
            session?.observerName,
          );
          setStatusMessage(
            `${eliminado.nombre} fue eliminado del equipo y del ranking CBLS.`,
          );
          return { ok: true };
        }

        // Handle legacy observer who appears in ranking solely via historical sightings
        if (!queryStr || targetKey === 'jorge c' || targetKey === 'eriks') {
          return {
            ok: false,
            error: 'No está permitido eliminar al Administrador ni a un Coordinador.',
          };
        }
        const nowIso = new Date().toISOString();
        const tombstone: BrigadistaProfile = {
          id: sanitizeFirestoreId(`removed_${targetKey.replace(/[^a-z0-9]+/g, '_')}`, 'usr'),
          nombre: queryStr.slice(0, 80),
          brigada: 'Tarrazú',
          pin: '0000',
          rol: ROLES_CBLS.BRIGADISTA,
          isAdmin: false,
          estadoAprobacion: ESTADOS_APROBACION_CBLS.ELIMINADO,
          aprobadoPor: null,
          especialidadCurador: null,
          designadoPor: null,
          creadoEn: nowIso,
          actualizadoEn: nowIso,
          esBaseInicial: false,
        };
        await persistBrigadistaProfile(tombstone);
        await appendCloudChangeLog(
          'Eliminó brigadista',
          tombstone.nombre,
          `Retirado del ranking por ${session?.observerName || 'Admin'} (${permisosActor.etiquetaRol})`,
          session?.observerName,
        );
        setStatusMessage(`${tombstone.nombre} fue eliminado del ranking CBLS.`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo eliminar a la persona seleccionada.',
        };
      }
    },
    [persistBrigadistaProfile, appendCloudChangeLog],
  );

  const saveUserSession = useCallback(
    (name: string, code: string): { ok: boolean; error?: string; isAdmin?: boolean } => {
      return loginBrigadista(name, code);
    },
    [loginBrigadista],
  );

  const pendingBrigadistasCount = useMemo(
    () =>
      brigadistas.filter(
        (u) => u.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE,
      ).length,
    [brigadistas],
  );

  const pendingValidationCount = useMemo(
    () =>
      sightings.filter(
        (s) => !esAvistamientoVerificado(s) && !esAvistamientoBorradorPendiente(s),
      ).length,
    [sightings],
  );

  const pendingSyncCount = useMemo(() => {
    const unsyncedLocal =
      species.filter((s) => !s.synced).length +
      sightings.filter((o) => !o.synced && !esAvistamientoBorradorPendiente(o)).length;
    return Math.max(pendingCloudWrites, unsyncedLocal, outboxItems.length);
  }, [pendingCloudWrites, species, sightings, outboxItems.length]);

  const totalIndividuals = useMemo(
    () =>
      sightings
        .filter((s) => esAvistamientoOficialCBLS(s))
        .reduce((sum, s) => sum + s.individualCount, 0),
    [sightings],
  );

  const checksum = useMemo(
    () => computeDatasetChecksum(species, sightings),
    [species, sightings],
  );

  const storageBytes = useMemo(() => {
    try {
      const jsonSize = new Blob([JSON.stringify({ species, sightings })]).size;
      return jsonSize + localMediaStats.totalBytes;
    } catch {
      return localMediaStats.totalBytes;
    }
  }, [species, sightings, localMediaStats.totalBytes]);

  const toggleAutonomousMode = useCallback(async () => {
    const next = !offlineAutonomousRef.current;
    setIsTogglingLiveMode(true);

    // Serialize "En vivo" <-> "Modo Campo Autónomo" transitions so Firestore listeners and
    // enableNetwork/disableNetwork never overlap or race (prevents INTERNAL ASSERTION FAILED b815).
    const transition = liveTransitionLockRef.current
      .catch(() => undefined)
      .then(async () => {
        setOfflineAutonomousMode(next);
        offlineAutonomousRef.current = next;
        try {
          if (next) {
            // Detach all active listeners FIRST before disabling Firestore network
            listenerEpochRef.current += 1;
            detachAllListenersRef.current?.();
            await new Promise((resolve) => window.setTimeout(resolve, 60));
            await safeDisableFirestoreNetwork();
            setCloudConnected(false);
            setStatusMessage(
              'Modo Campo Autónomo activado: Todo se guarda en IndexedDB local sin consumir red.',
            );
          } else {
            if (Date.now() < quotaCooldownUntilRef.current) {
              setStatusMessage(
                'Modo caché local en pausa de protección temporal. Tus registros y media permanecen intactos en IndexedDB; puedes exportar respaldo JSON ahora.',
              );
              return;
            }
            // Re-enable network FIRST while listeners are detached, then attach once sequentially
            await safeEnableFirestoreNetwork(true);
            await new Promise((resolve) => window.setTimeout(resolve, 60));
            await reconnectAllListenersRef.current?.();
            setStatusMessage(
              'Enlace en la nube reactivado: sincronizando registros pendientes con Firebase...',
            );
            if (navigator.onLine && Date.now() >= quotaCooldownUntilRef.current) {
              void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
            }
          }
        } catch (err) {
          console.error('Error al cambiar estado de red Firestore:', err);
          if (isFirestoreInternalAssertionError(err)) {
            const assertionId = extractFirestoreAssertionId(err);
            activateFirestoreSafetyFallback(
              'assertion',
              assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
            );
          } else if (isFirestoreQuotaExhaustedError(err)) {
            activateFirestoreSafetyFallback('quota');
          } else {
            const formatted = formatFirebaseSyncError(err);
            activateFirestoreSafetyFallback('sync-error', formatted.message);
          }
        } finally {
          setIsTogglingLiveMode(false);
        }
      });

    liveTransitionLockRef.current = transition;
    await transition;
  }, [syncOfflineOutboxToFirebase, activateFirestoreSafetyFallback]);

  // Upsert sample species (strictly Admin-only: Prof. Jorge Carvajal Vanegas)
  const upsertSpecies = useCallback(
    async (record: SpeciesRecord, overrideAdminCode?: string): Promise<boolean> => {
      const exists = species.some((s) => s.id === record.id);
      const accionRequerida = exists ? 'editar_especie' : 'agregar_especie';

      let actorAutorizado = userSession?.observerName || 'Administrador';
      const esAdminSesion = esAdministradorCatalogoCBLS(userSession);
      const permisosSesion = obtenerPermisosUsuarioCBLS(userSession);
      const sesionAutorizada =
        esAdminSesion &&
        (exists
          ? permisosSesion.puedeEditarEspecies
          : permisosSesion.puedeAgregarEspecies);

      if (!sesionAutorizada) {
        const pinCheck = verificarPinAutorizadoEspeciesCBLS(
          overrideAdminCode || '',
          brigadistasRef.current,
          accionRequerida,
        );
        if (!pinCheck.ok) {
          setStorageError(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS);
          return false;
        }
        actorAutorizado = pinCheck.actorName || actorAutorizado;
      } else {
        try {
          verificarPermisoAccionCBLS(userSession, accionRequerida);
        } catch (err) {
          setStorageError(
            err instanceof Error
              ? err.message
              : MENSAJE_SOLO_ADMIN_CATALOGO_CBLS,
          );
          return false;
        }
      }

      const existingSpecies = species.find((s) => s.id === record.id);
      const nowIso = new Date().toISOString();
      const { creatorCode: _omitCreatorCode, ...restRecord } = record;
      void _omitCreatorCode;

      const incomingPhotoUrl =
        typeof restRecord.photoUrl === 'string' ? restRecord.photoUrl.trim() : '';
      const incomingFotoMachoUrl =
        typeof restRecord.fotoMachoUrl === 'string'
          ? restRecord.fotoMachoUrl.trim()
          : '';
      const incomingFotoMachoCredito =
        typeof restRecord.fotoMachoCredito === 'string'
          ? restRecord.fotoMachoCredito.trim()
          : '';
      const incomingFotoHembraUrl =
        typeof restRecord.fotoHembraUrl === 'string'
          ? restRecord.fotoHembraUrl.trim()
          : '';
      const incomingFotoHembraCredito =
        typeof restRecord.fotoHembraCredito === 'string'
          ? restRecord.fotoHembraCredito.trim()
          : '';
      const incomingDiferenciasSexuales =
        typeof restRecord.diferenciasSexuales === 'string'
          ? restRecord.diferenciasSexuales.trim()
          : '';
      const incomingFotoMelanismoUrl =
        typeof restRecord.fotoMelanismoUrl === 'string'
          ? restRecord.fotoMelanismoUrl.trim()
          : '';
      const incomingFotoMelanismoCredito =
        typeof restRecord.fotoMelanismoCredito === 'string'
          ? restRecord.fotoMelanismoCredito.trim()
          : '';
      const incomingNotaMelanismo =
        typeof restRecord.notaMelanismo === 'string'
          ? restRecord.notaMelanismo.trim()
          : '';
      const incomingHuellaUrl =
        typeof restRecord.huellaUrl === 'string' ? restRecord.huellaUrl.trim() : '';
      const incomingSonidoUrl =
        typeof restRecord.sonidoUrl === 'string' ? restRecord.sonidoUrl.trim() : '';

      const preservedFotoMachoUrl =
        incomingFotoMachoUrl || existingSpecies?.fotoMachoUrl?.trim() || undefined;
      const preservedFotoMachoCredito =
        incomingFotoMachoCredito ||
        existingSpecies?.fotoMachoCredito?.trim() ||
        undefined;
      const preservedFotoHembraUrl =
        incomingFotoHembraUrl || existingSpecies?.fotoHembraUrl?.trim() || undefined;
      const preservedFotoHembraCredito =
        incomingFotoHembraCredito ||
        existingSpecies?.fotoHembraCredito?.trim() ||
        undefined;
      const preservedDiferenciasSexuales =
        incomingDiferenciasSexuales ||
        existingSpecies?.diferenciasSexuales?.trim() ||
        undefined;
      const preservedFotoMelanismoUrl =
        incomingFotoMelanismoUrl ||
        existingSpecies?.fotoMelanismoUrl?.trim() ||
        undefined;
      const preservedFotoMelanismoCredito =
        incomingFotoMelanismoCredito ||
        existingSpecies?.fotoMelanismoCredito?.trim() ||
        undefined;
      const preservedNotaMelanismo =
        incomingNotaMelanismo ||
        existingSpecies?.notaMelanismo?.trim() ||
        undefined;
      const preservedPhotoUrl =
        incomingPhotoUrl || existingSpecies?.photoUrl?.trim() || '';
      const preservedHuellaUrl =
        restRecord.taxon === 'Mamíferos'
          ? incomingHuellaUrl || existingSpecies?.huellaUrl?.trim() || undefined
          : undefined;
      const preservedSonidoUrl =
        incomingSonidoUrl || existingSpecies?.sonidoUrl?.trim() || undefined;

      const cleanPayload = toFirestoreSpeciesPayload(
        {
          ...restRecord,
          photoUrl: preservedPhotoUrl,
          huellaUrl: preservedHuellaUrl,
          sonidoUrl: preservedSonidoUrl,
          dimorfismoSexual:
            typeof restRecord.dimorfismoSexual === 'boolean'
              ? restRecord.dimorfismoSexual
              : existingSpecies?.dimorfismoSexual ?? false,
          fotoMachoUrl: preservedFotoMachoUrl,
          fotoMachoCredito: preservedFotoMachoCredito,
          fotoHembraUrl: preservedFotoHembraUrl,
          fotoHembraCredito: preservedFotoHembraCredito,
          diferenciasSexuales: preservedDiferenciasSexuales,
          tieneMelanismo:
            typeof restRecord.tieneMelanismo === 'boolean'
              ? restRecord.tieneMelanismo
              : existingSpecies?.tieneMelanismo ?? false,
          fotoMelanismoUrl: preservedFotoMelanismoUrl,
          fotoMelanismoCredito: preservedFotoMelanismoCredito,
          notaMelanismo: preservedNotaMelanismo,
          isSample: true,
          creatorName: restRecord.creatorName || actorAutorizado,
          updatedAt: nowIso,
        },
        nowIso,
      );

      // Save immediately in IndexedDB + UI state (instantaneous even in zero-signal mountains)
      const isCooldownNow = Date.now() < quotaCooldownUntilRef.current;
      const isOfflineNow = effectiveOffline || !navigator.onLine || isCooldownNow;
      const localRecord: SpeciesRecord = {
        ...cleanPayload,
        synced: !isOfflineNow,
      };
      await idbSaveSpecies(localRecord).catch(() => undefined);
      setSpecies((prev) =>
        exists
          ? prev.map((s) => (s.id === localRecord.id ? localRecord : s))
          : [localRecord, ...prev],
      );
      setLastSavedIso(nowIso);
      if (
        localRecord.photoUrl &&
        localRecord.photoUrl !== (existingSpecies?.photoUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.photoUrl);
      }
      if (
        localRecord.macroPhotoUrl &&
        localRecord.macroPhotoUrl !== (existingSpecies?.macroPhotoUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.macroPhotoUrl);
      }
      if (
        localRecord.huellaUrl &&
        localRecord.huellaUrl !== (existingSpecies?.huellaUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.huellaUrl);
      }
      if (
        localRecord.sonidoUrl &&
        localRecord.sonidoUrl !== (existingSpecies?.sonidoUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.sonidoUrl);
      }
      if (
        localRecord.fotoMachoUrl &&
        !localRecord.fotoMachoUrl.startsWith('data:') &&
        localRecord.fotoMachoUrl !== (existingSpecies?.fotoMachoUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.fotoMachoUrl);
      }
      if (
        localRecord.fotoHembraUrl &&
        !localRecord.fotoHembraUrl.startsWith('data:') &&
        localRecord.fotoHembraUrl !== (existingSpecies?.fotoHembraUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.fotoHembraUrl);
      }
      if (
        localRecord.fotoMelanismoUrl &&
        !localRecord.fotoMelanismoUrl.startsWith('data:') &&
        localRecord.fotoMelanismoUrl !== (existingSpecies?.fotoMelanismoUrl || '').trim()
      ) {
        void refrescarFotoEspecieCacheCBLS(localRecord.fotoMelanismoUrl);
      }

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-sp-${localRecord.id}`,
          kind: 'species_upsert',
          entityId: localRecord.id,
          payload: localRecord,
          createdAt: nowIso,
          retries: 0,
        });
        void appendCloudChangeLog(
          exists ? 'Editó especie' : 'Creó especie',
          `${localRecord.commonName} (${localRecord.catalogCode})`,
          'Guardado offline en IndexedDB',
        );
        setStorageError(null);
        setStatusMessage(
          isCooldownNow
            ? `Especie guardada en cola local IndexedDB: ${localRecord.commonName}. Se sincronizará cuando finalice la pausa de protección.`
            : `Especie guardada offline en el dispositivo: ${localRecord.commonName}. Se sincronizará con Firebase al recuperar señal.`,
        );
        return true;
      }

      setStorageError(null);
      setStatusMessage(
        `Cambios guardados en la ficha: ${cleanPayload.commonName}. Sincronizando en segundo plano…`,
      );

      // Sincronización no bloqueante con Firestore (con tiempo límite amplio y respaldo automático en cola offline)
      // para que el botón "Guardar" responda al instante y los cambios se propaguen en tiempo real a todos los dispositivos.
      void (async () => {
        try {
          await safeEnableFirestoreNetwork();
          await Promise.race([
            setDoc(doc(db, 'species', cleanPayload.id), cleanPayload),
            new Promise<never>((_resolve, reject) => {
              setTimeout(() => reject(new Error('species-sync-timeout')), 15_000);
            }),
          ]);
          const outboxKey = `outbox-sp-${cleanPayload.id}`;
          await idbRemoveOutboxItem(outboxKey).catch(() => undefined);
          outboxRef.current = outboxRef.current.filter((o) => o.id !== outboxKey);
          setOutboxItems([...outboxRef.current]);
          const syncedRecord: SpeciesRecord = { ...cleanPayload, synced: true };
          await idbSaveSpecies(syncedRecord).catch(() => undefined);
          setSpecies((prev) =>
            prev.map((s) => (s.id === syncedRecord.id ? syncedRecord : s)),
          );
          localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
          setStorageError(null);

          await appendCloudChangeLog(
            exists ? 'Editó especie' : 'Creó especie',
            `${cleanPayload.commonName} (${cleanPayload.catalogCode})`,
            'Especie de muestra en colección',
          );

          setStatusMessage(
            `Especie de muestra guardada y sincronizada en tiempo real con todos los dispositivos: ${cleanPayload.commonName}`,
          );
        } catch (err) {
          console.warn('Guardando especie en cola offline tras fallo o demora de red:', err);
          const pendingRecord: SpeciesRecord = { ...localRecord, synced: false };
          await idbSaveSpecies(pendingRecord).catch(() => undefined);
          setSpecies((prev) =>
            prev.map((s) => (s.id === pendingRecord.id ? pendingRecord : s)),
          );
          await enqueueOutbox({
            id: `outbox-sp-${localRecord.id}`,
            kind: 'species_upsert',
            entityId: localRecord.id,
            payload: pendingRecord,
            createdAt: nowIso,
            retries: 0,
          });
          if (isFirestoreInternalAssertionError(err)) {
            const assertionId = extractFirestoreAssertionId(err);
            activateFirestoreSafetyFallback(
              'assertion',
              assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
            );
          } else if (isFirestoreQuotaExhaustedError(err)) {
            activateFirestoreSafetyFallback('quota');
          } else {
            const formatted = formatFirebaseSyncError(err);
            if (formatted.code === 'sync-error') {
              activateFirestoreSafetyFallback('sync-error', formatted.message);
            }
          }
          await appendCloudChangeLog(
            exists ? 'Editó especie' : 'Creó especie',
            `${localRecord.commonName} (${localRecord.catalogCode})`,
            'En cola de sincronización local',
          );
          setStatusMessage(
            `Sin enlace estable con Firebase: ${localRecord.commonName} quedó guardada localmente y se subirá automáticamente al reconectar.`,
          );
        }
      })();

      return true;
    },
    [
      species,
      userSession,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      activateFirestoreSafetyFallback,
    ],
  );

  // Delete Species + its sightings (strictly requires Admin session + verified personal Admin PIN)
  const deleteSpecies = useCallback(
    async (speciesId: string, overrideAdminCode?: string): Promise<boolean> => {
      if (!esAdministradorCatalogoCBLS(userSession)) {
        setStorageError(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS);
        return false;
      }
      const pinCheck = verificarPinAutorizadoEspeciesCBLS(
        overrideAdminCode,
        brigadistasRef.current,
        'borrar_especie',
      );
      if (!pinCheck.ok) {
        setStorageError(
          'Código de seguridad inválido. Solo el administrador del catálogo (Prof. Jorge Carvajal Vanegas) con su código personal puede eliminar especies.',
        );
        return false;
      }

      const actorName = pinCheck.actorName || userSession?.observerName || 'Jorge C';
      const targetSp = species.find((s) => s.id === speciesId);
      const targetLabel = targetSp
        ? `${targetSp.commonName} (${targetSp.catalogCode})`
        : speciesId;
      const relatedSightings = sightings.filter((s) => s.speciesId === speciesId);

      // Delete immediately from IndexedDB, pending outbox, offline photo cache & UI state
      await idbDeleteSpecies(speciesId).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-sp-${speciesId}`).catch(() => undefined);
      for (const si of relatedSightings) {
        await idbDeleteMediaBySighting(si.id).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-${si.id}`).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-upd-${si.id}`).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-val-${si.id}`).catch(() => undefined);
      }
      const remainingQueue = await idbGetAllOutboxItems().catch(() => outboxRef.current);
      outboxRef.current = remainingQueue;
      setOutboxItems(remainingQueue);
      void evictSpeciesPhotoFromOfflineCache(targetSp?.photoUrl);
      void evictSpeciesPhotoFromOfflineCache(targetSp?.huellaUrl);
      void evictSpeciesPhotoFromOfflineCache(targetSp?.sonidoUrl);
      void refreshMediaStats();

      const nextSpecies = latestDataRef.current.species.filter((s) => s.id !== speciesId);
      const nextSightings = latestDataRef.current.sightings.filter((s) => s.speciesId !== speciesId);
      latestDataRef.current = {
        ...latestDataRef.current,
        species: nextSpecies,
        sightings: nextSightings,
      };
      idbMirrorReadyRef.current = true;
      void idbReplaceAll(latestDataRef.current).catch(() => undefined);
      setSpecies((prev) => prev.filter((s) => s.id !== speciesId));
      setSightings((prev) => prev.filter((s) => s.speciesId !== speciesId));
      setLastSavedIso(new Date().toISOString());
      setStorageError(null);

      const isOfflineNow = effectiveOffline || !navigator.onLine;
      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-del-${speciesId}`,
          kind: 'species_delete',
          entityId: speciesId,
          payload: {
            speciesId,
            sightingIds: relatedSightings.map((s) => s.id),
          },
          createdAt: new Date().toISOString(),
          retries: 0,
        });
        await appendCloudChangeLog('Eliminó especie', targetLabel, 'Pendiente de sincronizar', actorName);
        setStatusMessage('Especie eliminada localmente. Se actualizará en todos los dispositivos al reconectar.');
        return true;
      }

      try {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'species', speciesId));
          relatedSightings.forEach((si) => {
            batch.delete(doc(db, 'sightings', si.id));
          });
          await batch.commit();
        } catch {
          // Fallback to sequential deletes so a single missing sighting never blocks deleting the species doc
          for (const si of relatedSightings) {
            await deleteDoc(doc(db, 'sightings', si.id)).catch(() => undefined);
          }
          await deleteDoc(doc(db, 'species', speciesId));
        }

        await appendCloudChangeLog('Eliminó especie', targetLabel, undefined, actorName);
        setLastSavedIso(new Date().toISOString());
        setStatusMessage('Especie eliminada permanentemente en tiempo real en todos los dispositivos.');
        return true;
      } catch (err) {
        console.warn('Eliminación de especie encolada para reintento en la nube:', err);
        await enqueueOutbox({
          id: `outbox-del-${speciesId}`,
          kind: 'species_delete',
          entityId: speciesId,
          payload: {
            speciesId,
            sightingIds: relatedSightings.map((s) => s.id),
          },
          createdAt: new Date().toISOString(),
          retries: 0,
        });
        await appendCloudChangeLog('Eliminó especie', targetLabel, 'Pendiente de sincronizar', actorName);
        setStatusMessage('Especie eliminada localmente; se sincronizará con todos los dispositivos al recuperar conexión estable.');
        return true;
      }
    },
    [
      species,
      sightings,
      userSession,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      refreshMediaStats,
    ],
  );

  // Register field sighting + notes + GPS + local captured photo/video (100% offline capable)
  const addSighting = useCallback(
    async (
      entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
      mediaInput?: SightingMediaInput,
    ) => {
      const now = new Date();
      const nowIso = now.toISOString();
      const year = entry.observedDate.slice(0, 4) || String(now.getFullYear());
      const { observerCode: _omitObserverCode, ...cleanEntry } = entry;
      void _omitObserverCode;

      const sightingId = sanitizeFirestoreId(
        `obs-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        'obs',
      );

      let localPhotoId: string | undefined;
      let localVideoId: string | undefined;
      let localAudioId: string | undefined;
      let resolvedFotoTemporal = cleanEntry.fotoTemporal;
      let resolvedFotoNombreArchivo = cleanEntry.fotoNombreArchivo;
      const summaryParts: string[] = [];

      // Persist captured photo/video/audio Blob directly in IndexedDB BEFORE network attempts
      if (mediaInput?.photoFile) {
        localPhotoId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const photoCap: LocalMediaCapture = {
          id: localPhotoId,
          sightingId,
          kind: 'photo',
          fileName: mediaInput.photoFile.name || 'captura_campo.jpg',
          mimeType: mediaInput.photoFile.type || 'image/jpeg',
          sizeBytes: mediaInput.photoFile.size,
          blob: mediaInput.photoFile,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(photoCap);
        summaryParts.push(`Foto (${formatMb(photoCap.sizeBytes)})`);

        if (!resolvedFotoTemporal) {
          resolvedFotoTemporal =
            (await comprimirFotoTemporalCBLS(mediaInput.photoFile, 1280, 0.8)) ||
            undefined;
        }
        if (resolvedFotoTemporal && !resolvedFotoNombreArchivo) {
          const spHint = species.find((s) => s.id === cleanEntry.speciesId)?.commonName;
          resolvedFotoNombreArchivo = generarNombreFotoTemporalCBLS(
            mediaInput.photoFile.name,
            spHint || cleanEntry.nombreComun || 'hallazgo',
          );
        }
      }

      if (mediaInput?.videoFile) {
        localVideoId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const videoCap: LocalMediaCapture = {
          id: localVideoId,
          sightingId,
          kind: 'video',
          fileName: mediaInput.videoFile.name || 'video_campo.mp4',
          mimeType: mediaInput.videoFile.type || 'video/mp4',
          sizeBytes: mediaInput.videoFile.size,
          blob: mediaInput.videoFile,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(videoCap);
        summaryParts.push(`Video (${formatMb(videoCap.sizeBytes)})`);
      }

      if (mediaInput?.audioBlob) {
        localAudioId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const mime = mediaInput.audioMimeType || mediaInput.audioBlob.type || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const audioCap: LocalMediaCapture = {
          id: localAudioId,
          sightingId,
          kind: 'audio',
          fileName: `canto_campo_${Date.now()}.${ext}`,
          mimeType: mime,
          sizeBytes: mediaInput.audioBlob.size,
          blob: mediaInput.audioBlob,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(audioCap);
        summaryParts.push(`Audio (${formatMb(audioCap.sizeBytes)})`);
      }

      void refreshMediaStats();

      const activeSession = userSessionRef.current;
      if (
        activeSession?.estadoAprobacion === ESTADOS_APROBACION_CBLS.PENDIENTE ||
        activeSession?.estadoAprobacion === ESTADOS_APROBACION_CBLS.RECHAZADO
      ) {
        setStorageError(
          'Tu cuenta aún está pendiente de autorización por el Administrador antes de registrar avistamientos.',
        );
        return;
      }

      const resolvedObserverName =
        (cleanEntry.observer || '').trim() ||
        activeSession?.observerName?.trim() ||
        'Observador CBLS';

      const resolvedRolObservador =
        cleanEntry.rolObservador ||
        (activeSession &&
        normalizeBrigadistaKey(activeSession.observerName) ===
          normalizeBrigadistaKey(resolvedObserverName)
          ? activeSession.rol
          : undefined) ||
        resolveRolForObserver(resolvedObserverName, brigadistasRef.current);

      const resolvedBrigada =
        resolvedRolObservador === ROLES_CBLS.ALIADO
          ? ALIADO_COMUNITARIO_LABEL
          : cleanEntry.brigadaUsuario ||
            (activeSession &&
            normalizeBrigadistaKey(activeSession.observerName) ===
              normalizeBrigadistaKey(resolvedObserverName)
              ? activeSession.brigada
              : undefined) ||
            resolveBrigadaForObserver(resolvedObserverName, brigadistasRef.current);

      const resolvedAmbito =
        cleanEntry.ambitoRegistro ??
        (cleanEntry.enCbls === false
          ? AMBITO_REGISTRO_CBLS.EXTERNO
          : cleanEntry.enCbls === true
            ? AMBITO_REGISTRO_CBLS.CBLS
            : resolverAmbitoRegistroCBLS({
                enCbls: cleanEntry.enCbls,
                corredorNombre: cleanEntry.corredorNombre,
                sitioExterno: cleanEntry.sitioExterno,
                canton: cleanEntry.canton,
                brigadaUsuario: resolvedBrigada,
                latitude: cleanEntry.latitude,
                longitude: cleanEntry.longitude,
              }));
      const resolvedEnCbls = resolvedAmbito === AMBITO_REGISTRO_CBLS.CBLS;

      const preSp = esAvistamientoPorIdentificar(cleanEntry)
        ? undefined
        : species.find((s) => s.id === cleanEntry.speciesId);
      const rangeAlert = evaluarAlertaRangoGeograficoCBLS({
        species: preSp,
        regionBiogeografica: cleanEntry.regionBiogeografica,
        ambitoRegistro: resolvedAmbito,
        enCbls: resolvedEnCbls,
        canton: cleanEntry.canton,
        brigadaUsuario: resolvedBrigada,
        latitude: cleanEntry.latitude,
        longitude: cleanEntry.longitude,
      });

      const basePayload = toFirestoreSightingPayload({
        ...cleanEntry,
        observer: resolvedObserverName,
        ambitoRegistro: resolvedAmbito,
        enCbls: resolvedEnCbls,
        regionBiogeografica: rangeAlert.regionEspecie,
        alertaRangoGeografico: rangeAlert.fueraDeRangoCbls,
        revisionPrioritaria:
          rangeAlert.fueraDeRangoCbls || Boolean(cleanEntry.revisionPrioritaria),
        requiereCuraduria:
          rangeAlert.fueraDeRangoCbls || Boolean(cleanEntry.requiereCuraduria),
        idCertainty: rangeAlert.fueraDeRangoCbls
          ? 'Requiere revisión curatorial'
          : cleanEntry.idCertainty,
        fotoTemporal: resolvedFotoTemporal,
        fotoNombreArchivo: resolvedFotoNombreArchivo,
        brigadaUsuario: resolvedBrigada,
        rolObservador: resolvedRolObservador,
        estadoValidacion:
          cleanEntry.estadoValidacion ||
          ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
        id: sightingId,
        occurrenceId: `urn:catalog:CBLS:${year}:OBS-${Date.now().toString().slice(-4)}`,
        localPhotoId,
        localVideoId,
        localAudioId,
        localMediaSummary:
          summaryParts.length > 0 ? summaryParts.join(' + ') : undefined,
        synced: true,
        createdAt: nowIso,
      });

      const isPorIdentificar = esAvistamientoPorIdentificar(basePayload);
      const sp = isPorIdentificar
        ? undefined
        : species.find((s) => s.id === basePayload.speciesId);
      const targetSpeciesLabel = isPorIdentificar
        ? 'Por identificar (Pendiente de curaduría)'
        : sp
          ? `${sp.commonName} (${sp.catalogCode})`
          : 'Especie registrada';
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const saveAsLocalDraft =
        isOfflineNow ||
        cleanEntry.estadoValidacion === ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE;

      // Save sighting immediately in IndexedDB & React state
      const localEntry: SightingEntry = {
        ...basePayload,
        estadoValidacion: saveAsLocalDraft
          ? ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
          : basePayload.estadoValidacion || ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
        especieId: isPorIdentificar ? null : basePayload.speciesId,
        synced: !saveAsLocalDraft && !isOfflineNow,
      };
      if (saveAsLocalDraft) {
        localDraftsRef.current = [
          localEntry,
          ...localDraftsRef.current.filter((d) => d.id !== localEntry.id),
        ];
      }
      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) => [localEntry, ...prev.filter((s) => s.id !== localEntry.id)]);
      latestDataRef.current = {
        ...latestDataRef.current,
        sightings: [
          localEntry,
          ...latestDataRef.current.sightings.filter((s) => s.id !== localEntry.id),
        ],
      };
      setLastSavedIso(nowIso);
      setStorageError(null);

      const vitalTag =
        localEntry.vitalStatus && localEntry.vitalStatus !== 'Vivo'
          ? ` · ${localEntry.vitalStatus}`
          : '';
      const cantonTag = localEntry.canton ? ` (${localEntry.canton})` : '';
      const logDetails = `${localEntry.individualCount} ind. · ${localEntry.observationMethod || 'En persona'}${vitalTag} · ${localEntry.locality}${cantonTag}${
        localEntry.localMediaSummary ? ` · ${localEntry.localMediaSummary}` : ''
      }`;

      if (saveAsLocalDraft) {
        setStatusMessage(
          isOfflineNow
            ? `Sin internet: guardado temporalmente como borrador local en IndexedDB (${localEntry.observer}${
                localEntry.localMediaSummary ? ` · ${localEntry.localMediaSummary}` : ''
              }). Ábrelo luego para revisarlo, editarlo y pulsar «Confirmar y enviar a curaduría».`
            : `Borrador guardado temporalmente en este dispositivo (${localEntry.observer}). No se enviará a Curaduría hasta que lo revises y pulses «Confirmar y enviar a curaduría».`,
        );
        return;
      }

      if (Date.now() < quotaCooldownUntilRef.current) {
        const queuedEntry: SightingEntry = { ...localEntry, synced: false };
        await idbSaveSighting(queuedEntry).catch(() => undefined);
        setSightings((prev) =>
          prev.map((s) => (s.id === queuedEntry.id ? queuedEntry : s)),
        );
        await enqueueOutbox({
          id: `outbox-si-${queuedEntry.id}`,
          kind: 'sighting_create',
          entityId: queuedEntry.id,
          payload: queuedEntry,
          createdAt: nowIso,
          retries: 0,
        });
        setStatusMessage(
          'Modo caché local activo: avistamiento y archivos guardados en cola IndexedDB sin pérdida.',
        );
        return;
      }

      // Online path: upload each media file individually with Firestore fallback, then write Firestore
      try {
        let finalPhotoUrl = basePayload.photoUrl;
        let finalVideoUrl = basePayload.videoUrl;
        let finalAudioUrl = basePayload.audioUrl;
        let finalFotoTemporal = basePayload.fotoTemporal;
        let syncedPhotoViaFirestoreId: string | null = null;
        let mediaErrorNote: string | null = null;

        if (localPhotoId && !finalPhotoUrl) {
          const cap = await idbGetMediaCapture(localPhotoId);
          if (cap) {
            if (finalFotoTemporal && storageBucketUnavailableRef.current) {
              syncedPhotoViaFirestoreId = cap.id;
            } else {
              const res = await uploadSingleMediaWithTracking(cap);
              if (res.ok && res.url) {
                finalPhotoUrl = res.url;
              } else if (res.ok && res.firestoreFotoTemporal) {
                finalFotoTemporal = finalFotoTemporal || res.firestoreFotoTemporal;
                syncedPhotoViaFirestoreId = cap.id;
              } else if (finalFotoTemporal && res.storageUnavailable) {
                syncedPhotoViaFirestoreId = cap.id;
              } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
                mediaErrorNote = res.errorMessage;
              }
            }
          }
        }
        if (localVideoId && !finalVideoUrl) {
          const cap = await idbGetMediaCapture(localVideoId);
          if (cap) {
            const res = await uploadSingleMediaWithTracking(cap);
            if (res.ok && res.url) {
              finalVideoUrl = res.url;
            } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
              mediaErrorNote = res.errorMessage;
            }
          }
        }
        if (localAudioId && !finalAudioUrl) {
          const cap = await idbGetMediaCapture(localAudioId);
          if (cap) {
            const res = await uploadSingleMediaWithTracking(cap);
            if (res.ok && res.url) {
              finalAudioUrl = res.url;
            } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
              mediaErrorNote = res.errorMessage;
            }
          }
        }

        const cloudPayload = toFirestoreSightingPayload({
          ...basePayload,
          photoUrl: finalPhotoUrl,
          videoUrl: finalVideoUrl,
          audioUrl: finalAudioUrl,
          fotoTemporal: finalFotoTemporal,
        });

        await Promise.race([
          setDoc(doc(db, 'sightings', cloudPayload.id), cloudPayload),
          new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error('firestore-sighting-write-timeout')), 10000);
          }),
        ]);
        if (syncedPhotoViaFirestoreId || (localPhotoId && cloudPayload.fotoTemporal)) {
          await idbUpdateMediaUploadedUrl(
            syncedPhotoViaFirestoreId || localPhotoId!,
            'firestore:fotoTemporal',
          ).catch(() => undefined);
        }
        void refreshMediaStats();
        await idbSaveSighting({ ...cloudPayload, synced: true }).catch(() => undefined);
        if (mediaErrorNote) {
          setStorageError(
            `Avistamiento guardado en la nube, pero un archivo multimedia quedó pendiente en IndexedDB: ${mediaErrorNote}`,
          );
        }

        void appendCloudChangeLog(
          'Registró avistamiento',
          targetSpeciesLabel,
          logDetails,
          cloudPayload.observer,
        );

        setStatusMessage(
          isPorIdentificar
            ? `Avistamiento "Por identificar" enviado a Curaduría por ${cloudPayload.observer}.`
            : `Avistamiento sincronizado en tiempo real por ${cloudPayload.observer}: ${cloudPayload.individualCount} ind.`,
        );
      } catch (err) {
        console.warn('Avistamiento encolado offline tras interrupción de red:', err);
        await enqueueOutbox({
          id: `outbox-si-${localEntry.id}`,
          kind: 'sighting_create',
          entityId: localEntry.id,
          payload: { ...localEntry, synced: false },
          createdAt: nowIso,
          retries: 0,
        });
        if (isFirestoreInternalAssertionError(err)) {
          const assertionId = extractFirestoreAssertionId(err);
          activateFirestoreSafetyFallback(
            'assertion',
            assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
          );
        } else if (isFirestoreQuotaExhaustedError(err)) {
          activateFirestoreSafetyFallback('quota');
        } else {
          const formatted = formatFirebaseSyncError(err);
          if (formatted.code === 'sync-error') {
            activateFirestoreSafetyFallback('sync-error', formatted.message);
          }
        }
        await appendCloudChangeLog(
          'Registró avistamiento',
          targetSpeciesLabel,
          logDetails,
          localEntry.observer,
        );
        setStatusMessage(
          `Conexión inestable: avistamiento y archivos guardados en el dispositivo. Se sincronizarán automáticamente al reconectar.`,
        );
      }
    },
    [
      species,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      refreshMediaStats,
      activateFirestoreSafetyFallback,
    ],
  );

  // Edit existing field sighting (Express or full — allowed for author, Curators, Delegates, Coordinator, Admin)
  const updateSighting = useCallback(
    async (
      sightingId: string,
      updates: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
      mediaInput?: SightingMediaInput,
      overrideAdminCode?: string,
    ): Promise<boolean> => {
      const authCode = overrideAdminCode || userSession?.observerCode || '';
      const authCheck = validateAccessCode(authCode);

      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        setStorageError('No se encontró el avistamiento seleccionado.');
        return false;
      }

      const canEditThisSighting =
        authCheck.isAdmin || puedeEditarAvistamientoCBLS(userSession, existing);
      if (!canEditThisSighting) {
        setStorageError(
          'Solo el usuario que creó el registro, el Coordinador General o un Administrador puede editar este avistamiento.',
        );
        return false;
      }

      const nowIso = new Date().toISOString();
      const { observerCode: _omitObserverCode, ...cleanUpdates } = updates;
      void _omitObserverCode;

      const nextIsPorIdentificar =
        cleanUpdates.esPorIdentificar === true ||
        cleanUpdates.especieId === null ||
        !cleanUpdates.speciesId ||
        cleanUpdates.speciesId === UNIDENTIFIED_SPECIES_ID;
      const nextSpeciesId = nextIsPorIdentificar
        ? UNIDENTIFIED_SPECIES_ID
        : cleanUpdates.speciesId;
      const updatedSpecies = nextIsPorIdentificar
        ? undefined
        : species.find((s) => s.id === nextSpeciesId);

      let nextLocalPhotoId = mediaInput?.removeExistingPhoto
        ? undefined
        : existing.localPhotoId;
      let nextLocalVideoId = mediaInput?.removeExistingVideo
        ? undefined
        : existing.localVideoId;
      let nextLocalAudioId = mediaInput?.removeExistingAudio
        ? undefined
        : existing.localAudioId;

      let nextFotoTemporal = mediaInput?.removeExistingPhoto
        ? undefined
        : cleanUpdates.fotoTemporal ?? existing.fotoTemporal;
      let nextFotoNombreArchivo = mediaInput?.removeExistingPhoto
        ? undefined
        : cleanUpdates.fotoNombreArchivo ?? existing.fotoNombreArchivo;

      if (mediaInput?.removeExistingPhoto) {
        if (existing.localPhotoId) {
          await idbDeleteMediaCapture(existing.localPhotoId).catch(() => undefined);
        }
        if (existing.photoUrl?.includes('cbls-sightings/')) {
          void deleteSightingStoragePhotoIfOwned(existing.photoUrl);
        }
      }
      if (mediaInput?.removeExistingVideo && existing.localVideoId) {
        await idbDeleteMediaCapture(existing.localVideoId).catch(() => undefined);
      }
      if (mediaInput?.removeExistingAudio && existing.localAudioId) {
        await idbDeleteMediaCapture(existing.localAudioId).catch(() => undefined);
      }

      if (mediaInput?.photoFile) {
        if (existing.localPhotoId) {
          await idbDeleteMediaCapture(existing.localPhotoId).catch(() => undefined);
        }
        nextLocalPhotoId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const photoCap: LocalMediaCapture = {
          id: nextLocalPhotoId,
          sightingId,
          kind: 'photo',
          fileName: mediaInput.photoFile.name || 'captura_campo.jpg',
          mimeType: mediaInput.photoFile.type || 'image/jpeg',
          sizeBytes: mediaInput.photoFile.size,
          blob: mediaInput.photoFile,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(photoCap);

        if (!cleanUpdates.fotoTemporal) {
          nextFotoTemporal =
            (await comprimirFotoTemporalCBLS(mediaInput.photoFile, 1280, 0.8)) ||
            undefined;
        }
        if (nextFotoTemporal && !nextFotoNombreArchivo) {
          nextFotoNombreArchivo = generarNombreFotoTemporalCBLS(
            mediaInput.photoFile.name,
            updatedSpecies?.commonName || existing.nombreComun || 'hallazgo',
          );
        }
      }

      if (mediaInput?.videoFile) {
        if (existing.localVideoId) {
          await idbDeleteMediaCapture(existing.localVideoId).catch(() => undefined);
        }
        nextLocalVideoId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const videoCap: LocalMediaCapture = {
          id: nextLocalVideoId,
          sightingId,
          kind: 'video',
          fileName: mediaInput.videoFile.name || 'video_campo.mp4',
          mimeType: mediaInput.videoFile.type || 'video/mp4',
          sizeBytes: mediaInput.videoFile.size,
          blob: mediaInput.videoFile,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(videoCap);
      }

      if (mediaInput?.audioBlob) {
        if (existing.localAudioId) {
          await idbDeleteMediaCapture(existing.localAudioId).catch(() => undefined);
        }
        nextLocalAudioId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const mime = mediaInput.audioMimeType || mediaInput.audioBlob.type || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const audioCap: LocalMediaCapture = {
          id: nextLocalAudioId,
          sightingId,
          kind: 'audio',
          fileName: `canto_campo_${Date.now()}.${ext}`,
          mimeType: mime,
          sizeBytes: mediaInput.audioBlob.size,
          blob: mediaInput.audioBlob,
          createdAt: nowIso,
        };
        await idbSaveMediaCapture(audioCap);
      }

      const summaryParts: string[] = [];
      if (nextLocalPhotoId) {
        const cap = await idbGetMediaCapture(nextLocalPhotoId).catch(() => undefined);
        summaryParts.push(cap ? `Foto (${formatMb(cap.sizeBytes)})` : 'Foto local');
      }
      if (nextLocalVideoId) {
        const cap = await idbGetMediaCapture(nextLocalVideoId).catch(() => undefined);
        summaryParts.push(cap ? `Video (${formatMb(cap.sizeBytes)})` : 'Video local');
      }
      if (nextLocalAudioId) {
        const cap = await idbGetMediaCapture(nextLocalAudioId).catch(() => undefined);
        summaryParts.push(cap ? `Audio (${formatMb(cap.sizeBytes)})` : 'Audio local');
      }
      void refreshMediaStats();

      const mergedLat = Math.max(
        -90,
        Math.min(90, Number(cleanUpdates.latitude) || existing.latitude),
      );
      const mergedLng = Math.max(
        -180,
        Math.min(180, Number(cleanUpdates.longitude) || existing.longitude),
      );
      const keepHidden = existing.ubicacionOculta === true;
      const recomputedApprox = keepHidden
        ? calcularCentroAproximado1KmCBLS(
            existing.id,
            mergedLat,
            mergedLng,
            existing.radioProteccionKm ?? DEFAULT_PROTECTION_RADIUS_KM,
          )
        : null;

      const mergedSightingCandidate = {
        ...existing,
        ...cleanUpdates,
        speciesId: nextSpeciesId,
        especieId: nextIsPorIdentificar ? null : nextSpeciesId,
        esPorIdentificar: nextIsPorIdentificar,
        latitude: mergedLat,
        longitude: mergedLng,
      };
      const resolvedUpdateAmbito =
        cleanUpdates.ambitoRegistro ??
        (cleanUpdates.enCbls === false
          ? AMBITO_REGISTRO_CBLS.EXTERNO
          : cleanUpdates.enCbls === true
            ? AMBITO_REGISTRO_CBLS.CBLS
            : resolverAmbitoRegistroCBLS(mergedSightingCandidate));
      const resolvedUpdateEnCbls = resolvedUpdateAmbito === AMBITO_REGISTRO_CBLS.CBLS;
      const updateRangeAlert = evaluarAlertaRangoGeograficoCBLS({
        species: updatedSpecies,
        regionBiogeografica:
          cleanUpdates.regionBiogeografica ??
          updatedSpecies?.regionBiogeografica ??
          existing.regionBiogeografica,
        ambitoRegistro: resolvedUpdateAmbito,
        enCbls: resolvedUpdateEnCbls,
        canton: mergedSightingCandidate.canton,
        brigadaUsuario: mergedSightingCandidate.brigadaUsuario,
        latitude: mergedLat,
        longitude: mergedLng,
      });

      const canReassignObserver =
        authCheck.isAdmin || puedeReasignarObservadorAvistamientoCBLS(userSession);
      const resolvedUpdatedObserver = canReassignObserver
        ? (cleanUpdates.observer || '').trim() || existing.observer
        : existing.observer;
      const observerChanged =
        normalizeBrigadistaKey(resolvedUpdatedObserver) !==
        normalizeBrigadistaKey(existing.observer);
      const resolvedUpdatedRol = observerChanged
        ? resolveRolForObserver(resolvedUpdatedObserver, brigadistasRef.current)
        : existing.rolObservador ??
          resolveRolForObserver(resolvedUpdatedObserver, brigadistasRef.current);
      const resolvedUpdatedBrigada =
        resolvedUpdatedRol === ROLES_CBLS.ALIADO
          ? ALIADO_COMUNITARIO_LABEL
          : observerChanged
            ? resolveBrigadaForObserver(resolvedUpdatedObserver, brigadistasRef.current)
            : existing.brigadaUsuario ??
              resolveBrigadaForObserver(resolvedUpdatedObserver, brigadistasRef.current);

      const prevIsPorIdentificar = esAvistamientoPorIdentificar(existing);
      const prevSpeciesId = prevIsPorIdentificar
        ? UNIDENTIFIED_SPECIES_ID
        : existing.speciesId;
      const prevAmbito = resolverAmbitoRegistroCBLS(existing);
      const prevTipoEvidencia = normalizarTipoEvidenciaCBLS(existing.tipoEvidencia);
      const nextTipoEvidencia = normalizarTipoEvidenciaCBLS(
        cleanUpdates.tipoEvidencia ?? existing.tipoEvidencia,
      );

      const wasVerified = esAvistamientoVerificado(existing);
      const wasLocalDraft = esAvistamientoBorradorPendiente(existing);
      const keepAsLocalDraft =
        !wasVerified &&
        cleanUpdates.estadoValidacion === ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE;
      const promotingDraftToCuration = wasLocalDraft && !keepAsLocalDraft;

      const taxonomicOrScopeOrEvidenceChanged =
        prevSpeciesId !== nextSpeciesId ||
        prevIsPorIdentificar !== nextIsPorIdentificar ||
        prevAmbito !== resolvedUpdateAmbito ||
        prevTipoEvidencia !== nextTipoEvidencia;
      const revertedVerifiedToReview =
        wasVerified && taxonomicOrScopeOrEvidenceChanged;

      const resolvedEstadoValidacion = keepAsLocalDraft
        ? ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
        : revertedVerifiedToReview
          ? ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION
          : wasVerified
            ? existing.estadoValidacion
            : ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION;

      const resolvedRequiereCuraduria = revertedVerifiedToReview
        ? true
        : nextIsPorIdentificar ||
          updateRangeAlert.fueraDeRangoCbls ||
          Boolean(cleanUpdates.preSugeridaPorIA) ||
          (!wasVerified && Boolean(cleanUpdates.requiereCuraduria));

      const basePayload = toFirestoreSightingPayload({
        ...existing,
        ...cleanUpdates,
        speciesId: nextSpeciesId,
        especieId: nextIsPorIdentificar ? null : nextSpeciesId,
        esPorIdentificar: nextIsPorIdentificar,
        nombreComun: nextIsPorIdentificar
          ? 'Por identificar'
          : updatedSpecies?.commonName ||
            cleanUpdates.nombreComun ||
            (existing.nombreComun !== 'Por identificar' ? existing.nombreComun : undefined),
        nombreCientifico: nextIsPorIdentificar
          ? 'Taxonomía pendiente'
          : updatedSpecies?.scientificName ||
            cleanUpdates.nombreCientifico ||
            (existing.nombreCientifico !== 'Taxonomía pendiente'
              ? existing.nombreCientifico
              : undefined),
        tipoEvidencia: nextTipoEvidencia,
        estadoValidacion: resolvedEstadoValidacion,
        estadoCuraduria: keepAsLocalDraft
          ? existing.estadoCuraduria
          : revertedVerifiedToReview
            ? undefined
            : !wasVerified && existing.estadoCuraduria === 'devuelto'
              ? undefined
              : existing.estadoCuraduria,
        motivoCuraduriaCodigo: keepAsLocalDraft
          ? existing.motivoCuraduriaCodigo
          : revertedVerifiedToReview ||
              (!wasVerified && existing.estadoCuraduria === 'devuelto')
            ? undefined
            : existing.motivoCuraduriaCodigo,
        motivosCuraduriaCodigos: keepAsLocalDraft
          ? existing.motivosCuraduriaCodigos
          : revertedVerifiedToReview ||
              (!wasVerified && existing.estadoCuraduria === 'devuelto')
            ? undefined
            : existing.motivosCuraduriaCodigos,
        motivoCuraduriaDetalle: keepAsLocalDraft
          ? existing.motivoCuraduriaDetalle
          : revertedVerifiedToReview ||
              (!wasVerified && existing.estadoCuraduria === 'devuelto')
            ? undefined
            : existing.motivoCuraduriaDetalle,
        sugerenciaRecaptura: keepAsLocalDraft
          ? existing.sugerenciaRecaptura
          : revertedVerifiedToReview ||
              (!wasVerified && existing.estadoCuraduria === 'devuelto')
            ? undefined
            : existing.sugerenciaRecaptura,
        validadoPor: revertedVerifiedToReview ? undefined : existing.validadoPor,
        rolValidador: revertedVerifiedToReview ? undefined : existing.rolValidador,
        especialidadCurador: revertedVerifiedToReview
          ? undefined
          : existing.especialidadCurador,
        fechaValidacion: revertedVerifiedToReview
          ? undefined
          : existing.fechaValidacion,
        observer: resolvedUpdatedObserver,
        rolObservador: resolvedUpdatedRol,
        brigadaUsuario: resolvedUpdatedBrigada,
        id: existing.id,
        occurrenceId: existing.occurrenceId,
        createdAt: existing.createdAt,
        latitude: mergedLat,
        longitude: mergedLng,
        ambitoRegistro: resolvedUpdateAmbito,
        enCbls: resolvedUpdateEnCbls,
        regionBiogeografica:
          cleanUpdates.regionBiogeografica ?? updateRangeAlert.regionEspecie,
        alertaRangoGeografico: updateRangeAlert.fueraDeRangoCbls,
        revisionPrioritaria: updateRangeAlert.fueraDeRangoCbls
          ? true
          : Boolean(cleanUpdates.revisionPrioritaria ?? false),
        requiereCuraduria: resolvedRequiereCuraduria,
        idCertainty:
          revertedVerifiedToReview ||
          nextIsPorIdentificar ||
          updateRangeAlert.fueraDeRangoCbls
            ? 'Requiere revisión curatorial'
            : (cleanUpdates.idCertainty ?? existing.idCertainty),
        ubicacionOculta: keepHidden ? true : existing.ubicacionOculta,
        radioProteccionKm: recomputedApprox
          ? recomputedApprox.radioKm
          : existing.radioProteccionKm,
        latitudAproximada: recomputedApprox
          ? recomputedApprox.latitudAproximada
          : existing.latitudAproximada,
        longitudAproximada: recomputedApprox
          ? recomputedApprox.longitudAproximada
          : existing.longitudAproximada,
        destacadoEnMapa: existing.destacadoEnMapa,
        destacadoEnMapaPor: existing.destacadoEnMapaPor,
        fechaDestacadoEnMapa: existing.fechaDestacadoEnMapa,
        fotoTemporal: nextFotoTemporal,
        fotoNombreArchivo: nextFotoNombreArchivo,
        localPhotoId: nextLocalPhotoId,
        localVideoId: nextLocalVideoId,
        localAudioId: nextLocalAudioId,
        localMediaSummary:
          summaryParts.length > 0 ? summaryParts.join(' + ') : undefined,
        synced: true,
      });

      const sp = nextIsPorIdentificar
        ? undefined
        : species.find((s) => s.id === basePayload.speciesId);
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...basePayload,
        estadoValidacion: keepAsLocalDraft
          ? ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
          : basePayload.estadoValidacion || ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
        synced: !keepAsLocalDraft && !isOfflineNow,
      };

      if (keepAsLocalDraft) {
        localDraftsRef.current = [
          localEntry,
          ...localDraftsRef.current.filter((d) => d.id !== localEntry.id),
        ];
        await idbSaveSighting(localEntry).catch(() => undefined);
        setSightings((prev) =>
          prev.map((s) => (s.id === localEntry.id ? localEntry : s)),
        );
        latestDataRef.current = {
          ...latestDataRef.current,
          sightings: latestDataRef.current.sightings.map((s) =>
            s.id === localEntry.id ? localEntry : s,
          ),
        };
        setLastSavedIso(nowIso);
        setStorageError(null);
        setStatusMessage(
          'Borrador local guardado en este dispositivo. Cuando tengas internet y estés listo, ábrelo y pulsa «Confirmar y enviar a curaduría».',
        );
        return true;
      }

      // Leaving local draft state (or editing an already-submitted sighting)
      if (wasLocalDraft) {
        localDraftsRef.current = localDraftsRef.current.filter(
          (d) => d.id !== localEntry.id,
        );
      }

      const enqueueCoalescedSightingEdit = async (entryToQueue: SightingEntry) => {
        const currentOutbox = await idbGetAllOutboxItems().catch(() => []);
        const createId = `outbox-si-${entryToQueue.id}`;
        const updateId = `outbox-si-upd-${entryToQueue.id}`;
        const hasPendingCreate =
          promotingDraftToCuration ||
          currentOutbox.some(
            (item) => item.id === createId && item.kind === 'sighting_create',
          );
        if (hasPendingCreate) {
          await idbRemoveOutboxItem(updateId).catch(() => undefined);
          await enqueueOutbox({
            id: createId,
            kind: 'sighting_create',
            entityId: entryToQueue.id,
            payload: { ...entryToQueue, synced: false },
            createdAt: nowIso,
            retries: 0,
          });
        } else {
          await enqueueOutbox({
            id: updateId,
            kind: 'sighting_update',
            entityId: entryToQueue.id,
            payload: { ...entryToQueue, synced: false },
            createdAt: nowIso,
            retries: 0,
          });
        }
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) =>
        prev.map((s) => (s.id === localEntry.id ? localEntry : s)),
      );
      setLastSavedIso(nowIso);
      setStorageError(null);

      const logAction: ChangeLogAction = promotingDraftToCuration
        ? 'Registró avistamiento'
        : 'Editó avistamiento';
      const logDetails = `${localEntry.individualCount} ind. · ${localEntry.observationMethod || 'En persona'} · ${localEntry.locality}${
        revertedVerifiedToReview ? ' · Reenviado a Curaduría' : ''
      }`;
      const actorNameForLog =
        authCheck.assignedName || userSession?.observerName || existing.observer;

      if (isOfflineNow || Date.now() < quotaCooldownUntilRef.current) {
        await enqueueCoalescedSightingEdit(localEntry);
        await appendCloudChangeLog(
          logAction,
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          actorNameForLog,
        );
        setStatusMessage(
          promotingDraftToCuration
            ? 'Borrador confirmado y encolado en IndexedDB para envío a Curaduría.'
            : revertedVerifiedToReview
              ? 'Cambios guardados en cola local IndexedDB (volverá a Curaduría al sincronizarse).'
              : 'Avistamiento guardado localmente en cola de sincronización IndexedDB.',
        );
        return true;
      }

      try {
        let finalPhotoUrl = basePayload.photoUrl;
        let finalVideoUrl = basePayload.videoUrl;
        let finalAudioUrl = basePayload.audioUrl;
        let finalFotoTemporal = basePayload.fotoTemporal;
        let syncedPhotoViaFirestoreId: string | null = null;
        let mediaErrorNote: string | null = null;

        if (nextLocalPhotoId && !finalPhotoUrl) {
          const cap = await idbGetMediaCapture(nextLocalPhotoId);
          if (cap) {
            if (finalFotoTemporal && storageBucketUnavailableRef.current) {
              syncedPhotoViaFirestoreId = cap.id;
            } else {
              const res = await uploadSingleMediaWithTracking(cap);
              if (res.ok && res.url) {
                finalPhotoUrl = res.url;
              } else if (res.ok && res.firestoreFotoTemporal) {
                finalFotoTemporal = finalFotoTemporal || res.firestoreFotoTemporal;
                syncedPhotoViaFirestoreId = cap.id;
              } else if (finalFotoTemporal && res.storageUnavailable) {
                syncedPhotoViaFirestoreId = cap.id;
              } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
                mediaErrorNote = res.errorMessage;
              }
            }
          }
        }
        if (nextLocalVideoId && !finalVideoUrl) {
          const cap = await idbGetMediaCapture(nextLocalVideoId);
          if (cap) {
            const res = await uploadSingleMediaWithTracking(cap);
            if (res.ok && res.url) {
              finalVideoUrl = res.url;
            } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
              mediaErrorNote = res.errorMessage;
            }
          }
        }
        if (nextLocalAudioId && !finalAudioUrl) {
          const cap = await idbGetMediaCapture(nextLocalAudioId);
          if (cap) {
            const res = await uploadSingleMediaWithTracking(cap);
            if (res.ok && res.url) {
              finalAudioUrl = res.url;
            } else if (!mediaErrorNote && res.errorMessage && !res.storageUnavailable) {
              mediaErrorNote = res.errorMessage;
            }
          }
        }

        const cloudPayload = toFirestoreSightingPayload({
          ...basePayload,
          photoUrl: finalPhotoUrl,
          videoUrl: finalVideoUrl,
          audioUrl: finalAudioUrl,
          fotoTemporal: finalFotoTemporal,
        });

        await Promise.race([
          setDoc(doc(db, 'sightings', cloudPayload.id), cloudPayload),
          new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error('firestore-sighting-update-timeout')), 10000);
          }),
        ]);
        await idbRemoveOutboxItem(`outbox-si-${cloudPayload.id}`).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-upd-${cloudPayload.id}`).catch(() => undefined);
        const remainingOutbox = await idbGetAllOutboxItems().catch(() => outboxRef.current);
        outboxRef.current = remainingOutbox;
        setOutboxItems(remainingOutbox);

        if (syncedPhotoViaFirestoreId || (nextLocalPhotoId && cloudPayload.fotoTemporal)) {
          await idbUpdateMediaUploadedUrl(
            syncedPhotoViaFirestoreId || nextLocalPhotoId!,
            'firestore:fotoTemporal',
          ).catch(() => undefined);
        }
        void refreshMediaStats();
        const syncedEntry: SightingEntry = { ...cloudPayload, synced: true };
        await idbSaveSighting(syncedEntry).catch(() => undefined);
        setSightings((prev) =>
          prev.map((s) => (s.id === syncedEntry.id ? syncedEntry : s)),
        );
        if (mediaErrorNote) {
          setStorageError(
            `Avistamiento actualizado en la nube, pero un archivo multimedia quedó pendiente: ${mediaErrorNote}`,
          );
        }

        void appendCloudChangeLog(
          logAction,
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          actorNameForLog,
        );

        setStatusMessage(
          promotingDraftToCuration
            ? `Borrador confirmado y enviado a Curaduría (${cloudPayload.individualCount} ind. · ${cloudPayload.locality}).`
            : revertedVerifiedToReview
              ? `Avistamiento actualizado y devuelto a Curaduría para nueva verificación (${cloudPayload.locality}).`
              : `Avistamiento actualizado y sincronizado en la nube (${cloudPayload.individualCount} ind. · ${cloudPayload.locality}).`,
        );
        return true;
      } catch (err) {
        console.warn('Edición de avistamiento encolada offline tras fallo de red:', err);
        const unsyncedEntry: SightingEntry = { ...localEntry, synced: false };
        await idbSaveSighting(unsyncedEntry).catch(() => undefined);
        setSightings((prev) =>
          prev.map((s) => (s.id === unsyncedEntry.id ? unsyncedEntry : s)),
        );
        await enqueueCoalescedSightingEdit(unsyncedEntry);
        if (isFirestoreInternalAssertionError(err)) {
          const assertionId = extractFirestoreAssertionId(err);
          activateFirestoreSafetyFallback(
            'assertion',
            assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
          );
        } else if (isFirestoreQuotaExhaustedError(err)) {
          activateFirestoreSafetyFallback('quota');
        } else {
          const formatted = formatFirebaseSyncError(err);
          if (formatted.code === 'sync-error') {
            activateFirestoreSafetyFallback('sync-error', formatted.message);
          }
        }
        await appendCloudChangeLog(
          logAction,
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          actorNameForLog,
        );
        setStatusMessage(
          promotingDraftToCuration
            ? 'Conexión inestable: borrador confirmado y guardado en cola para enviarse a Curaduría al reconectar.'
            : revertedVerifiedToReview
              ? 'Conexión inestable: cambios guardados localmente y volverá a Curaduría al sincronizar.'
              : 'Conexión inestable: cambios del avistamiento guardados localmente para sincronización automática.',
        );
        return true;
      }
    },
    [
      sightings,
      species,
      userSession,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      refreshMediaStats,
      activateFirestoreSafetyFallback,
    ],
  );

  // Delete field sighting (strictly restricted to Jorge C or ErikS with their own personal code, before or after approval)
  const deleteSighting = useCallback(
    async (sightingId: string, overridePin?: string): Promise<boolean> => {
      const target = sightings.find((s) => s.id === sightingId);

      // Unsent local draft (`borrador_pendiente`) only exists in local IndexedDB:
      // ONLY its author can discard it before sending (or Admin Jorge C with his personal code).
      if (target && esAvistamientoBorradorPendiente(target)) {
        const isAuthorDiscarding = puedeDescartarBorradorPropioCBLS(
          userSessionRef.current,
          target,
        );
        const isAdminAuthorized = overridePin
          ? verificarCodigoPropioEliminacionAvistamientoCBLS(
              overridePin,
              userSessionRef.current,
              brigadistasRef.current,
            ).ok
          : false;
        if (!isAuthorDiscarding && !isAdminAuthorized) {
          setStorageError(
            'Solo el propio autor puede descartar su borrador antes de enviarlo, o el Administrador (Jorge C) con su código personal.',
          );
          return false;
        }
        localDraftsRef.current = localDraftsRef.current.filter(
          (d) => d.id !== sightingId,
        );
        await idbDeleteSighting(sightingId).catch(() => undefined);
        await idbDeleteMediaBySighting(sightingId).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-${sightingId}`).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-upd-${sightingId}`).catch(() => undefined);
        void refreshMediaStats();
        latestDataRef.current = {
          ...latestDataRef.current,
          sightings: latestDataRef.current.sightings.filter((s) => s.id !== sightingId),
        };
        setSightings((prev) => prev.filter((s) => s.id !== sightingId));
        setLastSavedIso(new Date().toISOString());
        setStorageError(null);
        setStatusMessage('Borrador local descartado del dispositivo.');
        return true;
      }

      const authCheck = verificarCodigoPropioEliminacionAvistamientoCBLS(
        overridePin,
        userSessionRef.current,
        brigadistasRef.current,
      );
      if (!authCheck.ok) {
        setStorageError(
          authCheck.error ||
            'Código de seguridad inválido. Una vez enviado, solo el Administrador (Jorge C) con su código personal puede eliminar avistamientos.',
        );
        return false;
      }

      const isPorId = target ? esAvistamientoPorIdentificar(target) : false;
      const sp =
        target && !isPorId
          ? species.find((s) => s.id === target.speciesId)
          : undefined;
      const targetLabel = isPorId
        ? 'Por identificar (Pendiente de curaduría)'
        : sp
          ? `${sp.commonName} (${sp.catalogCode})`
          : target?.occurrenceId || sightingId;
      const statusTag = target
        ? esAvistamientoVerificado(target)
          ? 'Verificado'
          : 'Pendiente'
        : '';
      const logDetails = target
        ? `${target.individualCount} ind. · ${target.observedDate} · ${target.locality}${statusTag ? ` · ${statusTag}` : ''}`
        : undefined;
      const actorName = authCheck.actorName || userSession?.observerName || 'Administrador';

      localDraftsRef.current = localDraftsRef.current.filter(
        (d) => d.id !== sightingId,
      );
      await idbDeleteSighting(sightingId).catch(() => undefined);
      await idbDeleteMediaBySighting(sightingId).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-${sightingId}`).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-upd-${sightingId}`).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-val-${sightingId}`).catch(() => undefined);

      const remainingQueue = await idbGetAllOutboxItems().catch(() => outboxRef.current);
      outboxRef.current = remainingQueue;
      setOutboxItems(remainingQueue);

      void refreshMediaStats();
      latestDataRef.current = {
        ...latestDataRef.current,
        sightings: latestDataRef.current.sightings.filter((s) => s.id !== sightingId),
      };
      idbMirrorReadyRef.current = true;
      void idbReplaceAll(latestDataRef.current).catch(() => undefined);
      setSightings((prev) => prev.filter((s) => s.id !== sightingId));
      setLastSavedIso(new Date().toISOString());
      setStorageError(null);

      const isOfflineNow = effectiveOffline || !navigator.onLine;
      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-del-${sightingId}`,
          kind: 'sighting_delete',
          entityId: sightingId,
          payload: { sightingId },
          createdAt: new Date().toISOString(),
          retries: 0,
        });
        await appendCloudChangeLog(
          'Eliminó avistamiento',
          targetLabel,
          logDetails,
          actorName,
        );
        setStatusMessage(
          `Avistamiento eliminado localmente por ${actorName}. Se actualizará en Firebase al reconectar.`,
        );
        return true;
      }

      try {
        await deleteDoc(doc(db, 'sightings', sightingId));
        await appendCloudChangeLog(
          'Eliminó avistamiento',
          targetLabel,
          logDetails,
          actorName,
        );
        setStatusMessage(
          `Avistamiento eliminado por ${actorName} en tiempo real en todos los dispositivos.`,
        );
        return true;
      } catch (err) {
        console.warn('Eliminación de avistamiento encolada offline:', err);
        await enqueueOutbox({
          id: `outbox-si-del-${sightingId}`,
          kind: 'sighting_delete',
          entityId: sightingId,
          payload: { sightingId },
          createdAt: new Date().toISOString(),
          retries: 0,
        });
        await appendCloudChangeLog(
          'Eliminó avistamiento',
          targetLabel,
          logDetails,
          actorName,
        );
        setStatusMessage(
          `Eliminado localmente por ${actorName}; se sincronizará con Firebase al recuperar conexión estable.`,
        );
        return true;
      }
    },
    [
      sightings,
      species,
      userSession,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      refreshMediaStats,
    ],
  );

  // Manual Sync trigger (sequential outbox + pending media retry + live server catalog refresh + unique synclog)
  const syncPendingRecords = useCallback(async () => {
    if (offlineAutonomousMode) {
      setStatusMessage('Desactiva el Modo Campo Autónomo para sincronizar con Firebase.');
      return;
    }

    if (!navigator.onLine) {
      setStatusMessage(
        'Aún no hay señal de internet. Los registros permanecen seguros en IndexedDB y subirán automáticamente al reconectar.',
      );
      return;
    }

    if (!userSession) {
      setStatusMessage('Identifícate primero con tu nombre y código para sincronizar.');
      return;
    }

    if (Date.now() < quotaCooldownUntilRef.current) {
      void reloadFromIdb();
      const reason = firestoreFallbackReasonRef.current;
      setStatusMessage(
        reason === 'assertion'
          ? 'Modo caché local (protección Firestore): tus registros y media siguen seguros en IndexedDB. Puedes exportar respaldo JSON mientras concluye la pausa automática.'
          : reason === 'sync-error'
            ? 'Modo caché local (error de sincronización): cola local intacta en IndexedDB mientras concluye la pausa automática.'
            : 'Modo caché local (cuota temporal): mostrando avistamientos y fichas desde el dispositivo mientras concluye la pausa automática.',
      );
      return;
    }

    setStorageError(null);

    try {
      await safeEnableFirestoreNetwork(true);
    } catch (netErr) {
      const formatted = formatFirebaseSyncError(netErr);
      if (isFirestoreInternalAssertionError(netErr)) {
        const assertionId = extractFirestoreAssertionId(netErr);
        activateFirestoreSafetyFallback(
          'assertion',
          assertionId ? `Firestore ID: ${assertionId}` : formatted.message,
        );
        return;
      }
      if (isFirestoreQuotaExhaustedError(netErr)) {
        activateFirestoreSafetyFallback('quota', formatted.message);
        return;
      }
      if (formatted.code === 'sync-error') {
        activateFirestoreSafetyFallback('sync-error', formatted.message);
        return;
      }
      setStorageError(`No se pudo reconectar la red de Firebase: ${formatted.message}`);
      return;
    }

    const report = await syncOfflineOutboxToFirebase({ silentIfEmpty: true });
    const serverCounts = await refreshCatalogFromServer(true);

    if (Date.now() < quotaCooldownUntilRef.current) {
      return;
    }

    const activeSpecies = latestDataRef.current.species.length > 0
      ? latestDataRef.current.species
      : species;
    const activeSightings = latestDataRef.current.sightings.length > 0
      ? latestDataRef.current.sightings
      : sightings;

    const hash = computeDatasetChecksum(activeSpecies, activeSightings);
    const uniqueBatchId = `${hash}-${Date.now().toString(36)}`;
    const totalUploaded = report.syncedRecords + report.syncedMedia;

    let auditLogError: string | null = null;
    try {
      const logEntry = toFirestoreSyncLogPayload({
        batchHash: uniqueBatchId,
        timestamp: new Date().toLocaleString('es-CR'),
        recordsSynced: totalUploaded || pendingSyncCount,
        deviceProfile: userSession.observerName,
      });
      await setDoc(doc(db, 'synclogs', logEntry.batchHash), logEntry);
      await appendCloudChangeLog(
        'Sincronizó lote',
        `Lote #${logEntry.batchHash}`,
        `${activeSpecies.length} especies · ${activeSightings.length} avistamientos`,
        userSession.observerName,
      );
    } catch (logErr) {
      if (isFirestoreInternalAssertionError(logErr)) {
        const assertionId = extractFirestoreAssertionId(logErr);
        activateFirestoreSafetyFallback(
          'assertion',
          assertionId ? `Firestore ID: ${assertionId}` : 'Firestore INTERNAL ASSERTION FAILED',
        );
        return;
      }
      if (isFirestoreQuotaExhaustedError(logErr)) {
        activateFirestoreSafetyFallback('quota');
        return;
      }
      const formatted = formatFirebaseSyncError(logErr);
      if (formatted.code === 'sync-error') {
        activateFirestoreSafetyFallback('sync-error', formatted.message);
        return;
      }
      console.warn('Error al registrar acta de sincronización (synclogs):', formatted);
      auditLogError = formatted.message;
    }

    const catalogNote = serverCounts
      ? `Catálogo en vivo: ${serverCounts.speciesCount} especies.`
      : `${activeSpecies.length} especies cargadas.`;

    const finalDiagnostic: SyncDiagnosticSummary = {
      ...report,
      catalogCount: serverCounts?.speciesCount ?? activeSpecies.length,
      firstErrorMessage: report.firstErrorMessage || auditLogError || undefined,
      timestamp: new Date().toISOString(),
    };
    setLastSyncDiagnostic(finalDiagnostic);

    if (report.failedRecords > 0 || report.failedMedia > 0) {
      const okPart =
        totalUploaded > 0
          ? `Se subieron ${report.syncedRecords} reg. y ${report.syncedMedia} media. `
          : '';
      const failPart = `${report.failedRecords > 0 ? `${report.failedRecords} reg.` : ''}${
        report.failedRecords > 0 && report.failedMedia > 0 ? ' y ' : ''
      }${report.failedMedia > 0 ? `${report.failedMedia} media` : ''} fallaron`;
      setStorageError(
        `${okPart}${failPart}: ${report.firstErrorMessage || 'Error desconocido en Firebase.'} (${catalogNote})`,
      );
      setStatusMessage(null);
      return;
    }

    if (auditLogError) {
      setStorageError(
        `Datos sincronizados (${catalogNote}), pero no se registró el acta de lote: ${auditLogError}`,
      );
      return;
    }

    setStorageError(null);
    setStatusMessage(
      totalUploaded > 0
        ? `Sincronización completada: ${report.syncedRecords} registro(s) y ${report.syncedMedia} media subidos a Firebase. ${catalogNote}`
        : `Dispositivo al día con Firebase (#${hash}). ${catalogNote}`,
    );
  }, [
    offlineAutonomousMode,
    userSession,
    species,
    sightings,
    pendingSyncCount,
    syncOfflineOutboxToFirebase,
    refreshCatalogFromServer,
    appendCloudChangeLog,
    reloadFromIdb,
    activateFirestoreSafetyFallback,
  ]);

  // JSON Import across all devices via Cloud Firestore
  const importBackupJson = useCallback(
    async (jsonText: string, overrideAdminCode?: string): Promise<boolean> => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || !Array.isArray(parsed.species) || !Array.isArray(parsed.sightings)) {
          setStatusMessage('El archivo JSON no contiene el formato esperado (species, sightings).');
          return false;
        }

        const authCode = overrideAdminCode || userSession?.observerCode || '';
        const authCheck = validateAccessCode(authCode);
        if (!esAdministradorCatalogoCBLS(userSession) || !authCheck.isAdmin) {
          setStorageError(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS);
          setStatusMessage(MENSAJE_SOLO_ADMIN_CATALOGO_CBLS);
          return false;
        }

        const nowIso = new Date().toISOString();
        const cleanSpecies = (parsed.species as SpeciesRecord[]).map((sp) =>
          toFirestoreSpeciesPayload(sp, sp.updatedAt || nowIso),
        );
        const validSpeciesIds = new Set(cleanSpecies.map((s) => s.id));
        const cleanSightings = (parsed.sightings as SightingEntry[])
          .filter(
            (si) =>
              si.microhabitat !== 'Registro primario al catalogar la especie' &&
              (si.speciesId === UNIDENTIFIED_SPECIES_ID ||
                si.esPorIdentificar === true ||
                validSpeciesIds.has(sanitizeFirestoreId(si.speciesId, 'sp'))),
          )
          .map((si) => toFirestoreSightingPayload(si));

        const deleteBatch = writeBatch(db);
        species.forEach((sp) => deleteBatch.delete(doc(db, 'species', sp.id)));
        sightings.forEach((si) => deleteBatch.delete(doc(db, 'sightings', si.id)));
        await deleteBatch.commit();

        for (let i = 0; i < cleanSpecies.length; i += 400) {
          const batch = writeBatch(db);
          cleanSpecies.slice(i, i + 400).forEach((sp) => {
            batch.set(doc(db, 'species', sp.id), sp);
          });
          await batch.commit();
        }

        for (let i = 0; i < cleanSightings.length; i += 400) {
          const batch = writeBatch(db);
          cleanSightings.slice(i, i + 400).forEach((si) => {
            batch.set(doc(db, 'sightings', si.id), si);
          });
          await batch.commit();
        }

        localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        await appendCloudChangeLog(
          'Importó respaldo',
          `${cleanSpecies.length} especies · ${cleanSightings.length} avistamientos`,
        );

        setStatusMessage(
          `Respaldo importado y propagado en tiempo real: ${cleanSpecies.length} especies.`,
        );
        return true;
      } catch (err) {
        console.error('Error al importar JSON:', err);
        setStatusMessage('Error al procesar o subir el archivo JSON.');
        return false;
      }
    },
    [userSession, species, sightings, appendCloudChangeLog],
  );

  // Reset all data to 0 across all devices (strictly requires explicit personal admin code)
  const resetAllDataToZero = useCallback(
    async (overrideAdminCode?: string): Promise<boolean> => {
      if (!isPersonalAdminCode(overrideAdminCode)) {
        setStorageError(
          'Código de seguridad inválido. Solo el código personal exclusivo del administrador puede reiniciar la base a 0.',
        );
        return false;
      }

      try {
        const allDeletes: Array<Promise<void>> = [];
        for (const sp of species) {
          allDeletes.push(deleteDoc(doc(db, 'species', sp.id)));
        }
        for (const si of sightings) {
          allDeletes.push(deleteDoc(doc(db, 'sightings', si.id)));
        }
        for (const sy of syncLogs) {
          allDeletes.push(deleteDoc(doc(db, 'synclogs', sy.batchHash)));
        }
        for (const ch of changeLogs) {
          allDeletes.push(deleteDoc(doc(db, 'changelogs', ch.id)));
        }
        await Promise.all(allDeletes);

        localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        await appendCloudChangeLog('Reinició base', 'Inventario restablecido a 0', undefined, 'Jorge C');
        setStatusMessage('Sistema reiniciado a 0 en la nube y en todos los dispositivos.');
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, 'species');
        } catch {
          setStorageError('No se pudo reiniciar la base en la nube.');
        }
        return false;
      }
    },
    [userSession, species, sightings, syncLogs, changeLogs, appendCloudChangeLog],
  );

  const exportBackupObject = useCallback(
    () => ({
      application: 'Bitácora CBLS',
      corridor: 'Corredor Biológico Los Santos, Costa Rica',
      exportedAt: new Date().toISOString(),
      checksum,
      version: 3,
      species,
      sightings,
      syncLogs,
      changeLogs,
      pendingOutbox: outboxItems,
      pendingMedia: pendingMediaCaptures.map(({ blob: _omitBlob, ...meta }) => meta),
    }),
    [checksum, species, sightings, syncLogs, changeLogs, outboxItems, pendingMediaCaptures],
  );

  const downloadBackupJson = useCallback(() => {
    try {
      const payload = JSON.stringify(exportBackupObject(), null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const link = document.createElement('a');
      link.href = url;
      link.download = `Respaldo_Bitacora_CBLS_${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setStatusMessage(
        `Respaldo JSON descargado con ${species.length} especies, ${sightings.length} avistamientos y ${outboxItems.length} elemento(s) en cola local.`,
      );
    } catch (err) {
      console.error('Error al exportar respaldo JSON local:', err);
      setStorageError('No se pudo generar la descarga del respaldo JSON.');
    }
  }, [exportBackupObject, species.length, sightings.length, outboxItems.length]);

  const validateSighting = useCallback(
    async (
      sightingId: string,
      input: {
        especieIdConfirmada?: string | null;
        notaCurador?: string;
        ocultarUbicacion?: boolean;
        radioProteccionKm?: number;
        estatusMigratorio?: EstatusMigratorioCBLS;
        destacarEnMapa?: boolean;
      },
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        return { ok: false, error: 'No se encontró el avistamiento a validar.' };
      }

      const targetSpeciesId =
        input.especieIdConfirmada?.trim() || existing.speciesId;
      const confirmedSp =
        targetSpeciesId && targetSpeciesId !== UNIDENTIFIED_SPECIES_ID
          ? species.find((s) => s.id === targetSpeciesId)
          : undefined;

      const approxCenter =
        input.ocultarUbicacion === true
          ? calcularCentroAproximado1KmCBLS(
              existing.id,
              existing.latitude,
              existing.longitude,
              input.radioProteccionKm ?? DEFAULT_PROTECTION_RADIUS_KM,
            )
          : null;

      let validated: SightingEntry;
      try {
        validated = validarAvistamientoCBLS(existing, session, {
          ...input,
          estatusMigratorio:
            input.estatusMigratorio ??
            existing.estatusMigratorio ??
            confirmedSp?.estatusMigratorio,
          nombreComunConfirmado: confirmedSp?.commonName,
          nombreCientificoConfirmado: confirmedSp?.scientificName,
          radioProteccionKm: approxCenter?.radioKm ?? input.radioProteccionKm,
          latitudAproximada: approxCenter?.latitudAproximada,
          longitudAproximada: approxCenter?.longitudAproximada,
        });
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No tienes permisos para validar avistamientos.',
        };
      }

      const hadTemporaryPhoto = Boolean(
        existing.fotoTemporal ||
          existing.localPhotoId ||
          existing.photoUrl?.includes('cbls-sightings/'),
      );

      // Free temporary local photo blobs from IndexedDB and Storage immediately on validation
      if (existing.localPhotoId) {
        await idbDeleteMediaCapture(existing.localPhotoId).catch(() => undefined);
      }
      const sightingMedia = await idbGetMediaBySighting(sightingId).catch(() => []);
      for (const cap of sightingMedia) {
        if (cap.kind === 'photo') {
          await idbDeleteMediaCapture(cap.id).catch(() => undefined);
        }
      }
      if (existing.photoUrl?.includes('cbls-sightings/')) {
        void deleteSightingStoragePhotoIfOwned(existing.photoUrl);
      }
      cleanedVerifiedPhotosRef.current.add(sightingId);
      void refreshMediaStats();

      const preservedExternalPhotoUrl = existing.photoUrl?.includes('cbls-sightings/')
        ? undefined
        : existing.photoUrl;
      const cleanedMediaSummary = stripPhotoFromMediaSummary(
        existing.localMediaSummary,
      );

      const canHighlightMap = puedeDestacarHallazgoEnMapaCBLS(session);
      const nextDestacadoEnMapa =
        typeof input.destacarEnMapa === 'boolean' && canHighlightMap
          ? input.destacarEnMapa
          : existing.destacadoEnMapa === true;
      const highlightActor = session?.observerName || 'Curaduría CBLS';
      const highlightIso = new Date().toISOString();

      const payload = toFirestoreSightingPayload({
        ...validated,
        destacadoEnMapa: nextDestacadoEnMapa,
        destacadoEnMapaPor: nextDestacadoEnMapa
          ? existing.destacadoEnMapa === true && existing.destacadoEnMapaPor
            ? existing.destacadoEnMapaPor
            : highlightActor
          : undefined,
        fechaDestacadoEnMapa: nextDestacadoEnMapa
          ? existing.destacadoEnMapa === true && existing.fechaDestacadoEnMapa
            ? existing.fechaDestacadoEnMapa
            : highlightIso
          : undefined,
        fotoTemporal: undefined,
        fotoNombreArchivo: undefined,
        localPhotoId: undefined,
        photoUrl: preservedExternalPhotoUrl,
        localMediaSummary: cleanedMediaSummary,
      });
      const sp = confirmedSp || species.find((s) => s.id === payload.speciesId);
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...payload,
        especieId: payload.speciesId,
        fotoTemporal: undefined,
        fotoNombreArchivo: undefined,
        localPhotoId: undefined,
        photoUrl: preservedExternalPhotoUrl,
        localMediaSummary: cleanedMediaSummary,
        synced: !isOfflineNow,
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) => {
        const next = prev.map((item) => (item.id === sightingId ? localEntry : item));
        latestDataRef.current = { ...latestDataRef.current, sightings: next };
        return next;
      });
      const nowIso = new Date().toISOString();
      setLastSavedIso(nowIso);
      setStorageError(null);

      const speciesChanged = payload.speciesId !== existing.speciesId;
      const detailParts = [
        speciesChanged
          ? `Especie corregida a ${sp?.commonName || payload.speciesId}`
          : 'Especie confirmada',
        payload.especialidadCurador ? `Esp.: ${payload.especialidadCurador}` : '',
        payload.notaCurador ? `Nota: ${payload.notaCurador}` : '',
        payload.ubicacionOculta
          ? `Ubicación protegida (radio ~${payload.radioProteccionKm ?? 1} km)`
          : '',
        hadTemporaryPhoto ? 'Foto temporal liberada' : '',
      ].filter(Boolean);

      const notifyAuthorOfValidation = () => {
        const obsKey = normalizeBrigadistaKey(existing.observer);
        const obsProfile = brigadistasRef.current.find(
          (u) =>
            normalizeBrigadistaKey(u.nombre) === obsKey &&
            u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
        );
        if (!obsProfile) return;
        const commonLabel = sp?.commonName || payload.nombreComun || 'especie';
        const sciLabel = sp?.scientificName || payload.nombreCientifico || '';
        const validatorRoleLabel = obtenerPermisosUsuarioCBLS(session).etiqueta;
        const origenTexto = esRegistroCamaraTrampaCBLS(existing)
          ? ' de cámara trampa'
          : '';
        const notifText =
          `Tu observación${origenTexto} de ${commonLabel}${sciLabel ? ` (${sciLabel})` : ''} fue verificada por ${payload.validadoPor} (${validatorRoleLabel}). ¡Ya suma al contador oficial y a tu rango!` +
          (payload.notaCurador ? ` Nota: ${payload.notaCurador}` : '');
        const updatedObs: BrigadistaProfile = {
          ...obsProfile,
          notificaciones: agregarNotificacionCBLS(
            obsProfile.notificaciones,
            notifText,
            'validacion',
          ),
          actualizadoEn: nowIso,
        };
        void persistBrigadistaProfile(updatedObs);
      };

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-val-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          'Validó avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : 'Avistamiento CBLS',
          detailParts.join(' · '),
          payload.validadoPor,
        );
        notifyAuthorOfValidation();
        setStatusMessage(
          `Validación guardada offline (${sp?.commonName || 'avistamiento'})${
            hadTemporaryPhoto ? ' y fotografía temporal eliminada para ahorrar espacio' : ''
          }. Se sincronizará al volver la señal.`,
        );
        return { ok: true };
      }

      try {
        // Full document replace (no merge) physically removes fotoTemporal / localPhotoId from Firestore
        await setDoc(doc(db, 'sightings', payload.id), payload);
        // Remove any stale queued create/update items for this sighting so older drafts never overwrite verification
        await idbRemoveOutboxItem(`outbox-si-${localEntry.id}`).catch(() => undefined);
        await idbRemoveOutboxItem(`outbox-si-val-${localEntry.id}`).catch(() => undefined);
        const remainingOutbox = await idbGetAllOutboxItems().catch(() => outboxRef.current);
        outboxRef.current = remainingOutbox;
        setOutboxItems(remainingOutbox);
        await appendCloudChangeLog(
          'Validó avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : 'Avistamiento CBLS',
          detailParts.join(' · '),
          payload.validadoPor,
        );
        setStatusMessage(
          `✓ Avistamiento sellado como Verificado (${sp?.commonName || 'Especie'}) por ${payload.validadoPor}${
            hadTemporaryPhoto ? ' · Fotografía temporal eliminada para ahorrar espacio.' : '.'
          }`,
        );
        notifyAuthorOfValidation();
        return { ok: true };
      } catch (err) {
        const formatted = formatFirebaseSyncError(err);
        await enqueueOutbox({
          id: `outbox-si-val-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        notifyAuthorOfValidation();
        setStatusMessage(
          `Validación guardada localmente y encolada para reintento automático (${formatted.code}).`,
        );
        console.warn('Validación encolada para reintento automático:', formatted.code, err);
        return { ok: true };
      }
    },
    [
      sightings,
      species,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
      refreshMediaStats,
    ],
  );

  // ADMIN-only curatorial return ("devuelto" or "pendiente_sp") with actionable reasons
  const returnSightingForCuration = useCallback(
    async (
      sightingId: string,
      input: {
        estadoCuraduria: Exclude<EstadoCuraduriaAvistamiento, 'verificado'>;
        motivosCodigos: MotivoCuraduriaCodigoCBLS[];
        motivoDetalle?: string;
        sugerenciaRecaptura?: string;
      },
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      if (!esAdministradorCatalogoCBLS(session)) {
        return {
          ok: false,
          error:
            'Solo el Administrador (Prof. Jorge Carvajal Vanegas) puede devolver registros o marcarlos como Pendiente sp.',
        };
      }

      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        return { ok: false, error: 'No se encontró el avistamiento a revisar.' };
      }

      const cleanCodes = normalizarMotivosCuraduriaCodigos(
        input.motivosCodigos[0],
        input.motivosCodigos,
      );
      if (cleanCodes.length === 0) {
        return {
          ok: false,
          error: 'Selecciona al menos un motivo de curaduría antes de guardar.',
        };
      }

      const targetEstado: Exclude<EstadoCuraduriaAvistamiento, 'verificado'> =
        input.estadoCuraduria === 'pendiente_sp' ? 'pendiente_sp' : 'devuelto';
      const cleanDetail = String(input.motivoDetalle || '').trim().slice(0, 600);
      const cleanSuggestion = (
        String(input.sugerenciaRecaptura || '').trim() ||
        generarSugerenciaRecapturaCBLS(cleanCodes)
      ).slice(0, 600);
      const actorName = session?.observerName || 'Jorge C';
      const nowIso = new Date().toISOString();

      const updatedRaw: SightingEntry = {
        ...existing,
        // Never mark returned or pendiente_sp sightings as verified — preserves official CBLS count integrity
        estadoValidacion: ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
        estadoCuraduria: targetEstado,
        motivoCuraduriaCodigo: cleanCodes[0],
        motivosCuraduriaCodigos: cleanCodes,
        motivoCuraduriaDetalle: cleanDetail || undefined,
        sugerenciaRecaptura: cleanSuggestion || undefined,
        requiereCuraduria: true,
        idCertainty:
          targetEstado === 'pendiente_sp'
            ? 'Solo género / familia'
            : 'Requiere revisión curatorial',
        validadoPor: actorName.trim().slice(0, 120),
        rolValidador: 'Administrador',
        fechaValidacion: nowIso,
      };

      const payload = toFirestoreSightingPayload(updatedRaw);
      const sp = species.find((s) => s.id === payload.speciesId);
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...existing,
        ...payload,
        estadoValidacion: ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
        estadoCuraduria: targetEstado,
        motivoCuraduriaCodigo: cleanCodes[0],
        motivosCuraduriaCodigos: cleanCodes,
        motivoCuraduriaDetalle: cleanDetail || undefined,
        sugerenciaRecaptura: cleanSuggestion || undefined,
        synced: !isOfflineNow,
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) => {
        const next = prev.map((item) => (item.id === sightingId ? localEntry : item));
        latestDataRef.current = { ...latestDataRef.current, sightings: next };
        return next;
      });
      setLastSavedIso(nowIso);
      setStorageError(null);

      const estadoLabel = obtenerEtiquetaEstadoCuraduriaCBLS(targetEstado);
      const reasonsSummary = cleanCodes
        .map((c) => MOTIVOS_CURADURIA_MAP[c].etiquetaCorta)
        .join(', ');
      const detailParts = [
        `Estado: ${estadoLabel}`,
        `Motivos: ${reasonsSummary}`,
        cleanDetail ? `Nota: ${cleanDetail}` : '',
      ].filter(Boolean);

      const notifyAuthorOfReturn = () => {
        const obsKey = normalizeBrigadistaKey(existing.observer);
        const obsProfile = brigadistasRef.current.find(
          (u) =>
            normalizeBrigadistaKey(u.nombre) === obsKey &&
            u.estadoAprobacion === ESTADOS_APROBACION_CBLS.APROBADO,
        );
        if (!obsProfile) return;
        const commonLabel = sp?.commonName || payload.nombreComun || 'observación';
        const notifText =
          `Tu registro de ${commonLabel} fue marcado como "${estadoLabel}" por ${actorName}. ` +
          `Motivo: ${reasonsSummary}.` +
          (cleanDetail ? ` Nota: ${cleanDetail}` : '') +
          (cleanSuggestion ? ` Sugerencia: ${cleanSuggestion}` : '') +
          ' Ábrelo en "Mis registros / Borradores" y pulsa "Completar borrador".';
        const updatedObs: BrigadistaProfile = {
          ...obsProfile,
          notificaciones: agregarNotificacionCBLS(
            obsProfile.notificaciones,
            notifText,
            'validacion',
          ),
          actualizadoEn: nowIso,
        };
        void persistBrigadistaProfile(updatedObs);
      };

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-ret-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          'Devolvió avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : 'Avistamiento CBLS',
          detailParts.join(' · '),
          actorName,
        );
        notifyAuthorOfReturn();
        setStatusMessage(
          `Dictamen "${estadoLabel}" guardado offline (${sp?.commonName || 'avistamiento'}). Se sincronizará al volver la señal.`,
        );
        return { ok: true };
      }

      try {
        await setDoc(doc(db, 'sightings', payload.id), payload);
        await idbRemoveOutboxItem(`outbox-si-ret-${localEntry.id}`).catch(() => undefined);
        const remainingOutbox = await idbGetAllOutboxItems().catch(() => outboxRef.current);
        outboxRef.current = remainingOutbox;
        setOutboxItems(remainingOutbox);
        await appendCloudChangeLog(
          'Devolvió avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : 'Avistamiento CBLS',
          detailParts.join(' · '),
          actorName,
        );
        notifyAuthorOfReturn();
        setStatusMessage(
          `Registro marcado como "${estadoLabel}" (${sp?.commonName || 'avistamiento'}). El autor verá el motivo y podrá completar su borrador.`,
        );
        return { ok: true };
      } catch (err) {
        const formatted = formatFirebaseSyncError(err);
        await enqueueOutbox({
          id: `outbox-si-ret-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        notifyAuthorOfReturn();
        setStatusMessage(
          `Dictamen "${estadoLabel}" guardado localmente y encolado para reintento (${formatted.code}).`,
        );
        return { ok: true };
      }
    },
    [
      sightings,
      species,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
    ],
  );

  // Edit coordinates (and optional ~1 km location protection for Admin/ErikS/Curators)
  const updateSightingCoordinates = useCallback(
    async (
      sightingId: string,
      input: {
        latitude: number;
        longitude: number;
        elevationM: number;
        holdridgeZone?: HoldridgeZoneId;
        locality?: string;
        canton?: SightingCanton | null;
        ambitoRegistro?: AmbitoRegistroCBLS;
        sitioExterno?: string | null;
        ocultarUbicacion?: boolean;
        radioProteccionKm?: number;
      },
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        return { ok: false, error: 'No se encontró el avistamiento.' };
      }

      if (!puedeEditarCoordenadasAvistamientoCBLS(session, existing)) {
        return {
          ok: false,
          error:
            'Solo el brigadista que registró este avistamiento, un Curador Taxonómico, ErikS o Jorge C pueden editar sus coordenadas.',
        };
      }

      if (
        !Number.isFinite(input.latitude) ||
        input.latitude < -90 ||
        input.latitude > 90 ||
        !Number.isFinite(input.longitude) ||
        input.longitude < -180 ||
        input.longitude > 180
      ) {
        return {
          ok: false,
          error: 'Ingresa coordenadas WGS84 válidas (latitud y longitud).',
        };
      }

      const cleanAlt = normalizarAltitudCBLS(input.elevationM);
      if (cleanAlt === null) {
        return {
          ok: false,
          error:
            'No se pudo leer la altitud automáticamente; ingresa los m s.n.m. manualmente',
        };
      }

      const cleanLat = Number(input.latitude.toFixed(6));
      const cleanLng = Number(input.longitude.toFixed(6));
      const resolvedZone =
        input.holdridgeZone || estimarHoldridgeIdPorAltitudCBLS(cleanAlt);
      const resolvedLocality =
        typeof input.locality === 'string' && input.locality.trim()
          ? input.locality.trim().slice(0, 240)
          : existing.locality;
      const existingAmbito = resolverAmbitoRegistroCBLS(existing);
      const existingWasExternal =
        existingAmbito === AMBITO_REGISTRO_CBLS.EXTERNO;
      const detectedExternal = esUbicacionExternaCBLS({
        ambitoRegistro: existingWasExternal
          ? AMBITO_REGISTRO_CBLS.EXTERNO
          : input.ambitoRegistro ?? existingAmbito,
        enCbls: existingWasExternal ? false : existing.enCbls,
        latitude: cleanLat,
        longitude: cleanLng,
        locality: resolvedLocality,
        sitioExterno:
          input.sitioExterno !== undefined
            ? input.sitioExterno
            : existing.sitioExterno,
        corredorNombre: existing.corredorNombre,
      }).esExterno;
      const nextIsExternal =
        existingWasExternal ||
        input.ambitoRegistro === AMBITO_REGISTRO_CBLS.EXTERNO ||
        input.canton === null ||
        detectedExternal;
      // NUNCA reasignar ambitoRegistro de "externo" a "cbls" al editar coordenadas o altitud
      const resolvedAmbito: AmbitoRegistroCBLS = nextIsExternal
        ? AMBITO_REGISTRO_CBLS.EXTERNO
        : existingAmbito;
      const resolvedEnCbls = resolvedAmbito === AMBITO_REGISTRO_CBLS.CBLS;
      // Si está fuera del CBLS, jamás guardar ni conservar un cantón de Los Santos (ej. "Dota")
      const resolvedCanton: SightingCanton | undefined = nextIsExternal
        ? undefined
        : (input.canton ?? existing.canton);
      const resolvedSitioExterno: string | undefined = nextIsExternal
        ? input.sitioExterno !== undefined
          ? input.sitioExterno?.trim().slice(0, 240) || undefined
          : existing.sitioExterno
        : existing.sitioExterno;
      const actorName = session?.observerName || 'Brigadista CBLS';
      const nowIso = new Date().toISOString();

      const canManagePrivacy = puedeOcultarUbicacionCBLS(session);
      const desiredHidden =
        typeof input.ocultarUbicacion === 'boolean' && canManagePrivacy
          ? input.ocultarUbicacion
          : existing.ubicacionOculta === true;
      const desiredRadius =
        typeof input.radioProteccionKm === 'number' &&
        Number.isFinite(input.radioProteccionKm) &&
        input.radioProteccionKm >= 0.5 &&
        input.radioProteccionKm <= 10
          ? Number(input.radioProteccionKm.toFixed(2))
          : existing.radioProteccionKm ?? DEFAULT_PROTECTION_RADIUS_KM;

      const approx = desiredHidden
        ? calcularCentroAproximado1KmCBLS(
            existing.id,
            cleanLat,
            cleanLng,
            desiredRadius,
          )
        : null;

      const privacyChanged =
        canManagePrivacy &&
        typeof input.ocultarUbicacion === 'boolean' &&
        input.ocultarUbicacion !== (existing.ubicacionOculta === true);
      const coordsChanged =
        Math.abs(cleanLat - existing.latitude) > 0.000001 ||
        Math.abs(cleanLng - existing.longitude) > 0.000001 ||
        cleanAlt !== existing.elevationM ||
        resolvedLocality !== existing.locality;

      const merged: SightingEntry = {
        ...existing,
        latitude: cleanLat,
        longitude: cleanLng,
        elevationM: cleanAlt,
        holdridgeZone: resolvedZone,
        locality: resolvedLocality,
        canton: resolvedCanton,
        ambitoRegistro: resolvedAmbito,
        enCbls: resolvedEnCbls,
        sitioExterno: resolvedSitioExterno,
        coordenadasEditadasPor: coordsChanged
          ? actorName.slice(0, 120)
          : existing.coordenadasEditadasPor,
        fechaEdicionCoordenadas: coordsChanged
          ? nowIso
          : existing.fechaEdicionCoordenadas,
        ubicacionOculta: desiredHidden,
        radioProteccionKm: desiredHidden ? approx?.radioKm ?? 1 : undefined,
        latitudAproximada: desiredHidden ? approx?.latitudAproximada : undefined,
        longitudAproximada: desiredHidden ? approx?.longitudAproximada : undefined,
        ubicacionOcultaPor: desiredHidden
          ? privacyChanged
            ? actorName.slice(0, 120)
            : existing.ubicacionOcultaPor || actorName.slice(0, 120)
          : undefined,
        fechaOcultacionUbicacion: desiredHidden
          ? privacyChanged
            ? nowIso
            : existing.fechaOcultacionUbicacion || nowIso
          : undefined,
        synced: true,
      };

      const payload = toFirestoreSightingPayload(merged);
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...payload,
        synced: !isOfflineNow,
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) =>
        prev.map((item) => (item.id === sightingId ? localEntry : item)),
      );
      setLastSavedIso(nowIso);
      setStorageError(null);

      const sp = species.find((s) => s.id === payload.speciesId);
      const actionLabel: ChangeLogAction =
        privacyChanged && !coordsChanged
          ? 'Protegió ubicación'
          : 'Editó coordenadas';
      const detailText = [
        coordsChanged
          ? `${cleanLat.toFixed(5)}, ${cleanLng.toFixed(5)} · ${cleanAlt} m s.n.m.`
          : '',
        privacyChanged
          ? desiredHidden
            ? `Ubicación oculta (radio aprox. ${approx?.radioKm ?? 1} km)`
            : 'Ubicación exacta restaurada'
          : '',
      ]
        .filter(Boolean)
        .join(' · ');

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-coord-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          actionLabel,
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          detailText || resolvedLocality,
          actorName,
        );
        setStatusMessage(
          privacyChanged && !coordsChanged
            ? desiredHidden
              ? 'Protección de ubicación (~1 km) guardada offline. Se sincronizará al recuperar señal.'
              : 'Visibilidad de ubicación actualizada offline.'
            : 'Coordenadas actualizadas offline. Se sincronizarán con Firebase al recuperar señal.',
        );
        return { ok: true };
      }

      try {
        await setDoc(doc(db, 'sightings', payload.id), payload);
        await idbSaveSighting({ ...payload, synced: true }).catch(() => undefined);
        await appendCloudChangeLog(
          actionLabel,
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          detailText || resolvedLocality,
          actorName,
        );
        setStatusMessage(
          privacyChanged && !coordsChanged
            ? desiredHidden
              ? 'Ubicación oculta activada: terceros verán solo un radio aproximado de 1 km.'
              : 'Ubicación exacta restaurada en el Mapa SIG.'
            : desiredHidden
              ? 'Coordenadas actualizadas y protegidas con radio aproximado de 1 km.'
              : 'Coordenadas actualizadas y sincronizadas en tiempo real.',
        );
        return { ok: true };
      } catch (err) {
        console.warn('Actualización de coordenadas encolada offline:', err);
        await enqueueOutbox({
          id: `outbox-si-coord-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: { ...localEntry, synced: false },
          createdAt: nowIso,
          retries: 0,
        });
        setStatusMessage(
          'Cambios guardados localmente y encolados para sincronizar con Firebase.',
        );
        return { ok: true };
      }
    },
    [
      sightings,
      species,
      effectiveOffline,
      enqueueOutbox,
      appendCloudChangeLog,
    ],
  );

  const toggleSightingLocationPrivacy = useCallback(
    async (
      sightingId: string,
      ocultar: boolean,
      radioProteccionKm = DEFAULT_PROTECTION_RADIUS_KM,
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      if (!puedeOcultarUbicacionCBLS(session)) {
        return {
          ok: false,
          error:
            'Solo Jorge C (Admin), ErikS (Coordinador) o un Curador Taxonómico pueden ocultar la ubicación exacta.',
        };
      }
      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        return { ok: false, error: 'No se encontró el avistamiento.' };
      }
      const existingIsExternal =
        resolverAmbitoRegistroCBLS(existing) === AMBITO_REGISTRO_CBLS.EXTERNO;
      return updateSightingCoordinates(sightingId, {
        latitude: existing.latitude,
        longitude: existing.longitude,
        elevationM: existing.elevationM,
        holdridgeZone: existing.holdridgeZone,
        locality: existing.locality,
        canton: existingIsExternal ? null : existing.canton,
        ambitoRegistro: resolverAmbitoRegistroCBLS(existing),
        sitioExterno: existing.sitioExterno,
        ocultarUbicacion: ocultar,
        radioProteccionKm,
      });
    },
    [sightings, updateSightingCoordinates],
  );

  const toggleSightingMapHighlight = useCallback(
    async (
      sightingId: string,
      destacado: boolean,
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      if (!puedeDestacarHallazgoEnMapaCBLS(session)) {
        return {
          ok: false,
          error:
            'Solo Administradores (Jorge C), Coordinadores o Curadores pueden destacar hallazgos de importancia en el mapa.',
        };
      }
      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        return { ok: false, error: 'No se encontró el avistamiento.' };
      }
      if (esAvistamientoBorradorPendiente(existing)) {
        return {
          ok: false,
          error:
            'Este registro aún es un borrador local sin enviar. Debe enviarse antes de destacarlo en el mapa público.',
        };
      }

      const nowIso = new Date().toISOString();
      const actorName = session?.observerName || 'Curaduría CBLS';
      const payload = toFirestoreSightingPayload({
        ...existing,
        destacadoEnMapa: destacado,
        destacadoEnMapaPor: destacado ? actorName.slice(0, 120) : undefined,
        fechaDestacadoEnMapa: destacado ? nowIso : undefined,
        synced: true,
      });

      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...existing,
        ...payload,
        destacadoEnMapa: destacado,
        destacadoEnMapaPor: destacado ? actorName.slice(0, 120) : undefined,
        fechaDestacadoEnMapa: destacado ? nowIso : undefined,
        synced: !isOfflineNow,
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) => {
        const next = prev.map((item) =>
          item.id === sightingId ? localEntry : item,
        );
        latestDataRef.current = { ...latestDataRef.current, sightings: next };
        return next;
      });
      setLastSavedIso(nowIso);
      setStorageError(null);

      const sp = species.find((s) => s.id === existing.speciesId);
      const targetLabel = sp
        ? `${sp.commonName} (${sp.catalogCode})`
        : existing.nombreComun || existing.occurrenceId;

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-upd-${sightingId}`,
          kind: 'sighting_update',
          entityId: sightingId,
          payload,
          createdAt: nowIso,
          retries: 0,
        });
        setStatusMessage(
          destacado
            ? 'Hallazgo marcado como importante en mapa (se sincronizará al volver la señal).'
            : 'Hallazgo retirado de destacados en mapa (se sincronizará al volver la señal).',
        );
        return { ok: true };
      }

      try {
        await Promise.race([
          setDoc(doc(db, 'sightings', payload.id), payload),
          new Promise<never>((_, reject) => {
            window.setTimeout(
              () => reject(new Error('Tiempo de espera agotado al sincronizar con la nube.')),
              10_000,
            );
          }),
        ]);
        void appendCloudChangeLog(
          'Editó avistamiento',
          targetLabel,
          destacado
            ? `Marcado como hallazgo de importancia visible en el Mapa SIG por ${actorName}`
            : `Retirado de hallazgos de importancia en el Mapa SIG por ${actorName}`,
          actorName,
        );
        setStatusMessage(
          destacado
            ? `★ Hallazgo de ${targetLabel} destacado en el Mapa SIG para todos los participantes.`
            : `Hallazgo de ${targetLabel} retirado de destacados en el Mapa SIG.`,
        );
        return { ok: true };
      } catch {
        const queuedEntry: SightingEntry = { ...localEntry, synced: false };
        await idbSaveSighting(queuedEntry).catch(() => undefined);
        setSightings((prev) => {
          const next = prev.map((item) =>
            item.id === sightingId ? queuedEntry : item,
          );
          latestDataRef.current = { ...latestDataRef.current, sightings: next };
          return next;
        });
        await enqueueOutbox({
          id: `outbox-si-upd-${sightingId}`,
          kind: 'sighting_update',
          entityId: sightingId,
          payload,
          createdAt: nowIso,
          retries: 0,
        });
        setStatusMessage(
          'Cambio de hallazgo destacado guardado localmente y en cola de sincronización.',
        );
        return { ok: true };
      }
    },
    [sightings, species, effectiveOffline, enqueueOutbox, appendCloudChangeLog],
  );

  const userPermissions = useMemo(
    () => obtenerPermisosUsuarioCBLS(userSession),
    [userSession],
  );

  const currentUserProfile = useMemo(() => {
    if (!userSession) return null;
    const key = normalizeBrigadistaKey(userSession.observerName);
    return (
      brigadistas.find(
        (u) =>
          (userSession.userId && u.id === userSession.userId) ||
          normalizeBrigadistaKey(u.nombre) === key,
      ) ?? null
    );
  }, [brigadistas, userSession]);

  const myNotifications: NotificacionInternaCBLS[] = useMemo(
    () => currentUserProfile?.notificaciones ?? [],
    [currentUserProfile],
  );

  const unreadNotificationsCount = useMemo(
    () => myNotifications.filter((n) => !n.leido).length,
    [myNotifications],
  );

  const activeEmergencyAlerts = useMemo(
    () => emergencyAlerts.filter((a) => a.estado === 'activa'),
    [emergencyAlerts],
  );

  const markMyNotificationsRead = useCallback(async () => {
    if (!currentUserProfile) return;
    const list = currentUserProfile.notificaciones ?? [];
    if (!list.some((n) => !n.leido)) return;
    const nowIso = new Date().toISOString();
    const updated: BrigadistaProfile = {
      ...currentUserProfile,
      notificaciones: list.map((n) => ({ ...n, leido: true })),
      actualizadoEn: nowIso,
    };
    await persistBrigadistaProfile(updated);
  }, [currentUserProfile, persistBrigadistaProfile]);

  const sendNotificationToUsers = useCallback(
    async (
      targets: BrigadistaProfile[],
      mensaje: string,
      tipo: TipoNotificacionCBLS = 'sistema',
    ) => {
      const nowIso = new Date().toISOString();
      for (const target of targets) {
        const updated: BrigadistaProfile = {
          ...target,
          notificaciones: agregarNotificacionCBLS(
            target.notificaciones,
            mensaje,
            tipo,
          ),
          actualizadoEn: nowIso,
        };
        await persistBrigadistaProfile(updated);
      }
    },
    [persistBrigadistaProfile],
  );

  const triggerEmergencyAlert = useCallback(
    async (input: {
      ubicacion: UbicacionForzadaCBLS;
      nota?: string;
    }): Promise<{ ok: boolean; alerta?: AlertaEmergenciaCBLS; error?: string }> => {
      const session = userSessionRef.current;
      if (!session || !puedeEmitirAlertaEmergenciaCBLS(session)) {
        return {
          ok: false,
          error: 'Acceso denegado: debes iniciar sesión como Brigadista o supervisor para emitir alertas.',
        };
      }

      const permisos = obtenerPermisosUsuarioCBLS(session);
      const safeRol =
        permisos.rol === ROLES_CBLS.ALIADO ? ROLES_CBLS.BRIGADISTA : permisos.rol;
      const alertaId = `alerta_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload = toFirestoreEmergencyAlertPayload({
        id: alertaId,
        emisor: session.observerName,
        brigada: session.brigada || 'Tarrazú',
        rol: safeRol,
        lat: input.ubicacion.lat,
        lng: input.ubicacion.lng,
        altitud: input.ubicacion.altitud,
        precisionMetros: input.ubicacion.precisionMetros,
        nota: input.nota?.trim() || undefined,
        estado: 'activa',
        timestamp: input.ubicacion.timestamp || new Date().toISOString(),
      });

      setEmergencyAlerts((prev) => {
        const next = [payload, ...prev.filter((a) => a.id !== payload.id)];
        try {
          localStorage.setItem('cbls_alertas', JSON.stringify(next.slice(0, 50)));
        } catch {
          // ignore
        }
        return next;
      });

      const isOfflineNow = effectiveOffline || !navigator.onLine;
      if (!isOfflineNow) {
        try {
          await setDoc(doc(db, 'alertas', payload.id), payload);
        } catch {
          // Keep saved locally and alert user
        }
      }

      const coordStr = `${payload.lat.toFixed(5)}, ${payload.lng.toFixed(5)} (~${payload.precisionMetros} m)`;
      await appendCloudChangeLog(
        'Emitió alerta de emergencia',
        `${payload.emisor} (${formatBrigadaLabel(payload.brigada)})`,
        `${coordStr}${payload.nota ? ` · ${payload.nota}` : ''}`,
        payload.emisor,
      );

      // Notify Admin, Coordinadores, and Delegados de Sector
      const supervisors = brigadistasRef.current.filter((u) => {
        if (u.estadoAprobacion !== ESTADOS_APROBACION_CBLS.APROBADO && !u.isAdmin) {
          return false;
        }
        const r = normalizeRolCBLS(u.rol, u.nombre, u.isAdmin);
        return (
          r === ROLES_CBLS.ADMIN ||
          r === ROLES_CBLS.COORDINADOR ||
          r === ROLES_CBLS.DELEGADO_SECTOR
        );
      });
      void sendNotificationToUsers(
        supervisors,
        `ALERTA SOS de ${payload.emisor} (${formatBrigadaLabel(payload.brigada)}) en ${coordStr}.${payload.nota ? ` Detalle: ${payload.nota}` : ''}`,
        'emergencia',
      );

      setStatusMessage(
        isOfflineNow
          ? `Alerta de emergencia guardada localmente (${coordStr}). Se transmitirá al recuperar señal.`
          : `Alerta de emergencia transmitida a Delegados de Sector, Coordinadores y Administrador (${coordStr}).`,
      );
      return { ok: true, alerta: payload };
    },
    [effectiveOffline, appendCloudChangeLog, sendNotificationToUsers],
  );

  const resolveEmergencyAlert = useCallback(
    async (alertaId: string): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      if (!session || !puedeSupervisarAlertasCBLS(session)) {
        return {
          ok: false,
          error: 'Solo Delegados de Sector, Coordinadores o Administrador pueden marcar una alerta como atendida.',
        };
      }
      const existing = emergencyAlerts.find((a) => a.id === alertaId);
      if (!existing) {
        return { ok: false, error: 'No se encontró la alerta seleccionada.' };
      }

      const nowIso = new Date().toISOString();
      const updated = toFirestoreEmergencyAlertPayload({
        ...existing,
        estado: 'atendida',
        atendidaPor: session.observerName,
        fechaAtencion: nowIso,
      });

      setEmergencyAlerts((prev) => {
        const next = prev.map((a) => (a.id === alertaId ? updated : a));
        try {
          localStorage.setItem('cbls_alertas', JSON.stringify(next.slice(0, 50)));
        } catch {
          // ignore
        }
        return next;
      });

      if (!effectiveOffline && navigator.onLine) {
        try {
          await setDoc(doc(db, 'alertas', updated.id), updated);
        } catch {
          // keep local state
        }
      }

      await appendCloudChangeLog(
        'Atendió alerta de emergencia',
        `Alerta de ${existing.emisor} (${formatBrigadaLabel(existing.brigada)})`,
        `Marcada como atendida por ${session.observerName}`,
        session.observerName,
      );
      setStatusMessage(
        `Alerta de emergencia de ${existing.emisor} marcada como atendida por ${session.observerName}.`,
      );
      return { ok: true };
    },
    [emergencyAlerts, effectiveOffline, appendCloudChangeLog],
  );

  return {
    species,
    sightings,
    syncLogs,
    changeLogs,
    brigadistas,
    emergencyAlerts,
    activeEmergencyAlerts,
    myNotifications,
    unreadNotificationsCount,
    markMyNotificationsRead,
    triggerEmergencyAlert,
    resolveEmergencyAlert,
    pendingBrigadistasCount,
    pendingValidationCount,
    outboxCount: outboxItems.length,
    localMediaStats,
    pendingMediaCaptures,
    discardPendingMediaCapture,
    lastSyncDiagnostic,
    isAutoSyncing,
    userSession,
    userPermissions,
    saveUserSession,
    loginBrigadista,
    registerNewBrigadista,
    approveOrRejectBrigadista,
    resetBrigadistaPin,
    updateBrigadistaRole,
    assignCuratorRole,
    updateBrigadistaProfile,
    deleteBrigadista,
    validateSighting,
    returnSightingForCuration,
    updateSightingCoordinates,
    toggleSightingLocationPrivacy,
    toggleSightingMapHighlight,
    offlineAutonomousMode,
    isTogglingLiveMode,
    effectiveOffline,
    wsConnected,
    quotaCacheMode,
    firestoreFallbackReason,
    firestoreFallbackDetail,
    quotaCooldownUntil,
    lastSavedIso,
    pendingSyncCount,
    totalIndividuals,
    checksum,
    storageBytes,
    storageError,
    statusMessage,
    clearStatusMessage: () => {
      setStatusMessage(null);
      setStorageError(null);
    },
    toggleAutonomousMode,
    upsertSpecies,
    addSighting,
    updateSighting,
    deleteSighting,
    deleteSpecies,
    syncPendingRecords,
    syncOfflineOutboxToFirebase,
    refreshCatalogFromServer,
    importBackupJson,
    resetAllDataToZero,
    exportBackupObject,
    downloadBackupJson,
    reloadFromIdb,
  };
}
