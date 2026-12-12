import type {
  BrigadaCanton,
  BrigadistaProfile,
  SightingEntry,
  SpeciesRecord,
} from '../types/cbls';
import {
  AMBITO_REGISTRO_CBLS,
  resolverAmbitoRegistroCBLS,
} from './biogeographicRegion';

export type HabitatQuickFilterId =
  | 'todos'
  | 'quebrada'
  | 'cafetal'
  | 'robledal'
  | 'paramo';

export type EncounterQuickFilterId =
  | 'todos'
  | 'con_canto'
  | 'fauna'
  | 'flora_hongos'
  | 'invertebrados'
  | 'alerta';

export const HABITAT_QUICK_FILTERS: ReadonlyArray<{
  id: HabitatQuickFilterId;
  label: string;
  hint: string;
}> = [
  { id: 'todos', label: 'Todos los hábitats', hint: 'Catálogo completo' },
  { id: 'quebrada', label: 'Quebrada / Agua', hint: 'Riberas, charcas y cauces' },
  { id: 'cafetal', label: 'Cafetal / Borde', hint: 'Fincas, sombra y caminos' },
  { id: 'robledal', label: 'Robledal / Nuboso', hint: 'Bosque montano y neblina' },
  { id: 'paramo', label: 'Páramo / Altura', hint: 'Cumbres y turberas (>2 800 m)' },
];

export const ENCOUNTER_QUICK_FILTERS: ReadonlyArray<{
  id: EncounterQuickFilterId;
  label: string;
}> = [
  { id: 'todos', label: 'Cualquier encuentro' },
  { id: 'con_canto', label: 'Se escucha / Canto' },
  { id: 'fauna', label: 'Vertebrados' },
  { id: 'flora_hongos', label: 'Flora, musgos y hongos' },
  { id: 'invertebrados', label: 'Insectos y arácnidos' },
  { id: 'alerta', label: 'UICN o alerta' },
];

const HABITAT_KEYWORDS: Record<Exclude<HabitatQuickFilterId, 'todos'>, string[]> = {
  quebrada: [
    'quebrada',
    'río',
    'rio',
    'riber',
    'arroyo',
    'agua',
    'acuát',
    'acuat',
    'charca',
    'húmed',
    'humed',
    'cascada',
    'pantano',
    'humedal',
    'rana',
    'sapo',
    'salamandra',
    'nutria',
    'martín pescador',
    'garza',
    'trucha',
    'sphagnum',
    'musgo',
    'hepática',
  ],
  cafetal: [
    'cafetal',
    'café',
    'cafe',
    'borde',
    'potrero',
    'finca',
    'jardín',
    'jardin',
    'sombra',
    'cultivo',
    'camino',
    'urbano',
    'abierto',
    'premontano',
    'seto',
    'agro',
    'poliniz',
    'mariposa',
    'abeja',
    'colibrí',
    'colibri',
    'zorro',
    'ardilla',
  ],
  robledal: [
    'roble',
    'quercus',
    'nuboso',
    'montano',
    'dosel',
    'epífit',
    'epifit',
    'bromelia',
    'orquídea',
    'orquidea',
    'sotobosque',
    'bosque',
    'talamanca',
    'dota',
    'copey',
    'san gerardo',
    'quetzal',
    'puma',
    'danta',
    'tapir',
    'micorr',
    'tronco',
    'madera',
    'liquen',
    'musgo',
    'hongo',
  ],
  paramo: [
    'páramo',
    'paramo',
    'turbera',
    'altura',
    'subalpino',
    'cumbre',
    'cerro',
    '3000',
    '3100',
    '3200',
    '3300',
    '3400',
    '3500',
    'chusquea',
    'puya',
    'hypericum',
    'festuca',
    'sphagnum',
    'castilleja',
    'frío',
    'frio',
    'viento',
    'helada',
  ],
};

function buildSpeciesSearchCorpus(sp: SpeciesRecord): string {
  return [
    sp.commonName,
    sp.scientificName,
    sp.taxon,
    sp.botanicalGroup || '',
    sp.locality || '',
    sp.initialAbundanceNote || '',
    sp.bioacoustics.notes || '',
    sp.ecology.chromaticsAnatomy || '',
    sp.ecology.ethologyBehavior || '',
    sp.ecology.interIntraRelations || '',
    sp.ecology.confirmedReferences || '',
  ]
    .join(' ')
    .toLowerCase();
}

export function speciesMatchesHabitat(
  sp: SpeciesRecord,
  habitat: HabitatQuickFilterId,
): boolean {
  if (habitat === 'todos') return true;
  const corpus = buildSpeciesSearchCorpus(sp);

  // Taxon-level ecological priors for Los Santos
  if (habitat === 'quebrada' && sp.taxon === 'Anfibios') return true;
  if (
    habitat === 'robledal' &&
    (sp.taxon === 'Hongos' || sp.holdridgeZone === 'bp-M' || sp.holdridgeZone === 'bp-MB')
  ) {
    return true;
  }
  if (habitat === 'paramo' && sp.holdridgeZone === 'pp-SA') return true;
  if (habitat === 'cafetal' && sp.holdridgeZone === 'bmh-P') return true;

  return HABITAT_KEYWORDS[habitat].some((kw) => corpus.includes(kw));
}

export function speciesMatchesEncounter(
  sp: SpeciesRecord,
  encounter: EncounterQuickFilterId,
): boolean {
  switch (encounter) {
    case 'todos':
      return true;
    case 'con_canto':
      return Boolean(
        sp.bioacoustics.hasCall ||
          sp.bioacoustics.audioUrl ||
          sp.taxon === 'Aves' ||
          sp.taxon === 'Anfibios',
      );
    case 'fauna':
      return (
        sp.taxon === 'Mamíferos' ||
        sp.taxon === 'Aves' ||
        sp.taxon === 'Reptiles' ||
        sp.taxon === 'Anfibios'
      );
    case 'flora_hongos':
      return sp.taxon === 'Plantas' || sp.taxon === 'Hongos';
    case 'invertebrados':
      return (
        sp.taxon === 'Insectos' ||
        sp.taxon === 'Arácnidos' ||
        sp.taxon === 'Crustáceos' ||
        sp.taxon === 'Moluscos'
      );
    case 'alerta':
      return ['CR', 'EN', 'VU'].includes(sp.iucn) || Boolean(sp.medicalAlert);
  }
}

/**
 * Extracts a concise, plain-language "Dato clave / Rol ecológico" for non-expert identification.
 */
export function getSpeciesQuickRole(sp: SpeciesRecord): string {
  const candidates = [
    sp.ecology.interIntraRelations,
    sp.initialAbundanceNote,
    sp.ecology.ethologyBehavior,
    sp.ecology.chromaticsAnatomy,
  ];

  for (const raw of candidates) {
    const clean = (raw || '').replace(/\s+/g, ' ').trim();
    if (clean.length >= 18) {
      const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
      if (firstSentence.length <= 135) return firstSentence;
      return `${firstSentence.slice(0, 132).trimEnd()}…`;
    }
  }

  switch (sp.taxon) {
    case 'Aves':
      return 'Ave residente o migratoria de montaña; dispersa semillas y regula insectos del corredor.';
    case 'Mamíferos':
      return 'Mamífero indicador de conectividad entre parches de bosque y zonas de amortiguamiento.';
    case 'Anfibios':
      return 'Bioindicador sensible a la pureza del agua, humedad del sotobosque y salud de quebradas.';
    case 'Reptiles':
      return 'Regulador natural de poblaciones de insectos y pequeños vertebrados en bordes y claros.';
    case 'Insectos':
      return 'Polinizador o reciclador clave en cafetales bajo sombra, bordes y bosques del CBLS.';
    case 'Arácnidos':
      return 'Controlador biológico natural de insectos en sotobosque, hojarasca y fincas arboladas.';
    case 'Crustáceos':
      return 'Crustáceo bioindicador de ríos, manglares o ecosistemas costeros; recicla materia orgánica y sostiene redes tróficas acuáticas.';
    case 'Moluscos':
      return 'Molusco costero, intermareal o de manglar; filtra agua, recicla nutrientes y sirve como bioindicador marino-costero.';
    case 'Hongos':
      return 'Descomponedor o simbionte micorrícico esencial para reciclar nutrientes del suelo montano.';
    case 'Plantas':
      return 'Flora nativa que aporta cobertura, retención de agua, refugio y alimento a la fauna.';
    default:
      return 'Especie registrada en el inventario biológico del Corredor Biológico Los Santos.';
  }
}

export interface ElevationAmplitudeDisplay {
  hasData: boolean;
  isSinglePoint: boolean;
  mainText: string;
  unitText: string;
  compactText: string;
  helperText: string;
}

export function formatElevationAmplitude(
  sightings: SightingEntry[],
): ElevationAmplitudeDisplay {
  const elevations = sightings
    .map((s) => Number(s.elevationM))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (elevations.length === 0) {
    return {
      hasData: false,
      isSinglePoint: false,
      mainText: 'Sin rango aún',
      unitText: '',
      compactText: 'Sin rango aún',
      helperText: 'Registra avistamientos con altitud en campo para ver el gradiente',
    };
  }

  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  const minFmt = min.toLocaleString('es-CR');
  const maxFmt = max.toLocaleString('es-CR');

  if (min === max) {
    return {
      hasData: true,
      isSinglePoint: true,
      mainText: minFmt,
      unitText: 'm s.n.m.',
      compactText: `${minFmt} m s.n.m. (dato único)`,
      helperText: 'Dato único registrado · Suma otro punto a distinta altura para ver amplitud',
    };
  }

  const spanFmt = (max - min).toLocaleString('es-CR');
  return {
    hasData: true,
    isSinglePoint: false,
    mainText: `${minFmt}–${maxFmt}`,
    unitText: 'm s.n.m.',
    compactText: `${minFmt}–${maxFmt} m s.n.m.`,
    helperText: `Amplitud de ${spanFmt} m en el gradiente de Los Santos`,
  };
}

export interface BrigadeWeeklyBreakdown {
  brigada: BrigadaCanton;
  label: string;
  currentCount: number;
  targetCount: number;
  progressPct: number;
  completed: boolean;
  activeBrigadistas: number;
  individualsCount: number;
}

export interface BrigadeChallengeSummary {
  title: string;
  periodLabel: string;
  currentCount: number;
  targetCount: number;
  progressPct: number;
  completed: boolean;
  activeBrigadistas: number;
  cantonsCovered: string[];
  encouragement: string;
  brigades: BrigadeWeeklyBreakdown[];
}

const WEEKLY_CHALLENGE_BRIGADES: readonly BrigadaCanton[] = [
  'Dota',
  'León Cortés',
  'Tarrazú',
];

function isTerritorialBrigada(value: unknown): value is BrigadaCanton {
  return value === 'Dota' || value === 'León Cortés' || value === 'Tarrazú';
}

function normalizeObserverKey(name: string | undefined | null): string {
  return (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function resolveSightingBrigada(
  sighting: SightingEntry,
  profileBrigadaByObserver: Map<string, BrigadaCanton>,
): BrigadaCanton | null {
  const obsKey = normalizeObserverKey(sighting.observer);
  if (obsKey) {
    const profileBrigada = profileBrigadaByObserver.get(obsKey);
    if (profileBrigada) return profileBrigada;
  }

  if (isTerritorialBrigada(sighting.brigadaUsuario)) {
    return sighting.brigadaUsuario;
  }

  if (sighting.canton === 'Dota') return 'Dota';
  if (sighting.canton === 'Tarrazú') return 'Tarrazú';
  if (sighting.canton === 'León Cortés Castro') return 'León Cortés';

  return null;
}

export function computeBrigadeChallenge(
  sightings: SightingEntry[],
  brigadistas: BrigadistaProfile[] = [],
): BrigadeChallengeSummary {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const recentSightings = sightings.filter((s) => {
    if (s.estadoValidacion !== 'verificado') return false;
    if (resolverAmbitoRegistroCBLS(s) !== AMBITO_REGISTRO_CBLS.CBLS) return false;
    const parsed = Date.parse(s.fechaValidacion || s.createdAt || s.observedDate || '');
    if (!Number.isFinite(parsed)) return false;
    return now - parsed <= sevenDaysMs;
  });

  const currentCount = recentSightings.length;
  const targetCount = currentCount >= 30 ? 50 : currentCount >= 15 ? 30 : 15;
  const progressPct = Math.min(
    100,
    Math.round((currentCount / Math.max(1, targetCount)) * 100),
  );

  const observers = new Set(
    recentSightings.map((s) => normalizeObserverKey(s.observer)).filter(Boolean),
  );
  const cantons = Array.from(
    new Set(
      recentSightings
        .map((s) => s.canton)
        .filter((c): c is NonNullable<SightingEntry['canton']> => Boolean(c)),
    ),
  );

  const profileBrigadaByObserver = new Map<string, BrigadaCanton>();
  brigadistas.forEach((profile) => {
    if (profile.estadoAprobacion === 'eliminado') return;
    if (!isTerritorialBrigada(profile.brigada)) return;
    const key = normalizeObserverKey(profile.nombre);
    if (key) {
      profileBrigadaByObserver.set(key, profile.brigada);
    }
  });

  const brigadeBuckets = new Map<
    BrigadaCanton,
    { count: number; individuals: number; observers: Set<string> }
  >(
    WEEKLY_CHALLENGE_BRIGADES.map((brigada) => [
      brigada,
      { count: 0, individuals: 0, observers: new Set<string>() },
    ]),
  );

  recentSightings.forEach((s) => {
    const resolved = resolveSightingBrigada(s, profileBrigadaByObserver);
    if (!resolved) return;
    const bucket = brigadeBuckets.get(resolved);
    if (!bucket) return;
    bucket.count += 1;
    bucket.individuals += Math.max(1, Number(s.individualCount) || 1);
    const obsKey = normalizeObserverKey(s.observer);
    if (obsKey) bucket.observers.add(obsKey);
  });

  const brigades: BrigadeWeeklyBreakdown[] = WEEKLY_CHALLENGE_BRIGADES.map(
    (brigada) => {
      const bucket = brigadeBuckets.get(brigada)!;
      const bCount = bucket.count;
      const bTarget = bCount > 10 ? 20 : bCount > 5 ? 10 : 5;
      const bProgressPct = Math.min(
        100,
        Math.round((bCount / Math.max(1, bTarget)) * 100),
      );
      return {
        brigada,
        label: `Brigada ${brigada}`,
        currentCount: bCount,
        targetCount: bTarget,
        progressPct: bProgressPct,
        completed: bCount >= bTarget,
        activeBrigadistas: bucket.observers.size,
        individualsCount: bucket.individuals,
      };
    },
  );

  const remaining = Math.max(0, targetCount - currentCount);
  const completed = currentCount >= targetCount;

  const encouragement =
    currentCount === 0
      ? `Inicia la semana: faltan ${targetCount} avistamientos colectivos para cumplir la meta.`
      : completed
        ? '¡Meta semanal superada! Cada nuevo registro fortalece el monitoreo del corredor.'
        : `Falta${remaining === 1 ? '' : 'n'} ${remaining} avistamiento${remaining === 1 ? '' : 's'} esta semana para completar el reto colectivo.`;

  return {
    title: 'Reto semanal de la Brigada CBLS',
    periodLabel: 'Últimos 7 días',
    currentCount,
    targetCount,
    progressPct,
    completed,
    activeBrigadistas: observers.size,
    cantonsCovered: cantons,
    encouragement,
    brigades,
  };
}
