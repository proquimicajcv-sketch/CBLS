export type TaxonGroup =
  | 'Aves'
  | 'Anfibios'
  | 'Reptiles'
  | 'Mamíferos'
  | 'Plantas'
  | 'Hongos'
  | 'Insectos'
  | 'Arácnidos'
  | 'Crustáceos'
  | 'Moluscos';

export type HoldridgeZoneId =
  | 'bmh-P'
  | 'bmh-MB'
  | 'bp-MB'
  | 'bp-M'
  | 'pp-SA';

export type IucnCategory = 'LC' | 'NT' | 'VU' | 'EN' | 'CR';

export type CurationStatus = 'Validado' | 'En revisión' | 'Borrador local';

export type EstatusMigratorioCBLS =
  | 'residente'
  | 'migratoria_boreal'
  | 'de_paso'
  | 'por_confirmar';

export type PhotoTag =
  | 'Vista general'
  | 'Ojo'
  | 'Flanco'
  | 'Dorso'
  | 'Puesta'
  | 'Hembra'
  | 'Macho'
  | 'Floración / Fruto'
  | 'Hoja / Follaje'
  | 'Corteza / Tallo'
  | 'Detalle floral'
  | 'Cápsula / Esporofito'
  | 'Cuerpo fructífero'
  | 'Láminas / Poros'
  | 'Sustrato / Madera';

export interface HoldridgeZoneInfo {
  id: HoldridgeZoneId;
  name: string;
  shortName: string;
  minElevation: number;
  maxElevation: number;
  meanTempC: string;
  annualRainMm: string;
  representativeSector: string;
}

export interface BioacousticData {
  hasCall: boolean;
  audioUrl?: string; // Media URL for audio recording/call
  dominantFreqKhz?: number;
  pulsePattern?: 'flute' | 'pulse' | 'whistle' | 'chirp';
  notes: string;
}

export interface EcologyFields {
  chromaticsAnatomy: string;
  ethologyBehavior: string;
  courtshipReproduction: string;
  interIntraRelations: string;
  confirmedReferences: string;
}

export type ActivityCycleOption =
  | 'Diurna'
  | 'Nocturna'
  | 'Crepuscular'
  | 'Crepuscular/Nocturna'
  | 'Diurno/nocturno'
  | 'Permanente (Flora)'
  | 'Permanente (Fungi/Liquen)'
  | 'Floración'
  | 'Fructificación'
  | 'Vegetativa'
  | 'Con esporofitos'
  | 'Floración y brotes';

export type RegionBiogeograficaCBLS =
  | 'CBLS / Montano'
  | 'Caribe / Llanuras del Norte'
  | 'Pacífico Seco'
  | 'Pacífico Sur / Osa'
  | 'Tierras Bajas (Ambas Vertientes)'
  | 'Dulceacuícola'
  | 'Marino / Costero';

export type AmbitoRegistroCBLS = 'cbls' | 'externo';

export interface SpeciesRecord {
  id: string;
  catalogCode: string;
  scientificName: string;
  commonName: string;
  taxon: TaxonGroup;
  botanicalGroup?: string;
  iucn: IucnCategory;
  medicalAlert: boolean;
  curationStatus: CurationStatus;
  isSample?: boolean;
  photoUrl: string; // URL based
  videoUrl?: string; // URL for video
  macroPhotoUrl?: string; // URL for macro / herbarium specimen photo
  photoTag: PhotoTag;
  initialAbundanceNote?: string;
  bioacoustics: BioacousticData;
  latitude?: number;
  longitude?: number;
  elevationM?: number;
  locality?: string;
  holdridgeZone?: HoldridgeZoneId;
  activityCycle: ActivityCycleOption;
  estatusMigratorio?: EstatusMigratorioCBLS;
  regionBiogeografica?: RegionBiogeograficaCBLS;
  ecology: EcologyFields;
  featuredNote?: string;
  huellaUrl?: string;
  huellaDescripcion?: string;
  huellaTamano?: string;
  huellaNotas?: string;
  sonidoUrl?: string;
  sonidoDescripcion?: string;
  sonidoCredito?: string;
  fotoCredito?: string;
  fotoLicencia?: string;
  fotoFuenteUrl?: string;
  dimorfismoSexual?: boolean;
  fotoMachoUrl?: string;
  fotoMachoCredito?: string;
  fotoHembraUrl?: string;
  fotoHembraCredito?: string;
  diferenciasSexuales?: string;
  tieneMelanismo?: boolean;
  fotoMelanismoUrl?: string;
  fotoMelanismoCredito?: string;
  notaMelanismo?: string;
  /** Especie de baja detectabilidad / muy poco observada ("Raro / Baja detectabilidad") */
  registroRaro?: boolean;
  updatedAt: string;
  synced: boolean;
  creatorName?: string;
  creatorCode?: string;
}

export type SightingObservationMethod =
  | 'En persona'
  | 'Bioacústica / Canto'
  | 'Rastro indirecto'
  | 'Cámara trampa'
  | 'Reporte de tercero';

export type SightingVitalStatus =
  | 'Vivo'
  | 'Muerto / Atropellado'
  | 'Herido / Rescate'
  | 'Rastro sin individuo';

export type SightingCanton =
  | 'Tarrazú'
  | 'Dota'
  | 'León Cortés Castro'
  | 'Zona de amortiguamiento';

export type SightingIdCertainty =
  | 'Confirmada en campo'
  | 'Requiere revisión curatorial'
  | 'Solo género / familia';

export interface SightingMortalityDetails {
  cause: string;
  roadType: string;
  siteAction: string;
}

export type BrigadaCanton = 'Tarrazú' | 'Dota' | 'León Cortés';

export type BrigadaAsignacion =
  | BrigadaCanton
  | 'Coordinador General'
  | 'Aliado Comunitario';

export type EstadoAprobacionBrigadista =
  | 'aprobado'
  | 'pendiente'
  | 'rechazado'
  | 'eliminado';

export type RolBrigadista =
  | 'admin'
  | 'coordinador'
  | 'delegado_sector'
  | 'curador'
  | 'brigadista'
  | 'aliado';

export type EstadoValidacionAvistamiento =
  | 'borrador_pendiente'
  | 'pendiente_revision'
  | 'verificado';

export type TipoNotificacionCBLS = 'validacion' | 'emergencia' | 'rol' | 'sistema';

export interface NotificacionInternaCBLS {
  id: string;
  mensaje: string;
  tipo?: TipoNotificacionCBLS;
  leido: boolean;
  fecha: string;
}

export interface AlertaEmergenciaCBLS {
  id: string;
  emisor: string;
  brigada: BrigadaAsignacion;
  rol: Exclude<RolBrigadista, 'aliado'>;
  lat: number;
  lng: number;
  altitud: number;
  precisionMetros: number;
  nota?: string;
  estado: 'activa' | 'atendida';
  atendidaPor?: string;
  fechaAtencion?: string;
  timestamp: string;
}

export interface BrigadistaProfile {
  id: string;
  nombre: string;
  brigada: BrigadaAsignacion;
  pin: string;
  rol: RolBrigadista;
  isAdmin: boolean;
  estadoAprobacion: EstadoAprobacionBrigadista;
  aprobadoPor?: string | null;
  especialidadCurador?: string | null;
  designadoPor?: string | null;
  notificaciones?: NotificacionInternaCBLS[];
  creadoEn: string;
  actualizadoEn: string;
  esBaseInicial?: boolean;
  enLinea?: boolean;
  ultimaConexion?: string;
}

export type TipoEvidenciaAvistamiento =
  | 'Avistamiento directo'
  | 'Huella / Rastro'
  | 'Excreta'
  | 'Muda / Restos'
  | 'Canto / Vocalización';

export type ConfianzaSugerenciaIA = 'Alta' | 'Media' | 'Baja';

export type EstadoCuraduriaAvistamiento =
  | 'verificado'
  | 'pendiente_sp'
  | 'devuelto';

export type MotivoCuraduriaCodigoCBLS =
  | 'foto_borrosa'
  | 'sin_angulos'
  | 'sin_contexto'
  | 'complejo_sp'
  | 'audio_incompleto'
  | 'bioseguridad_revision'
  | 'otro';

export interface SightingEntry {
  id: string;
  occurrenceId: string;
  speciesId: string;
  individualCount: number;
  observationMethod?: SightingObservationMethod;
  tipoEvidencia?: TipoEvidenciaAvistamiento;
  preSugeridaPorIA?: boolean;
  confianzaSugerenciaIA?: ConfianzaSugerenciaIA;
  origen?: 'campo' | 'camara_trampa';
  estacionId?: string;
  sourceDetail?: string;
  vitalStatus?: SightingVitalStatus;
  mortality?: SightingMortalityDetails;
  canton?: SightingCanton;
  brigadaUsuario?: BrigadaAsignacion;
  rolObservador?: RolBrigadista;
  estadoValidacion?: EstadoValidacionAvistamiento;
  estadoCuraduria?: EstadoCuraduriaAvistamiento;
  motivoCuraduriaCodigo?: MotivoCuraduriaCodigoCBLS;
  motivosCuraduriaCodigos?: MotivoCuraduriaCodigoCBLS[];
  motivoCuraduriaDetalle?: string;
  sugerenciaRecaptura?: string;
  validadoPor?: string;
  rolValidador?: string;
  especialidadCurador?: string;
  fechaValidacion?: string;
  notaCurador?: string;
  enCbls?: boolean;
  ambitoRegistro?: AmbitoRegistroCBLS;
  corredorNombre?: string;
  sitioExterno?: string;
  gpsAccuracyM?: number;
  idCertainty?: SightingIdCertainty;
  estatusMigratorio?: EstatusMigratorioCBLS;
  regionBiogeografica?: RegionBiogeograficaCBLS;
  alertaRangoGeografico?: boolean;
  revisionPrioritaria?: boolean;
  demography?: string;
  behavior?: string;
  observedDate: string;
  observedTime: string;
  observer: string;
  observerCode?: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  locality: string;
  holdridgeZone: HoldridgeZoneId;
  microhabitat: string;
  notes?: string;
  weatherCondition: 'Despejado' | 'Neblina montana' | 'Lluvia ligera' | 'Noche húmeda';
  photoUrl?: string; // URL of sighting photo
  videoUrl?: string; // URL of sighting video
  audioUrl?: string; // URL of sighting audio / call
  localPhotoId?: string;
  localVideoId?: string;
  localAudioId?: string;
  localMediaSummary?: string;
  /** Express Capture & temporary field evidence fields (backward-compatible) */
  especieId?: string | null;
  nombreComun?: string;
  nombreCientifico?: string;
  esPorIdentificar?: boolean;
  requiereCuraduria?: boolean;
  modoCaptura?: 'express' | 'completo';
  fotoTemporal?: string;
  fotoNombreArchivo?: string;
  /** Protección anti-extracción (ocultar punto exacto y mostrar radio aprox. 1 km) */
  ubicacionOculta?: boolean;
  radioProteccionKm?: number;
  latitudAproximada?: number;
  longitudAproximada?: number;
  ubicacionOcultaPor?: string;
  fechaOcultacionUbicacion?: string;
  coordenadasEditadasPor?: string;
  fechaEdicionCoordenadas?: string;
  /** Hallazgo de importancia destacado en el Mapa SIG (visible para todos; editable solo por Admin, Coordinador o Curador) */
  destacadoEnMapa?: boolean;
  destacadoEnMapaPor?: string;
  fechaDestacadoEnMapa?: string;
  synced: boolean;
  createdAt: string;
}

export interface LocalMediaCapture {
  id: string;
  sightingId: string;
  kind: 'photo' | 'video' | 'audio';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: string;
  uploadedUrl?: string;
  lastError?: string;
  errorCode?: string;
  retries?: number;
  lastAttemptAt?: string;
}

export interface MediaSyncFailure {
  id: string;
  sightingId: string;
  fileName: string;
  kind: 'photo' | 'video' | 'audio';
  sizeBytes: number;
  errorCode: string;
  errorMessage: string;
  retries: number;
  lastAttemptAt: string;
}

export interface SyncDiagnosticSummary {
  syncedRecords: number;
  failedRecords: number;
  syncedMedia: number;
  failedMedia: number;
  catalogCount?: number;
  firstErrorCode?: string;
  firstErrorMessage?: string;
  timestamp: string;
}

export type OfflineOutboxKind =
  | 'species_upsert'
  | 'species_delete'
  | 'sighting_create'
  | 'sighting_update'
  | 'sighting_delete'
  | 'changelog_create'
  | 'brigadista_upsert';

export interface OfflineOutboxItem {
  id: string;
  kind: OfflineOutboxKind;
  entityId: string;
  payload: unknown;
  createdAt: string;
  retries: number;
  lastError?: string;
}

export interface UserSession {
  userId?: string;
  observerName: string;
  observerCode: string;
  brigada?: BrigadaAsignacion;
  rol?: RolBrigadista;
  especialidadCurador?: string | null;
  isAdmin?: boolean;
  estadoAprobacion?: EstadoAprobacionBrigadista;
}

export type ChangeLogAction =
  | 'Creó especie'
  | 'Editó especie'
  | 'Eliminó especie'
  | 'Registró avistamiento'
  | 'Editó avistamiento'
  | 'Editó coordenadas'
  | 'Protegió ubicación'
  | 'Validó avistamiento'
  | 'Devolvió avistamiento'
  | 'Eliminó avistamiento'
  | 'Sincronizó lote'
  | 'Importó respaldo'
  | 'Reinició base'
  | 'Gestionó brigadista'
  | 'Editó perfil'
  | 'Eliminó brigadista'
  | 'Emitió alerta de emergencia'
  | 'Atendió alerta de emergencia';

export interface ChangeLogEntry {
  id: string;
  actorName: string;
  action: ChangeLogAction;
  target: string;
  details?: string;
  timestamp: string;
}

export interface SyncBatchLog {
  batchHash: string;
  timestamp: string;
  recordsSynced: number;
  deviceProfile: string;
}

export type AppModuleId =
  | 'portada'
  | 'fichas'
  | 'mapa'
  | 'coleccion'
  | 'academia'
  | 'curaduria'
  | 'estadistica'
  | 'respaldo';
