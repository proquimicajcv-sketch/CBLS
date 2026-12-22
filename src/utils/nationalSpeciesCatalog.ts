import type {
  ActivityCycleOption,
  EstatusMigratorioCBLS,
  IucnCategory,
  RegionBiogeograficaCBLS,
  SpeciesRecord,
  TaxonGroup,
} from '../types/cbls';

interface NationalSpeciesSeed {
  num: number;
  scientificName: string;
  commonName: string;
  taxon: Extract<
    TaxonGroup,
    'Reptiles' | 'Anfibios' | 'Mamíferos' | 'Aves' | 'Insectos' | 'Arácnidos'
  >;
  orderFamily: string;
  regionBiogeografica: RegionBiogeograficaCBLS;
  iucn: IucnCategory;
  medicalAlert: boolean;
  activityCycle: ActivityCycleOption;
  estatusMigratorio?: EstatusMigratorioCBLS;
  photoUrl: string;
  altitudinalRange: string;
  habitat: string;
  description: string;
  ethologyBehavior: string;
  reproductionNotes: string;
  safetyCurationNotes: string;
  bioacousticsNotes: string;
  featuredNote: string;
  references: string;
  fotoCredito?: string;
  fotoLicencia?: string;
  fotoFuenteUrl?: string;
}

const UPDATED_AT_ISO = '2026-12-06T03:00:00.000Z';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildNationalSpeciesRecord(seed: NationalSpeciesSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  const record: SpeciesRecord = {
    id: `sp-cbls-${padded}-${slugifyScientific(seed.scientificName)}`,
    catalogCode: `CBLS-SP-${padded}`,
    scientificName: seed.scientificName,
    commonName: seed.commonName,
    taxon: seed.taxon,
    botanicalGroup: seed.orderFamily,
    iucn: seed.iucn,
    medicalAlert: seed.medicalAlert,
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
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat principal: ${seed.habitat} Región biogeográfica principal: ${seed.regionBiogeografica}.`,
      courtshipReproduction: seed.reproductionNotes,
      interIntraRelations: seed.safetyCurationNotes,
      confirmedReferences: `${seed.references} | IUCN Red List (${seed.scientificName}, Categoría: ${seed.iucn}). | Curaduría Nacional · Bitácora CBLS (${seed.regionBiogeografica}).`,
    },
    featuredNote: `${seed.orderFamily} · ${seed.regionBiogeografica} (${seed.altitudinalRange}). ${seed.featuredNote}`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Curaduría CBLS',
  };

  if (seed.estatusMigratorio) {
    record.estatusMigratorio = seed.estatusMigratorio;
  }
  if (seed.fotoCredito) {
    record.fotoCredito = seed.fotoCredito;
  }
  if (seed.fotoLicencia) {
    record.fotoLicencia = seed.fotoLicencia;
  }
  if (seed.fotoFuenteUrl) {
    record.fotoFuenteUrl = seed.fotoFuenteUrl;
  }

  return record;
}

const REF_HERP =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica: A Herpetofauna between Two Continents, between Two Seas. University of Chicago Press. | Solórzano, A. (2022). Serpientes de Costa Rica (2.ª ed.).';
const REF_AMPH =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica. University of Chicago Press. | Kubicki, B. (2007). Glass Frogs & Amphibians of Costa Rica / AmphibiaWeb.';
const REF_MAMM =
  'Reid, F. A. (2009). A Field Guide to the Mammals of Central America and Southeast Mexico (2nd ed.). Oxford University Press. | Wainwright, M. (2007). The Mammals of Costa Rica: A Natural History and Field Guide. Cornell University Press.';
const REF_BIRDS =
  'Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical.';
const REF_ARACH =
  'Víquez, C. (1999). Escorpiones y arañas de Costa Rica / INBio. | Valerio, C. E. (1980–1982). Arañas terafósidas de Costa Rica (Araneae: Theraphosidae). Revista de Biología Tropical. | World Spider Catalog.';
const REF_INSECT =
  'DeVries, P. J. (1987). The Butterflies of Costa Rica and Their Natural History. Princeton University Press. | Solís, A. & INBio / Museo Nacional de Costa Rica. Escarabajos, lepidópteros e himenópteros de Costa Rica.';

const NATIONAL_SPECIES_SEEDS: NationalSpeciesSeed[] = [
  // =========================================================================
  // REPTILES — SERPIENTES (12 nuevas · CBLS-SP-330 a CBLS-SP-341)
  // =========================================================================
  {
    num: 330,
    scientificName: 'Lachesis stenophrys',
    commonName: 'Matabuey / Cascabel muda',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/111998070/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Bosques primarios muy húmedos y lluviosos de tierras bajas y piedemonte de la vertiente Caribe y Llanuras del Norte.',
    description:
      'La víbora venenosa más grande de Centroamérica (hasta 3,3 m). Dorso pardo rosado a ocre con rombos dorsales negruzcos bien definidos, escamas fuertemente quilladas de aspecto granuloso y espina terminal en la cola.',
    ethologyBehavior:
      'Terrestre, nocturna y de emboscada en el sotobosque intacto, frecuentemente cerca de madrigueras de roedores y troncos caídos.',
    reproductionNotes:
      'Único género de vipéridos ovíparos en América; la hembra deposita 8–16 huevos en madrigueras subterráneas y permanece custodiando la puesta.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno hemotóxico y neurotóxico de gran volumen; requiere suero antiofídico polivalente ICP). Especie estrictamente restringida al Caribe y norte; cualquier reporte en Los Santos exige verificación fotográfica y geográfica estricta.',
    bioacousticsNotes:
      'Sin vocalización; puede vibrar la cola contra la hojarasca seca produciendo un sonido sordo al sentirse amenazada.',
    featuredNote:
      'Vipérido gigante ovíparo de bosque primario caribeño; importancia médica alta.',
    references: REF_HERP,
  },
  {
    num: 331,
    scientificName: 'Lachesis melanocephala',
    commonName: 'Matabuey del Pacífico Sur / Plato negro',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/456370139/medium.jpeg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosques lluviosos primarios y maduros de la Península de Osa, Golfo Dulce, Fila Costeña y Pacífico Sur.',
    description:
      'Vipérido terrestre de gran tamaño (1,8–2,5 m) endémico del Pacífico Sur de Costa Rica y extremo oeste de Panamá; inconfundible por su cabeza completamente negra brillante contrastando con cuerpo ocre-amarillento y triángulos dorsales negros.',
    ethologyBehavior:
      'Nocturna, sigilosa y terrestre; se embosca en la hojarasca de bosques poco intervenidos para cazar roedores grandes y marsupiales.',
    reproductionNotes:
      'Ovípara; pone entre 8 y 14 huevos bajo troncos o cuevas húmedas y la hembra resguarda la nidada hasta la eclosión.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno potente de gran volumen; protocolo de emergencia con suero polivalente ICP). Distribución muy localizada en Pacífico Sur/Osa; requiere verificación curatorial estricta si se registra cerca de zonas montanas.',
    bioacousticsNotes:
      'No vocaliza; al sentirse acorralada vibra rápidamente el extremo de la cola.',
    featuredNote:
      'Endémica regional del Pacífico Sur y Osa con cabeza negra inconfundible; alta peligrosidad médica.',
    references: REF_HERP,
  },
  {
    num: 332,
    scientificName: 'Bothriechis supraciliaris',
    commonName: 'Víbora de pestañas de Coto Brus',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/47827604/medium.jpeg',
    altitudinalRange: '800–1 700 m s. n. m.',
    habitat:
      'Bosques nubosos y premontanos húmedos de la vertiente pacífica sur (Coto Brus, San Vito y estribaciones del sur de Talamanca).',
    description:
      'Vipérido arborícola de tamaño pequeño a mediano (45–65 cm) con escamas supraoculares proyectadas a modo de «pestañas» y coloración muy variable (verde oliva, amarillo ocre, grisáceo o pardo) con manchas o bandas dorsales oscuras distintivas.',
    ethologyBehavior:
      'Arborícola y crepuscular/nocturna; utiliza la cola prensil para sujetarse en ramas bajas, helechos arborescentes y cafetales de sombra colindantes con bosque.',
    reproductionNotes:
      'Vivípara; pare camadas de 6 a 14 crías completamente independientes durante la estación lluviosa.',
    safetyCurationNotes:
      'PELIGROSIDAD MÉDICA (veneno hemotóxico; manipular jamás). Muy similar a Bothriechis schlegelii; distinguir por patrón de manchas dorsales y procedencia geográfica del Pacífico Sur en curaduría.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Víbora arborícola endémica de Costa Rica (Coto Brus / Pacífico Sur); requiere revisión curatorial cuidadosa frente a B. schlegelii.',
    references: REF_HERP,
  },
  {
    num: 333,
    scientificName: 'Agkistrodon howardgloydi',
    commonName: 'Castellana / Cantil',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/83581003/medium.jpeg',
    altitudinalRange: '0–600 m s. n. m.',
    habitat:
      'Bosque tropical seco, humedales estacionales, bordes de quebradas y sabanas arboladas del noroeste de Costa Rica (Guanacaste).',
    description:
      'Vipérido robusto de 70–100 cm, cuerpo pardo rojizo o cobrizo oscuro con bandas transversales más oscuras y dos líneas blancas muy nítidas a cada lado de la cabeza. Los juveniles exhiben la punta de la cola amarillo brillante como señuelo caudal.',
    ethologyBehavior:
      'Terrestre y semiacuática, principalmente nocturna; suele refugiarse en hojarasca seca, raíces y riberas sombreadas durante las horas más calurosas.',
    reproductionNotes:
      'Vivípara; las hembras paren de 5 a 12 crías al inicio de la estación lluviosa en el bosque seco.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno hemotóxico y necrosante muy activo; especie defensiva cuando se le pisa o acorrala). Exclusiva del Pacífico Seco (Guanacaste); fuera de rango en Los Santos.',
    bioacousticsNotes:
      'Sin vocalización; vibra la cola contra la hojarasca seca cuando está excitada.',
    featuredNote:
      'Vipérido característico del bosque seco de Guanacaste con líneas faciales blancas nítidas; alta peligrosidad médica.',
    references: REF_HERP,
  },
  {
    num: 334,
    scientificName: 'Crotalus simus',
    commonName: 'Cascabel neotropical',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Crepuscular',
    photoUrl:
      'https://static.inaturalist.org/photos/394840434/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Bosque seco tropical, sabanas, potreros rocosos, tacotales áridos y matorrales abiertos de Guanacaste y sectores secos del Pacífico Central.',
    description:
      'Vipérido pesado (1,2–1,8 m) provisto de cascabel córneo segmentado en la punta de la cola; dorso pardo grisáceo o arenoso con dos franjas paravertebrales oscuras en el cuello seguidas de grandes rombos pardos bordeados de crema.',
    ethologyBehavior:
      'Terrestre, de actividad crepuscular y nocturna (en época fresca también se asolea temprano); caza principalmente roedores y lagartijas grandes por emboscada.',
    reproductionNotes:
      'Vivípara; pare entre 10 y 30 crías vivas hacia el inicio de la estación lluviosa.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno con acción neurotóxica, miotóxica y coagulante; emergencia médica inmediata con suero polivalente ICP). Su presencia natural se concentra en el Pacífico Seco.',
    bioacousticsNotes:
      'Produce un zumbido seco y sostenido característico al agitar los segmentos córneos de su cascabel caudal como advertencia.',
    featuredNote:
      'Única serpiente de cascabel de Costa Rica, propia del Pacífico Seco y zonas abiertas cálidas; alta peligrosidad médica.',
    references: REF_HERP,
  },
  {
    num: 335,
    scientificName: 'Porthidium ophryomegas',
    commonName: 'Toboba gata',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Viperidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/167122374/medium.jpg',
    altitudinalRange: '0–900 m s. n. m.',
    habitat:
      'Bosque seco tropical, matorrales espinosos, cercas de piedra y bordes de potreros del Pacífico Seco y Pacífico Central.',
    description:
      'Vipérido terrestre pequeño y delgado (40–70 cm) con hocico ligeramente respingado (menos pronunciado que P. nasutum), coloración grisácea o parda con una línea vertebral clara delgada bordeada de pares de manchas cuadrangulares oscuras.',
    ethologyBehavior:
      'Terrestre y nocturna; suele camuflarse perfectamente entre piedras, cortezas y hojarasca del bosque seco, alimentándose de lagartijas pequeñas y roedores.',
    reproductionNotes:
      'Vivípara; pare camadas pequeñas de 6 a 14 crías al comienzo de las lluvias.',
    safetyCurationNotes:
      'PELIGROSIDAD MÉDICA (veneno hemotóxico; mordeduras principalmente locales pero requieren atención médica). En curaduría, diferenciar claramente de Porthidium nasutum (hocico más agudo y ambientes más húmedos).',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Pequeña víbora terrestre del Pacífico Seco con línea vertebral pálida y manchas cuadrangulares; peligrosidad médica.',
    references: REF_HERP,
  },
  {
    num: 336,
    scientificName: 'Corallus ruschenbergerii',
    commonName: 'Boa arborícola del Pacífico',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Boidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/168916916/medium.jpg',
    altitudinalRange: '0–500 m s. n. m.',
    habitat:
      'Manglares, bosques ribereños, bosques húmedos costeros y palmares del Pacífico Sur (Osa, Golfo Dulce y Sierpe).',
    description:
      'Boa constrictora esbelta y fuertemente arborícola (1,5–2,2 m) con cabeza triangular bien diferenciada, fosetas termorreceptoras labiales prominentes, ojos grandes con pupila vertical y dorso amarillento, bronceado u oliváceo con tenues marcas oscuras.',
    ethologyBehavior:
      'Estrictamente nocturna y arborícola; durante el día descansa enrollada en ramas altas y por la noche caza murciélagos, aves dormidas y pequeños mamíferos arborícolas.',
    reproductionNotes:
      'Vivípara; las hembras paren camadas de 8 a 20 crías de coloración más rojiza o anaranjada que cambia al madurar.',
    safetyCurationNotes:
      'NO VENENOSA (constrictora, aunque posee dientes largos capaces de morder defensivamente si se manipula). Restringida al Pacífico Sur de Costa Rica; fuera de rango en el CBLS.',
    bioacousticsNotes: 'Sin vocalización; puede emitir siseos suaves al sentirse amenazada.',
    featuredNote:
      'Boa arborícola no venenosa de manglares y bosques húmedos del Pacífico Sur y Osa.',
    references: REF_HERP,
  },
  {
    num: 337,
    scientificName: 'Corallus annulatus',
    commonName: 'Boa arborícola anillada',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Boidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/60032/medium.jpg',
    altitudinalRange: '0–650 m s. n. m.',
    habitat:
      'Bosques lluviosos primarios y secundarios maduros de la vertiente Caribe y Llanuras del Norte.',
    description:
      'Boa arborícola de tamaño mediano (1,0–1,6 m) con cuello muy delgado, cabeza ancha con fosetas labiales termosensibles y coloración variable entre gris rosado, pardo rojizo o ladrillo con anillos ovalados oscuros de centro pálido a los costados.',
    ethologyBehavior:
      'Arborícola y nocturna; pasa la mayor parte de su vida en el dosel y estrato medio, siendo raramente observada en el suelo salvo al cruzar claros.',
    reproductionNotes:
      'Vivípara; los neonatos suelen presentar tonos anaranjados o rojizos intensos que les ayudan a camuflarse entre hojas secas y epífitas.',
    safetyCurationNotes:
      'NO VENENOSA (constrictora inofensiva para el ser humano). Especie rara de tierras bajas del Caribe; requiere fotografía diagnóstica para curaduría.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Boa arborícola poco común de bosques lluviosos del Caribe con manchas anilladas laterales; no venenosa.',
    references: REF_HERP,
  },
  {
    num: 338,
    scientificName: 'Oxybelis brevirostris',
    commonName: 'Bejuquilla verde del Caribe',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/95691406/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Sotobosque denso, bordes de quebradas y vegetación arbustiva de bosques húmedos y muy húmedos del Caribe y Llanuras del Norte.',
    description:
      'Culebra extremadamente delgada y alargada (80–120 cm) de color verde brillante uniforme con vientre verde amarillento y hocico puntiagudo, aunque proporcionalmente más corto y robusto que el de Oxybelis fulgidus.',
    ethologyBehavior:
      'Diurna y arborícola; se confunde inmóvil entre lianas y ramas tiernas, balanceándose suavemente con el viento antes de capturar lagartijas (Anolis) y ranas arborícolas.',
    reproductionNotes:
      'Ovípara; deposita puestas pequeñas de 3 a 5 huevos alargados en hojarasca o sustratos húmedos de epífitas.',
    safetyCurationNotes:
      'Opistoglifa con saliva ligeramente tóxica para sus presas, pero INOFENSIVA para el ser humano. En curaduría, diferenciar de Oxybelis fulgidus (talla mayor y línea lateral amarillenta) y Leptophis ahaetulla.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Bejuquilla verde esbelta de sotobosque caribeño; diurna, arborícola e inofensiva para humanos.',
    references: REF_HERP,
  },
  {
    num: 339,
    scientificName: 'Micrurus alleni',
    commonName: 'Coral de Allen',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Elapidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/47833478/medium.jpeg',
    altitudinalRange: '0–1 400 m s. n. m.',
    habitat:
      'Bosques lluviosos de tierras bajas y piedemonte del Caribe, Llanuras del Norte y extremo suroeste húmedo, con preferencia por cercanías de humedales y quebradas.',
    description:
      'Serpiente coral verdadera (70–110 cm) con anillos completos RANA (rojo-amarillo-negro-amarillo) y rasgo diagnóstico clave en la cabeza: una proyección negra lanceolada o en punta que se extiende desde el hocico hacia atrás sobre la coronilla.',
    ethologyBehavior:
      'Fosorial, terrestre y parcialmente semiacuática, activa principalmente al crepúsculo y la noche; se alimenta de anguilas de pantano (Synbranchus), cecilias y otras serpientes.',
    reproductionNotes:
      'Ovípara; deposita entre 3 y 8 huevos alargados bajo troncos descompuestos o suelo húmedo.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno neurotóxico potente; requiere suero anticoral ICP y vigilancia respiratoria hospitalaria). Jamás manipular; la extensión cefálica negra distingue a M. alleni en revisión curatorial.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Coral verdadera con proyección cefálica negra diagnóstica, propia de tierras bajas húmedas; veneno neurotóxico.',
    references: REF_HERP,
  },
  {
    num: 340,
    scientificName: 'Micrurus mosquitensis',
    commonName: 'Coral del Caribe / Mosquitia',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Elapidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/47837006/medium.jpeg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Bosques húmedos, cacaotales, plantaciones con hojarasca y bordes de bosque de la vertiente Caribe y Llanuras del Norte.',
    description:
      'Serpiente coral verdadera robusta (60–100 cm) con anillos tricolores completos (rojo-amarillo-negro-amarillo) donde los anillos amarillos son notablemente anchos y las escamas rojas presentan puntas negras conspicuas; cabeza con capucha negra hasta los ojos seguida de banda amarilla.',
    ethologyBehavior:
      'Principalmente nocturna y crepuscular, de hábitos terrestres y semifosoriales entre hojarasca y raíces; depreda serpientes pequeñas y lagartijas subterráneas.',
    reproductionNotes:
      'Ovípara; pone de 4 a 10 huevos bajo troncos húmedos o hojarasca profunda.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (veneno neurotóxico potente; requiere suero anticoral ICP). Distribuida en la vertiente Caribe; cualquier registro reportado en Los Santos requiere revisión curatorial estricta frente a M. nigrocinctus.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Coral verdadera de la vertiente Caribe con anillos amarillos amplios; veneno neurotóxico de alta importancia médica.',
    references: REF_HERP,
  },
  {
    num: 341,
    scientificName: 'Hydrophis platurus',
    commonName: 'Serpiente marina pelágica',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Elapidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/67270529/medium.jpg',
    altitudinalRange: '0 m s. n. m. (aguas marinas pelágicas y costeras del Pacífico)',
    habitat:
      'Aguas marinas tropicales del océano Pacífico costarricense (corrientes de deriva, líneas de espuma y ocasionalmente varada en playas).',
    description:
      'Única serpiente estrictamente marina de Costa Rica (60–90 cm), con cola lateralmente aplanada en forma de remo y patrón bicolor inconfundible: dorso negro o pardo oscuro y flancos/vientre amarillo brillante (existe una población completamente amarilla en el Golfo Dulce).',
    ethologyBehavior:
      'Totalmente pelágica; flota pasivamente en líneas de convergencia oceánica para emboscar peces pequeños y es incapaz de desplazarse con agilidad sobre tierra firme.',
    reproductionNotes:
      'Vivípara marina; pare 2 a 6 crías directamente en mar abierto sin necesidad de salir a tierra.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD MÉDICA (elápido de veneno altamente neurotóxico y miotóxico; nunca tocar ejemplares varados en la playa). Exclusivamente marina/costera del Pacífico.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Serpiente marina pelágica del Pacífico con cola en remo y dorso bicolor; veneno neurotóxico potente.',
    references: REF_HERP,
  },

  // =========================================================================
  // ANFIBIOS (14 nuevas · CBLS-SP-342 a CBLS-SP-355)
  // =========================================================================
  {
    num: 342,
    scientificName: 'Agalychnis callidryas',
    commonName: 'Rana calzón / Rana de ojos rojos',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/173688685/medium.jpg',
    altitudinalRange: '0–1 250 m s. n. m.',
    habitat:
      'Bosques húmedos de tierras bajas y piedemonte con charcas temporales, lagunas y pantanos con vegetación colgante sobre el agua.',
    description:
      'Rana arborícola icónica de Costa Rica (45–75 mm) con dorso verde hoja brillante, grandes ojos rojo rubí con pupila vertical, flancos azul violáceo con barras crema verticales y manos/pies anaranjados intensos.',
    ethologyBehavior:
      'Estrictamente nocturna y arborícola; durante el día duerme adherida al envés de hojas ocultando sus flancos brillantes para camuflarse completamente.',
    reproductionNotes:
      'Durante las noches lluviosas la hembra deposita masas gelatinosas de huevos sobre hojas colgantes encima de charcas; los renacuajos caen al agua al eclosionar.',
    safetyCurationNotes:
      'Inofensiva (secreciones cutáneas suaves no peligrosas al tacto ocasional, pero NO manipular anfibios por riesgo de quitridiomicosis y deshidratación). Indicadora clave de humedales de tierras bajas.',
    bioacousticsNotes:
      'Llamado nupcial corto y resonante tipo «chack» o doble «chack-chack» emitido desde la vegetación alrededor de charcas nocturnas.',
    featuredNote:
      'Anfibio emblema de los bosques húmedos de tierras bajas costarricenses, inconfundible por sus ojos rojos y flancos azules.',
    references: REF_AMPH,
  },
  {
    num: 343,
    scientificName: 'Agalychnis spurrelli',
    commonName: 'Rana planeadora',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/259245598/medium.jpg',
    altitudinalRange: '0–850 m s. n. m.',
    habitat:
      'Dosel y estrato medio de bosques lluviosos primarios y secundarios avanzados de tierras bajas húmedas, con charcas temporales de reproducción.',
    description:
      'Rana arborícola mediana-grande (55–95 mm) verde intensa con ojos rojo oscuro a granate, flancos anaranjados lisos sin barras azules y amplias membranas interdigitales anaranjadas en manos y pies que le permiten planear entre árboles.',
    ethologyBehavior:
      'Nocturna y altamente arborícola; desciende masivamente del dosel tras lluvias torrenciales para reproducirse de forma explosiva y utiliza sus membranas al saltar desde las copas.',
    reproductionNotes:
      'Reproducción explosiva en charcas forestales: las hembras pegan huevos sobre el haz de hojas colgantes por encima del agua.',
    safetyCurationNotes:
      'Inofensiva; distinguir de A. callidryas en curaduría por los flancos anaranjados sin barras verticales y las extensas membranas interdigitales.',
    bioacousticsNotes:
      'Llamado breve y apagado («grok» suave), mucho menos estridente que el de A. callidryas.',
    featuredNote:
      'Rana arborícola de tierras bajas con extensas membranas interdigitales anaranjadas usadas para planear desde el dosel.',
    references: REF_AMPH,
  },
  {
    num: 344,
    scientificName: 'Cruziohyla calcarifer',
    commonName: 'Rana hoja espléndida',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/25159795/medium.jpg',
    altitudinalRange: '0–500 m s. n. m.',
    habitat:
      'Dosel de bosques lluviosos primarios y maduros de la vertiente Caribe y Llanuras del Norte, asociada a troncos caídos con cavidades de agua.',
    description:
      'Rana arborícola espectacular (60–85 mm) con dorso verde esmeralda salpicado de puntos claros, ojos grises-dorados de borde amarillo, flancos amarillo-anaranjado brillante con barras negras verticales y notables espolones triangulares en los talones.',
    ethologyBehavior:
      'Estrictamente nocturna y de dosel; rara vez observada salvo cuando desciende a reproducirse en cavidades llenas de agua sobre troncos caídos o pequeñas pozas del bosque.',
    reproductionNotes:
      'Deposita sus huevos en corteza musgosa o vegetación justo encima de pozas en troncos huecos donde se desarrollan los renacuajos.',
    safetyCurationNotes:
      'Inofensiva y de altísimo valor de conservación como bioindicadora de bosque lluvioso primario del Caribe; no manipular.',
    bioacousticsNotes:
      'Emite llamados graves, espaciados y resonantes desde ramas bajas sobre troncos inundados durante noches húmedas.',
    featuredNote:
      'Especie rara de dosel del Caribe con flancos amarillo-negro y espolones calcáneos; bioindicadora de bosque primario.',
    references: REF_AMPH,
  },
  {
    num: 345,
    scientificName: 'Dendropsophus ebraccatus',
    commonName: 'Rana reloj de arena',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/13593761/medium.jpeg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Humedales, lagunas abiertas, bordes de bosque, potreros inundables y charcas soleadas o parcialmente sombreadas de tierras bajas.',
    description:
      'Pequeña rana arborícola (25–38 mm) de dorso amarillo brillante o crema dorado adornado por una mancha dorsal parda oscura con forma característica de reloj de arena (aunque algunos individuos presentan patrón moteado).',
    ethologyBehavior:
      'Nocturna y gregaria en época reproductiva; forma coros numerosos sobre gramíneas y arbustos emergentes alrededor de charcas.',
    reproductionNotes:
      'Notablemente plástica: puede ovipositar sobre hojas colgantes sobre el agua en sombra o directamente dentro del agua en charcas abiertas soleadas.',
    safetyCurationNotes:
      'Inofensiva y abundante en tierras bajas de ambas vertientes. En curaduría, confirmar mancha dorsal contrastante y tamaño reducido.',
    bioacousticsNotes:
      'Canto vibrante compuesto por un zumbido inicial seguido de breves notas secundarias («breeeek-ik-ik»).',
    featuredNote:
      'Pequeña rana arborícola amarilla con marca dorsal en reloj de arena, emblemática de humedales de tierras bajas.',
    references: REF_AMPH,
  },
  {
    num: 346,
    scientificName: 'Smilisca baudinii',
    commonName: 'Rana arbórea mexicana',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/311343560/medium.jpeg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosques secos, bosques de galería, charcas estacionales, potreros y áreas rurales del Pacífico Seco y sectores bajos cálidos.',
    description:
      'Rana arborícola robusta de tamaño mediano-grande (55–90 mm) con coloración variable (verde pálido, beige o pardo con manchas irregulares oscuras), barra subocular clara y una mancha oscura bien marcada sobre la axila y tímpano.',
    ethologyBehavior:
      'Nocturna y muy adaptable a la estacionalidad seca; durante la estación seca se refugia en huecos de árboles, bromelias o grietas húmedas y emerge explosivamente con los primeros aguaceros.',
    reproductionNotes:
      'Los machos forman coros ensordecedores alrededor de charcas temporales tras lluvias fuertes; la hembra deposita miles de huevos flotantes en película superficial.',
    safetyCurationNotes:
      'Inofensiva. Muy característica del Pacífico Seco; distinguir de Smilisca phaeota por la banda facial oscura menos continua y mancha axilar oscura.',
    bioacousticsNotes:
      'Serie rápida y potente de graznidos cortos («wonk-wonk-wonk-wonk») audibles a cientos de metros en noches lluviosas.',
    featuredNote:
      'Rana arborícola robusta de reproducción explosiva en el Pacífico Seco y tierras bajas cálidas.',
    references: REF_AMPH,
  },
  {
    num: 347,
    scientificName: 'Trachycephalus typhonius',
    commonName: 'Rana lechosa / Rana de casco',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/607277537/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Bosques secos, bosques húmedos secundarios, huertos, humedales y zonas rurales de tierras bajas de ambas vertientes.',
    description:
      'Rana arborícola grande y robusta (75–110 mm) de piel gruesa y pustulosa color pardo, bronce o grisáceo con manchas oscuras irregulares; los machos poseen sacos vocales laterales dobles muy inflables detrás de las comisuras bucales.',
    ethologyBehavior:
      'Nocturna y arborícola; durante el día descansa en huecos de árboles, palmas o techos, y desciende masivamente a charcas temporales después de tormentas intensas.',
    reproductionNotes:
      'Reproducción explosiva en charcas temporales; deposita grandes películas superficiales de huevos oscuros.',
    safetyCurationNotes:
      'PRECAUCIÓN LEVE AL CONTACTO: ante estrés excreta una secreción cutánea blanca, pegajosa e irritante para ojos y mucosas (de ahí su nombre «rana lechosa»). No manipular y lavar manos si hubo contacto.',
    bioacousticsNotes:
      'Canto muy grave, áspero y potente similar a un zumbido mecánico o motor lejano que resuena en coro.',
    featuredNote:
      'Rana arborícola grande de tierras bajas con secreción defensiva blanca pegajosa; evitar contacto con ojos.',
    references: REF_AMPH,
  },
  {
    num: 348,
    scientificName: 'Oophaga pumilio',
    commonName: 'Rana roja / Blue jeans',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Dendrobatidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/339638448/medium.jpg',
    altitudinalRange: '0–960 m s. n. m.',
    habitat:
      'Hojarasca, sotobosque y cacaotales tradicionales de bosques húmedos y muy húmedos de la vertiente Caribe y Llanuras del Norte.',
    description:
      'Pequeña rana dardo diurna (18–24 mm) sumamente conspicua; en gran parte del Caribe costarricense exhibe el morfo clásico «blue jeans» con cuerpo rojo fresa intenso y extremidades azul mezclilla (existen poblaciones anaranjadas o moteadas).',
    ethologyBehavior:
      'Diurna, terrestre y fuertemente territorial; los machos vocalizan desde raíces, troncos bajos y hojas para defender su territorio y atraer hembras.',
    reproductionNotes:
      'Cuidado parental notable: el macho hidrata la puesta en la hojarasca y la hembra transporta cada renacuajo a axilas de bromelias con agua, alimentándolos luego con huevos tróficos no fertilizados.',
    safetyCurationNotes:
      'TOXICIDAD CUTÁNEA (alcaloides pumiliotoxinas adquiridos de su dieta de hormigas y ácaros; tóxica si entra en contacto con mucosas o heridas). Jamás manipular; exclusiva del Caribe y norte de Costa Rica.',
    bioacousticsNotes:
      'Zumbido rítmico continuo similar a un insecto («chirp-chirp-chirp-chirp») emitido durante toda la mañana.',
    featuredNote:
      'Icónica rana dardo «blue jeans» del Caribe; alcaloides cutáneos defensivos y cuidado parental en bromelias.',
    references: REF_AMPH,
  },
  {
    num: 349,
    scientificName: 'Oophaga granulifera',
    commonName: 'Rana venenosa granular',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Dendrobatidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'VU',
    medicalAlert: true,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/408966651/medium.jpg',
    altitudinalRange: '0–700 m s. n. m.',
    habitat:
      'Bosques lluviosos de tierras bajas y piedemonte del Pacífico Sur (Golfo Dulce, Osa, Quepos y cuenca baja del Térraba).',
    description:
      'Rana dardo diurna pequeña (18–22 mm) de piel dorsal finamente granular, dorso rojo anaranjado intenso (en algunas poblaciones verde amarillento en la parte posterior) y patas posteriores azul verdoso a verde oliva oscuro.',
    ethologyBehavior:
      'Diurna y terrestre en el suelo forestal sombreado y hojarasca húmeda, muy territorial y activa principalmente en las mañanas y tras lloviznas.',
    reproductionNotes:
      'La hembra traslada los renacuajos en su espalda hacia fitotelmas (bromelias o axilas de Dieffenbachia) y los alimenta periódicamente con huevos tróficos.',
    safetyCurationNotes:
      'TOXICIDAD CUTÁNEA (alcaloides dendrobátidos; no manipular) y categoría VULNERABLE (VU) por fragmentación de hábitat y comercio ilegal. Proteger coordenadas exactas en registros públicos.',
    bioacousticsNotes:
      'Zumbido rápido y agudo emitido por machos desde perchas bajas en la hojarasca.',
    featuredNote:
      'Rana dardo Vulnerable (VU) del Pacífico Sur con piel granular y alcaloides cutáneos; proteger ubicación exacta.',
    references: REF_AMPH,
  },
  {
    num: 350,
    scientificName: 'Dendrobates auratus',
    commonName: 'Rana verde y negra',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Dendrobatidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/614761791/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Sotobosque húmedo, hojarasca profunda, troncos musgosos y cacaotales sombreados de tierras bajas del Caribe y Pacífico Sur.',
    description:
      'Rana dardo mediana (25–42 mm) de patrón aposemático inconfundible: manchas y bandas verde menta metálico o verde esmeralda brillante contrastando sobre un fondo negro azabache liso.',
    ethologyBehavior:
      'Diurna y activa entre raíces y hojarasca húmeda, donde caza diminutas hormigas, termitas y ácaros del suelo forestal.',
    reproductionNotes:
      'El macho cuida los huevos puestos entre la hojarasca y luego transporta uno o varios renacuajos en su espalda hasta huecos de árboles o bromelias con agua.',
    safetyCurationNotes:
      'TOXICIDAD CUTÁNEA (secreta alcaloides lipofílicos tóxicos en mucosas; jamás tocar). Muy codiciada por tráfico ilegal; usar privacidad de ubicación cuando corresponda.',
    bioacousticsNotes:
      'Trino suave, bajo y zumbante que dura unos 2 segundos, parecido al sonido de un grillo suave.',
    featuredNote:
      'Rana dardo verde y negra de tierras bajas húmedas; aposemática con alcaloides cutáneos.',
    references: REF_AMPH,
  },
  {
    num: 351,
    scientificName: 'Phyllobates vittatus',
    commonName: 'Rana venenosa listada del Golfo Dulce',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Dendrobatidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'EN',
    medicalAlert: true,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/528058206/medium.jpg',
    altitudinalRange: '20–550 m s. n. m.',
    habitat:
      'Riberas sombreadas de quebradas forestales y hojarasca húmeda en bosques lluviosos primarios y maduros de la región del Golfo Dulce y Osa.',
    description:
      'Rana dardo diurna endémica de Costa Rica (24–31 mm), cuerpo negro intenso recorrido por dos franjas dorsolaterales nítidas color naranja brillante a dorado cobrizo desde el hocico hasta la ingle, y extremidades con reticulado azul verdoso.',
    ethologyBehavior:
      'Diurna y terrestre a lo largo de márgenes rocosos y hojarasca cercana a quebradas limpias de bosque primario.',
    reproductionNotes:
      'El macho cuida los embriones en hojas del suelo y transporta simultáneamente varios renacuajos hasta pequeñas pozas tranquilas de quebradas o troncos inundados.',
    safetyCurationNotes:
      'ESPECIE EN PELIGRO (EN) ENDÉMICA DEL GOLFO DULCE Y CON TOXICIDAD CUTÁNEA (género Phyllobates productor de alcaloides; jamás manipular). Ocultar ubicación exacta obligatoriamente en vistas abiertas.',
    bioacousticsNotes:
      'Trino musical agudo y claro similar al canto de un ave pequeña, emitido desde piedras o raíces ribereñas.',
    featuredNote:
      'Endémica En Peligro (EN) del Golfo Dulce y Osa; rana dardo con franjas naranja-doradas y toxicidad cutánea.',
    references: REF_AMPH,
  },
  {
    num: 352,
    scientificName: 'Incilius luetkenii',
    commonName: 'Sapo amarillo del bosque seco',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: true,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/11827771/medium.jpeg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Bosques tropicales secos, sabanas, charcas estacionales y márgenes de ríos temporales en Guanacaste y el Pacífico Seco.',
    description:
      'Sapo robusto de tamaño mediano-grande (65–110 mm) con crestas craneales pronunciadas y glándulas parotoides pequeñas; durante los eventos de reproducción explosiva los machos cambian drásticamente a un color amarillo limón brillante efímero.',
    ethologyBehavior:
      'Terrestre y nocturno; permanece estivando bajo tierra durante la estación seca y emerge en masa durante unas pocas horas o días con las primeras lluvias fuertes.',
    reproductionNotes:
      'Reproducción explosiva sumamente sincronizada en charcas temporales del bosque seco; los machos amarillos compiten intensamente por las hembras pardas.',
    safetyCurationNotes:
      'Secreta toxinas parotídeas y cutáneas (Bufonidae): bufadienólidos (esteroides cardiotónicos inhibidores de la bomba Na+/K+-ATPasa) y aminas biogénicas/alcaloides indólicos propios del género Incilius; no cuenta aún con un perfil químico individual exhaustivo publicado por compuesto específico. Lavar manos si hay contacto accidental; peligroso para perros si lo muerden. Propio del Pacífico Seco.',
    bioacousticsNotes:
      'Trino áspero, vibrante y prolongado emitido en coros masivos al inicio de la estación lluviosa.',
    featuredNote:
      'Sapo del bosque seco guanacasteco famoso por la coloración amarillo brillante efímera de los machos en reproducción; sus glándulas parotoides secretan bufadienólidos y aminas biogénicas.',
    references: REF_AMPH,
  },
  {
    num: 353,
    scientificName: 'Leptodactylus pentadactylus',
    commonName: 'Rana ternero / Sapo toro neotropical',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Leptodactylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/178045618/medium.jpeg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Suelo de bosques húmedos y muy húmedos, cercanías de pantanos, quebradas lentas y charcas permanentes o temporales de tierras bajas.',
    description:
      'Una de las ranas más grandes de Costa Rica (110–185 mm), robusta, dorso pardo rojizo o castaño con bandas oscuras en patas y labios, marcados pliegues dorsolaterales y extremidades anteriores muy musculosas con espina nupcial en machos.',
    ethologyBehavior:
      'Terrestre y nocturna; se refugia de día en madrigueras y por la noche depreda grandes artrópodos, otras ranas, lagartijas e incluso pequeños roedores y serpientes.',
    reproductionNotes:
      'Los machos baten secreciones mucosas en un nido de espuma blanca en depresiones húmedas junto a charcas para proteger los huevos de depredadores y desecación.',
    safetyCurationNotes:
      'Secreciones cutáneas irritantes para ojos/piel sensible y capaz de emitir un chillido agudo defensivo si es capturada. No manipular.',
    bioacousticsNotes:
      'Llamado grave, profundo y resonante tipo «woop» o mugido corto que le da el nombre de «rana ternero».',
    featuredNote:
      'Rana terrestre gigante de tierras bajas húmedas que construye nidos de espuma y emite graves mugidos nocturnos.',
    references: REF_AMPH,
  },
  {
    num: 354,
    scientificName: 'Rhinophrynus dorsalis',
    commonName: 'Sapo borracho / Sapo excavador',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Rhinophrynidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/396834799/medium.jpg',
    altitudinalRange: '0–500 m s. n. m.',
    habitat:
      'Suelos sueltos de bosque seco tropical, sabanas y lagunas temporales de Guanacaste y el extremo noroeste de Costa Rica.',
    description:
      'Anuro fosorial único de aspecto globoso y rechoncho (60–85 mm), cabeza diminuta y puntiaguda, piel lisa pardo negruzca a gris oscura recorrida por una línea vertebral y manchas laterales rojo-anaranjadas o amarillas, con callosidades cavadoras en las patas.',
    ethologyBehavior:
      'Estrictamente subterráneo casi todo el año; utiliza su lengua protrusible única para alimentarse de hormigas y termitas bajo tierra y emerge únicamente tras aguaceros torrenciales.',
    reproductionNotes:
      'Los machos flotan inflados como globos en charcas temporales produciendo coros graves para reproducirse explosivamente en una o dos noches de lluvia intensa.',
    safetyCurationNotes:
      'Inofensivo y único representante viviente de la familia Rhinophrynidae; estrictamente del Pacífico Seco.',
    bioacousticsNotes:
      'Llamado grave, ascendente y nasal («uooo-oop») parecido a un quejido prolongado emitido flotando en el agua.',
    featuredNote:
      'Único miembro viviente de Rhinophrynidae; sapo subterráneo del Pacífico Seco que emerge solo tras lluvias torrenciales.',
    references: REF_AMPH,
  },
  {
    num: 355,
    scientificName: 'Bolitoglossa lignicolor',
    commonName: 'Salamandra de tierras bajas del Pacífico',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/393904854/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Bosques lluviosos de tierras bajas, bordes de quebradas y palmares húmedos del Pacífico Sur (Osa, Golfo Dulce y Burica).',
    description:
      'Salamandra sin pulmones de cuerpo moderadamente robusto (hasta 140 mm totales), pies y manos ampliamente palmeados, dorso pardo amarillento, ocre o color madera clara que contrasta marcadamente con flancos y vientre negruzcos.',
    ethologyBehavior:
      'Nocturna y semiarborícola; durante la noche asciende a hojas bajas de heliconias, helechos y arbustos para cazar pequeños insectos con su lengua proyectable.',
    reproductionNotes:
      'Desarrollo directo sin fase larvaria acuática; la hembra deposita huevos terrestres en hojarasca o madera podrida húmeda y los cuida hasta la eclosión de juveniles.',
    safetyCurationNotes:
      'Completamente inofensiva y muy sensible a la desecación y al contacto humano (respiración cutánea). Restringida al Pacífico Sur.',
    bioacousticsNotes: 'Silenciosa (las salamandras pletodóntidas no vocalizan).',
    featuredNote:
      'Salamandra pletodóntida bicolor (dorso color madera, flancos negros) propia de tierras bajas húmedas del Pacífico Sur.',
    references: REF_AMPH,
  },

  // =========================================================================
  // REPTILES — COCODRILOS, TORTUGAS Y LAGARTOS (18 nuevas · CBLS-SP-356 a CBLS-SP-373)
  // =========================================================================
  {
    num: 356,
    scientificName: 'Crocodylus acutus',
    commonName: 'Cocodrilo americano',
    taxon: 'Reptiles',
    orderFamily: 'Crocodylia · Crocodylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'VU',
    medicalAlert: true,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://static.inaturalist.org/photos/54970333/medium.jpeg',
    altitudinalRange: '0–350 m s. n. m.',
    habitat:
      'Ríos caudalosos de tierras bajas, esteros, manglares, lagunas costeras y desembocaduras en las costas del Pacífico y el Caribe.',
    description:
      'Reptil semiacuático de gran tamaño (3,0–5,0 m en adultos; ocasionalmente más), hocico alargado y estrecho en forma de «V» donde el cuarto diente mandibular inferior sobresale visiblemente al cerrar la boca; piel gris verdosa a oliva con osteodermos dorsales.',
    ethologyBehavior:
      'Se asolea en bancos de arena y playas fluviales durante el día y caza principalmente al crepúsculo y la noche peces, aves acuáticas, tortugas y mamíferos medianos.',
    reproductionNotes:
      'Anida en estación seca excavando nidos en bancos arenosos elevados (25–60 huevos); la hembra vigila el nido y ayuda a los neonatos a llegar al agua.',
    safetyCurationNotes:
      'ALTA PELIGROSIDAD FÍSICA (depredador tope capaz de ataques graves; jamás acercarse a orillas con presencia ni alimentar ejemplares). Especie Vulnerable (VU) protegida en Costa Rica.',
    bioacousticsNotes:
      'Los adultos emiten bramidos graves de cortejo y los neonatos producen llamados agudos de contacto para la madre.',
    featuredNote:
      'Cocodriliano Vulnerable (VU) de ríos y estuarios costeros de Costa Rica; depredador tope de alta precaución.',
    references: REF_HERP,
  },
  {
    num: 357,
    scientificName: 'Caiman crocodilus',
    commonName: 'Caimán / Guajipal',
    taxon: 'Reptiles',
    orderFamily: 'Crocodylia · Alligatoridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/717577514/medium.jpg',
    altitudinalRange: '0–450 m s. n. m.',
    habitat:
      'Canales de agua dulce, pantanos, humedales, lagunas y ríos tranquilos de tierras bajas de ambas vertientes (Caño Negro, Tortuguero, Tempisque, Sierpe).',
    description:
      'Cocodriliano de tamaño mediano (1,4–2,2 m) con hocico más corto y ancho en forma de «U», sin dientes inferiores visibles con la boca cerrada y con una cresta ósea transversal prominente entre los ojos («anteojos»).',
    ethologyBehavior:
      'Más activo por la noche cazando peces, cangrejos, anfibios y caracoles; durante el día flota inmóvil o se asolea en márgenes fangosos con vegetación flotante.',
    reproductionNotes:
      'La hembra construye un montículo de vegetación en descomposición y barro durante la estación lluviosa donde deposita 15–40 huevos.',
    safetyCurationNotes:
      'Precaución general de fauna silvestre (generalmente huidizo ante humanos, pero puede morder defensivamente si es acorralado o cerca del nido). Distinguir de C. acutus por la cresta interorbital.',
    bioacousticsNotes:
      'Emite gruñidos cortos y siseos defensivos; las crías producen chillidos rítmicos de cohesión grupal.',
    featuredNote:
      'Caimán de humedales de agua dulce de tierras bajas, distinguible por su cresta ósea entre los ojos.',
    references: REF_HERP,
  },
  {
    num: 358,
    scientificName: 'Chelonia mydas',
    commonName: 'Tortuga verde',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Cheloniidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'EN',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/197457958/medium.jpg',
    altitudinalRange: '0 m s. n. m. (aguas marinas y playas de anidación)',
    habitat:
      'Aguas marinas costeras, pastos marinos, arrecifes y playas de anidación emblemáticas del Caribe (Tortuguero) y Pacífico costarricense.',
    description:
      'Tortuga marina grande (90–120 cm de caparazón) con caparazón ovalado y liso de tonos pardo oliva a gris oscuro con rayos claros, un solo par de escamas prefrontales entre los ojos y pico serrado adaptado a pastoreo.',
    ethologyBehavior:
      'Migratoria marina; los adultos son principalmente herbívoros alimentándose de pastos marinos y algas, realizando largas migraciones hacia sus playas natales de desove.',
    reproductionNotes:
      'Las hembras emergen de noche en playas arenosas (pico julio–octubre en Tortuguero) para desovar ~100–120 huevos por nidada.',
    safetyCurationNotes:
      'ESPECIE EN PELIGRO (EN) ESTRICTAMENTE PROTEGIDA. No usar luces blancas ni flash en playas de anidación y mantener distancia prudencial; registrar solo con fines de monitoreo y conservación.',
    bioacousticsNotes: 'Sin vocalización (soplidos respiratorios al salir a desovar).',
    featuredNote:
      'Tortuga marina En Peligro (EN) con principal colonia de anidación del Caribe occidental en Tortuguero.',
    references: REF_HERP,
  },
  {
    num: 359,
    scientificName: 'Dermochelys coriacea',
    commonName: 'Tortuga baula',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Dermochelyidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/244918310/medium.jpg',
    altitudinalRange: '0 m s. n. m. (océano abierto y playas de anidación)',
    habitat:
      'Aguas pelágicas oceánicas y playas arenosas profundas de anidación en ambas costas (Parque Nacional Marino Las Baulas en Pacífico; Gandoca y Pacuare en Caribe).',
    description:
      'La tortuga marina más grande del planeta (1,5–2,0 m y hasta 500+ kg). Carece de placas córneas duras: posee un caparazón flexible de piel coriácea negra moteada de blanco con siete quillas longitudinales sobresalientes y enormes aletas sin uñas.',
    ethologyBehavior:
      'Gran nadadora pelágica capaz de bucear a más de 1 000 m de profundidad; se alimenta casi exclusivamente de medusas y organismos gelatinosos.',
    reproductionNotes:
      'Anida de noche en playas con acceso libre de arrecifes; deposita 60–90 huevos fértiles más huevos pequeños infértiles («vanos») por postura.',
    safetyCurationNotes:
      'VULNERABLE (VU) a nivel global y en estado CRÍTICO la subpoblación del Pacífico Oriental. Estrictamente prohibido molestar, iluminar o fotografiar con flash en playa.',
    bioacousticsNotes: 'Sin vocalización (exhalaciones profundas durante la anidación).',
    featuredNote:
      'Tortuga marina gigante de caparazón coriáceo con siete quillas; prioridad absoluta de conservación marina.',
    references: REF_HERP,
  },
  {
    num: 360,
    scientificName: 'Lepidochelys olivacea',
    commonName: 'Tortuga lora / Carpintera',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Cheloniidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://static.inaturalist.org/photos/154666409/medium.jpeg',
    altitudinalRange: '0 m s. n. m. (costa del Pacífico y aguas neríticas)',
    habitat:
      'Aguas costeras del Pacífico costarricense y playas arenosas famosas por sus arribadas masivas (Ostional, Nancite y múltiples playas del Pacífico).',
    description:
      'Tortuga marina relativamente pequeña (60–75 cm) de caparazón acorazonado gris oliváceo con 6 a 9 pares de escudos costales (más que otras tortugas marinas) y cabeza ancha triangular.',
    ethologyBehavior:
      'Omnívora marina que consume cangrejos, camarones, moluscos, medusas y algas; célebre por sus eventos sincrónicos de anidación masiva («arribadas») en Costa Rica.',
    reproductionNotes:
      'Anida tanto en solitario como en arribadas de decenas de miles de hembras sincronizadas con fases lunares, depositando ~90–110 huevos por nido.',
    safetyCurationNotes:
      'VULNERABLE (VU) y protegida por ley. En playas de arribada respetar estrictamente las regulaciones locales y no usar luz blanca ni tocar neonatos.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Tortuga marina del Pacífico célebre por las arribadas masivas en Ostional y Nancite; categoría Vulnerable (VU).',
    references: REF_HERP,
  },
  {
    num: 361,
    scientificName: 'Eretmochelys imbricata',
    commonName: 'Tortuga carey',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Cheloniidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'CR',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/308087101/medium.jpeg',
    altitudinalRange: '0 m s. n. m. (arrecifes coralinos, manglares y playas costeras)',
    habitat:
      'Arrecifes coralinos, fondos rocosos, esteros de manglar y playas sombreadas con vegetación costera en el Caribe y el Pacífico.',
    description:
      'Tortuga marina de tamaño mediano (70–90 cm) inconfundible por su cabeza estrecha con pico ganchudo similar al de un halcón y caparazón de bordes aserrados con placas gruesas imbricadas de vistoso patrón ámbar, pardo y dorado.',
    ethologyBehavior:
      'Asociada a arrecifes y manglares donde utiliza su pico estrecho para extraer esponjas marinas, anémonas e invertebrados de grietas coralinas.',
    reproductionNotes:
      'Anida de forma solitaria y sigilosa bajo la vegetación costera en playas de ambas vertientes (puestas de 110–160 huevos).',
    safetyCurationNotes:
      'EN PELIGRO CRÍTICO (CR) por explotación histórica de su caparazón y pérdida de arrecifes. Reporte de altísima prioridad científica; proteger siempre coordenadas de anidación.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Tortuga marina En Peligro Crítico (CR) de pico ganchudo y placas imbricadas asociada a arrecifes y manglares.',
    references: REF_HERP,
  },
  {
    num: 362,
    scientificName: 'Rhinoclemmys pulcherrima',
    commonName: 'Tortuga roja / Montañera',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Geoemydidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/24391687/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosques tropicales secos, bosques de galería, bordes de quebradas y áreas rurales con matorrales en el Pacífico Seco y Valle Central occidental.',
    description:
      'Tortuga terrestre llamativa (15–20 cm) con caparazón ligeramente abovedado pardo adornado por ocelos y líneas concéntricas rojo-anaranjadas y amarillas, además de vívidas bandas rojas y negras sobre la cabeza, cuello y patas.',
    ethologyBehavior:
      'Diurna y predominantemente terrestre; durante la estación seca se refugia bajo hojarasca o raíces y se vuelve muy activa caminando tras las lluvias en busca de frutos, flores, hojas e insectos.',
    reproductionNotes:
      'La hembra deposita puestas pequeñas de 3 a 5 huevos alargados bajo hojarasca o suelo húmedo a lo largo de la estación lluviosa.',
    safetyCurationNotes:
      'Inofensiva, pero vulnerable al atropello en carreteras y a la extracción ilegal como mascota. Distinguir de R. annulata (bosques húmedos) por las marcadas franjas rojas faciales.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Tortuga terrestre ornamentada del Pacífico Seco con llamativas líneas rojas en cabeza y caparazón.',
    references: REF_HERP,
  },
  {
    num: 363,
    scientificName: 'Chelydra acutirostris',
    commonName: 'Tortuga lagarto',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Chelydridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/29228673/medium.jpeg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Ríos lentos, pantanos, lagunas fangosas, quebradas profundas y canales con vegetación acuática en tierras bajas de ambas vertientes.',
    description:
      'Tortuga dulceacuícola grande y pesada (30–45 cm de caparazón; hasta 15+ kg), caparazón oscuro rugoso con bordes posteriores aserrados, plastrón reducido en cruz, cabeza masiva con pico fuertemente ganchudo, cuello tuberculado y cola larga con crestas córneas dorsales.',
    ethologyBehavior:
      'Principalmente nocturna y bentónica; camina por el fondo lodoso emboscando peces, anfibios, invertebrados y carroña, saliendo a tierra principalmente para anidar o cruzar entre humedales.',
    reproductionNotes:
      'La hembra excava nidos en bancos de tierra o arena cercanos al agua y deposita entre 20 y 40 huevos esféricos.',
    safetyCurationNotes:
      'PRECAUCIÓN FÍSICA: fuera del agua adopta una postura muy defensiva y lanza mordiscos rápidos y potentes con su pico cortante; no manipular ni sujetar por la cola.',
    bioacousticsNotes: 'Sin vocalización; emite siseos explosivos cuando se siente amenazada.',
    featuredNote:
      'Tortuga dulceacuícola grande de cola crestada y mandíbula potente, habitante de humedales de tierras bajas.',
    references: REF_HERP,
  },
  {
    num: 364,
    scientificName: 'Kinosternon scorpioides',
    commonName: 'Tortuga candado / Pochitoque',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Kinosternidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Crepuscular',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/27352901/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Charcas estacionales, humedales, acequias, pantanos y ríos lentos de tierras bajas (muy frecuente en el Pacífico Seco y tierras bajas húmedas).',
    description:
      'Tortuga semiacuática mediana (13–18 cm) con caparazón pardo oscuro provisto de tres quillas longitudinales bien marcadas, plastrón articulado con dos bisagras que cierra casi herméticamente («candado») y punta córnea en la cola.',
    ethologyBehavior:
      'Crepuscular y nocturna; tolera fuertes periodos de sequía estivando enterrada en barro seco hasta la llegada de las lluvias. Omnívora de invertebrados acuáticos, peces pequeños y materia vegetal.',
    reproductionNotes:
      'Deposita puestas de 2 a 6 huevos de cáscara dura en bancos de suelo húmedo u hojarasca cercana a humedales.',
    safetyCurationNotes:
      'Inofensiva (excreta olor almizclado defensivo). En curaduría, diferenciar de Kinosternon leucostomum (caparazón más liso sin tres quillas tan marcadas y borde bucal claro).',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Tortuga semiacuática tricarinada con plastrón de doble bisagra; distinta de K. leucostomum en curaduría.',
    references: REF_HERP,
  },
  {
    num: 365,
    scientificName: 'Iguana iguana',
    commonName: 'Iguana verde',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Iguanidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/38310918/medium.jpg',
    altitudinalRange: '0–900 m s. n. m.',
    habitat:
      'Bosques de galería, riberas de ríos, manglares, bordes de bosque y arboledas cálidas de tierras bajas en ambas vertientes.',
    description:
      'Lagarto arborícola gigante (1,2–1,8 m incluyendo su larguísima cola bandeada), coloración verde brillante en juveniles y verde grisáceo a anaranjado intenso en machos reproductivos, con cresta dorsal espinosa, gran papada gular y una escama subtimpánica circular muy grande.',
    ethologyBehavior:
      'Diurna, estrictamente arborícola y excelente nadadora; pasa horas termorregulando en ramas sobre ríos y se lanza al agua al detectar depredadores. Herbívora folívora y frugívora.',
    reproductionNotes:
      'En estación seca los machos se tornan anaranjados brillantes y defienden territorios en las copas; las hembras descienden a bancos arenosos a excavar túneles donde ponen 20–50 huevos.',
    safetyCurationNotes:
      'No venenosa (si es sujetada puede defenderse con latigazos de cola y garras). Diferenciar claramente de Ctenosaura similis (escala subtimpánica ausente y cola espinosa en verticilos).',
    bioacousticsNotes: 'Sin vocalización; realiza despliegues visuales de cabeceo territorial.',
    featuredNote:
      'Gran lagarto herbívoro arborícola de bosques ribereños de tierras bajas con escama subtimpánica grande.',
    references: REF_HERP,
  },
  {
    num: 366,
    scientificName: 'Ctenosaura similis',
    commonName: 'Garrobo negro',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Iguanidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/463882032/medium.jpeg',
    altitudinalRange: '0–950 m s. n. m.',
    habitat:
      'Bosques secos tropicales, cercas de piedra, playas, potreros abiertos y zonas urbanas cálidas del Pacífico Seco y Pacífico Central.',
    description:
      'Iguánido robusto (70–120 cm) de color gris pardo, crema o negruzco con 4 a 6 bandas transversales oscuras en el dorso, cresta dorsal dentada y cola armada de anillos de fuertes escamas espinosas; los juveniles son verde brillante antes de oscurecerse.',
    ethologyBehavior:
      'Diurno, terrestre y semiarborícola, uno de los lagartos más veloces del mundo en carrera bípeda corta; omnívoro oportunista (hojas, flores, frutos, insectos y pequeños vertebrados).',
    reproductionNotes:
      'Anida en la estación seca excavando galerías en suelos arenosos donde la hembra deposita 20–45 huevos que eclosionan al comenzar las lluvias.',
    safetyCurationNotes:
      'No venenoso (puede morder fuerte y azotar con la cola espinosa si se intenta capturar). Característico del Pacífico Seco y áreas abiertas cálidas.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Iguánido rápido de cola espinosa emblemático del Pacífico Seco y zonas abiertas cálidas de Costa Rica.',
    references: REF_HERP,
  },
  {
    num: 367,
    scientificName: 'Basiliscus plumifrons',
    commonName: 'Basilisco verde / Jesucristo',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Corytophanidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/30135274/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Riberas sombreadas de ríos, canales, quebradas y humedales rodeados de bosque húmedo en la vertiente Caribe y Llanuras del Norte.',
    description:
      'Lagarto diurno inconfundible (65–85 cm totales) de color verde esmeralda vibrante salpicado de puntos celestes o blancos en los costados y ojos amarillo intenso; los machos adultos desarrollan espectaculares crestas dobles en cabeza, dorso y cola.',
    ethologyBehavior:
      'Diurno y semiacuático; corre sobre la superficie del agua de forma bípeda gracias a escamas lobuladas en los dedos posteriores. Omnívoro de insectos, pequeños vertebrados y frutos ribereños.',
    reproductionNotes:
      'Ovíparo; la hembra deposita de 5 a 15 huevos en nidos excavados en suelos arenosos húmedos junto a ríos.',
    safetyCurationNotes:
      'Inofensivo. Restringido a tierras bajas del Caribe y norte; distinguir claramente de B. basiliscus (pardo, Pacífico y valles) y B. vittatus.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Basilisco verde esmeralda de crestas espectaculares propio de ríos del Caribe y Llanuras del Norte.',
    references: REF_HERP,
  },
  {
    num: 368,
    scientificName: 'Basiliscus vittatus',
    commonName: 'Basilisco rayado',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Corytophanidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/62397915/medium.jpg',
    altitudinalRange: '0–900 m s. n. m.',
    habitat:
      'Bordes de bosque, vegetación secundaria, jardines húmedos, acequias y márgenes de ríos de la vertiente Caribe y Llanuras del Norte.',
    description:
      'Basilisco de tamaño mediano (45–65 cm totales), pardo oscuro a oliváceo con una banda dorsolateral crema o amarillenta muy nítida desde detrás del ojo hasta la base de la cola y barras oscuras transversales; macho con cresta cefálica triangular aguda sin gran vela caudal.',
    ethologyBehavior:
      'Diurno, ágil y menos dependiente de ríos grandes que B. plumifrons; suele asolearse en cercas y troncos y corre en postura bípeda al huir.',
    reproductionNotes:
      'Ovíparo; las hembras depositan 4 a 12 huevos varias veces al año en suelos blandos y hojarasca húmeda.',
    safetyCurationNotes:
      'Inofensivo. En curaduría, diferenciar de Basiliscus basiliscus por la marcada franja clara lateral continua y cresta cefálica angular más corta.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Basilisco pardo con franja clara lateral nítida y cresta cefálica triangular, común en tierras bajas del Caribe.',
    references: REF_HERP,
  },
  {
    num: 369,
    scientificName: 'Polychrus gutturosus',
    commonName: 'Falso camaleón / Lagarto de bosque',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Polychrotidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/120460616/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Dosel y estrato medio de bosques húmedos y muy húmedos de tierras bajas y piedemonte en ambas vertientes.',
    description:
      'Lagarto estrictamente arborícola (40–55 cm con cola extremadamente larga y delgada) de cuerpo comprimido lateralmente, color verde hoja brillante con capacidad de cambiar a pardo oscuro, y extremidades delgadas adaptadas a sujetar ramas finas.',
    ethologyBehavior:
      'Diurno y de movimientos sumamente lentos y deliberados que imitan a los camaleones del Viejo Mundo para camuflarse entre el follaje mientras caza insectos grandes y consume brotes tiernos.',
    reproductionNotes:
      'Ovíparo; las hembras bajan brevemente al suelo del bosque para depositar 6 a 12 huevos en hojarasca húmeda.',
    safetyCurationNotes:
      'Inofensivo y difícil de detectar en campo; su observación suele ser un registro valioso de conectividad de dosel.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Lagarto arborícola verde de movimientos pausados y cola larguísima, habitante del dosel húmedo de tierras bajas.',
    references: REF_HERP,
  },
  {
    num: 370,
    scientificName: 'Holcosus festivus',
    commonName: 'Ameiva / Lagartija metálica',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Teiidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/104937778/medium.jpeg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Claros soleados de bosque húmedo, bordes de senderos, riberas y cacaotales de tierras bajas en ambas vertientes.',
    description:
      'Lagartija terrestre ágil (25–35 cm totales) con hocico alargado, dorso oscuro flanqueado por una banda vertebral celeste o verdosa vibrante (muy brillante y con cola azul eléctrico en juveniles) y costados manchados de pardo, negro y crema.',
    ethologyBehavior:
      'Estrictamente diurna y heliófila; forrajea incesantemente entre la hojarasca soleada buscando insectos, arañas y pequeños vertebrados con rápidos movimientos espasmódicos.',
    reproductionNotes:
      'Ovípara; deposita 2 a 4 huevos en túneles poco profundos bajo troncos o arena tibia.',
    safetyCurationNotes:
      'Inofensiva. En curaduría, distinguir de H. quadrilineatus y H. undulatus por la banda vertebral azul-celeste central.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Lagartija terrestre diurna de claros húmedos con banda dorsal celeste brillante (cola azul eléctrico en juveniles).',
    references: REF_HERP,
  },
  {
    num: 371,
    scientificName: 'Holcosus undulatus',
    commonName: 'Ameiva del Pacífico Seco',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Teiidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/771413723/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Hojarasca de bosque seco tropical, bosques de galería, bordes de senderos y sabanas arboladas del Pacífico Seco (Guanacaste y Pacífico Central).',
    description:
      'Lagartija terrestre robusta (28–38 cm totales) con dorso pardo cobrizo a bronceado, flancos oscuros marcados con barras verticales celestes, amarillas o verdosas y garganta anaranjada o azul metálico en machos adultos reproductivos.',
    ethologyBehavior:
      'Diurna y activa únicamente en las horas cálidas y soleadas; excava bajo hojarasca seca en busca de artrópodos y se refugia en madrigueras subterráneas por la noche.',
    reproductionNotes:
      'Ovípara; deposita entre 3 y 7 huevos en suelos húmedos durante la transición hacia la estación lluviosa.',
    safetyCurationNotes:
      'Inofensiva. Indicadora del Pacífico Seco y sectores cálidos secos; verificar barras laterales metálicas y ausencia de franja vertebral celeste continua.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Lagartija terrestre del Pacífico Seco con barras laterales metálicas y garganta colorida en machos.',
    references: REF_HERP,
  },
  {
    num: 372,
    scientificName: 'Gonatodes albogularis',
    commonName: 'Geco cabeza amarilla',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Sphaerodactylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/168918357/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Troncos de árboles grandes, jardines, paredes sombreadas, cercas y edificaciones rurales de tierras bajas cálidas de ambas vertientes.',
    description:
      'Geco diurno pequeño (7–9 cm totales) con marcado dimorfismo sexual: los machos presentan cabeza amarillo-anaranjada vibrante y cuerpo azul pizarra a negruzco con punta de cola blanca; las hembras y juveniles son grisáceos jaspeados con collar claro.',
    ethologyBehavior:
      'Estrictamente diurno (a diferencia de la mayoría de gecos nocturnos); activo en superficies verticales sombreadas donde caza hormigas, mosquitos y arañas pequeñas.',
    reproductionNotes:
      'Ovíparo; las hembras depositan un solo huevo calcáreo duro por postura en grietas de corteza o muros, a menudo usando sitios comunales.',
    safetyCurationNotes:
      'Completamente inofensivo y benéfico como controlador doméstico de insectos en tierras bajas.',
    bioacousticsNotes: 'Sin vocalización audible en campo.',
    featuredNote:
      'Geco diurno de tierras bajas con marcado dimorfismo sexual: machos de cabeza amarillo intenso y cuerpo oscuro.',
    references: REF_HERP,
  },
  {
    num: 373,
    scientificName: 'Sphaerodactylus spp.',
    commonName: 'Gecos enanos de hojarasca',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Sphaerodactylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/174568/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Hojarasca húmeda, corteza caída, bases de troncos y bromelias en bosques húmedos y secos de tierras bajas de Costa Rica (incl. S. homolepis, S. millepunctatus y S. graptolaemus).',
    description:
      'Complejo de gecos diminutos (4–6,5 cm totales) con dedos finos terminados en diminuta almohadilla redondeada, cuerpo esbelto pardo, ocre o moteado y frecuentemente líneas cefálicas claras o manchas escapulares oscuras.',
    ethologyBehavior:
      'Diurnos y crepusculares, muy sigilosos entre capas de hojarasca y musgo, donde depredan colémbolos, ácaros, termitas y hormigas diminutas.',
    reproductionNotes:
      'Ovíparos; ponen un único huevo diminuto de cáscara calcárea rígida en la hojarasca húmeda o bajo cortezas.',
    safetyCurationNotes:
      'Completamente inofensivos. Nota de curaduría: para asignar especie exacta (p. ej. S. homolepis, S. millepunctatus o S. graptolaemus) se requiere foto macro nítida del dorso, cabeza y procedencia geográfica.',
    bioacousticsNotes: 'Silenciosos.',
    featuredNote:
      'Complejo de gecos diminutos de hojarasca en tierras bajas; requiere fotografía macro para determinación específica.',
    references: REF_HERP,
  },

  // =========================================================================
  // MAMÍFEROS (7 nuevas · CBLS-SP-374 a CBLS-SP-380)
  // =========================================================================
  {
    num: 374,
    scientificName: 'Tayassu pecari',
    commonName: 'Chancho de monte / Pecarí barbiblanco',
    taxon: 'Mamíferos',
    orderFamily: 'Artiodactyla · Tayassuidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/361751726/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Grandes bloques de bosque lluvioso primario continuo, principalmente en la Península de Osa (Corcovado) y áreas silvestres remotas.',
    description:
      'Pecarí grande y robusto (25–40 kg) de pelaje negro pardusco uniforme y áspero con un característico parche blanco crema en la mandíbula inferior, mejillas y garganta («barbiblanco»). Carece del collar claro en los hombros del saíno.',
    ethologyBehavior:
      'Altamente gregario; se desplaza en grandes manadas nómadas de 30 a más de 100 individuos que requieren enormes extensiones de bosque intacto para forrajear frutos, semillas, raíces e invertebrados.',
    reproductionNotes:
      'Cría durante todo el año con picos estacionales; gestación de ~158 días y camada típica de 1 a 2 crías rojizas que siguen a la manada desde muy jóvenes.',
    safetyCurationNotes:
      'VULNERABLE (VU) y en estado crítico a nivel nacional por cacería y pérdida de conectividad; en manada pueden ser defensivos si se les acorrala (mantener distancia). Cualquier reporte fuera de Osa requiere revisión curatorial prioritaria.',
    bioacousticsNotes:
      'Las manadas producen un característico chasquido sonoro de colmillos, gruñidos bajos y ladridos de alerta audibles a distancia.',
    featuredNote:
      'Pecarí gregario Vulnerable (VU) indicador de bosques primarios extensos (principalmente Osa / Corcovado).',
    references: REF_MAMM,
  },
  {
    num: 375,
    scientificName: 'Trichechus manatus',
    commonName: 'Manatí del Caribe',
    taxon: 'Mamíferos',
    orderFamily: 'Sirenia · Trichechidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/17174106/medium.jpg',
    altitudinalRange: '0–50 m s. n. m. (canales, ríos lentos y lagunas costeras del Caribe)',
    habitat:
      'Canales costeros de agua dulce y salobre, lagunas y ríos tranquilos con abundante vegetación acuática del Caribe y Llanuras del Norte (Tortuguero, Barra del Colorado, Gandoca y cuenca del San Juan).',
    description:
      'Mamífero acuático herbívoro masivo (2,8–3,6 m; 350–600 kg), cuerpo fusiforme gris pardusco con piel gruesa a menudo cubierta de algas, aletas pectorales flexibles, hocico romo con vibrisas táctiles y una gran cola plana redondeada en forma de paleta.',
    ethologyBehavior:
      'Pacífico, lento y sigiloso; pasta gran parte del día vegetación sumergida y flotante, saliendo brevemente a la superficie cada pocos minutos para respirar.',
    reproductionNotes:
      'Tasa reproductiva muy lenta: gestación de 12–13 meses de una sola cría que permanece junto a la madre entre 1 y 2 años.',
    safetyCurationNotes:
      'VULNERABLE (VU) y Símbolo Nacional de la Fauna Marina de Costa Rica; amenazado por colisiones con embarcaciones rápidas y degradación de canales. Registrar siempre con discreción y sin persecución en bote.',
    bioacousticsNotes:
      'Emite chirridos y silbidos agudos subacuáticos usados en la comunicación entre madre y cría.',
    featuredNote:
      'Símbolo Nacional de Fauna Marina (VU); mamífero acuático herbívoro de los canales del Caribe y norte.',
    references: REF_MAMM,
  },
  {
    num: 377,
    scientificName: 'Myrmecophaga tridactyla',
    commonName: 'Oso hormiguero gigante / Oso caballo',
    taxon: 'Mamíferos',
    orderFamily: 'Pilosa · Myrmecophagidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/108811809/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Bosques lluviosos primarios extensos, humedales forestales y sabanas remotas; en Costa Rica extremadamente raro, con núcleos residuales en la Península de Osa y áreas fronterizas extensas.',
    description:
      'Mamífero terrestre inconfundible (1,8–2,2 m totales; 25–40 kg) con hocico tubular muy largo sin dientes, pelaje grisáceo áspero atravesado por una banda diagonal negra bordeada de blanco en los hombros, enormes garras delanteras y una cola en penacho larguísima.',
    ethologyBehavior:
      'Estrictamente terrestre, diurno o crepuscular; camina apoyando los nudillos para proteger sus garras y usa su lengua pegajosa de hasta 60 cm para consumir miles de hormigas y termitas diariamente.',
    reproductionNotes:
      'Pare una sola cría tras ~190 días de gestación, la cual viaja camuflada sobre la espalda de la madre alineando sus franjas negras durante 6–9 meses.',
    safetyCurationNotes:
      'VULNERABLE (VU) globalmente y EN PELIGRO CRÍTICO en Costa Rica. Jamás acercarse (puede defenderse con sus poderosas garras delanteras si se siente acorralado). Cualquier registro requiere verificación curatorial inmediata y máxima confidencialidad geográfica.',
    bioacousticsNotes: 'Generalmente silencioso; emite resoplidos graves al defenderse.',
    featuredNote:
      'Mamífero terrestre Vulnerable (VU) sumamente escaso en Costa Rica (Osa); prioridad máxima de curaduría y protección.',
    references: REF_MAMM,
  },
  {
    num: 378,
    scientificName: 'Cyclopes didactylus',
    commonName: 'Serafín de platanar / Oso hormiguero sedoso',
    taxon: 'Mamíferos',
    orderFamily: 'Pilosa · Cyclopedidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/111317951/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Dosel y estrato medio de bosques húmedos, manglares, cacaotales y árboles con lianas (como ceibos y guarumos) en tierras bajas húmedas de ambas vertientes.',
    description:
      'El oso hormiguero más pequeño del mundo (35–45 cm totales; apenas 200–400 g), cubierto de pelaje sedoso dorado a gris plateado, ojos negros, hocico corto rosado, dos garras curvas pronunciadas en cada mano y cola prensil.',
    ethologyBehavior:
      'Estrictamente nocturno y arborícola; durante el día duerme enrollado como una bola peluda entre ramas o vainas de ceibo, y por la noche se alimenta casi exclusivamente de hormigas arborícolas.',
    reproductionNotes:
      'Pare una sola cría que resguarda en huecos de árboles o nidos de hojas mientras la madre forrajea por la noche.',
    safetyCurationNotes:
      'Inofensivo y muy frágil al estrés; si se encuentra cruzando un camino o cable, facilitar su retorno a un árbol sin manipular bruscamente.',
    bioacousticsNotes: 'Silencioso; ocasionalmente emite breves silbidos suaves bajo estrés.',
    featuredNote:
      'Pequeño oso hormiguero arborícola de pelaje sedoso dorado y hábitos estrictamente nocturnos en tierras bajas.',
    references: REF_MAMM,
  },
  {
    num: 379,
    scientificName: 'Saimiri oerstedii',
    commonName: 'Mono ardilla / Titi',
    taxon: 'Mamíferos',
    orderFamily: 'Primates · Cebidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'EN',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/621527003/medium.jpg',
    altitudinalRange: '0–500 m s. n. m.',
    habitat:
      'Bosques secundarios densos, manglares, bosques de galería y corredores arbolados costeros del Pacífico Central y Sur (Manuel Antonio, Quepos, Osa y Golfo Dulce).',
    description:
      'El primate más pequeño de Costa Rica (600–950 g), inconfundible por su rostro blanco con hocico negro («máscara»), coronilla negra o gris oscura, espalda y extremidades naranja cobrizo brillante y larga cola no prensil de punta negra.',
    ethologyBehavior:
      'Diurno, sumamente ágil y social; viaja en tropas activas de 20 a 60 individuos a través del estrato medio y bajo cazando insectos, arañas y pequeños frutos.',
    reproductionNotes:
      'Reproducción marcadamente estacional (nacimientos concentrados en febrero–abril); una sola cría que viaja sobre el dorso de la madre.',
    safetyCurationNotes:
      'ESPECIE EN PELIGRO (EN) endémica del Pacífico Central/Sur de Costa Rica y oeste de Panamá; gravemente amenazada por electrocución en tendidos eléctricos y fragmentación. Nunca alimentar.',
    bioacousticsNotes:
      'Amplio repertorio de trinos agudos, píos continuos de contacto grupal y chillidos de alarma ante rapaces.',
    featuredNote:
      'Primate más pequeño del país, En Peligro (EN) y restringido al Pacífico Central/Sur (Manuel Antonio y Osa).',
    references: REF_MAMM,
  },
  {
    num: 380,
    scientificName: 'Eira barbara',
    commonName: 'Tolomuco / Tayra',
    taxon: 'Mamíferos',
    orderFamily: 'Carnivora · Mustelidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/119998678/medium.jpg',
    altitudinalRange: '0–2 200 m s. n. m. (más frecuente en tierras bajas y premontano)',
    habitat:
      'Bosques húmedos, bosques secos, plantaciones con cobertura arbórea y corredores ribereños en todo el país, principalmente en tierras bajas y elevaciones medias.',
    description:
      'Mustélido grande, esbelto y musculoso (3–6 kg; ~1 m con cola tupida) de pelaje pardo oscuro a negro brillante, cabeza y cuello notablemente más claros (grisáceo, canela o beige) y frecuente mancha triangular amarillenta o crema en la garganta.',
    ethologyBehavior:
      'Principalmente diurno y excelente trepador; se desplaza solo o en parejas ágilmente entre el suelo y el dosel cazando roedores, aves, reptiles e insectos, y aprovechando frutos maduros y miel.',
    reproductionNotes:
      'Camadas de 2 a 3 crías criadas en huecos de árboles grandes o troncos caídos tras ~65 días de gestación.',
    safetyCurationNotes:
      'Inofensivo si se observa a distancia. En curaduría, diferenciar claramente del yaguarundí (Herpailurus yagouaroundi) por la cabeza pálida contrastante y cola más frondosa.',
    bioacousticsNotes:
      'Emite ladridos cortos de alerta, chasquidos y gruñidos suaves en interacciones sociales.',
    featuredNote:
      'Mustélido ágil y diurno de cuerpo oscuro y cabeza clara, excelente trepador en bosques de tierras bajas y premontanos.',
    references: REF_MAMM,
  },

  // =========================================================================
  // AVES (13 nuevas · CBLS-SP-381 a CBLS-SP-393)
  // =========================================================================
  {
    num: 381,
    scientificName: 'Ara macao',
    commonName: 'Lapa roja / Guacamaya escarlata',
    taxon: 'Aves',
    orderFamily: 'Psittaciformes · Psittacidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://static.inaturalist.org/photos/67503679/medium.jpg',
    altitudinalRange: '0–600 m s. n. m.',
    habitat:
      'Bosques húmedos costeros, manglares, almendros de playa y bosques ribereños del Pacífico Sur (Osa), Pacífico Central (Carara) y núcleos reintroducidos en el Pacífico Norte y Caribe.',
    description:
      'Guacamaya grande e inconfundible (85–90 cm con cola larguísima), plumaje rojo escarlata brillante con amplias bandas amarillo oro en las alas, plumas de vuelo azul eléctrico, piel facial blanca desnuda y pico superior color marfil.',
    ethologyBehavior:
      'Diurna y monógama; vuela en parejas o pequeños grupos familiares con aleteos profundos y graznidos roncos muy sonoros, alimentándose de semillas duras y frutos (almendro de playa, ceibo, jabillo).',
    reproductionNotes:
      'Anida entre diciembre y mayo en cavidades grandes de árboles emergentes (como Ceiba, Schizolobium y almendros); pone 2 a 4 huevos.',
    safetyCurationNotes:
      'Población amenazada localmente por saqueo de nidos y pérdida de árboles nidíferos; proteger siempre la ubicación exacta de nidos activos en curaduría.',
    bioacousticsNotes:
      'Graznidos roncos, fuertes y estridentes («rraaaak-rraaaak») audibles a más de 1 km mientras vuela sobre el dosel.',
    featuredNote:
      'Guacamaya escarlata emblemática del Pacífico Sur (Osa) y Pacífico Central (Carara); proteger sitios de anidación.',
    references: REF_BIRDS,
  },
  {
    num: 382,
    scientificName: 'Ara ambiguus',
    commonName: 'Lapa verde / Guacamaya verde mayor',
    taxon: 'Aves',
    orderFamily: 'Psittaciformes · Psittacidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'CR',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/251572277/medium.jpeg',
    altitudinalRange: '0–700 m s. n. m.',
    habitat:
      'Bosques lluviosos de tierras bajas y paisajes arbolados con almendros de montaña (Dipteryx oleifera) en la Zona Norte y vertiente Caribe (Sarapiquí, San Carlos, Maquenque y Tortuguero).',
    description:
      'Guacamaya enorme (85–90 cm) de plumaje verde amarillento vibrante, frente rojo escarlata intenso, rabadilla y puntas alares azul celeste, cara blanca rayada con líneas finas oscuras y pico negro macizo.',
    ethologyBehavior:
      'Diurna y de grandes desplazamientos estacionales siguiendo la fructificación del almendro de montaña (Dipteryx oleifera), especie árbol clave para su alimentación y anidación.',
    reproductionNotes:
      'Anida principalmente entre enero y mayo en cavidades de almendros gigantes y otros árboles emergentes del Caribe norte; puesta de 2–3 huevos.',
    safetyCurationNotes:
      'EN PELIGRO CRÍTICO (CR) global y nacional. Registro prioritario de conservación; ocultar siempre árboles de anidación y validar estrictamente cualquier reporte fuera del Caribe norte.',
    bioacousticsNotes:
      'Llamados graves, potentes y roncos similares a los de A. macao pero de timbre más profundo y resonante.',
    featuredNote:
      'Guacamaya En Peligro Crítico (CR) asociada al almendro de montaña en la Zona Norte y Caribe.',
    references: REF_BIRDS,
  },
  {
    num: 383,
    scientificName: 'Amazona autumnalis',
    commonName: 'Loro frentirrojo',
    taxon: 'Aves',
    orderFamily: 'Psittaciformes · Psittacidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/30793351/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Bosques húmedos, bordes arbolados, potreros con árboles altos, manglares y plantaciones frutales de tierras bajas en el Caribe y el Pacífico Sur.',
    description:
      'Loro robusto de tamaño mediano-grande (33–36 cm) con plumaje verde brillante, frente roja intensa, mejillas amarillas, coronilla teñida de azul liláceo, parche rojo en el borde alar y pico bicolor cuerno/oscuro.',
    ethologyBehavior:
      'Diurno, gregario y ruidoso; forma bandadas numerosas al amanecer y atardecer al desplazarse entre dormideros comunales y árboles frutales (palmas, higuerones, mangos y pejibayes).',
    reproductionNotes:
      'Anida de febrero a mayo en cavidades naturales de árboles altos o troncos muertos de palmas (2–4 huevos blancos).',
    safetyCurationNotes:
      'Sufre fuerte presión de extracción ilegal de pichones; no publicar ubicación de cavidades activas.',
    bioacousticsNotes:
      'Repertorio muy bullicioso de chillidos metálicos, gritos disilábicos y parloteos en vuelo.',
    featuredNote:
      'Loro verde de frente roja y mejillas amarillas, común en bandadas ruidosas de tierras bajas húmedas.',
    references: REF_BIRDS,
  },
  {
    num: 384,
    scientificName: 'Amazona farinosa',
    commonName: 'Loro harinoso / Loro real',
    taxon: 'Aves',
    orderFamily: 'Psittaciformes · Psittacidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'NT',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://static.inaturalist.org/photos/390434181/medium.jpg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Dosel de bosques lluviosos primarios y secundarios maduros de tierras bajas del Caribe y del Pacífico Sur (Osa y Golfo Dulce).',
    description:
      'El loro del género Amazona más grande de Costa Rica (38–42 cm), de plumaje verde opaco con un leve tinte blanquecino «harinoso» en nuca y dorso, ancho anillo ocular blanco, coronilla azulada o con tintes amarillos/rojos y espejo alar rojo.',
    ethologyBehavior:
      'Diurno y de vuelo alto sobre el dosel en parejas o bandadas vocales; mucho más dependiente de bosque húmedo bien conservado que A. autumnalis.',
    reproductionNotes:
      'Anida en cavidades elevadas de árboles emergentes del bosque maduro entre febrero y junio (2–3 huevos).',
    safetyCurationNotes:
      'CASI AMENAZADO (NT) por deforestación y tráfico ilegal de mascotas; bioindicador de dosel maduro en tierras bajas.',
    bioacousticsNotes:
      'Vocalizaciones profundas, resonantes y melodiosas («krio-krio», ladridos profundos), más graves que otros loros.',
    featuredNote:
      'Loro gigante Casi Amenazado (NT) con anillo ocular blanco y tinte harinoso, indicador de bosque maduro de tierras bajas.',
    references: REF_BIRDS,
  },
  {
    num: 385,
    scientificName: 'Ramphastos ambiguus',
    commonName: 'Tucán pico de quilla / Dios te dé',
    taxon: 'Aves',
    orderFamily: 'Piciformes · Ramphastidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'NT',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/2964190/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Dosel y bordes de bosques húmedos y muy húmedos de tierras bajas y piedemonte del Caribe y Pacífico Sur (Osa, Carara y estribaciones húmedas).',
    description:
      'El tucán más grande de Costa Rica (53–58 cm), cuerpo negro intenso con pecho y garganta amarillo limón brillante bordeado abajo por una fina línea roja, rabadilla blanca, infracaudales rojas y enorme pico bicolor dividido diagonalmente en amarillo brillante arriba y castaño oscuro abajo.',
    ethologyBehavior:
      'Diurno y social; viaja en grupos pequeños entre árboles frutales del dosel donde cumple un rol clave como dispersor de semillas grandes, además de depredar insectos grandes y ocasionalmente huevos o pichones.',
    reproductionNotes:
      'Anida entre febrero y mayo en huecos altos de árboles vivos o muertos (2–4 huevos blancos incubados por ambos padres).',
    safetyCurationNotes:
      'CASI AMENAZADO (NT). Nota de curaduría: diferenciar de Ramphastos sulfuratus (CBLS-SP-174, pico multicolor verde-naranja-azul-rojo) por el pico estrictamente bicolor amarillo/castaño de R. ambiguus.',
    bioacousticsNotes:
      'Canto inconfundible y resonante de silbidos aflautados descendentes («Dios-te-dé, Dios-te-dé») audibles desde las copas al amanecer y atardecer.',
    featuredNote:
      'Tucán más grande del país (NT) de pico bicolor amarillo/castaño y canto clásico «Dios-te-dé».',
    references: REF_BIRDS,
  },
  {
    num: 386,
    scientificName: 'Pteroglossus torquatus',
    commonName: 'Cusingo / Tucancillo collarejo',
    taxon: 'Aves',
    orderFamily: 'Piciformes · Ramphastidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/2974264/medium.jpg',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Bosques húmedos, bordes de bosque, plantaciones con árboles altos y bosques de galería de la vertiente Caribe, Zona Norte y Pacífico Norte/Central.',
    description:
      'Tucancillo esbelto de cola larga (38–41 cm) con cabeza y dorso negros, rabadilla roja, vientre amarillo brillante cruzado por una mancha negra en el pecho y una banda negra-roja en el abdomen, piel ocular roja y pico largo aserrado color marfil arriba y negro abajo.',
    ethologyBehavior:
      'Diurno y muy social; se desplaza en fila india en grupos familiares de 6 a 12 individuos saltando entre ramas para comer frutos (cecropias, palmas, higuerones) y duerme comunalmente en huecos de árboles.',
    reproductionNotes:
      'Cría cooperativa entre enero y mayo en cavidades de árboles donde varios miembros del grupo ayudan a alimentar a los pichones.',
    safetyCurationNotes:
      'En curaduría, diferenciar claramente del cusingo piquinaranja del Pacífico Sur (Pteroglossus frantzii, pico anaranjado-rojo sin dientes tan marcados).',
    bioacousticsNotes:
      'Llamados agudos y penetrantes tipo «psiiik» o «p’seek» emitidos continuamente por la bandada.',
    featuredNote:
      'Tucancillo gregario de pico aserrado marfil y vientre amarillo con banda ventral roja y negra.',
    references: REF_BIRDS,
  },
  {
    num: 387,
    scientificName: 'Trogon melanocephalus',
    commonName: 'Trogón cabecinegro',
    taxon: 'Aves',
    orderFamily: 'Trogoniformes · Trogonidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/3072814/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Bosques secos, bosques de galería, bordes húmedos, manglares y potreros arbolados del Pacífico Seco (Guanacaste), Pacífico Central y tierras bajas del Caribe norte.',
    description:
      'Trogón mediano (27–29 cm) con cabeza y pecho negro pizarra (grisáceo en la hembra), marcado anillo ocular azul celeste brillante, pico gris azulado pálido, vientre amarillo intenso y parte inferior de la cola blanca con base y puntas negras.',
    ethologyBehavior:
      'Diurno y tranquilo; suele posarse erguido en ramas sombreadas del estrato medio desde donde realiza vuelos cortos para arrancar frutos o atrapar insectos grandes del follaje.',
    reproductionNotes:
      'Excava su nido directamente dentro de termiteros arbóreos activos (Nasutitermes) entre marzo y junio (puesta de 2–3 huevos blancos).',
    safetyCurationNotes:
      'Distinguir de Trogon caligatus (vientre amarillo pero cola finamente barrada y cabeza verde-violácea) por su cabeza completamente negra/gris y anillo ocular celeste.',
    bioacousticsNotes:
      'Serie acelerada de notas nasales cacareantes («kya-kya-kya-kya-kya») que sube ligeramente de ritmo al final.',
    featuredNote:
      'Trogón de tierras bajas con cabeza negra, anillo ocular azul celeste y vientre amarillo; anida en termiteros.',
    references: REF_BIRDS,
  },
  {
    num: 388,
    scientificName: 'Trogon massena',
    commonName: 'Trogón colipizarra',
    taxon: 'Aves',
    orderFamily: 'Trogoniformes · Trogonidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/47531440/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Dosel y estrato medio de bosques lluviosos primarios y maduros de tierras bajas del Caribe y del Pacífico Sur (Osa y Golfo Dulce).',
    description:
      'El trogón de mayor tamaño en tierras bajas costarricenses (32–35 cm). El macho exhibe cabeza, pecho y dorso verde esmeralda metálico, vientre rojo carmesí intenso, pico rojo anaranjado brillante y cola completamente gris pizarra oscuro sin barras blancas; la hembra es gris pizarra con vientre rojo.',
    ethologyBehavior:
      'Diurno y conspicuo por su voz en el interior del bosque húmedo; se alimenta de frutos grandes del dosel (palmas, lauráceas) e insectos voladores.',
    reproductionNotes:
      'Excava cámaras de anidación en termiteros arbóreos o troncos podridos altos entre marzo y julio (2–3 huevos).',
    safetyCurationNotes:
      'Bioindicador de bosques húmedos bien conservados de tierras bajas. Distinguir de Trogon bairdii (pecho azul violáceo y cola blanca por debajo) por el pico rojo-naranja y cola totalmente gris pizarra.',
    bioacousticsNotes:
      'Serie prolongada y monótona de notas graves y nasales («uk-uk-uk-uk-uk») repetidas a ritmo constante.',
    featuredNote:
      'Trogón grande de tierras bajas húmedas con pico rojo-naranja, vientre carmesí y cola totalmente gris pizarra.',
    references: REF_BIRDS,
  },
  {
    num: 389,
    scientificName: 'Momotus momota',
    commonName: 'Bobo / Guardabarranco común',
    taxon: 'Aves',
    orderFamily: 'Coraciiformes · Momotidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/475620583/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques de galería, bordes arbolados, cafetales sombreados y jardines arbolados (complejo Momotus momota / M. lessonii en Costa Rica).',
    description:
      'Ave llamativa de tamaño mediano-grande (38–42 cm) con coronilla negra rodeada de una diadema azul turquesa y violeta brillante, antifaz negro, ojos rojo rubí, dorso verde oliva, pecho verde ocráceo y larga cola terminada en dos raquetas azul turquesa con puntas negras.',
    ethologyBehavior:
      'Diurno y muy activo al amanecer; suele posarse quieto en ramas bajas balanceando la cola como un péndulo antes de lanzarse sobre escarabajos, lagartijas pequeñas y frutos.',
    reproductionNotes:
      'Excava túneles largos (1,5–3 m) en taludes de tierra o barrancos de quebradas entre marzo y junio donde deposita 3–4 huevos blancos.',
    safetyCurationNotes:
      'Nota taxonómica de curaduría: las poblaciones de Costa Rica corresponden históricamente al complejo Momotus momota (actualmente escindido frecuentemente como Momotus lessonii); se conserva el binomio solicitado para compatibilidad.',
    bioacousticsNotes:
      'Doble ulular profundo, hueco y resonante («juu-juut» o «wu-wuu») muy característico al amanecer y atardecer.',
    featuredNote:
      'Guardabarranco de diadema turquesa, ojos rojos y cola en raqueta; complejo taxonómico Momotus momota / lessonii.',
    references: REF_BIRDS,
  },
  {
    num: 390,
    scientificName: 'Egretta tricolor',
    commonName: 'Garceta tricolor',
    taxon: 'Aves',
    orderFamily: 'Pelecaniformes · Ardeidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/149734404/medium.jpeg',
    altitudinalRange: '0–200 m s. n. m.',
    habitat:
      'Manglares, esteros salobres, lagunas costeras, marismas y humedales abiertos en ambas costas de Costa Rica (residentes y migrantes boreales).',
    description:
      'Garza mediana y sumamente esbelta (60–68 cm) de cuello y pico muy finos y largos; dorso, cabeza y cuello gris azulado pizarra contrastando nítidamente con una línea blanca frontal en el cuello y vientre completamente blanco puro.',
    ethologyBehavior:
      'Diurna y solitaria al forrajear; camina y corre con rapidez errática en aguas someras abriendo las alas para crear sombra y capturar peces pequeños y camarones.',
    reproductionNotes:
      'Anida en colonias mixtas sobre árboles de mangle e islotes costeros, construyendo plataformas de ramas donde deposita 3–4 huevos azul verdosos.',
    safetyCurationNotes:
      'Estrictamente asociada a humedales costeros y tierras bajas litorales; muy fácil de diferenciar de Egretta caerulea por su vientre blanco contrastante.',
    bioacousticsNotes:
      'Emite graznidos cortos, secos y nasales al levantar el vuelo o defender su zona de pesca.',
    featuredNote:
      'Garza esbelta de manglares y esteros costeros, inconfundible por su dorso azul pizarra y vientre blanco puro.',
    references: REF_BIRDS,
  },
  {
    num: 391,
    scientificName: 'Platalea ajaja',
    commonName: 'Espátula rosada',
    taxon: 'Aves',
    orderFamily: 'Pelecaniformes · Threskiornithidae',
    regionBiogeografica: 'Marino / Costero',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://static.inaturalist.org/photos/32776247/medium.jpg',
    altitudinalRange: '0–250 m s. n. m.',
    habitat:
      'Manglares, esteros, salinas, lagunas costeras y humedales extensos del Pacífico Seco (Tempisque, Palo Verde), Pacífico Sur y Llanuras del Norte (Caño Negro).',
    description:
      'Ave zancuda espectacular e inconfundible (75–85 cm) de plumaje rosado pálido con hombros y parche pectoral rojo carmín, cabeza desnuda gris verdoso en adultos y pico largo grisáceo fuertemente ensanchado en forma de cuchara o espátula.',
    ethologyBehavior:
      'Diurna y gregaria; vadea en aguas turbias someras barriendo lateralmente el pico semiabierto para detectar por tacto peces pequeños, crustáceos e insectos acuáticos.',
    reproductionNotes:
      'Anida en colonias mixtas en islas de manglar (como Isla Pájaros en el Golfo de Nicoya) durante la estación seca, poniendo 2–4 huevos blanquecinos moteados.',
    safetyCurationNotes:
      'Especie indicadora de la salud de humedales costeros y estuarinos; sensible a la perturbación en colonias de anidación.',
    bioacousticsNotes:
      'Generalmente silenciosa fuera de las colonias, donde emite gruñidos bajos y castañeteos de pico.',
    featuredNote:
      'Zancuda inconfundible de plumaje rosado y pico en espátula, propia de esteros, manglares y humedales costeros.',
    references: REF_BIRDS,
  },
  {
    num: 392,
    scientificName: 'Jabiru mycteria',
    commonName: 'Galán sin ventura / Jabirú',
    taxon: 'Aves',
    orderFamily: 'Ciconiiformes · Ciconiidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/578900/medium.jpg',
    altitudinalRange: '0–200 m s. n. m.',
    habitat:
      'Humedales estacionales, lagunas someras, potreros inundables y cuencas bajas del Pacífico Seco (cuenca del Tempisque y Palo Verde) y Caño Negro en la Zona Norte.',
    description:
      'La cigüeña y ave voladora de mayor envergadura de Costa Rica (altura ~1,3–1,4 m; envergadura hasta 2,6 m). Plumaje enteramente blanco, cabeza y cuello superior desnudos negros con una banda basal roja brillante en el cuello y gigantesco pico negro ligeramente curvado hacia arriba.',
    ethologyBehavior:
      'Diurna; planea a gran altura aprovechando térmicas y vadea pausadamente en lagunas poco profundas capturando peces (como guapotes y anguilas de pantano), anfibios y culebras acuáticas.',
    reproductionNotes:
      'Construye enormes nidos de ramas reutilizados año tras año en la copa de árboles emergentes (ceibos, guanacastes) durante la estación seca (2–4 huevos).',
    safetyCurationNotes:
      'POBLACIÓN EN PELIGRO A NIVEL NACIONAL EN COSTA RICA (muy escasas parejas reproductivas). Prioridad absoluta de conservación y monitoreo; nunca perturbar árboles nidíferos.',
    bioacousticsNotes:
      'Prácticamente muda; se comunica en el nido mediante castañeteo sonoro del pico.',
    featuredNote:
      'Cigüeña gigante blanca con cuello negro-rojo; especie en peligro a nivel nacional, ícono de Palo Verde y Caño Negro.',
    references: REF_BIRDS,
  },
  {
    num: 393,
    scientificName: 'Crax rubra',
    commonName: 'Pavón grande',
    taxon: 'Aves',
    orderFamily: 'Galliformes · Cracidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://static.inaturalist.org/photos/20339117/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Bosques lluviosos primarios y bosques maduros extensos de tierras bajas y piedemonte en ambas vertientes (Osa, Tortuguero, Sarapiquí, Rincón de la Vieja y Guanacaste).',
    description:
      'Ave galliforme gigante y pesada (80–95 cm; 3,5–4,8 kg) con notable cresta de plumas rizadas hacia adelante y marcado dimorfismo sexual: el macho es negro brillante con abdomen blanco y prominente protuberancia amarilla brillante en la base del pico; la hembra es rufo castaño (o fase barrada/oscura) sin protuberancia amarilla.',
    ethologyBehavior:
      'Diurna, terrestre y arborícola; camina sigilosamente por el suelo del bosque recogiendo frutos caídos, semillas grandes e insectos, y se percha en árboles altos al sentirse amenazada o para dormir.',
    reproductionNotes:
      'Anida entre marzo y junio construyendo una plataforma relativamente pequeña de ramas y hojas en árboles del estrato medio (2 huevos blancos grandes).',
    safetyCurationNotes:
      'VULNERABLE (VU) por presión de cacería y fragmentación forestal. Bioindicador clave de bosques poco intervenidos; proteger sitios de observación en zonas vulnerables a cacería.',
    bioacousticsNotes:
      'El macho emite un bramido sumamente grave y retumbante («buuum») difícil de localizar, además de silbidos agudos de contacto o alarma.',
    featuredNote:
      'Crácido gigante Vulnerable (VU) con cresta rizada; bioindicador de bosques maduros y dispersor clave de semillas.',
    references: REF_BIRDS,
  },
  {
    num: 562,
    scientificName: 'Melanerpes hoffmannii',
    commonName: 'Carpintero de Hoffmann',
    taxon: 'Aves',
    orderFamily: 'Piciformes · Picidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/774516745/medium.jpg',
    altitudinalRange: '0–2 100 m s. n. m.',
    habitat:
      'Cafetales con sombra, bordes de bosque, cercas vivas, jardines, potreros arbolados, bosques secundarios y bosques secos o premontanos desde el Pacífico Norte y Valle Central hasta la Zona de los Santos (Tarrazú, Dota y León Cortés).',
    description:
      'Carpintero mediano (18–20 cm; ~62–84 g) de dorso y alas fuertemente barrados en blanco y negro («cebreado»), rabadilla blanca, y cabeza, rostro y partes inferiores beige-grisáceas claras con un distintivo parche amarillo dorado intenso en la nuca y un tinte amarillento en el centro del abdomen. Marcado dimorfismo sexual en la corona: el macho presenta corona roja brillante separada de la nuca amarilla, mientras la hembra tiene la corona gris-beige pálida sin rojo.',
    ethologyBehavior:
      'Diurno, muy conspicuo, activo y adaptable; forrajea en parejas o en solitario trepando troncos, ramas y postes en busca de insectos de corteza (larvas, hormigas, escarabajos), frutas maduras (papaya, guayaba, banano, Cecropia), néctar de flores y comederos.',
    reproductionNotes:
      'Anida entre marzo y julio (con posibles segundas nidadas); ambos sexos excavan cavidades en troncos secos, árboles de poró o postes de madera a mediana altura. La hembra deposita 2 a 4 huevos blancos incubados por ambos progenitores (~14 días) y los polluelos permanecen en el nido cerca de 4 semanas.',
    safetyCurationNotes:
      'Especie residente muy frecuente en cafetales y zonas semiabiertas del CBLS; sus cavidades abandonadas sirven de refugio y nido a aves secundarias (tityras, golondrinas, periquitos y trogones). Curaduría: diferenciar de Melanerpes rubricapillus (carpintero habado, Pacífico Central y Sur, con nuca roja y tinte rojizo abdominal; hibrida localmente en zonas de contacto), de Melanerpes formicivorus (carpintero careto de robledales altos, dorso negro sólido y máscara blanca y negra) y de Melanerpes pucherani (carpintero carinegro, vertiente Caribe, con antifaz negro y frente amarilla).',
    bioacousticsNotes:
      'Emite vocalizaciones nasales, roncas y muy resonantes tipo «wrrr-wrrr» o «churr-churr», además de llamados secos repetidos y tamborileo rápido sobre ramas secas o postes para defender su territorio.',
    featuredNote:
      'Carpintero residente icónico de cafetales, jardines y bosques abiertos, inconfundible por su dorso barrado blanco y negro y su parche nucal amarillo brillante.',
    references: REF_BIRDS,
  },
  {
    num: 611,
    scientificName: 'Todirostrum cinereum',
    commonName: 'Espatulilla común / Titirijí común',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Tyrannidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcROLz0_W2ybssfshyvaG-Jx9PuCjr01KHhNymsk_lctGynesd5-jqqfFhA&s=10',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Cafetales con sombra, jardines, cercas vivas, charrales, potreros arbolados, bordes de bosque y matorrales húmedos o semiabiertos en ambas vertientes, Valle Central y sectores bajos e intermedios del CBLS.',
    description:
      'Mosquerito diminuto y vivaz (9–10 cm; ~6–7 g) de cabeza proporcionalmente grande con pico largo, negro y notoriamente ancho y aplanado en forma de espátula. Corona, rostro y nuca negro azabache contrastando con ojos amarillo pálido muy llamativos, espalda gris oliva, alas negras con dos finas barras amarillas, cola negra estrecha con puntas blancas y partes inferiores enteramente amarillo limón brillante.',
    ethologyBehavior:
      'Diurno, sumamente activo e inquieto; suele desplazarse en parejas saltando lateralmente por ramitas delgadas con la cola levantada y meneándola en abanico mientras caza insectos diminutos (escarabajos, moscas, hormigas aladas y arañitas) del envés de las hojas.',
    reproductionNotes:
      'Anida entre febrero y julio; ambos miembros de la pareja tejen un característico nido colgante en forma de bolsa o pera alargada con entrada lateral cubierta por un pequeño alero y larga «cola» de fibras vegetales, suspendido de una rama delgada a 1–5 m del suelo (2 huevos blancos con finas pintas pardas).',
    safetyCurationNotes:
      'Especie residente frecuente y beneficiosa como controladora natural de pequeños insectos en cafetales y jardines del CBLS. Curaduría: inconfundible por su capucha negra, ojos amarillos, pecho amarillo brillante y pico en espátula; diferenciar de Todirostrum nigriceps (espatulilla cabecinegra, garganta blanca pura y capucha más contrastada, típica de dosel de tierras bajas húmedas) y de Poecilotriccus sylvia (espatulilla gris, cabeza gris y vientre blanquecino).',
    bioacousticsNotes:
      'Emite un característico y rápido trino seco o chasquido agudo tipo «tik-tik-tik» o «prrrt» repetido continuamente mientras forrajea entre el follaje.',
    featuredNote:
      'Diminuto mosquerito de capucha negra, pecho amarillo limón, ojos amarillos y pico en forma de espátula.',
    references: REF_BIRDS,
  },
  {
    num: 612,
    scientificName: 'Amazilia tzacatl',
    commonName: 'Colibrí colirrufo',
    taxon: 'Aves',
    orderFamily: 'Apodiformes · Trochilidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://www.ecoregistros.org/site/images/dataimages/2016/08/21/163250/Amazilia-tzacatl-ECUA3019.JPG',
    altitudinalRange: '0–1 850 m s. n. m.',
    habitat:
      'Jardines, cafetales con sombra, bordes de bosque, cercas vivas, charrales, áreas urbanas arboladas y bosques secundarios desde tierras bajas hasta el Valle Central y sectores bajos e intermedios del CBLS.',
    description:
      'Colibrí mediano-robusto (9,5–11 cm; ~4,5–5,5 g) de plumaje verde esmeralda metálico brillante en dorso, cabeza y pecho, abdomen gris pardo pálido con infracobertoras caudales rufas, y cola distintivamente rufo-castaña intensa con bordes finos bronceados oscuros. Pico recto mediano de color rojo coral con la punta negra (algo más oscuro en la mandíbula superior en hembras y juveniles).',
    ethologyBehavior:
      'Diurno, muy conspicuo y marcadamente territorial; defiende con vigor parches de flores ricas en néctar (Heliconia, Hamelia, Stachytarpheta, Inga, malvaviscos) y comederos, complementando su dieta con pequeños insectos y arañas capturados al vuelo.',
    reproductionNotes:
      'Se reproduce casi todo el año (pico entre enero y agosto); la hembra construye sola una taza compacta de fibras vegetales, telarañas y líquenes fijada en una horquilla a 1–5 m del suelo donde incuba 2 huevos blancos diminutos (~15–16 días).',
    safetyCurationNotes:
      'Uno de los polinizadores más abundantes y resilientes de jardines, cafetales y bordes boscosos de Costa Rica. Curaduría: inconfundible por la combinación de pecho verde esmeralda, pico rojizo con punta negra y cola enteramente rufo-castaña; diferenciar de Saucerottia saucerottei (cola azul-acero oscura sin rufo) y de Amazilia rutila (partes inferiores canela-rufo uniformes en lugar de verde).',
    bioacousticsNotes:
      'Emite frecuentes llamados secos y metálicos tipo «tsip-tsip-tsip» o parloteos rápidos agresivos al defender flores y bebederos, además de un canto agudo y repetitivo («tsii-tsii-tsiu»).',
    featuredNote:
      'Colibrí residente muy común y territorial, inconfundible por su pecho verde brillante, pico rojo con punta negra y cola rufo-castaña.',
    references: REF_BIRDS,
  },
  // =========================================================================
  // AVES — PÁJAROS ESTACA / NYCTIBIIDAE (3 nuevas · CBLS-SP-613 a CBLS-SP-615)
  // =========================================================================
  {
    num: 613,
    scientificName: 'Nyctibius grandis',
    commonName: 'Pájaro estaca mayor',
    taxon: 'Aves',
    orderFamily: 'Nyctibiiformes · Nyctibiidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/691164722/medium.jpg',
    altitudinalRange: '0–600 m s. n. m.',
    habitat:
      'Bosques húmedos primarios y secundarios maduros, claros boscosos y bordes en áreas bajas de la vertiente Caribe y Pacífico Sur; percha diurna en ramas gruesas o tocones altos y caza aérea nocturna de insectos grandes.',
    description:
      'El miembro más grande de la familia Nyctibiidae en Costa Rica (48–56 cm; ~450–620 g), de silueta corpulenta, cabeza ancha, ojos muy grandes y oscuros (iris pardo oscuro sin anillo amarillo brillante) y boca sumamente amplia con pico corto. Plumaje sumamente críptico de tono blanquecino, crema y gris pálido finamente vermiculado y moteado de negro, pardo y ante, simulando corteza clara o liquen en ramas altas.',
    ethologyBehavior:
      'Estrictamente nocturno y solitario; durante el día descansa completamente inmóvil en posición semierecta sobre ramas horizontales gruesas o tocones elevados confiando en su camuflaje. Al anochecer realiza salidas aéreas cortas y silenciosas desde perchas altas del dosel para capturar escarabajos grandes, saltamontes, polillas gigantes y ocasionalmente pequeños murciélagos.',
    reproductionNotes:
      'No construye nido; la hembra deposita un único huevo blanco con manchas pardo-lila directamente en una pequeña depresión o hendidura de una rama gruesa o tocón elevado (10–25 m de altura), donde ambos adultos se turnan para incubarlo (~30–33 días) manteniendo postura mimética de rama rota.',
    safetyCurationNotes:
      'Especie propia de tierras bajas húmedas fuera del rango montano habitual del CBLS (registrar con ambitoRegistro: "externo" en giras de tierras bajas). Curaduría: inconfundible por su gran tamaño (casi el doble que N. griseus), plumaje notoriamente más claro y blanquecino, ojos oscuros (no amarillo brillante) y canto gutural grave y áspero; diferenciar de Nyctibius jamaicensis y Nyctibius griseus, más pequeños, más pardos/grisáceos y de ojos amarillos llamativos.',
    bioacousticsNotes:
      'Vocalización nocturna profunda, ronca y gutural tipo «baaaaoo» o «orr-oorr» con calidad áspera de rana o garza, emitida con mayor frecuencia en noches de luna llena.',
    featuredNote:
      'El pájaro estaca más grande de Costa Rica, de plumaje claro críptico y ojos oscuros; cazador aéreo nocturno del dosel de tierras bajas húmedas.',
    references: REF_BIRDS,
  },
  {
    num: 614,
    scientificName: 'Nyctibius jamaicensis',
    commonName: 'Pájaro estaca norteño',
    taxon: 'Aves',
    orderFamily: 'Nyctibiiformes · Nyctibiidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://static.inaturalist.org/photos/258420329/medium.jpeg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Tierras Bajas / Premontano: bosques húmedos y secos, bordes boscosos, áreas semiabiertas, bosques de galería y zonas arboladas; adopta postura críptica vertical durante el día sobre tocones, ramas quebradas o postes.',
    description:
      'Pájaro estaca mediano-grande (38–46 cm; ~210–330 g) de cabeza ancha, enormes ojos amarillo dorado intenso (con reflejo ocular rojizo-anaranjado fuerte a la linterna) y cola larga. Plumaje críptico pardo grisáceo a pardo canela con estrías negras gruesas en corona, dorso y pecho, finas barras oscuras en la cola y un parche claro moteado en las cobertoras alares; muestra diminutas hendiduras en los párpados superiores que le permiten percibir movimiento con los ojos cerrados.',
    ethologyBehavior:
      'Nocturno y crepuscular; durante el día se posa erguido en el extremo de una rama seca o poste con el pico apuntando al cielo, los ojos cerrados y el plumaje comprimido hasta parecer la prolongación del tronco. De noche caza al vuelo desde perchas expuestas atrapando escarabajos, polillas grandes, termitas aladas y otros insectos nocturnos.',
    reproductionNotes:
      'No elabora estructura de nido; coloca un solo huevo blanco manchado de pardo y gris en una concavidad natural de una rama rota o tocón a 3–15 m de altura. El polluelo nace cubierto de plumón blanco y adopta la postura rígida de rama seca desde temprana edad.',
    safetyCurationNotes:
      'Distribución en Tierras Bajas / Premontano (muy típico del Pacífico Seco, Pacífico Central, Valle Central y zonas arboladas bajas/premontanas; si se documenta en sectores premontanos dentro del polígono CBLS validar con evidencia acústica o fotográfica clara, y usar ambitoRegistro: "externo" en giras fuera del corredor). Curaduría: visualmente casi idéntico a Nyctibius griseus, aunque ligeramente más grande y con tonos algo más contrastados; la separación definitiva en campo es vocal (N. jamaicensis emite un sonido áspero y gutural «kwaaah-kwaaah», mientras N. griseus emite silbidos lastimeros descendentes).',
    bioacousticsNotes:
      'Emite un llamado nocturno ronco, áspero y nasal tipo «kwaaaah» o «rraaah-rraaah» repetido lentamente, completamente distinto de los silbidos melancólicos de Nyctibius griseus.',
    featuredNote:
      'Maestro del camuflaje vertical en tierras bajas y premontano, separable de N. griseus principalmente por su voz ronca y gutural.',
    references: REF_BIRDS,
  },
  {
    num: 615,
    scientificName: 'Nyctibius griseus',
    commonName: 'Pájaro estaca común',
    taxon: 'Aves',
    orderFamily: 'Nyctibiiformes · Nyctibiidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/508102028/medium.jpg',
    altitudinalRange: '0–1 250 m s. n. m.',
    habitat:
      'Tierras Bajas / Premontano: bordes de bosque húmedo, arboledas despejadas, potreros arbolados, cafetales con sombra y áreas agrícolas arboladas hasta cerca de 1 250 m s. n. m.',
    description:
      'Pájaro estaca mediano (33–38 cm; ~145–205 g) de silueta estilizada, cola larga, boca muy ancha con pico diminuto y enormes ojos amarillo brillante. Plumaje críptico gris pardusco a castaño grisáceo con finas estrías negruzcas, manchas oscuras dispersas en el pecho y estrechas barras pálidas en la cola; al adoptar postura defensiva estira el cuerpo verticalmente con el pico hacia arriba imitando una estaca o rama quebrada.',
    ethologyBehavior:
      'Estrictamente nocturno; pasa las horas diurnas completamente inmóvil en tocones, postes de cerca o ramas secas expuestas. Al caer la tarde inicia vuelos breves en bucle desde perchas despejadas para capturar escarabajos, polillas, saltamontes y hormigas o termitas aladas.',
    reproductionNotes:
      'Deposita un único huevo blanco con motas pardas y violáceas directamente sobre una pequeña depresión en el extremo de un tocón o rama horizontal (3–15 m del suelo); ambos padres comparten la incubación (~30–33 días) y alimentan al pichón por regurgitación nocturna durante ~7 semanas.',
    safetyCurationNotes:
      'Distribución en Tierras Bajas / Premontano hasta cerca de 1 250 m s. n. m. (común en ambas vertientes húmedas y sectores bajos del Pacífico Central/Sur; puede rozar los bordes premontanos más bajos cercanos al CBLS; usar ambitoRegistro: "externo" fuera del polígono oficial). Curaduría: muy similar en plumaje a Nyctibius jamaicensis (algo menor y más grisáceo en promedio); la identificación más confiable en campo es su famoso canto nocturno de notas silbadas descendentes y melancólicas.',
    bioacousticsNotes:
      'Inconfundible serie nocturna de 5 a 7 silbidos claros, aflautados y melancólicos que descienden progresivamente en tono y volumen («puuu-pu-pu-pu-pu»), especialmente frecuente en noches despejadas de luna.',
    featuredNote:
      'Famoso por su mimetismo perfecto de rama rota durante el día y su inconfundible serie nocturna de silbidos descendentes melancólicos.',
    references: REF_BIRDS,
  },
  // =========================================================================
  // AVES — MOCHUELOS / STRIGIDAE (2 nuevas · CBLS-SP-616 a CBLS-SP-617;
  // Glaucidium costaricanum ya existe como CBLS-SP-035)
  // =========================================================================
  {
    num: 616,
    scientificName: 'Glaucidium griseiceps',
    commonName: 'Mochuelo centroamericano',
    taxon: 'Aves',
    orderFamily: 'Strigiformes · Strigidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/14063209/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Tierras Bajas (Caribe / Sur): dosel, subdosel y bordes de bosques húmedos primarios y secundarios altos en tierras bajas de la vertiente Caribe y el Pacífico Sur; es el búho más pequeño de Costa Rica (~14–15 cm).',
    description:
      'El búho más pequeño de Costa Rica (14–15 cm; ~45–56 g), de cabeza proporcionalmente redondeada sin penachos auriculares, ojos amarillo brillante, pico amarillo verdoso y característicos «ojos falsos» negros bordeados de blanco en la nuca. Presenta corona y cabeza gris pardusco finamente salpicadas de diminutos puntos blancos (no rayas largas), dorso pardo cálido a castaño sin manchas marcadas, cola corta oscura con 2 a 4 barras pálidas estrechas y partes inferiores blancas con densas estrías pardo-rufas en pecho y flancos.',
    ethologyBehavior:
      'Activo tanto durante el día (especialmente al amanecer y media mañana) como al crepúsculo y la noche; permanece posado alto en el subdosel y dosel boscoso, donde frecuentemente es acosado por bandadas de pequeñas aves paseriformes. Caza al acecho insectos grandes (cigarra, escarabajos), arañas, lagartijas pequeñas y aves diminutas.',
    reproductionNotes:
      'Anida durante la estación seca e inicio de lluvias (marzo a junio) en cavidades naturales de árboles altos o huecos abandonados por carpinteros en el estrato medio-alto del bosque; deposita usualmente de 2 a 4 huevos blancos incubados principalmente por la hembra.',
    safetyCurationNotes:
      'Propio de bosques húmedos de Tierras Bajas (Caribe / Sur), fuera del rango montano habitual del CBLS (registrar con ambitoRegistro: "externo" en giras de tierras bajas). Curaduría: diferenciar de Glaucidium brasilianum (ligeramente mayor, de áreas abiertas/secas, con corona finamente rayada en vez de punteada y cola más larga con 5–7 barras) y de Glaucidium costaricanum (restringido a bosques nubosos y montanos altos de Costa Rica y oeste de Panamá, con dorso moteado y canto distinto).',
    bioacousticsNotes:
      'Emite una serie corta y muy característica de 2 a 4 silbidos huecos, pausados y ligeramente ascendentes tipo «hu-hu-hu» (tras una breve pausa repite la frase), más breve y menos monótona que la larga serie de G. brasilianum.',
    featuredNote:
      'El búho más pequeño de Costa Rica (~14–15 cm), habitante del dosel húmedo de tierras bajas (Caribe / Sur) con «ojos falsos» en la nuca.',
    references: REF_BIRDS,
  },
  {
    num: 617,
    scientificName: 'Glaucidium brasilianum',
    commonName: 'Mochuelo ferrugíneo',
    taxon: 'Aves',
    orderFamily: 'Strigiformes · Strigidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurno/nocturno',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/561953598/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Pacífico / Valle Central / Premontano: áreas abiertas, bosque seco, bosques de galería, bordes de bosque, potreros arbolados, cafetales con sombra y zonas arboladas semiabiertas; de hábitos parcialmente diurnos (~16–17 cm).',
    description:
      'Búho pigmeo compacto y audaz (16–17 cm; ~55–75 g) sin penachos auriculares, de ojos amarillo intenso, pico amarillo verdoso y marcado par de manchas negras bordeadas de blanco en la nuca («ojos falsos»). Exhibe polimorfismo de coloración (morfo pardo grisáceo y morfo rufo-ferrugíneo), con corona finamente estriada de blanquecino o ante, dorso moteado de claro, cola relativamente larga con 5 a 7 barras claras/oscuras y vientre blanco con fuertes estrías longitudinales pardas o rufas.',
    ethologyBehavior:
      'Marcadamente diurno y crepuscular además de nocturno; suele posarse en ramas expuestas o cercas vivas meneando la cola lateralmente cuando está alerta, provocando frecuentes respuestas de acoso («mobbing») de colibríes y pequeñas aves. Depredador sumamente ágil de insectos grandes, lagartijas, pequeños roedores y aves pequeñas.',
    reproductionNotes:
      'Se reproduce entre febrero y junio utilizando cavidades naturales en troncos, cactus arborescentes o nidos abandonados de carpinteros (especialmente Melanerpes) a mediana altura; la hembra incuba de 3 a 4 huevos blancos durante ~28 días mientras el macho aporta presas.',
    safetyCurationNotes:
      'Distribución principal en Pacífico / Valle Central / Premontano (muy común en bosque seco, Pacífico Central y cafetales del Valle Central; puede alcanzar bordes premontanos bajos colindantes al CBLS, por lo que cualquier reporte dentro del corredor debe respaldarse con foto o audio claro, y fuera del corredor registrar con ambitoRegistro: "externo"). Curaduría: separar de Glaucidium costaricanum (propio de bosques nubosos y montanos altos del CBLS/Talamanca, con corona punteada en lugar de estriada y flancos manchados) y de Glaucidium griseiceps (más pequeño, de dosel húmedo de tierras bajas, corona gris punteada y cola corta).',
    bioacousticsNotes:
      'Emite largas series rítmicas y monótonas de 10 a 30+ silbidos cortos, huecos y constantes a un mismo tono («pu-pu-pu-pu-pu-pu...», ~2–3 notas por segundo), audibles con frecuencia a plena luz del día.',
    featuredNote:
      'Búho pigmeo parcialmente diurno (~16–17 cm) del Pacífico, Valle Central y premontano, reconocible por su corona estriada y largas series de silbidos.',
    references: REF_BIRDS,
  },
  // =========================================================================
  // AVES — PASSERELLIDAE (1 nueva · CBLS-SP-618)
  // =========================================================================
  {
    num: 618,
    scientificName: 'Zonotrichia capensis',
    commonName: 'Comemaíz',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Passerellidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/321114171/900',
    altitudinalRange:
      'Desde ~600 m hasta >3.000 m s. n. m. (muy común en la Zona de los Santos)',
    habitat:
      'Jardines, cafetales, potreros arbolados, bordes de bosque, pueblos y áreas abiertas de montaña (CBLS / Valle Central / Tierras Altas).',
    description:
      'Gorrión residente muy común de ~13–15 cm, reconocible por su pequeña cresta gris con franjas negras laterales, collar nucal rufo (canela) llamativo y vientre claro. Suele alimentarse en el suelo de semillas e insectos.',
    ethologyBehavior:
      'Diurno, confiado y activo desde el amanecer; forrajea principalmente en el suelo dando saltos cortos en busca de semillas, granos e insectos, y se posa en cafetos, cercas y ramas expuestas para vocalizar.',
    reproductionNotes:
      'Se reproduce durante gran parte del año (picos entre marzo y septiembre en tierras medias y altas); construye un nido en forma de taza con pastos y raicillas en arbustos bajos, cafetos o taludes, donde deposita 2 a 3 huevos celestes moteados de pardo.',
    safetyCurationNotes:
      'Especie típica y abundante en Tarrazú, Dota y León Cortés (ambitoRegistro: "cbls"); región CBLS / Valle Central / Tierras Altas. Su canto melodioso suele escucharse al amanecer desde perchas expuestas.',
    bioacousticsNotes:
      'Canto claro, dulce y melodioso audible especialmente al amanecer desde perchas expuestas, compuesto habitualmente por 2 a 3 notas silbadas seguidas de un breve trino vibrante.',
    featuredNote:
      'Gorrión residente icónico de la Zona de los Santos, Valle Central y Tierras Altas, reconocible por su pequeña cresta gris y collar nucal rufo.',
    references: REF_BIRDS,
    fotoCredito:
      'Cornell Lab of Ornithology / Macaulay Library (Asset 321114171)',
    fotoFuenteUrl:
      'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/321114171/900',
  },
  // =========================================================================
  // REPTILES — SERPIENTES / DIPSADIDAE (1 nueva · CBLS-SP-619)
  // =========================================================================
  {
    num: 619,
    scientificName: 'Xenodon rabdocephalus',
    commonName: 'Falsa terciopelo / Sapera',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dipsadidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://api.gbif.org/v1/image/cache/x800/occurrence/2850817671/media/400982593485bd250397cd51e641e823',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Bosques húmedos y muy húmedos, bosques secundarios, bordes de quebrada, potreros arbolados, cafetales y zonas premontanas en ambas vertientes (Caribe y Pacífico, incluyendo estribaciones colindantes con Los Santos).',
    description:
      'Serpiente robusta de tamaño mediano (50–90 cm) famosa por su parecido con la terciopelo (Bothrops asper). Presenta dorso pardo, grisáceo, ocre o rojizo con manchas transversales oscuras en forma de reloj de arena o bandas irregulares bordeadas de claro, escamas dorsales lisas dispuestas en hileras oblicuas y vientre crema moteado. A diferencia de las víboras, carece de foseta loreal termosensible y tiene pupila redonda y cabeza con grandes placas simétricas.',
    ethologyBehavior:
      'Terrestre y principalmente diurna; especialista en cazar sapos (Bufonidae, como Rhinella horribilis) y ranas terrestres, usando dientes maxilares posteriores agrandados para desinflar a sus presas. Ante amenaza exhibe mimetismo defensivo batesiano: aplana notablemente la cabeza y el cuello adoptando forma triangular similar a Bothrops asper, aunque rara vez intenta morder.',
    reproductionNotes:
      'Ovípara; la hembra deposita entre 5 y 14 huevos bajo hojarasca húmeda, troncos en descomposición o suelo suelto durante la época lluviosa.',
    safetyCurationNotes:
      'NO ES DE IMPORTANCIA MÉDICA (opistoglifa inofensiva para el ser humano; no requiere suero antiofídico). Curaduría y seguridad en campo: pese a ser inofensiva, se confunde frecuentemente con Bothrops asper (terciopelo) por su patrón dorsal y su conducta de aplanar la cabeza. Nunca manipular sin confirmación; para separarla en fotografía verificar pupila redonda (vertical en terciopelo), ausencia de foseta loreal, escamas dorsales lisas y grandes escamas cefálicas simétricas.',
    bioacousticsNotes:
      'Sin vocalización; al sentirse amenazada puede soplar suavemente mientras aplana el cuello y la cabeza.',
    featuredNote:
      'Culebra sapera inofensiva de escamas lisas y pupila redonda, célebre por imitar defensivamente a la terciopelo al aplanar su cabeza.',
    references: REF_HERP,
    fotoCredito: 'Diana-Terry Hibbitts · iNaturalist / GBIF',
    fotoLicencia: 'CC BY-NC 4.0',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/56454785',
  },
  // =========================================================================
  // AVES — TURDIDAE (1 nueva · CBLS-SP-620)
  // =========================================================================
  {
    num: 620,
    scientificName: 'Turdus plebejus',
    commonName: 'Yigüirro de montaña / Mirlo de montaña',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Turdidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/774929495/medium.jpg',
    altitudinalRange: '~1.800–3.500 m s. n. m.',
    habitat:
      'Robledales (Quercus), bosques nubosos y bordes con árboles frutales en el eje El Empalme – Zona de los Santos – Cerro de la Muerte – Pérez Zeledón.',
    description:
      'Zorzal robusto (~24 cm) de color gris pardo uniforme y pico/patas oscuros, con fino estriado oscuro en la garganta pálida; común en bandadas pequeñas y bulliciosas en partes altas, especialmente alrededor de árboles frutales de bosque nuboso.',
    ethologyBehavior:
      'Diurno, gregario fuera de la época reproductiva y muy activo en el dosel y estrato medio de robledales y bordes de bosque; realiza desplazamientos altitudinales cortos siguiendo la fructificación de aguacatillos (Lauraceae), moras y frutales montanos.',
    reproductionNotes:
      'Se reproduce principalmente entre marzo y junio; construye un nido voluminoso en forma de taza con musgo, raicillas y barro sobre ramas cubiertas de epífitas, donde pone 2 a 3 huevos azul-verdosos.',
    safetyCurationNotes:
      'Especie residente típica de tierras altas del CBLS (ambitoRegistro: "cbls"). Diferenciar del yigüirro común (Turdus grayi) por tono más grisáceo y pico oscuro en lugar de amarillo, y del mirlo negruzco (Turdus nigrescens) por ausencia de anillo ocular, pico y patas anaranjadas.',
    bioacousticsNotes:
      'Canto repetitivo y rítmico de frases cortas algo rasposas o agudas desde el dosel, junto con llamados nasales y notas «wit-wit» en bandadas en vuelo.',
    featuredNote:
      'Zorzal robusto (~24 cm) de color gris pardo uniforme y pico oscuro, típico de robledales y bosques nubosos del CBLS y Cerro de la Muerte.',
    references: REF_BIRDS,
    fotoCredito: 'Daniel Z · iNaturalist (San Gerardo de Dota)',
    fotoLicencia: 'CC BY',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/420399982',
  },
  // =========================================================================
  // AVES — ALCEDINIDAE / MARTINES PESCADORES (2 nuevas · CBLS-SP-621 a CBLS-SP-622)
  // =========================================================================
  {
    num: 621,
    scientificName: 'Chloroceryle americana',
    commonName: 'Martín pescador verde',
    taxon: 'Aves',
    orderFamily: 'Coraciiformes · Alcedinidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/776173082/medium.jpg',
    altitudinalRange: '0–1 800+ m s. n. m.',
    habitat:
      'Ríos, quebradas limpias con vegetación ribereña, lagunas, canales y cuencas de corredores biológicos (Cuencas / Corredores · CBLS).',
    description:
      'Martín pescador pequeño (~19–20 cm) de dorso verde oscuro metálico con manchas blancas en las alas, collar blanco nítido y pico largo, recto y oscuro. El macho presenta una ancha banda pectoral rufo-castaña, mientras que la hembra luce una o dos bandas pectorales verde oscuro moteadas sobre fondo blanco.',
    ethologyBehavior:
      'Diurno y solitario o en parejas; permanece posado discretamente en ramas bajas, rocas o raíces sobre el agua y se zambulle en picada corta para capturar peces pequeños, renacuajos e invertebrados acuáticos.',
    reproductionNotes:
      'Excava túneles horizontales de 60–100 cm en paredones arenosos o taludes de tierra junto a quebradas y ríos, donde deposita de 3 a 5 huevos blancos incubados por ambos progenitores.',
    safetyCurationNotes:
      'Especie residente indicadora de salud ribereña en cuencas y quebradas del CBLS (ambitoRegistro: "cbls" · corredor: Cuencas / Corredores). Diferenciar de Chloroceryle amazona (notablemente más grande, ~30 cm, sin manchas blancas conspicuas en las alas) y de Chloroceryle aenea (diminuto, ~13 cm, con vientre completamente rufo).',
    bioacousticsNotes:
      'Emite un chasquido metálico agudo y seco («tik-tik» o «chit-chit», similar al golpe de dos piedritas) especialmente al volar a ras del agua.',
    featuredNote:
      'Martín pescador pequeño (~20 cm) de dorso verde metálico con manchas alares blancas y collar blanco, asociado a quebradas y cuencas del CBLS.',
    references: REF_BIRDS,
    fotoCredito: 'Thomas Menut · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/421009787',
  },
  {
    num: 622,
    scientificName: 'Megaceryle torquata',
    commonName: 'Martín pescador grande',
    taxon: 'Aves',
    orderFamily: 'Coraciiformes · Alcedinidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/774980267/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Ríos caudalosos, embalses, esteros, humedales, lagunas y cuencas abiertas de tierras bajas y piedemonte (ambitoRegistro: "externo" · Cuencas).',
    description:
      'El martín pescador más grande de Costa Rica (~38–42 cm), inconfundible por su gran tamaño, cresta desgreñada gris azulada, pico masivo y collar blanco completo. Dorso gris azulado y partes inferiores extensamente rufo-castañas (la hembra presenta además una banda pectoral gris azulada bordeada de blanco).',
    ethologyBehavior:
      'Diurno, conspicuo y territorial; se posa en perchas altas y expuestas (ramas secas, cables o árboles ribereños) desde donde se lanza en picada profunda para atrapar peces medianos, cangrejos y anfibios.',
    reproductionNotes:
      'Excava profundos túneles de 1,5 a 2,5 m en barrancos de tierra junto a ríos o caminos cercanos al agua; la puesta consiste en 3 a 5 huevos blancos incubados por ambos padres.',
    safetyCurationNotes:
      'Especie residente de cuencas amplias de tierras bajas y medias (ambitoRegistro: "externo" · corredor: Cuencas). Separar del martín pescador norteño migratorio (Megaceryle alcyon), más pequeño (~30 cm) y con vientre mayormente blanco en lugar de rufo extenso.',
    bioacousticsNotes:
      'Vocalización fuerte, ronca y estrepitosa tipo matraca («klek-klek-klek» o «krrek-krrek»), audible a gran distancia mientras sobrevuela el cauce.',
    featuredNote:
      'El martín pescador más grande del país (~40 cm), de dorso gris azulado, cresta pronunciada y vientre rufo extenso en ríos y cuencas.',
    references: REF_BIRDS,
    fotoCredito: 'DiegoH · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/420429411',
  },
  // =========================================================================
  // AVES — LOTE 2 (5 nuevas · CBLS-SP-623 a CBLS-SP-627)
  // =========================================================================
  {
    num: 623,
    scientificName: 'Patagioenas speciosa',
    commonName: 'Paloma escamosa',
    taxon: 'Aves',
    orderFamily: 'Columbiformes · Columbidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/743519535/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Bordes de bosque húmedo, bosques secundarios altos, claros arbolados, cafetales con sombra y corredores boscosos (Bordes / Corredores · CBLS).',
    description:
      'Paloma robusta de dosel (~30–34 cm) fácilmente reconocible por su intenso patrón escamado blanco y negro-púrpura en cuello y pecho, dorso y alas pardo-vinoso en el macho (más pardo en la hembra) y pico rojo coral llamativo con la punta pálida.',
    ethologyBehavior:
      'Diurna y arborícola; suele posarse en copas altas y bordes soleados al amanecer para vocalizar y alimentarse de frutos y bayas en árboles de bosque húmedo y secundario.',
    reproductionNotes:
      'Construye una plataforma ligera de ramitas en arbustos altos, helechos o árboles de borde de bosque; usualmente deposita un solo huevo blanco incubado por ambos padres.',
    safetyCurationNotes:
      'Especie residente de bordes y corredores húmedos (ambitoRegistro: "cbls" · corredor: Bordes / Corredores). Inconfundible entre las palomas del género Patagioenas por el escamado nítido de pecho y cuello combinado con el pico rojo vivo.',
    bioacousticsNotes:
      'Canto grave, profundo y rítmico desde copas altas («cu-cu-cuú... cu-cuú»), audible a buena distancia en mañanas húmedas.',
    featuredNote:
      'Paloma grande de dosel con distintivo escamado blanco y negro en cuello/pecho y pico rojo coral, propia de bordes y corredores húmedos.',
    references: REF_BIRDS,
    fotoCredito: 'Richard Moreira Campos · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/404842866',
  },
  {
    num: 624,
    scientificName: 'Pionus menstruus',
    commonName: 'Cotorra cabeciazul',
    taxon: 'Aves',
    orderFamily: 'Psittaciformes · Psittacidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/759708976/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques secundarios, bordes de montaña, cafetales con árboles de sombra y zonas arboladas (Bosque húmedo / CBLS).',
    description:
      'Loro mediano de cola corta (~24–28 cm) con cabeza, cuello y parte superior del pecho de color azul brillante, mancha auricular negruzca, cuerpo verde vibrante con reflejos bronceados en las coberteras alares y llamativas plumas infracaudales rojas.',
    ethologyBehavior:
      'Diurna, gregaria y ruidosa; vuela en parejas o bandadas rápidas sobre el dosel con aleteos profundos y pausados, alimentándose de frutos, semillas y flores en árboles altos.',
    reproductionNotes:
      'Anida entre febrero y mayo en cavidades naturales de árboles altos o palmas muertas, donde pone de 3 a 4 huevos blancos.',
    safetyCurationNotes:
      'Especie residente de bosque húmedo y piedemonte (ambitoRegistro: "cbls" · corredor: Bosque húmedo / CBLS). Separar de Pionus senilis (corona blanca y garganta/pecho azul más oscuro) por la cabeza completamente azul brillante de P. menstruus.',
    bioacousticsNotes:
      'Llamados chillones, agudos y repetitivos en vuelo («kriik-kriik-kreeek»), más suaves y nasales que los de las loras del género Amazona.',
    featuredNote:
      'Loro mediano de cola corta con cabeza completamente azul brillante y coberteras infracaudales rojas, frecuente en bosques húmedos y bordes.',
    references: REF_BIRDS,
    fotoCredito: 'Tracy Drake · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/412844999',
  },
  {
    num: 625,
    scientificName: 'Calocitta formosa',
    commonName: 'Urraca copetona',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Corvidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/776821254/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosques secos tropicales, bosques de galería, potreros arbolados, bordes de caminos y jardines de la vertiente Pacífica norte y central (ambitoRegistro: "externo" · Guanacaste / Tempisque).',
    description:
      'Córvido grande y sumamente vistoso (~43–56 cm incluida su larguísima cola escalonada con puntas blancas), con larga cresta rizada negra/azul sobre la corona, dorso azul turquesa suave, cara y partes inferiores blancas y un estrecho collar pectoral negro.',
    ethologyBehavior:
      'Diurna, muy sociable, ruidosa y oportunista; se desplaza en grupos familiares cooperativos buscando insectos grandes, frutos, semillas, huevos y pequeños vertebrados.',
    reproductionNotes:
      'Cría cooperativa durante la estación seca e inicios de lluvias; construye un nido voluminoso de ramitas en árboles espinosos o frondosos donde pone de 3 a 4 huevos moteados.',
    safetyCurationNotes:
      'Especie emblemática del Pacífico Seco y cuenca del Tempisque (ambitoRegistro: "externo" · corredor: Guanacaste / Tempisque). Inconfundible por su larga cresta recurvada y plumaje azul cielo y blanco.',
    bioacousticsNotes:
      'Amplio repertorio de graznidos fuertes, reclamos nasales («yiaa-yiaa»), silbidos aflautados y notas metálicas emitidas en coro por el grupo.',
    featuredNote:
      'Córvido emblemático de Guanacaste y el Tempisque, inconfundible por su larga cresta rizada, cola extensa y plumaje azul cielo con blanco.',
    references: REF_BIRDS,
    fotoCredito: 'tprop12 · iNaturalist (Guanacaste, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/421319422',
  },
  {
    num: 626,
    scientificName: 'Saltator grandis',
    commonName: 'Saltador grisáceo',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Thraupidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/775552796/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bordes de bosque, cafetales, charrales, cercas vivas, jardines y potreros arbolados (Bordes / Cafetales · CBLS).',
    description:
      'Paseriforme robusto de pico grueso negruzco (~20–21 cm), dorso gris pizarra uniforme, ceja blanca corta bien marcada, garganta blanca bordeada por bigoteras negras y vientre ante-canela (antes tratado como parte de Saltator coerulescens).',
    ethologyBehavior:
      'Diurno, activo en parejas o solitario en arbustos, cafetos y cercas vivas; consume frutos, brotes tiernos, flores, hojas jóvenes e insectos.',
    reproductionNotes:
      'Anida entre marzo y agosto construyendo una taza voluminosa de ramitas, hojas y zarcillos a baja o mediana altura, donde deposita 2 huevos azul-celeste con trazos negros en el polo ancho.',
    safetyCurationNotes:
      'Especie residente común en bordes y cafetales del CBLS y Valle Central (ambitoRegistro: "cbls" · corredor: Bordes / Cafetales). Diferenciar de Saltator maximus (dorso verde oliva brillante en lugar de gris) y de Saltator striatipectus (pecho estriado y menor tamaño).',
    bioacousticsNotes:
      'Canto claro, alegre y melodioso de frases ricas y variadas, muy audible al amanecer en cafetales y bordes de fincas.',
    featuredNote:
      'Saltador robusto de dorso gris, ceja blanca nítida y vientre canela, muy característico de bordes y cafetales de la Zona de los Santos.',
    references: REF_BIRDS,
    fotoCredito: 'gabiche99 · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/420701963',
  },
  {
    num: 627,
    scientificName: 'Volatinia jacarina',
    commonName: 'Semillero negro',
    taxon: 'Aves',
    orderFamily: 'Passeriformes · Thraupidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/771267675/medium.jpg',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Zacatales, potreros, bordes de caminos, cafetales soleados, charrales y áreas agrícolas abiertas (Zacates / Bordes · CBLS).',
    description:
      'Semillero diminuto (~10–11 cm) de pico cónico fino. El macho adulto es completamente negro azulado brillante con una mancha blanca oculta en la axila del ala (visible al saltar), mientras que la hembra y los juveniles son pardos con pecho estriado.',
    ethologyBehavior:
      'Diurno y abundante en pastizales; el macho realiza un despliegue territorial inconfundible dando saltos verticales cortos desde tallos de zacate o cercas mientras agita las alas y emite un zumbido agudo.',
    reproductionNotes:
      'Se reproduce durante la época lluviosa; construye una pequeña taza delicada de raicillas y pastos finos escondida en macollas bajas de zacate, con puestas de 2 a 3 huevos blanco-verdosos moteados de pardo.',
    safetyCurationNotes:
      'Especie residente común en zacatales y bordes soleados (ambitoRegistro: "cbls" · corredor: Zacates / Bordes). El despliegue de salto vertical repetitivo del macho negro azulado permite identificarlo al instante en campo.',
    bioacousticsNotes:
      'Llamado muy agudo, seco y explosivo («bzzip!» o «tzee-uk») sincronizado exactamente con cada salto vertical del macho sobre su percha.',
    featuredNote:
      'Semillero diminuto de zacatales y bordes; macho negro azulado brillante inconfundible por sus saltos verticales rítmicos al cantar.',
    references: REF_BIRDS,
    fotoCredito: 'Merav Vonshak · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/418601697',
  },
  // =========================================================================
  // MAMÍFEROS — LOTE 4 (7 nuevas · CBLS-SP-628 a CBLS-SP-634)
  // =========================================================================
  {
    num: 628,
    scientificName: 'Speothos venaticus',
    commonName: 'Perro de monte',
    taxon: 'Mamíferos',
    orderFamily: 'Carnivora · Canidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'NT',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/728608823/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Bosques lluviosos primarios y maduros, bosques ribereños y grandes bloques boscosos poco perturbados del sur y Caribe sur de Costa Rica (ambitoRegistro: "externo" · Pacífico Sur).',
    description:
      'Cánido silvestre sumamente raro y compacto (5–8 kg), de patas cortas, orejas pequeñas redondeadas, hocico corto y cola breve y oscura; pelaje pardo rojizo a ocráceo en cabeza y cuello que se oscurece hacia el cuarto trasero y extremidades.',
    ethologyBehavior:
      'Principalmente diurno y altamente social; caza en jaurías familiares cooperativas de 2 a 10 individuos, capaz de nadar y perseguir presas como tepezcuintles, guatusas y armadillos cerca de ríos y quebradas.',
    reproductionNotes:
      'Grupo con pareja reproductora dominante; gestación de ~67 días con camadas de 1 a 6 crías cuidadas cooperativamente en madrigueras subterráneas o troncos huecos.',
    safetyCurationNotes:
      'CASI AMENAZADO (NT) y de registro extraordinariamente escaso en Costa Rica (ambitoRegistro: "externo" · Pacífico Sur). Todo reporte requiere respaldo fotográfico o de cámara trampa con validación curatorial estricta.',
    bioacousticsNotes:
      'Vocalizaciones frecuentes de contacto en manada, incluyendo chillidos agudos, gañidos suaves y ladridos cortos de coordinación.',
    featuredNote:
      'Cánido silvestre extremadamente raro y social de bosques húmedos bien conservados; especie Casi Amenazada (NT) de alto valor curatorial.',
    references: REF_MAMM,
    fotoCredito: 'Eyder Fonseca Sanchez · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/397265149',
  },
  {
    num: 629,
    scientificName: 'Sylvilagus floridanus',
    commonName: 'Conejo cola de algodón',
    taxon: 'Mamíferos',
    orderFamily: 'Lagomorpha · Leporidae',
    regionBiogeografica: 'Pacífico Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Crepuscular/Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/727116322/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosque seco tropical, sabanas, matorrales abiertos, bordes agrícolas y pastizales de Guanacaste y el Pacífico Norte (ambitoRegistro: "externo" · Guanacaste / Seco).',
    description:
      'Conejo silvestre de tamaño mediano (0,9–1,5 kg) de pelaje pardo grisáceo jaspeado, parche nucal rufo conspicuo, orejas largas y distintiva cola corta muy blanca y algodonosa en su cara ventral al huir.',
    ethologyBehavior:
      'Crepuscular y nocturno (a veces activo al amanecer); se refugia de día en matorrales densos y forrajea pastos, brotes y hierbas en bordes abiertos.',
    reproductionNotes:
      'Polígamo y prolífico; gestación de ~28–30 días con camadas de 2 a 6 gazapos en nidos superficiales tapizados con zacate seco y pelo materno.',
    safetyCurationNotes:
      'Especie propia de tierras secas y sabanas del Pacífico Norte (ambitoRegistro: "externo" · Guanacaste / Seco). Diferenciar de Sylvilagus dicei (CBLS-SP-068, mucho más oscuro, cola negruzca arriba y restringido a bosques montanos y páramo de Talamanca).',
    bioacousticsNotes:
      'Generalmente silencioso; golpea el suelo con las patas traseras como señal de alarma y emite un chillido agudo solo si es capturado.',
    featuredNote:
      'Conejo silvestre de sabanas y bosque seco de Guanacaste, reconocible por su nuca rufa y cola corta intensamente blanca al huir.',
    references: REF_MAMM,
    fotoCredito: 'stephannyarevalo · iNaturalist (Guanacaste, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/396495336',
  },
  {
    num: 630,
    scientificName: 'Sturnira lilium',
    commonName: 'Murciélago de hombros amarillos',
    taxon: 'Mamíferos',
    orderFamily: 'Chiroptera · Phyllostomidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/587658377/medium.jpg',
    altitudinalRange: '0–2 200 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques nubosos premontanos y montanos, bordes de bosque, cafetales y claros con Solanaceae (Montaña / CBLS).',
    description:
      'Murciélago frugívoro de tamaño pequeño a mediano (antebrazo 37–43 mm; 14–22 g), sin cola externa y con uropatagio muy reducido y peludo; pelaje pardo amarillento a grisáceo con característicos mechones glandulares (charreteras) amarillo-anaranjados o rojizos en los hombros, especialmente notables en machos adultos.',
    ethologyBehavior:
      'Estrictamente nocturno y frugívoro especialista; cumple un papel ecológico fundamental como dispersor de semillas de plantas pioneras (Solanum, Piper, Cecropia) en corredores boscosos y montañas.',
    reproductionNotes:
      'Presenta dos picos reproductivos al año coincidiendo con la disponibilidad de frutos; la hembra pare una sola cría por parto.',
    safetyCurationNotes:
      'Especie clave en bosques y bordes del CBLS (ambitoRegistro: "cbls" · corredor: Montaña / CBLS). Nota taxonómica: las poblaciones centroamericanas de Sturnira lilium se reconocen frecuentemente en la literatura reciente como Sturnira parvidens. Nunca manipular murciélagos sin guantes ni entrenamiento especializado.',
    bioacousticsNotes:
      'Ecolocalización ultrasónica de baja intensidad típica de filostómidos («murciélagos susurrantes»), difícil de registrar sin detector especializado.',
    featuredNote:
      'Murciélago frugívoro sin cola reconocible por sus manchas glandulares amarillentas en los hombros; dispersor clave de Solanaceae en el CBLS.',
    references: REF_MAMM,
    fotoCredito: 'kathascharf · iNaturalist (San José, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/324655907',
  },
  {
    num: 631,
    scientificName: 'Glossophaga soricina',
    commonName: 'Murciélago nectarívoro',
    taxon: 'Mamíferos',
    orderFamily: 'Chiroptera · Phyllostomidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/726174882/medium.jpg',
    altitudinalRange: '0–2 000 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques secundarios, cafetales, jardines, cuevas, alcantarillas y áreas con flores nocturnas (Flores / CBLS).',
    description:
      'Murciélago pequeño y ágil (antebrazo 33–38 mm; 8–12 g) de pelaje pardo oscuro a canela, hocico alargado con hoja nasal pequeña y lengua extraordinariamente larga con papilas filiformes adaptadas para beber néctar en vuelo sostenido.',
    ethologyBehavior:
      'Nocturno; se suspende frente a las flores igual que un colibrí para libar néctar y polen, complementando su dieta con frutos blandos e insectos. Descansa en colonias dentro de cuevas, troncos huecos y techos.',
    reproductionNotes:
      'Reproducción poliestra bimodal con gestación de ~2–3 meses y nacimiento de una sola cría por camada.',
    safetyCurationNotes:
      'Polinizador nocturno clave en el CBLS (ambitoRegistro: "cbls" · corredor: Flores / CBLS). Nota taxonómica: las poblaciones mesoamericanas del complejo G. soricina suelen asignarse en revisiones recientes a Glossophaga mutica. Documentar sin manipular.',
    bioacousticsNotes:
      'Emite pulsos ultrasónicos suaves de alta frecuencia y cortos llamados sociales en sus refugios diurnos.',
    featuredNote:
      'Murciélago nectarívoro pequeño de hocico alargado y vuelo sostenido; polinizador nocturno fundamental en bosques y cafetales del CBLS.',
    references: REF_MAMM,
    fotoCredito: 'Ana Lorena Zamora López · iNaturalist (Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/396003612',
  },
  {
    num: 632,
    scientificName: 'Phyllostomus hastatus',
    commonName: 'Murciélago lanza mayor',
    taxon: 'Mamíferos',
    orderFamily: 'Chiroptera · Phyllostomidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/697022883/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Bosques húmedos y ribereños, cuevas, árboles huecos, bordes de ríos y plantaciones en tierras bajas de ambas vertientes (ambitoRegistro: "externo" · Ríos / Tierras bajas).',
    description:
      'Uno de los murciélagos más grandes del Neotrópico (envergadura 45–55 cm; 75–115 g), de complexión sumamente robusta, pelaje corto castaño oscuro o rojizo, hoja nasal grande en forma de lanza y verruga glandular prominente en la garganta (más desarrollada en machos).',
    ethologyBehavior:
      'Nocturno y omnívoro; forrajea en grupos sociales vocalmente coordinados consumiendo frutos, néctar, polen, insectos grandes y pequeños vertebrados (lagartijas, aves dormidas o roedores).',
    reproductionNotes:
      'Forma harenes estables de 1 macho y 10–30 hembras en cuevas o árboles huecos; las hembras paren una sola cría al inicio de la estación lluviosa.',
    safetyCurationNotes:
      'Especie de tierras bajas y riberas (ambitoRegistro: "externo" · corredor: Ríos / Tierras bajas). Por su tamaño y potente mordida, jamás manipular; fotografiar únicamente a distancia o en refugio sin perturbar la colonia.',
    bioacousticsNotes:
      'Además de ecolocalización, las hembras emiten llamados sociales audibles de baja frecuencia para coordinar el forrajeo grupal.',
    featuredNote:
      'Uno de los murciélagos más grandes de Costa Rica (~50 cm de envergadura), omnívoro social con gran hoja nasal lanceolada.',
    references: REF_MAMM,
    fotoCredito: 'Anthony Ramírez Murillo · iNaturalist (Sarapiquí, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/380962052',
  },
  {
    num: 633,
    scientificName: 'Noctilio leporinus',
    commonName: 'Murciélago pescador',
    taxon: 'Mamíferos',
    orderFamily: 'Chiroptera · Noctilionidae',
    regionBiogeografica: 'Dulceacuícola',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/754425408/medium.jpg',
    altitudinalRange: '0–600 m s. n. m.',
    habitat:
      'Ríos caudalosos, lagunas, canales, manglares, esteros y costas de tierras bajas (ambitoRegistro: "externo" · Ríos / Estuarios).',
    description:
      'Murciélago grande y espectacular (envergadura hasta 60–70 cm; 55–85 g) de pelaje anaranjado brillante a pardo grisáceo con una fina línea dorsal pálida, labio superior hendido («labio leporino»), mejillas abultadas y patas traseras enormes provistas de garras largas, planas y afiladas especializadas para pescar.',
    ethologyBehavior:
      'Nocturno y crepuscular; patrulla a pocos centímetros de la superficie del agua detectando ondas producidas por peces pequeños mediante ecolocalización y arrastrando sus enormes garras para atraparlos al vuelo.',
    reproductionNotes:
      'Descansa en árboles huecos y grietas costeras en grupos; gestación prolongada con nacimiento de una sola cría entre abril y junio.',
    safetyCurationNotes:
      'Especie especialista de cuerpos de agua de tierras bajas (ambitoRegistro: "externo" · corredor: Ríos / Estuarios). Inconfundible por su vuelo rasante sobre ríos tranquilos y patas traseras gigantescas.',
    bioacousticsNotes:
      'Emite pulsos ultrasónicos potentes de frecuencia constante y modulada para detectar diminutas perturbaciones en la superficie del agua.',
    featuredNote:
      'Murciélago pescador de gran envergadura con patas y garras traseras gigantescas, inconfundible patrullando a ras de ríos y estuarios.',
    references: REF_MAMM,
    fotoCredito: 'David Garrigues · iNaturalist (Puntarenas, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/410225133',
  },
  {
    num: 634,
    scientificName: 'Lasiurus ega',
    commonName: 'Murciélago amarillo',
    taxon: 'Mamíferos',
    orderFamily: 'Chiroptera · Vespertilionidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/753783772/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bordes de bosque, claros arbolados, palmas (hojas secas colgantes), cafetales y zonas semiabiertas (Bordes / CBLS).',
    description:
      'Murciélago insectívoro de tamaño mediano (antebrazo 43–49 mm; 10–16 g) sin hoja nasal, caracterizado por su suave pelaje amarillo pálido a crema dorado con puntas oscuras sutiles, orejas cortas redondeadas y membrana interfemoral (uropatagio) densamente peluda en su mitad basal.',
    ethologyBehavior:
      'Nocturno y solitario; vuela rápido y alto en bordes de bosque, claros y sobre quebradas cazando escarabajos, polillas y otros insectos voladores. De día se camufla colgado entre hojas secas de palmas y follaje denso.',
    reproductionNotes:
      'A diferencia de los filostómidos, suele tener camadas de 2 a 4 crías entre abril y junio.',
    safetyCurationNotes:
      'Controlador natural de insectos en bordes y fincas del CBLS (ambitoRegistro: "cbls" · corredor: Bordes / CBLS). Nota taxonómica: en clasificaciones recientes también aparece como Dasypterus ega. Evitar podar innecesariamente faldas de hojas secas de palmas donde percha de día.',
    bioacousticsNotes:
      'Emite llamadas de ecolocalización de búsqueda de baja frecuencia (~28–35 kHz) con cola casi constante, características de vespertiliónidos de espacios semiabiertos.',
    featuredNote:
      'Murciélago insectívoro solitario de pelaje amarillo crema y uropatagio peludo, que se camufla de día en hojas secas de palmas y bordes.',
    references: REF_MAMM,
    fotoCredito: 'joaquin · iNaturalist',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/409909992',
  },
  // =========================================================================
  // REPTILES — LOTE 5 (3 nuevas · CBLS-SP-635 a CBLS-SP-637)
  // =========================================================================
  {
    num: 635,
    scientificName: 'Mastigodryas melanolomus',
    commonName: 'Sabanera parda',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/774972596/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques secundarios, bordes soleados, senderos, pastizales arbolados y cafetales de tierras bajas y medias (ambitoRegistro: "externo" · Bosque).',
    description:
      'Culebra esbelta y veloz (90–140 cm) de ojos grandes con pupila redonda y escamas dorsales lisas; adultos de coloración parda, gris-oliva o bronceada uniforme con un fino reticulado oscuro en los bordes de las escamas y vientre crema o amarillento, mientras los juveniles muestran bandas transversales claras.',
    ethologyBehavior:
      'Estrictamente diurna y terrestre; cazadora activa de lagartijas (especialmente Anolis y Ameiva/Holcosus), ranas y pequeños roedores. Huye a gran velocidad entre la vegetación al detectar movimiento.',
    reproductionNotes:
      'Ovípara; deposita de 3 a 7 huevos alargados bajo hojarasca o en cavidades del suelo húmedo.',
    safetyCurationNotes:
      'Completamente inofensiva y no venenosa (ambitoRegistro: "externo" · corredor: Bosque). Clave de campo: ojos grandes con pupila redonda, cuerpo estilizado pardo uniforme en adultos y cola larga; no confundir con víboras.',
    bioacousticsNotes: 'Sin vocalización; al sentirse acorralada puede aplanar ligeramente el cuello o vibrar la cola.',
    featuredNote:
      'Culebra corredora diurna e inofensiva de escamas lisas y color pardo-oliva uniforme en adultos, cazadora ágil de lagartijas.',
    references: REF_HERP,
    fotoCredito: 'DiegoH · iNaturalist (Osa, Costa Rica)',
    fotoLicencia: 'CC BY',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/420429103',
  },
  {
    num: 636,
    scientificName: 'Oxybelis fulgidus',
    commonName: 'Bejuquilla verde',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/772729754/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Dosel bajo, arbustos densos, bordes de bosque lluvioso y seco, cercas vivas y vegetación ribereña en ambas vertientes (ambitoRegistro: "externo" · Arborícola).',
    description:
      'Serpiente arborícola extraordinariamente larga y delgada (1,3–2,0 m), de cabeza muy alargada y puntiaguda y coloración verde brillante uniforme en el dorso, vientre verde amarillento y una nítida línea lateral blanca o crema a cada lado del vientre.',
    ethologyBehavior:
      'Diurna y arborícola; se confunde inmóvil entre lianas y ramas delgadas meciendo suavemente el cuerpo como un bejuco con el viento mientras acecha lagartijas, aves pequeñas y ranas.',
    reproductionNotes:
      'Ovípara; la hembra deposita de 6 a 12 huevos alargados en cavidades de árboles, bromelias o bajo hojarasca.',
    safetyCurationNotes:
      'Opistoglifa leve sin importancia médica grave (ambitoRegistro: "externo" · corredor: Arborícola). Separar de Oxybelis aeneus (color gris/pardo, CBLS-SP-131) y de Oxybelis brevirostris (mucho más pequeña y con hocico más corto, CBLS-SP-338).',
    bioacousticsNotes: 'Sin vocalización; en defensa abre la boca ampliamente mostrando el interior oscuro.',
    featuredNote:
      'Culebra arborícola verde brillante, muy delgada y de hocico larguísimo y puntiagudo, maestra del camuflaje entre ramas y lianas.',
    references: REF_HERP,
    fotoCredito: 'Marco Antonio Ramos Rolon · iNaturalist (Limón, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/419312572',
  },
  {
    num: 637,
    scientificName: 'Rhadinaea decorata',
    commonName: 'Culebra de hojarasca rayada',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dipsadidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/776381129/medium.jpg',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Hojarasca húmeda del sotobosque, bosques primarios y secundarios, bordes sombreados y cafetales con abundante mantillo (Bosque / CBLS).',
    description:
      'Culebra pequeña y estilizada (25–45 cm) de cola muy larga, dorso pardo-rojizo o castaño con conspicuas franjas longitudinales oscuras y claras a los costados, manchas claras o amarillentas detrás de los ojos y vientre amarillo brillante o anaranjado-salmón.',
    ethologyBehavior:
      'Diurna y estrictamente terrestre/semifosorial entre la hojarasca; se alimenta de ranitas de hojarasca (Craugastor, Eleutherodactylidae), salamandras pequeñas y lagartijas diminutas.',
    reproductionNotes:
      'Ovípara; pone de 2 a 5 huevos diminutos bajo troncos podridos o capas húmedas de hojarasca.',
    safetyCurationNotes:
      'Totalmente inofensiva (ambitoRegistro: "cbls" · corredor: Bosque / CBLS). Diferenciar de otras especies del género (Rhadinaea godmani CBLS-SP-447 y R. calligaster CBLS-SP-467) por su patrón lateral contrastado con manchas postoculares claras y vientre amarillo-anaranjado vivo.',
    bioacousticsNotes: 'Sin vocalización; al sentirse amenazada huye rápidamente bajo las hojas secas.',
    featuredNote:
      'Pequeña culebra diurna e inofensiva de hojarasca, reconocible por sus líneas laterales oscuras, manchas detrás del ojo y vientre amarillo-anaranjado.',
    references: REF_HERP,
    fotoCredito: 'Bruce Young · iNaturalist (Sarapiquí, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/421108995',
  },
  // =========================================================================
  // REPTILES — LOTE 6 (4 nuevas · CBLS-SP-638 a CBLS-SP-641)
  // =========================================================================
  {
    num: 638,
    scientificName: 'Anolis biporcatus',
    commonName: 'Anolis verde gigante',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dactyloidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/776308991/medium.jpg',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Dosel y estrato medio-alto de bosques lluviosos, bosques secundarios y árboles grandes en ambas vertientes (ambitoRegistro: "externo" · Dosel / Bosque lluvioso).',
    description:
      'Uno de los anolis más grandes de Costa Rica (hasta 25–32 cm de longitud total), de cuerpo robusto, coloración verde esmeralda brillante capaz de cambiar rápidamente a pardo oscuro o manchado cuando se estresa, y papada gular grande anaranjada con base azulada o blanquecina.',
    ethologyBehavior:
      'Diurno y fuertemente arborícola; habita troncos y ramas altas del dosel donde caza insectos grandes, arañas e incluso otros anolis más pequeños.',
    reproductionNotes:
      'Ovíparo; la hembra deposita un solo huevo a la vez en cavidades húmedas de epífitas, corteza o base de árboles.',
    safetyCurationNotes:
      'Inofensivo (ambitoRegistro: "externo" · corredor: Dosel / Bosque lluvioso). También citado en literatura como Norops biporcatus; su gran talla verde esmeralda y papada anaranjada/azul lo distinguen de anolis pequeños de sotobosque.',
    bioacousticsNotes: 'Sin vocalización; utiliza despliegues visuales con extensión de la papada gular y cabeceos territoriales.',
    featuredNote:
      'Anolis gigante de dosel verde brillante (con cambio de color a pardo) y llamativa papada gular anaranjada con borde azulado.',
    references: REF_HERP,
    fotoCredito: 'Henry Sandi Amador · iNaturalist (Osa, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/421022686',
  },
  {
    num: 639,
    scientificName: 'Anolis cupreus',
    commonName: 'Anolis cobrizo',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dactyloidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/764787321/medium.jpg',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Bordes de bosque, cafetales, jardines, cercas vivas, troncos bajos y bosques secundarios de la vertiente Pacífica, Valle Central y laderas premontanas (Bordes / CBLS).',
    description:
      'Anolis pequeño y esbelto (12–16 cm total) de dorso pardo cobrizo a grisáceo (las hembras suelen lucir una franja vertebral pálida o patrón de rombos); el macho posee una papada gular bicolor característica, ámbar-amarillenta en el borde externo con una mancha basal rojo-anaranjada intensa.',
    ethologyBehavior:
      'Diurno y semiarborícola; se posa en troncos bajos, cafetos y cercas en bordes soleados, cazando hormigas, moscas, escarabajos pequeños y arañas.',
    reproductionNotes:
      'Ovíparo; durante la época lluviosa la hembra pone un huevo cada 1–2 semanas enterrado superficialmente en suelo húmedo u hojarasca.',
    safetyCurationNotes:
      'Inofensivo y muy común en bordes y cafetales (ambitoRegistro: "cbls" · corredor: Bordes / CBLS). También tratado como Norops cupreus; la papada gular bicolor (ámbar con base naranja-rojiza) es clave diagnóstica en machos.',
    bioacousticsNotes: 'Sin vocalización; comunicación territorial mediante despliegues de la papada gular y flexiones rápidas.',
    featuredNote:
      'Anolis pequeño pardo cobrizo muy común en cafetales y bordes del Valle Central y CBLS; macho con papada gular bicolor ámbar y naranja.',
    references: REF_HERP,
    fotoCredito: 'Jose Mora · iNaturalist (San José, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/415345483',
  },
  {
    num: 640,
    scientificName: 'Holcosus quadrilineatus',
    commonName: 'Ameiva rayada',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Teiidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/776424081/medium.jpg',
    altitudinalRange: '0–1 400 m s. n. m.',
    habitat:
      'Bordes soleados de bosque húmedo, playas, claros, jardines, potreros y plantaciones del Caribe y Pacífico Sur (ambitoRegistro: "externo" · Caribe / Sur).',
    description:
      'Lagartija terrestre ágil y estilizada (22–30 cm total), caracterizada por cuatro líneas longitudinales claras (crema o amarillo pálido) que recorren el dorso y costados oscuros desde la cabeza hasta la base de la cola; los machos adultos desarrollan tonos azulados, turquesa o celestes brillantes en los flancos y garganta.',
    ethologyBehavior:
      'Estrictamente diurna y heliotérmica; forrajea activamente en el suelo soleado sacando la lengua bífida con frecuencia para rastrear insectos, arañas, grillos y pequeños invertebrados.',
    reproductionNotes:
      'Ovípara; deposita entre 2 y 4 huevos en madrigueras excavadas en suelo arenoso o suelto.',
    safetyCurationNotes:
      'Totalmente inofensiva (ambitoRegistro: "externo" · corredor: Caribe / Sur; anteriormente Ameiva quadrilineata). Diferenciar de Holcosus festivus (CBLS-SP-370), que tiene una sola franja dorsal central ancha y brillante en lugar de cuatro líneas longitudinales.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Lagartija corredora diurna de cuatro líneas longitudinales claras y flancos celestes en machos, común en claros soleados del Caribe y Pacífico Sur.',
    references: REF_HERP,
    fotoCredito: 'Shelley Rutkin · iNaturalist (Puntarenas, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/421128641',
  },
  {
    num: 641,
    scientificName: 'Trachemys venusta',
    commonName: 'Jicotea',
    taxon: 'Reptiles',
    orderFamily: 'Testudines · Emydidae',
    regionBiogeografica: 'Dulceacuícola',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/775100749/medium.jpg',
    altitudinalRange: '0–800 m s. n. m.',
    habitat:
      'Ríos de corriente lenta, lagunas, humedales, canales, pantanos y embalses de tierras bajas (ambitoRegistro: "externo" · Ríos / Lagunas).',
    description:
      'Tortuga semiacuática mediana a grande (caparazón de 25–45 cm) con caparazón ovalado verde-oliva a pardo adornado con ocelos concéntricos amarillos y anaranjados, y cabeza/cuello rayados de amarillo con una conspicua franja postorbital anaranjada o rojiza.',
    ethologyBehavior:
      'Diurna y semiacuática; suele asolearse en grupos sobre troncos flotantes u orillas despejadas, lanzándose rápidamente al agua ante cualquier perturbación. Omnívora (plantas acuáticas, frutos, insectos, peces pequeños y carroña).',
    reproductionNotes:
      'Ovípara; durante la estación seca la hembra excava nidos en bancos arenosos o tierra soleada cerca del agua, depositando de 9 a 25 huevos blancos elípticos.',
    safetyCurationNotes:
      'Especie dulceacuícola de ríos y lagunas (ambitoRegistro: "externo" · corredor: Ríos / Lagunas; poblaciones del Caribe/Norte tratadas también en el complejo T. venusta / T. emolli). Proteger sitios de anidación y evitar extracción como mascota.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Tortuga de agua dulce muy reconocible por sus ocelos amarillos en el caparazón y franja anaranjada detrás del ojo; frecuente asoleándose en troncos.',
    references: REF_HERP,
    fotoCredito: 'op-viviyan · iNaturalist (Alajuela, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/420482871',
  },
  // =========================================================================
  // ANFIBIOS — LOTE 7 (5 nuevas · CBLS-SP-642 a CBLS-SP-646)
  // =========================================================================
  {
    num: 642,
    scientificName: 'Bolitoglossa schizodactyla',
    commonName: 'Salamandra de bosque',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/698845473/medium.jpg',
    altitudinalRange: '50–1 200 m s. n. m.',
    habitat:
      'Bosques muy húmedos de tierras bajas y piedemonte, vegetación baja, hojas anchas y bromelias (ambitoRegistro: "externo" · Húmedo).',
    description:
      'Salamandra sin pulmones de tamaño mediano (longitud total 9–14 cm), dorso pardo oscuro a negro brillante con manchas o bandas laterales pálidas o rojizas y patas parcialmente palmadas con dedos más escotados que otras Bolitoglossa de tierras bajas.',
    ethologyBehavior:
      'Nocturna y arborícola; forrajea sobre hojas húmedas del sotobosque tras lluvias y se oculta de día en axilas de bromelias o bajo corteza húmeda.',
    reproductionNotes:
      'Desarrollo directo sin fase de renacuajo; deposita huevos terrestres en microhábitats húmedos.',
    safetyCurationNotes:
      'Especie de curaduría estricta para Costa Rica (distribución principal en Panamá y posible presencia limítrofe en bosque húmedo; ambitoRegistro: "externo" · Húmedo). Protocolo Academia CBLS: no manipular (bioseguridad Bd/Bsal) y fotografiar manos/pies y flanco.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Salamandra pletodóntida nocturna de bosque húmedo con dedos menos palmados que otras Bolitoglossa de bajura.',
    references: REF_AMPH,
    fotoCredito: 'Steven (Esteban) Mendez · iNaturalist',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/381901240',
  },
  {
    num: 643,
    scientificName: 'Nototriton sp.',
    commonName: 'Salamandra de musgo (curaduría)',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl: '/assets/aistudio/image_831c7116.png',
    altitudinalRange: '900–2 600 m s. n. m.',
    habitat:
      'Colchones espesos de musgo epífito, bromelias y troncos húmedos de bosques nubosos y montanos del CBLS y Cordillera de Talamanca (Nuboso / CBLS).',
    description:
      'Ficha taxonómica de respaldo curatorial para salamandras musgueras diminutas del género Nototriton (<40 mm LHC), de cuerpo muy grácil, ~13 surcos costales, cola larga y extremidades diminutas con dedos reducidos. Se utiliza cuando la fotografía de campo no permite separar con certeza a nivel de especie (ej. N. tapanti, N. abscondens, N. gamezi o N. richardi).',
    ethologyBehavior:
      'Críptica, nocturna y estrechamente ligada a microhábitats saturados de humedad en musgo sobre ramas y troncos; respiración 100% cutánea.',
    reproductionNotes:
      'Desarrollo directo terrestre; las puestas se esconden dentro de tapetes de musgo empapado.',
    safetyCurationNotes:
      'CURADURÍA TAXONÓMICA CBLS (ambitoRegistro: "cbls" · Nuboso / CBLS). Usar este respaldo siempre que la evidencia fotográfica confirme el género Nototriton sin permitir asignar epíteto seguro (nunca usar Chiropterotriton, género ausente en Costa Rica). Aplicar bioseguridad estricta contra Bd/Bsal y no manipular.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Respaldo curatorial del CBLS para salamandras musgueras diminutas (Nototriton) cuando la foto no permite confirmar especie exacta.',
    references: REF_AMPH,
    fotoCredito: 'Reynerfoto_naturalistacr (ej. Nototriton tapanti)',
  },
  {
    num: 644,
    scientificName: 'Oedipina sp.',
    commonName: 'Salamandra lombriz (fosorial)',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl: '/assets/aistudio/image_31a91dbf.png',
    altitudinalRange: '0–2 500 m s. n. m.',
    habitat:
      'Suelo húmedo, hojarasca profunda, bajo troncos en descomposición, piedras y musgo en bosques húmedos y de transición (Transición / CBLS).',
    description:
      'Ficha taxonómica de respaldo curatorial para salamandras lombriz fosoriales del género Oedipina, inconfundibles por su cuerpo sumamente alargado y cilíndrico con 17 a 21+ surcos costales, extremidades diminutas y cola larguísima (1,5 a 2 veces el largo del cuerpo).',
    ethologyBehavior:
      'Fosorial y nocturna; se desplaza por galerías en tierra húmeda y bajo madera podrida alimentándose de diminutos invertebrados del suelo.',
    reproductionNotes:
      'Desarrollo directo terrestre bajo troncos húmedos o galerías subterráneas; la hembra custodia la puesta.',
    safetyCurationNotes:
      'CURADURÍA TAXONÓMICA CBLS (ambitoRegistro: "cbls" · Transición / CBLS). Usar este respaldo cuando se confirme el género Oedipina (>17 surcos costales) pero falten detalles craneales, de coloración o localidad para asignar especie exacta (ej. O. uniformis, O. poelzi o O. altura). Devolver siempre el tronco a su posición original y no manipular.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Respaldo curatorial del CBLS para salamandras lombriz fosoriales (Oedipina, 17–21+ surcos costales) sin determinación específica confirmada.',
    references: REF_AMPH,
    fotoCredito: 'Reynerfoto_naturalistacr (ej. Oedipina poelzi)',
  },
  {
    num: 645,
    scientificName: 'Ecnomiohyla miliaria',
    commonName: 'Rana de dosel',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/56650444/medium.jpeg',
    altitudinalRange: '0–1 300 m s. n. m.',
    habitat:
      'Dosel alto de bosques lluviosos primarios y maduros, huecos de árboles llenos de agua y epífitas (ambitoRegistro: "externo" · Bosque lluvioso).',
    description:
      'Rana arborícola grande y espectacular (60–106 mm) del dosel, con piel verrugosa críptica verde liquenoso, gris o pardo moteado, extensas membranas interdigitales y flecos cutáneos en brazos y piernas que le permiten planear entre ramas altas; los machos poseen una espina prepólica prominente.',
    ethologyBehavior:
      'Estrictamente nocturna y de dosel alto; rara vez desciende al suelo. Los machos vocalizan desde huecos inundados en troncos altos durante noches lluviosas.',
    reproductionNotes:
      'Deposita huevos en cavidades de árboles con agua (fitotelmas), donde se desarrollan los renacuajos.',
    safetyCurationNotes:
      'Especie de dosel de registro sumamente infrecuente en Costa Rica (ambitoRegistro: "externo" · Bosque lluvioso; comparar en curaduría con Ecnomiohyla sukia y E. veraguensis). Evitar manipulación (bioseguridad Bd).',
    bioacousticsNotes:
      'Canto grave, retumbante y espaciado emitido desde el dosel alto, a menudo resonando dentro de cavidades de troncos.',
    featuredNote:
      'Rana planeadora gigante del dosel lluvioso con flecos cutáneos y extensas membranas en patas; especie críptica muy rara.',
    references: REF_AMPH,
    fotoCredito: 'gecko_eb · iNaturalist',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/35888605',
  },
  {
    num: 646,
    scientificName: 'Agalychnis lemur',
    commonName: 'Rana hoja',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    iucn: 'CR',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/772281396/medium.jpg',
    altitudinalRange: '400–1 600 m s. n. m.',
    habitat:
      'Bosques muy húmedos premontanos y nubosos de la vertiente Caribe y estribaciones húmedas, vegetación sobre charcas tranquilas y remansos (ambitoRegistro: "externo" · Bosque nuboso).',
    description:
      'Rana hoja pequeña y sumamente grácil (30–50 mm) de extremidades muy delgadas y enormes ojos saltones con iris gris-plateado y pupila vertical. De día es verde lima brillante (camuflada bajo hojas) y de noche cambia a pardo rojizo o morado-bronceado.',
    ethologyBehavior:
      'Nocturna, lenta y arborícola; camina cuidadosamente por ramas finas en lugar de dar grandes saltos, cazando insectos pequeños.',
    reproductionNotes:
      'Deposita masas gelatinosas de 15 a 30 huevos verde pálido sobre el haz o envés de hojas colgantes sobre pozas tranquilas, donde caen los renacuajos al eclosionar.',
    safetyCurationNotes:
      'EN PELIGRO CRÍTICO (CR · anteriormente Hylomantis lemur; ambitoRegistro: "externo" · Bosque nuboso). Severamente afectada por quitridiomicosis (Bd) y pérdida de hábitat. Ocultar coordenadas exactas en registros sensibles, NO manipular y aplicar bioseguridad estricta.',
    bioacousticsNotes:
      'Canto suave y corto tipo chasquido («tik» agudo) emitido esporádicamente desde la vegetación sobre charcas.',
    featuredNote:
      'Rana hoja En Peligro Crítico (CR) de extremidades muy delgadas y grandes ojos plateados; cambia de verde lima de día a pardo de noche.',
    references: REF_AMPH,
    fotoCredito: 'Baptiste Limousin · iNaturalist (Limón, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/419096086',
  },
  // =========================================================================
  // ANFIBIOS Y CECILIAS — LOTE 8 (6 nuevas · CBLS-SP-647 a CBLS-SP-652)
  // =========================================================================
  {
    num: 647,
    scientificName: 'Incilius valliceps',
    commonName: 'Sapo común',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/5129829/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bordes de bosque, cafetales con sombra, senderos húmedos, potreros arbolados y áreas peridomésticas (Bordes / CBLS).',
    description:
      'Sapo terrestre de tamaño mediano (55–100 mm) con crestas craneales prominentes, glándulas parotoides triangulares bien marcadas, franja dorsal clara frecuente y banda lateral oscura bordeada por tubérculos blanquecinos.',
    ethologyBehavior:
      'Nocturno y terrestre; depreda hormigas, escarabajos y otros invertebrados en el suelo. De día se refugia bajo troncos, piedras o hojarasca.',
    reproductionNotes:
      'Se reproduce en charcas temporales y remansos tras las lluvias; los machos vocalizan en coro desde las orillas y depositan largos cordones gelatinosos de huevos.',
    safetyCurationNotes:
      'Nota taxonómica CBLS (ambitoRegistro: "cbls" · Bordes / CBLS): en Costa Rica las poblaciones tradicionalmente asignadas a I. valliceps corresponden en gran medida al complejo Incilius nebulifer / I. coccifer / I. melanochlorus según elevación; fotografiar crestas craneales y glándulas parotoides para curaduría. Secreciones parotoides irritantes para mascotas; no manipular (bioseguridad Bd).',
    bioacousticsNotes:
      'Trino vibrante, nasal y sostenido de 2 a 4 segundos emitido en noches lluviosas cerca de charcas.',
    featuredNote:
      'Sapo común de bordes y áreas húmedas con crestas craneales marcadas y franja lateral clara; valioso controlador de insectos.',
    references: REF_AMPH,
    fotoCredito: 'Chris Harrison · iNaturalist (Los Chiles, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/4281119',
  },
  {
    num: 648,
    scientificName: 'Leptodactylus melanonotus',
    commonName: 'Rana de ribera',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Leptodactylidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/209723261/medium.jpeg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Orillas fangosas de quebradas lentas, charcas, zanjas húmedas, lagunas y bordes de bosque en sectores bajos y medios (Quebradas / CBLS).',
    description:
      'Rana terrestre pequeña a mediana (32–50 mm) de coloración pardo oscura a grisácea con verrugas pequeñas, vientre moteado oscuro, labios claros y dedos posteriores con rebordes dérmicos estrechos; los machos presentan dos espinas córneas negras en cada pulgar.',
    ethologyBehavior:
      'Nocturna y semicriptica en márgenes de agua y pastizales anegados; salta ágilmente hacia el agua o la vegetación densa al ser perturbada.',
    reproductionNotes:
      'Construye nidos de espuma flotantes en la superficie de charcas someras o depresiones inundadas; los renacuajos negros nadan en cardúmenes compactos.',
    safetyCurationNotes:
      'Registrada en bordes de quebradas y humedales (ambitoRegistro: "cbls" · Quebradas / CBLS). Evitar manipulación directa (bioseguridad contra quitridiomicosis Bd).',
    bioacousticsNotes:
      'Llamado repetitivo corto y metálico tipo «clok-clok» o «uik» emitido desde vegetación ribereña.',
    featuredNote:
      'Rana ribereña pardo oscura que elabora nidos de espuma sobre charcas tranquilas y márgenes de quebradas.',
    references: REF_AMPH,
    fotoCredito: 'sebastiaanbosma · iNaturalist (Pococí, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/123776311',
  },
  {
    num: 649,
    scientificName: 'Lithobates vaillanti',
    commonName: 'Rana verde de río',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Ranidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/622156727/medium.jpg',
    altitudinalRange: '0–850 m s. n. m.',
    habitat:
      'Ríos de corriente lenta, lagunas, pantanos y quebradas permanentes de tierras bajas en ambas vertientes (ambitoRegistro: "externo" · Ríos / Tierras bajas).',
    description:
      'Rana acuática robusta y grande (70–125 mm) con dorso verde brillante en la mitad anterior que se torna pardo oliváceo hacia la parte posterior, pliegues dorsolaterales marcados, tímpano grande y patas traseras ampliamente palmeadas.',
    ethologyBehavior:
      'Predominantemente nocturna y muy acuática; permanece semisumergida en remansos con solo ojos y narinas fuera del agua, cazando insectos, ranas pequeñas y crustáceos.',
    reproductionNotes:
      'Se reproduce durante gran parte del año en pozas tranquilas y lagunas, depositando masas extensas de huevos adheridas a vegetación acuática.',
    safetyCurationNotes:
      'Especie acuática de bajura (ambitoRegistro: "externo" · Ríos / Tierras bajas; contrastar en montaña con Lithobates taylori / L. warszewitschii). No manipular; aplicar protocolo de bioseguridad Bd.',
    bioacousticsNotes:
      'Gruñido grave y áspero emitido desde el agua o márgenes fangosos durante la noche.',
    featuredNote:
      'Gran rana verde acuática de ríos y lagunas de tierras bajas con pliegues dorsolaterales y patas muy palmeadas.',
    references: REF_AMPH,
    fotoCredito: 'jonah_joestar · iNaturalist (Alajuela, CR)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/341725071',
  },
  {
    num: 650,
    scientificName: 'Oscaecilia osae',
    commonName: 'Cecilia de Osa',
    taxon: 'Anfibios',
    orderFamily: 'Gymnophiona · Caeciliidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/92404259/medium.jpg',
    altitudinalRange: '0–400 m s. n. m.',
    habitat:
      'Suelos húmedos, hojarasca profunda, bajo troncos podridos y áreas ribereñas del bosque muy húmedo del Pacífico Sur y Península de Osa (ambitoRegistro: "externo" · Osa / Pacífico Sur).',
    description:
      'Anfibio ápodo (sin extremidades) extremadamente delgado y alargado (30–45 cm), de aspecto vermiforme con numerosos anillos primarios gris azulado o pardo violáceo, hocico proyectado sobre la boca y ojos diminutos cubiertos por hueso.',
    ethologyBehavior:
      'Estrictamente fosorial y subterránea; excava galerías en suelos fangosos y emerge raramente a la superficie tras lluvias torrenciales. Se alimenta de lombrices e insectos del suelo.',
    reproductionNotes:
      'Biología reproductiva poco documentada; probablemente vivípara o de desarrollo directo en galerías subterráneas húmedas.',
    safetyCurationNotes:
      'ENDÉMICA DEL PACÍFICO SUR DE COSTA RICA (IUCN: Datos Insuficientes DD — catalogada aquí como LC por esquema de base con alerta de curaduría estricta; ambitoRegistro: "externo" · Osa / Pacífico Sur). Inofensiva (NO es serpiente); no manipular y proteger localidades exactas.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Anfibio sin patas endémico de la Península de Osa y Pacífico Sur; raramente observado salvo tras lluvias intensas.',
    references: REF_AMPH,
    fotoCredito: 'f_fleming-ochoverde · iNaturalist (Puntarenas, CR)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/57904818',
  },
  {
    num: 651,
    scientificName: 'Caecilia sp.',
    commonName: 'Cecilia (curaduría)',
    taxon: 'Anfibios',
    orderFamily: 'Gymnophiona · Caeciliidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/267512930/medium.jpeg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Suelos húmedos, hojarasca, bordes de quebradas y bosques húmedos donde emergen anfibios ápodos tras lluvias intensas (ambitoRegistro: "externo" · Curaduría / Suelo húmedo).',
    description:
      'Ficha taxonómica de respaldo curatorial para cecilias (anfibios ápodos del orden Gymnophiona) cuando la evidencia fotográfica confirma un anfibio anillado sin patas pero no permite diferenciar con certeza entre Gymnopis multiplicata, Dermophis spp. u Oscaecilia.',
    ethologyBehavior:
      'Fosorial y discreta; vive bajo tierra o entre raíces y hojarasca húmeda, saliendo ocasionalmente a caminos o suelos inundados durante aguaceros nocturnos.',
    reproductionNotes:
      'Muchas especies neotropicales de cecilias son vivíparas o presentan cuidado parental de puestas subterráneas.',
    safetyCurationNotes:
      'CURADURÍA ESTRICTA DE ANFIBIOS ÁPODOS (ambitoRegistro: "externo" · Curaduría / Suelo húmedo). Nunca confundir con serpientes ni lombrices; documentar cabeza lateral, posición del tentáculo sensorial y anillos corporales a distancia sin manipular (bioseguridad Bd).',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Ficha de respaldo curatorial para cecilias (Gymnophiona) observadas en suelos húmedos sin confirmación específica.',
    references: REF_AMPH,
    fotoCredito: 'Alejandro Lopez · iNaturalist (Cundinamarca, Colombia)',
    fotoLicencia: 'CC BY-NC-SA',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/154800217',
  },
  {
    num: 652,
    scientificName: 'Bolitoglossa sp.',
    commonName: 'Complejo de salamandras (respaldo)',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl: '/assets/aistudio/image_6772b35f.png',
    altitudinalRange: '0–3 200 m s. n. m.',
    habitat:
      'Bosques nubosos, robledales, bromelias, vegetación nocturna de sotobosque, musgo y troncos húmedos de todo el eje CBLS y Talamanca (CBLS / Talamanca).',
    description:
      'Ficha taxonómica de respaldo curatorial para salamandras de lengua de hongo del género Bolitoglossa (extremidades con dedos parcial o totalmente palmados, ~13 surcos costales) cuando la foto de campo no permite distinguir con certeza especies cercanas o crípticas (ej. complejo B. subpalmata, B. pesrubra, B. robusta, B. colonnea o B. striatula).',
    ethologyBehavior:
      'Nocturna, de respiración exclusivamente cutánea; trepa sobre hojas húmedas y bromelias en noches con neblina o llovizna.',
    reproductionNotes:
      'Desarrollo directo sin fase acuática de renacuajo; puestas terrestres custodiadas en musgo o bajo corteza.',
    safetyCurationNotes:
      'CURADURÍA TAXONÓMICA CBLS (ambitoRegistro: "cbls" · CBLS / Talamanca). Usar esta ficha de respaldo siempre que exista duda a nivel de especie dentro de Bolitoglossa (recordar que Chiropterotriton NO habita en Costa Rica). Protocolo Academia CBLS: no manipular, aplicar bioseguridad Bd/Bsal y anotar altitud exacta.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Respaldo curatorial oficial del CBLS para salamandras del género Bolitoglossa cuando la fotografía no permite confirmar especie exacta.',
    references: REF_AMPH,
    fotoCredito: 'Reynerfoto_naturalistacr (ej. Bolitoglossa colonnea)',
  },
  // =========================================================================
  // INVERTEBRADOS — LOTE 9: ARÁCNIDOS (4 nuevas · CBLS-SP-653 a CBLS-SP-656)
  // =========================================================================
  {
    num: 653,
    scientificName: 'Pamphobeteus sp.',
    commonName: 'Tarántula de bosque / Tarántula terrizo',
    taxon: 'Arácnidos',
    orderFamily: 'Araneae · Theraphosidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/156595646/medium.jpg',
    altitudinalRange: '400–2 200 m s. n. m.',
    habitat:
      'Suelo de bosque húmedo, taludes con musgo, raíces huecas y madrigueras entre hojarasca en laderas del CBLS y Talamanca (CBLS / Talamanca).',
    description:
      'Tarántula terrestre robusta de gran porte, de coloración pardo oscura a negruzca con setas largas y reflejos tenues en el caparazón o fémures según sexo y muda; ficha de curaduría para terafósidos grandes de bosque húmedo.',
    ethologyBehavior:
      'Nocturna y oportunista; aguarda presas (insectos grandes y pequeños vertebrados) desde la entrada de su refugio bajo raíces o piedras.',
    reproductionNotes:
      'Los machos adultos vagan en época lluviosa buscando madrigueras de hembras; las hembras son longevas y resguardan un saco de huevos de seda en su cueva.',
    safetyCurationNotes:
      'PRECAUCIÓN CON PELOS URTICANTES (ambitoRegistro: "cbls" · CBLS / Talamanca). Observar y fotografiar SIEMPRE a distancia segura sin manipular ni provocar; ante estrés puede patear setas urticantes irritantes para piel y ojos. Verificar en curaduría frente a géneros locales de Costa Rica (Sericopelma, Megaphobema, Abdomegaphobema).',
    bioacousticsNotes: 'Sin vocalización aérea; percibe vibraciones del sustrato.',
    featuredNote:
      'Tarántula terrestre robusta de bosque húmedo; documentar siempre a distancia por presencia de pelos urticantes.',
    references: REF_ARACH,
    fotoCredito: 'danielblanco521 · iNaturalist (Heath River Wildlife Center)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/94405935',
  },
  {
    num: 654,
    scientificName: 'Psalmopoeus reduncus',
    commonName: 'Tarántula arborícola de Costa Rica',
    taxon: 'Arácnidos',
    orderFamily: 'Araneae · Theraphosidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/718254354/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Cortezas, huecos de árboles, bromelias epífitas y troncos con musgo de bosques húmedos y premontanos (Bosque húmedo / CBLS).',
    description:
      'Tarántula arborícola esbelta y ágil de Costa Rica (envergadura 9–13 cm), coloración pardo olivácea a chocolate oscuro con largas patas peludas, franjas claras sutiles en el abdomen en juveniles y almohadillas tarsales iridiscentes para trepar.',
    ethologyBehavior:
      'Estrictamente nocturna y arborícola; teje tubos de seda disimulados con líquenes y detritos sobre troncos o dentro de bromelias.',
    reproductionNotes:
      'La hembra produce una ooteca esférica de seda dentro de su refugio arbóreo y custodia a las crías hasta sus primeras mudas.',
    safetyCurationNotes:
      'OBSERVACIÓN A DISTANCIA SEGURA (ambitoRegistro: "cbls" · Bosque húmedo / CBLS). Carece de pelos urticantes, pero es extremadamente rápida y defensiva si se acorrala; su mordedura es dolorosa aunque sin riesgo letal documentado. No manipular ni desalojar de su refugio.',
    bioacousticsNotes: 'Sin vocalización; puede producir leve estridulación defensiva.',
    featuredNote:
      'Tarántula arborícola ágil y emblemática de Costa Rica que habita troncos con musgo y bromelias en bosque húmedo.',
    references: REF_ARACH,
    fotoCredito: 'Bastian Gargiulo · iNaturalist (Osa, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/391963867',
  },
  {
    num: 655,
    scientificName: 'Brachypelma / Sericopelma sp.',
    commonName: 'Tarántula de madriguera (curaduría)',
    taxon: 'Arácnidos',
    orderFamily: 'Araneae · Theraphosidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/57394716/medium.jpg',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Madrigueras excavadas en taludes, potreros arbolados, cafetales y bordes de bosque en corredores biológicos (ambitoRegistro: "externo" · Corredores / Curaduría).',
    description:
      'Ficha taxonómica de respaldo curatorial para tarántulas terrestres cavadoras de los géneros Sericopelma, Tliltocatl o Brachypelma (en sentido amplio), de cuerpo aterciopelado oscuro o con pelos rojizos/dorados cuando la foto no permite determinación específica.',
    ethologyBehavior:
      'Nocturna y sedentaria; excava galerías tubulares forradas ligeramente con seda en taludes de tierra firme y sale al anochecer.',
    reproductionNotes:
      'Crecimiento lento y alta longevidad en hembras; vulnerables a extracción ilegal para comercio de mascotas y atropello vial de machos errantes.',
    safetyCurationNotes:
      'PRECAUCIÓN POR PELOS URTICANTES Y CURADURÍA (ambitoRegistro: "externo" · Corredores / Curaduría). Documentar a distancia segura sin tocar ni extraer; recordar que en Costa Rica muchas especies históricamente citadas como Brachypelma hoy pertenecen a Tliltocatl o Sericopelma.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Respaldo curatorial para tarántulas cavadoras terrestres (Sericopelma / complejo Brachypelma) en corredores biológicos.',
    references: REF_ARACH,
    fotoCredito: 'Alex Novarro · iNaturalist (Sarapiquí, Costa Rica)',
    fotoLicencia: 'CC BY',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/36317131',
  },
  {
    num: 656,
    scientificName: 'Cupiennius salei',
    commonName: 'Araña errante de bromelias',
    taxon: 'Arácnidos',
    orderFamily: 'Araneae · Trechaleidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/743592186/medium.jpg',
    altitudinalRange: '0–1 900 m s. n. m.',
    habitat:
      'Bromelias epífitas, platanillas, hojas anchas de sotobosque y bordes de cafetales y bosque nuboso (Nuboso / CBLS).',
    description:
      'Araña cazadora grande (longitud corporal 25–35 mm; envergadura hasta 10 cm), dorso pardo rojizo o grisáceo con patrón foliar sutil, patas fuertes con manchas anilladas y faz ventral clara sin las marcas negras y rojas típicas de Phoneutria.',
    ethologyBehavior:
      'Nocturna y cazadora al acecho sin telaraña de captura; de día se oculta en axilas de bromelias o bajo hojas de banano y heliconias.',
    reproductionNotes:
      'La hembra transporta un saco de huevos blanco esférico sujeto a sus hileras y quelíceros hasta la eclosión de las crías.',
    safetyCurationNotes:
      'OBSERVAR A DISTANCIA SEGURA (ambitoRegistro: "cbls" · Nuboso / CBLS). Aunque su veneno es mucho más leve que el de Phoneutria boliviensis (araña bananera), frecuentemente se confunde con ella en campo; NO manipular y fotografiar quelíceros y patrón dorsal con zoom.',
    bioacousticsNotes:
      'Los machos producen vibraciones de cortejo transmitidas a través de las hojas de bromelias y bananos.',
    featuredNote:
      'Gran araña cazadora nocturna de bromelias y hojas anchas; clave diferenciarla a distancia de Phoneutria.',
    references: REF_ARACH,
    fotoCredito: 'Roster Moraga · iNaturalist (La Cruz, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/404875301',
  },
  // =========================================================================
  // INVERTEBRADOS — LOTE 9: INSECTOS (5 nuevas · CBLS-SP-657 a CBLS-SP-661)
  // =========================================================================
  {
    num: 657,
    scientificName: 'Heliconius melpomene',
    commonName: 'Heliconia / Mariposa pasión',
    taxon: 'Insectos',
    orderFamily: 'Lepidoptera · Nymphalidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/53387659/medium.jpg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Bordes de bosque húmedo, claros soleados, senderos con bejucos de Passiflora y cafetales biodiversos (Bordes / CBLS).',
    description:
      'Mariposa alargada de alas negro aterciopelado con intensa banda carmesí en las alas anteriores y barra amarilla en las posteriores (en Costa Rica, subespecie H. melpomene rosina); célebre co-mimética mülleriana de Heliconius erato.',
    ethologyBehavior:
      'Diurna, de vuelo lento y conspicuo; se alimenta de néctar y polen (lo que le otorga gran longevidad) y duerme en perchas comunales sobre ramas delgadas.',
    reproductionNotes:
      'Las larvas se alimentan exclusivamente de plantas hospederas del género Passiflora (granadillas y maracuyás silvestres), acumulando compuestos defensivos.',
    safetyCurationNotes:
      'LEPIDÓPTERO SENSIBLE (ambitoRegistro: "cbls" · Bordes / CBLS). Fotografiar sin capturar ni tocar las alas (las escamas se dañan irreversiblemente). En curaduría, separar de Heliconius erato revisando el número de puntos rojos en la base ventral del ala posterior.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Mariposa negra con bandas roja y amarilla que forma un clásico anillo de mimetismo mülleriano junto a Heliconius erato.',
    references: REF_INSECT,
    fotoCredito:
      'bridgitte1234 · iNaturalist (Provincia de Puntarenas, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/33956502',
  },
  {
    num: 658,
    scientificName: 'Phanaeus pyrois',
    commonName: 'Escarabajo estercolero iridiscente',
    taxon: 'Insectos',
    orderFamily: 'Coleoptera · Scarabaeidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/253330939/medium.jpeg',
    altitudinalRange: '0–1 800 m s. n. m.',
    habitat:
      'Suelo de bosque húmedo, bordes boscosos, senderos y potreros arbolados con presencia de fauna silvestre (Potreros / Bosque).',
    description:
      'Escarabajo coprófago compacto y robusto (13–20 mm) con brillo metálico deslumbrante que varía entre rojo cobrizo, verde esmeralda, azul eléctrico o negro violáceo; los machos mayores portan un cuerno cefálico recurvado y pronoto triangular esculpido.',
    ethologyBehavior:
      'Diurno; localiza estiércol de mamíferos silvestres (monos, dantas, felinos) y carroña mediante el olfato, enterrando porciones en túneles profundos para reciclar nutrientes.',
    reproductionNotes:
      'La pareja coopera cavando galerías subterráneas donde moldean bolas nido de estiércol para el desarrollo larvario.',
    safetyCurationNotes:
      'BIOINDICADOR CLAVE DE SALUD DEL SUELO (ambitoRegistro: "cbls" · Potreros / Bosque). Inofensivo; documentar en su sitio sin extraer ni perturbar su labor de reciclaje de nutrientes y dispersión secundaria de semillas.',
    bioacousticsNotes: 'Zumbido grave en vuelo diurno bajo sobre el sotobosque.',
    featuredNote:
      'Escarabajo estercolero metálico iridiscente esencial para el reciclaje de nutrientes y salud ecológica del bosque.',
    references: REF_INSECT,
    fotoCredito: 'yoley · iNaturalist (Finca El Nisperal)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/147242415',
  },
  {
    num: 659,
    scientificName: 'Odontotaenius disjunctus',
    commonName: 'Escarabajo de tronco podrido',
    taxon: 'Insectos',
    orderFamily: 'Coleoptera · Passalidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/235146321/medium.jpg',
    altitudinalRange: '800–2 600 m s. n. m.',
    habitat:
      'Interior de troncos caídos en descomposición húmeda de robledales y bosques montanos (Robledales / CBLS).',
    description:
      'Escarabajo pasálido alargado y aplanado (30–40 mm), negro azabache brillante con élitros profundamente estriados, pequeño cuerno frontal curvado hacia adelante y flecos dorados en el margen del tórax y patas.',
    ethologyBehavior:
      'Subsocial; adultos y larvas conviven dentro de galerías excavadas en madera podrida, descomponiendo celulosa y comunicándose mediante chirridos de estridulación.',
    reproductionNotes:
      'Cuidado parental notable: ambos padres mastican pulpa de madera enriquecida con sus simbiontes intestinales para alimentar a las larvas.',
    safetyCurationNotes:
      'CURADURÍA ENTOMOLÓGICA CBLS (ambitoRegistro: "cbls" · Robledales / CBLS). En Costa Rica, los pasálidos de robledales montanos incluyen especies centroamericanas cercanas (ej. Odontotaenius striatopunctatus, Heliscus, Passalus y Proculus); registrar sin destruir los troncos ni manipular las colonias.',
    bioacousticsNotes:
      'Produce más de una docena de señales acústicas de estridulación frotando el abdomen contra las alas bajo los élitros.',
    featuredNote:
      'Escarabajo negro brillante subsocial de madera podrida que cuida a sus larvas y se comunica por estridulación.',
    references: REF_INSECT,
    fotoCredito: 'The Leach · iNaturalist (FL, US)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/137658403',
  },
  {
    num: 660,
    scientificName: 'Bombus ephippiatus',
    commonName: 'Abejorro de montaña',
    taxon: 'Insectos',
    orderFamily: 'Hymenoptera · Apidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/542169004/medium.jpg',
    altitudinalRange: '1 200–3 400 m s. n. m.',
    habitat:
      'Bosques nubosos, robledales, bordes floridos, cafetales de altura, cultivos de mora/aguacate y páramos del CBLS y Cerro de la Muerte (CBLS / Páramo).',
    description:
      'Abejorro robusto y muy peludo de tierras altas mesoamericanas, con tórax negro aterciopelado, collar y segmentos anteriores del abdomen amarillo brillante o anaranjado-rojizo y extremo abdominal negro (polimórfico según elevación).',
    ethologyBehavior:
      'Diurno y activo incluso con temperaturas frías y neblina; realiza polinización por zumbido (buzz pollination) fundamental para flora de montaña y cultivos de la Zona de los Santos.',
    reproductionNotes:
      'Eusocial; forma colonias en cavidades subterráneas, troncos huecos o bajo macollas densas de pasto y musgo.',
    safetyCurationNotes:
      'POLINIZADOR CLAVE DE ALTURA (ambitoRegistro: "cbls" · CBLS / Páramo). Documentar a distancia prudente mientras forrajea flores; aunque dócil, las hembras pueden aguijonear si son apretadas o si se perturba su nido.',
    bioacousticsNotes:
      'Zumbido grave y constante en vuelo; vibración aguda audible durante la polinización por zumbido en flores.',
    featuredNote:
      'Polinizador esencial de los bosques nubosos, cafetales de altura y páramos de la Zona de los Santos y Cerro de la Muerte.',
    references: REF_INSECT,
    fotoCredito: 'Aspen Workman · iNaturalist (Copey District, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/300891102',
  },
  {
    num: 661,
    scientificName: 'Photinus sp.',
    commonName: 'Luciérnaga / Candelilla',
    taxon: 'Insectos',
    orderFamily: 'Coleoptera · Lampyridae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/77000720/medium.jpeg',
    altitudinalRange: '0–2 400 m s. n. m.',
    habitat:
      'Bordes de bosque húmedo, quebradas, cafetales con sombra, potreros arbolados y vegetación ribereña libre de contaminación lumínica (Bordes / Quebradas).',
    description:
      'Escarabajo de cuerpo blando y alargado (8–16 mm) con élitros pardo oscuros bordeados de amarillo pálido, pronoto rosado-anaranjado con mancha central oscura y segmentos abdominales ventrales bioluminiscentes.',
    ethologyBehavior:
      'Crepuscular y nocturno; los machos vuelan emitiendo destellos amarillo-verdosos codificados en ritmos específicos para localizar hembras posadas en la vegetación.',
    reproductionNotes:
      'Las larvas depredadoras viven en suelos húmedos y hojarasca alimentándose de babosas, caracoles y lombrices.',
    safetyCurationNotes:
      'BIOINDICADOR DE CALIDAD AMBIENTAL Y OSCURIDAD NOCTURNA (ambitoRegistro: "cbls" · Bordes / Quebradas). Evitar usar linternas fuertes o flash repetido sobre grupos en cortejo; observar y documentar sin capturar.',
    bioacousticsNotes: 'Comunicación luminosa (bioluminiscencia), sin sonido.',
    featuredNote:
      'Luciérnaga de bordes y quebradas sumamente sensible a pesticidas y contaminación lumínica; valioso indicador nocturno del CBLS.',
    references: REF_INSECT,
    fotoCredito: 'Gerrit Öhm · iNaturalist (San José Province, Costa Rica)',
    fotoLicencia: 'CC BY-NC',
    fotoFuenteUrl: 'https://www.inaturalist.org/observations/48524339',
  },
  {
    num: 662,
    scientificName: 'Spartocera gigantea',
    commonName: 'Chinche gigante de bosque / Chinche coreido gigante',
    taxon: 'Insectos',
    orderFamily: 'Hemiptera · Coreidae',
    regionBiogeografica: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://i.pinimg.com/736x/88/09/e6/8809e61fc87b26dd9e53f9fd4d3cc700.jpg',
    altitudinalRange: '0–2 000 m s. n. m.',
    habitat:
      'Bordes de bosque húmedo, claros soleados, vegetación secundaria, matorrales y cafetales con sombra (Bordes / CBLS).',
    description:
      'Chinche coreido neotropical robusto y aplanado de gran tamaño (18–26 mm), con cuerpo ancho en tono castaño oscuro, pardo rojizo o anaranjado ocre, pronoto trapezoidal prominente, escutelo triangular, márgenes abdominales (conexivo) expandidos y antenas largas oscuras de cuatro segmentos.',
    ethologyBehavior:
      'Predominantemente diurna y fitófaga; se posa sobre tallos, brotes y hojas de plantas arbustivas y solanáceas silvestres para succionar savia con su aparato bucal picador-chupador.',
    reproductionNotes:
      'La hembra deposita grupos ordenados de huevos operculados sobre tallos y hojas hospederas; las ninfas atraviesan cinco estadios gregarios antes de mudar a adultos alados.',
    safetyCurationNotes:
      'TOTALMENTE INOFENSIVA PARA HUMANOS (ambitoRegistro: "cbls" · Bordes / CBLS). Es fitófaga (NO es chinche besucona/vector de Chagas; se distingue por su cuerpo ancho y cabeza pequeña). Al sentirse amenazada libera secreciones defensivas de olor fuerte desde sus glándulas metatorácicas; fotografiar a distancia segura sin manipular.',
    bioacousticsNotes: 'Sin vocalización; vuelo corto con zumbido grave.',
    featuredNote:
      'Llamativo chinche gigante fitófago de bordes de bosque húmedo; totalmente inofensivo y fácil de reconocer por su cuerpo ancho y pronoto robusto.',
    references: REF_INSECT,
  },
];

export const NATIONAL_SPECIES_CBLS_CATALOG: SpeciesRecord[] =
  NATIONAL_SPECIES_SEEDS.map(buildNationalSpeciesRecord);
