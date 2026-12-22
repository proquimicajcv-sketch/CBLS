import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Compass,
  Eye,
  Footprints,
  Headphones,
  ImagePlus,
  MapPin,
  Mic,
  Minus,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import type { SightingMediaInput } from '../hooks/useCblsStore';
import type {
  EstatusMigratorioCBLS,
  HoldridgeZoneId,
  RegionBiogeograficaCBLS,
  SightingCanton,
  SightingEntry,
  SightingIdCertainty,
  SightingObservationMethod,
  SightingVitalStatus,
  SpeciesRecord,
  TipoEvidenciaAvistamiento,
  UserSession,
} from '../types/cbls';
import {
  esAvistamientoBorradorPendiente,
  esAvistamientoVerificado,
  ESTADOS_VALIDACION_CBLS,
} from '../utils/brigadistas';
import {
  CORREDORES_EXTERNOS_CR,
  NOMBRE_CORREDOR_CBLS,
} from '../utils/corredoresCr';
import {
  AMBITO_REGISTRO_CBLS,
  evaluarAlertaRangoGeograficoCBLS,
  normalizarRegionBiogeograficaCBLS,
  REGION_BIOGEOGRAFICA_OPTIONS,
  REGION_CBLS_DEFAULT,
  resolverAmbitoRegistroCBLS,
} from '../utils/biogeographicRegion';
import {
  detectHoldridgeZoneByElevation,
  estimateCblsElevationFromCoords,
  HOLDRIDGE_ZONES,
} from '../utils/ecology';
import {
  comprimirFotoTemporalCBLS,
  esAvistamientoPorCompletarCBLS,
  esAvistamientoPorIdentificar,
  EXPRESS_PENDING_MICROHABITAT,
  generarNombreFotoTemporalCBLS,
  UNIDENTIFIED_SPECIES_ID,
} from '../utils/expressPhoto';
import {
  esRastroIndirectoCBLS,
  normalizarTipoEvidenciaCBLS,
  TIP_CAMPO_RASTRO_ESCALA,
  TIPO_EVIDENCIA_DEFAULT,
  TIPOS_EVIDENCIA_CBLS,
} from '../utils/evidencia';
import {
  puedeEditarAvistamientoCBLS,
  puedeReasignarObservadorAvistamientoCBLS,
} from '../utils/locationPrivacy';
import { idbGetMediaCapture } from '../utils/indexedDb';
import {
  aplicarDatosPuntoAFormularioCBLS,
  estaDentroDelCBLSPorCoords,
  estimarHoldridgeIdPorAltitudCBLS,
  inferirCantonPorCoordsCBLS,
  normalizarAltitudCBLS,
  obtenerAltitudRespaldoPorCoordsCBLS,
  subscribePuntoMapaActualCBLS,
} from '../utils/mapPointSync';
import {
  ESTATUS_MIGRATORIO_CBLS,
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import {
  obtenerGeolocalizacionForzadaCBLS,
  procesarArchivoMultimediaCBLS,
  validarPesoMultimediaCBLS,
} from '../utils/platformCore';
import {
  Button,
  Field,
  inputClassName,
  SpecimenImage,
  StepperInput,
  Surface,
  textareaClassName,
} from './ui';
import {
  PhotoSpeciesSuggestBox,
  type PhotoSpeciesCandidate,
} from './PhotoSpeciesSuggestBox';
import { CurationReturnBanner } from './CurationReturnBanner';
import { esAvistamientoDevueltoOPendienteSp } from '../utils/curationReasons';

interface SightingModalProps {
  open: boolean;
  speciesList: SpeciesRecord[];
  initialSpeciesId?: string;
  editingSighting?: SightingEntry | null;
  presetCoords?: {
    latitude: number;
    longitude: number;
    elevationM: number | null;
    holdridgeZone: HoldridgeZoneId;
    canton?: SightingCanton;
    localityHint?: string;
  } | null;
  currentUser: UserSession | null;
  effectiveOffline?: boolean;
  onRequestUserSession: () => void;
  onClose: () => void;
  onSave: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<boolean | void> | boolean | void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const SightingModal: React.FC<SightingModalProps> = ({
  open,
  speciesList,
  initialSpeciesId,
  editingSighting,
  presetCoords,
  currentUser,
  effectiveOffline = false,
  onRequestUserSession,
  onClose,
  onSave,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const isEditing = Boolean(editingSighting);

  const defaultSp =
    speciesList.find((s) => s.id === (editingSighting?.speciesId ?? initialSpeciesId)) ??
    speciesList[0];

  const [speciesId, setSpeciesId] = useState<string>(defaultSp?.id ?? '');
  const [speciesSearch, setSpeciesSearch] = useState<string>('');
  const [individualCount, setIndividualCount] = useState<number>(1);
  const [observationMethod, setObservationMethod] =
    useState<SightingObservationMethod>('En persona');
  const [tipoEvidencia, setTipoEvidencia] = useState<TipoEvidenciaAvistamiento>(
    TIPO_EVIDENCIA_DEFAULT,
  );
  const [sourceDetail, setSourceDetail] = useState<string>('');
  const [observerName, setObserverName] = useState<string>(
    editingSighting?.observer || currentUser?.observerName || '',
  );
  const [observedDate, setObservedDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [observedTime, setObservedTime] = useState<string>(() => {
    const d = new Date();
    return d.toTimeString().slice(0, 5);
  });

  const [latitude, setLatitude] = useState<number>(
    presetCoords?.latitude ?? 9.5525,
  );
  const [longitude, setLongitude] = useState<number>(
    presetCoords?.longitude ?? -83.8065,
  );
  const [elevationM, setElevationM] = useState<number>(
    normalizarAltitudCBLS(presetCoords?.elevationM) ?? 2240,
  );
  const [elevationInput, setElevationInput] = useState<string>(() => {
    const clean = normalizarAltitudCBLS(presetCoords?.elevationM);
    return clean !== null ? String(clean) : '2240';
  });
  const [elevationError, setElevationError] = useState<string | null>(null);
  const [fetchingElevation, setFetchingElevation] = useState<boolean>(false);
  const [elevationSyncNote, setElevationSyncNote] = useState<string | null>(null);
  const userEditedElevationRef = useRef<boolean>(false);
  const userEditedZoneRef = useRef<boolean>(false);
  const elevationInputRef = useRef<HTMLInputElement | null>(null);
  const [holdridgeZone, setHoldridgeZone] = useState<HoldridgeZoneId>(
    presetCoords?.holdridgeZone ?? 'bp-MB',
  );
  const [locality, setLocality] = useState<string>(
    presetCoords?.localityHint ?? '',
  );
  const [microhabitat, setMicrohabitat] = useState<string>(
    'Sotobosque húmedo sobre vegetación epífita',
  );
  const [notes, setNotes] = useState<string>('');
  const [weatherCondition, setWeatherCondition] =
    useState<SightingEntry['weatherCondition']>('Neblina montana');

  // Extended CBLS field monitoring fields
  const [estatusMigratorio, setEstatusMigratorio] =
    useState<EstatusMigratorioCBLS>(
      normalizarEstatusMigratorioCBLS(
        editingSighting?.estatusMigratorio ?? defaultSp?.estatusMigratorio,
      ),
    );
  const userEditedMigratoryRef = useRef<boolean>(false);
  const [vitalStatus, setVitalStatus] = useState<SightingVitalStatus>('Vivo');
  const [mortalityCause, setMortalityCause] = useState<string>('Atropello vehicular');
  const [mortalityRoadType, setMortalityRoadType] = useState<string>(
    'Carretera asfaltada principal',
  );
  const [mortalitySiteAction, setMortalitySiteAction] = useState<string>(
    'Retirado de la calzada',
  );
  const [canton, setCanton] = useState<SightingCanton>('Dota');
  const [enCbls, setEnCbls] = useState<boolean>(true);
  const [regionBiogeografica, setRegionBiogeografica] =
    useState<RegionBiogeograficaCBLS>(
      normalizarRegionBiogeograficaCBLS(
        editingSighting?.regionBiogeografica ?? defaultSp?.regionBiogeografica,
      ),
    );
  const userEditedRegionRef = useRef<boolean>(false);
  const [corredorNombre, setCorredorNombre] = useState<string>(
    CORREDORES_EXTERNOS_CR[0],
  );
  const [sitioExterno, setSitioExterno] = useState<string>('');
  const [gpsAccuracyM, setGpsAccuracyM] = useState<string>('');
  const [idCertainty, setIdCertainty] =
    useState<SightingIdCertainty>('Confirmada en campo');
  const [selectedDemography, setSelectedDemography] = useState<string[]>([]);
  const [selectedBehavior, setSelectedBehavior] = useState<string[]>([]);

  // Local offline-captured Photo, Video & Audio Blobs (saved in IndexedDB)
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [existingLocalPhotoPreview, setExistingLocalPhotoPreview] = useState<string | null>(null);
  const [existingLocalVideoPreview, setExistingLocalVideoPreview] = useState<string | null>(null);
  const [existingLocalAudioPreview, setExistingLocalAudioPreview] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState<boolean>(false);
  const [removeExistingVideo, setRemoveExistingVideo] = useState<boolean>(false);
  const [removeExistingAudio, setRemoveExistingAudio] = useState<boolean>(false);
  const [fotoTemporal, setFotoTemporal] = useState<string | null>(null);
  const [fotoNombreArchivo, setFotoNombreArchivo] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState<boolean>(false);
  const [aiSuggestedApplied, setAiSuggestedApplied] = useState<{
    speciesId: string;
    confianza: 'Alta' | 'Media' | 'Baja';
  } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveAsDraft, setSaveAsDraft] = useState<boolean>(false);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setSaveAsDraft(false);
      setSaveError(null);
    }
  }, [open, editingSighting?.id]);

  const isOfflineNow = effectiveOffline || !browserOnline;
  const isEditingLocalDraft = Boolean(
    isEditing && editingSighting && esAvistamientoBorradorPendiente(editingSighting),
  );
  const effectiveCreateAsDraft = !isEditing && (isOfflineNow || saveAsDraft);

  // Offline MediaRecorder state
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [audioRecorderStatus, setAudioRecorderStatus] = useState<string>('Listo para grabar');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // Optional Media URLs
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const stopActiveAudioRecording = (discard = false) => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      if (discard) {
        recorder.onstop = null;
      }
      try {
        recorder.stop();
      } catch {
        // ignore stop errors when already inactive
      }
    }
    if (discard && audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    setIsRecordingAudio(false);
  };

  const isPorIdentificarSelected = speciesId === UNIDENTIFIED_SPECIES_ID;
  const selectedSpecies = useMemo(
    () =>
      isPorIdentificarSelected
        ? null
        : speciesList.find((sp) => sp.id === speciesId) ?? null,
    [speciesList, speciesId, isPorIdentificarSelected],
  );
  const isPlantSelected =
    selectedSpecies?.taxon === 'Plantas' || selectedSpecies?.taxon === 'Hongos';

  const canEditCurrentSighting =
    !isEditing || puedeEditarAvistamientoCBLS(currentUser, editingSighting);
  const canReassignObserver =
    isEditing && puedeReasignarObservadorAvistamientoCBLS(currentUser);

  const isVerifiedEditRevertingToReview = useMemo(() => {
    if (!isEditing || !editingSighting || !esAvistamientoVerificado(editingSighting)) {
      return false;
    }
    const prevPorId = esAvistamientoPorIdentificar(editingSighting);
    const prevSpecies = prevPorId ? UNIDENTIFIED_SPECIES_ID : editingSighting.speciesId;
    const prevAmbito = resolverAmbitoRegistroCBLS(editingSighting);
    const nextAmbito = enCbls
      ? AMBITO_REGISTRO_CBLS.CBLS
      : AMBITO_REGISTRO_CBLS.EXTERNO;
    const prevEvidencia = normalizarTipoEvidenciaCBLS(editingSighting.tipoEvidencia);
    return (
      prevSpecies !== speciesId ||
      prevPorId !== isPorIdentificarSelected ||
      prevAmbito !== nextAmbito ||
      prevEvidencia !== normalizarTipoEvidenciaCBLS(tipoEvidencia)
    );
  }, [isEditing, editingSighting, speciesId, isPorIdentificarSelected, enCbls, tipoEvidencia]);

  const rangeAlert = useMemo(
    () =>
      evaluarAlertaRangoGeograficoCBLS({
        species: selectedSpecies,
        regionBiogeografica,
        ambitoRegistro: enCbls
          ? AMBITO_REGISTRO_CBLS.CBLS
          : AMBITO_REGISTRO_CBLS.EXTERNO,
        enCbls,
        canton: enCbls ? canton : undefined,
        brigadaUsuario: currentUser?.brigada,
        latitude,
        longitude,
      }),
    [
      selectedSpecies,
      regionBiogeografica,
      enCbls,
      canton,
      currentUser?.brigada,
      latitude,
      longitude,
    ],
  );

  const sortedFilteredSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    const sorted = [...speciesList].sort((a, b) =>
      a.commonName.localeCompare(b.commonName, 'es'),
    );
    if (!q) return sorted;
    return sorted.filter(
      (sp) =>
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.catalogCode.toLowerCase().includes(q),
    );
  }, [speciesList, speciesSearch]);

  useEffect(() => {
    if (!open) {
      stopActiveAudioRecording(true);
      return;
    }

    stopActiveAudioRecording(true);
    setPhotoFile(null);
    setVideoFile(null);
    setAudioBlob(null);
    setAudioMimeType('audio/webm');
    setRecordingSeconds(0);
    setAudioRecorderStatus('Listo para grabar');
    setPhotoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setVideoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setExistingLocalPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setExistingLocalVideoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setExistingLocalAudioPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRemoveExistingPhoto(false);
    setRemoveExistingVideo(false);
    setRemoveExistingAudio(false);
    setFotoTemporal(editingSighting?.fotoTemporal || null);
    setFotoNombreArchivo(editingSighting?.fotoNombreArchivo || null);
    setCompressingPhoto(false);
    setAiSuggestedApplied(
      editingSighting?.preSugeridaPorIA && editingSighting.speciesId
        ? {
            speciesId: editingSighting.speciesId,
            confianza: editingSighting.confianzaSugerenciaIA || 'Media',
          }
        : null,
    );
    setSaving(false);
    setSpeciesSearch('');
    setMediaError(null);
    setGpsStatus(null);
    setElevationError(null);
    setFetchingElevation(false);
    setElevationSyncNote(null);
    userEditedElevationRef.current = false;
    userEditedZoneRef.current = false;

    if (editingSighting) {
      const editIsPorId = esAvistamientoPorIdentificar(editingSighting);
      const editMatchedSpecies = editIsPorId
        ? null
        : speciesList.find((s) => s.id === editingSighting.speciesId) ?? null;
      setSpeciesId(
        editIsPorId
          ? UNIDENTIFIED_SPECIES_ID
          : editingSighting.speciesId || speciesList[0]?.id || '',
      );
      setIndividualCount(editingSighting.individualCount);
      setObservationMethod(editingSighting.observationMethod || 'En persona');
      setTipoEvidencia(
        normalizarTipoEvidenciaCBLS(editingSighting.tipoEvidencia),
      );
      setSourceDetail(editingSighting.sourceDetail || '');
      setVitalStatus(editingSighting.vitalStatus || 'Vivo');
      setMortalityCause(editingSighting.mortality?.cause || 'Atropello vehicular');
      setMortalityRoadType(
        editingSighting.mortality?.roadType || 'Carretera asfaltada principal',
      );
      setMortalitySiteAction(
        editingSighting.mortality?.siteAction || 'Retirado de la calzada',
      );
      const isRecordCbls =
        resolverAmbitoRegistroCBLS(editingSighting) === AMBITO_REGISTRO_CBLS.CBLS;
      setEnCbls(isRecordCbls);
      setRegionBiogeografica(
        normalizarRegionBiogeograficaCBLS(
          editingSighting.regionBiogeografica ??
            editMatchedSpecies?.regionBiogeografica ??
            REGION_CBLS_DEFAULT,
        ),
      );
      userEditedRegionRef.current = Boolean(editingSighting.regionBiogeografica);
      setCorredorNombre(
        isRecordCbls
          ? CORREDORES_EXTERNOS_CR[0]
          : editingSighting.corredorNombre || CORREDORES_EXTERNOS_CR[0],
      );
      setSitioExterno(
        isRecordCbls
          ? ''
          : editingSighting.sitioExterno || editingSighting.locality || '',
      );
      setCanton(editingSighting.canton || 'Dota');
      setGpsAccuracyM(
        typeof editingSighting.gpsAccuracyM === 'number'
          ? String(editingSighting.gpsAccuracyM)
          : '',
      );
      setIdCertainty(editingSighting.idCertainty || 'Confirmada en campo');
      setSelectedDemography(
        editingSighting.demography
          ? editingSighting.demography
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      );
      setSelectedBehavior(
        editingSighting.behavior
          ? editingSighting.behavior
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      );
      setObserverName(editingSighting.observer || currentUser?.observerName || '');
      setObservedDate(editingSighting.observedDate);
      setObservedTime(editingSighting.observedTime);
      setLatitude(editingSighting.latitude);
      setLongitude(editingSighting.longitude);
      const cleanEditAlt = normalizarAltitudCBLS(editingSighting.elevationM);
      setElevationM(cleanEditAlt ?? 0);
      setElevationInput(cleanEditAlt !== null ? String(cleanEditAlt) : '');
      setHoldridgeZone(
        editingSighting.holdridgeZone ||
          (cleanEditAlt !== null
            ? estimarHoldridgeIdPorAltitudCBLS(cleanEditAlt)
            : 'bp-MB'),
      );
      setLocality(editingSighting.locality);
      setMicrohabitat(
        editingSighting.microhabitat?.trim() === EXPRESS_PENDING_MICROHABITAT
          ? ''
          : editingSighting.microhabitat || '',
      );
      setNotes(editingSighting.notes || '');
      setWeatherCondition(editingSighting.weatherCondition);
      setPhotoUrl(editingSighting.photoUrl || '');
      setVideoUrl(editingSighting.videoUrl || '');
      setAudioUrl(editingSighting.audioUrl || '');
      setEstatusMigratorio(
        normalizarEstatusMigratorioCBLS(editingSighting.estatusMigratorio),
      );
      userEditedMigratoryRef.current = Boolean(editingSighting.estatusMigratorio);

      let active = true;
      const toRevoke: string[] = [];
      if (editingSighting.localPhotoId) {
        void idbGetMediaCapture(editingSighting.localPhotoId).then((cap) => {
          if (!active || !cap) return;
          const u = URL.createObjectURL(cap.blob);
          toRevoke.push(u);
          setExistingLocalPhotoPreview(u);
        });
      }
      if (editingSighting.localVideoId) {
        void idbGetMediaCapture(editingSighting.localVideoId).then((cap) => {
          if (!active || !cap) return;
          const u = URL.createObjectURL(cap.blob);
          toRevoke.push(u);
          setExistingLocalVideoPreview(u);
        });
      }
      if (editingSighting.localAudioId) {
        void idbGetMediaCapture(editingSighting.localAudioId).then((cap) => {
          if (!active || !cap) return;
          const u = URL.createObjectURL(cap.blob);
          toRevoke.push(u);
          setExistingLocalAudioPreview(u);
          setAudioRecorderStatus('Audio local guardado en el dispositivo');
        });
      }
      return () => {
        active = false;
        toRevoke.forEach((u) => URL.revokeObjectURL(u));
      };
    }

    const now = new Date();
    setIndividualCount(1);
    setObservedDate(now.toISOString().slice(0, 10));
    setObservedTime(now.toTimeString().slice(0, 5));
    setObservationMethod('En persona');
    setTipoEvidencia(TIPO_EVIDENCIA_DEFAULT);
    setSourceDetail('');
    setVitalStatus('Vivo');
    setMortalityCause('Atropello vehicular');
    setMortalityRoadType('Carretera asfaltada principal');
    setMortalitySiteAction('Retirado de la calzada');
    setEnCbls(true);
    setCorredorNombre(CORREDORES_EXTERNOS_CR[0]);
    setSitioExterno('');
    setCanton('Dota');
    setGpsAccuracyM('');
    setIdCertainty('Confirmada en campo');
    setSelectedDemography([]);
    setSelectedBehavior([]);
    setObserverName(currentUser?.observerName || '');
    setMicrohabitat('Sotobosque húmedo sobre vegetación epífita');
    setWeatherCondition('Neblina montana');
    setNotes('');
    setPhotoUrl('');
    setVideoUrl('');
    setAudioUrl('');

    const sp = speciesList.find((s) => s.id === initialSpeciesId) ?? speciesList[0];
    if (sp) {
      setSpeciesId(sp.id);
      setEstatusMigratorio(normalizarEstatusMigratorioCBLS(sp.estatusMigratorio));
      setRegionBiogeografica(
        normalizarRegionBiogeograficaCBLS(sp.regionBiogeografica),
      );
    } else {
      setEstatusMigratorio(ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR);
      setRegionBiogeografica(REGION_CBLS_DEFAULT);
    }
    userEditedRegionRef.current = false;
    userEditedMigratoryRef.current = false;
    if (presetCoords) {
      const cleanLat = Number(presetCoords.latitude.toFixed(6));
      const cleanLng = Number(presetCoords.longitude.toFixed(6));
      const cleanAlt = normalizarAltitudCBLS(presetCoords.elevationM);
      const hasPresetAlt = cleanAlt !== null && cleanAlt > 0;
      const resolvedZone =
        presetCoords.holdridgeZone ||
        (cleanAlt !== null
          ? estimarHoldridgeIdPorAltitudCBLS(cleanAlt)
          : 'bp-MB');
      const resolvedCanton =
        presetCoords.canton || inferirCantonPorCoordsCBLS(cleanLat, cleanLng);

      setLatitude(cleanLat);
      setLongitude(cleanLng);
      setCanton(resolvedCanton);
      setHoldridgeZone(resolvedZone);
      setLocality(presetCoords.localityHint ?? '');

      if (hasPresetAlt) {
        setElevationM(cleanAlt);
        setElevationInput(String(cleanAlt));
        setElevationSyncNote(
          'Altitud y zona Holdridge sincronizadas desde Mapa SIG.',
        );
      } else {
        setElevationM(0);
        setElevationInput('');
        setFetchingElevation(true);
        setElevationSyncNote('Consultando altitud del punto…');
      }

      let active = true;
      const syncRaf = window.requestAnimationFrame(() => {
        if (!active) return;
        aplicarDatosPuntoAFormularioCBLS({
          lat: cleanLat,
          lng: cleanLng,
          altitud: hasPresetAlt ? cleanAlt : null,
          zonaVida: resolvedZone,
          canton: resolvedCanton,
          localidad: presetCoords.localityHint ?? '',
          root: dialogRef.current,
        });
      });

      // Suscripción en vivo: si el Mapa SIG termina de resolver la elevación DEM
      // justo después de abrir el formulario, actualiza altitud y zona de vida al instante.
      const unsubscribe = subscribePuntoMapaActualCBLS((punto) => {
        if (!active) return;
        if (punto.lat === null || punto.lng === null) return;
        const samePoint =
          Math.abs(punto.lat - cleanLat) < 0.0002 &&
          Math.abs(punto.lng - cleanLng) < 0.0002;
        if (!samePoint) return;

        const nextAlt = normalizarAltitudCBLS(punto.altitud);
        if (
          nextAlt !== null &&
          !userEditedElevationRef.current &&
          (punto.fuenteElevacion === 'dem' ||
            punto.fuenteElevacion === 'open-elevation' ||
            !hasPresetAlt)
        ) {
          const nextZone =
            punto.zonaVida ?? estimarHoldridgeIdPorAltitudCBLS(nextAlt);
          setElevationM(nextAlt);
          setElevationInput(String(nextAlt));
          setElevationError(null);
          setFetchingElevation(false);
          if (!userEditedZoneRef.current) {
            setHoldridgeZone(nextZone);
          }
          setElevationSyncNote(
            punto.fuenteElevacion === 'dem' ||
              punto.fuenteElevacion === 'open-elevation'
              ? `Altitud real actualizada desde Mapa SIG (${nextAlt} m s.n.m.).`
              : 'Altitud y zona Holdridge sincronizadas desde Mapa SIG.',
          );
          window.requestAnimationFrame(() => {
            if (!active) return;
            aplicarDatosPuntoAFormularioCBLS({
              lat: cleanLat,
              lng: cleanLng,
              altitud: nextAlt,
              zonaVida: userEditedZoneRef.current ? undefined : nextZone,
              canton: resolvedCanton,
              root: dialogRef.current,
            });
          });
        }
      });

      // Respaldo automático si el punto llegó sin altitud o en 0
      if (!hasPresetAlt) {
        void obtenerAltitudRespaldoPorCoordsCBLS(cleanLat, cleanLng)
          .then((resolved) => {
            if (!active) return;
            setFetchingElevation(false);
            if (resolved && !userEditedElevationRef.current) {
              const nextZone = estimarHoldridgeIdPorAltitudCBLS(
                resolved.altitud,
              );
              setElevationM(resolved.altitud);
              setElevationInput(String(resolved.altitud));
              setElevationError(null);
              if (!userEditedZoneRef.current) {
                setHoldridgeZone(nextZone);
              }
              setElevationSyncNote(
                `Altitud obtenida automáticamente (${resolved.altitud} m s.n.m.).`,
              );
              window.requestAnimationFrame(() => {
                if (!active) return;
                aplicarDatosPuntoAFormularioCBLS({
                  lat: cleanLat,
                  lng: cleanLng,
                  altitud: resolved.altitud,
                  zonaVida: userEditedZoneRef.current ? undefined : nextZone,
                  canton: resolvedCanton,
                  fuenteElevacion: resolved.fuente,
                  root: dialogRef.current,
                });
              });
            } else if (!userEditedElevationRef.current) {
              setElevationSyncNote(
                'Sin conexión DEM: ingresa la altitud manualmente en m s.n.m.',
              );
            }
          })
          .catch(() => {
            if (!active) return;
            setFetchingElevation(false);
            if (!userEditedElevationRef.current) {
              setElevationSyncNote(
                'Sin conexión DEM: ingresa la altitud manualmente en m s.n.m.',
              );
            }
          });
      }

      return () => {
        active = false;
        window.cancelAnimationFrame(syncRaf);
        unsubscribe();
      };
    } else {
      setLatitude(9.5525);
      setLongitude(-83.8065);
      setElevationM(2240);
      setElevationInput('2240');
      setHoldridgeZone('bp-MB');
      setLocality('');

      // Solicitar automáticamente GPS forzado de alta precisión al iniciar un nuevo registro sin punto de mapa
      let active = true;
      setGpsStatus('Refinando GPS satelital de alta precisión…');
      void obtenerGeolocalizacionForzadaCBLS()
        .then((ubic) => {
          if (!active) return;
          const gpsAlt = ubic.altitud > 0 ? normalizarAltitudCBLS(ubic.altitud) : null;
          const initialAlt =
            gpsAlt !== null
              ? gpsAlt
              : (normalizarAltitudCBLS(
                  estimateCblsElevationFromCoords(ubic.lat, ubic.lng),
                ) ?? 1500);
          const acc =
            ubic.precisionMetros > 0
              ? Math.max(1, Math.min(50000, ubic.precisionMetros))
              : null;
          const zone = estimarHoldridgeIdPorAltitudCBLS(initialAlt);
          const insideCbls = estaDentroDelCBLSPorCoords(ubic.lat, ubic.lng);
          const isCoarse = Boolean(
            ubic.esAproximadaPorRed || (acc !== null && acc > 250),
          );
          setLatitude(ubic.lat);
          setLongitude(ubic.lng);
          setElevationM(initialAlt);
          setElevationInput(String(initialAlt));
          setElevationError(null);
          setHoldridgeZone(zone);
          if (insideCbls) {
            setCanton(inferirCantonPorCoordsCBLS(ubic.lat, ubic.lng));
          }
          if (acc !== null) setGpsAccuracyM(String(acc));

          const buildStatus = (altVal: number) => {
            if (isCoarse) {
              return `⚠ Señal aproximada por Wi-Fi/red (±${acc ?? '>250'} m)${
                !insideCbls ? ' · Fuera del CBLS' : ''
              }: ${ubic.lat.toFixed(5)}, ${ubic.lng.toFixed(5)} — verifica o ajusta en Mapa SIG`;
            }
            if (!insideCbls) {
              return `GPS fuera del CBLS: ${ubic.lat.toFixed(5)}, ${ubic.lng.toFixed(5)} · ${altVal} m s.n.m.${
                acc !== null ? ` (±${acc} m)` : ''
              }`;
            }
            return `GPS exacto: ${ubic.lat.toFixed(6)}° N, ${ubic.lng.toFixed(6)}° W · ${altVal} m s.n.m.${
              acc !== null ? ` (±${acc} m)` : ''
            }`;
          };

          setGpsStatus(buildStatus(initialAlt));

          if (gpsAlt === null) {
            void obtenerAltitudRespaldoPorCoordsCBLS(ubic.lat, ubic.lng).then(
              (resolved) => {
                if (!active || !resolved || userEditedElevationRef.current) return;
                setElevationM(resolved.altitud);
                setElevationInput(String(resolved.altitud));
                if (!userEditedZoneRef.current) {
                  setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(resolved.altitud));
                }
                setGpsStatus(buildStatus(resolved.altitud));
              },
            );
          }
        })
        .catch(() => {
          if (!active) return;
          setGpsStatus(
            'GPS no disponible ahora · Puedes usar "Capturar GPS satelital" o ingresar coordenadas.',
          );
        });
      return () => {
        active = false;
      };
    }
  }, [open, editingSighting, initialSpeciesId, presetCoords, speciesList, currentUser]);

  useEffect(() => {
    return () => {
      stopActiveAudioRecording(true);
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [photoPreviewUrl, videoPreviewUrl, audioPreviewUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setFotoTemporal(null);
    setFotoNombreArchivo(
      generarNombreFotoTemporalCBLS(
        file.name,
        selectedSpecies?.commonName || 'avistamiento',
      ),
    );
    setCompressingPhoto(true);
    void procesarArchivoMultimediaCBLS(file)
      .then(async (processed) => {
        const compressedFile = processed?.archivoProcesado || file;
        setPhotoFile(compressedFile);
        const compressedTemp = await comprimirFotoTemporalCBLS(
          compressedFile,
          1280,
          0.8,
        );
        setFotoTemporal(compressedTemp);
      })
      .catch(async () => {
        const compressedTemp = await comprimirFotoTemporalCBLS(file, 1280, 0.8);
        setFotoTemporal(compressedTemp);
      })
      .finally(() => {
        setCompressingPhoto(false);
      });
    e.target.value = '';
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeCheck = validarPesoMultimediaCBLS(file, 'video');
    if (!sizeCheck.ok) {
      setMediaError(sizeCheck.error);
      e.target.value = '';
      return;
    }
    setMediaError(null);
    if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeCheck = validarPesoMultimediaCBLS(file, 'audio');
    if (!sizeCheck.ok) {
      setMediaError(sizeCheck.error);
      e.target.value = '';
      return;
    }
    setMediaError(null);
    if (isRecordingAudio) {
      stopActiveAudioRecording(true);
    }
    setRemoveExistingAudio(false);
    setAudioBlob(file);
    setAudioMimeType(file.type || 'audio/mpeg');
    setAudioPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setAudioRecorderStatus(`Audio adjuntado: ${file.name} (${formatSize(file.size)})`);
    e.target.value = '';
  };

  const handleUnifiedGalleryMediaChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      setRemoveExistingPhoto(false);
      handlePhotoFileChange(e);
      return;
    }
    if (file.type.startsWith('video/')) {
      setRemoveExistingVideo(false);
      handleVideoFileChange(e);
      return;
    }
    if (file.type.startsWith('audio/')) {
      handleAudioFileChange(e);
      return;
    }
    setMediaError(
      'Formato no compatible. Selecciona una fotografía, video o archivo de audio.',
    );
    e.target.value = '';
  };

  const handleStartAudioRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setAudioRecorderStatus('Tu navegador no soporta grabación de micrófono');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredMime =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (recordingTimerRef.current !== null) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        const mime = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        const sizeCheck = validarPesoMultimediaCBLS(blob, 'audio');
        if (!sizeCheck.ok) {
          setMediaError(sizeCheck.error);
          setAudioRecorderStatus('Grabación excedió el peso máximo (8 MB)');
        } else {
          setMediaError(null);
          setAudioBlob(blob);
          setAudioMimeType(mime);
          setRemoveExistingAudio(false);
          setAudioPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
          setAudioRecorderStatus(`Audio capturado listo para guardar (${formatSize(blob.size)})`);
        }
        setIsRecordingAudio(false);
        stream.getTracks().forEach((t) => t.stop());
        audioStreamRef.current = null;
      };

      recorder.start();
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      setAudioRecorderStatus('Grabando sonido ambiente / canto...');
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((sec) => sec + 1);
      }, 1000);
    } catch {
      setAudioRecorderStatus('Sin acceso al micrófono');
      setIsRecordingAudio(false);
    }
  };

  const handleStopAudioRecording = () => {
    stopActiveAudioRecording(false);
  };

  const toggleMultiOption = (
    value: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const handleCaptureGps = () => {
    setGpsStatus('Refinando lectura satelital WGS84 de alta precisión…');
    void obtenerGeolocalizacionForzadaCBLS()
      .then((ubic) => {
        const lat = ubic.lat;
        const lon = ubic.lng;
        const gpsAlt = ubic.altitud > 0 ? normalizarAltitudCBLS(ubic.altitud) : null;
        const initialAlt =
          gpsAlt !== null
            ? gpsAlt
            : (normalizarAltitudCBLS(estimateCblsElevationFromCoords(lat, lon)) ??
              1500);
        const acc =
          ubic.precisionMetros > 0
            ? Math.max(1, Math.min(50000, ubic.precisionMetros))
            : null;
        const zone = estimarHoldridgeIdPorAltitudCBLS(initialAlt);
        const insideCbls = estaDentroDelCBLSPorCoords(lat, lon);
        const isCoarse = Boolean(
          ubic.esAproximadaPorRed || (acc !== null && acc > 250),
        );
        const inferredCanton = insideCbls
          ? inferirCantonPorCoordsCBLS(lat, lon)
          : canton;

        const buildStatus = (altVal: number) => {
          if (isCoarse) {
            return `⚠ Señal aproximada por Wi-Fi/red (±${acc ?? '>250'} m)${
              !insideCbls ? ' · Fuera del CBLS' : ''
            }: ${lat.toFixed(5)}, ${lon.toFixed(5)} — verifica o ajusta en Mapa SIG`;
          }
          if (!insideCbls) {
            return `GPS fuera del CBLS: ${lat.toFixed(5)}, ${lon.toFixed(5)} · ${altVal} m s.n.m.${
              acc !== null ? ` (±${acc} m)` : ''
            }`;
          }
          return `GPS exacto: ${lat.toFixed(6)}° N, ${lon.toFixed(6)}° W · ${altVal} m s.n.m.${
            acc !== null ? ` (±${acc} m)` : ''
          }`;
        };

        userEditedElevationRef.current = false;
        userEditedZoneRef.current = false;
        setLatitude(lat);
        setLongitude(lon);
        setElevationM(initialAlt);
        setElevationInput(String(initialAlt));
        setElevationError(null);
        setHoldridgeZone(zone);
        if (insideCbls) {
          setCanton(inferredCanton);
        }
        if (acc !== null) {
          setGpsAccuracyM(String(acc));
        }
        setGpsStatus(buildStatus(initialAlt));
        aplicarDatosPuntoAFormularioCBLS({
          lat,
          lng: lon,
          altitud: initialAlt,
          zonaVida: zone,
          canton: insideCbls ? inferredCanton : undefined,
          fuenteElevacion: gpsAlt !== null ? 'gps' : 'modelo',
          root: dialogRef.current,
        });

        if (gpsAlt === null) {
          setFetchingElevation(true);
          void obtenerAltitudRespaldoPorCoordsCBLS(lat, lon)
            .then((resolved) => {
              setFetchingElevation(false);
              if (!resolved || userEditedElevationRef.current) return;
              const resolvedZone = estimarHoldridgeIdPorAltitudCBLS(resolved.altitud);
              setElevationM(resolved.altitud);
              setElevationInput(String(resolved.altitud));
              setElevationError(null);
              if (!userEditedZoneRef.current) {
                setHoldridgeZone(resolvedZone);
              }
              setGpsStatus(buildStatus(resolved.altitud));
              aplicarDatosPuntoAFormularioCBLS({
                lat,
                lng: lon,
                altitud: resolved.altitud,
                zonaVida: userEditedZoneRef.current ? undefined : resolvedZone,
                canton: insideCbls ? inferredCanton : undefined,
                fuenteElevacion: resolved.fuente,
                root: dialogRef.current,
              });
            })
            .catch(() => {
              setFetchingElevation(false);
            });
        }
      })
      .catch(() => {
        const lat = 9.5512;
        const lon = -83.8074;
        const alt = 2240;
        const zone = detectHoldridgeZoneByElevation(alt);
        setLatitude(lat);
        setLongitude(lon);
        setElevationM(alt);
        setElevationInput(String(alt));
        setElevationError(null);
        setHoldridgeZone(zone);
        if (!locality.trim()) {
          setLocality('Estación Biológica Río Savegre, Dota');
        }
        setGpsStatus(
          'Sin señal GPS: usando referencia estación CBLS (9.5512° N, -83.8074° W · 2 240 m s.n.m.).',
        );
      });
  };

  const handleElevationInputChange = (raw: string, isUserAction = true) => {
    if (isUserAction) {
      userEditedElevationRef.current = true;
    }
    setElevationInput(raw);
    setElevationError(null);
    const parsed = normalizarAltitudCBLS(raw);
    if (parsed !== null) {
      setElevationM(parsed);
      if (!userEditedZoneRef.current || isUserAction) {
        setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(parsed));
      }
    }
  };

  const handleStepElevation = (delta: number) => {
    userEditedElevationRef.current = true;
    const base = normalizarAltitudCBLS(elevationInput) ?? elevationM ?? 1500;
    const next = Math.min(4000, Math.max(0, Math.round(base + delta)));
    setElevationM(next);
    setElevationInput(String(next));
    setElevationError(null);
    setHoldridgeZone(estimarHoldridgeIdPorAltitudCBLS(next));
  };

  const isMortalityAlert =
    vitalStatus === 'Muerto / Atropellado' || vitalStatus === 'Herido / Rescate';

  const performSave = async (intent: 'draft' | 'send' | 'send-as-is') => {
    if (!currentUser) {
      onRequestUserSession();
      return;
    }
    if (isEditing && !canEditCurrentSighting) {
      onRequestUserSession();
      return;
    }
    if (saving) return;

    const isSendAsIs = intent === 'send-as-is';
    const effectiveSpeciesId =
      speciesId || (isSendAsIs || intent === 'draft' ? UNIDENTIFIED_SPECIES_ID : '');
    if (!effectiveSpeciesId) return;
    const effectiveIsPorIdentificar = effectiveSpeciesId === UNIDENTIFIED_SPECIES_ID;
    const effectiveSpecies = effectiveIsPorIdentificar
      ? null
      : speciesList.find((sp) => sp.id === effectiveSpeciesId) ?? selectedSpecies;

    const parsedElevation = normalizarAltitudCBLS(elevationInput);
    let validatedElevation: number;
    if (elevationInput.trim() === '' || parsedElevation === null) {
      if (isSendAsIs || intent === 'draft') {
        validatedElevation = normalizarAltitudCBLS(elevationM) ?? 1500;
      } else {
        setElevationError(
          'No se pudo leer la altitud automáticamente; ingresa los m s.n.m. manualmente',
        );
        elevationInputRef.current?.focus();
        elevationInputRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
        return;
      }
    } else {
      validatedElevation = parsedElevation;
    }
    setElevationError(null);
    setSaveError(null);

    if (isRecordingAudio) {
      stopActiveAudioRecording(true);
    }

    setSaving(true);
    try {
      const effectiveObserver = isEditing
        ? canReassignObserver
          ? observerName.trim() || editingSighting?.observer || currentUser.observerName
          : editingSighting?.observer || currentUser.observerName
        : currentUser.observerName;

      const parsedAccuracy = Number(gpsAccuracyM);
      const validAccuracy =
        gpsAccuracyM.trim() !== '' && Number.isFinite(parsedAccuracy) && parsedAccuracy >= 1
          ? Math.min(5000, Math.round(parsedAccuracy))
          : undefined;

      const resolvedCorredor = enCbls
        ? NOMBRE_CORREDOR_CBLS
        : corredorNombre.trim() || 'Otro corredor de Costa Rica';
      const resolvedSitioExterno = enCbls ? '' : sitioExterno.trim();
      const resolvedLocality = enCbls
        ? locality.trim() || 'Sector Corredor Biológico Los Santos'
        : locality.trim() || resolvedSitioExterno || resolvedCorredor;

      let resolvedFotoTemporal: string | undefined = removeExistingPhoto
        ? undefined
        : fotoTemporal || undefined;
      if (photoFile && !resolvedFotoTemporal) {
        resolvedFotoTemporal =
          (await comprimirFotoTemporalCBLS(photoFile, 1280, 0.8)) || undefined;
      }
      const resolvedFotoNombreArchivo = resolvedFotoTemporal
        ? fotoNombreArchivo ||
          generarNombreFotoTemporalCBLS(
            photoFile?.name,
            effectiveIsPorIdentificar
              ? 'por_identificar'
              : effectiveSpecies?.commonName || 'avistamiento',
          )
        : undefined;

      const rawMicrohabitat = microhabitat.trim();
      const resolvedMicrohabitat =
        intent === 'draft'
          ? rawMicrohabitat ||
            (editingSighting?.modoCaptura === 'express'
              ? EXPRESS_PENDING_MICROHABITAT
              : 'Observación directa en campo')
          : !rawMicrohabitat || rawMicrohabitat === EXPRESS_PENDING_MICROHABITAT
            ? 'Observación directa en campo'
            : rawMicrohabitat;

      const appliedAiMatches =
        !effectiveIsPorIdentificar &&
        aiSuggestedApplied !== null &&
        aiSuggestedApplied.speciesId === effectiveSpeciesId;

      const saveResult = await onSave(
        {
          speciesId: effectiveSpeciesId,
          especieId: effectiveIsPorIdentificar ? null : effectiveSpeciesId,
          esPorIdentificar: effectiveIsPorIdentificar,
          nombreComun: effectiveIsPorIdentificar
            ? 'Por identificar'
            : effectiveSpecies?.commonName,
          nombreCientifico: effectiveIsPorIdentificar
            ? 'Taxonomía pendiente'
            : effectiveSpecies?.scientificName,
          individualCount,
          observationMethod,
          tipoEvidencia,
          estatusMigratorio: normalizarEstatusMigratorioCBLS(estatusMigratorio),
          sourceDetail: sourceDetail.trim() || undefined,
          vitalStatus,
          mortality: isMortalityAlert
            ? {
                cause: mortalityCause,
                roadType: mortalityRoadType,
                siteAction: mortalitySiteAction,
              }
            : undefined,
          enCbls,
          ambitoRegistro: enCbls
            ? AMBITO_REGISTRO_CBLS.CBLS
            : AMBITO_REGISTRO_CBLS.EXTERNO,
          regionBiogeografica,
          alertaRangoGeografico: rangeAlert.fueraDeRangoCbls,
          revisionPrioritaria: rangeAlert.fueraDeRangoCbls,
          requiereCuraduria:
            effectiveIsPorIdentificar ||
            rangeAlert.fueraDeRangoCbls ||
            appliedAiMatches ||
            undefined,
          preSugeridaPorIA: appliedAiMatches ? true : undefined,
          confianzaSugerenciaIA: appliedAiMatches
            ? aiSuggestedApplied.confianza
            : undefined,
          corredorNombre: resolvedCorredor,
          sitioExterno: resolvedSitioExterno || undefined,
          canton: enCbls ? canton : undefined,
          gpsAccuracyM: validAccuracy,
          idCertainty:
            effectiveIsPorIdentificar || rangeAlert.fueraDeRangoCbls
              ? 'Requiere revisión curatorial'
              : idCertainty,
          demography:
            selectedDemography.length > 0 ? selectedDemography.join(', ') : undefined,
          behavior: selectedBehavior.length > 0 ? selectedBehavior.join(', ') : undefined,
          observedDate,
          observedTime,
          observer: effectiveObserver,
          latitude,
          longitude,
          elevationM: validatedElevation,
          locality: resolvedLocality,
          holdridgeZone:
            holdridgeZone || estimarHoldridgeIdPorAltitudCBLS(validatedElevation),
          microhabitat: resolvedMicrohabitat,
          notes: notes.trim() || undefined,
          weatherCondition,
          photoUrl: photoUrl.trim() || undefined,
          videoUrl: videoUrl.trim() || undefined,
          audioUrl: audioUrl.trim() || undefined,
          estadoValidacion:
            intent === 'draft'
              ? ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
              : isEditing &&
                  editingSighting &&
                  esAvistamientoVerificado(editingSighting)
                ? editingSighting.estadoValidacion
                : ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
          modoCaptura:
            intent === 'draft'
              ? editingSighting?.modoCaptura || 'completo'
              : 'completo',
          fotoTemporal: resolvedFotoTemporal,
          fotoNombreArchivo: resolvedFotoNombreArchivo,
        },
        {
          photoFile,
          videoFile,
          audioBlob,
          audioMimeType,
          removeExistingPhoto,
          removeExistingVideo,
          removeExistingAudio,
        },
      );
      if (saveResult === false) {
        setSaveError(
          'No se pudo guardar el avistamiento. Verifica tus permisos o intenta nuevamente.',
        );
        return;
      }
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message
          ? err.message
          : 'Ocurrió un problema al guardar el registro. Puedes reintentar o usar "Enviar así".',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const intent: 'draft' | 'send' = effectiveCreateAsDraft ? 'draft' : 'send';
    await performSave(intent);
  };

  const isEditingDraftOrExpress =
    isEditing &&
    editingSighting &&
    esAvistamientoPorCompletarCBLS(editingSighting, selectedSpecies);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sighting-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/90 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Surface
        ref={dialogRef}
        elevated
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl sm:rounded-card"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0 space-y-1">
            <h2 id="sighting-dialog-title" className="text-lg font-semibold text-foreground">
              {isEditing
                ? isEditingDraftOrExpress
                  ? 'Completar y editar registro de campo'
                  : 'Editar avistamiento registrado'
                : 'Registrar avistamiento en campo'}
            </h2>
            <p className="text-xs text-muted">
              {isEditing ? 'Editando como:' : 'Brigadista registrado en el equipo:'}{' '}
              <span className="font-semibold text-primary">
                {currentUser?.observerName || 'Sin identificar'}
              </span>
            </p>
            {isEditing && editingSighting && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {editingSighting.modoCaptura === 'express' && (
                  <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                    Captura Express
                  </span>
                )}
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    esAvistamientoVerificado(editingSighting)
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : isEditingLocalDraft
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                        : 'border-emerald-800/80 bg-[#071711] text-emerald-200/80'
                  }`}
                >
                  {esAvistamientoVerificado(editingSighting)
                    ? `Estado actual: Verificado (${editingSighting.validadoPor || 'CBLS'})`
                    : isEditingLocalDraft
                      ? 'Borrador local · Sin enviar a Curaduría'
                      : 'Estado actual: Pendiente de revisión / Curaduría'}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                    editingSighting.synced
                      ? 'border-secondary/35 bg-secondary/10 text-secondary'
                      : isEditingLocalDraft
                        ? 'border-amber-400/45 bg-amber-500/10 text-amber-200'
                        : 'border-coral/45 bg-coral/15 text-coral'
                  }`}
                >
                  {editingSighting.synced
                    ? 'Sincronizado en nube'
                    : isEditingLocalDraft
                      ? 'Guardado solo en este dispositivo'
                      : 'Offline · En cola local'}
                </span>
              </div>
            )}
          </div>
          <Button tone="ghost" onClick={onClose} aria-label="Cerrar ventana">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {isEditing &&
            editingSighting &&
            esAvistamientoDevueltoOPendienteSp(editingSighting) && (
              <CurationReturnBanner sighting={editingSighting} />
            )}
          {isEditingLocalDraft && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/50 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p className="leading-relaxed">
                <strong>Borrador local en revisión:</strong> todavía no se ha enviado a
                Curaduría. Revisa tu foto, edita o completa cualquier dato y pulsa{' '}
                <strong>«Confirmar y enviar a curaduría»</strong> cuando esté listo.
              </p>
            </div>
          )}
          {isVerifiedEditRevertingToReview && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-400/60 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <p className="leading-relaxed">
                Este avistamiento ya estaba <strong>Verificado</strong>. Al modificar la
                especie, el ámbito (CBLS / Externo) o el tipo de evidencia, al guardar volverá
                automáticamente a <strong>Pendiente de Curaduría</strong> para proteger los
                conteos oficiales y los 13 rangos.
              </p>
            </div>
          )}
          {!currentUser && (
            <div className="rounded-control border border-coral bg-coral/15 p-3 text-xs text-foreground flex items-center justify-between">
              <span>Debes ingresar tu nombre y código autorizado antes de registrar.</span>
              <Button tone="coral" onClick={onRequestUserSession} className="min-h-8 text-xs py-1">
                Identificarme
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Especie observada" htmlFor="obs-species" className="sm:col-span-2">
              {speciesList.length > 8 && (
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    placeholder="Buscar especie entre la lista de muestra..."
                    value={speciesSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSpeciesSearch(val);
                      const q = val.trim().toLowerCase();
                      const firstMatch = speciesList.find(
                        (sp) =>
                          sp.commonName.toLowerCase().includes(q) ||
                          sp.scientificName.toLowerCase().includes(q) ||
                          sp.catalogCode.toLowerCase().includes(q),
                      );
                      if (firstMatch) {
                        setSpeciesId(firstMatch.id);
                      }
                    }}
                    className={`${inputClassName} min-h-9 pl-9 text-xs`}
                  />
                </div>
              )}
              <select
                id="obs-species"
                autoFocus
                value={speciesId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSpeciesId(nextId);
                  setAiSuggestedApplied((prev) =>
                    prev?.speciesId === nextId ? prev : null,
                  );
                  const nextSp = speciesList.find((s) => s.id === nextId);
                  if (nextSp && !userEditedMigratoryRef.current) {
                    setEstatusMigratorio(
                      normalizarEstatusMigratorioCBLS(nextSp.estatusMigratorio),
                    );
                  }
                  if (nextSp && !userEditedRegionRef.current) {
                    setRegionBiogeografica(
                      normalizarRegionBiogeograficaCBLS(nextSp.regionBiogeografica),
                    );
                  }
                }}
                className={inputClassName}
              >
                {(isEditing || isPorIdentificarSelected) && (
                  <option value={UNIDENTIFIED_SPECIES_ID}>
                    Por identificar (enviar a Curaduría taxonómica)
                  </option>
                )}
                {speciesList.length === 0 ? (
                  <option value="">No hay especies catalogadas aún (agrega una primero)</option>
                ) : sortedFilteredSpecies.length === 0 ? (
                  <option value="">Sin coincidencias para &quot;{speciesSearch}&quot;</option>
                ) : (
                  sortedFilteredSpecies.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.commonName} — {sp.scientificName} ({sp.catalogCode})
                    </option>
                  ))
                )}
              </select>
            </Field>

            {/* 1. TIPO DE EVIDENCIA (Selector rápido tipo píldora) */}
            <div className="space-y-2 sm:col-span-2">
              <span className="block text-sm font-medium text-emerald-100/90">
                Tipo de evidencia
              </span>
              <div
                role="radiogroup"
                aria-label="Tipo de evidencia"
                className="flex flex-wrap gap-1.5"
              >
                {TIPOS_EVIDENCIA_CBLS.map((option) => {
                  const active = tipoEvidencia === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setTipoEvidencia(option);
                        if (
                          option === 'Canto / Vocalización' &&
                          observationMethod === 'En persona'
                        ) {
                          setObservationMethod('Bioacústica / Canto');
                        } else if (esRastroIndirectoCBLS(option)) {
                          if (observationMethod === 'En persona') {
                            setObservationMethod('Rastro indirecto');
                          }
                          if (vitalStatus === 'Vivo') {
                            setVitalStatus('Rastro sin individuo');
                          }
                        } else if (option === 'Avistamiento directo') {
                          if (
                            observationMethod === 'Rastro indirecto' ||
                            observationMethod === 'Bioacústica / Canto'
                          ) {
                            setObservationMethod('En persona');
                          }
                          if (vitalStatus === 'Rastro sin individuo') {
                            setVitalStatus('Vivo');
                          }
                        }
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-100'
                          : 'border-emerald-800/70 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-600/60 hover:text-emerald-100'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1B. DETECCIÓN AMPLIADA (Incluye Bioacústica y Rastro indirecto) */}
            <div className="space-y-3 sm:col-span-2">
              <span className="block text-sm font-medium text-emerald-100/90">
                Forma de avistamiento / detección
              </span>
              <div
                role="radiogroup"
                aria-label="Forma de avistamiento"
                className="grid grid-cols-2 gap-2 sm:grid-cols-5"
              >
                {(
                  [
                    {
                      id: 'En persona' as const,
                      label: 'En persona',
                      desc: 'Visual directo',
                      icon: Eye,
                    },
                    {
                      id: 'Bioacústica / Canto' as const,
                      label: 'Bioacústica',
                      desc: 'Canto o llamado',
                      icon: Volume2,
                    },
                    {
                      id: 'Rastro indirecto' as const,
                      label: 'Rastro',
                      desc: 'Huella, excreta, muda',
                      icon: Footprints,
                    },
                    {
                      id: 'Cámara trampa' as const,
                      label: 'Cámara trampa',
                      desc: 'Fototrampeo',
                      icon: Camera,
                    },
                    {
                      id: 'Reporte de tercero' as const,
                      label: 'Reporte externo',
                      desc: 'Terceros / vecino',
                      icon: Users,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = observationMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setObservationMethod(opt.id);
                        if (opt.id === 'Rastro indirecto' && vitalStatus === 'Vivo') {
                          setVitalStatus('Rastro sin individuo');
                        }
                      }}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-emerald-800/70 bg-[#0b1f18] text-emerald-100/85 hover:border-emerald-600/60'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? 'text-emerald-300' : 'text-emerald-400/70'
                          }`}
                        />
                        <span
                          className={`text-xs font-semibold ${
                            active ? 'text-emerald-200' : 'text-emerald-100'
                          }`}
                        >
                          {opt.label}
                        </span>
                      </span>
                      <span className="text-[11px] leading-tight text-emerald-100/60">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(observationMethod === 'Cámara trampa' ||
                observationMethod === 'Reporte de tercero' ||
                observationMethod === 'Rastro indirecto') && (
                <Field
                  label={
                    observationMethod === 'Cámara trampa'
                      ? 'Código o estación de cámara trampa (opcional)'
                      : observationMethod === 'Rastro indirecto'
                        ? 'Tipo de rastro o indicio observado (opcional)'
                        : 'Persona o fuente que reportó el avistamiento (opcional)'
                  }
                  htmlFor="obs-source-detail"
                >
                  <input
                    id="obs-source-detail"
                    type="text"
                    placeholder={
                      observationMethod === 'Cámara trampa'
                        ? 'Ej. Cámara Trampa CT-04 · Paso del Río'
                        : observationMethod === 'Rastro indirecto'
                          ? 'Ej. Huellas frescas en barro, excreta, plumas o muda de piel'
                          : 'Ej. Vecino de la finca / Guía local'
                    }
                    value={sourceDetail}
                    onChange={(e) => setSourceDetail(e.target.value)}
                    className={inputClassName}
                  />
                </Field>
              )}
            </div>

            {/* 2. ESTADO VITAL DEL INDIVIDUO + PANEL CONDICIONAL DE ATROPELLO / MORTALIDAD */}
            <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-emerald-100/90">
                  Condición / Estado vital del espécimen
                </span>
                <span className="text-[11px] text-emerald-300/70">
                  Monitoreo vial y amenazas
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Condición o estado vital del espécimen"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {(
                  [
                    { id: 'Vivo' as const, label: 'Vivo / Activo', tone: 'emerald' as const },
                    {
                      id: 'Muerto / Atropellado' as const,
                      label: 'Muerto / Atropello',
                      tone: 'rose' as const,
                    },
                    {
                      id: 'Herido / Rescate' as const,
                      label: 'Herido / Rescate',
                      tone: 'amber' as const,
                    },
                    {
                      id: 'Rastro sin individuo' as const,
                      label: 'Solo rastro',
                      tone: 'emerald' as const,
                    },
                  ] as const
                ).map((opt) => {
                  const active = vitalStatus === opt.id;
                  const activeClass =
                    opt.tone === 'rose'
                      ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                      : opt.tone === 'amber'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
                  const hoverClass =
                    opt.tone === 'rose'
                      ? 'hover:border-rose-400/60'
                      : opt.tone === 'amber'
                        ? 'hover:border-amber-400/60'
                        : 'hover:border-emerald-500/60';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setVitalStatus(opt.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? activeClass
                          : `border-emerald-800/70 bg-[#0b1f18] text-emerald-100/80 ${hoverClass}`
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {isMortalityAlert && (
                <div className="grid grid-cols-1 gap-3 border-t border-rose-500/25 pt-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="obs-mortality-cause"
                      className="mb-1 block text-xs text-rose-200/90"
                    >
                      Causa probable
                    </label>
                    <select
                      id="obs-mortality-cause"
                      value={mortalityCause}
                      onChange={(e) => setMortalityCause(e.target.value)}
                      className="w-full rounded-lg border border-rose-500/30 bg-[#0d221b] px-3 py-2 text-xs text-emerald-50 focus:border-rose-400 focus:outline-none"
                    >
                      <option value="Atropello vehicular">Atropello vehicular</option>
                      <option value="Persecución humana">
                        Persecución / matanza (ej. serpientes)
                      </option>
                      <option value="Depredación animal doméstico">
                        Ataque perro / gato doméstico
                      </option>
                      <option value="Electrocución / tendido">
                        Electrocución / cableado
                      </option>
                      <option value="Colisión infraestructura">
                        Choque contra ventana / malla
                      </option>
                      <option value="Depredación natural">Depredación natural</option>
                      <option value="Causa desconocida">Causa desconocida</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="obs-mortality-road"
                      className="mb-1 block text-xs text-rose-200/90"
                    >
                      Tipo de vía / entorno
                    </label>
                    <select
                      id="obs-mortality-road"
                      value={mortalityRoadType}
                      onChange={(e) => setMortalityRoadType(e.target.value)}
                      className="w-full rounded-lg border border-rose-500/30 bg-[#0d221b] px-3 py-2 text-xs text-emerald-50 focus:border-rose-400 focus:outline-none"
                    >
                      <option value="Carretera asfaltada principal">
                        Carretera asfaltada (Ruta Nacional)
                      </option>
                      <option value="Calle cantonal / lastre">
                        Calle cantonal / lastre
                      </option>
                      <option value="Camino interno de finca">
                        Camino interno de finca / cafetal
                      </option>
                      <option value="Cruce de quebrada / puente">
                        Cruce de quebrada / alcantarilla
                      </option>
                      <option value="Sendero / bosque">
                        Sendero / interior de bosque
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="obs-mortality-action"
                      className="mb-1 block text-xs text-rose-200/90"
                    >
                      Acción en sitio
                    </label>
                    <select
                      id="obs-mortality-action"
                      value={mortalitySiteAction}
                      onChange={(e) => setMortalitySiteAction(e.target.value)}
                      className="w-full rounded-lg border border-rose-500/30 bg-[#0d221b] px-3 py-2 text-xs text-emerald-50 focus:border-rose-400 focus:outline-none"
                    >
                      <option value="Retirado de la calzada">
                        Retirado de la calzada (evitar carroñeros)
                      </option>
                      <option value="Dejado in situ">Dejado in situ (solo registro)</option>
                      <option value="Reportado a SINAC / 911">
                        Reportado a SINAC / Bomberos / 9-1-1
                      </option>
                      <option value="Traslado a centro de rescate">
                        Trasladado a centro de rescate
                      </option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* 2A. ESTATUS MIGRATORIO (sin requisito de audio/canto) */}
            <div className="space-y-2.5 rounded-xl border border-emerald-800/60 bg-[#091a14] p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-emerald-100/90">
                  Estatus migratorio
                </span>
                <span className="text-[11px] text-emerald-300/75">
                  Por defecto: Por confirmar · No requiere grabación de audio
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Estatus migratorio del registro"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {ESTATUS_MIGRATORIO_OPTIONS.map((opt) => {
                  const active = estatusMigratorio === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        userEditedMigratoryRef.current = true;
                        setEstatusMigratorio(opt.value);
                      }}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-emerald-800/70 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-500/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2B. CONTEXTO GEOGRÁFICO: DENTRO DEL CBLS VS. OTRO CORREDOR DE CR */}
            <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-[#091a14] p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-100">
                  Contexto geográfico del avistamiento
                </span>
                <span
                  className={`font-mono text-[10px] ${
                    enCbls ? 'text-emerald-300/85' : 'text-amber-200/90'
                  }`}
                >
                  {enCbls
                    ? 'Ámbito CBLS · Suma a rangos, medallas y méritos al verificarse'
                    : 'Ámbito externo · Bitácora separada, nunca suma a rangos ni medallas CBLS'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={enCbls}
                  onClick={() => setEnCbls(true)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    enCbls
                      ? 'border-emerald-400 bg-emerald-500/18 text-white shadow-sm'
                      : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Corredor Biológico Los Santos (CBLS)
                  </span>
                  <span className="block text-[11px] text-emerald-200/75">
                    Tarrazú / Dota / León Cortés
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={!enCbls}
                  onClick={() => setEnCbls(false)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    !enCbls
                      ? 'border-amber-400/80 bg-amber-500/15 text-amber-50 shadow-sm'
                      : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-amber-500/50'
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Otros sitios / Gira externa
                  </span>
                  <span className="block text-[11px] text-amber-200/75">
                    Otros corredores o rutas CR · Sin mezclar con CBLS
                  </span>
                </button>
              </div>

              {rangeAlert.fueraDeRangoCbls && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border border-rose-400/60 bg-rose-950/35 p-3 text-xs text-rose-100"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div className="space-y-1">
                      <p className="font-bold text-amber-100">
                        {rangeAlert.mensajeAlerta}
                      </p>
                      <p className="text-[11px] leading-relaxed text-rose-100/90">
                        {rangeAlert.motivo}. Si realmente observaste esta especie en la Zona
                        de los Santos, puedes guardar el registro y quedará marcado
                        automáticamente para <strong>revisión curatorial prioritaria</strong>.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => setEnCbls(false)}
                      className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                    >
                      Cambiar a Otros sitios / Gira externa
                    </button>
                    <span className="font-mono text-[10px] text-rose-200/85">
                      Región habitual: {rangeAlert.regionEspecie}
                    </span>
                  </div>
                </div>
              )}

              {!enCbls && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-500/35 bg-amber-950/20 p-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="obs-external-corridor"
                      className="mb-1 block text-xs font-medium text-amber-100"
                    >
                      Corredor biológico o zona de CR
                    </label>
                    <input
                      id="obs-external-corridor"
                      list="cbls-corredores-externos-list"
                      type="text"
                      value={corredorNombre}
                      onChange={(e) => setCorredorNombre(e.target.value)}
                      placeholder="Elegir o escribir corredor de Costa Rica…"
                      className="w-full rounded-xl border border-amber-500/35 bg-[#0b1f18] px-3 py-2 text-xs text-emerald-50 placeholder:text-emerald-300/50 focus:border-amber-400 focus:outline-none"
                    />
                    <datalist id="cbls-corredores-externos-list">
                      {CORREDORES_EXTERNOS_CR.map((corredor) => (
                        <option key={corredor} value={corredor} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label
                      htmlFor="obs-external-site"
                      className="mb-1 block text-xs font-medium text-amber-100"
                    >
                      Sitio específico o cantón
                    </label>
                    <input
                      id="obs-external-site"
                      type="text"
                      value={sitioExterno}
                      onChange={(e) => setSitioExterno(e.target.value)}
                      placeholder="Ej. San Gerardo de Rivas, Pérez Zeledón"
                      className="w-full rounded-xl border border-amber-500/35 bg-[#0b1f18] px-3 py-2 text-xs text-emerald-50 placeholder:text-emerald-300/50 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="obs-region-bio"
                  className="mb-1 block text-xs font-medium text-emerald-100/90"
                >
                  Región biogeográfica del registro
                </label>
                <select
                  id="obs-region-bio"
                  value={regionBiogeografica}
                  onChange={(e) => {
                    userEditedRegionRef.current = true;
                    setRegionBiogeografica(e.target.value as RegionBiogeograficaCBLS);
                  }}
                  className="w-full rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2 text-xs text-emerald-50 focus:border-emerald-400 focus:outline-none"
                >
                  {REGION_BIOGEOGRAFICA_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3. CANTÓN CBLS + PRECISIÓN GPS + CERTEZA TAXONÓMICA */}
            <div className={`grid grid-cols-1 gap-3 sm:col-span-2 ${enCbls ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              {enCbls && (
                <div>
                  <label
                    htmlFor="obs-canton"
                    className="mb-1 block text-xs font-medium text-emerald-100/90"
                  >
                    Cantón Zona de los Santos
                  </label>
                  <select
                    id="obs-canton"
                    value={canton}
                    onChange={(e) => setCanton(e.target.value as SightingCanton)}
                    className="w-full rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2.5 text-sm text-emerald-50 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="Tarrazú">Tarrazú</option>
                    <option value="Dota">Dota</option>
                    <option value="León Cortés Castro">León Cortés Castro</option>
                    <option value="Zona de amortiguamiento">
                      Zona de amortiguamiento / límite
                    </option>
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="obs-gps-accuracy"
                  className="mb-1 block text-xs font-medium text-emerald-100/90"
                >
                  Precisión GPS (± metros)
                </label>
                <div className="flex items-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2.5 focus-within:border-emerald-400">
                  <span className="mr-1.5 text-xs text-emerald-300/70">±</span>
                  <input
                    id="obs-gps-accuracy"
                    type="number"
                    placeholder="8"
                    min={1}
                    max={5000}
                    value={gpsAccuracyM}
                    onChange={(e) => setGpsAccuracyM(e.target.value)}
                    className="w-full bg-transparent font-mono text-sm text-emerald-50 focus:outline-none"
                  />
                  <span className="ml-1 text-xs text-emerald-300/70">m</span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="obs-id-certainty"
                  className="mb-1 block text-xs font-medium text-emerald-100/90"
                >
                  Nivel de certeza ID
                </label>
                <select
                  id="obs-id-certainty"
                  value={idCertainty}
                  onChange={(e) =>
                    setIdCertainty(e.target.value as SightingIdCertainty)
                  }
                  className="w-full rounded-xl border border-emerald-800/70 bg-[#0b1f18] px-3 py-2.5 text-sm text-emerald-50 focus:border-emerald-400 focus:outline-none"
                >
                  <option value="Confirmada en campo">Confirmada en campo</option>
                  <option value="Requiere revisión curatorial">
                    Requiere revisión curatorial
                  </option>
                  <option value="Solo género / familia">Solo género o familia</option>
                </select>
              </div>
            </div>

            {/* 4. DEMOGRAFÍA Y CONDUCTA (CHIPS DE SELECCIÓN MÚLTIPLE RÁPIDA) */}
            <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-emerald-100/90">
                  Edad y sexo (opcional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['Adulto', 'Juvenil / Cría', 'Macho', 'Hembra'] as const).map((item) => {
                    const active = selectedDemography.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleMultiOption(item, setSelectedDemography)}
                        className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/20 font-medium text-emerald-200'
                            : 'border-emerald-800/70 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-600/60'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-emerald-100/90">
                  Actividad / Conducta observada
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: 'Forrajeando', label: 'Forrajeando' },
                      { val: 'Vocalizando', label: 'Vocalizando' },
                      { val: 'En reposo / Percha', label: 'En reposo' },
                      { val: 'Cruzando vía', label: 'Cruzando vía' },
                      { val: 'Anidando / Crías', label: 'Anidando / Crías' },
                    ] as const
                  ).map((item) => {
                    const active = selectedBehavior.includes(item.val);
                    return (
                      <button
                        key={item.val}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleMultiOption(item.val, setSelectedBehavior)}
                        className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/20 font-medium text-emerald-200'
                            : 'border-emerald-800/70 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-600/60'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <Field
              label={
                isPlantSelected
                  ? 'Individuos o parches contabilizados'
                  : 'Individuos contabilizados'
              }
              hint={isPlantSelected ? 'Ejemplares / cobertura' : 'Conteo directo'}
              htmlFor="obs-count"
            >
              <StepperInput
                id="obs-count"
                value={individualCount}
                min={1}
                max={500}
                unit="ind."
                onChange={setIndividualCount}
              />
            </Field>

            <Field label="Condición atmosférica" htmlFor="obs-weather">
              <select
                id="obs-weather"
                value={weatherCondition}
                onChange={(e) =>
                  setWeatherCondition(
                    e.target.value as SightingEntry['weatherCondition'],
                  )
                }
                className={inputClassName}
              >
                <option value="Despejado">Despejado</option>
                <option value="Neblina montana">Neblina montana</option>
                <option value="Lluvia ligera">Lluvia ligera</option>
                <option value="Noche húmeda">Noche húmeda</option>
              </select>
            </Field>

            <Field label="Fecha de observación" htmlFor="obs-date">
              <input
                id="obs-date"
                type="date"
                required
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>

            <Field label="Hora local (24 h)" htmlFor="obs-time">
              <input
                id="obs-time"
                type="time"
                required
                value={observedTime}
                onChange={(e) => setObservedTime(e.target.value)}
                className={`${inputClassName} font-mono`}
              />
            </Field>

            {isEditing && (
              <Field
                label="Brigadista responsable del registro"
                hint={
                  canReassignObserver
                    ? 'Editable por Admin / Coordinador'
                    : 'Autoría protegida'
                }
                htmlFor="obs-observer"
                className="sm:col-span-2"
              >
                <input
                  id="obs-observer"
                  type="text"
                  required
                  readOnly={!canReassignObserver}
                  disabled={!canReassignObserver}
                  value={observerName}
                  onChange={(e) => setObserverName(e.target.value)}
                  className={`${inputClassName} ${!canReassignObserver ? 'opacity-75 cursor-not-allowed' : ''}`}
                />
              </Field>
            )}
          </div>

          {/* Local Offline Camera / Video / Audio Capture + Optional URLs */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">
                Foto, Video y Audio (cámara, grabadora o galería · offline)
              </span>
              <span className="font-mono text-[11px] text-secondary">
                Fotos 1280 px · Video ≤15 MB · Audio ≤8 MB
              </span>
            </div>

            <label className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/45 bg-[#091a14] px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:border-emerald-400 hover:bg-[#0b1f18]">
              <ImagePlus className="h-4 w-4 text-emerald-300" />
              Adjuntar foto, video o audio desde carrete / archivos
              <input
                type="file"
                accept="image/*,video/*,audio/*"
                onChange={handleUnifiedGalleryMediaChange}
                className="sr-only"
              />
            </label>

            {mediaError && (
              <p
                role="alert"
                className="rounded-xl border border-coral/50 bg-coral/10 px-3 py-2 text-xs text-coral"
              >
                {mediaError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Local Photo Capture / Picker */}
              <div className="space-y-2 rounded-control border border-border bg-input/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Fotografía de campo
                  </span>
                  {(photoFile ||
                    ((existingLocalPhotoPreview || editingSighting?.fotoTemporal) &&
                      !removeExistingPhoto)) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
                        setPhotoFile(null);
                        setPhotoPreviewUrl(null);
                        setFotoTemporal(null);
                        setFotoNombreArchivo(null);
                        setCompressingPhoto(false);
                        setAiSuggestedApplied(null);
                        if (existingLocalPhotoPreview || editingSighting?.fotoTemporal) {
                          setRemoveExistingPhoto(true);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-coral hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Quitar
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-primary/40 bg-primary/15 px-3 text-xs font-semibold text-primary hover:bg-primary/25">
                    <Camera className="h-3.5 w-3.5" />
                    Tomar foto
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => {
                        setRemoveExistingPhoto(false);
                        handlePhotoFileChange(e);
                      }}
                      className="sr-only"
                    />
                  </label>
                  <label className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-foreground hover:border-foreground/40">
                    <ImagePlus className="h-3.5 w-3.5 text-secondary" />
                    Galería
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        setRemoveExistingPhoto(false);
                        handlePhotoFileChange(e);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {esRastroIndirectoCBLS(tipoEvidencia) && (
                  <p className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-amber-100/90">
                    {TIP_CAMPO_RASTRO_ESCALA}
                  </p>
                )}

                {photoPreviewUrl && photoFile ? (
                  <div className="space-y-1.5 pt-1">
                    <SpecimenImage
                      src={photoPreviewUrl}
                      alt="Vista previa de fotografía capturada"
                      scientificName={photoFile.name}
                      title="Vista previa de fotografía capturada"
                      subtitle={formatSize(photoFile.size)}
                      className="h-36 w-full rounded-md border border-border"
                    />
                    <p className="truncate font-mono text-[11px] text-secondary">
                      {compressingPhoto
                        ? 'Optimizando fotografía para Curaduría y descarga…'
                        : `${fotoNombreArchivo || photoFile.name} · ${formatSize(photoFile.size)}`}
                    </p>
                    <p className="text-[11px] leading-snug text-emerald-300/75">
                      Disponible para descarga por curadores y se elimina automáticamente al validarse para no ocupar espacio.
                    </p>
                  </div>
                ) : (
                  (existingLocalPhotoPreview ||
                    editingSighting?.fotoTemporal ||
                    photoUrl.trim()) &&
                  !removeExistingPhoto && (
                    <div className="space-y-1.5 pt-1">
                      <SpecimenImage
                        src={
                          existingLocalPhotoPreview ||
                          editingSighting?.fotoTemporal ||
                          photoUrl.trim()
                        }
                        alt="Fotografía guardada en este avistamiento"
                        scientificName="Registro de campo"
                        title="Fotografía del avistamiento"
                        className="h-36 w-full rounded-md border border-border"
                      />
                      <p className="truncate font-mono text-[11px] text-secondary">
                        {existingLocalPhotoPreview
                          ? 'Foto local guardada offline en este dispositivo'
                          : editingSighting?.fotoTemporal
                            ? 'Foto temporal lista para Curaduría (se libera al validarse)'
                            : 'Fotografía sincronizada en el registro'}
                      </p>
                    </div>
                  )
                )}

                <PhotoSpeciesSuggestBox
                  hasPhoto={Boolean(
                    (photoPreviewUrl && photoFile) ||
                      (!removeExistingPhoto &&
                        (existingLocalPhotoPreview || fotoTemporal)),
                  )}
                  fotoTemporal={removeExistingPhoto ? null : fotoTemporal}
                  photoFile={photoFile}
                  existingPhotoUrl={
                    removeExistingPhoto
                      ? null
                      : existingLocalPhotoPreview || editingSighting?.fotoTemporal || null
                  }
                  compressingPhoto={compressingPhoto}
                  isOffline={isOfflineNow}
                  speciesList={speciesList}
                  enCbls={enCbls}
                  regionHint={regionBiogeografica}
                  taxonHint={selectedSpecies?.taxon}
                  elevationM={elevationM}
                  appliedSpeciesId={
                    aiSuggestedApplied?.speciesId === speciesId ? speciesId : null
                  }
                  onApplySuggestion={(cand: PhotoSpeciesCandidate) => {
                    setSpeciesId(cand.speciesId);
                    setSpeciesSearch('');
                    setAiSuggestedApplied({
                      speciesId: cand.speciesId,
                      confianza: cand.confianza,
                    });
                    setIdCertainty('Requiere revisión curatorial');
                    const matchedSp = speciesList.find((s) => s.id === cand.speciesId);
                    if (matchedSp && !userEditedMigratoryRef.current) {
                      setEstatusMigratorio(
                        normalizarEstatusMigratorioCBLS(
                          matchedSp.estatusMigratorio,
                        ),
                      );
                    }
                    if (matchedSp && !userEditedRegionRef.current) {
                      setRegionBiogeografica(
                        normalizarRegionBiogeograficaCBLS(
                          matchedSp.regionBiogeografica,
                        ),
                      );
                    }
                  }}
                />
              </div>

              {/* Local Video Capture / Picker */}
              <div className="space-y-2 rounded-control border border-border bg-input/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Video de campo
                  </span>
                  {(videoFile || (existingLocalVideoPreview && !removeExistingVideo)) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
                        setVideoFile(null);
                        setVideoPreviewUrl(null);
                        if (existingLocalVideoPreview) {
                          setRemoveExistingVideo(true);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-coral hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Quitar
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-primary/40 bg-primary/15 px-3 text-xs font-semibold text-primary hover:bg-primary/25">
                    <Video className="h-3.5 w-3.5" />
                    Grabar video
                    <input
                      type="file"
                      accept="video/*"
                      capture="environment"
                      onChange={(e) => {
                        setRemoveExistingVideo(false);
                        handleVideoFileChange(e);
                      }}
                      className="sr-only"
                    />
                  </label>
                  <label className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-medium text-foreground hover:border-foreground/40">
                    <Video className="h-3.5 w-3.5 text-secondary" />
                    Archivo
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => {
                        setRemoveExistingVideo(false);
                        handleVideoFileChange(e);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {videoPreviewUrl && videoFile ? (
                  <div className="space-y-1.5 pt-1">
                    <video
                      src={videoPreviewUrl}
                      controls
                      className="h-28 w-full rounded-md border border-border bg-black object-cover"
                    />
                    <p className="truncate font-mono text-[11px] text-secondary">
                      {videoFile.name} · {formatSize(videoFile.size)}
                    </p>
                  </div>
                ) : (
                  existingLocalVideoPreview &&
                  !removeExistingVideo && (
                    <div className="space-y-1.5 pt-1">
                      <video
                        src={existingLocalVideoPreview}
                        controls
                        className="h-28 w-full rounded-md border border-border bg-black object-cover"
                      />
                      <p className="truncate font-mono text-[11px] text-secondary">
                        Video local guardado en el dispositivo
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* 5. GRABADORA DE AUDIO BIOACÚSTICO OFFLINE EN CAMPO */}
            <div className="rounded-xl border border-emerald-800/60 bg-[#091a14] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
                  <Mic
                    className={`h-3.5 w-3.5 ${
                      isRecordingAudio ? 'animate-pulse text-rose-400' : 'text-emerald-300'
                    }`}
                  />
                  Audio / Canto en campo (Offline)
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-emerald-300/80">
                    {isRecordingAudio
                      ? `Grabando ${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(recordingSeconds % 60).padStart(2, '0')}`
                      : audioRecorderStatus}
                  </span>
                  {(audioBlob || (existingLocalAudioPreview && !removeExistingAudio)) &&
                    !isRecordingAudio && (
                      <button
                        type="button"
                        onClick={() => {
                          if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
                          setAudioBlob(null);
                          setAudioPreviewUrl(null);
                          if (existingLocalAudioPreview) {
                            setRemoveExistingAudio(true);
                          }
                          setAudioRecorderStatus('Listo para grabar');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-coral hover:underline"
                      >
                        <Trash2 className="h-3 w-3" /> Quitar
                      </button>
                    )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleStartAudioRecording()}
                  disabled={isRecordingAudio}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40"
                >
                  <Mic className="h-3.5 w-3.5 text-emerald-300" />
                  Grabar canto
                </button>
                <button
                  type="button"
                  onClick={handleStopAudioRecording}
                  disabled={!isRecordingAudio}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-40"
                >
                  <Square className="h-3 w-3 fill-current" />
                  Detener
                </button>
                <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-800/80 bg-[#0b1f18] px-3 py-2 text-xs font-medium text-emerald-100 transition hover:border-emerald-500/60">
                  <Headphones className="h-3.5 w-3.5 text-emerald-300" />
                  Subir archivo
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileChange}
                    className="sr-only"
                  />
                </label>
                {(audioPreviewUrl || (existingLocalAudioPreview && !removeExistingAudio)) && (
                  <audio
                    src={audioPreviewUrl || existingLocalAudioPreview || undefined}
                    controls
                    className="h-8 max-w-full flex-1 min-w-[200px]"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Foto externa (URL opcional)" htmlFor="obs-photo-url">
                <div className="relative">
                  <input
                    id="obs-photo-url"
                    type="url"
                    placeholder="https://.../foto.jpg"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className={`${inputClassName} pr-9 text-xs`}
                  />
                  <Camera className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                </div>
              </Field>

              <Field label="Video externo (URL opcional)" htmlFor="obs-video-url">
                <div className="relative">
                  <input
                    id="obs-video-url"
                    type="url"
                    placeholder="https://.../video.mp4"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className={`${inputClassName} pr-9 text-xs`}
                  />
                  <Video className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                </div>
              </Field>

              <Field label="Audio / Canto (URL opcional)" htmlFor="obs-audio-url">
                <div className="relative">
                  <input
                    id="obs-audio-url"
                    type="url"
                    placeholder="https://.../canto.mp3"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    className={`${inputClassName} pr-9 text-xs`}
                  />
                  <Headphones className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                </div>
              </Field>
            </div>
          </div>

          <div className="space-y-4 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <MapPin className="h-4 w-4 text-primary" />
                Coordenadas WGS84 y Zona de Vida Holdridge
              </span>
              <Button tone="secondary" onClick={handleCaptureGps}>
                <Compass className="h-4 w-4" />
                Capturar GPS satelital
              </Button>
            </div>

            {gpsStatus && (
              <p role="status" className="font-mono text-xs text-secondary">
                {gpsStatus}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Latitud (°N)" htmlFor="obs-lat">
                <input
                  id="obs-lat"
                  name="latitud"
                  data-campo="latitud"
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={latitude}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) setLatitude(v);
                  }}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>

              <Field label="Longitud (°W)" htmlFor="obs-lon">
                <input
                  id="obs-lon"
                  name="longitud"
                  data-campo="longitud"
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={longitude}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v)) setLongitude(v);
                  }}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </Field>

              <Field label="Altitud (m s.n.m.)" hint="Auto-Holdridge" htmlFor="obs-alt">
                <div className="space-y-1.5">
                  <div
                    className={`flex min-h-12 items-stretch rounded-control border bg-input transition-colors ${
                      elevationError ? 'border-coral' : 'border-border'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label="Disminuir altitud en 20 metros"
                      onClick={() => handleStepElevation(-20)}
                      disabled={(normalizarAltitudCBLS(elevationInput) ?? 0) <= 0}
                      className="flex min-w-11 items-center justify-center border-r border-border text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <div className="flex flex-1 items-center justify-center gap-1.5 px-2.5">
                      <input
                        ref={elevationInputRef}
                        id="obs-alt"
                        name="altitud"
                        data-campo="altitud"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={4000}
                        step={1}
                        placeholder="Ej. 1437"
                        value={elevationInput}
                        aria-invalid={Boolean(elevationError)}
                        onChange={(e) =>
                          handleElevationInputChange(
                            e.target.value,
                            e.nativeEvent.isTrusted,
                          )
                        }
                        className="w-full bg-transparent text-center font-mono text-base font-medium tabular-nums text-foreground placeholder:text-muted/50 focus:outline-none"
                      />
                      <span className="shrink-0 font-mono text-xs text-muted">m</span>
                    </div>
                    <button
                      type="button"
                      aria-label="Aumentar altitud en 20 metros"
                      onClick={() => handleStepElevation(20)}
                      disabled={(normalizarAltitudCBLS(elevationInput) ?? 0) >= 4000}
                      className="flex min-w-11 items-center justify-center border-l border-border text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  {elevationError ? (
                    <p role="alert" className="text-[11px] leading-snug text-coral">
                      {elevationError}
                    </p>
                  ) : fetchingElevation || elevationSyncNote ? (
                    <p
                      role="status"
                      className="font-mono text-[10px] leading-snug text-emerald-300/85"
                    >
                      {fetchingElevation
                        ? 'Consultando altitud del punto…'
                        : elevationSyncNote}
                    </p>
                  ) : null}
                </div>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Zona de Vida Holdridge" htmlFor="obs-holdridge">
                <select
                  id="obs-holdridge"
                  name="zonaVida"
                  data-campo="zonaVida"
                  value={holdridgeZone}
                  onChange={(e) => {
                    if (e.nativeEvent.isTrusted) {
                      userEditedZoneRef.current = true;
                    }
                    setHoldridgeZone(e.target.value as HoldridgeZoneId);
                  }}
                  className={inputClassName}
                >
                  {HOLDRIDGE_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} ({z.minElevation}–{z.maxElevation} m)
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Localidad / Sector CBLS" htmlFor="obs-locality">
                <input
                  id="obs-locality"
                  name="localidad"
                  data-campo="localidad"
                  type="text"
                  required
                  placeholder="Ej. Sendero Los Quetzales, San Gerardo de Dota"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className={inputClassName}
                />
              </Field>

              <Field
                label={
                  isPlantSelected
                    ? 'Sustrato, forófito y exposición lumínica'
                    : 'Microhábitat y sustrato'
                }
                htmlFor="obs-microhabitat"
                className="sm:col-span-2"
              >
                <input
                  id="obs-microhabitat"
                  type="text"
                  placeholder={
                    isPlantSelected
                      ? 'Ej. Epífito sobre tronco de roble, suelo humífero o talud húmedo'
                      : 'Ej. Sotobosque húmedo sobre vegetación epífita'
                  }
                  value={microhabitat}
                  onChange={(e) => setMicrohabitat(e.target.value)}
                  className={inputClassName}
                />
              </Field>

              <Field
                label="Notas y observaciones de campo"
                hint={
                  isPlantSelected
                    ? 'Fenología (floración, frutos, esporofitos), polinizadores o estado del sustrato'
                    : 'Comportamiento, huellas, clima, vocalización u otros detalles'
                }
                htmlFor="obs-notes"
                className="sm:col-span-2"
              >
                <textarea
                  id="obs-notes"
                  rows={3}
                  placeholder={
                    isPlantSelected
                      ? 'Ej. Individuo adulto con botones florales y frutos verdes, presencia de musgo y epífitas asociadas...'
                      : 'Ej. Individuo adulto desplazándose por sendero húmedo a las 06:15, huellas frescas hacia quebrada...'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={textareaClassName}
                />
              </Field>
            </div>
          </div>

          {rangeAlert.fueraDeRangoCbls && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/55 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-100"
            >
              <span className="flex items-center gap-2 font-semibold text-amber-100">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                {rangeAlert.mensajeAlerta}
              </span>
              <button
                type="button"
                onClick={() => setEnCbls(false)}
                className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
              >
                Mover a Otros sitios / Gira
              </button>
            </div>
          )}

          {!isEditing && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-100">
              <input
                type="checkbox"
                checked={effectiveCreateAsDraft}
                disabled={isOfflineNow}
                onChange={(e) => setSaveAsDraft(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400/60 bg-[#071711] accent-amber-400"
              />
              <span className="leading-snug">
                <strong className="font-semibold text-amber-100">
                  Guardar borrador para editar en casa
                </strong>
                <span className="mt-0.5 block text-[11px] text-amber-200/80">
                  {isOfflineNow
                    ? 'Sin internet: se guardará temporalmente como borrador local en IndexedDB sin enviarse a Curaduría hasta que lo revises, edites y confirmes el envío.'
                    : 'Déjalo guardado temporalmente en tu dispositivo para revisarlo, editar los datos y enviarlo a Curaduría después.'}
                </span>
              </span>
            </label>
          )}

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-coral/50 bg-coral/15 px-3.5 py-2.5 text-xs text-coral"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button tone="quiet" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            {isEditingLocalDraft && (
              <Button
                tone="quiet"
                type="button"
                disabled={
                  !currentUser ||
                  !canEditCurrentSighting ||
                  compressingPhoto ||
                  saving
                }
                onClick={() => void performSave('draft')}
                className="border-amber-400/50 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20"
              >
                {saving ? 'Guardando…' : 'Guardar borrador'}
              </Button>
            )}
            {(!isEditing || isEditingLocalDraft || isEditingDraftOrExpress) && (
              <Button
                tone="quiet"
                type="button"
                disabled={
                  !currentUser ||
                  (isEditing && !canEditCurrentSighting) ||
                  compressingPhoto ||
                  saving
                }
                onClick={() => void performSave('send-as-is')}
                title="Enviar el registro tal como está, aunque falten campos opcionales por completar"
                className="inline-flex items-center gap-1.5 border-emerald-400/55 bg-emerald-500/15 font-semibold text-emerald-100 hover:bg-emerald-500/25"
              >
                <Send className="h-3.5 w-3.5" />
                {saving ? 'Enviando…' : 'Enviar así'}
              </Button>
            )}
            <Button
              tone="primary"
              type="submit"
              disabled={
                !speciesId ||
                !currentUser ||
                (isEditing && !canEditCurrentSighting) ||
                compressingPhoto ||
                saving
              }
            >
              {saving
                ? 'Guardando…'
                : compressingPhoto
                  ? 'Preparando fotografía…'
                  : isEditingLocalDraft
                    ? 'Confirmar y enviar a curaduría'
                    : isEditing
                      ? isEditingDraftOrExpress
                        ? 'Guardar y completar registro'
                        : 'Guardar cambios del avistamiento'
                      : effectiveCreateAsDraft
                        ? 'Guardar borrador local'
                        : 'Guardar avistamiento en bitácora'}
            </Button>
          </div>
        </form>
      </Surface>
    </div>
  );
};
