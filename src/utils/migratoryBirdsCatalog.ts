import type {
  EstatusMigratorioCBLS,
  IucnCategory,
  SpeciesRecord,
} from '../types/cbls';

interface MigratoryBirdSeed {
  num: number;
  scientificName: string;
  commonName: string;
  family: string;
  estatusMigratorio: Extract<EstatusMigratorioCBLS, 'migratoria_boreal' | 'de_paso'>;
  iucn: IucnCategory;
  photoUrl: string;
  seasonality: string;
  habitatCbls: string;
  chromaticsAnatomy: string;
  ethologyBehavior: string;
  interIntraRelations: string;
  bioacousticsNotes: string;
  featuredNote: string;
}

const UPDATED_AT_ISO = '2026-12-06T00:00:00.000Z';

function slugifyScientific(scientificName: string): string {
  return scientificName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildMigratoryBirdRecord(seed: MigratoryBirdSeed): SpeciesRecord {
  const padded = String(seed.num).padStart(3, '0');
  const statusLabel =
    seed.estatusMigratorio === 'migratoria_boreal'
      ? 'Migratoria boreal invernante'
      : 'Migratoria de paso (transeúnte)';

  return {
    id: `sp-cbls-${padded}-${slugifyScientific(seed.scientificName)}`,
    catalogCode: `CBLS-SP-${padded}`,
    scientificName: seed.scientificName,
    commonName: seed.commonName,
    taxon: 'Aves',
    botanicalGroup: seed.family,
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
    activityCycle: 'Diurna',
    estatusMigratorio: seed.estatusMigratorio,
    ecology: {
      chromaticsAnatomy: `${seed.chromaticsAnatomy} Familia ${seed.family}.`,
      ethologyBehavior: `${seed.ethologyBehavior} Hábitat y microhábitat en el Corredor Biológico Los Santos: ${seed.habitatCbls}`,
      courtshipReproduction: `Estatus migratorio: ${statusLabel}. Se reproduce en Norteamérica durante la primavera y el verano boreal (no anida en Costa Rica). Estacionalidad y época de paso en el CBLS: ${seed.seasonality}`,
      interIntraRelations: seed.interIntraRelations,
      confirmedReferences: `Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical. | BirdLife International / IUCN Red List (${seed.scientificName}, Categoría: ${seed.iucn}). | Curaduría CBLS (Familia ${seed.family}).`,
    },
    featuredNote: `${seed.family} · ${statusLabel} (${seed.seasonality}). ${seed.featuredNote}`,
    updatedAt: UPDATED_AT_ISO,
    synced: true,
    creatorName: 'Curaduría CBLS',
  };
}

/**
 * Mapa oficial de estatus migratorio para las 66 especies de aves migratorias
 * del Corredor Biológico Los Santos (incluye las 9 especies ya presentes en
 * el catálogo previo para completar únicamente su campo `estatusMigratorio`
 * sin modificar sus datos existentes, y las 57 especies nuevas).
 */
export const MIGRATORY_STATUS_BY_SCIENTIFIC_NAME: Record<string, EstatusMigratorioCBLS> = {
  // Parulidae (23)
  'setophaga petechia': 'migratoria_boreal',
  'setophaga pensylvanica': 'migratoria_boreal',
  'setophaga virens': 'migratoria_boreal',
  'setophaga townsendi': 'migratoria_boreal',
  'setophaga fusca': 'migratoria_boreal',
  'setophaga ruticilla': 'migratoria_boreal',
  'setophaga magnolia': 'migratoria_boreal',
  'setophaga caerulescens': 'migratoria_boreal',
  'setophaga palmarum': 'migratoria_boreal',
  'mniotilta varia': 'migratoria_boreal',
  'leiothlypis peregrina': 'migratoria_boreal',
  'leiothlypis ruficapilla': 'migratoria_boreal',
  'geothlypis formosa': 'migratoria_boreal',
  'geothlypis philadelphia': 'migratoria_boreal',
  'geothlypis tolmiei': 'migratoria_boreal',
  'cardellina pusilla': 'migratoria_boreal',
  'cardellina canadensis': 'de_paso',
  'parkesia noveboracensis': 'migratoria_boreal',
  'parkesia motacilla': 'migratoria_boreal',
  'seiurus aurocapilla': 'migratoria_boreal',
  'vermivora chrysoptera': 'migratoria_boreal',
  'vermivora cyanoptera': 'migratoria_boreal',
  'helmitheros vermivorum': 'migratoria_boreal',
  // Cardinalidae (6)
  'piranga rubra': 'migratoria_boreal',
  'piranga olivacea': 'de_paso',
  'piranga ludoviciana': 'migratoria_boreal',
  'pheucticus ludovicianus': 'migratoria_boreal',
  'passerina cyanea': 'migratoria_boreal',
  'passerina ciris': 'migratoria_boreal',
  // Vireonidae (4)
  'vireo flavifrons': 'migratoria_boreal',
  'vireo philadelphicus': 'migratoria_boreal',
  'vireo olivaceus': 'de_paso',
  'vireo gilvus': 'migratoria_boreal',
  // Tyrannidae (11)
  'contopus cooperi': 'migratoria_boreal',
  'contopus sordidulus': 'de_paso',
  'contopus virens': 'de_paso',
  'empidonax flaviventris': 'migratoria_boreal',
  'empidonax virescens': 'migratoria_boreal',
  'empidonax traillii': 'migratoria_boreal',
  'empidonax alnorum': 'de_paso',
  'empidonax minimus': 'migratoria_boreal',
  'myiarchus crinitus': 'migratoria_boreal',
  'tyrannus tyrannus': 'de_paso',
  'tyrannus forficatus': 'migratoria_boreal',
  // Turdidae (4)
  'catharus ustulatus': 'migratoria_boreal',
  'catharus minimus': 'de_paso',
  'catharus fuscescens': 'de_paso',
  'hylocichla mustelina': 'migratoria_boreal',
  // Icteridae (2)
  'icterus galbula': 'migratoria_boreal',
  'icterus spurius': 'migratoria_boreal',
  // Rapaces migratorias (7)
  'buteo platypterus': 'migratoria_boreal',
  'buteo swainsoni': 'de_paso',
  'ictinia mississippiensis': 'de_paso',
  'cathartes aura': 'migratoria_boreal',
  'pandion haliaetus': 'migratoria_boreal',
  'falco peregrinus': 'migratoria_boreal',
  'falco columbarius': 'migratoria_boreal',
  // Hirundinidae, Apodidae, Cuculidae y Trochilidae (7)
  'hirundo rustica': 'migratoria_boreal',
  'petrochelidon pyrrhonota': 'de_paso',
  'riparia riparia': 'de_paso',
  'chaetura pelagica': 'de_paso',
  'coccyzus americanus': 'de_paso',
  'coccyzus erythropthalmus': 'de_paso',
  'archilochus colubris': 'migratoria_boreal',
  // Scolopacidae (2)
  'actitis macularius': 'migratoria_boreal',
  'tringa solitaria': 'migratoria_boreal',
};

const NEW_MIGRATORY_BIRD_SEEDS: MigratoryBirdSeed[] = [
  // ================= PARULIDAE (20 nuevas; townsendi, fusca y chrysoptera ya existen) =================
  {
    num: 273,
    scientificName: 'Setophaga petechia',
    commonName: 'Reinita amarilla / Canario de manglar',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/592586627/medium.jpg',
    seasonality: 'Septiembre a abril (picos de paso en octubre y marzo-abril).',
    habitatCbls:
      'Bordes de quebradas, cafetales con sombra diversificada, jardines, cercas vivas y matorrales húmedos entre 600 y 1 900 m s. n. m. en Tarrazú, Dota y León Cortés.',
    chromaticsAnatomy:
      'Reinita pequeña (11.5–12 cm; ~9 g) de plumaje amarillo brillante uniforme con dorso oliva amarillento, ojo oscuro destacado en cara lisa y finas rayas castañas en pecho y flancos en los machos adultos; alas con bordes amarillentos y manchas amarillas en la cola.',
    ethologyBehavior:
      'Diurna, activa y territorial durante su estancia invernal; forrajea espigando hojas y ramitas bajas a medias en vegetación ribereña y arbustiva.',
    interIntraRelations:
      'Insectívora voraz (orugas, pulgones, coleópteros pequeños y arañas); actúa como reguladora natural de artrópodos en cafetales y cercas vivas del corredor.',
    bioacousticsNotes:
      'Llamado de contacto claro y metálico tipo “tchip” emitido con frecuencia en áreas abiertas y ribereñas; la evidencia sonora no es obligatoria para validar registros.',
    featuredNote: 'Reinita amarillo intenso habitual en bordes de quebradas, cafetales y jardines de Los Santos.',
  },
  {
    num: 274,
    scientificName: 'Setophaga pensylvanica',
    commonName: 'Reinita de costillas castañas',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/131621127/medium.jpg',
    seasonality: 'Septiembre a inicios de mayo (residente invernal abundante).',
    habitatCbls:
      'Bordes de bosque premontano, charrales jóvenes, cafetales bajo sombra y dosel medio entre 800 y 2 200 m s. n. m. en todo el CBLS.',
    chromaticsAnatomy:
      'Reinita ágil (12 cm; ~9–10 g). En plumaje no reproductivo presenta coronilla y dorso verde limón brillante, cara grisácea con anillo ocular blanco muy marcado, dos barras alares blanco amarillentas y partes inferiores blanco limpio (algunos machos conservan trazos castaños en los flancos).',
    ethologyBehavior:
      'Muy inquieta; suele mantener la cola parcialmente levantada y las alas levemente caídas mientras busca insectos en el follaje y se integra a bandadas mixtas.',
    interIntraRelations:
      'Consume larvas de lepidópteros, hormigas, insectos pequeños y ocasionalmente frutos de Miconia y Cecropia en bosques secundarios.',
    bioacousticsNotes:
      'Emite llamados nasales y agudos tipo “tchep” o “tsip” desde el sotobosque y dosel medio.',
    featuredNote: 'Una de las reinitas invernales más comunes en cafetales sombreados y bordes boscosos del CBLS.',
  },
  {
    num: 275,
    scientificName: 'Setophaga virens',
    commonName: 'Reinita dorsiverde',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/506673183/medium.jpg',
    seasonality: 'Octubre a abril (común en bosques de altura de Los Santos).',
    habitatCbls:
      'Bosques premontanos y montanos, robledales de Quercus, cipresales, bordes de bosque nuboso y cafetales altos entre 1 200 y 2 800 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 12 cm (~9 g) con cara amarillo intenso rodeando mejilla oliva oscura, coronilla y espalda verde oliva brillante, dos barras alares blancas notables, garganta negra (o moteada en inmaduros/hembras) y flancos con rayado negro sobre vientre blanco.',
    ethologyBehavior:
      'Forrajea activamente en el estrato medio y alto de árboles frondosos, acompañando con frecuencia bandadas mixtas montanas.',
    interIntraRelations:
      'Insectívora de dosel (orugas, dípteros, arañas y pequeños coleópteros), con consumo ocasional de bayas en días fríos de altura.',
    bioacousticsNotes:
      'Llamado corto y seco tipo “tsip” desde las copas altas.',
    featuredNote: 'Habitual en robledales y bosques montanos de Dota y Tarrazú durante el invierno boreal.',
  },
  {
    num: 276,
    scientificName: 'Setophaga ruticilla',
    commonName: 'Candelita norteña',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/509780593/medium.jpg',
    seasonality: 'Finales de agosto a inicios de mayo.',
    habitatCbls:
      'Bordes de bosque, bosques de galería, árboles de sombra en cafetales y sotobosque claro desde 500 hasta 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Reinita esbelta (12.5 cm; ~8–9 g) con marcado dimorfismo sexual: el macho adulto es negro azabache con parches naranja brillante en alas, flancos y base de la cola; la hembra y machos de primer año son gris oliváceo arriba y blancos abajo con parches amarillo limón en alas y cola.',
    ethologyBehavior:
      'Inconfundible por abrir y cerrar constantemente la cola en abanico y caer en vuelos acrobáticos cortos para espantar y atrapar insectos al vuelo.',
    interIntraRelations:
      'Insectívora aérea y de follaje (dípteros, homópteros, pequeñas polillas y orugas); defiende territorios invernales en fincas agroforestales.',
    bioacousticsNotes:
      'Llamado fino y cortante tipo “chip” emitido mientras despliega su cola.',
    featuredNote: 'Inconfundible por abanicar constantemente su cola con parches naranja o amarillos.',
  },
  {
    num: 277,
    scientificName: 'Setophaga magnolia',
    commonName: 'Reinita colifajada',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/323550530/medium.jpg',
    seasonality: 'Octubre a abril (poco común a localmente regular en paso e invernada).',
    habitatCbls:
      'Sotobosque denso, bordes de bosque húmedo premontano, quebradas con vegetación secundaria y cafetales con sombra cerrada entre 600 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 11.5–12 cm (~8–9 g) identificable desde abajo por su cola negra con una amplia banda transversal blanca a la mitad; cabeza grisácea con anillo ocular blanco fino, rabadilla amarilla, pecho amarillo con banda grisácea tenue o rayas negras en flancos.',
    ethologyBehavior:
      'Se desplaza en niveles bajos y medios, abriendo ligeramente la cola con movimientos nerviosos mientras revisa el envés de las hojas.',
    interIntraRelations:
      'Se alimenta de artrópodos de follaje (larvas, escarabajos diminutos y arañas) en fragmentos de bosque secundario.',
    bioacousticsNotes:
      'Llamado ligeramente nasal y metálico tipo “tznk” o “tzip”.',
    featuredNote: 'Fácil de reconocer por la banda blanca a media cola vista desde abajo.',
  },
  {
    num: 278,
    scientificName: 'Setophaga caerulescens',
    commonName: 'Reinita azulinegra',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/101579504/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal escasa y muy apreciada en monitoreo).',
    habitatCbls:
      'Interior y bordes de bosques húmedos premontanos y cafetales bajo sombra densa con sotobosque bien conservado entre 900 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 12.5–13 cm (~10 g) con fuerte dimorfismo sexual: macho dorsalmente azul pizarra con cara, garganta y flancos negros y vientre blanco; hembra pardo oliváceo uniforme con fina ceja pálida y diminuta mancha blanca en la base de las primarias.',
    ethologyBehavior:
      'Discreta y metódica en el sotobosque y estrato medio; inspecciona troncos delgados y follaje sombreado con saltos pausados.',
    interIntraRelations:
      'Insectívora de sotobosque que complementa su dieta con néctar y pequeños frutos en época seca; sensible a la pérdida de cobertura boscosa.',
    bioacousticsNotes:
      'Llamado grave y ligeramente ronco tipo “ctuk” o “tchuk” en el sotobosque.',
    featuredNote: 'Visitante invernal poco común asociada a bosques húmedos conservados y sombra densa.',
  },
  {
    num: 279,
    scientificName: 'Setophaga palmarum',
    commonName: 'Reinita palmera',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/496238324/medium.jpeg',
    seasonality: 'Octubre a abril (ocasional a poco común en sectores abiertos).',
    habitatCbls:
      'Potreros arbolados, bordes de caminos, jardines, parques, cultivos abiertos y orillas de humedales o lagunas entre 700 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 13–14 cm (~10 g) de tonos pardo grisáceos con rayado fino en pecho, ceja blanquecina o amarillenta, coronilla con trazos rufo-castaños (más viva en primavera) y característico parche amarillo brillante bajo la cola (infracobertoras caudales).',
    ethologyBehavior:
      'A diferencia de otras reinitas, forrajea con frecuencia en el suelo o vegetación muy baja moviendo rítmicamente la cola hacia arriba y abajo.',
    interIntraRelations:
      'Consume insectos terrestres, pequeños coleópteros, arañas y ocasionalmente semillas finas y bayas en zonas abiertas.',
    bioacousticsNotes:
      'Emite un llamado seco y claro tipo “check” mientras camina o se posa en cercas.',
    featuredNote: 'Reinita terrestre que balancea continuamente la cola y exhibe infracobertoras amarillas.',
  },
  {
    num: 280,
    scientificName: 'Mniotilta varia',
    commonName: 'Reinita trepadora / Cebrita',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/71502776/medium.jpg',
    seasonality: 'Finales de agosto a inicios de mayo (común en el CBLS).',
    habitatCbls:
      'Bosques primarios y secundarios, robledales, árboles cubiertos de musgo y cafetales sombreados entre 700 y 2 600 m s. n. m.',
    chromaticsAnatomy:
      'Reinita inconfundible (12.5 cm; ~10–11 g) de plumaje completamente rayado en blanco y negro longitudinalmente, con franja blanca central en la coronilla, ceja blanca y dos barras alares blancas; pico fino ligeramente curvo y uña posterior larga adaptada para trepar.',
    ethologyBehavior:
      'Trepa ágilmente por troncos y ramas gruesas como un trepador, moviéndose incluso cabeza abajo para extraer artrópodos de la corteza y epífitas.',
    interIntraRelations:
      'Especialista en insectos de corteza (larvas de coleópteros, hormigas, arañas y crisálidas); miembro habitual de bandadas mixtas forestales.',
    bioacousticsNotes:
      'Llamado metálico seco tipo “tik” o “pit” al desplazarse por troncos.',
    featuredNote: 'Inconfundible plumaje blanco y negro que trepa por troncos y ramas cubiertas de musgo.',
  },
  {
    num: 281,
    scientificName: 'Leiothlypis peregrina',
    commonName: 'Reinita verdilla',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/7756/medium.jpg',
    seasonality: 'Septiembre a inicios de mayo (una de las migratorias más abundantes).',
    habitatCbls:
      'Cafetales con árboles de sombra (Inga/guaba, Erythrina/poró), jardines, bordes boscosos y dosel entre 600 y 2 500 m s. n. m.',
    chromaticsAnatomy:
      'Reinita pequeña (11.5 cm; ~9–10 g) de cola corta y pico fino muy puntiagudo. Dorso verde oliva brillante, ceja amarillenta o blancuzca bien definida sobre línea ocular oscura, partes inferiores amarillentas a blanquecinas sin barras alares marcadas e infracobertoras caudales blancas.',
    ethologyBehavior:
      'Gregaria y muy activa; forma grupos ruidosos en árboles en floración y cafetales, colgándose ágilmente de las flores para libar néctar y capturar insectos.',
    interIntraRelations:
      'Insectívora y nectarívora estacional clave en cafetales de Los Santos; consume áfidos, orugas, néctar de Inga, Erythrina y frutos pequeños.',
    bioacousticsNotes:
      'Emite frecuentes notas agudas tipo “tsit” o “zit” en grupos numerosos en el dosel.',
    featuredNote: 'Abundantísima en cafetales con guaba y poró de Los Santos entre octubre y abril.',
  },
  {
    num: 282,
    scientificName: 'Leiothlypis ruficapilla',
    commonName: 'Reinita de Nashville',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/380203094/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal rara a ocasional en Costa Rica).',
    habitatCbls:
      'Bordes de bosque premontano y montano, matorrales densos, cafetales arbolados y vegetación secundaria entre 1 000 y 2 200 m s. n. m.',
    chromaticsAnatomy:
      'Reinita compacta (11.5 cm; ~8–9 g) con cabeza gris azulada contrastando con un anillo ocular blanco completo y nítido, dorso verde oliva, garganta y partes inferiores amarillo intenso con centro del vientre blanquecino y sin barras alares.',
    ethologyBehavior:
      'Inquieta y ágil en estratos bajos y medios; se desplaza entre ramas finas y a veces se une a bandadas mixtas de otras reinitas.',
    interIntraRelations:
      'Se alimenta de pequeños insectos foliares, orugas, cigarras diminutas y arañas en matorrales y bordes.',
    bioacousticsNotes:
      'Llamado metálico agudo tipo “tink” emitido en movimiento.',
    featuredNote: 'Visitante rara de cabeza gris, anillo ocular blanco completo y garganta amarilla.',
  },
  {
    num: 283,
    scientificName: 'Geothlypis formosa',
    commonName: 'Reinita cachetinegra',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/335546954/medium.jpg',
    seasonality: 'Septiembre a abril (invernante regular en sotobosque húmedo).',
    habitatCbls:
      'Sotobosque sombreado y húmedo de bosques premontanos, quebradas con helechos y vegetación densa entre 600 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Reinita robusta de sotobosque (13 cm; ~14 g) con dorso verde oliva uniforme, partes inferiores amarillo intenso desde la garganta hasta las infracobertoras caudales, ceja amarilla gruesa que rodea detrás del ojo («anteojos») y mancha negra marcada en la mejilla (más tenue en hembras).',
    ethologyBehavior:
      'Solitaria, sigilosa y estrictamente territorial en el invierno; camina sobre la hojarasca y ramas bajas muy cerca del suelo.',
    interIntraRelations:
      'Depredadora de artrópodos de hojarasca (escarabajos, arañas, hormigas y larvas); indicador de sotobosque húmedo intacto.',
    bioacousticsNotes:
      'Llamado grave, resonante y bajo tipo “churr” o “tchuck” desde la espesura del sotobosque.',
    featuredNote: 'Reinita robusta de sotobosque sombreado con antifaz amarillo y mejilla negra.',
  },
  {
    num: 284,
    scientificName: 'Geothlypis philadelphia',
    commonName: 'Reinita enlutada',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/565840/medium.jpg',
    seasonality: 'Septiembre a principios de mayo (invernante común en matorrales húmedos).',
    habitatCbls:
      'Matorrales densos, pastizales altos húmedos, bordes de cafetales, tacotales y orillas de quebradas entre 500 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 13 cm (~12 g) con dorso verde oliva, vientre amarillo brillante y capucha grisácea (negruzca en el pecho del macho en primavera); en otoño/invierno suele carecer de arcos oculares blancos marcados y presenta garganta gris pálida o amarillenta con patas rosadas.',
    ethologyBehavior:
      'Esquiva y de hábitos bajos; permanece oculta entre hierbas altas y arbustos densos, saliendo brevemente al amanecer o cuando se inquieta.',
    interIntraRelations:
      'Consume insectos, larvas y arañas de vegetación herbácea densa en bordes agrícolas y áreas en regeneración.',
    bioacousticsNotes:
      'Llamado seco y raspante tipo “tchirp” emitido desde matorrales bajos.',
    featuredNote: 'Invernante discreta de matorrales bajos y bordes húmedos con capucha gris y vientre amarillo.',
  },
  {
    num: 285,
    scientificName: 'Geothlypis tolmiei',
    commonName: 'Reinita de MacGillivray',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/72354309/medium.jpeg',
    seasonality: 'Octubre a abril (invernante poco común en zonas medias y altas).',
    habitatCbls:
      'Matorrales montanos, bordes de bosque nuboso, charrales densos y cercas vivas con maleza alta entre 1 200 y 2 800 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 13 cm (~11 g) muy similar a G. philadelphia pero diferenciable por sus dos arcos oculares blancos gruesos y definidos (arriba y abajo del ojo), capucha gris pizarra con bridas oscuras, dorso oliva y vientre amarillo brillante.',
    ethologyBehavior:
      'Esquiva y solitaria en vegetación arbustiva baja; salta con agilidad entre tallos densos y rara vez sube al dosel.',
    interIntraRelations:
      'Insectívora de sotobosque y bordes montanos que controla orugas, escarabajos y arañas en matorrales de altura.',
    bioacousticsNotes:
      'Llamado seco y agudo tipo “tchik” desde el interior de arbustos densos.',
    featuredNote: 'Invernante montana de matorrales densos distinguible por sus gruesos arcos oculares blancos.',
  },
  {
    num: 286,
    scientificName: 'Cardellina pusilla',
    commonName: 'Reinita coroninegra',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/164653214/medium.jpeg',
    seasonality: 'Septiembre a inicios de mayo (muy abundante en zonas medias y altas del CBLS).',
    habitatCbls:
      'Bosques nubosos, robledales, bordes de bosque, cafetales altos, jardines y quebradas entre 1 000 y 3 200 m s. n. m. en Dota, Tarrazú y León Cortés.',
    chromaticsAnatomy:
      'Reinita diminuta y vivaz (11.5 cm; ~7–8 g) de color amarillo brillante abajo y frente, dorso verde oliva sin barras alares, ojo negro brillante muy expresivo y gorra negra nítida en la coronilla del macho (más difusa u olivácea en hembras y juveniles).',
    ethologyBehavior:
      'Sumamente activa e inquieta; sacude la cola lateralmente, realiza vuelos cortos para cazar insectos y defiende territorios invernales en jardines y cafetales.',
    interIntraRelations:
      'Insectívora de gran densidad invernal en tierras altas de Los Santos; consume dípteros, áfidos, pequeñas orugas y ocasionalmente bayas diminutas.',
    bioacousticsNotes:
      'Emite llamados secos y nasales tipo “tchep” muy frecuentes en bordes y jardines.',
    featuredNote: 'Una de las migratorias más emblemáticas y abundantes de las tierras altas de Los Santos.',
  },
  {
    num: 287,
    scientificName: 'Cardellina canadensis',
    commonName: 'Reinita de Canadá',
    family: 'Parulidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/135286276/medium.jpg',
    seasonality: 'Paso otoñal en septiembre-noviembre y paso primaveral en marzo-mayo.',
    habitatCbls:
      'Sotobosque húmedo, quebradas sombreadas, bordes de bosque premontano y cafetales densos entre 800 y 2 200 m s. n. m. durante sus escalas migratorias.',
    chromaticsAnatomy:
      'Reinita de 13 cm (~10–11 g) con dorso gris azulado liso sin barras alares, anteojos amarillos muy visibles alrededor del ojo, partes inferiores amarillo brillante y característico «collar» de rayas negras en el pecho (más sutil en hembras e inmaduros).',
    ethologyBehavior:
      'Activa en niveles bajos y medios durante su paso hacia y desde Sudamérica; a menudo se une a bandadas mixtas en bosques de ladera.',
    interIntraRelations:
      'Depende de bosques con buena conectividad en el corredor para reponer reservas de grasa con insectos y arañas durante su migración.',
    bioacousticsNotes:
      'Llamado suave y cortante tipo “tchip” en el sotobosque.',
    featuredNote: 'Transeúnte de paso con dorso gris, anteojos amarillos y collar rayado en el pecho.',
  },
  {
    num: 288,
    scientificName: 'Parkesia noveboracensis',
    commonName: 'Reinita acuática norteña',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/517063895/medium.jpg',
    seasonality: 'Finales de agosto a inicios de mayo.',
    habitatCbls:
      'Orillas de ríos, quebradas de corriente lenta, acequias, suelos fangosos y bordes de estanques entre 500 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Reinita terrestre de aspecto de zorzal pequeño (14 cm; ~16–18 g). Dorso pardo oliváceo uniforme, ceja fina generalmente amarillenta que se estrecha detrás del ojo, garganta finamente punteada y partes inferiores blanco amarillentas con denso rayado pardo oscuro.',
    ethologyBehavior:
      'Camina constantemente por orillas húmedas balanceando la parte trasera del cuerpo y la cola de forma rítmica mientras busca alimento entre piedras y lodo.',
    interIntraRelations:
      'Consume insectos acuáticos, larvas de mosquitos, pequeños moluscos y crustáceos ribereños; bioindicadora de riberas con cobertura vegetal.',
    bioacousticsNotes:
      'Llamado metálico y agudo tipo “tink” o “chink” inconfundible junto al agua.',
    featuredNote: 'Reinita ribereña rayada que balancea la cola al caminar por quebradas y suelos húmedos.',
  },
  {
    num: 289,
    scientificName: 'Parkesia motacilla',
    commonName: 'Reinita acuática de Luisiana',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/490724818/medium.jpeg',
    seasonality: 'Agosto a abril (una de las primeras migratorias boreales en llegar y partir).',
    habitatCbls:
      'Quebradas rocosas de aguas claras y corriente rápida dentro de bosques premontanos y cafetales con franja riparia entre 700 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Reinita ribereña de 15 cm (~20 g), ligeramente mayor y de pico más robusto que P. noveboracensis; se distingue por su ceja blanca ancha que se ensancha detrás del ojo, garganta blanca sin manchas, flancos lavados de canela/ante y patas rosado brillante.',
    ethologyBehavior:
      'Fuertemente territorial a lo largo de tramos de quebradas boscosas; camina entre rocas mojadas moviendo la cola de arriba abajo y vuela rasante siguiendo el cauce.',
    interIntraRelations:
      'Depredadora de larvas acuáticas (efemerópteros, tricópteros, plecópteros), arañas y pequeños crustáceos; excelente bioindicadora de calidad de agua.',
    bioacousticsNotes:
      'Llamado sonoro y resonante tipo “tzink” audible incluso sobre el murmullo de quebradas rápidas.',
    featuredNote: 'Especialista de quebradas rocosas y aguas limpias con ceja blanca ancha y flancos canela.',
  },
  {
    num: 290,
    scientificName: 'Seiurus aurocapilla',
    commonName: 'Reinita coronada / Hornero',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/25928382/medium.jpg',
    seasonality: 'Septiembre a abril (invernante común en suelos boscosos).',
    habitatCbls:
      'Suelo cubierto de hojarasca en bosques premontanos y montanos, cafetales con sombra densa y bosques riparios entre 600 y 2 200 m s. n. m.',
    chromaticsAnatomy:
      'Reinita terrestre robusta (14.5–15 cm; ~19 g) con dorso pardo oliva liso, anillo ocular blanco muy definido, coronilla naranja ocre bordeada por dos franjas negras laterales y partes inferiores blancas con gruesas manchas y rayas negras.',
    ethologyBehavior:
      'Camina deliberadamente sobre la hojarasca con la cola ligeramente alzada volteando hojas secas en busca de alimento; rara vez vuela alto excepto cuando se asusta.',
    interIntraRelations:
      'Consume hormigas, escarabajos, lombrices pequeñas, caracoles y arañas del suelo; su presencia refleja buena capa de hojarasca.',
    bioacousticsNotes:
      'Llamado seco y firme tipo “tsik” emitido desde el suelo del bosque.',
    featuredNote: 'Reinita terrestre de anillo ocular blanco y coronilla anaranjada en suelos con hojarasca.',
  },
  {
    num: 291,
    scientificName: 'Vermivora cyanoptera',
    commonName: 'Reinita aliazul',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/10882105/medium.jpg',
    seasonality: 'Septiembre a abril (invernante poco común a rara en laderas premontanas).',
    habitatCbls:
      'Bordes de bosque húmedo premontano, vegetación secundaria joven, enredaderas y cafetales sombreados entre 600 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Reinita pequeña (11.5–12 cm; ~8–9 g) de cabeza y partes inferiores amarillo brillante, fina línea negra que cruza el ojo, dorso verde amarillento y alas gris azulado con dos barras alares blancas notables.',
    ethologyBehavior:
      'Inquieta y acrobática; cuelga boca abajo para revisar hojas enrolladas y secas suspendidas en busca de artrópodos ocultos, acompañando bandadas mixtas.',
    interIntraRelations:
      'Especialista en capturar arañas, orugas y pequeños insectos ocultos dentro de hojas secas colgantes; especie hermana de la reinita alidorada.',
    bioacousticsNotes:
      'Llamado suave y zumbante tipo “tzit” desde ramas bajas y medias.',
    featuredNote: 'Reinita amarilla de antifaz negro fino y alas azul grisáceas con dos barras blancas.',
  },
  {
    num: 292,
    scientificName: 'Helmitheros vermivorum',
    commonName: 'Reinita gusanera',
    family: 'Parulidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/195806643/medium.jpeg',
    seasonality: 'Septiembre a abril (invernante poco común y discreta).',
    habitatCbls:
      'Interior y bordes de bosques húmedos premontanos y cafetales sombreados con abundantes lianas y hojas secas suspendidas entre 600 y 1 900 m s. n. m.',
    chromaticsAnatomy:
      'Reinita de 13 cm (~13 g) de plumaje pardo oliváceo arriba y ante cálido abajo, inconfundible por su cabeza ocre-ante marcada por cuatro nítidas franjas negras longitudinales (dos en la coronilla y dos a través de los ojos) y pico rosado relativamente largo.',
    ethologyBehavior:
      'Silenciosa y metódica; inspecciona racimos de hojas muertas colgantes, bromelias y bejucos en el sotobosque y estrato medio.',
    interIntraRelations:
      'Depredadora especializada de artrópodos refugiados en hojas secas colgantes (orugas, cucarachas silvestres, arañas y saltamontes).',
    bioacousticsNotes:
      'Llamado seco y discreto tipo “tzip” desde el sotobosque sombreado.',
    featuredNote: 'Inconfundible cabeza rayada en negro y ante; especialista en revisar hojas secas suspendidas.',
  },

  // ================= CARDINALIDAE (6 nuevas) =================
  {
    num: 293,
    scientificName: 'Piranga rubra',
    commonName: 'Tangara veranera',
    family: 'Cardinalidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/21089917/medium.jpg',
    seasonality: 'Septiembre a abril (muy común en el CBLS durante el invierno boreal).',
    habitatCbls:
      'Cafetales con sombra, bordes de bosque, parques arbolados, huertos y bosques secundarios desde 500 hasta 2 200 m s. n. m.',
    chromaticsAnatomy:
      'Ave paseriforme mediana (17–18 cm; ~29 g) de pico grueso pálido amarillento. El macho adulto es completamente rojo rosado brillante (incluyendo alas); la hembra es verde amarillenta arriba y amarillo ocre intenso abajo sin contraste alar oscuro; los machos jóvenes muestran parches mixtos rojo y amarillo.',
    ethologyBehavior:
      'Diurna y conspicua; suele posarse en ramas despejadas del estrato medio y dosel, defendiendo activamente territorios invernales ricos en insectos y frutos.',
    interIntraRelations:
      'Notable cazadora de abejas, avispas, cigarras y escarabajos grandes (golpea las presas contra ramas para quitar aguijones), complementando con frutos de Cecropia y Ficus.',
    bioacousticsNotes:
      'Llamado diagnóstico, seco y vibrante tipo “pi-ti-tuk” o “chiki-tuk” fácilmente reconocible en cafetales.',
    featuredNote: 'Migratoria invernal muy común; macho totalmente rojo rosado y hembra amarillo oliva.',
  },
  {
    num: 294,
    scientificName: 'Piranga olivacea',
    commonName: 'Tangara escarlata',
    family: 'Cardinalidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/199674966/medium.jpeg',
    seasonality: 'Paso otoñal entre septiembre y noviembre; paso primaveral en marzo y abril.',
    habitatCbls:
      'Dosel y bordes de bosques premontanos y montanos, robledales y árboles de sombra altos entre 800 y 2 400 m s. n. m. durante su tránsito hacia/desde Sudamérica.',
    chromaticsAnatomy:
      'Tangara de 17 cm (~28 g) con pico pálido y contraste alar diagnóstico: en primavera el macho es rojo escarlata encendido con alas y cola negro azabache; en otoño el macho pasa a verde oliva amarillento conservando alas y cola negras; la hembra es oliva amarillenta con alas parduscas más oscuras.',
    ethologyBehavior:
      'Permanente en las copas altas durante sus paradas de reabastecimiento; se desplaza en pequeños grupos migratorios o junto a bandadas mixtas.',
    interIntraRelations:
      'Consume insectos grandes del dosel y bayas ricas en energía (Melastomataceae, Moraceae) esenciales para cruzar Centroamérica.',
    bioacousticsNotes:
      'Llamado ronco y descendente tipo “chip-burr” desde la copa de los árboles.',
    featuredNote: 'Transeúnte de paso espectacular por el contraste entre cuerpo escarlata (o amarillo oliva) y alas negras.',
  },
  {
    num: 295,
    scientificName: 'Piranga ludoviciana',
    commonName: 'Tangara cabecirroja / occidental',
    family: 'Cardinalidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/289912656/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal poco común en tierras medias y altas).',
    habitatCbls:
      'Bordes de bosque premontano, robledales abiertos, cipresales y cafetales arbolados entre 1 000 y 2 400 m s. n. m.',
    chromaticsAnatomy:
      'Tangara de 17–18 cm (~28 g) distinguible en todos los plumajes por presentar dos barras alares claras (amarilla superior y blanca inferior) sobre alas oscuras; el macho muestra cuerpo amarillo brillante, espalda negra y cabeza teñida de rojo anaranjado (más pálida en invierno); la hembra es gris oliva arriba y amarillo pálido abajo.',
    ethologyBehavior:
      'Forrajea de forma pausada en el dosel medio y alto, atrapando insectos en el follaje o en vuelos cortos desde perchas expuestas.',
    interIntraRelations:
      'Omnívora de dosel que combina insectos (coleópteros, avispas, orugas) con frutos carnosos estacionales.',
    bioacousticsNotes:
      'Emite un llamado seco y bisilábico o trisilábico tipo “pri-tik” desde el dosel.',
    featuredNote: 'Única Piranga migratoria en el CBLS con dos barras alares claras bien definidas.',
  },
  {
    num: 296,
    scientificName: 'Pheucticus ludovicianus',
    commonName: 'Picogrueso pechirrosa',
    family: 'Cardinalidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/203617764/medium.jpg',
    seasonality: 'Octubre a abril (invernante regular y frecuente en el CBLS).',
    habitatCbls:
      'Bordes de bosque, cafetales con árboles de sombra, fincas diversificadas, cercas vivas y bosques secundarios entre 800 y 2 300 m s. n. m.',
    chromaticsAnatomy:
      'Ave robusta (19–20 cm; ~45 g) con pico cónico muy grueso de color marfil rosáceo. El macho adulto tiene cabeza y dorso negros, pecho blanco con gran triángulo rosado carmín (moteado en invierno) y parches blancos en las alas; la hembra es pardo rayada con ceja blanca ancha y recubrimiento interno alar amarillento.',
    ethologyBehavior:
      'Diurna, se observa sola o en pequeños grupos en árboles frutales y cafetales sombreados, desplazándose con vuelo ondulado.',
    interIntraRelations:
      'Consume frutos carnosos, semillas blandas, brotes florales e insectos grandes; contribuye a la dispersión de semillas en paisajes agroforestales.',
    bioacousticsNotes:
      'Llamado metálico muy característico y agudo tipo “eek” o “kink” similar a un chirrido breve.',
    featuredNote: 'Invernante robusta de pico cónico marfil frecuente en cafetales y bordes boscosos de Los Santos.',
  },
  {
    num: 297,
    scientificName: 'Passerina cyanea',
    commonName: 'Azulillo norteño',
    family: 'Cardinalidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/168808461/medium.jpeg',
    seasonality: 'Octubre a abril (invernante común en zonas abiertas y bordes).',
    habitatCbls:
      'Pastizales con maleza semillera, tacotales, bordes de cafetales, cercas vivas y caminos rurales entre 500 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Paseriforme pequeño (12.5–13 cm; ~14 g) de pico cónico corto. En plumaje reproductivo (marzo-abril) el macho es completamente azul índigo brillante; durante el invierno boreal hembras y machos no reproductivos son pardo cálido con pecho finamente rayado y leves tintes azulados en alas y cola.',
    ethologyBehavior:
      'Gregario fuera de la época reproductiva; forma bandadas pequeñas que forrajean en pastos altos y se refugian en arbustos al alarmarse.',
    interIntraRelations:
      'Se alimenta principalmente de semillas de gramíneas, frutos pequeños e insectos en paisajes agrícolas y bordes en regeneración.',
    bioacousticsNotes:
      'Llamado fino y metálico tipo “spit” o “tzit” emitido en vuelo.',
    featuredNote: 'Bandadas invernales en pastizales y bordes; los machos mudan a azul índigo intenso antes de partir en abril.',
  },
  {
    num: 298,
    scientificName: 'Passerina ciris',
    commonName: 'Siete colores / Azulillo pintado',
    family: 'Cardinalidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/293862280/medium.jpeg',
    seasonality: 'Octubre a abril (visitante invernal escasa a localmente regular en bordes abiertos).',
    habitatCbls:
      'Matorrales bajos, cercas vivas, bordes de cafetales soleados y pastizales arbolados entre 500 y 1 600 m s. n. m.',
    chromaticsAnatomy:
      'Ave pequeña (13 cm; ~16 g) con marcado dimorfismo: macho adulto espectacular con cabeza azul violáceo, espalda verde lima y partes inferiores rojo bermellón brillante; hembra y jóvenes completamente verde amarillento uniforme (único semillero migratorio enteramente verde) con anillo ocular pálido.',
    ethologyBehavior:
      'Esquiva y discreta; forrajea cerca del suelo entre gramíneas y arbustos densos, refugiándose rápidamente al detectar movimiento.',
    interIntraRelations:
      'Granívora e insectívora estacional que consume semillas de pastos silvestres y pequeños artrópodos; vulnerable a la captura ilegal por su colorido.',
    bioacousticsNotes:
      'Llamado fino y breve tipo “chip” desde la cobertura arbustiva.',
    featuredNote: 'Especie prioritaria contra el comercio ilegal; macho tricolor inconfundible y hembra verde brillante.',
  },

  // ================= VIREONIDAE (4 nuevas) =================
  {
    num: 299,
    scientificName: 'Vireo flavifrons',
    commonName: 'Vireo gorgiamarillo',
    family: 'Vireonidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/287846098/medium.jpeg',
    seasonality: 'Septiembre a abril (invernante común en laderas y valles del CBLS).',
    habitatCbls:
      'Bosques premontanos, bosques de galería, árboles de sombra en cafetales y bordes arbolados entre 500 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Vireo robusto (13.5–14 cm; ~18 g) con pico grueso ligeramente ganchudo. Presenta «anteojos», garganta y pecho amarillo brillante contrastando con vientre blanco, rabadilla gris, espalda verde oliva y alas oscuras con dos barras alares blancas gruesas.',
    ethologyBehavior:
      'De movimientos pausados y metódicos en el estrato medio y dosel; acompaña con regularidad bandadas mixtas forestales.',
    interIntraRelations:
      'Consume orugas grandes, insectos foliares, arañas y ocasionalmente frutos pequeños con arilo.',
    bioacousticsNotes:
      'Llamado nasal y áspero tipo “churr-churr” lento y descendente.',
    featuredNote: 'Vireo robusto de anteojos y pecho amarillo brillante con dos gruesas barras alares blancas.',
  },
  {
    num: 300,
    scientificName: 'Vireo philadelphicus',
    commonName: 'Vireo de Filadelfia',
    family: 'Vireonidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/158198976/medium.jpg',
    seasonality: 'Octubre a abril (invernante común en zonas medias y altas de Los Santos).',
    habitatCbls:
      'Bordes de bosque, cafetales con sombra, robledales y vegetación secundaria arbolada entre 800 y 2 400 m s. n. m.',
    chromaticsAnatomy:
      'Vireo pequeño y compacto (12 cm; ~12 g) sin barras alares; coronilla grisácea, brida oscura nítida entre pico y ojo, ceja blancuzca, dorso gris oliva y partes inferiores lavadas de amarillo (más intenso en garganta y pecho).',
    ethologyBehavior:
      'Forrajea activamente entre ramas finas del estrato medio y alto, con comportamiento más ágil que otros vireos y frecuente asociación a bandadas mixtas.',
    interIntraRelations:
      'Insectívoro y frugívoro parcial; consume orugas, escarabajos pequeños y bayas de árboles pioneros.',
    bioacousticsNotes:
      'Llamado suave y nasal tipo “ehrr” poco frecuente fuera de disputas territoriales.',
    featuredNote: 'Vireo pequeño de pecho amarillento y brida oscura, frecuente en cafetales y bordes del CBLS.',
  },
  {
    num: 301,
    scientificName: 'Vireo olivaceus',
    commonName: 'Vireo ojirrojo',
    family: 'Vireonidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/33624391/medium.jpg',
    seasonality: 'Abundante en paso otoñal (septiembre-noviembre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Copas y bordes de bosques premontanos y montanos, árboles de sombra y parches boscosos entre 500 y 2 300 m s. n. m. durante su tránsito migratorio.',
    chromaticsAnatomy:
      'Vireo esbelto (14.5–15 cm; ~17 g) sin barras alares, con coronilla gris pizarra bordeada de negro, ceja blanca prominente, línea oscura a través del ojo (iris rojizo en adultos), dorso verde oliva y partes inferiores blancas con flancos teñidos de verde amarillento.',
    ethologyBehavior:
      'Se desplaza en olas migratorias a través del dosel, reabasteciéndose intensamente de insectos y frutos en fragmentos boscosos del corredor.',
    interIntraRelations:
      'Gran dispersor temporal de semillas de árboles tropicales (Bursera, Cecropia, Trichilia) e insectívoro del dosel durante su migración.',
    bioacousticsNotes:
      'Llamado nasal quejumbroso tipo “nyeah” emitido desde las copas.',
    featuredNote: 'Transeúnte abundante en octubre y abril con ceja blanca bordeada de negro y dorso oliva.',
  },
  {
    num: 302,
    scientificName: 'Vireo gilvus',
    commonName: 'Vireo gorjeador',
    family: 'Vireonidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/181478730/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal poco común en zonas medias y altas).',
    habitatCbls:
      'Bordes de bosque premontano y montano, árboles ribereños y cafetales sombreados entre 900 y 2 200 m s. n. m.',
    chromaticsAnatomy:
      'Vireo discreto (13 cm; ~12 g) de tonos suaves sin barras alares: cabeza grisácea con brida clara (a diferencia de V. philadelphicus), ceja blanca difusa, dorso gris oliva y partes inferiores blanco grisáceas con leve tinte amarillento únicamente en los flancos.',
    ethologyBehavior:
      'Tranquilo y poco llamativo; se mueve pausadamente en el dosel medio revisando el envés de hojas y ramitas.',
    interIntraRelations:
      'Consume orugas, insectos blandos y arañas del follaje; a veces se confunde en campo con el vireo de Filadelfia o el vireo pardo residente.',
    bioacousticsNotes:
      'Llamado rasposo tipo “tchee-ee” en perchas del estrato medio.',
    featuredNote: 'Vireo invernal discreto de brida clara y vientre blanquecino con flancos amarillentos.',
  },

  // ================= TYRANNIDAE (10 nuevas; Contopus cooperi ya existe) =================
  {
    num: 303,
    scientificName: 'Contopus sordidulus',
    commonName: 'Pibí occidental',
    family: 'Tyrannidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/95736689/medium.jpg',
    seasonality: 'Paso otoñal (agosto-noviembre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Bordes de bosque, claros arbolados, potreros con árboles secos emergentes y cafetales entre 800 y 2 400 m s. n. m.',
    chromaticsAnatomy:
      'Atrapamoscas esbelto de alas largas (15–16 cm; ~13 g) de plumaje pardo grisáceo oscuro arriba, dos barras alares pálidas discretas, pecho gris ahumado («chaleco» oscuro continuo) con garganta y vientre más claros, y mandíbula inferior mayormente oscura.',
    ethologyBehavior:
      'Caza desde perchas despejadas en ramas secas altas, saliendo en vuelos rápidos para atrapar insectos voladores y regresando a la misma percha.',
    interIntraRelations:
      'Insectívoro aéreo estricto (dípteros, himenópteros, coleópteros voladores); muy similar al pibí oriental en campo.',
    bioacousticsNotes:
      'Llamado nasal descendente y zumbante tipo “pi-ir” (distintivo frente a C. virens cuando se escucha, aunque el audio no es obligatorio).',
    featuredNote: 'Transeúnte de paso que caza insectos al vuelo desde ramas secas expuestas en claros y bordes.',
  },
  {
    num: 304,
    scientificName: 'Contopus virens',
    commonName: 'Pibí oriental',
    family: 'Tyrannidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/10889773/medium.jpeg',
    seasonality: 'Paso otoñal (septiembre-noviembre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Bordes de bosque premontano, árboles emergentes en potreros, cafetales y claros entre 600 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Atrapamoscas de 15–16 cm (~14 g), casi idéntico a C. sordidulus pero ligeramente más oliváceo arriba, con pecho grisáceo un poco más claro en el centro, barras alares blanquecinas más marcadas y mandíbula inferior frecuentemente amarillo-anaranjada en gran parte de su longitud.',
    ethologyBehavior:
      'Se posa erguido en ramas desnudas del estrato medio y alto haciendo salidas aéreas rápidas para capturar insectos.',
    interIntraRelations:
      'Depredador aéreo de insectos voladores que usa bordes y parches de bosque del CBLS como sitios de descanso durante su migración hacia Sudamérica.',
    bioacousticsNotes:
      'Cuando vocaliza en paso emite un silbido dulce ascendente “pi-uii”; la identificación visual y de contexto basta para registrar.',
    featuredNote: 'Atrapamoscas migratorio de paso con percha erguida y mandíbula inferior mayormente amarillenta.',
  },
  {
    num: 305,
    scientificName: 'Empidonax flaviventris',
    commonName: 'Mosquerito vientriamarillo',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/341470336/medium.jpeg',
    seasonality: 'Septiembre a inicios de mayo (invernante común en sotobosque).',
    habitatCbls:
      'Interior y bordes de bosques húmedos premontanos y montanos bajos, quebradas sombreadas y cafetales densos entre 600 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Mosquerito pequeño (13–14 cm; ~11–12 g) de cabeza redondeada, anillo ocular blanco amarillento completo, dorso verde oliva intenso, alas negruzcas con dos barras alares amarillo pálido y partes inferiores lavadas de amarillo uniforme incluyendo garganta y pecho oliváceo.',
    ethologyBehavior:
      'Discreto y solitario en el sotobosque sombreado; permanece quieto en perchas bajas y realiza vuelos cortos para capturar insectos en el aire o del follaje.',
    interIntraRelations:
      'Consume insectos voladores, arañas y ocasionalmente pequeñas bayas de sotobosque durante el invierno boreal.',
    bioacousticsNotes:
      'Llamado suave y ascendente tipo “chu-uii” desde el sotobosque.',
    featuredNote: 'El único Empidonax migratorio de garganta y vientre uniformemente amarillentos en el CBLS.',
  },
  {
    num: 306,
    scientificName: 'Empidonax virescens',
    commonName: 'Mosquerito verdoso',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/68962108/medium.jpeg',
    seasonality: 'Septiembre a abril (invernante regular en bosques húmedos).',
    habitatCbls:
      'Interior de bosque húmedo premontano, quebradas boscosas y sotobosque sombreado entre 500 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Mosquerito de 14–15 cm (~13 g) de proyección primaria larga y pico relativamente ancho con mandíbula inferior rosado-amarillenta; dorso verde oliva, anillo ocular blanco nítido, dos barras alares ante-blanquecinas, garganta blanca y vientre blanco amarillento.',
    ethologyBehavior:
      'Silencioso y territorial en estratos bajos y medios del bosque húmedo; realiza salidas ágiles y horizontales para atrapar insectos.',
    interIntraRelations:
      'Insectívoro forestal dependiente de cobertura continua y quebradas sombreadas en su territorio invernal.',
    bioacousticsNotes:
      'Llamado agudo y explosivo tipo “pit” desde ramas sombreadas.',
    featuredNote: 'Mosquerito invernal de bosque húmedo con proyección primaria larga y garganta blanca limpia.',
  },
  {
    num: 307,
    scientificName: 'Empidonax traillii',
    commonName: 'Mosquerito de Traill',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/490730785/medium.jpg',
    seasonality: 'Septiembre a abril (invernante común en zonas abiertas y bordes húmedos).',
    habitatCbls:
      'Matorrales húmedos, orillas de ríos y quebradas abiertas, potreros con arbustos y bordes de cafetales entre 500 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Mosquerito mediano (14.5–15 cm; ~13 g) de dorso pardo oliváceo, anillo ocular muy fino o casi ausente, pico relativamente largo con mandíbula inferior pálida, dos barras alares blanquecinas, garganta blanca contrastando con pecho grisáceo y vientre crema.',
    ethologyBehavior:
      'Se posa en arbustos bajos y cercas de áreas abiertas y húmedas sacudiendo ocasionalmente la cola mientras acecha insectos.',
    interIntraRelations:
      'Consume insectos voladores (moscas, abejas pequeñas, coleópteros) en paisajes mixtos y franjas ribereñas.',
    bioacousticsNotes:
      'Llamado seco y líquido tipo “wit” emitido en matorrales abiertos.',
    featuredNote: 'Mosquerito de matorrales húmedos y bordes abiertos con anillo ocular muy tenue y garganta blanca.',
  },
  {
    num: 308,
    scientificName: 'Empidonax alnorum',
    commonName: 'Mosquerito alisero',
    family: 'Tyrannidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/14906697/medium.jpg',
    seasonality: 'Paso otoñal en septiembre-octubre y paso primaveral en abril-mayo.',
    habitatCbls:
      'Bordes de bosque, matorrales ribereños, cafetales con vegetación baja y charrales entre 600 y 2 000 m s. n. m. durante el paso migratorio.',
    chromaticsAnatomy:
      'Mosquerito de 14–15 cm (~13 g), críptico y morfológicamente casi idéntico a E. traillii (complejo «Traill»); suele mostrar dorso ligeramente más verdoso, anillo ocular blanco fino más apreciable y pico un poco más corto con mandíbula inferior pálida.',
    ethologyBehavior:
      'Se detiene brevemente en matorrales y bordes arbustivos durante su migración entre Norteamérica y Sudamérica.',
    interIntraRelations:
      'Insectívoro migratorio de paso que aprovecha los bordes arbustivos del CBLS como corredores de alimentación.',
    bioacousticsNotes:
      'Llamado breve y seco tipo “pip” (diferente al “wit” de E. traillii, sin ser requisito para registro).',
    featuredNote: 'Transeúnte migratorio del complejo Empidonax en matorrales y bordes durante otoño y primavera.',
  },
  {
    num: 309,
    scientificName: 'Empidonax minimus',
    commonName: 'Mosquerito mínimo',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/16897318/medium.jpg',
    seasonality: 'Septiembre a abril (invernante poco común en bordes y cafetales).',
    habitatCbls:
      'Bordes de bosque seco a húmedo, cafetales con sombra abierta, cercas vivas y matorrales arbolados entre 500 y 1 900 m s. n. m.',
    chromaticsAnatomy:
      'El Empidonax migratorio más pequeño y compacto (13 cm; ~10 g), de cabeza proporcionalmente grande, anillo ocular blanco brillante muy marcado, pico corto y angosto, proyección primaria corta, dorso gris oliva, dos barras alares blancas contrastantes y partes inferiores blanco grisáceas.',
    ethologyBehavior:
      'Nervioso y activo; mueve frecuentemente la cola hacia arriba mientras caza pequeños insectos en ramas bajas y medias.',
    interIntraRelations:
      'Controlador de pequeños dípteros, homópteros y microlepidópteros en fincas diversificadas y cercas vivas.',
    bioacousticsNotes:
      'Llamado seco y corto tipo “whit” emitido desde ramas bajas.',
    featuredNote: 'El mosquerito migratorio más compacto, con anillo ocular blanco muy nítido y pico pequeño.',
  },
  {
    num: 310,
    scientificName: 'Myiarchus crinitus',
    commonName: 'Copetón viajero',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/202717991/medium.jpeg',
    seasonality: 'Octubre a abril (invernante regular en bordes y bosques del CBLS).',
    habitatCbls:
      'Dosel y bordes de bosques premontanos, cafetales sombreados y árboles altos en potreros entre 500 y 1 900 m s. n. m.',
    chromaticsAnatomy:
      'Atrapamoscas grande (21–22 cm; ~34 g) de cabeza levemente crestada, dorso pardo oliváceo, garganta y pecho gris cenizo limpio que contrastan nítidamente con vientre amarillo limón intenso, y amplios paneles rufo-canela en las plumas de alas y cola.',
    ethologyBehavior:
      'Se mantiene en el estrato medio y dosel, capturando presas grandes al vuelo o arrebatándolas del follaje con chasquidos audibles del pico.',
    interIntraRelations:
      'Consume insectos grandes (saltamontes, cigarras, escarabajos, libélulas) y frutos medianos de árboles del dosel.',
    bioacousticsNotes:
      'Llamado fuerte, áspero y ascendente tipo “uuip” muy característico en copas altas.',
    featuredNote: 'Copetón migratorio grande con pecho gris, vientre amarillo vivo y cola/alas con paneles rufos.',
  },
  {
    num: 311,
    scientificName: 'Tyrannus tyrannus',
    commonName: 'Tirano norteño',
    family: 'Tyrannidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/518522154/medium.jpg',
    seasonality: 'Grandes bandadas en paso otoñal (septiembre-octubre) y primaveral (marzo-mayo).',
    habitatCbls:
      'Espacios abiertos, potreros arbolados, laderas de paso aéreo, cafetales abiertos y copas emergentes entre 500 y 2 300 m s. n. m.',
    chromaticsAnatomy:
      'Tirano inconfundible (20–21 cm; ~40 g) con cabeza y dorso negro pizarra, partes inferiores blanco puro limpio y cola negra cuadrada rematada por una banda terminal blanca muy nítida visible en vuelo y posado.',
    ethologyBehavior:
      'Migra en bandadas diurnas muy llamativas que pueden sumar decenas o cientos de individuos sobrevolando las filas y valles de Los Santos y deteniéndose en árboles frutales.',
    interIntraRelations:
      'Durante la migración cambia de insectívoro aéreo a fuertemente frugívoro, consumiendo frutos de Cecropia, Ficus y Lauraceae en masa.',
    bioacousticsNotes:
      'Llamados secos y metálicos tipo “dzit-dzit” emitidos en bandada al volar.',
    featuredNote: 'Espectaculares bandadas de paso en octubre y abril; dorso negro, vientre blanco y punta de cola blanca.',
  },
  {
    num: 312,
    scientificName: 'Tyrannus forficatus',
    commonName: 'Tijereta rosada',
    family: 'Tyrannidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/8519117/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal y de paso en zonas abiertas).',
    habitatCbls:
      'Potreros despejados, cercas, cables aéreos, cultivos abiertos y lomas ventosas entre 500 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Atrapamoscas sumamente elegante (24–38 cm incluyendo cola; ~43 g) con cabeza y dorso gris perla pálido, pecho blanco, flancos y axilas teñidos de rosado salmón vibrante y una cola profundamente ahorquillada muy larga con plumas externas blancas y puntas negras.',
    ethologyBehavior:
      'Caza desde cercas, cables o árboles aislados realizando maniobras aéreas acrobáticas; al atardecer puede reunirse en dormideros comunales.',
    interIntraRelations:
      'Depredadora aérea de insectos medianos y grandes (saltamontes, libélulas, coleópteros y abejas) en agroecosistemas abiertos.',
    bioacousticsNotes:
      'Emite llamados secos y agudos tipo “pik-pik” durante vuelos territoriales.',
    featuredNote: 'Inconfundible en zonas abiertas por su plumaje gris perla, flancos rosado salmón y larguísima cola ahorquillada.',
  },

  // ================= TURDIDAE (4 nuevas) =================
  {
    num: 313,
    scientificName: 'Catharus ustulatus',
    commonName: 'Zorzal de Swainson',
    family: 'Turdidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/194570525/medium.jpg',
    seasonality: 'Finales de septiembre a inicios de mayo (muy común en paso e invernada en el CBLS).',
    habitatCbls:
      'Bosques húmedos premontanos y montanos, robledales, bordes boscosos y cafetales con árboles frutales entre 800 y 2 600 m s. n. m.',
    chromaticsAnatomy:
      'Zorzal esbelto (18 cm; ~30 g) con dorso pardo oliva uniforme, característica «cara de anteojos» de color ante cálido (brida y anillo ocular grueso ante amarillento), pecho crema con abundantes manchas pardas redondeadas y vientre blanco.',
    ethologyBehavior:
      'Discreto en sotobosque y estrato medio; acude con frecuencia a árboles en fructificación y ocasionalmente sigue columnas de hormigas arrieras para capturar insectos desplazados.',
    interIntraRelations:
      'Importante frugívoro e insectívoro migratorio; dispersa semillas de Melastomataceae, Rubiaceae y árboles pioneros a lo largo del corredor.',
    bioacousticsNotes:
      'Llamado líquido y agudo tipo “uit” emitido al amanecer y durante vuelos migratorios nocturnos.',
    featuredNote: 'El zorzal migratorio más frecuente en Los Santos, distinguible por sus anteojos color ante cálido.',
  },
  {
    num: 314,
    scientificName: 'Catharus minimus',
    commonName: 'Zorzal carigrís',
    family: 'Turdidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/212025482/medium.jpg',
    seasonality: 'Paso otoñal (octubre-noviembre) y paso primaveral (abril-mayo).',
    habitatCbls:
      'Sotobosque húmedo, bordes de bosque premontano y quebradas arboladas entre 600 y 2 000 m s. n. m. durante escalas migratorias.',
    chromaticsAnatomy:
      'Zorzal de 18 cm (~31 g) muy similar a C. ustulatus pero con mejillas y cara gris frío, anillo ocular pálido incompleto o muy tenue, dorso pardo grisáceo oliva y pecho blanquecino con motas oscuras bien marcadas.',
    ethologyBehavior:
      'Tímido y silencioso en el sotobosque bajo durante su tránsito entre el bosque boreal norteamericano y la cuenca amazónica.',
    interIntraRelations:
      'Consume artrópodos de hojarasca y bayas de sotobosque en paradas migratorias breves dentro del corredor biológico.',
    bioacousticsNotes:
      'Llamado nasal y ligeramente descendente tipo “quiia” escuchado rara vez al anochecer.',
    featuredNote: 'Transeúnte discreto de cara gris fría sin los anteojos ante del zorzal de Swainson.',
  },
  {
    num: 315,
    scientificName: 'Catharus fuscescens',
    commonName: 'Zorzal rojizo',
    family: 'Turdidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/169438063/medium.jpeg',
    seasonality: 'Paso otoñal (septiembre-octubre) y paso primaveral (abril-mayo).',
    habitatCbls:
      'Sotobosque de bosques húmedos, bordes secundarios y cafetales sombreados entre 600 y 1 900 m s. n. m.',
    chromaticsAnatomy:
      'Zorzal de 18 cm (~31 g) reconocible por su dorso, coronilla y cola uniformemente pardo rojizo o canela cálido, cara grisácea sin anillo ocular notorio y pecho ante suave con motas muy tenues y difusas (mucho menos manchado que otros zorzales migratorios).',
    ethologyBehavior:
      'Esquivo; se desplaza cerca del suelo o en ramas bajas buscando frutos e insectos durante su ruta hacia Sudamérica.',
    interIntraRelations:
      'Consume frutos pequeños de sotobosque e insectos terrestres para reponer energía en su travesía continental.',
    bioacousticsNotes:
      'Llamado suave descendente tipo “viir” en sotobosque denso.',
    featuredNote: 'Zorzal de paso de tono canela rojizo cálido y pecho muy tenuemente moteado.',
  },
  {
    num: 316,
    scientificName: 'Hylocichla mustelina',
    commonName: 'Zorzal maculado',
    family: 'Turdidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'NT',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/67458827/medium.jpeg',
    seasonality: 'Octubre a abril (invernante en bosques conservados; especie Casi Amenazada).',
    habitatCbls:
      'Interior de bosques húmedos premontanos con sotobosque sombreado y abundante hojarasca entre 600 y 1 800 m s. n. m.',
    chromaticsAnatomy:
      'Zorzal robusto (20 cm; ~48 g) inconfundible por su coronilla y nuca rufo brillante (más rojizas que la espalda pardo oliva), anillo ocular blanco nítido y partes inferiores blanco puro cubiertas de gruesas manchas negras redondeadas extendidas hasta los flancos.',
    ethologyBehavior:
      'Solitario y fiel a su territorio invernal en el suelo del bosque húmedo; busca alimento volteando hojarasca y acude a frutos bajos.',
    interIntraRelations:
      'Especie focal de conservación (UICN: NT) muy sensible a la fragmentación forestal; su presencia indica buena salud de fragmentos boscosos del CBLS.',
    bioacousticsNotes:
      'Llamado rápido y seco tipo “pit-pit-pit” al amanecer o cuando se alarma en el sotobosque.',
    featuredNote: 'Especie Casi Amenazada (NT) · Indicadora de bosque húmedo conservado con pecho densamente moteado.',
  },

  // ================= ICTERIDAE (2 nuevas) =================
  {
    num: 317,
    scientificName: 'Icterus galbula',
    commonName: 'Bolsero de Baltimore',
    family: 'Icteridae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/155708903/medium.jpg',
    seasonality: 'Septiembre a abril (invernante muy común y llamativa en todo el CBLS).',
    habitatCbls:
      'Cafetales con árboles de poró (Erythrina) y guaba (Inga), jardines, bordes de bosque, parques y bosques secundarios entre 600 y 2 300 m s. n. m.',
    chromaticsAnatomy:
      'Bolsero esbelto (19–20 cm; ~34 g) de pico agudo gris azulado. El macho adulto tiene cabeza, espalda y centro de la cola negros, contrastando con pecho, vientre, rabadilla y bordes caudales naranja encendido y una barra alar blanca; la hembra es oliva pardo arriba y amarillo anaranjado abajo con dos barras alares blancas.',
    ethologyBehavior:
      'Activo, vocal y sociable en árboles en floración; se cuelga de flores tubulares y revisa racimos de frutos en el dosel.',
    interIntraRelations:
      'Polinizador y consumidor de néctar de Erythrina (poró) e Inga, además de depredador de orugas, insectos y frutos suaves en fincas cafetaleras.',
    bioacousticsNotes:
      'Emite silbidos claros y melodiosos tipo “tiu-li” y un matraqueo seco “chrrr” desde las copas.',
    featuredNote: 'Invernante icónica de cafetales con poró en flor; macho negro y naranja llameante.',
  },
  {
    num: 318,
    scientificName: 'Icterus spurius',
    commonName: 'Bolsero castaño',
    family: 'Icteridae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/382798029/medium.jpeg',
    seasonality: 'Agosto a abril (invernante y transeúnte en sectores bajos y medios).',
    habitatCbls:
      'Bordes abiertos, cafetales con sombra rala, árboles floridos de Erythrina, huertos y pastizales arbolados entre 500 y 1 700 m s. n. m.',
    chromaticsAnatomy:
      'El bolsero migratorio más pequeño (16–17 cm; ~20 g). El macho adulto exhibe capucha y dorso negros con pecho, vientre y rabadilla de intenso color castaño oscuro; la hembra es verde oliva arriba y amarillo verdoso uniforme abajo con dos barras alares blancas; el macho joven es verde amarillento con babero negro.',
    ethologyBehavior:
      'Con frecuencia forma pequeños grupos en árboles con néctar e insectos junto a bolseros de Baltimore.',
    interIntraRelations:
      'Consume néctar de flores de sombra cafetalera, insectos pequeños y frutos carnosos en bordes agrícolas.',
    bioacousticsNotes:
      'Llamado seco tipo “chuck” y parloteo rápido en bandadas pequeñas.',
    featuredNote: 'Bolsero migratorio compacto; macho negro con castaño profundo y hembra verde amarillenta.',
  },

  // ================= RAPACES MIGRATORIAS (4 nuevas; platypterus, aura y haliaetus ya existen) =================
  {
    num: 319,
    scientificName: 'Buteo swainsoni',
    commonName: 'Gavilán de Swainson',
    family: 'Accipitridae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/13820186/medium.jpg',
    seasonality: 'Paso masivo en octubre-noviembre y retorno primaveral en marzo-abril.',
    habitatCbls:
      'Corredores aéreos sobre crestas, filas montañosas y valles de Tarrazú, Dota y León Cortés; descansa temporalmente en árboles emergentes y potreros arbolados (800–3 000 m s. n. m.).',
    chromaticsAnatomy:
      'Rapaz migratoria de gran tamaño (48–56 cm; envergadura ~125 cm) con alas largas y relativamente puntiagudas. Presenta morfos claro, intermedio y oscuro; el morfo claro muestra pecho con babero castaño oscuro, vientre blanco y fuerte contraste bajo el ala entre coberteras claras y plumas de vuelo oscuras.',
    ethologyBehavior:
      'Forma espectaculares «ríos de rapaces» («kettles») aprovechando corrientes térmicas a lo largo de la Cordillera de Talamanca junto a gavilanes alianchos y zopilotes cabecirrojos.',
    interIntraRelations:
      'Durante su migración depende de masas boscosas seguras para pernoctar en masa; en sus áreas de alimentación consume insectos grandes y pequeños vertebrados.',
    bioacousticsNotes:
      'Generalmente silencioso durante los vuelos migratorios en térmicas.',
    featuredNote: 'Protagonista de las grandes migraciones otoñales y primaverales de rapaces sobre Los Santos.',
  },
  {
    num: 320,
    scientificName: 'Ictinia mississippiensis',
    commonName: 'Elanio del Misisipi',
    family: 'Accipitridae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/716404140/medium.jpg',
    seasonality: 'Paso otoñal (septiembre-octubre) y paso primaveral (marzo-abril).',
    habitatCbls:
      'Rutas aéreas sobre filas boscosas, valles y bordes montanos del CBLS (600–2 500 m s. n. m.), descansando brevemente en copas altas al atardecer.',
    chromaticsAnatomy:
      'Rapaz ágil de silueta de halcón (35–37 cm; envergadura ~90 cm) con alas largas y puntiagudas. Adulto gris perla claro en cabeza y partes inferiores, espalda gris pizarra, parche claro en secundarias y cola negra ligeramente escotada sin bandas blancas.',
    ethologyBehavior:
      'Vuela en grupos compactos y veloces planeando en térmicas o capturando insectos voladores al paso con maniobras sumamente ágiles.',
    interIntraRelations:
      'Principalmente insectívoro aéreo durante la migración (libélulas, cigarras, escarabajos voladores), actuando como controlador aéreo natural.',
    bioacousticsNotes:
      'Silencioso en paso migratorio; ocasionalmente emite un silbido fino descendente.',
    featuredNote: 'Rapaz migratoria elegante y ágil de tono gris perla y cola negra en las bandadas de paso.',
  },
  {
    num: 321,
    scientificName: 'Falco peregrinus',
    commonName: 'Halcón peregrino',
    family: 'Falconidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/212499566/medium.jpg',
    seasonality: 'Septiembre a mayo (transeúnte regular e invernante ocasional en riscos y valles).',
    habitatCbls:
      'Paredones rocosos, cañones de ríos, filas despejadas, torres y espacios aéreos abiertos desde 600 hasta 3 000 m s. n. m.',
    chromaticsAnatomy:
      'Halcón poderoso (38–48 cm; envergadura ~95–110 cm) de alas largas y afiladas. Adulto con dorso gris azulado pizarra, característico casco y grueso «bigote» negro contrastando con garganta blanca, y pecho/vientre claros finamente barrados de oscuro; juveniles pardos y rayados verticalmente.',
    ethologyBehavior:
      'Ave más rápida del planeta en picada; caza en vuelo abierto lanzándose a gran velocidad sobre aves medianas desde perchas elevadas o gran altura.',
    interIntraRelations:
      'Depredador tope aéreo que regula poblaciones de aves (palomas, golondrinas, aves playeras); emblema de recuperación tras la prohibición de organoclorados.',
    bioacousticsNotes:
      'Generalmente silencioso fuera de sus sitios de cría; en defensa de percha emite una serie áspera “kak-kak-kak”.',
    featuredNote: 'Depredador aéreo supremo con casco y bigote negros que patrulla cañones y filas de Los Santos.',
  },
  {
    num: 322,
    scientificName: 'Falco columbarius',
    commonName: 'Esmerejón',
    family: 'Falconidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/57981340/medium.jpg',
    seasonality: 'Octubre a abril (visitante invernal y transeúnte poco común).',
    habitatCbls:
      'Áreas abiertas, potreros con árboles altos aislados, bordes de bosques y crestas ventosas entre 700 y 2 600 m s. n. m.',
    chromaticsAnatomy:
      'Halcón compacto y musculoso (26–32 cm; envergadura ~58–68 cm), más robusto que el cernícalo americano, sin el patrón facial contrastado de dos bigotes. Dorso gris azulado (machos) o pardo oscuro (hembras/juveniles), pecho densamente rayado de pardo y cola negra con bandas claras estrechas.',
    ethologyBehavior:
      'Cazador veloz de vuelo directo y rasante; persigue activamente pequeñas aves paseriformes y libélulas en espacios abiertos.',
    interIntraRelations:
      'Depredador ágil de pequeñas aves migratorias y residentes e insectos grandes en paisajes abiertos y bordes.',
    bioacousticsNotes:
      'Silencioso durante su estancia invernal; ocasionalmente emite un parloteo agudo “ki-ki-ki”.',
    featuredNote: 'Halcón compacto y veloz de pecho rayado y cola oscura barrada, visitante de zonas abiertas.',
  },

  // ================= HIRUNDINIDAE, APODIDAE, CUCULIDAE (6 nuevas; Hirundo rustica y Archilochus colubris ya existen) =================
  {
    num: 323,
    scientificName: 'Petrochelidon pyrrhonota',
    commonName: 'Golondrina risquera',
    family: 'Hirundinidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/27372454/medium.jpeg',
    seasonality: 'Paso otoñal (agosto-octubre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Espacios aéreos abiertos sobre valles cafetaleros, ríos, lagunas, pastizales y crestas montañosas entre 500 y 2 500 m s. n. m.',
    chromaticsAnatomy:
      'Golondrina robusta de cola cuadrada (13.5–14 cm; ~22 g) inconfundible en vuelo por su rabadilla color ante-naranja pálido, frente blanca crema, garganta y mejillas castaño oscuro, espalda azul oscuro con finas rayas claras y vientre blancuzco.',
    ethologyBehavior:
      'Viaja en bandadas densas que sobrevuelan laderas y cuerpos de agua cazando insectos en vuelo continuo, a menudo mezclada con golondrinas tijereta.',
    interIntraRelations:
      'Insectívora aérea masiva durante el paso migratorio (mosquitos, hormigas voladoras, efímeras y pequeños coleópteros).',
    bioacousticsNotes:
      'Emite llamados secos y chirriantes tipo “churr” en bandadas aéreas.',
    featuredNote: 'Transeúnte de cola cuadrada y rabadilla naranja pálido que cruza en bandadas por los valles.',
  },
  {
    num: 324,
    scientificName: 'Riparia riparia',
    commonName: 'Golondrina ribereña',
    family: 'Hirundinidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/165349740/medium.jpg',
    seasonality: 'Paso otoñal (agosto-octubre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Sobre ríos, quebradas anchas, lagunas y valles abiertos durante su migración entre 500 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Golondrina pequeña (12.5 cm; ~14 g) de vuelo rápido y aleteo nervioso; dorso pardo terroso uniforme, garganta y vientre blanco limpio divididos por una banda pectoral parda nítida y completa, y cola levemente escotada.',
    ethologyBehavior:
      'Se desplaza en bandadas mixtas de hirundínidos cazando insectos a baja y mediana altura sobre espejos de agua y campos abiertos.',
    interIntraRelations:
      'Insectívora aérea estricta que depreda grandes cantidades de dípteros e insectos acuáticos emergentes durante su tránsito.',
    bioacousticsNotes:
      'Llamado áspero y seco tipo “brrrt” en vuelo.',
    featuredNote: 'Golondrina parda pequeña fácilmente distinguible por su collar pardo nítido sobre pecho blanco.',
  },
  {
    num: 325,
    scientificName: 'Chaetura pelagica',
    commonName: 'Vencejo de chimenea',
    family: 'Apodidae',
    estatusMigratorio: 'de_paso',
    iucn: 'VU',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/383206018/medium.jpeg',
    seasonality: 'Paso otoñal (septiembre-noviembre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Espacios aéreos sobre bosques, cañones, cafetales y poblados del CBLS (600–2 600 m s. n. m.) en su travesía hacia la cuenca amazónica.',
    chromaticsAnatomy:
      'Vencejo pequeño con silueta de «cigarro con alas» (13 cm; ~23 g), alas largas, estrechas y curvadas en hoz, cola muy corta con raquis espinosos; plumaje gris pardo fuliginoso oscuro más claro en la garganta y rabadilla ligeramente pálida.',
    ethologyBehavior:
      'Pasa prácticamente todo el día en vuelo continuo y rápido con aleteos rígidos; al anochecer las bandadas migratorias buscan árboles huecos grandes o chimeneas para pernoctar en grupo.',
    interIntraRelations:
      'Especie Vulnerable (UICN: VU) por declive de insectos aéreos y sitios de descanso; consume mosquitos, termitas y hormigas aladas en grandes cantidades.',
    bioacousticsNotes:
      'Emite series rápidas y metálicas de chasquidos agudos (“chip-chip-chip”) mientras gira en bandada.',
    featuredNote: 'Especie Vulnerable (VU) · Vencejo de paso en bandadas aéreas sobre valles y filas del CBLS.',
  },
  {
    num: 326,
    scientificName: 'Coccyzus americanus',
    commonName: 'Cuclillo piquiamarillo',
    family: 'Cuculidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/12581532/medium.jpg',
    seasonality: 'Paso otoñal (septiembre-noviembre) y paso primaveral (marzo-mayo).',
    habitatCbls:
      'Bordes de bosque, árboles de sombra en cafetales, vegetación ribereña y bosques secundarios entre 500 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Ave esbelta de cola muy larga (30–31 cm; ~60 g) con dorso pardo grisáceo, partes inferiores blanco sedoso, amplio panel rufo-canela en las plumas primarias visible en vuelo, pico curvo con mandíbula inferior amarillo brillante y grandes manchas blancas en el envés negro de la cola.',
    ethologyBehavior:
      'Sigiloso y pausado entre el follaje denso; permanece inmóvil observando antes de lanzarse sobre orugas grandes y saltamontes.',
    interIntraRelations:
      'Depredador especializado en orugas peludas y urticantes (que otras aves evitan), cigarras y grandes insectos foliares.',
    bioacousticsNotes:
      'Rara vez vocaliza en paso; ocasionalmente emite una serie hueca y gutural “kuk-kuk-kuk”.',
    featuredNote: 'Transeúnte esbelto de mandíbula amarilla, alas con panel rufo y grandes círculos blancos bajo la cola.',
  },
  {
    num: 327,
    scientificName: 'Coccyzus erythropthalmus',
    commonName: 'Cuclillo piquinegro',
    family: 'Cuculidae',
    estatusMigratorio: 'de_paso',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/45689937/medium.jpg',
    seasonality: 'Paso otoñal (septiembre-noviembre) y paso primaveral (marzo-mayo); menos común que C. americanus.',
    habitatCbls:
      'Bordes de bosque húmedo premontano, matorrales altos y bosques de galería entre 600 y 2 000 m s. n. m.',
    chromaticsAnatomy:
      'Cuclillo esbelto (28–30 cm; ~50 g) parecido a C. americanus pero con pico completamente negro, anillo ocular rojo intenso en adultos (amarillento en juveniles), sin parche rufo marcado en las alas y con puntas blancas mucho más pequeñas bajo una cola gris pardusca.',
    ethologyBehavior:
      'Muy discreto y difícil de detectar; se desplaza silenciosamente entre ramas frondosas del dosel medio durante sus paradas migratorias.',
    interIntraRelations:
      'Especialista en orugas (incluidas larvas peludas), insectos grandes y arañas del follaje en áreas boscosas del corredor.',
    bioacousticsNotes:
      'Mayormente silencioso en paso migratorio por Costa Rica.',
    featuredNote: 'Transeúnte poco común de pico enteramente negro, anillo ocular rojo y cola con discretas puntas blancas.',
  },

  // ================= SCOLOPACIDAE (2 nuevas) =================
  {
    num: 328,
    scientificName: 'Actitis macularius',
    commonName: 'Andarríos maculado',
    family: 'Scolopacidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/46532647/medium.jpg',
    seasonality: 'Julio a mayo (invernante muy común y duradero en ríos y quebradas del CBLS).',
    habitatCbls:
      'Orillas rocosas y arenosas de ríos (Pirrís, Savegre, Naranjo y tributarios), quebradas despejadas, represas y estanques entre 400 y 2 200 m s. n. m.',
    chromaticsAnatomy:
      'Ave playera pequeña (18–20 cm; ~40 g). En plumaje no reproductivo es pardo grisáceo uniforme arriba y blanco limpio abajo con una «cuña» blanca característica delante del doblez del ala, patas amarillentas y pico rosado-naranja con punta oscura; en abril-mayo muchos adquieren motas negras redondas en el pecho.',
    ethologyBehavior:
      'Inconfundible por balancear continuamente la cola y parte posterior del cuerpo al caminar y por su vuelo rasante sobre el agua con aleteos cortos, rígidos y arqueados hacia abajo.',
    interIntraRelations:
      'Consume insectos acuáticos, larvas, pequeños crustáceos, arañas y renacuajos a lo largo de cauces y riberas de montaña.',
    bioacousticsNotes:
      'Emite un silbido claro y agudo tipo “pi-uit” repetido al levantar vuelo sobre el río.',
    featuredNote: 'El playero más común en ríos y quebradas de Los Santos; balancea constantemente el cuerpo.',
  },
  {
    num: 329,
    scientificName: 'Tringa solitaria',
    commonName: 'Andarríos solitario',
    family: 'Scolopacidae',
    estatusMigratorio: 'migratoria_boreal',
    iucn: 'LC',
    photoUrl: 'https://static.inaturalist.org/photos/101768794/medium.jpeg',
    seasonality: 'Agosto a abril (invernante y transeúnte regular en humedales y quebradas tranquilas).',
    habitatCbls:
      'Charcas temporales, bordes fangosos de lagunas, acequias, potreros anegados y remansos sombreados de quebradas entre 500 y 2 100 m s. n. m.',
    chromaticsAnatomy:
      'Ave playera esbelta (20–22 cm; ~50 g) de patas verde oliva relativamente largas y pico recto oscuro. Dorso pardo oscuro finamente moteado de blanco, anillo ocular blanco muy definido, pecho finamente rayado, vientre blanco y alas oscuras sin barra blanca; en vuelo muestra rabadilla oscura y bordes de cola barrados en blanco y negro.',
    ethologyBehavior:
      'Generalmente solitario o en parejas; camina con elegancia en aguas someras haciendo leves inclinaciones de cabeza y vuela con aleteos amplios tipo golondrina al alarmarse.',
    interIntraRelations:
      'Se alimenta de larvas de insectos acuáticos, escarabajos de agua, pequeños crustáceos y anfibios diminutos en humedales interiores.',
    bioacousticsNotes:
      'Emite un silbido agudo trisilábico “piit-uit-uit” al despegar de charcas y remansos.',
    featuredNote: 'Playero esbelto de anillo ocular blanco y dorso punteado, habitual en charcas y remansos.',
  },
];

export const MIGRATORY_BIRDS_CBLS_CATALOG: SpeciesRecord[] =
  NEW_MIGRATORY_BIRD_SEEDS.map(buildMigratoryBirdRecord);
