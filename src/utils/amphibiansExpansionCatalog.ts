import type {
  ActivityCycleOption,
  IucnCategory,
  RegionBiogeograficaCBLS,
  SpeciesRecord,
} from '../types/cbls';

interface AmphibianExpansionSeed {
  num: number;
  scientificName: string;
  commonName: string;
  orderFamily: string;
  regionBiogeografica: RegionBiogeograficaCBLS;
  subRegionLabel: string;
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
  featuredNote: string;
  references: string;
}

const UPDATED_AT_ISO = '2026-12-16T21:27:00.000Z';

const REF_SALAMANDER =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica. University of Chicago Press. | Kubicki, B., Arias, E. & Parra-Olea, G. (Estudios de Plethodontidae de Costa Rica) / AmphibiaWeb & IUCN Red List.';
const REF_ANURA =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica. University of Chicago Press. | AmphibiaWeb & IUCN Red List (Anfibios de Costa Rica).';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildAmphibianRecord(seed: AmphibianExpansionSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  return {
    id: `sp-cbls-${padded}-${slugifyScientific(seed.scientificName)}`,
    catalogCode: `CBLS-SP-${padded}`,
    scientificName: seed.scientificName,
    commonName: seed.commonName,
    taxon: 'Anfibios',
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
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat principal: ${seed.habitat} Región biogeográfica: ${seed.subRegionLabel}.`,
      courtshipReproduction: seed.reproductionNotes,
      interIntraRelations: seed.curationNotes,
      confirmedReferences: `${seed.references} | IUCN Red List (${seed.scientificName}, Categoría: ${seed.iucn}). | Curaduría Anfibios · Bitácora CBLS (${seed.subRegionLabel}).`,
    },
    featuredNote: `${seed.orderFamily} · ${seed.subRegionLabel} (${seed.altitudinalRange}). ${seed.featuredNote}`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Curaduría CBLS',
  };
}

/**
 * 28 nuevas especies de anfibios de Costa Rica (CBLS-SP-583 a CBLS-SP-610):
 * - 15 salamandras nuevas (Plethodontidae: Oedipina, Nototriton, Bolitoglossa)
 * - 13 ranas y sapitos nuevos (Craugastoridae, Bufonidae, Strabomantidae, Eleutherodactylidae)
 * Verificadas sin duplicados contra el catálogo activo en Firestore.
 */
const AMPHIBIANS_EXPANSION_SEEDS: AmphibianExpansionSeed[] = [
  // =========================================================================
  // SALAMANDRAS NUEVAS — PLETHODONTIDAE (15 especies · CBLS-SP-583 a CBLS-SP-597)
  // =========================================================================
  {
    num: 583,
    scientificName: 'Oedipina poelzi',
    commonName: 'Salamandra lombriz de Poelz',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Premontano',
    iucn: 'EN',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/53618762/medium.jpeg',
    altitudinalRange: '700–2 050 m s. n. m.',
    habitat:
      'Hojarasca húmeda, troncos caídos en descomposición, musgo y suelo boscoso en bosques húmedos premontanos y montanos bajos de la vertiente Caribe.',
    description:
      'Salamandra lombriz mediana-alargada (hasta 14–16 cm) de cuerpo muy esbelto, patas pequeñas y una distintiva banda dorsal ancha pardo-dorada o cobriza brillante que contrasta nítidamente con los flancos y el vientre oscuros.',
    ethologyBehavior:
      'Nocturna y semifosorial; habita bajo troncos húmedos, corteza suelta y taludes musgosos donde caza pequeños artrópodos de suelo.',
    reproductionNotes:
      'Desarrollo directo sin fase larvaria acuática; la hembra deposita y cuida pequeños racimos de huevos en madera podrida o musgo saturado de humedad.',
    curationNotes:
      'En Peligro (EN) por pérdida de bosques premontanos húmedos. Diferenciar de Oedipina uniformis por su banda dorsal clara cobriza contrastante.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido sin pulmones de respiración exclusivamente cutánea.',
    featuredNote:
      'Salamandra lombriz premontana En Peligro (EN) con llamativa banda dorsal pardo-cobriza sobre flancos oscuros.',
    references: REF_SALAMANDER,
  },
  {
    num: 584,
    scientificName: 'Oedipina pseudouniformis',
    commonName: 'Salamandra lombriz seudouniforme',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas / Premontano',
    iucn: 'EN',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/44475846/medium.jpg',
    altitudinalRange: '100–1 500 m s. n. m.',
    habitat:
      'Suelo húmedo, hojarasca profunda, troncos en descomposición y bancos musgosos en bosques húmedos tropicales y premontanos.',
    description:
      'Salamandra vermiforme larga y delgada (13–17 cm) con 19 surcos costales, extremidades diminutas y coloración uniformemente gris plomo oscuro a negruzco con delicado moteado claro o manchas blancas diminutas en el dorso y cola.',
    ethologyBehavior:
      'Nocturna y fosorial; se desplaza ágilmente por galerías de suelo húmedo y bajo corteza alimentándose de hormigas, ácaros y larvas diminutas.',
    reproductionNotes:
      'Ovípara de desarrollo directo terrestre bajo troncos húmedos o raíces.',
    curationNotes:
      'En Peligro (EN). Muy similar a Oedipina uniformis (CBLS-SP-108); requiere examen cuidadoso de surcos costales, proporciones del hocico y localidad altitudinal.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido apulmonado de respiración cutánea.',
    featuredNote:
      'Salamandra lombriz fosorial En Peligro (EN), estrechamente emparentada con O. uniformis en bosques húmedos y premontanos.',
    references: REF_SALAMANDER,
  },
  {
    num: 585,
    scientificName: 'Nototriton gamezi',
    commonName: 'Salamandra de musgo de Gámez',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/142439/medium.jpg',
    altitudinalRange: '1 500–1 800 m s. n. m.',
    habitat:
      'Musgos densos, bromelias epífitas y sotobosque húmedo de bosques nubosos de montaña (Cordillera de Tilarán / Monteverde y ambientes nubosos equivalentes).',
    description:
      'Salamandra diminuta y esbelta (60–75 mm con cola) con cabeza estrecha, fosas nasales relativamente grandes, patas pequeñas con dedos parcialmente fusionados y dorso pardo oscuro a castaño con banda o motas bronceadas finas.',
    ethologyBehavior:
      'Nocturna y semiarborícola; se refugia entre colchones de musgo empapado y bromelias durante el día y forrajea microartrópodos en superficies húmedas por la noche.',
    reproductionNotes:
      'Desarrollo directo terrestre; la hembra deposita pequeñas puestas entre musgos húmedos epífitos.',
    curationNotes:
      'Endémica de Costa Rica (Vulnerable, VU), dedicada a Rodrigo Gámez (INBio). Extremadamente sensible a la desecación del bosque nuboso.',
    bioacousticsNotes:
      'Sin vocalización; salamandra diminuta de respiración cutánea.',
    featuredNote:
      'Diminuta salamandra de musgo endémica de bosques nubosos de Costa Rica (VU), habitante de musgos y bromelias.',
    references: REF_SALAMANDER,
  },
  {
    num: 586,
    scientificName: 'Nototriton tapanti',
    commonName: 'Salamandra de musgo de Tapantí',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/706982993/medium.jpg',
    altitudinalRange: '1 300–1 800 m s. n. m.',
    habitat:
      'Bosque montano muy húmedo y nuboso en el sector de Tapantí y estribaciones norte de la Cordillera de Talamanca, entre colchones de musgo sobre árboles y taludes.',
    description:
      'Salamandra de musgo muy pequeña y estilizada (60–80 mm) con extremidades muy delgadas, cola más larga que el cuerpo y dorso pardo-rojizo a oscuro con parches o líneas dorsolaterales claras difusas.',
    ethologyBehavior:
      'Nocturna y muscícola; depende de la humedad constante por neblina y lluvia horizontal propia del macizo de Tapantí.',
    reproductionNotes:
      'Desarrollo directo en tapetes de musgo y briofitas epífitas sin etapa larval libre.',
    curationNotes:
      'Endémica del sector Tapantí–Talamanca (VU). Su hallazgo en zonas limítrofes del CBLS reviste alto valor para el monitoreo de conectividad boscosa.',
    bioacousticsNotes:
      'Sin vocalización; respiración estrictamente cutánea.',
    featuredNote:
      'Salamandra de musgo endémica del sector Tapantí–Talamanca (VU), indicadora de bosques nubosos intactos.',
    references: REF_SALAMANDER,
  },
  {
    num: 587,
    scientificName: 'Bolitoglossa robusta',
    commonName: 'Salamandra robusta',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/122273702/medium.jpg',
    altitudinalRange: '1 300–2 300 m s. n. m.',
    habitat:
      'Bosques montanos y nubosos húmedos, hojarasca gruesa, troncos caídos y vegetación baja en la Cordillera Central y Talamanca (incluyendo el CBLS).',
    description:
      'La salamandra más grande y corpulenta de Costa Rica (hasta 20–23 cm total), de cuerpo macizo, extremidades vigorosas con pies palmeados y coloración dorsal negro lustroso a pardo muy oscuro con una conspicua franja o collar claro/anaranjado en la garganta o flancos en muchos ejemplares.',
    ethologyBehavior:
      'Nocturna y terrestre-semiarborícola; se refugia bajo troncos grandes y bancos musgosos durante el día y emerge en noches lluviosas para cazar insectos grandes.',
    reproductionNotes:
      'Desarrollo directo; la hembra deposita puestas relativamente numerosas (20–40 huevos) bajo troncos húmedos y las protege hasta la eclosión.',
    curationNotes:
      'Especie emblemática de bosques nubosos montanos del CBLS y cordilleras de Costa Rica; inconfundible por su gran tamaño corporal frente a B. subpalmata o B. pesrubra.',
    bioacousticsNotes:
      'Sin vocalización; puede exudar secreción cutánea pegajosa defensiva si es manipulada.',
    featuredNote:
      'La salamandra más grande y robusta de Costa Rica, habitante nocturna de bosques montanos y nubosos.',
    references: REF_SALAMANDER,
  },
  {
    num: 588,
    scientificName: 'Bolitoglossa gracilis',
    commonName: 'Salamandra grácil',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/760555932/medium.jpg',
    altitudinalRange: '1 200–1 900 m s. n. m.',
    habitat:
      'Sotobosque húmedo, arbustos, helechos, hojas anchas y musgo sobre ramas bajas en bosques montanos y nubosos (Tapantí y vertiente Caribe de Talamanca).',
    description:
      'Salamandra pequeña, fina y muy vistosa (70–95 mm) de cuerpo esbelto, ojos grandes prominentes y llamativa coloración dorsal amarilla, crema o anaranjada brillante con finas líneas, manchas oscuras o vientre jaspeado.',
    ethologyBehavior:
      'Nocturna y arborícola; suele observarse trepada en hojas de sotobosque, helechos y ramas cubiertas de musgo en noches húmedas.',
    reproductionNotes:
      'Desarrollo directo terrestre o epífito en bromelias y musgos densos.',
    curationNotes:
      'Endémica de Costa Rica (Vulnerable, VU). Muy apreciada en monitoreo de bosque nuboso; nunca manipular con manos secas ni con repelente.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido de respiración cutánea.',
    featuredNote:
      'Salamandra arborícola endémica y llamativa de tonos amarillo-naranja en bosques nubosos montanos (VU).',
    references: REF_SALAMANDER,
  },
  {
    num: 589,
    scientificName: 'Bolitoglossa obscura',
    commonName: 'Salamandra oscura',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl: '/species/bolitoglossa-compacta.jpg',
    altitudinalRange: '1 250–1 800 m s. n. m.',
    habitat:
      'Bosques muy húmedos premontanos y montanos bajos del sector Orosí–Tapantí y estribaciones adyacentes de la Cordillera de Talamanca.',
    description:
      'Salamandra mediana-robusta (90–125 mm) de pies ampliamente palmeados, cabeza ancha y coloración dorsal uniformemente pardo muy oscuro a negruzco con tenues motas más claras en flancos y extremidades.',
    ethologyBehavior:
      'Nocturna y arborícola en sotobosque denso; durante el día se oculta en bromelias epífitas, grietas de corteza y hojarasca húmeda.',
    reproductionNotes:
      'Desarrollo directo sin etapa larvaria acuática en sustratos húmedos del bosque nuboso.',
    curationNotes:
      'Endémica de distribución muy restringida en Costa Rica (Orosí / Tapantí; VU). Nota de imagen: utiliza fotografía de referencia del género Bolitoglossa en caché local mientras se documenta registro fotográfico directo en campo.',
    bioacousticsNotes:
      'Sin vocalización; respiración cutánea estricta.',
    featuredNote:
      'Salamandra oscura endémica del sector Orosí–Tapantí (VU), restringida a bosques nubosos muy húmedos.',
    references: REF_SALAMANDER,
  },
  {
    num: 590,
    scientificName: 'Bolitoglossa splendida',
    commonName: 'Salamandra espléndida',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'CR',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/351398258/medium.jpg',
    altitudinalRange: '1 800–2 100 m s. n. m.',
    habitat:
      'Bosque nuboso maduro con abundantes musgos, bromelias y helechos en la Cordillera de Talamanca.',
    description:
      'Salamandra mediana de extraordinaria belleza (95–120 mm), de coloración negra aterciopelada contrastada con vívidas bandas, manchas o flancos rojo-anaranjados y dorados intensos y pies ampliamente palmeados.',
    ethologyBehavior:
      'Nocturna y arborícola; se desplaza por vegetación cubierta de musgo y hojas húmedas del bosque nuboso primario.',
    reproductionNotes:
      'Desarrollo directo en bromelias y musgos epífitos del bosque nuboso intacto.',
    curationNotes:
      'MICROENDÉMICA DE TALAMANCA EN PELIGRO CRÍTICO (CR), conocida de muy pocos ejemplares. Prioridad máxima de conservación: ocultar siempre las coordenadas exactas si se registra en campo.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido apulmonado.',
    featuredNote:
      'Especie joya de la Cordillera de Talamanca En Peligro Crítico (CR), de patrón negro con marcas rojo-naranja vibrantes.',
    references:
      'Boza-Oviedo, E. et al. (2012). Salamanders from the eastern Cordillera de Talamanca, Costa Rica. Zootaxa. | AmphibiaWeb & IUCN Red List.',
  },
  {
    num: 591,
    scientificName: 'Bolitoglossa chiquitica',
    commonName: 'Salamandra chiquitica',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'Cordillera de Talamanca',
    iucn: 'EN',
    activityCycle: 'Nocturna',
    photoUrl: '/species/bolitoglossa-minutula.jpg',
    altitudinalRange: '2 100–2 600 m s. n. m.',
    habitat:
      'Bosque húmedo montano de altura con abundante musgo y bromelias en Alta Talamanca (Parque Internacional La Amistad y sectores aledaños).',
    description:
      'Salamandra diminuta («chiquitica», ~50–65 mm total) perteneciente al subgénero Eladinea, de extremidades cortas, pies palmeados pequeños y dorso pardo oscuro a marrón rojizo con pequeñas motas claras.',
    ethologyBehavior:
      'Nocturna; habita musgos gruesos, hojarasca húmeda y bromelias bajas en bosques montanos fríos y muy lluviosos.',
    reproductionNotes:
      'Desarrollo directo terrestre sin fase acuática.',
    curationNotes:
      'Microendémica de Alta Talamanca (descrita recientemente por Arias y colaboradores; evaluada como amenazada / EN). Nota de imagen: utiliza fotografía de referencia local del género Bolitoglossa en espera de fotografía en campo.',
    bioacousticsNotes:
      'Sin vocalización; respiración cutánea estricta.',
    featuredNote:
      'Salamandra enana microendémica de los bosques húmedos de altura de Alta Talamanca.',
    references: REF_SALAMANDER,
  },
  {
    num: 592,
    scientificName: 'Bolitoglossa silentium',
    commonName: 'Salamandra del Silencio',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Alta Talamanca (Valle del Silencio / Telire, Costa Rica)',
    iucn: 'EN',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/316287545/medium.jpeg',
    altitudinalRange: '2 200–2 600 m s. n. m.',
    habitat:
      'Bosques húmedos y nubosos de altura en la Estación Biológica Valle del Silencio (Telire, Alta Talamanca, Costa Rica), fuera del polígono oficial CBLS.',
    description:
      'Salamandra sin pulmones (Plethodontidae, subgénero Eladinea) con intercambio gaseoso cutáneo y desarrollo directo; descrita formalmente en 2024 a partir de material recolectado en 2008 en la Estación Biológica Valle del Silencio (Telire, Alta Talamanca, Costa Rica), conocida por poquísimos ejemplares documentados.',
    ethologyBehavior:
      'Nocturna y dependiente de alta humedad ambiental para el intercambio gaseoso cutáneo en bosques nubosos y montanos húmedos de altura.',
    reproductionNotes:
      'Desarrollo directo terrestre (sin fase larvaria acuática), característico de los pletodóntidos del subgénero Eladinea.',
    curationNotes:
      'Nota de curaduría: NO corresponde a Tarrazú, Dota ni León Cortés (fuera del polígono oficial CBLS). Si se documenta en Alta Talamanca (Valle del Silencio / Telire), debe registrarse con ambitoRegistro: "externo". Su distribución y estado de conservación cuentan con escasos registros reportados (conocida por poquísimos ejemplares documentados); proteger siempre las coordenadas exactas ante cualquier hallazgo.',
    bioacousticsNotes:
      'Sin vocalización; salamandra sin pulmones (Plethodontidae, subgénero Eladinea) con intercambio gaseoso cutáneo.',
    featuredNote:
      'Salamandra sin pulmones de desarrollo directo (subgénero Eladinea) descrita en 2024 a partir de material de 2008 en Valle del Silencio (Telire, fuera del CBLS); poquísimos ejemplares documentados.',
    references:
      'Descripción formal (2024) basada en material recolectado en 2008 en la Estación Biológica Valle del Silencio, Telire, Alta Talamanca, Costa Rica (Bolitoglossa silentium, subgénero Eladinea). | AmphibiaWeb.',
  },
  {
    num: 593,
    scientificName: 'Nototriton costarricense',
    commonName: 'Salamandra de musgo costarricense',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'EN',
    activityCycle: 'Nocturna',
    photoUrl: '/species/nototriton-abscondens.jpg',
    altitudinalRange: '1 400–2 200 m s. n. m.',
    habitat:
      'Colchones de musgo, hepáticas y epífitas en bosques montanos y nubosos muy húmedos de Costa Rica.',
    description:
      'Salamandra de musgo muy pequeña y estilizada (55–75 mm) con cabeza estrecha, extremidades cortas y delgadas, cola larga y dorso pardo oscuro a canela con marcas laterales finas.',
    ethologyBehavior:
      'Nocturna y críptica; permanece inmersa dentro de tapetes de musgo saturado de agua y bromelias.',
    reproductionNotes:
      'Desarrollo directo en musgos húmedos sin fase larvaria acuática.',
    curationNotes:
      'Nota taxonómica: citada en literatura también como Nototriton costarricensis (Kubicki & Arias, 2016); se conserva el binomio solicitado para consistencia del catálogo. Usa foto de referencia local del género Nototriton.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido apulmonado.',
    featuredNote:
      'Diminuta salamandra de musgo endémica de bosques nubosos de Costa Rica (variante taxonómica N. costarricensis).',
    references: REF_SALAMANDER,
  },
  {
    num: 594,
    scientificName: 'Nototriton vereh',
    commonName: 'Salamandra de musgo vereh',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/657856618/medium.jpg',
    altitudinalRange: '1 300–2 100 m s. n. m.',
    habitat:
      'Bosques montanos y nubosos muy húmedos de Costa Rica, en capas densas de musgo sobre troncos, ramas y taludes.',
    description:
      'Salamandra de musgo diminuta y delgada (55–72 mm) de cola larga prensil, patas pequeñas y coloración pardo-castaña con moteado fino oscuro que ofrece camuflaje perfecto en briofitas.',
    ethologyBehavior:
      'Nocturna y muscícola; depende de microhábitats hiperhúmedos con neblina persistente.',
    reproductionNotes:
      'Desarrollo directo en sustratos musgosos húmedos.',
    curationNotes:
      'Especie críptica de bosque nuboso costarricense; cualquier hallazgo en campo requiere fotografías macro dorsales, laterales y de patas para confirmación curatorial. Fotografía de referencia del género Nototriton en Costa Rica.',
    bioacousticsNotes:
      'Sin vocalización; respiración cutánea.',
    featuredNote:
      'Salamandra diminuta de bosque nuboso costarricense, estrechamente asociada a tapetes de musgo húmedo.',
    references: REF_SALAMANDER,
  },
  {
    num: 595,
    scientificName: 'Nototriton kenorum',
    commonName: 'Salamandra de musgo de los Ken',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/734860417/medium.jpg',
    altitudinalRange: '1 500–2 300 m s. n. m.',
    habitat:
      'Bosques nubosos y montanos de altura en Costa Rica, entre musgos gruesos, hojarasca húmeda y epífitas.',
    description:
      'Salamandra de musgo pequeña y alargada (60–78 mm) con rostro estrecho, extremidades finas y coloración dorsal marrón oscuro a bronceado con delicado salpicado iridiscente claro.',
    ethologyBehavior:
      'Nocturna y sigilosa; forrajea colémbolos, ácaros y hormigas diminutas sobre musgos húmedos.',
    reproductionNotes:
      'Ovípara de desarrollo directo terrestre o epífito.',
    curationNotes:
      'Especie de distribución montana restringida en Costa Rica; requiere documentación macro detallada para curaduría. Fotografía de referencia del género Nototriton en Costa Rica.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido sin pulmones.',
    featuredNote:
      'Salamandra de musgo de bosques nubosos de altura de Costa Rica, sensible a alteraciones microclimáticas.',
    references: REF_SALAMANDER,
  },
  {
    num: 596,
    scientificName: 'Nototriton lateomuscus',
    commonName: 'Salamandra de musgo lateomuscus',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/609241420/medium.jpg',
    altitudinalRange: '1 400–2 100 m s. n. m.',
    habitat:
      'Tapetes gruesos de musgo («lateomuscus»: escondida en el musgo) y hojarasca húmeda en bosques nubosos y montanos de Costa Rica.',
    description:
      'Salamandra de musgo diminuta (55–72 mm) de cuerpo cilindrado muy fino, extremidades cortas, nariz pequeña y dorso castaño-pardo con contrastes sutiles oscuros en los flancos.',
    ethologyBehavior:
      'Nocturna y sumamente críptica; pasa prácticamente toda su vida oculta dentro de colchones profundos de musgo empapado.',
    reproductionNotes:
      'Desarrollo directo sin fase larval acuática dentro de musgos húmedos.',
    curationNotes:
      'Endémica de bosques nubosos de Costa Rica; bioindicadora estricta de humedad y cobertura boscosa madura.',
    bioacousticsNotes:
      'Sin vocalización; respiración estrictamente cutánea.',
    featuredNote:
      'Salamandra diminuta críptica que vive oculta dentro de colchones de musgo en bosques nubosos de Costa Rica.',
    references: REF_SALAMANDER,
  },
  {
    num: 597,
    scientificName: 'Nototriton maximo',
    commonName: 'Salamandra de musgo máxima',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'VU',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/655833438/medium.jpg',
    altitudinalRange: '1 400–2 200 m s. n. m.',
    habitat:
      'Bosques nubosos y montanos muy húmedos de Costa Rica, en vegetación epífita, musgos y troncos musgosos.',
    description:
      'Salamandra de musgo relativamente grande para su género (70–90 mm con cola), de cuerpo elongado, cola muy larga y coloración pardo-grisácea a marrón oscuro con moteado fino claro.',
    ethologyBehavior:
      'Nocturna y muscícola; forrajea microartrópodos en superficies empapadas de musgo y hojarasca en noches frías de neblina.',
    reproductionNotes:
      'Desarrollo directo terrestre en musgos y epífitas húmedas.',
    curationNotes:
      'Especie montana poco conocida de Costa Rica; registrar altitud, microhábitat y fotografía macro dorsal/lateral para validación curatorial. Fotografía de referencia del género Nototriton en Costa Rica.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido apulmonado.',
    featuredNote:
      'Salamandra de musgo de mayor talla relativa dentro de Nototriton, habitante de bosques nubosos montanos.',
    references: REF_SALAMANDER,
  },

  // =========================================================================
  // RANAS DE HOJARASCA Y QUEBRADA — CRAUGASTORIDAE (5 nuevas · CBLS-SP-598 a CBLS-SP-602)
  // =========================================================================
  {
    num: 598,
    scientificName: 'Craugastor gollmeri',
    commonName: 'Ranita de hojarasca de Gollmer',
    orderFamily: 'Anura · Craugastoridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/62175/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Hojarasca húmeda del suelo en bosques primarios y secundarios bien conservados desde tierras bajas hasta bosques premontanos.',
    description:
      'Rana de hojarasca mediana y esbelta (32–54 mm) de hocico puntiagudo, piernas largas y ágiles, una nítida máscara facial negra que abarca el tímpano, dorso pardo-rojizo o canela con un par de manchas negras dorsales en forma de gota y vientre crema.',
    ethologyBehavior:
      'Activa en la hojarasca tanto de día como de noche; realiza saltos largos y rápidos para escapar entre hojas secas al ser perturbada.',
    reproductionNotes:
      'Desarrollo directo terrestre; la hembra deposita huevos grandes en hojarasca húmeda de los cuales nacen ranitas completamente formadas.',
    curationNotes:
      'Diferenciar de Craugastor noblei y C. fitzingeri por la combinación de máscara facial oscura continua, patas largas y manchas dorsales oscuras emparejadas.',
    bioacousticsNotes:
      'Especie prácticamente silenciosa (los machos carecen de hendiduras vocales conspicuas).',
    featuredNote:
      'Ranita de hojarasca ágil de máscara facial negra y manchas dorsales oscuras, típica de bosques húmedos.',
    references: REF_ANURA,
  },
  {
    num: 599,
    scientificName: 'Craugastor stejnegerianus',
    commonName: 'Ranita de hojarasca de Stejneger',
    orderFamily: 'Anura · Craugastoridae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    subRegionLabel: 'Pacífico / Tierras Bajas',
    iucn: 'LC',
    activityCycle: 'Diurno/nocturno',
    photoUrl: 'https://static.inaturalist.org/photos/44627/medium.jpg',
    altitudinalRange: '0–1 350 m s. n. m.',
    habitat:
      'Hojarasca y suelo húmedo de bosques húmedos, bordes sombreados, cacaotales y cafetales del Pacífico Central y Sur (hasta sectores bajos del CBLS).',
    description:
      'Ranita de hojarasca pequeña y sumamente polimórfica (15–24 mm), con tonos pardos, grises, rojizos o amarillentos y frecuentes líneas vertebrales claras, manchas en forma de «W» escapular o bandas dorsolaterales.',
    ethologyBehavior:
      'Muy activa de día entre la hojarasca húmeda del suelo boscoso donde caza hormigas, ácaros y pequeños escarabajos; de noche reposa sobre hojas bajas.',
    reproductionNotes:
      'Desarrollo directo en hojarasca húmeda sin etapa de renacuajo acuático.',
    curationNotes:
      'Reemplaza en la vertiente Pacífica a Craugastor bransfordii (propia del Caribe); su altísimo polimorfismo cromático exige atención a la localidad y proporciones de dedos.',
    bioacousticsNotes:
      'Emite chirridos suaves y breves poco llamativos desde el suelo de hojarasca.',
    featuredNote:
      'Pequeña ranita de hojarasca diurna y muy polimórfica de la vertiente Pacífica, equivalente ecológico de C. bransfordii.',
    references: REF_ANURA,
  },
  {
    num: 600,
    scientificName: 'Craugastor rugulosus',
    commonName: 'Rana de quebrada rugulosa',
    orderFamily: 'Anura · Craugastoridae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/129005869/medium.jpeg',
    altitudinalRange: '0–2 000 m s. n. m.',
    habitat:
      'Rocas húmedas, pozas y márgenes pedregosos de quebradas y ríos limpios de montaña y piedemonte (incluyendo sectores del CBLS).',
    description:
      'Rana de quebrada mediana a grande y musculosa (35–75 mm) de piel dorsal ligeramente rugosa con tubérculos y pliegues cortos, coloración pardo-grisácea u oliva jaspeada con barras oscuras en las extremidades y patas traseras robustas con membranas basales.',
    ethologyBehavior:
      'Principalmente nocturna y estrictamente ribereña; se posa sobre rocas junto a rápidos y se zambulle en la corriente ante el menor peligro.',
    reproductionNotes:
      'Desarrollo directo; deposita huevos grandes bajo piedras húmedas o grietas en bancos de quebradas.',
    curationNotes:
      'Nota taxonómica de curaduría: en Costa Rica las poblaciones del complejo C. rugulosus han sido revisadas junto a especies afines (como C. ranoides, C. taurus y C. fleischmanni); registrar siempre altitud y vertiente.',
    bioacousticsNotes:
      'Llamado grave y breve tipo «kruk» poco audible sobre el ruido del agua.',
    featuredNote:
      'Rana ribereña robusta de rocas y quebradas limpias, bioindicadora de calidad hídrica.',
    references: REF_ANURA,
  },
  {
    num: 601,
    scientificName: 'Craugastor fleischmanni',
    commonName: 'Rana de quebrada de Fleischmann',
    orderFamily: 'Anura · Craugastoridae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'CR',
    activityCycle: 'Nocturna',
    photoUrl: '/species/craugastor-talamancae.jpg',
    altitudinalRange: '1 050–2 300 m s. n. m.',
    habitat:
      'Quebradas limpias, frías y sombreadas de bosques premontanos y montanos nubosos en la Cordillera Central y sector central-montano de Costa Rica.',
    description:
      'Rana de quebrada mediana-grande (40–75 mm) de complexión robusta, dorso marrón a oliva grisáceo con rugosidades finas, barras oscuras en las extremidades posteriores y parte posterior de los muslos con pequeñas manchas claras contrastantes.',
    ethologyBehavior:
      'Nocturna y estrictamente asociada a arroyos boscosos limpios de montaña; durante el día se oculta en grietas entre rocas y raíces ribereñas.',
    reproductionNotes:
      'Desarrollo directo en cavidades húmedas a orillas de quebradas.',
    curationNotes:
      'EN PELIGRO CRÍTICO (CR) y endémica de Costa Rica; considerada extinta por quitridiomicosis durante más de dos décadas hasta su redescubrimiento en 2010. Ocultar siempre coordenadas exactas en caso de hallazgo. Nota de imagen: utiliza referencia local de Craugastor.',
    bioacousticsNotes:
      'Vocalizaciones discretas o ausentes junto a arroyos montanos.',
    featuredNote:
      'Rana de quebrada endémica En Peligro Crítico (CR), redescubierta tras décadas desaparecida por quitridiomicosis.',
    references: REF_ANURA,
  },
  {
    num: 602,
    scientificName: 'Craugastor angelicus',
    commonName: 'Rana de quebrada angélica',
    orderFamily: 'Anura · Craugastoridae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'Cordillera de Talamanca',
    iucn: 'CR',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/172085187/medium.jpg',
    altitudinalRange: '600–1 600 m s. n. m.',
    habitat:
      'Quebradas rocosas de corriente rápida en bosques húmedos premontanos y montanos de las cordilleras de Costa Rica (históricamente Tilarán, Central y Talamanca).',
    description:
      'Rana de quebrada mediana (35–65 mm) de piel moderadamente tuberculada, dorso pardo-oliva moteado con barra interorbital oscura y patas posteriores barradas con coloración amarillenta o pálida en la ingle.',
    ethologyBehavior:
      'Nocturna y ribereña sobre rocas cubiertas de musgo junto a rápidos y pequeñas cascadas en bosques intactos.',
    reproductionNotes:
      'Desarrollo directo en bancos húmedos y grietas rocosas junto a arroyos.',
    curationNotes:
      'EN PELIGRO CRÍTICO (CR) por declive severo asociado a Batrachochytrium dendrobatidis (quitridiomicosis). Cualquier observación requiere verificación fotográfica estricta y protección de coordenadas.',
    bioacousticsNotes:
      'Especie prácticamente silenciosa junto a torrentes de montaña.',
    featuredNote:
      'Rana de quebrada montana En Peligro Crítico (CR), de altísima prioridad para la conservación en Costa Rica.',
    references: REF_ANURA,
  },

  // =========================================================================
  // SAPITOS DE BOSQUE Y MONTAÑA — BUFONIDAE (4 nuevos · CBLS-SP-603 a CBLS-SP-606)
  // =========================================================================
  {
    num: 603,
    scientificName: 'Incilius fastidiosus',
    commonName: 'Sapito fastidioso de montaña',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'Cordillera de Talamanca',
    iucn: 'CR',
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/70250626/medium.jpeg',
    altitudinalRange: '800–2 500 m s. n. m.',
    habitat:
      'Bosques nubosos y montanos muy húmedos de altura en la Cordillera de Talamanca, entre hojarasca empapada, musgos y charcas temporales del bosque.',
    description:
      'Sapito de montaña mediano y sumamente verrugoso (40–60 mm) con crestas craneales muy gruesas y prominentes, glándulas parotoides abultadas y coloración pardo oscuro, marrón chocolate o negruzco con marcas amarillentas o cobrizas variables.',
    ethologyBehavior:
      'Diurno y terrestre en la hojarasca fría de altura; camina lentamente y presenta reproducciones explosivas breves en charcas boscosas.',
    reproductionNotes:
      'Deposita cordones cortos de huevos en pozas efímeras del bosque nuboso donde se desarrollan renacuajos robustos.',
    curationNotes:
      'EN PELIGRO CRÍTICO (CR), severamente impactado por quitridiomicosis en Talamanca. Ocultar coordenadas exactas ante cualquier avistamiento y notificar a curaduría.',
    bioacousticsNotes:
      'Carece de canto de anuncio conspicuo; los machos emiten suaves vibraciones de liberación al contacto.',
    featuredNote:
      'Sapito crestado de bosque nuboso de Talamanca En Peligro Crítico (CR), de altísimo valor de conservación.',
    references: REF_ANURA,
  },
  {
    num: 604,
    scientificName: 'Incilius epioticus',
    commonName: 'Sapito crestado de montaña',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Diurna',
    photoUrl:
      'https://static.inaturalist.org/photos/204688536/medium.jpeg',
    altitudinalRange: '1 100–2 500 m s. n. m.',
    habitat:
      'Hojarasca húmeda, musgos y suelo sombreado de bosques nubosos y montanos en la Cordillera de Talamanca y sectores húmedos del CBLS.',
    description:
      'Sapito pequeño y críptico de hojarasca (25–42 mm) con prominentes crestas craneales angulosas, piel cubierta de pequeños tubérculos cónicos y coloración pardo-café, grisácea o rojiza que imita perfectamente una hoja seca.',
    ethologyBehavior:
      'Estrictamente diurno y terrestre; se desplaza lentamente caminando sobre la hojarasca y se queda inmóvil para camuflarse al detectar movimiento.',
    reproductionNotes:
      'Desarrollo directo o en nidos terrestres húmedos sin necesidad de cuerpos de agua abiertos (estrategia reproductiva excepcional dentro de Bufonidae).',
    curationNotes:
      'Especie propia de bosques montanos de Talamanca y el CBLS. A diferencia de otros Incilius de altura, mantiene poblaciones relativamente estables en bosque maduro.',
    bioacousticsNotes:
      'Sin canto de anuncio audible; carece de tímpano externo desarrollado.',
    featuredNote:
      'Pequeño sapito diurno y críptico de hojarasca montana con crestas craneales y camuflaje de hoja seca.',
    references: REF_ANURA,
  },
  {
    num: 605,
    scientificName: 'Incilius chompipe',
    commonName: 'Sapito chompipe',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'Montano / Cordillera Central',
    iucn: 'VU',
    activityCycle: 'Diurna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/172080767/medium.jpg',
    altitudinalRange: '1 350–2 050 m s. n. m.',
    habitat:
      'Hojarasca profunda y suelo musgoso de bosques nubosos de la Cordillera Volcánica Central (sector Cerro Chompipe, Braulio Carrillo y Volcán Barva).',
    description:
      'Sapito diminuto y robusto de hojarasca (24–38 mm) sin tímpano visible, piel densamente tuberculada, hocico ligeramente prominente y tonos marrones, ocre o castaños oscuros con línea vertebral delgada frecuente.',
    ethologyBehavior:
      'Diurno, sigiloso y terrestre; se alimenta principalmente de hormigas y ácaros en la hojarasca húmeda del bosque nuboso.',
    reproductionNotes:
      'Pone huevos grandes y escasos en suelo húmedo bajo hojarasca con desarrollo directo sin etapa acuática.',
    curationNotes:
      'ENDÉMICO DE COSTA RICA (Vulnerable, VU), descrito en 2007 a partir de ejemplares del Cerro Chompipe. Muy similar a Incilius epioticus; distinguir por ubicación en Cordillera Central y morfología craneal.',
    bioacousticsNotes:
      'Sin vocalización audible (carece de saco vocal y oído medio externo).',
    featuredNote:
      'Sapito endémico de la Cordillera Central (Cerro Chompipe, VU), habitante diurno de hojarasca de bosque nuboso.',
    references:
      'Vaughan, A. & Mendelson, J. R. (2007). A new species of Incilius (Anura: Bufonidae) from Cerro Chompipe, Costa Rica. | AmphibiaWeb & IUCN Red List.',
  },
  {
    num: 606,
    scientificName: 'Incilius leucomyos',
    commonName: 'Sapito de arroyo',
    orderFamily: 'Anura · Bufonidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'EN',
    activityCycle: 'Diurno/nocturno',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/8589006/medium.jpg',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Márgenes pedregosos y bancos arenosos de quebradas y ríos limpios en bosques muy húmedos premontanos y montanos bajos.',
    description:
      'Sapo mediano y estilizado (45–68 mm) de piel finamente granulosa, crestas craneales moderadas, dorso gris-pardo o marrón claro con manchas simétricas oscuras y vientre pálido o blanquecino.',
    ethologyBehavior:
      'Ribereño; durante la época seca se congrega en orillas de ríos y arroyos claros de montaña y durante la época lluviosa se dispersa hacia el bosque adyacente.',
    reproductionNotes:
      'Deposita cordones de huevos en remansos de quebradas claras de bosque húmedo.',
    curationNotes:
      'En Peligro (EN); nota de curaduría: la especie es conocida principalmente de Honduras, aunque el registro curatorial de referencia en Bitácora CBLS permite contrastar con sapos ribereños costarricenses (como Incilius melanochlorus o I. aucoinae). Cualquier reporte en Costa Rica exige fotografía diagnóstica estricta.',
    bioacousticsNotes:
      'Trino nasal breve y moderado emitido desde orillas de quebradas.',
    featuredNote:
      'Sapo ribereño de arroyos boscosos (EN); requiere verificación diagnóstica frente a Incilius melanochlorus en CR.',
    references: REF_ANURA,
  },

  // =========================================================================
  // RANITAS DE LLUVIA — STRABOMANTIDAE (3 nuevas · CBLS-SP-607 a CBLS-SP-609)
  // =========================================================================
  {
    num: 607,
    scientificName: 'Pristimantis caryophyllaceus',
    commonName: 'Ranita de lluvia de ojos grandes',
    orderFamily: 'Anura · Strabomantidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/25440808/medium.jpg',
    altitudinalRange: '400–2 000 m s. n. m.',
    habitat:
      'Bosques muy húmedos premontanos y nubosos montanos sobre vegetación baja, hojas de sotobosque, musgo y hojarasca (presente en el CBLS).',
    description:
      'Ranita de lluvia pequeña y sumamente llamativa (18–26 mm) con ojos enormes saltones de iris rojo cobrizo a rojo brillante, un pequeño tubérculo cónico puntiagudo sobre cada párpado superior («cuernitos») y dorso crema, amarillo pálido, rosado o pardo translúcido.',
    ethologyBehavior:
      'Estrictamente nocturna; se percha sobre hojas y helechos del sotobosque a 0,5–2 m de altura; de día se oculta en bromelias o envés de hojas.',
    reproductionNotes:
      'Desarrollo directo sobre hojas húmedas del sotobosque; la hembra suele permanecer protegiendo la puesta hasta que eclosionan las diminutas ranitas.',
    curationNotes:
      'Inconfundible en el CBLS por sus grandes ojos rojizos y sus pequeños tubérculos puntiagudos sobre los párpados superiores.',
    bioacousticsNotes:
      'Emite notas agudas, suaves y espaciadas desde hojas bajas en noches húmedas.',
    featuredNote:
      'Ranita nocturna de bosque nuboso inconfundible por sus enormes ojos rojizos y pequeños «cuernitos» sobre los párpados.',
    references: REF_ANURA,
  },
  {
    num: 608,
    scientificName: 'Pristimantis altae',
    commonName: 'Ranita de lluvia de altura',
    orderFamily: 'Anura · Strabomantidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/47826576/medium.jpeg',
    altitudinalRange: '600–1 800 m s. n. m.',
    habitat:
      'Bromelias epífitas, arbustos y vegetación baja en bosques húmedos premontanos y nubosos de montaña.',
    description:
      'Ranita de lluvia pequeña y llamativa (20–30 mm) de dorso liso pardo-rojizo, canela o violeta oscuro adornado con conspicuas manchas o parches blanco-amarillentos en la ingle y muslos, y un fino patrón reticulado en flancos.',
    ethologyBehavior:
      'Nocturna y arborícola; se refugia en axilas de bromelias durante el día y canta desde hojas y ramas bajas del sotobosque por la noche.',
    reproductionNotes:
      'Desarrollo directo terrestre o epífito dentro de bromelias y colchones de musgo húmedo.',
    curationNotes:
      'Especie propia de bosques nubosos y premontanos de Costa Rica y oeste de Panamá; excelente indicadora de sotobosque rico en epífitas.',
    bioacousticsNotes:
      'Llamado corto y agudo de tono claro emitido desde arbustos y bromelias.',
    featuredNote:
      'Ranita de lluvia de bromelias y bosque nuboso con distintivas manchas claras en la ingle y muslos.',
    references: REF_ANURA,
  },
  {
    num: 609,
    scientificName: 'Pristimantis cerasinus',
    commonName: 'Ranita de lluvia cereza',
    orderFamily: 'Anura · Strabomantidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas / Premontano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/398403305/medium.jpg',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Sotobosque húmedo, arbustos bajos y hojas sobre el suelo en bosques húmedos tropicales y premontanos.',
    description:
      'Ranita de lluvia pequeña y esbelta (18–32 mm) de hocico ligeramente puntiagudo, discos digitales moderados y coloración dorsal variable (pardo, crema, rojizo) con característica coloración rojo cereza o rosado intenso en la parte posterior de los muslos e ingle.',
    ethologyBehavior:
      'Nocturna; forrajea sobre vegetación baja a menos de 1,5 m del suelo y descansa en la hojarasca durante el día.',
    reproductionNotes:
      'Desarrollo directo en hojarasca húmeda o sobre hojas del sotobosque.',
    curationNotes:
      'Su nombre común y científico («cerasinus») aluden al tono rojo cereza en las caras ocultas de los muslos, rasgo clave para distinguirla de Pristimantis ridens y P. cruentus.',
    bioacousticsNotes:
      'Serie corta de notas agudas tipo «tink-tink» o chirridos suaves en noches lluviosas.',
    featuredNote:
      'Ranita de sotobosque húmedo distinguible por la coloración rojo cereza en las superficies ocultas de sus muslos.',
    references: REF_ANURA,
  },

  // =========================================================================
  // RANITAS CAMPANITA — ELEUTHERODACTYLIDAE (1 nueva · CBLS-SP-610)
  // =========================================================================
  {
    num: 610,
    scientificName: 'Diasporus vocator',
    commonName: 'Ranita campanita vocadora',
    orderFamily: 'Anura · Eleutherodactylidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    subRegionLabel: 'Pacífico / Premontano',
    iucn: 'LC',
    activityCycle: 'Nocturna',
    photoUrl:
      'https://static.inaturalist.org/photos/90537520/medium.jpg',
    altitudinalRange: '0–1 300 m s. n. m.',
    habitat:
      'Sotobosque húmedo, hojarasca, bordes de bosque, jardines y cafetales sombreados del Pacífico Central y Sur hasta sectores bajos premontanos.',
    description:
      'Ranita diminuta (14–21 mm) con puntas de los dedos ensanchadas en forma de espátula/gota (característica del género Diasporus), piel dorsal casi lisa en tonos pardo-amarillento, crema o bronceado con leve máscara oscura y vientre translúcido.',
    ethologyBehavior:
      'Nocturna; los machos cantan incansablemente desde hojas bajas, helechos y bromelias en noches húmedas y lluviosas.',
    reproductionNotes:
      'Desarrollo directo terrestre o epífito en axilas de hojas húmedas sin fase de renacuajo libre.',
    curationNotes:
      'Muy similar a Diasporus diastema (CBLS-SP-094); se separa en campo principalmente por su canto más agudo/pulsado y distribución en la vertiente Pacífica sur.',
    bioacousticsNotes:
      'Emite llamados agudos, nítidos y repetitivos tipo campanita o silbido corto («peep-peep») al anochecer.',
    featuredNote:
      'Diminuta ranita campanita del Pacífico y premontano, protagonista del coro nocturno del sotobosque.',
    references: REF_ANURA,
  },
];

export const AMPHIBIANS_EXPANSION_CBLS_CATALOG: SpeciesRecord[] =
  AMPHIBIANS_EXPANSION_SEEDS.map(buildAmphibianRecord);
