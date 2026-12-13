import type {
  ActivityCycleOption,
  IucnCategory,
  RegionBiogeograficaCBLS,
  SpeciesRecord,
} from '../types/cbls';

interface FreshwaterCrustaceanSeed {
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
  bioacousticsNotes: string;
  references: string;
}

const UPDATED_AT_ISO = '2026-12-13T18:30:00.000Z';

const REF_CRUST_CR =
  'Magalhães, C., Wehrtmann, I. S., Lara, L. R. & Mantelatto, F. L. (2015). Taxonomy of freshwater crabs (Pseudothelphusidae) of Costa Rica. | Wehrtmann, I. S. & Echeverría-Sáenz, S. / CIMAR-UCR · Crustáceos decápodos dulceacuícolas de Costa Rica. | Holthuis, L. B. (1952) & Chace, F. A. / IUCN Red List.';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildCrustaceanRecord(seed: FreshwaterCrustaceanSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  return {
    id: `sp-cbls-cr-${padded}-${slugifyScientific(seed.scientificName)}`,
    catalogCode: `CBLS-CR-${padded}`,
    scientificName: seed.scientificName,
    commonName: seed.commonName,
    taxon: 'Crustáceos',
    botanicalGroup: seed.orderFamily,
    iucn: seed.iucn,
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl: seed.photoUrl,
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: false,
      notes: seed.bioacousticsNotes,
    },
    activityCycle: seed.activityCycle,
    regionBiogeografica: seed.regionBiogeografica,
    ecology: {
      chromaticsAnatomy: `${seed.description} Clasificación: ${seed.orderFamily}. Rango altitudinal habitual en Costa Rica: ${seed.altitudinalRange}.`,
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat: ${seed.habitat}.`,
      courtshipReproduction: seed.reproductionNotes,
      interIntraRelations: seed.curationNotes,
      confirmedReferences: `${seed.references} | IUCN Red List (${seed.scientificName}, Categoría: ${seed.iucn}).`,
    },
    featuredNote: `${seed.orderFamily} · ${seed.regionBiogeografica} (${seed.altitudinalRange}). ${seed.habitat}.`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Catálogo Nacional CR · CBLS',
  };
}

const FRESHWATER_CRUSTACEAN_SEEDS: FreshwaterCrustaceanSeed[] = [
  {
    num: 16,
    scientificName: 'Potamocarcinus magnus',
    commonName: 'Cangrejo de río grande',
    orderFamily: 'Decapoda · Pseudothelphusidae',
    regionBiogeografica: 'Dulceacuícola',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/189730876/medium.jpg',
    altitudinalRange: '50–1 400 m s. n. m.',
    habitat:
      'Ríos y quebradas de corriente moderada, pozas sombreadas y bordes pedregosos con raíces ribereñas',
    description:
      'Uno de los cangrejos dulceacuícolas más grandes de Centroamérica (caparazón ancho de hasta 9–10 cm), de coloración pardo olivácea a marrón oscuro, bordes anterolaterales dentados con dientes prominentes y quelas (pinzas) robustas, levemente asimétricas y con tubérculos.',
    ethologyBehavior:
      'De hábitos principalmente nocturnos y crepusculares; permanece refugiado durante el día bajo piedras grandes o en galerías excavadas en taludes húmedos junto al cauce y sale a forrajear detritos vegetales, macroinvertebrados y carroña.',
    reproductionNotes:
      'Desarrollo directo sin fase larval marina; la hembra incuba huevos grandes bajo el abdomen y transporta a los juveniles recién eclosionados hasta que se independizan en las orillas.',
    curationNotes:
      'Nota de curaduría: distinguir de Ptychophallus spp. por su talla marcadamente mayor, caparazón más plano y dientes anterolaterales prominentes. Excelente bioindicador de conectividad fluvial y calidad de agua; sensible a agroquímicos y sedimentación.',
    bioacousticsNotes:
      'Sin vocalización; al sentirse amenazado adopta postura defensiva abriendo las quelas.',
    references: REF_CRUST_CR,
  },
  {
    num: 17,
    scientificName: 'Ptychophallus spp.',
    commonName: 'Cangrejo de quebrada de montaña',
    orderFamily: 'Decapoda · Pseudothelphusidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Crepuscular/Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/15856110/medium.jpg',
    altitudinalRange: '800–2 200 m s. n. m.',
    habitat:
      'Quebradas limpias, nacientes y arroyos boscosos de altura y transición en el CBLS',
    description:
      'Género neotropical de cangrejos de quebrada de talla pequeña a mediana (caparazón ovalado de 2,5–5,5 cm), coloración marrón oscuro, rojiza o negruzca, bordes anterolaterales finamente aserrados y patas caminadoras adaptadas a sustratos rocosos y hojarasca sumergida.',
    ethologyBehavior:
      'Semiterrestre y bentónico en quebradas de montaña con agua fría y oxigenada; durante lluvias o al anochecer suele desplazarse por rocas musgosas, hojarasca húmeda y bordes de bosque ripario a pocos metros del agua.',
    reproductionNotes:
      'Ciclo 100 % dulceacuícola con desarrollo directo; las hembras portan huevos grandes y pocos juveniles bajo el pleon en nacientes y microhábitats protegidos contra crecidas.',
    curationNotes:
      'Nota de curaduría: en el Corredor Biológico Los Santos y la vertiente de Talamanca coexisten varias especies del género (como P. tristani, P. costaricensis o P. tumimanus) cuya separación definitiva requiere revisión taxonómica del primer gonópodo masculino. Registrar a nivel de género Ptychophallus spp. con foto dorsal, ventral y altitud exacta. Bioindicador clave de nacientes sanas en el CBLS.',
    bioacousticsNotes:
      'Sin vocalización; desplazamientos discretos sobre hojarasca húmeda y guijarros.',
    references: REF_CRUST_CR,
  },
  {
    num: 18,
    scientificName: 'Macrobrachium heterochirus',
    commonName: 'Camarón de río de montaña',
    orderFamily: 'Decapoda · Palaemonidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/478060623/medium.jpeg',
    altitudinalRange: '100–1 650 m s. n. m.',
    habitat:
      'Quebradas y ríos de montaña con agua oxigenada, corrientes rápidas y refugios bajo rocas',
    description:
      'Camarón dulceacuícola mediano a grande (hasta 13–15 cm de longitud total) de cuerpo pardo verdoso o amarillento con bandas transversales oscuras en el abdomen, rostro corto y curvo, y segundo par de pereiópodos (pinzas) largos, robustos y desiguales cubiertos de espinas finas.',
    ethologyBehavior:
      'Bentónico, territorial y predominantemente nocturno; habita rápidos y pozas bien oxigenadas en cuencas montanas y premontanas donde depreda larvas de insectos acuáticos y aprovecha materia orgánica del fondo.',
    reproductionNotes:
      'Especie anfídroma: los adultos viven y se reproducen en ríos y quebradas de montaña, las larvas derivan hacia zonas estuarinas para desarrollarse y los juveniles migran río arriba sorteando cascadas y rápidos.',
    curationNotes:
      'Nota de curaduría: se diferencia de M. carcinus y M. americanum por su rostro proporcionalmente más corto, bandas abdominales contrastantes y fuerte preferencia por aguas rápidas y frescas de montaña. Su presencia confirma conectividad hídrica intacta sin barreras impermeables entre la montaña y la costa.',
    bioacousticsNotes:
      'Sin vocalización; puede producir chasquidos tenues al retraer la cola en escape rápido.',
    references: REF_CRUST_CR,
  },
  {
    num: 19,
    scientificName: 'Atya scabra',
    commonName: 'Camarón chacalín / Filtrador de rápidos',
    orderFamily: 'Decapoda · Atyidae',
    regionBiogeografica: 'Dulceacuícola',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/25702625/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Zonas pedregosas, cascadas bajas y rápidos de ríos y quebradas de corriente fuerte',
    description:
      'Camarón dulceacuícola robusto (hasta 9–10 cm) de coloración pardo oscura, olivácea o negruzca (a veces con franja dorsal más clara), tercer par de patas muy grueso y espinoso para anclarse a la corriente, y primeros dos pares de quelas modificados en abanicos de setas plumosas.',
    ethologyBehavior:
      'Filtrador especializado de aguas rápidas y oxigenadas: se aferra a rocas sumergidas frente a la corriente y despliega sus abanicos setosos para capturar microalgas, detritos finos y seston; también raspa biopelículas del sustrato en aguas más calmas.',
    reproductionNotes:
      'Especie anfídroma dependiente de la conectividad río-estuario; las hembras liberan numerosos huevos pequeños cuyas larvas requieren agua salobre antes de remontar los cauces dulceacuícolas como postlarvas.',
    curationNotes:
      'Nota de curaduría: inconfundible frente a Macrobrachium spp. por carecer de grandes pinzas prensiles y presentar abanicos filtradores en las patas anteriores más un tercer par de patas muy engrosado. Indicador estricto de corrientes limpias, bien oxigenadas y libres de contaminación orgánica.',
    bioacousticsNotes:
      'Sin vocalización; actividad exclusivamente acuática en sustratos de rápidos.',
    references: REF_CRUST_CR,
  },
];

export const FRESHWATER_CRUSTACEANS_CBLS_CATALOG: SpeciesRecord[] =
  FRESHWATER_CRUSTACEAN_SEEDS.map(buildCrustaceanRecord);
