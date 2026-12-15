import 'dotenv/config';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import type { Request, Response } from 'express';
import type {
  ChangeLogAction,
  ChangeLogEntry,
  SightingEntry,
  SpeciesRecord,
  SyncBatchLog,
} from './src/types/cbls.ts';

interface PersistedCblsDatabase {
  version: number;
  species: SpeciesRecord[];
  sightings: SightingEntry[];
  syncLogs: SyncBatchLog[];
  changeLogs: ChangeLogEntry[];
  updatedAt: string;
}

const PORT =
  process.env.NODE_ENV === 'production'
    ? Number(process.env.DEFAULT_APP_PORT || process.env.PORT || 3000)
    : 3000;
const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'cbls-db.json');

const ADMIN_PIN = '5531';
const FIELD_ACCESS_CODES = [
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '3348',
  '3375',
  '3394',
  '3302',
  '3361',
  '3389',
];

function checkAccessCode(raw: unknown): {
  valid: boolean;
  isAdmin: boolean;
  actorCodeValid: boolean;
} {
  const normalized = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (normalized === ADMIN_PIN) {
    return { valid: true, isAdmin: true, actorCodeValid: true };
  }
  if (FIELD_ACCESS_CODES.includes(normalized)) {
    return { valid: true, isAdmin: false, actorCodeValid: true };
  }
  return { valid: false, isAdmin: false, actorCodeValid: false };
}

function sanitizeSpeciesRecord(raw: SpeciesRecord, nowIso: string): SpeciesRecord {
  const clean: SpeciesRecord = {
    id: String(raw.id || `sp-${Date.now()}`),
    catalogCode: String(raw.catalogCode || 'CBLS-SP-001').trim(),
    scientificName: String(raw.scientificName || '').trim(),
    commonName: String(raw.commonName || '').trim(),
    taxon: raw.taxon,
    botanicalGroup:
      typeof raw.botanicalGroup === 'string' && raw.botanicalGroup.trim()
        ? raw.botanicalGroup.trim()
        : undefined,
    iucn: raw.iucn,
    medicalAlert: Boolean(raw.medicalAlert),
    curationStatus: raw.curationStatus || 'Borrador local',
    isSample: true,
    photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl.trim() : '',
    videoUrl: typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : '',
    macroPhotoUrl:
      typeof raw.macroPhotoUrl === 'string' && raw.macroPhotoUrl.trim()
        ? raw.macroPhotoUrl.trim()
        : undefined,
    photoTag: raw.photoTag || 'Vista general',
    initialAbundanceNote:
      typeof raw.initialAbundanceNote === 'string' && raw.initialAbundanceNote.trim()
        ? raw.initialAbundanceNote.trim()
        : undefined,
    bioacoustics: {
      hasCall: Boolean(raw.bioacoustics?.hasCall),
      audioUrl:
        typeof raw.bioacoustics?.audioUrl === 'string'
          ? raw.bioacoustics.audioUrl.trim()
          : '',
      dominantFreqKhz: raw.bioacoustics?.dominantFreqKhz,
      pulsePattern: raw.bioacoustics?.pulsePattern,
      notes:
        typeof raw.bioacoustics?.notes === 'string'
          ? raw.bioacoustics.notes
          : 'No aplica (Sin canto).',
    },
    activityCycle: raw.activityCycle || (raw.taxon === 'Plantas' ? 'Permanente (Flora)' : 'Diurna'),
    ecology: {
      chromaticsAnatomy: String(raw.ecology?.chromaticsAnatomy || ''),
      ethologyBehavior: String(raw.ecology?.ethologyBehavior || ''),
      courtshipReproduction: String(raw.ecology?.courtshipReproduction || ''),
      interIntraRelations: String(raw.ecology?.interIntraRelations || ''),
      confirmedReferences: String(raw.ecology?.confirmedReferences || ''),
    },
    featuredNote: raw.featuredNote,
    updatedAt: nowIso,
    synced: true,
    creatorName:
      typeof raw.creatorName === 'string' && raw.creatorName.trim()
        ? raw.creatorName.trim()
        : undefined,
  };
  return clean;
}

function sanitizeSightingEntry(raw: SightingEntry): SightingEntry {
  const validMethods = [
    'En persona',
    'Bioacústica / Canto',
    'Rastro indirecto',
    'Cámara trampa',
    'Reporte de tercero',
  ];
  const method =
    raw.observationMethod && validMethods.includes(raw.observationMethod)
      ? raw.observationMethod
      : 'En persona';

  const validVital = ['Vivo', 'Muerto / Atropellado', 'Herido / Rescate', 'Rastro sin individuo'];
  const vitalStatus =
    raw.vitalStatus && validVital.includes(raw.vitalStatus) ? raw.vitalStatus : undefined;
  const isMortality =
    vitalStatus === 'Muerto / Atropellado' || vitalStatus === 'Herido / Rescate';

  return {
    id: String(raw.id || `obs-${Date.now()}`),
    occurrenceId: String(
      raw.occurrenceId || `urn:catalog:CBLS:${new Date().getFullYear()}:OBS-${Date.now().toString().slice(-4)}`,
    ),
    speciesId: String(raw.speciesId),
    individualCount: Math.max(1, Number(raw.individualCount) || 1),
    observationMethod: method,
    tipoEvidencia: raw.tipoEvidencia,
    preSugeridaPorIA: raw.preSugeridaPorIA === true ? true : undefined,
    confianzaSugerenciaIA:
      raw.confianzaSugerenciaIA === 'Alta' ||
      raw.confianzaSugerenciaIA === 'Media' ||
      raw.confianzaSugerenciaIA === 'Baja'
        ? raw.confianzaSugerenciaIA
        : undefined,
    sourceDetail:
      typeof raw.sourceDetail === 'string' && raw.sourceDetail.trim()
        ? raw.sourceDetail.trim()
        : undefined,
    vitalStatus,
    mortality:
      isMortality && raw.mortality
        ? {
            cause: String(raw.mortality.cause || '').trim().slice(0, 160),
            roadType: String(raw.mortality.roadType || '').trim().slice(0, 160),
            siteAction: String(raw.mortality.siteAction || '').trim().slice(0, 160),
          }
        : undefined,
    canton: raw.canton,
    gpsAccuracyM:
      typeof raw.gpsAccuracyM === 'number' && Number.isFinite(raw.gpsAccuracyM)
        ? Math.max(1, Math.min(5000, Math.round(raw.gpsAccuracyM)))
        : undefined,
    idCertainty: raw.idCertainty,
    demography:
      typeof raw.demography === 'string' && raw.demography.trim()
        ? raw.demography.trim().slice(0, 200)
        : undefined,
    behavior:
      typeof raw.behavior === 'string' && raw.behavior.trim()
        ? raw.behavior.trim().slice(0, 300)
        : undefined,
    observedDate: String(raw.observedDate || new Date().toISOString().slice(0, 10)),
    observedTime: String(raw.observedTime || '08:00'),
    observer: String(raw.observer || 'Observador CBLS').trim(),
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    elevationM: Math.round(Number(raw.elevationM) || 1800),
    locality: String(raw.locality || 'Corredor Biológico Los Santos').trim(),
    holdridgeZone: raw.holdridgeZone || 'bmh-MB',
    microhabitat: String(raw.microhabitat || '').trim(),
    notes: typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : undefined,
    weatherCondition: raw.weatherCondition || 'Despejado',
    photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl.trim() : undefined,
    videoUrl: typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : undefined,
    audioUrl: typeof raw.audioUrl === 'string' ? raw.audioUrl.trim() : undefined,
    localPhotoId: typeof raw.localPhotoId === 'string' ? raw.localPhotoId.trim() : undefined,
    localVideoId: typeof raw.localVideoId === 'string' ? raw.localVideoId.trim() : undefined,
    localAudioId: typeof raw.localAudioId === 'string' ? raw.localAudioId.trim() : undefined,
    localMediaSummary:
      typeof raw.localMediaSummary === 'string' ? raw.localMediaSummary.trim() : undefined,
    synced: true,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function createEmptyDb(): PersistedCblsDatabase {
  return {
    version: 2,
    species: [],
    sightings: [],
    syncLogs: [],
    changeLogs: [],
    updatedAt: new Date().toISOString(),
  };
}

function computeChecksum(species: SpeciesRecord[], sightings: SightingEntry[]): string {
  const payload = `${species.length}:${sightings.length}:${sightings.reduce(
    (acc, s) => acc + s.individualCount,
    0,
  )}:${species.map((sp) => sp.catalogCode).join(',')}`;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

let dbState: PersistedCblsDatabase = createEmptyDb();
let persistChain: Promise<void> = Promise.resolve();

async function loadDatabaseFromDisk(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedCblsDatabase>;
    const nowIso = new Date().toISOString();
    const cleanSpecies = Array.isArray(parsed.species)
      ? parsed.species.map((sp) => sanitizeSpeciesRecord(sp, sp.updatedAt || nowIso))
      : [];
    const cleanSightings = Array.isArray(parsed.sightings)
      ? parsed.sightings
          .filter((si) => si.microhabitat !== 'Registro primario al catalogar la especie')
          .map((si) => sanitizeSightingEntry(si))
      : [];
    dbState = {
      version: 2,
      species: cleanSpecies,
      sightings: cleanSightings,
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
      changeLogs: Array.isArray(parsed.changeLogs) ? parsed.changeLogs : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : nowIso,
    };
  } catch {
    dbState = createEmptyDb();
    await persistDatabaseToDisk();
  }
}

function persistDatabaseToDisk(): Promise<void> {
  const snapshot = JSON.stringify(dbState, null, 2);
  persistChain = persistChain.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${DB_FILE}.tmp`;
    await fs.writeFile(tmpFile, snapshot, 'utf8');
    await fs.rename(tmpFile, DB_FILE);
  });
  return persistChain;
}

function buildChangeLogEntry(
  actorName: string,
  action: ChangeLogAction,
  target: string,
  details?: string,
): ChangeLogEntry {
  return {
    id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorName: actorName.trim() || 'Observador CBLS',
    action,
    target,
    details,
    timestamp: new Date().toISOString(),
  };
}

function getHeaderString(req: Request, key: string): string {
  const val = req.headers[key.toLowerCase()];
  if (Array.isArray(val)) return val[0] || '';
  return typeof val === 'string' ? val : '';
}

async function startServer() {
  await loadDatabaseFromDisk();

  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/cbls' });

  interface AliveSocket extends WebSocket {
    isAlive?: boolean;
  }

  const broadcast = (payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    });
  };

  wss.on('connection', (socket: AliveSocket) => {
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.send(
      JSON.stringify({
        type: 'state:init',
        state: dbState,
      }),
    );
  });

  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((client) => {
      const sock = client as AliveSocket;
      if (sock.isAlive === false) {
        sock.terminate();
        return;
      }
      sock.isAlive = false;
      sock.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  // Health check
  app.get('/api/cbls/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      updatedAt: dbState.updatedAt,
      speciesCount: dbState.species.length,
      sightingsCount: dbState.sightings.length,
      connectedClients: wss.clients.size,
    });
  });

  // Authoritative state fetch
  app.get('/api/cbls/state', (_req: Request, res: Response) => {
    res.json(dbState);
  });

  // Runtime Google Maps browser key configuration (if injected at container runtime)
  app.get('/api/cbls/maps-config', (_req: Request, res: Response) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_MAPS_API_KEY ||
      process.env.MAPS_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      '';
    res.setHeader('Cache-Control', 'no-store');
    res.json({ apiKey });
  });

  // Create or update a sample species (Requires Admin PIN 5531)
  app.post('/api/cbls/species', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.isAdmin) {
        res.status(403).json({
          error: 'Se requiere código de administrador autorizado para agregar o editar especies.',
        });
        return;
      }

      const incoming = req.body?.species as SpeciesRecord | undefined;
      if (!incoming || !incoming.scientificName?.trim() || !incoming.commonName?.trim()) {
        res.status(400).json({ error: 'Nombre científico y nombre común son requeridos.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const actorName =
        getHeaderString(req, 'x-cbls-actor') ||
        incoming.creatorName ||
        'Administrador CBLS';

      const cleanRecord = sanitizeSpeciesRecord(
        {
          ...incoming,
          creatorName: incoming.creatorName || actorName,
        },
        nowIso,
      );

      const exists = dbState.species.some((s) => s.id === cleanRecord.id);
      dbState.species = exists
        ? dbState.species.map((s) => (s.id === cleanRecord.id ? cleanRecord : s))
        : [cleanRecord, ...dbState.species];
      dbState.updatedAt = nowIso;

      const changeLog = buildChangeLogEntry(
        actorName,
        exists ? 'Editó especie' : 'Creó especie',
        `${cleanRecord.commonName} (${cleanRecord.catalogCode})`,
        'Especie de muestra en colección',
      );
      dbState.changeLogs = [changeLog, ...dbState.changeLogs].slice(0, 500);

      await persistDatabaseToDisk();

      broadcast({
        type: 'species:upserted',
        species: cleanRecord,
        changeLog,
        updatedAt: nowIso,
      });

      res.json({ ok: true, species: cleanRecord, changeLog });
    } catch (err) {
      console.error('Error en POST /api/cbls/species:', err);
      res.status(500).json({ error: 'Error interno al guardar la especie.' });
    }
  });

  // Delete a sample species and its sightings (Requires Admin PIN 5531)
  app.delete('/api/cbls/species/:id', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.isAdmin) {
        res.status(403).json({
          error: 'Se requiere código de administrador autorizado para eliminar especies.',
        });
        return;
      }

      const speciesId = req.params.id;
      const targetSp = dbState.species.find((s) => s.id === speciesId);
      const targetLabel = targetSp
        ? `${targetSp.commonName} (${targetSp.catalogCode})`
        : speciesId;

      dbState.species = dbState.species.filter((s) => s.id !== speciesId);
      dbState.sightings = dbState.sightings.filter((o) => o.speciesId !== speciesId);
      const nowIso = new Date().toISOString();
      dbState.updatedAt = nowIso;

      const actorName = getHeaderString(req, 'x-cbls-actor') || 'Administrador CBLS';
      const changeLog = buildChangeLogEntry(actorName, 'Eliminó especie', targetLabel);
      dbState.changeLogs = [changeLog, ...dbState.changeLogs].slice(0, 200);

      await persistDatabaseToDisk();

      broadcast({
        type: 'species:deleted',
        speciesId,
        changeLog,
        updatedAt: nowIso,
      });

      res.json({ ok: true, speciesId, changeLog });
    } catch (err) {
      console.error('Error en DELETE /api/cbls/species/:id:', err);
      res.status(500).json({ error: 'Error interno al eliminar la especie.' });
    }
  });

  // Register a real field sighting (Requires any valid CBLS code)
  app.post('/api/cbls/sightings', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.valid) {
        res.status(403).json({
          error: 'Se requiere un código de acceso autorizado para registrar avistamientos.',
        });
        return;
      }

      const incoming = req.body?.sighting as SightingEntry | undefined;
      if (!incoming || !incoming.speciesId) {
        res.status(400).json({ error: 'Falta identificar la especie del avistamiento.' });
        return;
      }

      const cleanSighting = sanitizeSightingEntry(incoming);
      const nowIso = new Date().toISOString();

      const exists = dbState.sightings.some((o) => o.id === cleanSighting.id);
      dbState.sightings = exists
        ? dbState.sightings.map((o) => (o.id === cleanSighting.id ? cleanSighting : o))
        : [cleanSighting, ...dbState.sightings];
      dbState.updatedAt = nowIso;

      const sp = dbState.species.find((s) => s.id === cleanSighting.speciesId);
      const actorName = getHeaderString(req, 'x-cbls-actor') || cleanSighting.observer;
      const methodLabel = cleanSighting.observationMethod || 'En persona';
      const changeLog = buildChangeLogEntry(
        actorName,
        'Registró avistamiento',
        sp ? `${sp.commonName} (${sp.catalogCode})` : 'Especie registrada',
        `${cleanSighting.individualCount} ind. · ${methodLabel} · ${cleanSighting.locality}`,
      );
      dbState.changeLogs = [changeLog, ...dbState.changeLogs].slice(0, 500);

      await persistDatabaseToDisk();

      broadcast({
        type: 'sighting:added',
        sighting: cleanSighting,
        changeLog,
        updatedAt: nowIso,
      });

      res.json({ ok: true, sighting: cleanSighting, changeLog });
    } catch (err) {
      console.error('Error en POST /api/cbls/sightings:', err);
      res.status(500).json({ error: 'Error interno al guardar el avistamiento.' });
    }
  });

  // Flush offline queued mutations & record a sync batch
  app.post('/api/cbls/sync', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.valid) {
        res.status(403).json({ error: 'Código de acceso no autorizado para sincronizar.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const pendingSpecies = Array.isArray(req.body?.species)
        ? (req.body.species as SpeciesRecord[])
        : [];
      const pendingSightings = Array.isArray(req.body?.sightings)
        ? (req.body.sightings as SightingEntry[])
        : [];

      let mergedCount = 0;

      // Only admin code can upsert species during sync
      if (auth.isAdmin && pendingSpecies.length > 0) {
        for (const sp of pendingSpecies) {
          if (!sp?.id || !sp.scientificName?.trim() || !sp.commonName?.trim()) continue;
          const clean = sanitizeSpeciesRecord(sp, sp.updatedAt || nowIso);
          const idx = dbState.species.findIndex((existing) => existing.id === clean.id);
          if (idx >= 0) {
            dbState.species[idx] = clean;
          } else {
            dbState.species.unshift(clean);
          }
          mergedCount += 1;
        }
      }

      if (pendingSightings.length > 0) {
        for (const si of pendingSightings) {
          if (!si?.id || !si.speciesId) continue;
          if (si.microhabitat === 'Registro primario al catalogar la especie') continue;
          const clean = sanitizeSightingEntry(si);
          if (!dbState.sightings.some((existing) => existing.id === clean.id)) {
            dbState.sightings.unshift(clean);
            mergedCount += 1;
          }
        }
      }

      const hash = computeChecksum(dbState.species, dbState.sightings);
      const actorName = getHeaderString(req, 'x-cbls-actor') || 'Dispositivo de campo';

      const logEntry: SyncBatchLog = {
        batchHash: hash,
        timestamp: new Date().toLocaleString('es-CR'),
        recordsSynced: mergedCount,
        deviceProfile: actorName,
      };
      dbState.syncLogs = [logEntry, ...dbState.syncLogs].slice(0, 100);
      dbState.updatedAt = nowIso;

      const changeLog = buildChangeLogEntry(
        actorName,
        'Sincronizó lote',
        `Lote #${hash}`,
        `${mergedCount} registros sincronizados`,
      );
      dbState.changeLogs = [changeLog, ...dbState.changeLogs].slice(0, 200);

      await persistDatabaseToDisk();

      broadcast({
        type: 'state:replaced',
        state: dbState,
        reason: 'sync',
      });

      res.json({ ok: true, state: dbState });
    } catch (err) {
      console.error('Error en POST /api/cbls/sync:', err);
      res.status(500).json({ error: 'Error interno durante la sincronización.' });
    }
  });

  // Import JSON backup across all devices (Requires Admin PIN 5531)
  app.post('/api/cbls/import', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.isAdmin) {
        res.status(403).json({
          error: 'Se requiere código de administrador autorizado para importar respaldos globales.',
        });
        return;
      }

      const { species: impSp, sightings: impSi, syncLogs: impSync, changeLogs: impChg } =
        req.body || {};
      if (!Array.isArray(impSp) || !Array.isArray(impSi)) {
        res.status(400).json({ error: 'Formato JSON inválido (species, sightings requeridos).' });
        return;
      }

      const nowIso = new Date().toISOString();
      const actorName = getHeaderString(req, 'x-cbls-actor') || 'Administrador CBLS';

      const cleanSpecies = (impSp as SpeciesRecord[]).map((sp) =>
        sanitizeSpeciesRecord(sp, sp.updatedAt || nowIso),
      );
      const cleanSightings = (impSi as SightingEntry[])
        .filter((si) => si.microhabitat !== 'Registro primario al catalogar la especie')
        .map((si) => sanitizeSightingEntry(si));

      const changeLog = buildChangeLogEntry(
        actorName,
        'Importó respaldo',
        `${cleanSpecies.length} especies · ${cleanSightings.length} avistamientos`,
      );

      dbState = {
        version: 2,
        species: cleanSpecies,
        sightings: cleanSightings,
        syncLogs: Array.isArray(impSync) ? impSync : [],
        changeLogs: [changeLog, ...(Array.isArray(impChg) ? impChg : [])].slice(0, 200),
        updatedAt: nowIso,
      };

      await persistDatabaseToDisk();

      broadcast({
        type: 'state:replaced',
        state: dbState,
        reason: 'import',
      });

      res.json({ ok: true, state: dbState });
    } catch (err) {
      console.error('Error en POST /api/cbls/import:', err);
      res.status(500).json({ error: 'Error interno al importar respaldo.' });
    }
  });

  // Reset database to 0 across all devices (Requires Admin PIN 5531)
  app.post('/api/cbls/reset', async (req: Request, res: Response) => {
    try {
      const headerCode = getHeaderString(req, 'x-cbls-code');
      const auth = checkAccessCode(headerCode);
      if (!auth.isAdmin) {
        res.status(403).json({
          error: 'Se requiere código de administrador autorizado para reiniciar la base de datos.',
        });
        return;
      }

      const actorName = getHeaderString(req, 'x-cbls-actor') || 'Administrador CBLS';
      const nowIso = new Date().toISOString();
      const changeLog = buildChangeLogEntry(
        actorName,
        'Reinició base',
        'Inventario restablecido a 0',
      );

      dbState = {
        version: 2,
        species: [],
        sightings: [],
        syncLogs: [],
        changeLogs: [changeLog],
        updatedAt: nowIso,
      };

      await persistDatabaseToDisk();

      broadcast({
        type: 'state:replaced',
        state: dbState,
        reason: 'reset',
      });

      res.json({ ok: true, state: dbState });
    } catch (err) {
      console.error('Error en POST /api/cbls/reset:', err);
      res.status(500).json({ error: 'Error interno al reiniciar la base.' });
    }
  });

  // Optional AI preliminary photo species identification (server-side Gemini only)
  let cachedGeminiClient: { key: string; client: GoogleGenAI } | null = null;
  const getSharedGeminiClient = (apiKey: string): GoogleGenAI => {
    if (cachedGeminiClient && cachedGeminiClient.key === apiKey) {
      return cachedGeminiClient.client;
    }
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 18000,
      },
    });
    cachedGeminiClient = { key: apiKey, client };
    return client;
  };

  const ENV_GEMINI_PRIORITY = [
    'GEMINI_API_KEY',
    'VITE_GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GENERATIVE_AI_API_KEY',
    'NEXT_PUBLIC_GEMINI_API_KEY',
    'API_KEY',
  ] as const;
  const GEMINI_PLACEHOLDERS = new Set([
    'MY_GEMINI_API_KEY',
    'YOUR_GEMINI_API_KEY',
    'YOUR_API_KEY',
    'TU_CLAVE_AQUI',
    'REPLACE_ME',
  ]);
  const cleanGeminiEnvValue = (raw: string | undefined): string =>
    (raw || '').trim().replace(/^["']+|["']+$/g, '').trim();

  const resolveExpressGeminiKey = (): {
    apiKey: string;
    source: string | null;
    isPlaceholder: boolean;
  } => {
    let placeholderMatch: {
      apiKey: string;
      source: string | null;
      isPlaceholder: boolean;
    } | null = null;
    for (const envName of ENV_GEMINI_PRIORITY) {
      const cleaned = cleanGeminiEnvValue(process.env[envName]);
      if (!cleaned) continue;
      if (GEMINI_PLACEHOLDERS.has(cleaned.toUpperCase())) {
        if (!placeholderMatch) {
          placeholderMatch = { apiKey: '', source: envName, isPlaceholder: true };
        }
        continue;
      }
      return { apiKey: cleaned, source: envName, isPlaceholder: false };
    }
    const prioritySet = new Set<string>(ENV_GEMINI_PRIORITY);
    for (const [rawKey, rawVal] of Object.entries(process.env)) {
      const normKey = rawKey.trim().toUpperCase();
      if (!prioritySet.has(normKey)) continue;
      const cleaned = cleanGeminiEnvValue(rawVal);
      if (!cleaned) continue;
      if (GEMINI_PLACEHOLDERS.has(cleaned.toUpperCase())) {
        if (!placeholderMatch) {
          placeholderMatch = { apiKey: '', source: rawKey.trim(), isPlaceholder: true };
        }
        continue;
      }
      return { apiKey: cleaned, source: rawKey.trim(), isPlaceholder: false };
    }
    return placeholderMatch ?? { apiKey: '', source: null, isPlaceholder: false };
  };

  const sanitizeGeminiErr = (raw: string, apiKey: string): string => {
    let msg = raw || '';
    if (apiKey) msg = msg.split(apiKey).join('[REDACTED]');
    return msg
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260);
  };

  app.options('/api/cbls/suggest-species', (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).end();
  });

  app.get('/api/cbls/suggest-species', (_req: Request, res: Response) => {
    const keyInfo = resolveExpressGeminiKey();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      configured: Boolean(keyInfo.apiKey),
      keySource: keyInfo.source,
      isPlaceholder: keyInfo.isPlaceholder,
      runtime: 'node',
    });
  });

  app.post('/api/cbls/suggest-species', async (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-store');

    const keyInfo = resolveExpressGeminiKey();
    if (!keyInfo.apiKey) {
      res.status(503).json({
        error: keyInfo.isPlaceholder
          ? `La variable ${keyInfo.source || 'GEMINI_API_KEY'} contiene un valor de ejemplo. Reemplázala con tu clave real de Gemini en el servidor.`
          : 'No se detectó GEMINI_API_KEY (ni VITE_GEMINI_API_KEY / GOOGLE_API_KEY) en el servidor. Puedes seleccionar la especie manualmente o guardar tu registro con normalidad.',
        diagnostic: {
          configured: false,
          keySource: keyInfo.source,
          isPlaceholder: keyInfo.isPlaceholder,
          runtime: 'node',
        },
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        catalog?: unknown;
        ambito?: unknown;
        regionHint?: unknown;
        taxonHint?: unknown;
        elevationM?: unknown;
      };

      const rawBase64 =
        typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const cleanedBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1).trim()
        : rawBase64;

      if (cleanedBase64.length < 100) {
        res.status(400).json({
          error: 'Adjunta una fotografía válida antes de solicitar la sugerencia.',
        });
        return;
      }

      if (cleanedBase64.length > 4_000_000) {
        res.status(413).json({
          error:
            'La fotografía supera el límite permitido para análisis rápido. Intenta con una foto más ligera.',
        });
        return;
      }

      const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
      const requestedMime =
        typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const mimeType = allowedMimeTypes.has(requestedMime)
        ? requestedMime
        : 'image/jpeg';

      interface CompactCatalogItem {
        id: string;
        commonName: string;
        scientificName: string;
        taxon: string;
        region: string;
      }

      const rawCatalog = Array.isArray(body.catalog) ? body.catalog : [];
      const catalog: CompactCatalogItem[] = [];
      for (const item of rawCatalog.slice(0, 1200)) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const id = typeof rec.id === 'string' ? rec.id.trim() : '';
        const commonName =
          typeof rec.commonName === 'string' ? rec.commonName.trim() : '';
        const scientificName =
          typeof rec.scientificName === 'string' ? rec.scientificName.trim() : '';
        if (!id || !commonName || !scientificName) continue;
        catalog.push({
          id,
          commonName,
          scientificName,
          taxon: typeof rec.taxon === 'string' ? rec.taxon.trim() : '',
          region: typeof rec.region === 'string' ? rec.region.trim() : '',
        });
      }

      if (catalog.length === 0) {
        res.status(400).json({
          error: 'El catálogo de especies está vacío; no hay fichas para comparar.',
        });
        return;
      }

      const ambito = body.ambito === 'externo' ? 'externo' : 'cbls';
      const regionHint =
        typeof body.regionHint === 'string' ? body.regionHint.trim() : '';
      const taxonHint =
        typeof body.taxonHint === 'string' ? body.taxonHint.trim() : '';
      const elevationM =
        typeof body.elevationM === 'number' && Number.isFinite(body.elevationM)
          ? Math.round(body.elevationM)
          : null;

      const normalizeText = (v: string) =>
        v
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim();

      const taxonHintNorm = normalizeText(taxonHint);
      const regionHintNorm = normalizeText(regionHint);

      const prioritizedCatalog = [...catalog].sort((a, b) => {
        const score = (sp: CompactCatalogItem) => {
          let s = 0;
          if (taxonHintNorm && normalizeText(sp.taxon) === taxonHintNorm) {
            s += 4;
          }
          const regNorm = normalizeText(sp.region);
          if (ambito === 'cbls') {
            if (regNorm.includes('cbls') || regNorm.includes('montan')) s += 2;
          } else if (regionHintNorm && regNorm.includes(regionHintNorm)) {
            s += 2;
          }
          return s;
        };
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return a.commonName.localeCompare(b.commonName, 'es');
      });

      const catalogLines = prioritizedCatalog
        .map((sp) => {
          const isCblsReg =
            ambito === 'cbls' &&
            (normalizeText(sp.region).includes('cbls') ||
              normalizeText(sp.region).includes('montan'));
          return isCblsReg
            ? `${sp.id}|${sp.commonName}|${sp.scientificName}|CBLS`
            : `${sp.id}|${sp.commonName}|${sp.scientificName}`;
        })
        .join('\n');

      const contextParts: string[] = [
        ambito === 'cbls'
          ? 'Ámbito: CBLS (Zona de los Santos, Costa Rica; prioriza especies marcadas CBLS si coinciden).'
          : `Ámbito: Costa Rica externa${regionHint ? ` (${regionHint})` : ''}.`,
      ];
      if (taxonHint) contextParts.push(`Grupo sugerido: ${taxonHint}.`);
      if (elevationM !== null && elevationM >= 0) {
        contextParts.push(`Altitud: ${elevationM} m.`);
      }

      const userPrompt =
        `${contextParts.join(' ')}\n` +
        'Identifica el organismo principal de la foto usando SOLO este catálogo (ID|Común|Científico). ' +
        'Máximo 3 candidatos ordenados por probabilidad; si no se distingue fauna/flora/hongos o no está en el catálogo, devuelve candidates:[] y observacion breve.\n' +
        catalogLines;

      const ai = getSharedGeminiClient(keyInfo.apiKey);

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          candidates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speciesId: { type: Type.STRING },
                nombreComun: { type: Type.STRING },
                nombreCientifico: { type: Type.STRING },
                confianza: {
                  type: Type.STRING,
                  enum: ['Alta', 'Media', 'Baja'],
                },
                rasgoClave: { type: Type.STRING },
              },
              required: [
                'speciesId',
                'nombreComun',
                'nombreCientifico',
                'confianza',
                'rasgoClave',
              ],
            },
          },
          observacion: { type: Type.STRING },
        },
        required: ['candidates'],
      };

      const systemInstruction =
        'Taxónomo asistente de apoyo previo para Bitácora CBLS (Costa Rica). ' +
        'Usa EXCLUSIVAMENTE speciesId del catálogo entregado. Devuelve máximo 3 candidatos ordenados por probabilidad. ' +
        'Confianza conservadora: Alta solo con rasgos muy nítidos; Media si hay similares; Baja si está borrosa o lejana. ' +
        'rasgoClave: 1 frase breve en español (<=120 caracteres) con rasgo diagnóstico o precaución de confusión.';

      const imageContents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanedBase64,
            },
          },
          { text: userPrompt },
        ],
      };

      const modelAttempts: Array<{
        model: string;
        run: () => ReturnType<typeof ai.models.generateContent>;
      }> = [
        {
          model: 'gemini-3.5-flash-lite',
          run: () =>
            ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: imageContents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            }),
        },
        {
          model: 'gemini-2.5-flash',
          run: () =>
            ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: imageContents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
                thinkingConfig: {
                  thinkingBudget: 0,
                },
              },
            }),
        },
        {
          model: 'gemini-2.5-flash-lite',
          run: () =>
            ai.models.generateContent({
              model: 'gemini-2.5-flash-lite',
              contents: imageContents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
              },
            }),
        },
        {
          model: 'gemini-4-hydrogen',
          run: () =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: imageContents,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema,
                thinkingConfig: {
                  thinkingLevel: ThinkingLevel.LOW,
                },
              },
            }),
        },
      ];

      let aiResponse = null;
      let lastError: unknown = null;
      for (let i = 0; i < modelAttempts.length; i++) {
        try {
          aiResponse = await modelAttempts[i].run();
          break;
        } catch (attemptErr) {
          lastError = attemptErr;
          const msg =
            attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
          const isModelOrAvailabilityError =
            msg.includes('404') ||
            msg.includes('NOT_FOUND') ||
            msg.includes('503') ||
            msg.includes('504') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('DEADLINE_EXCEEDED') ||
            msg.includes('not found') ||
            msg.includes('not supported');
          if (!isModelOrAvailabilityError || i === modelAttempts.length - 1) {
            throw attemptErr;
          }
        }
      }

      if (!aiResponse) {
        throw lastError ?? new Error('No se recibió respuesta de Gemini.');
      }

      const rawText = (aiResponse.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: {
        candidates?: Array<{
          speciesId?: string;
          nombreComun?: string;
          nombreCientifico?: string;
          confianza?: string;
          rasgoClave?: string;
        }>;
        observacion?: string;
      } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          candidates: [],
          observacion:
            'No se pudo interpretar la respuesta de identificación previa. Puedes seleccionar la especie manualmente.',
        };
      }

      const byId = new Map<string, CompactCatalogItem>();
      const bySci = new Map<string, CompactCatalogItem>();
      const byCommon = new Map<string, CompactCatalogItem>();
      for (const sp of catalog) {
        byId.set(sp.id, sp);
        bySci.set(normalizeText(sp.scientificName), sp);
        byCommon.set(normalizeText(sp.commonName), sp);
      }

      const seenIds = new Set<string>();
      const verifiedCandidates: Array<{
        speciesId: string;
        nombreComun: string;
        nombreCientifico: string;
        taxon: string;
        confianza: 'Alta' | 'Media' | 'Baja';
        rasgoClave: string;
      }> = [];

      const rawCandidates = Array.isArray(parsed.candidates)
        ? parsed.candidates
        : [];
      for (const cand of rawCandidates) {
        if (verifiedCandidates.length >= 3) break;
        if (!cand || typeof cand !== 'object') continue;
        const matched =
          (typeof cand.speciesId === 'string' && byId.get(cand.speciesId.trim())) ||
          (typeof cand.nombreCientifico === 'string' &&
            bySci.get(normalizeText(cand.nombreCientifico))) ||
          (typeof cand.nombreComun === 'string' &&
            byCommon.get(normalizeText(cand.nombreComun))) ||
          null;
        if (!matched || seenIds.has(matched.id)) continue;
        seenIds.add(matched.id);

        const rawConf =
          typeof cand.confianza === 'string' ? cand.confianza.trim().toLowerCase() : '';
        const confianza: 'Alta' | 'Media' | 'Baja' =
          rawConf === 'alta'
            ? 'Alta'
            : rawConf === 'baja'
              ? 'Baja'
              : 'Media';

        const rasgoClave =
          typeof cand.rasgoClave === 'string' && cand.rasgoClave.trim()
            ? cand.rasgoClave.trim().slice(0, 180)
            : 'Revisar rasgos diagnósticos con curaduría antes de confirmar.';

        verifiedCandidates.push({
          speciesId: matched.id,
          nombreComun: matched.commonName,
          nombreCientifico: matched.scientificName,
          taxon: matched.taxon,
          confianza,
          rasgoClave,
        });
      }

      const observacion =
        typeof parsed.observacion === 'string' && parsed.observacion.trim()
          ? parsed.observacion.trim().slice(0, 220)
          : verifiedCandidates.length === 0
            ? 'No se hallaron coincidencias claras con el catálogo en esta foto. Puedes buscar la especie manualmente o enviarla como "Por identificar".'
            : undefined;

      res.json({
        ok: true,
        candidates: verifiedCandidates,
        observacion,
      });
    } catch (err) {
      console.error('Error en POST /api/cbls/suggest-species:', err);
      const rawMsg = err instanceof Error ? err.message : String(err);
      const safeDetail = sanitizeGeminiErr(rawMsg, keyInfo.apiKey);

      if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'Se alcanzó el límite temporal de cuota en Gemini (429). Intenta de nuevo en unos momentos o guarda tu avistamiento manualmente.',
          detail: safeDetail,
          keySource: keyInfo.source,
        });
        return;
      }
      if (
        rawMsg.includes('401') ||
        rawMsg.includes('403') ||
        rawMsg.includes('API_KEY_INVALID') ||
        rawMsg.includes('PERMISSION_DENIED') ||
        rawMsg.includes('API key not valid')
      ) {
        res.status(502).json({
          error: `La clave leída desde ${keyInfo.source || 'el servidor'} fue rechazada por Gemini (401/403). Verifica que esté activa y sin restricciones incompatibles.`,
          detail: safeDetail,
          keySource: keyInfo.source,
        });
        return;
      }
      if (rawMsg.includes('404') || rawMsg.includes('NOT_FOUND')) {
        res.status(502).json({
          error:
            'El modelo de Gemini no estuvo disponible para esta clave (404). Puedes seleccionar la especie manualmente.',
          detail: safeDetail,
          keySource: keyInfo.source,
        });
        return;
      }
      if (
        rawMsg.includes('504') ||
        rawMsg.includes('DEADLINE_EXCEEDED') ||
        rawMsg.includes('AbortError') ||
        rawMsg.includes('Timeout') ||
        rawMsg.includes('ETIMEDOUT') ||
        rawMsg.includes('fetch failed')
      ) {
        res.status(504).json({
          error:
            'Error de red o tiempo de espera agotado al consultar Gemini desde el servidor. Intenta nuevamente o guarda el registro.',
          detail: safeDetail,
          keySource: keyInfo.source,
        });
        return;
      }
      res.status(500).json({
        error:
          'Error al consultar Gemini para analizar la fotografía. Puedes seleccionar la especie manualmente o guardar el registro.',
        detail: safeDetail,
        keySource: keyInfo.source,
      });
    }
  });

  // Ensure iOS Safari never serves stale Service Worker, HTML shell, manifest or version probe
  app.use((req: Request, res: Response, next) => {
    const p = req.path.toLowerCase();
    if (
      p === '/' ||
      p === '/index.html' ||
      p === '/sw.js' ||
      p === '/manifest.json' ||
      p === '/version.json'
    ) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  // Vite middleware in dev vs static dist/ in production
  let viteServer: { close: () => Promise<void> } | null = null;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath).toLowerCase();
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'manifest.json' ||
            base === 'version.json'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  wss.on('error', (err) => {
    console.error('WebSocket server error:', err);
  });

  httpServer.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bitácora CBLS server listening on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(heartbeatInterval);
    wss.close();
    httpServer.close(() => {
      if (viteServer) {
        void viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Bitácora CBLS server:', err);
  process.exit(1);
});
