import type {
  ActivityCycleOption,
  IucnCategory,
  RegionBiogeograficaCBLS,
  SpeciesRecord,
} from '../types/cbls';

interface CicadaOrInsectSeed {
  num: number;
  scientificName: string;
  commonName: string;
  orderFamily: string;
  regionBiogeografica: RegionBiogeograficaCBLS;
  iucn: IucnCategory;
  activityCycle: ActivityCycleOption;
  photoUrl: string;
  altitudinalRange: string;
  habitat: string;
  description: string;
  ethologyBehavior: string;
  reproductionNotes: string;
  curationNotes: string;
  hasCall: boolean;
  dominantFreqKhz?: number;
  pulsePattern?: 'flute' | 'pulse' | 'whistle' | 'chirp';
  bioacousticsNotes: string;
  references: string;
}

const UPDATED_AT_ISO = '2026-12-13T17:40:00.000Z';

const REF_CICADIDAE_CR =
  'Sanborn, A. F. (2014). Catalogue of the Cicadoidea (Hemiptera: Auchenorrhyncha). Academic Press. | Young, A. M. (1980–1984). Habitat and seasonality of Costa Rican cicadas (Homoptera: Cicadidae). | INBio / Museo Nacional de Costa Rica · Colección Nacional de Entomología.';

const REF_CHRYSINA_CR =
  'Hawks, D. C. (2001) & Solís, Á. (2003). Escarabajos joya (Scarabaeidae: Rutelinae: Chrysina) de Costa Rica · INBio / Museo Nacional de Costa Rica. | Morón, M. Á. (1990). The Beetles of the World: Rutelini. | GBIF / iNaturalist Costa Rica.';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildInsectRecord(seed: CicadaOrInsectSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  const bioacoustics: SpeciesRecord['bioacoustics'] = {
    hasCall: seed.hasCall,
    notes: seed.bioacousticsNotes,
    ...(typeof seed.dominantFreqKhz === 'number'
      ? { dominantFreqKhz: seed.dominantFreqKhz }
      : {}),
    ...(seed.pulsePattern ? { pulsePattern: seed.pulsePattern } : {}),
  };

  return {
    id: `sp-cbls-sp-${padded}-${slugifyScientific(seed.scientificName)}`,
    catalogCode: `CBLS-SP-${padded}`,
    scientificName: seed.scientificName,
    commonName: seed.commonName,
    taxon: 'Insectos',
    botanicalGroup: seed.orderFamily,
    iucn: seed.iucn,
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl: seed.photoUrl,
    photoTag: 'Vista general',
    bioacoustics,
    activityCycle: seed.activityCycle,
    regionBiogeografica: seed.regionBiogeografica,
    ecology: {
      chromaticsAnatomy: `${seed.description} Clasificación: ${seed.orderFamily}. Rango altitudinal habitual en Costa Rica: ${seed.altitudinalRange}.`,
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat: ${seed.habitat}.`,
      courtshipReproduction: seed.reproductionNotes,
      interIntraRelations: seed.curationNotes,
      confirmedReferences: `${seed.references} | IUCN / Referencia taxonómica (${seed.scientificName}, Categoría: ${seed.iucn}).`,
    },
    featuredNote: `${seed.orderFamily} · ${seed.regionBiogeografica} (${seed.altitudinalRange}). ${seed.habitat}.`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Catálogo Nacional CR · CBLS',
  };
}

const CICADAS_AND_ICONIC_INSECTS_SEEDS: CicadaOrInsectSeed[] = [
  {
    num: 559,
    scientificName: 'Quesada gigas',
    commonName: 'Chicharra grande / Chicharra de verano',
    orderFamily: 'Hemiptera · Cicadidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/43712580/medium.jpeg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Árboles de sombra en cafetales, bordes y bosques premontanos/montanos bajos',
    description:
      'Cigarra neotropical grande y robusta (cuerpo 4–5 cm, envergadura de hasta 11–13 cm), con pronoto y mesonoto verde oliváceo a pardo jaspeado con líneas negras finas, alas hialinas transparentes con venación verdosa a marrón y manchas ahumadas tenues en las venas transversales.',
    ethologyBehavior:
      'Frecuente en troncos y ramas altas de árboles de sombra (poró, guaba, laurel y árboles de borde) durante la estación seca y la transición a lluvias (febrero a mayo); se alimenta de savia del xilema y forma coros acústicos sincronizados al atardecer y en mañanas soleadas.',
    reproductionNotes:
      'Los machos atraen a las hembras mediante un canto sostenido y potente producido por sus timbales abdominales; las hembras depositan huevos en ramitas delgadas y las ninfas caen al suelo, donde viven subterráneas alimentándose de raíces durante varios años hasta emerger y dejar sus exuvias adheridas a los troncos.',
    curationNotes:
      'Nota de curaduría: una de las chicharras más emblemáticas de la estación seca en el Corredor Biológico Los Santos y cafetales con sombra. Distinguir de Zammara smaragdina (verde esmeralda brillante con manchas oscuras amplias en las alas) y de Fidicina mannifera (tórax más rechoncho y coloración pardo-ocrácea). Las exuvias vacías en troncos también son evidencia válida (tipo Muda / Restos) y el canto prolongado tipo silbido sirve para registro bioacústico.',
    hasCall: true,
    dominantFreqKhz: 4.5,
    pulsePattern: 'whistle',
    bioacousticsNotes:
      'Canto agudo, vibrante y prolongado similar a un silbido metálico continuo (~4–5 kHz), muy característico del final del verano en cafetales y bordes de bosque.',
    references: REF_CICADIDAE_CR,
  },
  {
    num: 560,
    scientificName: 'Fidicina mannifera',
    commonName: 'Chicharra de bosque húmedo',
    orderFamily: 'Hemiptera · Cicadidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/258908750/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat: 'Dosel y bordes de bosques húmedos',
    description:
      'Chicharra de tamaño mediano a grande y complexión ancha (cuerpo 3,5–4,5 cm, envergadura 9–11 cm), de coloración pardo castaño, ocre y oliva oscuro con marcas negras simétricas en el tórax, ojos prominentes y alas transparentes con base levemente teñida de ámbar o verde oscuro.',
    ethologyBehavior:
      'Arborícola de dosel y estratos medios en bosques húmedos y secundarios; su coloración críptica le permite mimetizarse sobre cortezas cubiertas de líquenes y musgo, donde succiona savia y emite coros intensos en horas cálidas y crepusculares.',
    reproductionNotes:
      'Ciclo de vida prolongado con ninfas subterráneas excavadoras asociadas a raíces de árboles del bosque húmedo; los adultos emergen estacionalmente para reproducirse, dejando exuvias pardo claras en troncos y hojas del sotobosque.',
    curationNotes:
      'Nota de curaduría: especie propia de tierras bajas y piedemonte húmedo en ambas vertientes de Costa Rica (útil también para registros de giras externas fuera del CBLS). Se separa de Quesada gigas por su cuerpo más corto y ancho, tonalidad más cálida/castaña y patrón acústico más pulsado. Fotografiar vista dorsal completa y detalle de venación alar.',
    hasCall: true,
    dominantFreqKhz: 5.2,
    pulsePattern: 'pulse',
    bioacousticsNotes:
      'Canto fuerte de pulsos metálicos acelerados emitido desde el dosel y troncos altos durante horas soleadas y al caer la tarde.',
    references: REF_CICADIDAE_CR,
  },
  {
    num: 561,
    scientificName: 'Chrysina chrysargyrea',
    commonName: 'Escarabajo joya plateado',
    orderFamily: 'Coleoptera · Scarabaeidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/524221695/medium.jpg',
    altitudinalRange: '1 200–2 600 m s. n. m.',
    habitat: 'Bosques nubosos y montanos húmedos',
    description:
      'Escarabajo rutelino inconfundible de talla mediana (24–30 mm), con élitros y pronoto de espectacular brillo metálico plateado-espejo (con reflejos ligeramente dorados o verdosos según el ángulo de la luz), patas violáceo-rojizas o cobrizas y superficie lisa y pulida.',
    ethologyBehavior:
      'Estrictamente nocturno en bosques nubosos y robledales húmedos de montaña (incluyendo la cordillera de Talamanca y sectores altos del CBLS); los adultos se alimentan de follaje tierno en el dosel y suelen ser atraídos a luces en noches húmedas y con neblina durante la época lluviosa.',
    reproductionNotes:
      'Las hembras ovipositan en troncos caídos en descomposición avanzada y madera muerta húmeda de robles y árboles montanos, donde las larvas saproxílicas completan su desarrollo contribuyendo al reciclaje de materia orgánica.',
    curationNotes:
      'Nota de curaduría: joya emblemática de los bosques nubosos de Costa Rica y especie de alto valor de conservación (vulnerable a recolección ilegal y pérdida de bosque montano). Distinguir de Chrysina resplendens (dorado puro sin tono plateado) y de Chrysina limbata / Chrysina optima mediante fotografía dorsal y ventral bien iluminada (sin flash directo que queme el reflejo) y registro de altitud exacta. Evitar divulgar coordenadas exactas en sitios con presión de colecta (activar protección de ubicación ~1 km cuando sea pertinente).',
    hasCall: false,
    bioacousticsNotes:
      'Sin vocalización; vuelo nocturno pesado con zumbido breve al acercarse a fuentes de luz o follaje.',
    references: REF_CHRYSINA_CR,
  },
];

export const CICADAS_AND_ICONIC_INSECTS_CATALOG: SpeciesRecord[] =
  CICADAS_AND_ICONIC_INSECTS_SEEDS.map(buildInsectRecord);
