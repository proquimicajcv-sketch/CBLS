import type {
  ActivityCycleOption,
  IucnCategory,
  RegionBiogeograficaCBLS,
  SpeciesRecord,
  TaxonGroup,
} from '../types/cbls';

interface HerpetofaunaSeed {
  num: number;
  scientificName: string;
  commonName: string;
  taxon: Extract<TaxonGroup, 'Anfibios' | 'Reptiles'>;
  orderFamily: string;
  regionBiogeografica: RegionBiogeograficaCBLS;
  subRegionLabel: string;
  iucn: IucnCategory;
  medicalAlert: boolean;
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

const UPDATED_AT_ISO = '2026-12-16T21:10:00.000Z';

const REF_AMPH =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica. University of Chicago Press. | Kubicki, B. (2007). Glass Frogs of Costa Rica / AmphibiaWeb & IUCN Red List.';
const REF_HERP =
  'Savage, J. M. (2002). The Amphibians and Reptiles of Costa Rica: A Herpetofauna between Two Continents, between Two Seas. University of Chicago Press. | Solórzano, A. (2022). Serpientes de Costa Rica (2.ª ed.) & Reptile Database.';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildHerpRecord(seed: HerpetofaunaSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  return {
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
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat principal: ${seed.habitat} Región biogeográfica: ${seed.subRegionLabel}.`,
      courtshipReproduction: seed.reproductionNotes,
      interIntraRelations: seed.curationNotes,
      confirmedReferences: `${seed.references} | IUCN Red List (${seed.scientificName}, Categoría: ${seed.iucn}). | Curaduría Herpetofauna · Bitácora CBLS (${seed.subRegionLabel}).`,
    },
    featuredNote: `${seed.orderFamily} · ${seed.subRegionLabel} (${seed.altitudinalRange}). ${seed.featuredNote}`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Curaduría CBLS',
  };
}

/**
 * 20 nuevas especies de herpetofauna (10 Anfibios + 10 Reptiles, CBLS-SP-563 a CBLS-SP-582)
 * verificadas sin duplicados contra el catálogo activo en Firestore.
 */
const HERPETOFAUNA_EXPANSION_SEEDS: HerpetofaunaSeed[] = [
  // =========================================================================
  // ANFIBIOS NUEVOS (10 especies · CBLS-SP-563 a CBLS-SP-572)
  // =========================================================================
  {
    num: 563,
    scientificName: 'Sachatamia ilex',
    commonName: 'Rana fantasma de cristal',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Centrolenidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSRb1O-cvWSeWT1xKJW3phx4R5XnNYHDoMuQi1eoFfXg46QM2BV0RGv3To&s=10',
    altitudinalRange: '0–1 420 m s. n. m.',
    habitat:
      'Vegetación ribereña densa sobre quebradas rápidas y ríos limpios de bosques muy húmedos tropicales y premontanos en ambas vertientes.',
    description:
      'Rana de cristal mediana-robusta (27–34 mm) de dorso verde oscuro intenso y uniforme sin puntos, huesos notoriamente verdes, iris dorado-plateado con reticulación oscura fina y espina humeral prominente en machos adultos.',
    ethologyBehavior:
      'Estrictamente nocturna y arborícola; los machos se perchan en hojas altas sobre rápidos y cascadas donde defienden sitios de canto frente a rivales.',
    reproductionNotes:
      'Deposita masas oscuras de huevos sobre el haz de hojas colgantes sobre quebradas; al eclosionar, los renacuajos caen al agua corriente.',
    curationNotes:
      'Nota de curaduría: distinguir de Sachatamia albomaculata (con puntos amarillos dorsales) y de Espadarana prosoblepon (con pequeñas manchas negras frecuentes y rostro menos truncado). Sensible a sedimentación y deforestación ribereña.',
    bioacousticsNotes:
      'Canto agudo, explosivo y metálico de una sola nota breve («tink» o «peep» de alta frecuencia) que sobresale del ruido del agua.',
    featuredNote:
      'Centrolénido verde oscuro uniforme con huesos verdes y espina humeral, indicador de quebradas limpias.',
    references: REF_AMPH,
  },
  {
    num: 564,
    scientificName: 'Agalychnis saltator',
    commonName: 'Rana de hoja saltadora',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Tierras Bajas',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSOsPIc4ui8f5BNEK6MlWcTrMSlRDXUKXauJfG5Cy77Yp9uLg-OwHxTDaw&s=10',
    altitudinalRange: '15–1 300 m s. n. m.',
    habitat:
      'Dosel y estrato medio de bosques muy húmedos de la vertiente Caribe y estribaciones premontanas, descendiendo a charcas temporales con lianas colgantes durante lluvias intensas.',
    description:
      'Rana arborícola esbelta (34–66 mm) de dorso verde hoja brillante, grandes ojos rojo intenso con pupila vertical, flancos azul-violáceos lisos SIN barras crema verticales, y manos y pies anaranjados.',
    ethologyBehavior:
      'Nocturna y eminentemente de dosel; conocida por lanzarse en «paracaídas» desde lianas altas hacia charcas efímeras en noches de reproducción explosiva.',
    reproductionNotes:
      'Reproducción explosiva tras fuertes aguaceros; las hembras adhieren masas gelatinosas de huevos grises sobre lianas musgosas colgando sobre pozas temporales.',
    curationNotes:
      'Nota de curaduría: muy fácil de confundir con Agalychnis callidryas; A. saltator carece de las rayas verticales crema en los flancos (sus flancos son azul-púrpura sólidos) y es propia de la vertiente Caribe.',
    bioacousticsNotes:
      'Llamado suave y breve tipo «chack» o «wuk» repetido en coros densos durante eventos reproductivos.',
    featuredNote:
      'Rana de ojos rojos del Caribe con flancos azul-violáceo lisos, famosa por sus saltos planeados hacia lianas sobre charcas.',
    references: REF_AMPH,
  },
  {
    num: 565,
    scientificName: 'Cruziohyla sylviae',
    commonName: 'Rana arborícola de Silvia',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Phyllomedusidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Tierras Bajas',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTcHauUqCF7PZRU3Tw8v4_EGifLrpXbXLZw_h1P-zVcXJNJED32JgRJUK0&s=10',
    altitudinalRange: '0–750 m s. n. m.',
    habitat:
      'Bosques primarios muy húmedos de tierras bajas y piedemonte del Caribe, asociada al dosel y a cavidades con agua en troncos caídos.',
    description:
      'Filomedúsido grande y espectacular (56–87 mm) de dorso verde lima con frecuentes motas claras, flancos amarillo-anaranjados cruzados por anchas barras negras, pliegues cutáneos prominentes en talones y codos, e iris bicolor gris-plateado con borde amarillo.',
    ethologyBehavior:
      'Nocturna, sigilosa y casi estrictamente de dosel; camina lentamente agarrando ramas con dedos oponibles y solo baja al sotobosque para reproducirse.',
    reproductionNotes:
      'Pone huevos sobre musgo o corteza húmeda encima de cavidades con agua en troncos caídos o pequeñas charcas del bosque primario.',
    curationNotes:
      'Nota taxonómica de curaduría: descrita en 2018 (Gray) al separarse de Cruziohyla calcarifer; las poblaciones de Costa Rica corresponden principalmente a C. sylviae (con calcar más corto y barras laterales distintivas). Bioindicadora de bosque maduro.',
    bioacousticsNotes:
      'Llamado grave, corto y espaciado tipo «honk» o «wauk» emitido desde ramas altas sobre troncos con agua.',
    featuredNote:
      'Rana de dosel del Caribe con flancos amarillo y negro y apéndices en talones; separada de C. calcarifer en 2018.',
    references:
      'Gray, A. R. (2018). Review of the genus Cruziohyla with description of Cruziohyla sylviae. Zootaxa. | AmphibiaWeb & IUCN Red List.',
  },
  {
    num: 566,
    scientificName: 'Tlalocohyla celeste',
    commonName: 'Rana arborícola del Valle del Tapir',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Premontano',
    iucn: 'CR',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRjPDvZcSQTHqWU6ikDTXc_rXlBI3dI5I6RPFcDFqfevvtkRcPe3tFpnwMA&s=10',
    altitudinalRange: '400–650 m s. n. m.',
    habitat:
      'Humedal boscoso premontano único en la vertiente Caribe norte (Valle del Tapir / Bijagua de Upala, estribaciones del Volcán Tenorio).',
    description:
      'Hílido pequeño y sumamente raro (20–24 mm) de dorso verde brillante con diminutos puntos rojizos, una marcada banda crema-amarillenta bordeada de pardo en los flancos, y distintiva coloración axilar y ventral azul-celeste translúcida que inspira su epíteto.',
    ethologyBehavior:
      'Nocturna; habita herbazales inundables y arbustos bajos en claros húmedos dentro de bosque lluvioso premontano.',
    reproductionNotes:
      'Los machos cantan durante la época lluviosa desde vegetación baja emergente en humedales forestales someros.',
    curationNotes:
      'MICROENDÉMICA DE COSTA RICA (descrita en 2022) y catalogada en Peligro Crítico (CR) por su distribución extremadamente restringida. Proteger siempre las coordenadas exactas en registros de campo.',
    bioacousticsNotes:
      'Canto de notas pulsadas breves y metálicas emitido en coros nocturnos tras lluvias en el humedal.',
    featuredNote:
      'Rana microendémica de Costa Rica descrita en 2022 (Bijagua / Tenorio), En Peligro Crítico (CR).',
    references:
      'Varela-Soto, D. et al. (2022). A new species of Tlalocohyla (Anura: Hylidae) from Costa Rica. Zootaxa. | AmphibiaWeb & IUCN Red List.',
  },
  {
    num: 567,
    scientificName: 'Duellmanohyla rufioculis',
    commonName: 'Rana de arroyo de ojos rojizos',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSslATEhzaIIvcNq74G_BAAebleA0B9GiwD98GNSbUfZnUULTtEcbtIk_c&s=10',
    altitudinalRange: '500–1 800 m s. n. m.',
    habitat:
      'Quebradas rápidas y riachuelos sombreados de bosques húmedos premontanos y montanos bajos en las cordilleras de Costa Rica, incluyendo sectores del CBLS.',
    description:
      'Rana de arroyo pequeña-mediana (27–41 mm) de dorso pardo oliva, bronceado o verde opaco con una raya labial blanca bien definida que se extiende hasta el flanco, e iris rojo cobrizo a rojo brillante característico.',
    ethologyBehavior:
      'Nocturna y ribereña; se percha en helechos, musgos y hojas bajas a menos de 2 m sobre el agua corriente de quebradas boscosas.',
    reproductionNotes:
      'Se reproduce en arroyos de corriente moderada a rápida; los renacuajos presentan discos orales agrandados adaptados para adherirse a piedras en la corriente.',
    curationNotes:
      'Especie propia de bosques montanos y premontanos del CBLS. Diferenciar de Duellmanohyla uranochroa (dorso verde brillante uniforme y línea lateral blanca muy continua) y de Ptychohyla legleri.',
    bioacousticsNotes:
      'Emite trinos cortos y ásperos o notas chirriantes bajas desde vegetación baja junto a quebradas.',
    featuredNote:
      'Hílido montano ribereño de iris rojizo y banda labial blanca, bioindicador de quebradas limpias del CBLS.',
    references: REF_AMPH,
  },
  {
    num: 568,
    scientificName: 'Ecnomiohyla sukia',
    commonName: 'Rana planeadora sukia',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Premontano',
    iucn: 'EN',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSK-rk_moAKfsw-3ZgoPwMjw8yO6c5cEPcqLBKesKwX15JsfPsJRunsF8s&s=10',
    altitudinalRange: '400–1 000 m s. n. m.',
    habitat:
      'Dosel alto de bosques primarios muy húmedos premontanos de la vertiente Caribe de Costa Rica (sector Guayacán / Siquirres y estribaciones de Talamanca).',
    description:
      'Rana arborícola grande y críptica (60–75 mm) con extensas membranas interdigitales para planear entre árboles, flecos cutáneos aserrados en antebrazos y patas que simulan líquenes, piel dorsal granulosa moteada de verde-gris-pardo y prepólex espinoso en machos.',
    ethologyBehavior:
      'Estrictamente nocturna y de dosel alto; extremadamente difícil de observar fuera de eventos de canto en huecos de árboles llenos de agua.',
    reproductionNotes:
      'Los machos cantan desde cavidades arborícolas con agua (fitotelmatas) en árboles emergentes donde depositan los huevos y se desarrollan los renacuajos.',
    curationNotes:
      'Especie endémica y rara descrita en 2015 (Savage & Kubicki); su nombre honra a los médicos tradicionales («sukia») indígenas. Cualquier registro con foto o audio tiene altísimo valor científico.',
    bioacousticsNotes:
      'Llamado grave, resonante y espaciado que retumba en el dosel nocturno desde cavidades de troncos.',
    featuredNote:
      'Rana planeadora de dosel endémica del Caribe premontano (descrita en 2015), de hallazgo excepcional.',
    references:
      'Savage, J. M. & Kubicki, B. (2015). A new species of fringe-limbed treefrog, genus Ecnomiohyla, from Costa Rica. Zootaxa. | AmphibiaWeb.',
  },
  {
    num: 569,
    scientificName: 'Triprion spinosus',
    commonName: 'Rana coronada',
    taxon: 'Anfibios',
    orderFamily: 'Anura · Hylidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Premontano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRbgBC5MF5AGhEjB0uLypTU6ayf03sIdppFSvH22Sa1CwJCV1G52G5HlDM&s=10',
    altitudinalRange: '100–1 800 m s. n. m.',
    habitat:
      'Bosques húmedos premontanos y nubosos de la vertiente Caribe (y localmente zonas altas húmedas), estrechamente ligada a bromelias grandes y huecos de árboles con agua.',
    description:
      'Rana arborícola inconfundible (58–80 mm) con cráneo osificado coronado por una hilera de espinas óseas prominentes en la parte posterior de la cabeza, dorso castaño-pardo con manchas oscuras y flancos y vientre negro azabache con manchas blancas llamativas.',
    ethologyBehavior:
      'Nocturna y arborícola; pasa el día oculta dentro de cavidades húmedas de árboles o axilas de bromelias epífitas.',
    reproductionNotes:
      'Pone huevos en huecos de árboles con agua (fitotelmatas); la hembra regresa periódicamente a depositar huevos no fertilizados (oofagia) para alimentar a sus renacuajos.',
    curationNotes:
      'Nota taxonómica: conocida históricamente como Anotheca spinosa (transferida a Triprion spinosus). Inconfundible por su corona de espinas craneales y su cuidado parental oofágico.',
    bioacousticsNotes:
      'Llamado inconfundible y penetrante tipo «boop-boop-boop» metálico y hueco, audible a cientos de metros en el bosque nocturno.',
    featuredNote:
      'Rana inconfundible con corona de espinas óseas y cuidado parental en cavidades de árboles (antes Anotheca spinosa).',
    references: REF_AMPH,
  },
  {
    num: 570,
    scientificName: 'Oedipina alleni',
    commonName: 'Salamandra de Allen',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Pacífico Sur / Osa',
    subRegionLabel: 'Pacífico Sur / Premontano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/286951973/medium.jpg',
    altitudinalRange: '0–1 400 m s. n. m.',
    habitat:
      'Hojarasca húmeda, troncos en descomposición, raíces superficiales y bancos musgosos en bosques muy húmedos del Pacífico Central y Sur (Osa, Golfito, San Vito y estribaciones premontanas).',
    description:
      'Salamandra vermiforme sumamente alargada y delgada (hasta 15–18 cm con cola), extremidades diminutas y cabeza estrecha; dorso pardo claro a gris plateado pálido que contrasta con flancos y vientre gris oscuro o negruzco.',
    ethologyBehavior:
      'Fosorial y nocturna; se desplaza por galerías de lombrices, bajo corteza podrida y hojarasca profunda alimentándose de microartrópodos.',
    reproductionNotes:
      'Desarrollo directo sin fase larvaria acuática; la hembra deposita pequeños racimos de huevos en madera podrida o suelo muy húmedo.',
    curationNotes:
      'Endémica del Pacífico Central y Sur de Costa Rica (hasta el extremo oeste de Panamá). Diferenciar de Oedipina uniformis por su dorso pálido contrastante y distribución pacífica sur.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido sin pulmones que respira exclusivamente a través de la piel húmeda y la mucosa bucofaríngea.',
    featuredNote:
      'Salamandra lombriz de dorso pálido y flancos oscuros propia del Pacífico Sur y estribaciones premontanas.',
    references: REF_AMPH,
  },
  {
    num: 571,
    scientificName: 'Oedipina cyclocauda',
    commonName: 'Salamandra lombriz',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'Caribe / Llanuras del Norte',
    subRegionLabel: 'Caribe / Tierras Bajas',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRo5Mthen3YnRt1DlkwfYHt3m5MwZUkuqqKR_St2i9gpLR3JBARhj0ymx4&s=10',
    altitudinalRange: '0–1 400 m s. n. m.',
    habitat:
      'Suelos húmedos, hojarasca profunda, base de palmas y troncos podridos en bosques muy húmedos de la vertiente Caribe y Llanuras del Norte.',
    description:
      'Salamandra lombriz muy delgada y elongada (hasta 14–16 cm) con 18–20 surcos costales, extremidades muy reducidas, cola larga cilíndrica («cyclocauda») y coloración dorsal gris oscuro a pardo negruzco salpicado de motas plateadas o bronceadas tenues.',
    ethologyBehavior:
      'Fosorial y nocturna; se retuerce vigorosamente al quedar expuesta bajo troncos o hojarasca y puede desprender la cola (autotomía) ante depredadores.',
    reproductionNotes:
      'Ovípara de desarrollo directo en microhábitats terrestres saturados de humedad bajo corteza y humus.',
    curationNotes:
      'Nota de curaduría: especie distinta de Oedipina uniformis (CBLS / Montano, CBLS-SP-108). O. cyclocauda es típica de la vertiente Caribe y piedemonte norte; requiere verificación geográfica si se reporta fuera del Caribe.',
    bioacousticsNotes:
      'Sin vocalización; pletodóntido de respiración cutánea estricta.',
    featuredNote:
      'Salamandra vermiforme de cola cilíndrica propia de hojarasca y troncos húmedos de la vertiente Caribe.',
    references: REF_AMPH,
  },
  {
    num: 572,
    scientificName: 'Bolitoglossa chirripoensis',
    commonName: 'Salamandra del Chirripó',
    taxon: 'Anfibios',
    orderFamily: 'Caudata · Plethodontidae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Páramo',
    iucn: 'VU',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTCvl00RD86I6oBWz_BhWb2qJauYgQcXojLroXsG_P2wtMKeDrWX3eljUU&s=10',
    altitudinalRange: '2 800–3 600 m s. n. m.',
    habitat:
      'Páramo subalpino, matorrales de chusquea, turberas y bosque enano montano alto del macizo del Cerro Chirripó y sectores vecinos de la Cordillera de Talamanca.',
    description:
      'Salamandra robusta de altura (70–105 mm) de piel lisa gris oscuro, marrón chocolate o negruzco con frecuentes motas claras o banda dorsal pálida variable, pies ampliamente palmeados y cola gruesa de reserva energética.',
    ethologyBehavior:
      'Nocturna y tolerante al frío extremo de alta montaña; de día se refugia bajo rocas, musgos densos, rosetas de bromelias terrestres y hojarasca de páramo.',
    reproductionNotes:
      'Desarrollo directo terrestre; la hembra cuida los huevos bajo musgos o rocas húmedas hasta la eclosión de juveniles completamente formados.',
    curationNotes:
      'ENDÉMICA DE ALTA MONTAÑA DE COSTA RICA (Vulnerable, VU; descrita en 2023 a partir de poblaciones del complejo B. pesrubra / B. subpalmata en el Chirripó). Extremadamente vulnerable al calentamiento del páramo y a incendios forestales.',
    bioacousticsNotes:
      'Sin vocalización; respiración cutánea adaptada a microclimas fríos y muy húmedos del páramo.',
    featuredNote:
      'Salamandra endémica del páramo del Chirripó (2 800–3 600 m), Vulnerable (VU) y centinela del cambio climático.',
    references:
      'Arias, E., Chaves, G. & Parra-Olea, G. (2023). A new species of Bolitoglossa from Cerro Chirripó, Costa Rica. | AmphibiaWeb & IUCN Red List.',
  },

  // =========================================================================
  // REPTILES NUEVOS (10 especies · CBLS-SP-573 a CBLS-SP-582)
  // =========================================================================
  {
    num: 573,
    scientificName: 'Coleonyx mitratus',
    commonName: 'Gecko bandeado',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Eublepharidae',
    regionBiogeografica: 'Pacífico Seco',
    subRegionLabel: 'Pacífico Norte / Seco',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://www.silverappleexotics.com/uploads/5/8/3/4/58340929/img-5019_orig.jpeg',
    altitudinalRange: '0–1 000 m s. n. m.',
    habitat:
      'Bosque tropical seco, matorrales áridos, hojarasca bajo rocas, corteza caída y grietas frescas del Pacífico Norte (Guanacaste y norte de Puntarenas).',
    description:
      'Gecko terrestre pequeño y delicado (14–18 cm total) con párpados verdaderos móviles (única familia de geckos en CR con párpados) y dedos sin almohadillas adhesivas; cuerpo crema-amarillento con anchas bandas transversales pardo oscuro o chocolate.',
    ethologyBehavior:
      'Estrictamente nocturno y terrestre; caza escarabajos, arañas y termitas entre la hojarasca y alza la cola como distractor al sentirse amenazado.',
    reproductionNotes:
      'Ovíparo; la hembra deposita puestas de 2 huevos de cáscara blanda en suelo húmedo bajo troncos o piedras durante la estación lluviosa.',
    curationNotes:
      'Inconfundible entre los geckos de Costa Rica por poseer párpados móviles y garras finas sin lamelas adhesivas. Inofensivo; especie propia del Pacífico Seco.',
    bioacousticsNotes:
      'Puede emitir chillidos suaves o chasquidos defensivos breves si es manipulado.',
    featuredNote:
      'Gecko terrestre nocturno del Pacífico Seco con bandas oscuras y párpados móviles.',
    references: REF_HERP,
  },
  {
    num: 574,
    scientificName: 'Thecadactylus rapicauda',
    commonName: 'Gecko cola de nabo',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Phyllodactylidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRvJ8jHncnmRjrtF5wCTWgfZUR9nGBoZMISyLD7i1bJyCqW-kGQtAYso_od&s=10',
    altitudinalRange: '0–900 m s. n. m.',
    habitat:
      'Troncos grandes con gambas, corteza suelta, árboles huecos, palmas y ocasionalmente cabañas rurales en bosques húmedos y secos de tierras bajas en ambas vertientes.',
    description:
      'El gecko nativo más grande de Costa Rica (hasta 22–25 cm), robusto y de piel aterciopelada gris-parda o beige moteada capaz de cambiar ligeramente de tono; dedos muy anchos con doble hilera de lamelas adhesivas y cola gruesa que al regenerarse adquiere forma abultada de nabo.',
    ethologyBehavior:
      'Nocturno y arborícola; depreda insectos grandes (cucarachas, grillos, polillas), arañas y pequeños vertebrados sobre troncos y paredes.',
    reproductionNotes:
      'La hembra deposita un único huevo grande de cáscara calcárea (ocasionalmente 2) en grietas de corteza o huecos de árboles.',
    curationNotes:
      'Completamente inofensivo pese a mitos rurales populares; excelente controlador natural de cucarachas y escorpiones en tierras bajas.',
    bioacousticsNotes:
      'Emite secuencias rápidas de clics o chasquidos audibles («tchak-tchak-tchak») al defender territorio o cortejar.',
    featuredNote:
      'El gecko nativo más grande de Costa Rica, arborícola nocturno y aliado en el control natural de insectos.',
    references: REF_HERP,
  },
  {
    num: 575,
    scientificName: 'Diploglossus monotropis',
    commonName: 'Lagartija escorpión coral',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Diploglossidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSEwmeHlPLc3sC-Hi4o-Wk0uVm6D9_ep-GD0fPaZbAKxm3_sBwNkIgrhCU&s=10',
    altitudinalRange: '0–1 100 m s. n. m.',
    habitat:
      'Suelo boscoso, hojarasca gruesa, base de troncos caídos, raíces y bordes sombreados de bosques húmedos tropicales y premontanos.',
    description:
      'Lagartija grande, pesada y brillante (hasta 45–50 cm) de escamas lisas con osteodermos, patas cortas y patrón sumamente llamativo: dorso con anchas bandas transversales negras y pardo-verdosas pálidas, y flancos intensamente teñidos de rojo coral o naranja brillante (especialmente en adultos).',
    ethologyBehavior:
      'Diurna y semi-fosorial; se desplaza con movimientos serpenteantes buscando artrópodos grandes, caracoles, ranas y pequeños lagartos entre hojarasca y madera caída.',
    reproductionNotes:
      'Ovípara; la hembra deposita nidadas en cavidades bajo troncos podridos y suele custodiar los huevos hasta la eclosión.',
    curationNotes:
      'NO ES VENENOSA (a diferencia de falsas creencias locales por su nombre «escorpión» y colores de advertencia); puede morder fuerte si se captura. Nota taxonómica: a veces citada como Mesoamericus monotropis.',
    bioacousticsNotes:
      'Sin vocalización; puede emitir bufidos suaves al sentirse acorralada.',
    featuredNote:
      'Lagartija grande e inofensiva de escamas brillantes y flancos rojo coral (también citada como Mesoamericus monotropis).',
    references: REF_HERP,
  },
  {
    num: 576,
    scientificName: 'Dipsas articulata',
    commonName: 'Caracolera de bandas rosadas',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dipsadidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS0M8xZzx23kuZ14iwn9umkY7dXXg-fX8SZnlNI-veYFepbpiUp2woT5l8&s=10',
    altitudinalRange: '0–1 200 m s. n. m.',
    habitat:
      'Arbustos, ramas bajas, lianas y follaje del sotobosque en bosques húmedos tropicales y premontanos.',
    description:
      'Serpiente arborícola muy delgada y comprimida lateralmente (50–70 cm) con cabeza corta, hocico chato y ojos grandes saltones; cuerpo alternado con anillos negros anchos y bandas intermedias crema, blanco-rosadas o salmón pálido.',
    ethologyBehavior:
      'Estrictamente nocturna, dócil y arborícola; especialista malacófaga que extrae caracoles y babosas de sus conchas gracias a su mandíbula especializada.',
    reproductionNotes:
      'Ovípara; deposita pequeñas puestas de 2 a 5 huevos alargados en hojarasca húmeda o musgo epífito.',
    curationNotes:
      'Completamente inofensiva y no venenosa (mimética suave de corales, sin anillos rojos brillantes continuos ni escamas loreales ausentes). Muy importante no confundir con Micrurus.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Culebra caracolera nocturna e inofensiva de bandas negras y rosado-crema, especialista en babosas y caracoles.',
    references: REF_HERP,
  },
  {
    num: 577,
    scientificName: 'Dendrophidion percarinatum',
    commonName: 'Corredora café del bosque nuboso',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSYpwNATX7_dgyIsOcmfb1X4W6emI8CEWKBsjhSEE3tcjKJt2yxU0FRZMA&s=10',
    altitudinalRange: '0–1 900 m s. n. m.',
    habitat:
      'Sotobosque húmedo, márgenes de quebradas, senderos boscosos y cafetales sombreados con bosque ripario desde tierras bajas hasta bosques premontanos y montanos del CBLS.',
    description:
      'Culebra esbelta y ágil (80–115 cm) con ojos grandes, cola muy larga y escamas dorsales fuertemente quilladas («percarinatum»); dorso pardo-café o bronceado con estrechas bandas transversales claras u oscuras más nítidas en el tercio anterior y vientre crema-amarillento.',
    ethologyBehavior:
      'Estrictamente diurna, veloz y terrestre; patrulla activamente la hojarasca y orillas de arroyos cazando ranas de hojarasca (Craugastor, Pristimantis) y lagartijas pequeñas.',
    reproductionNotes:
      'Ovípara; deposita entre 3 y 8 huevos en hojarasca húmeda o bajo raíces durante la estación lluviosa.',
    curationNotes:
      'Totalmente inofensiva (aglifa, sin veneno). Frecuente en quebradas y bosques húmedos del CBLS; diferenciar de Mastigodryas melanolomus (escamas lisas) y otras Dendrophidion por sus escamas fuertemente quilladas y patrón anterior.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Corredora diurna e inofensiva de escamas fuertemente quilladas, cazadora activa de ranas en quebradas y bosques del CBLS.',
    references: REF_HERP,
  },
  {
    num: 578,
    scientificName: 'Phrynonax poecilonotus',
    commonName: 'Pajarera',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRItj8MscQ4e17fKJUWW1Dhc0Bw6kn3dUOFBBSjvd51gJ3ts11jASaUhK5w&s=10',
    altitudinalRange: '0–1 500 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques secundarios, bordes arbolados, cercas vivas y árboles altos en ambas vertientes (ocasionalmente alcanza sectores bajos del premontano).',
    description:
      'Culebra grande y vigorosa (1,5–2,2 m) de gran variabilidad cromática: adultos desde pardo-oliva o gris-negro con garganta amarillo brillante hasta patrones moteados con manchas amarillas o bandas claras; juveniles pardo claros con bandas transversales oscuras.',
    ethologyBehavior:
      'Diurna y semi-arborícola; excelente trepadora que depreda huevos y polluelos en nidos de aves, murciélagos y roedores. Al sentirse amenazada infla dramáticamente la garganta y abre la boca exhibiendo el interior oscuro.',
    reproductionNotes:
      'Ovípara; pone entre 6 y 15 huevos en hojarasca o cavidades de troncos.',
    curationNotes:
      'NO VENENOSA (inofensiva para el ser humano pese a su despliegue intimidatorio con garganta inflada). Nota taxonómica: conocida anteriormente como Pseustes poecilonotus.',
    bioacousticsNotes:
      'Sin vocalización; puede producir siseos defensivos al inflar el cuello.',
    featuredNote:
      'Culebra grande trepadora no venenosa (antes Pseustes poecilonotus), famosa por inflar su garganta amarilla como defensa.',
    references: REF_HERP,
  },
  {
    num: 579,
    scientificName: 'Stenorrhina degenhardtii',
    commonName: 'Alacranera',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'CBLS / Montano',
    subRegionLabel: 'CBLS / Montano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://calphotos.berkeley.edu/imgs/512x768/0000_0000/0910/0790.jpeg',
    altitudinalRange: '0–1 900 m s. n. m.',
    habitat:
      'Hojarasca, suelos sueltos, cafetales, potreros con bordes arbolados, jardines y bosques húmedos premontanos y montanos del CBLS.',
    description:
      'Serpiente pequeña a mediana de cuerpo cilíndrico robusto y cola corta (40–75 cm), hocico ligeramente puntiagudo adaptado para escarbar y escamas dorsales lisas; coloración gris-parda, oliva o castaña con manchas o bandas transversales oscuras irregulares (más marcadas en juveniles).',
    ethologyBehavior:
      'Diurna y crepuscular, terrestre y semi-fosorial; depredadora altamente especializada en arácnidos venenosos (escorpiones, tarántulas y arañas lobo) e insectos grandes.',
    reproductionNotes:
      'Ovípara; deposita entre 4 y 12 huevos bajo piedras, raíces o suelo húmedo.',
    curationNotes:
      'Inofensiva para las personas (opistoglifa de veneno leve específico para arácnidos, sin importancia médica). Muy benéfica en zonas rurales y cafetales del CBLS; frecuentemente confundida por error con víboras pequeñas.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Culebra robusta e inofensiva del CBLS, depredadora especializada en escorpiones y arañas.',
    references: REF_HERP,
  },
  {
    num: 580,
    scientificName: 'Scaphiodontophis annulatus',
    commonName: 'Falsa coralillo',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Diurna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSOZ-BcpHcEjuevW24jslUIDqsI2_3r9eBA1vDaT2U2Zl33TYtavu_XSang&s=10',
    altitudinalRange: '0–1 400 m s. n. m.',
    habitat:
      'Hojarasca de bosques húmedos y premontanos, bordes boscosos y cacaotales en ambas vertientes.',
    description:
      'Culebra esbelta e inconfundible (65–95 cm) con un extraordinario patrón bipartito: la parte anterior del cuerpo imita a una coral con anillos rojos, negros y amarillos/blancos, mientras la mitad posterior y su cola extraordinariamente larga (hasta ~45% del largo total) son pardo-grisáceas con finas hileras de puntos oscuros.',
    ethologyBehavior:
      'Diurna y terrestre; se alimenta casi exclusivamente de lagartijas de escamas duras (escíncidos y teíidos) gracias a dientes mandibulares articulados. Su cola frágil se desprende con facilidad ante ataques.',
    reproductionNotes:
      'Ovípara; pone pequeñas nidadas de 2 a 4 huevos en hojarasca húmeda.',
    curationNotes:
      'Completamente inofensiva (no venenosa). Su patrón mitad coral / mitad café es único en Costa Rica; no manipular por la cola debido a su fragilidad extrema.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Falsa coral inofensiva inconfundible por su cuerpo mitad anillado tricolor y mitad posterior café con cola larguísima.',
    references: REF_HERP,
  },
  {
    num: 581,
    scientificName: 'Oxyrhopus petolarius',
    commonName: 'Falsa coral de cálico',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Dipsadidae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas (Ambas Vertientes)',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Nocturna',
    photoUrl:
      'https://cdnfiles2.biolovision.net/www.faune-guyane.fr/pdffiles/news/Oxyrhopus_sp1(Bonaventure_060525)_A_Auryfg1726017(1)-5439.jpeg',
    altitudinalRange: '0–1 450 m s. n. m.',
    habitat:
      'Bosques húmedos, bosques secundarios, bordes arbolados, jardines rurales y plantaciones en ambas vertientes.',
    description:
      'Serpiente esbelta y brillante (70–110 cm) de escamas dorsales lisas, pupila vertical elíptica y patrón llamativo de anillos o monturas anchas negras alternadas con bandas rojo-anaranjadas brillantes (en juveniles las bandas claras son blanco-crema/rojizo y el vientre es blanco uniforme sin anillos completos).',
    ethologyBehavior:
      'Nocturna, terrestre y ocasionalmente trepadora en arbustos bajos; caza lagartijas dormidas, pequeños roedores y aves.',
    reproductionNotes:
      'Ovípara; deposita de 4 a 10 huevos bajo hojarasca o troncos húmedos.',
    curationNotes:
      'No peligrosa para humanos (opistoglifa leve sin importancia médica). Clave para diferenciar de corales verdaderas (Micrurus): Oxyrhopus petolarius tiene vientre blanco liso sin anillos completos, ojos grandes con pupila vertical y escama loreal presente.',
    bioacousticsNotes: 'Sin vocalización.',
    featuredNote:
      'Falsa coral nocturna e inofensiva de bandas rojas y negras con vientre blanco liso y pupila vertical.',
    references: REF_HERP,
  },
  {
    num: 582,
    scientificName: 'Senticolis triaspis',
    commonName: 'Ratonera',
    taxon: 'Reptiles',
    orderFamily: 'Squamata · Colubridae',
    regionBiogeografica: 'Tierras Bajas (Ambas Vertientes)',
    subRegionLabel: 'Tierras Bajas / Premontano',
    iucn: 'LC',
    medicalAlert: false,
    activityCycle: 'Crepuscular/Nocturna',
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSXliy7AalQjuaTblrZ8_JcjeG4SCe15p9hqQEigkmpxTEIL-JjIeJ1PZ7J&s=10',
    altitudinalRange: '0–1 600 m s. n. m.',
    habitat:
      'Bosques secos, bosques húmedos de transición, bosques premontanos, acantilados rocosos, cafetales y zonas arboladas del Pacífico Norte, Valle Central y laderas premontanas.',
    description:
      'Culebra ratonera esbelta y elegante (1,0–1,5 m) de cabeza alargada diferenciada del cuello; los adultos son uniformemente verde-oliva, gris-verdoso o bronceado liso con vientre crema-amarillento, mientras los juveniles muestran un vistoso patrón de manchas dorsales pardo-rojizas bordeadas de negro.',
    ethologyBehavior:
      'Crepuscular y nocturna (ocasionalmente diurna), terrestre y hábil trepadora; constrictora eficiente de roedores pequeños, murciélagos en cuevas y aves.',
    reproductionNotes:
      'Ovípara; pone entre 3 y 9 huevos grandes en grietas rocosas, huecos de árboles o suelo húmedo.',
    curationNotes:
      'Completamente inofensiva y no venenosa; excelente controladora biológica de ratones en zonas agrícolas y premontanas. No confundir juveniles manchados con víboras.',
    bioacousticsNotes:
      'Sin vocalización; puede vibrar la cola contra la hojarasca seca si se siente acorralada.',
    featuredNote:
      'Culebra ratonera constrictora no venenosa de coloración oliva uniforme en adultos; aliada natural en el control de roedores.',
    references: REF_HERP,
  },
];

export const HERPETOFAUNA_EXPANSION_CBLS_CATALOG: SpeciesRecord[] =
  HERPETOFAUNA_EXPANSION_SEEDS.map(buildHerpRecord);
