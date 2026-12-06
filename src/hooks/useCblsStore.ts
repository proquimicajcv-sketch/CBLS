import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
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
  formatFirebaseSyncError,
  handleFirestoreError,
  isFirebaseStorageUnavailableError,
  OperationType,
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
  BrigadaCanton,
  BrigadistaProfile,
  ChangeLogAction,
  ChangeLogEntry,
  EstadoAprobacionBrigadista,
  EstatusMigratorioCBLS,
  HoldridgeZoneId,
  LocalMediaCapture,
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
  esAvistamientoVerificado,
  ESTADOS_APROBACION_CBLS,
  ESTADOS_VALIDACION_CBLS,
  formatBrigadaLabel,
  getInitialBaseBrigadistas,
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
import {
  MIGRATORY_BIRDS_CBLS_CATALOG,
  MIGRATORY_STATUS_BY_SCIENTIFIC_NAME,
} from '../utils/migratoryBirdsCatalog';
import { NATIONAL_SPECIES_CBLS_CATALOG } from '../utils/nationalSpeciesCatalog';
import {
  AMBITO_REGISTRO_CBLS,
  esAvistamientoOficialCBLS,
  evaluarAlertaRangoGeograficoCBLS,
  REGION_CBLS_DEFAULT,
  resolverAmbitoRegistroCBLS,
} from '../utils/biogeographicRegion';
import {
  calcularCentroAproximado1KmCBLS,
  DEFAULT_PROTECTION_RADIUS_KM,
  puedeEditarCoordenadasAvistamientoCBLS,
  puedeOcultarUbicacionCBLS,
} from '../utils/locationPrivacy';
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

function normalizeSpeciesPhotoRecord(sp: SpeciesRecord): SpeciesRecord {
  const repair = BROKEN_SPECIES_PHOTO_REPAIRS[sp.id];
  if (
    repair &&
    typeof sp.photoUrl === 'string' &&
    sp.photoUrl.toLowerCase().includes(repair.brokenMatch)
  ) {
    return {
      ...sp,
      photoUrl: repair.replacementUrl,
    };
  }
  return sp;
}

const CATALOG_CURATED_ADDITIONS: SpeciesRecord[] = [
  {
    id: 'sp-cbls-268-mimus-gilvus',
    catalogCode: 'CBLS-SP-268',
    scientificName: 'Mimus gilvus',
    commonName: 'Sinsonte tropical',
    taxon: 'Aves',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl: 'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/39877161/320',
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: true,
      dominantFreqKhz: 3.4,
      pulsePattern: 'whistle',
      notes:
        'Canto muy variado, melodioso y prolongado compuesto por frases repetidas 2 a 4 veces seguidas, combinando silbidos claros, trinos y ocasionales imitaciones vocales de otras aves; canta con frecuencia desde perchas expuestas, cables o copas bajas al amanecer y ocasionalmente en noches con luna llena. Llamado de alerta áspero tipo “chack” o “tchak”.',
    },
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    ecology: {
      chromaticsAnatomy:
        'Ave paseriforme esbelta de la familia Mimidae (longitud aprox. 23–25 cm; peso ~48–56 g). Plumaje gris cenizo uniforme en dorso, coronilla y rabadilla, con ceja blanquecina fina, brida oscura que cruza el ojo de iris amarillo pálido a ambarino y partes inferiores gris blanquecino limpio. Alas pardo negruzcas con dos barras alares blancas estrechas y cola notablemente larga, escalonada y negruzca con puntas blancas muy visibles en vuelo. Pico negruzco delgado y ligeramente curvado hacia abajo; patas largas y negruzcas. Ambos sexos son similares.',
      ethologyBehavior:
        'Diurna, muy activa, conspicua y marcadamente territorial. Habita zonas abiertas y semiabiertas, bordes de bosque, matorrales, cafetales con sombra rala, potreros arbolados, jardines y áreas periurbanas desde tierras bajas hasta ~2 000–2 300 m s. n. m., en expansión progresiva por valles intermontanos y sectores de conectividad del Corredor Biológico Los Santos. Se desplaza con carreras rápidas sobre el suelo deteniéndose con la cola levantada y desplegando brevemente las alas para espantar insectos.',
      courtshipReproduction:
        'Anida principalmente entre febrero y agosto (puede realizar dos o más nidadas por temporada). Ambos miembros de la pareja defienden vigorosamente el territorio frente a intrusos y depredadores. Construyen un nido voluminoso en forma de copa abierta con ramitas espinosas, raicillas y fibras finas en arbustos densos, cercas vivas o árboles bajos (1–5 m). La puesta típica es de 2 a 3 huevos azul verdoso pálido con motas pardo rojizas; la hembra incuba ~13–15 días y ambos padres alimentan a los pichones.',
      interIntraRelations:
        'Omnívora oportunista que consume insectos (ortópteros, escarabajos, hormigas, larvas), arañas, pequeños lagartos y una amplia variedad de frutos carnosos y bayas (Solanaceae, Melastomataceae, moras y frutales de finca). Cumple un papel ecológico relevante como controladora de artrópodos en cafetales y dispersora de semillas pioneras en bordes y áreas en regeneración del corredor biológico.',
      confirmedReferences:
        'Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical / Cornell University Press. | BirdLife International / IUCN Red List (2020). Mimus gilvus (Categoría: LC). | Cornell Lab of Ornithology — Macaulay Library (ML39877161).',
    },
    featuredNote:
      'Familia Mimidae · Ave gris esbelta de cola larga con puntas blancas y canto muy variado, presente en bordes abiertos, cafetales y zonas periurbanas del CBLS.',
    updatedAt: '2026-12-05T23:20:00.000Z',
    synced: true,
    creatorName: 'Jorge C',
  },
  {
    id: 'sp-cbls-269-ebrietas-anacreon',
    catalogCode: 'CBLS-SP-269',
    scientificName: 'Ebrietas anacreon',
    commonName: 'Mariposa saltarín',
    taxon: 'Insectos',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl:
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTOBOVme0cxb6VbVGO3ute88Kb4qtMKL7YscrXtmxE77dET0Mb6HLo8v20&s=10',
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: false,
      notes: 'No aplica (Sin canto; lepidóptero diurno silencioso).',
    },
    activityCycle: 'Diurna',
    ecology: {
      chromaticsAnatomy:
        'Mariposa diurna de la familia Hesperiidae (subfamilia Pyrginae, saltarines de alas extendidas; envergadura alar aprox. 30–36 mm). Presenta alas de color pardo oscuro a marrón chocolate con un patrón críptico de bandas transversales más oscuras, manchas difusas negruzcas y un leve brillo violáceo o grisáceo en el dorso según la incidencia de la luz. Cabeza ancha característica de los hespéridos, ojos grandes oscuros y antenas gruesas con ápice curvo en forma de gancho. Suele posarse con las alas completamente abiertas y aplanadas contra la superficie.',
      ethologyBehavior:
        'Diurna, de vuelo rápido, bajo y errático típico de los saltarines. Habita claros de bosque húmedo y premontano, bordes de senderos, quebradas sombreadas, matorrales en regeneración y cafetales diversificados desde tierras bajas hasta ~1 800 m s. n. m., incluyendo zonas de conectividad del Corredor Biológico Los Santos. Los adultos se posan con frecuencia en el envés o haz de hojas bajas, sobre suelo húmedo y en flores silvestres, mostrando comportamiento territorial al defender perchas soleadas.',
      courtshipReproduction:
        'Presenta metamorfosis completa (huevo, larva, pupa y adulto) con varias generaciones a lo largo del año en Costa Rica. Las hembras ovipositan de forma aislada sobre hojas tiernas de plantas hospederas principalmente de la familia Malpighiaceae (como especies de Stigmaphyllon, Heteropterys y Byrsonima). Las orugas construyen refugios doblando y uniendo segmentos foliares con seda, donde permanecen ocultas durante el día y se alimentan de noche antes de pupar dentro del refugio foliar.',
      interIntraRelations:
        'Los adultos se alimentan de néctar de flores de sotobosque y bordes (Asteraceae, Verbenaceae, Rubiaceae) y con frecuencia realizan «puddling» en barro húmedo, arenas de quebrada o excremento de aves para obtener sales minerales. Contribuye a la polinización local y sirve de presa para aves insectívoras, arañas y reptiles de sotobosque.',
      confirmedReferences:
        'Janzen, D. H. & Hallwachs, W. Area de Conservación Guanacaste (ACG) Caterpillar & Butterfly Inventory — Ebrietas anacreon (Hesperiidae). | Chacón, I. & Montero, J. (2007). Mariposas de Costa Rica / Butterflies and Moths of Costa Rica. Editorial INBio. | Butterflies of America / Warren, A. D. et al. Ebrietas anacreon (Staudinger, 1876).',
    },
    featuredNote:
      'Familia Hesperiidae · Saltarín pardo críptico de bordes húmedos y senderos del CBLS que reposa con las alas extendidas y visita flores y suelo húmedo.',
    updatedAt: '2026-12-05T23:48:00.000Z',
    synced: true,
    creatorName: 'Jorge C',
  },
  {
    id: 'sp-cbls-270-oreothlypis-gutturalis',
    catalogCode: 'CBLS-SP-270',
    scientificName: 'Oreothlypis gutturalis',
    commonName: 'Reinita garganta de fuego / Reinita flamígera',
    taxon: 'Aves',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl: 'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/245195141/320',
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: true,
      dominantFreqKhz: 6.2,
      pulsePattern: 'chirp',
      notes:
        'Emite un canto zumbante y fino de notas agudas descendentes o vibrantes (“bzzz-tzi-tzi-tzi” o trino eléctrico suave) y frecuentes llamados de contacto agudos y secos (“tsip”, “chit”) mientras forrajea activamente en el dosel y bandadas mixtas de altura.',
    },
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    ecology: {
      chromaticsAnatomy:
        'Reinita montana endémica de las tierras altas de Costa Rica y el oeste de Panamá perteneciente a la familia Parulidae (longitud aprox. 12 cm; peso ~9–11 g). Plumaje inconfundible: dorso, coronilla y flancos gris pizarra azulado con un parche triangular negro intenso en la espalda superior y máscara facial oscura, contrastando con una brillante garganta y pecho superior naranja fuego a escarlata llameante; abdomen blanquecino. Pico fino y puntiagudo negro; la hembra muestra un tono anaranjado ligeramente más tenue y menor extensión del parche negro dorsal.',
      ethologyBehavior:
        'Diurna, muy activa e inquieta; residente estricta de bosques nubosos montanos, robledales de Quercus, bordes de bosque de altura y subpáramo entre 2 100 y 3 400 m s. n. m. (descendiendo ocasionalmente hasta ~1 500–1 800 m en época lluviosa) en la Cordillera de Talamanca y sectores altos del Corredor Biológico Los Santos (Dota, Cerro de la Muerte y cabeceras de Tarrazú). Forrajea entre el estrato medio y el dosel revisando musgos, bromelias, líquenes y follaje terminal, y suele liderar o acompañar bandadas mixtas de altura.',
      courtshipReproduction:
        'Se reproduce entre marzo y junio (final de estación seca e inicios de lluvias). Construye un nido compacto en forma de copa con musgo, fibras vegetales y raicillas finas, bien oculto entre epífitas, musgo colgante de robles o en taludes musgosos cubiertos por helechos y vegetación densa. La puesta habitual es de 2 huevos blancos con finas motas pardas; ambos progenitores participan en la crianza y defensa territorial.',
      interIntraRelations:
        'Principalmente insectívora (orugas, escarabajos pequeños, arañas y otros artrópodos de epífitas y follaje), complementando ocasionalmente su dieta con pequeñas bayas montanas y néctar de flores de altura. Es una especie indicadora clave de la integridad del bosque nuboso y los robledales de Talamanca.',
      confirmedReferences:
        'Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical / Cornell University Press. | BirdLife International / IUCN Red List (2020). Oreothlypis gutturalis (Categoría: LC). | Cornell Lab of Ornithology — Macaulay Library (ML245195141).',
    },
    featuredNote:
      'Endémica regional de Costa Rica y oeste de Panamá (Parulidae) · Inconfundible en robledales y bosques nubosos altos de Los Santos por su garganta naranja fuego sobre plumaje gris pizarra.',
    updatedAt: '2026-12-05T23:48:00.000Z',
    synced: true,
    creatorName: 'Jorge C',
  },
  {
    id: 'sp-cbls-271-campylopterus-hemileucurus',
    catalogCode: 'CBLS-SP-271',
    scientificName: 'Campylopterus hemileucurus',
    commonName: 'Colibrí ala de sable violáceo',
    taxon: 'Aves',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl:
      'https://media.istockphoto.com/id/2247775893/es/foto/ala-de-sable-viol%C3%A1ceo.jpg?s=612x612&w=0&k=20&c=35vTOHmKmh0PY3sf45v6_mD-HOivMrpjj7-c8X_1yHE=',
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: true,
      dominantFreqKhz: 5.4,
      pulsePattern: 'chirp',
      notes:
        'Emite notas agudas, potentes y metálicas (“tzip”, “chip” o “skee”) en vuelo y durante persecuciones territoriales; en época reproductiva los machos forman asambleas vocales (leks) en el sotobosque emitiendo series repetitivas y penetrantes de chirridos agudos.',
    },
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    ecology: {
      chromaticsAnatomy:
        'Uno de los colibríes más grandes y robustos de Centroamérica, perteneciente a la familia Trochilidae (longitud aprox. 15 cm; peso ~9–12 g). Presenta notable dimorfismo sexual: el macho adulto exhibe cabeza, cuello y partes inferiores de un intenso azul violáceo iridiscente, dorso verde esmeralda oscuro y raquis ensanchados en las plumas primarias externas (característica «ala de sable»); la hembra es verde metálico arriba con partes inferiores grisáceas y garganta violeta brillante. Ambos sexos comparten un pico negro largo, grueso y marcadamente decurvado, mancha blanca postocular y cola ancha con las tres plumas externas ampliamente terminadas en blanco.',
      ethologyBehavior:
        'Diurna, vigorosa y frecuentemente territorial o de recorrido en ruta («traplining»). Habita el sotobosque y bordes de bosques húmedos premontanos y montanos bajos, quebradas boscosas, cafetales con sombra densa y plantaciones de banano/heliconias entre 400 y 2 400 m s. n. m., con presencia habitual en quebradas húmedas y laderas del Corredor Biológico Los Santos (Tarrazú, Dota y León Cortés). Realiza desplazamientos altitudinales estacionales siguiendo la floración.',
      courtshipReproduction:
        'Anida principalmente durante la estación lluviosa (de mayo a noviembre). Los machos se congregan en leks en el sotobosque para vocalizar y exhibirse; tras el apareamiento la hembra construye sola un nido en forma de copa profunda y voluminosa con musgo verde, fibras vegetales y telaraña, suspendido con frecuencia sobre arroyos o quebradas en ramas bajas. Pone 2 huevos blancos incubados durante ~19–21 días.',
      interIntraRelations:
        'Nectarívoro clave adaptado por su pico curvo y robusto a flores tubulares grandes como Heliconia, Musa, Cephaelis/Palicourea, Centropogon, Malvaviscus y Ericaceae, complementando su dieta proteica con pequeños insectos y arañas capturados al vuelo o del follaje. Cumple una función vital como polinizador de larga distancia en bosques fragmentados del corredor biológico.',
      confirmedReferences:
        'Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical / Cornell University Press. | BirdLife International / IUCN Red List (2020). Campylopterus hemileucurus (Categoría: LC).',
    },
    featuredNote:
      'Familia Trochilidae · El colibrí más grande del sotobosque húmedo de Los Santos, inconfundible por su plumaje azul violáceo iridiscente, pico largo decurvado y puntas caudales blancas.',
    updatedAt: '2026-12-05T23:48:00.000Z',
    synced: true,
    creatorName: 'Jorge C',
  },
  {
    id: 'sp-cbls-272-setophaga-pitiayumi',
    catalogCode: 'CBLS-SP-272',
    scientificName: 'Setophaga pitiayumi',
    commonName: 'Parula tropical / Reinita tropical (Tropical Parula)',
    taxon: 'Aves',
    iucn: 'LC',
    medicalAlert: false,
    curationStatus: 'Validado',
    isSample: true,
    photoUrl: 'https://cdn.download.ams.birds.cornell.edu/api/v2/asset/386925251/900',
    photoTag: 'Vista general',
    bioacoustics: {
      hasCall: true,
      dominantFreqKhz: 6.4,
      pulsePattern: 'chirp',
      notes:
        'Emite un canto zumbante, fino y ascendente terminado en una nota breve o pequeño trino seco (“zeeeee-zip” o trino eléctrico agudo), además de llamados de contacto cortos y agudos (“tsip”, “chit”) desde la copa de los árboles mientras acompaña bandadas mixtas.',
    },
    activityCycle: 'Diurna',
    estatusMigratorio: 'residente',
    ecology: {
      chromaticsAnatomy:
        'Pequeña reinita residente de la familia Parulidae (longitud aprox. 10.5–11 cm; peso ~7–8 g). Presenta partes superiores gris azulado brillante con un característico parche triangular verde oliva amarillento en el centro de la espalda y dos barras alares blancas bien definidas; garganta y pecho amarillo intenso con un matiz anaranjado o rojizo en el centro del pecho (especialmente en el macho), degradando hacia abdomen blanquecino. El macho adulto exhibe máscara negruzca en las bridas y alrededor del ojo sin anillo ocular blanco; pico fino bicolor con mandíbula inferior amarillenta.',
      ethologyBehavior:
        'Diurna, muy ágil e inquieta; residente común en el dosel y subdosel de bosques húmedos y premontanos, bosques de galería, bordes arbolados, árboles cubiertos de epífitas y cafetales sombreados desde tierras bajas hasta ~2 000–2 200 m s. n. m. en las estribaciones y valles del Corredor Biológico Los Santos (Tarrazú, Dota y León Cortés). Forrajea activamente entre ramas finas, follaje terminal y epífitas, colgándose ágilmente de las hojas y participando con frecuencia en bandadas mixtas.',
      courtshipReproduction:
        'Se reproduce principalmente entre marzo y julio (fin de la estación seca e inicios de la lluviosa). Construye un nido globular o en bolsa colgante con entrada lateral, tejido con musgos, líquenes colgantes (barba de viejo / epífitas), fibras vegetales y telaraña, suspendido a mediana o gran altura en ramas frondosas (3–15 m). La puesta típica es de 2 huevos blancos con finas motas pardo rojizas; ambos progenitores cuidan a los pichones.',
      interIntraRelations:
        'Principalmente insectívora, especializada en capturar orugas, pequeños escarabajos, cigarras diminutas, arañas y otros artrópodos del dosel y epífitas, complementando ocasionalmente su dieta con bayas diminutas y néctar. Actúa como controladora natural de insectos fitófagos en copas de árboles de sombra y fragmentos boscosos del corredor.',
      confirmedReferences:
        'Stiles, F. G. & Skutch, A. F. (1989). A Guide to the Birds of Costa Rica. Cornell University Press. | Garrigues, R. & Dean, R. (2014). The Birds of Costa Rica: A Field Guide (2nd ed.). Zona Tropical / Cornell University Press. | BirdLife International / IUCN Red List (2020). Setophaga pitiayumi (Categoría: LC). | Cornell Lab of Ornithology — Macaulay Library (ML386925251).',
    },
    featuredNote:
      'Familia Parulidae · Pequeña reinita de dosel gris azulada con espalda verde oliva, dos barras alares blancas y pecho amarillo anaranjado, habitual en bosques húmedos y cafetales sombreados del CBLS.',
    updatedAt: '2026-12-05T23:52:00.000Z',
    synced: true,
    creatorName: 'Jorge C',
  },
];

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
        byId.set(sp.id, { ...sp, synced: false });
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
        !deletedSpeciesIds.has(si.speciesId) &&
        !deletedSightingIds.has(si.id)
      ) {
        byId.set(si.id, { ...si, synced: false });
      }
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
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [cloudConnected, setCloudConnected] = useState<boolean>(false);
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

  const offlineAutonomousRef = useRef(offlineAutonomousMode);
  offlineAutonomousRef.current = offlineAutonomousMode;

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
        const mergedSp = mergePendingSpecies(spList, queued).map(
          normalizeSpeciesPhotoRecord,
        );
        const mergedSi = mergePendingSightings(cleanSi, queued);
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

  // Force-fetch live species, sightings & brigadistas directly from Firestore server
  // so iOS Safari PWAs never stay pinned to an older persistentLocalCache snapshot
  // and brigadista approvals synchronize immediately across all devices.
  const refreshCatalogFromServer = useCallback(
    async (force = false): Promise<{ speciesCount: number; sightingsCount: number; brigadistasCount: number } | null> => {
      if (offlineAutonomousRef.current || !navigator.onLine) return null;
      const now = Date.now();
      if (!force && now - lastServerCatalogSyncRef.current < 25_000) {
        return null;
      }
      lastServerCatalogSyncRef.current = now;

      try {
        await enableNetwork(db).catch(() => undefined);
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
        const mergedSi = mergePendingSightings(cloudSightings, outboxRef.current);
        const mergedBr = mergePendingBrigadistas(cloudBrigadistas, outboxRef.current);

        setSpecies(mergedSp);
        setSightings(mergedSi);
        setBrigadistas(mergedBr);
        brigadistasRef.current = mergedBr;
        setCloudConnected(true);
        setStorageError((prev) =>
          prev && prev.includes('Error de lectura en tiempo real') ? null : prev,
        );
        setLastSavedIso(new Date().toISOString());
        syncIdbMirror({ species: mergedSp, sightings: mergedSi });
        void idbReplaceBrigadistas(mergedBr).catch(() => undefined);

        return {
          speciesCount: mergedSp.length,
          sightingsCount: mergedSi.length,
          brigadistasCount: mergedBr.length,
        };
      } catch (err) {
        console.warn('No se pudo refrescar el catálogo desde el servidor:', err);
        return null;
      }
    },
    [syncIdbMirror],
  );

  // One-time idempotent repair of broken/403 species photo URLs + deduplicated curated additions
  const runCloudCatalogMaintenance = useCallback(
    async (rawCloudSpecies: SpeciesRecord[]) => {
      if (catalogMaintenanceRanRef.current || !navigator.onLine || offlineAutonomousRef.current) {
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

        // 2. Backfill `estatusMigratorio` and `regionBiogeografica` on pre-existing species without altering prior fields
        const toBackfill: Array<{
          id: string;
          patch: Record<string, string>;
        }> = [];
        for (const sp of rawCloudSpecies) {
          const patch: Record<string, string> = {};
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

        // 3. Insert curated + migratory + national catalog additions strictly deduplicated
        const SCIENTIFIC_SYNONYM_ALIASES: Record<string, string> = {
          'boa imperato': 'boa imperator',
          'mazama temama': 'mazama americana',
        };
        const canonicalSciKey = (raw: string): string => {
          const key = normalizeSpeciesNameKey(raw);
          return SCIENTIFIC_SYNONYM_ALIASES[key] || key;
        };

        const existingSci = new Set(
          rawCloudSpecies.map((s) => canonicalSciKey(s.scientificName)),
        );
        const existingFullCom = new Set(
          rawCloudSpecies.map((s) => normalizeSpeciesNameKey(s.commonName)).filter(Boolean),
        );
        const existingComParts = new Set<string>();
        for (const s of rawCloudSpecies) {
          const full = normalizeSpeciesNameKey(s.commonName);
          if (full) existingComParts.add(full);
          for (const part of String(s.commonName || '').split('/')) {
            const p = normalizeSpeciesNameKey(part);
            if (p) existingComParts.add(p);
          }
        }
        const existingIds = new Set(rawCloudSpecies.map((s) => s.id));

        const localAdditions = [
          ...CATALOG_CURATED_ADDITIONS,
          ...MIGRATORY_BIRDS_CBLS_CATALOG,
        ];
        const toInsert: SpeciesRecord[] = [];
        for (const candidate of localAdditions) {
          const sciKey = canonicalSciKey(candidate.scientificName);
          const comKey = normalizeSpeciesNameKey(candidate.commonName);
          const comParts = String(candidate.commonName || '')
            .split('/')
            .map((p) => normalizeSpeciesNameKey(p))
            .filter(Boolean);
          const dupByCommon =
            existingComParts.has(comKey) || comParts.some((p) => existingComParts.has(p));
          if (
            existingIds.has(candidate.id) ||
            existingSci.has(sciKey) ||
            dupByCommon
          ) {
            continue;
          }
          existingIds.add(candidate.id);
          existingSci.add(sciKey);
          existingFullCom.add(comKey);
          existingComParts.add(comKey);
          toInsert.push(
            toFirestoreSpeciesPayload({ ...candidate, updatedAt: nowIso }, nowIso),
          );
        }

        // National catalog additions: deduplicate by id, canonical scientificName, and exact full commonName
        for (const candidate of NATIONAL_SPECIES_CBLS_CATALOG) {
          const sciKey = canonicalSciKey(candidate.scientificName);
          const comKey = normalizeSpeciesNameKey(candidate.commonName);
          if (
            existingIds.has(candidate.id) ||
            existingSci.has(sciKey) ||
            existingFullCom.has(comKey)
          ) {
            continue;
          }
          existingIds.add(candidate.id);
          existingSci.add(sciKey);
          existingFullCom.add(comKey);
          toInsert.push(
            toFirestoreSpeciesPayload({ ...candidate, updatedAt: nowIso }, nowIso),
          );
        }

        for (let i = 0; i < toInsert.length; i += 40) {
          const chunk = toInsert.slice(i, i + 40);
          const batch = writeBatch(db);
          for (const cleanCandidate of chunk) {
            batch.set(doc(db, 'species', cleanCandidate.id), cleanCandidate);
          }
          await batch.commit().catch(async () => {
            for (const cleanCandidate of chunk) {
              await setDoc(doc(db, 'species', cleanCandidate.id), cleanCandidate).catch((err) => {
                console.warn(
                  'No se pudo insertar especie curada en Firestore:',
                  cleanCandidate.id,
                  err,
                );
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

      if (offlineAutonomousRef.current || !navigator.onLine) {
        return emptySummary;
      }

      if (syncInFlightRef.current) {
        return syncInFlightRef.current;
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
          return emptySummary;
        }

        setIsAutoSyncing(true);
        let syncedRecords = 0;
        let failedRecords = 0;
        let syncedMedia = 0;
        let failedMedia = 0;
        let firstErrorCode: string | undefined;
        let firstErrorMessage: string | undefined;
        const attemptedMediaIds = new Set<string>();

        const recordError = (code?: string, message?: string) => {
          if (!firstErrorMessage && message) {
            firstErrorCode = code || 'sync-error';
            firstErrorMessage = message;
          }
        };

        try {
          await enableNetwork(db).catch(() => undefined);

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
                syncedRecords += 1;
              } else if (item.kind === 'sighting_create' || item.kind === 'sighting_update') {
                const rawSi = item.payload as SightingEntry;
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
                await setDoc(doc(db, 'sightings', cleanSi.id), cleanSi);
                if (syncedPhotoViaFirestoreId) {
                  await idbUpdateMediaUploadedUrl(
                    syncedPhotoViaFirestoreId,
                    'firestore:fotoTemporal',
                  ).catch(() => undefined);
                }
                await idbSaveSighting({ ...cleanSi, synced: true });
                await idbRemoveOutboxItem(item.id);
                syncedRecords += 1;
              } else if (item.kind === 'sighting_delete') {
                const target = item.payload as { sightingId: string };
                await deleteDoc(doc(db, 'sightings', target.sightingId));
                await idbRemoveOutboxItem(item.id);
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
                syncedRecords += 1;
              }
            } catch (err) {
              const formatted = formatFirebaseSyncError(err);
              console.warn('Reintento pendiente para item offline:', item.id, formatted);
              failedRecords += 1;
              recordError(formatted.code, formatted.message);
              await idbUpdateOutboxItem({
                ...item,
                retries: (item.retries || 0) + 1,
                lastError: formatted.message,
              }).catch(() => undefined);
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
              }
            }
          }

          const remainingOutbox = await idbGetAllOutboxItems();
          outboxRef.current = remainingOutbox;
          setOutboxItems(remainingOutbox);
          await refreshMediaStats();

          const totalSynced = syncedRecords + syncedMedia;
          if (totalSynced > 0) {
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

          if (!options?.silentIfEmpty) {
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
        }
      })();

      syncInFlightRef.current = task;
      return task;
    },
    [refreshMediaStats, uploadSingleMediaWithTracking],
  );

  // One-time upload of pre-existing local IndexedDB species (admin) + enable IDB mirror on all devices
  const migrateLegacyLocalRecordsIfNeeded = useCallback(
    async (cloudSpeciesList: SpeciesRecord[]) => {
      if (migrationRanRef.current) return;
      if (localStorage.getItem(CLOUD_MIGRATED_KEY) === '1') {
        migrationRanRef.current = true;
        idbMirrorReadyRef.current = true;
        return;
      }

      const session = userSessionRef.current;
      if (!session?.isAdmin) {
        idbMirrorReadyRef.current = true;
        void idbReplaceAll(latestDataRef.current).catch(() => undefined);
        return;
      }
      migrationRanRef.current = true;

      try {
        const legacy = initialIdbPromiseRef.current
          ? await initialIdbPromiseRef.current
          : { species: await idbGetAllSpecies(), sightings: await idbGetAllSightings() };
        const localSp = legacy.species;
        const localSi = legacy.sightings;

        const cloudIds = new Set(cloudSpeciesList.map((s) => s.id));
        const missingLocalSpecies = localSp.filter(
          (sp) => sp.scientificName?.trim() && sp.commonName?.trim() && !cloudIds.has(sp.id),
        );

        if (missingLocalSpecies.length > 0) {
          const nowIso = new Date().toISOString();
          for (const sp of missingLocalSpecies) {
            const cleanSp = toFirestoreSpeciesPayload(
              { ...sp, creatorName: sp.creatorName || session.observerName },
              nowIso,
            );
            await setDoc(doc(db, 'species', cleanSp.id), cleanSp);
          }

          const validSpeciesIds = new Set([
            ...cloudIds,
            ...missingLocalSpecies.map((s) => sanitizeFirestoreId(s.id, 'sp')),
          ]);
          const cleanLocalSightings = localSi.filter(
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

          setStatusMessage(
            `Se sincronizaron ${missingLocalSpecies.length} especie(s) locales con la nube para todos tus dispositivos.`,
          );
        }

        localStorage.setItem(CLOUD_MIGRATED_KEY, '1');
        idbMirrorReadyRef.current = true;
        void idbReplaceAll(latestDataRef.current).catch(() => undefined);
      } catch (err) {
        console.error('Error al migrar registros locales a la nube:', err);
      }
    },
    [],
  );

  // Real-time Firestore subscriptions + automatic reconnection sync listeners
  useEffect(() => {
    void reloadFromIdb().then(() => {
      if (navigator.onLine && !offlineAutonomousRef.current) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
        void refreshCatalogFromServer(true);
      }
    });

    const onOnline = () => {
      setBrowserOnline(true);
      if (!offlineAutonomousRef.current) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
        void refreshCatalogFromServer(true);
      }
    };
    const onOffline = () => {
      setBrowserOnline(false);
      setCloudConnected(false);
    };
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        !offlineAutonomousRef.current
      ) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
        void refreshCatalogFromServer(false);
      }
    };

    const onPageShow = () => {
      if (navigator.onLine && !offlineAutonomousRef.current) {
        void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
        void refreshCatalogFromServer(true);
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibilityChange);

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

    let disposed = false;
    const retryTimers: number[] = [];
    const activeUnsubs = new Set<() => void>();
    const reconnectHooks: Array<() => void> = [];

    const subscribeResilient = (
      attach: (onError: (error: unknown) => void, onHealthy: () => void) => () => void,
      options?: {
        label: string;
        onPermanentError?: (error: unknown) => void;
      },
    ) => {
      let currentUnsub: (() => void) | null = null;
      let attempts = 0;
      let isDetached = false;

      const clearCurrent = () => {
        if (currentUnsub) {
          activeUnsubs.delete(currentUnsub);
          try {
            currentUnsub();
          } catch {
            // ignore
          }
          currentUnsub = null;
        }
      };

      const connect = () => {
        if (disposed) return;
        clearCurrent();
        isDetached = false;
        const unsub = attach(
          (error) => {
            if (disposed) return;
            clearCurrent();
            isDetached = true;
            const formatted = formatFirebaseSyncError(error);
            const isQuotaOrPerm =
              formatted.code === 'permission-denied' ||
              formatted.code === 'resource-exhausted' ||
              formatted.message.includes('Quota exceeded');

            if (isQuotaOrPerm || attempts >= 4) {
              options?.onPermanentError?.(error);
              return;
            }
            attempts += 1;
            const delayMs = Math.min(12_000, 1500 * Math.pow(2, attempts - 1));
            const timer = window.setTimeout(() => {
              if (!disposed && !offlineAutonomousRef.current) {
                connect();
              }
            }, delayMs);
            retryTimers.push(timer);
          },
          () => {
            attempts = 0;
          },
        );
        currentUnsub = unsub;
        activeUnsubs.add(unsub);
      };

      connect();
      reconnectHooks.push(() => {
        if (isDetached && !disposed && !offlineAutonomousRef.current) {
          attempts = 0;
          connect();
        }
      });
    };

    const onReconnectListeners = () => {
      if (navigator.onLine && !offlineAutonomousRef.current) {
        reconnectHooks.forEach((fn) => fn());
      }
    };
    window.addEventListener('online', onReconnectListeners);
    document.addEventListener('visibilitychange', onReconnectListeners);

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
          try {
            handleFirestoreError(error, OperationType.LIST, 'species');
          } catch (err) {
            const formatted = formatFirebaseSyncError(error);
            setStorageError(
              err instanceof Error && err.message.includes('Quota exceeded')
                ? 'Cuota diaria de Firestore alcanzada. Intenta de nuevo mañana.'
                : `Error de lectura en tiempo real de especies (${formatted.code}).`,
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
              setStorageError((prev) =>
                prev && prev.includes('Error de lectura en tiempo real de avistamientos')
                  ? null
                  : prev,
              );
            }

            const merged = mergePendingSightings(items, outboxRef.current);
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
            onHealthy();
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
            onHealthy();
            const items = snapshot.docs.map((d) => d.data() as SyncBatchLog);
            setSyncLogs(items);
            syncIdbMirror({ syncLogs: items });
          },
          onError,
        ),
      {
        label: 'synclogs',
        onPermanentError: (error) => {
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
            onHealthy();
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
            onHealthy();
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
      retryTimers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onReconnectListeners);
      document.removeEventListener('visibilitychange', onReconnectListeners);
      activeUnsubs.forEach((u) => {
        try {
          u();
        } catch {
          // ignore
        }
      });
      activeUnsubs.clear();
    };
  }, [
    reloadFromIdb,
    syncIdbMirror,
    migrateLegacyLocalRecordsIfNeeded,
    runCloudCatalogMaintenance,
    syncOfflineOutboxToFirebase,
    refreshCatalogFromServer,
    refreshMediaStats,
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
        await setDoc(doc(db, 'changelogs', entry.id), entry);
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
    ): Promise<{ ok: boolean; error?: string }> => {
      const session = userSessionRef.current;
      const permisosActor = obtenerPermisosUsuarioCBLS(session);
      if (
        permisosActor.rol !== ROLES_CBLS.ADMIN &&
        permisosActor.rol !== ROLES_CBLS.COORDINADOR
      ) {
        return {
          ok: false,
          error:
            'Solo el Administrador (Jorge C) o un Coordinador puede eliminar personas.',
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
    () => sightings.filter((s) => !esAvistamientoVerificado(s)).length,
    [sightings],
  );

  const pendingSyncCount = useMemo(() => {
    const unsyncedLocal =
      species.filter((s) => !s.synced).length + sightings.filter((o) => !o.synced).length;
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
    const next = !offlineAutonomousMode;
    setOfflineAutonomousMode(next);
    offlineAutonomousRef.current = next;
    try {
      if (next) {
        await disableNetwork(db);
        setCloudConnected(false);
        setStatusMessage(
          'Modo Campo Autónomo activado: Todo se guarda en IndexedDB local sin consumir red.',
        );
      } else {
        await enableNetwork(db);
        setStatusMessage(
          'Enlace en la nube reactivado: sincronizando registros pendientes con Firebase...',
        );
        if (navigator.onLine) {
          void syncOfflineOutboxToFirebase({ silentIfEmpty: true });
        }
      }
    } catch (err) {
      console.error('Error al cambiar estado de red Firestore:', err);
    }
  }, [offlineAutonomousMode, syncOfflineOutboxToFirebase]);

  // Upsert sample species (offline-safe IndexedDB + Cloud Firestore auto-sync)
  const upsertSpecies = useCallback(
    async (record: SpeciesRecord, overrideAdminCode?: string): Promise<boolean> => {
      const exists = species.some((s) => s.id === record.id);
      const accionRequerida = exists ? 'editar_especie' : 'agregar_especie';

      let actorAutorizado = userSession?.observerName || 'Administrador';
      const permisosSesion = obtenerPermisosUsuarioCBLS(userSession);
      const sesionAutorizada = exists
        ? permisosSesion.puedeEditarEspecies
        : permisosSesion.puedeAgregarEspecies;

      if (!sesionAutorizada) {
        const pinCheck = verificarPinAutorizadoEspeciesCBLS(
          overrideAdminCode || userSession?.observerCode || '',
          brigadistasRef.current,
          accionRequerida,
        );
        if (!pinCheck.ok) {
          setStorageError(
            'Acceso restringido: solo el Administrador (Jorge C) o Coordinador (ErikS) pueden agregar o editar especies.',
          );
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
              : 'No tienes permiso para guardar especies.',
          );
          return false;
        }
      }

      const nowIso = new Date().toISOString();
      const { creatorCode: _omitCreatorCode, ...restRecord } = record;
      void _omitCreatorCode;

      const cleanPayload = toFirestoreSpeciesPayload(
        {
          ...restRecord,
          isSample: true,
          creatorName: restRecord.creatorName || actorAutorizado,
          updatedAt: nowIso,
        },
        nowIso,
      );

      // Save immediately in IndexedDB + UI state (instantaneous even in zero-signal mountains)
      const isOfflineNow = effectiveOffline || !navigator.onLine;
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

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-sp-${localRecord.id}`,
          kind: 'species_upsert',
          entityId: localRecord.id,
          payload: localRecord,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          exists ? 'Editó especie' : 'Creó especie',
          `${localRecord.commonName} (${localRecord.catalogCode})`,
          'Guardado offline en IndexedDB',
        );
        setStorageError(null);
        setStatusMessage(
          `Especie guardada offline en el dispositivo: ${localRecord.commonName}. Se sincronizará con Firebase al recuperar señal.`,
        );
        return true;
      }

      try {
        await setDoc(doc(db, 'species', cleanPayload.id), cleanPayload);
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
        return true;
      } catch (err) {
        console.warn('Guardando especie en cola offline tras fallo de red:', err);
        await enqueueOutbox({
          id: `outbox-sp-${localRecord.id}`,
          kind: 'species_upsert',
          entityId: localRecord.id,
          payload: { ...localRecord, synced: false },
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          exists ? 'Editó especie' : 'Creó especie',
          `${localRecord.commonName} (${localRecord.catalogCode})`,
          'En cola de sincronización local',
        );
        setStatusMessage(
          `Sin enlace estable: ${localRecord.commonName} quedó resguardada localmente y se subirá automáticamente al reconectar.`,
        );
        return true;
      }
    },
    [species, userSession, effectiveOffline, enqueueOutbox, appendCloudChangeLog],
  );

  // Delete Species + its sightings (requires verified Admin or Coordinador personal PIN)
  const deleteSpecies = useCallback(
    async (speciesId: string, overrideAdminCode?: string): Promise<boolean> => {
      const pinCheck = verificarPinAutorizadoEspeciesCBLS(
        overrideAdminCode,
        brigadistasRef.current,
        'borrar_especie',
      );
      if (!pinCheck.ok) {
        setStorageError(
          'Código de seguridad inválido. Solo el Administrador (Jorge C) o Coordinador (ErikS) pueden eliminar fichas de especies.',
        );
        return false;
      }

      const actorName = pinCheck.actorName || userSession?.observerName || 'Jorge C';
      const targetSp = species.find((s) => s.id === speciesId);
      const targetLabel = targetSp
        ? `${targetSp.commonName} (${targetSp.catalogCode})`
        : speciesId;
      const relatedSightings = sightings.filter((s) => s.speciesId === speciesId);

      // Delete immediately from IndexedDB + UI state
      await idbDeleteSpecies(speciesId).catch(() => undefined);
      void refreshMediaStats();
      setSpecies((prev) => prev.filter((s) => s.id !== speciesId));
      setSightings((prev) => prev.filter((s) => s.speciesId !== speciesId));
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
        setStatusMessage('Especie eliminada localmente. Se actualizará en la nube al reconectar.');
        return true;
      }

      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'species', speciesId));
        relatedSightings.forEach((si) => {
          batch.delete(doc(db, 'sightings', si.id));
        });
        await batch.commit();

        await appendCloudChangeLog('Eliminó especie', targetLabel, undefined, actorName);
        setLastSavedIso(new Date().toISOString());
        setStatusMessage('Especie eliminada en tiempo real en todos los dispositivos.');
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `species/${speciesId}`);
        } catch {
          setStorageError('No se pudo eliminar la especie de la base en la nube.');
        }
        return false;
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

      const resolvedRolObservador =
        cleanEntry.rolObservador ||
        (activeSession &&
        normalizeBrigadistaKey(activeSession.observerName) ===
          normalizeBrigadistaKey(cleanEntry.observer)
          ? activeSession.rol
          : undefined) ||
        resolveRolForObserver(cleanEntry.observer, brigadistasRef.current);

      const resolvedBrigada =
        resolvedRolObservador === ROLES_CBLS.ALIADO
          ? ALIADO_COMUNITARIO_LABEL
          : cleanEntry.brigadaUsuario ||
            activeSession?.brigada ||
            resolveBrigadaForObserver(cleanEntry.observer, brigadistasRef.current);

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

      // Save sighting immediately in IndexedDB & React state
      const localEntry: SightingEntry = {
        ...basePayload,
        especieId: isPorIdentificar ? null : basePayload.speciesId,
        synced: !isOfflineNow,
      };
      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) => [localEntry, ...prev]);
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

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-${localEntry.id}`,
          kind: 'sighting_create',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          'Registró avistamiento',
          targetSpeciesLabel,
          logDetails,
          localEntry.observer,
        );
        setStatusMessage(
          `Guardado 100% offline en IndexedDB (${localEntry.observer}${
            localEntry.localMediaSummary ? ` · ${localEntry.localMediaSummary}` : ''
          }). Se subirá automáticamente a Firebase al volver a tener internet.`,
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

        await setDoc(doc(db, 'sightings', cloudPayload.id), cloudPayload);
        if (syncedPhotoViaFirestoreId || (localPhotoId && cloudPayload.fotoTemporal)) {
          await idbUpdateMediaUploadedUrl(
            syncedPhotoViaFirestoreId || localPhotoId!,
            'firestore:fotoTemporal',
          ).catch(() => undefined);
        }
        await refreshMediaStats();
        await idbSaveSighting({ ...cloudPayload, synced: true }).catch(() => undefined);
        if (mediaErrorNote) {
          setStorageError(
            `Avistamiento guardado en la nube, pero un archivo multimedia quedó pendiente en IndexedDB: ${mediaErrorNote}`,
          );
        }

        await appendCloudChangeLog(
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
    ],
  );

  // Edit existing field sighting (strictly restricted to authorized personal admin code)
  const updateSighting = useCallback(
    async (
      sightingId: string,
      updates: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
      mediaInput?: SightingMediaInput,
      overrideAdminCode?: string,
    ): Promise<boolean> => {
      const authCode = overrideAdminCode || userSession?.observerCode || '';
      const authCheck = validateAccessCode(authCode);
      if (!authCheck.isAdmin) {
        setStorageError(
          'Solo el código personal de administrador autorizado puede editar avistamientos.',
        );
        return false;
      }

      const existing = sightings.find((s) => s.id === sightingId);
      if (!existing) {
        setStorageError('No se encontró el avistamiento seleccionado.');
        return false;
      }

      const nowIso = new Date().toISOString();
      const { observerCode: _omitObserverCode, ...cleanUpdates } = updates;
      void _omitObserverCode;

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
          const spHint = species.find((s) => s.id === cleanUpdates.speciesId)?.commonName;
          nextFotoNombreArchivo = generarNombreFotoTemporalCBLS(
            mediaInput.photoFile.name,
            spHint || existing.nombreComun || 'hallazgo',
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
      const updatedSpecies = esAvistamientoPorIdentificar(mergedSightingCandidate)
        ? undefined
        : species.find((s) => s.id === mergedSightingCandidate.speciesId);
      const updateRangeAlert = evaluarAlertaRangoGeograficoCBLS({
        species: updatedSpecies,
        regionBiogeografica:
          cleanUpdates.regionBiogeografica ?? updatedSpecies?.regionBiogeografica,
        ambitoRegistro: resolvedUpdateAmbito,
        enCbls: resolvedUpdateEnCbls,
        canton: mergedSightingCandidate.canton,
        brigadaUsuario: mergedSightingCandidate.brigadaUsuario,
        latitude: mergedLat,
        longitude: mergedLng,
      });

      const basePayload = toFirestoreSightingPayload({
        ...existing,
        ...cleanUpdates,
        id: existing.id,
        occurrenceId: existing.occurrenceId,
        createdAt: existing.createdAt,
        latitude: mergedLat,
        longitude: mergedLng,
        ambitoRegistro: resolvedUpdateAmbito,
        enCbls: resolvedUpdateEnCbls,
        regionBiogeografica: updateRangeAlert.regionEspecie,
        alertaRangoGeografico: updateRangeAlert.fueraDeRangoCbls,
        revisionPrioritaria: updateRangeAlert.fueraDeRangoCbls
          ? true
          : Boolean(cleanUpdates.revisionPrioritaria ?? false),
        requiereCuraduria:
          updateRangeAlert.fueraDeRangoCbls ||
          Boolean(cleanUpdates.requiereCuraduria ?? existing.requiereCuraduria),
        idCertainty: updateRangeAlert.fueraDeRangoCbls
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
        fotoTemporal: nextFotoTemporal,
        fotoNombreArchivo: nextFotoNombreArchivo,
        localPhotoId: nextLocalPhotoId,
        localVideoId: nextLocalVideoId,
        localAudioId: nextLocalAudioId,
        localMediaSummary:
          summaryParts.length > 0 ? summaryParts.join(' + ') : undefined,
        synced: true,
      });

      const sp = species.find((s) => s.id === basePayload.speciesId);
      const isOfflineNow = effectiveOffline || !navigator.onLine;
      const localEntry: SightingEntry = {
        ...basePayload,
        synced: !isOfflineNow,
      };

      await idbSaveSighting(localEntry).catch(() => undefined);
      setSightings((prev) =>
        prev.map((s) => (s.id === localEntry.id ? localEntry : s)),
      );
      setLastSavedIso(nowIso);
      setStorageError(null);

      const logDetails = `${localEntry.individualCount} ind. · ${localEntry.observationMethod || 'En persona'} · ${localEntry.locality}`;

      if (isOfflineNow) {
        await enqueueOutbox({
          id: `outbox-si-upd-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: localEntry,
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          'Editó avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          authCheck.assignedName || userSession?.observerName,
        );
        setStatusMessage(
          `Avistamiento editado offline. Se sincronizará con Firebase al recuperar señal.`,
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

        await setDoc(doc(db, 'sightings', cloudPayload.id), cloudPayload);
        if (syncedPhotoViaFirestoreId || (nextLocalPhotoId && cloudPayload.fotoTemporal)) {
          await idbUpdateMediaUploadedUrl(
            syncedPhotoViaFirestoreId || nextLocalPhotoId!,
            'firestore:fotoTemporal',
          ).catch(() => undefined);
        }
        await refreshMediaStats();
        await idbSaveSighting({ ...cloudPayload, synced: true }).catch(() => undefined);
        if (mediaErrorNote) {
          setStorageError(
            `Avistamiento actualizado en la nube, pero un archivo multimedia quedó pendiente: ${mediaErrorNote}`,
          );
        }

        await appendCloudChangeLog(
          'Editó avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          authCheck.assignedName || userSession?.observerName,
        );

        setStatusMessage(
          `Avistamiento actualizado y sincronizado en tiempo real (${cloudPayload.individualCount} ind. · ${cloudPayload.locality}).`,
        );
        return true;
      } catch (err) {
        console.warn('Edición de avistamiento encolada offline tras fallo de red:', err);
        await enqueueOutbox({
          id: `outbox-si-upd-${localEntry.id}`,
          kind: 'sighting_update',
          entityId: localEntry.id,
          payload: { ...localEntry, synced: false },
          createdAt: nowIso,
          retries: 0,
        });
        await appendCloudChangeLog(
          'Editó avistamiento',
          sp ? `${sp.commonName} (${sp.catalogCode})` : existing.occurrenceId,
          logDetails,
          authCheck.assignedName || userSession?.observerName,
        );
        setStatusMessage(
          `Conexión inestable: cambios del avistamiento guardados localmente para sincronización automática.`,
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

  // Delete field sighting (strictly restricted to Jorge C or ErikS with their own personal code, before or after approval)
  const deleteSighting = useCallback(
    async (sightingId: string, overridePin?: string): Promise<boolean> => {
      const authCheck = verificarCodigoPropioEliminacionAvistamientoCBLS(
        overridePin,
        userSessionRef.current,
        brigadistasRef.current,
      );
      if (!authCheck.ok) {
        setStorageError(
          authCheck.error ||
            'Código de seguridad inválido. Solo Jorge C (Administrador) y ErikS (Coordinador General) pueden eliminar avistamientos con su propio código.',
        );
        return false;
      }

      const target = sightings.find((s) => s.id === sightingId);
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

      await idbDeleteSighting(sightingId).catch(() => undefined);
      await idbDeleteMediaBySighting(sightingId).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-${sightingId}`).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-upd-${sightingId}`).catch(() => undefined);
      await idbRemoveOutboxItem(`outbox-si-val-${sightingId}`).catch(() => undefined);

      const remainingQueue = await idbGetAllOutboxItems().catch(() => outboxRef.current);
      outboxRef.current = remainingQueue;
      setOutboxItems(remainingQueue);

      void refreshMediaStats();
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

    setStorageError(null);

    try {
      await enableNetwork(db);
    } catch (netErr) {
      const formatted = formatFirebaseSyncError(netErr);
      setStorageError(`No se pudo reconectar la red de Firebase: ${formatted.message}`);
      return;
    }

    const report = await syncOfflineOutboxToFirebase({ silentIfEmpty: true });
    const serverCounts = await refreshCatalogFromServer(true);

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
      const formatted = formatFirebaseSyncError(logErr);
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
        if (!authCheck.isAdmin) {
          setStatusMessage('Solo un administrador autorizado puede importar respaldos.');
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
    }),
    [checksum, species, sightings, syncLogs, changeLogs],
  );

  const validateSighting = useCallback(
    async (
      sightingId: string,
      input: {
        especieIdConfirmada?: string | null;
        notaCurador?: string;
        ocultarUbicacion?: boolean;
        radioProteccionKm?: number;
        estatusMigratorio?: EstatusMigratorioCBLS;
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

      const payload = toFirestoreSightingPayload({
        ...validated,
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
      setSightings((prev) =>
        prev.map((item) => (item.id === sightingId ? localEntry : item)),
      );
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
          'Validación guardada localmente y encolada para sincronizar con Firebase.',
        );
        console.warn('Validación encolada offline:', err);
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
        canton?: SightingCanton;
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
      const resolvedCanton = input.canton ?? existing.canton;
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
      return updateSightingCoordinates(sightingId, {
        latitude: existing.latitude,
        longitude: existing.longitude,
        elevationM: existing.elevationM,
        holdridgeZone: existing.holdridgeZone,
        locality: existing.locality,
        canton: existing.canton,
        ocultarUbicacion: ocultar,
        radioProteccionKm,
      });
    },
    [sightings, updateSightingCoordinates],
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
    updateSightingCoordinates,
    toggleSightingLocationPrivacy,
    offlineAutonomousMode,
    effectiveOffline,
    wsConnected,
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
    reloadFromIdb,
  };
}
