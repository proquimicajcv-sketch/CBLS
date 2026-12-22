import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Compass,
  Footprints,
  Headphones,
  HelpCircle,
  ImagePlus,
  MapPin,
  Mic,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  UserCheck,
  Video,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { SightingMediaInput } from '../hooks/useCblsStore';
import type {
  EstatusMigratorioCBLS,
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  TipoEvidenciaAvistamiento,
  UserSession,
} from '../types/cbls';
import {
  CORREDORES_EXTERNOS_CR,
  NOMBRE_CORREDOR_CBLS,
} from '../utils/corredoresCr';
import {
  AMBITO_REGISTRO_CBLS,
  evaluarAlertaRangoGeograficoCBLS,
} from '../utils/biogeographicRegion';
import {
  detectHoldridgeZoneByElevation,
  estimateCblsElevationFromCoords,
} from '../utils/ecology';
import { ESTADOS_VALIDACION_CBLS } from '../utils/brigadistas';
import { esEspecieSalamandraCBLS } from '../utils/academiaSalamandrasData';
import {
  armarRegistroCapturaExpressCBLS,
  comprimirFotoTemporalCBLS,
  generarNombreFotoTemporalCBLS,
} from '../utils/expressPhoto';
import {
  esRastroIndirectoCBLS,
  TIP_CAMPO_RASTRO_ESCALA,
  TIPO_EVIDENCIA_DEFAULT,
  TIPOS_EVIDENCIA_CBLS,
} from '../utils/evidencia';
import {
  estaDentroDelCBLSPorCoords,
  getPuntoMapaActualCBLS,
  inferirCantonPorCoordsCBLS,
  obtenerAltitudRespaldoPorCoordsCBLS,
  obtenerLugarPorCoordsCBLS,
} from '../utils/mapPointSync';
import {
  obtenerGeolocalizacionForzadaCBLS,
  procesarArchivoMultimediaCBLS,
  validarPesoMultimediaCBLS,
} from '../utils/platformCore';
import {
  ESTATUS_MIGRATORIO_CBLS,
  ESTATUS_MIGRATORIO_OPTIONS,
  normalizarEstatusMigratorioCBLS,
} from '../utils/migratoryStatus';
import { Button, inputClassName } from './ui';
import {
  PhotoSpeciesSuggestBox,
  type PhotoSpeciesCandidate,
} from './PhotoSpeciesSuggestBox';
import {
  esUrlHuellaSeguraCBLS,
  MammalTrackGuideModal,
} from './MammalTrackUi';
import {
  esUrlSonidoSeguraCBLS,
  SpeciesSoundGuideModal,
} from './SpeciesSoundUi';

interface ExpressSightingModalProps {
  open: boolean;
  speciesList: SpeciesRecord[];
  initialSpeciesId?: string;
  currentUser: UserSession | null;
  effectiveOffline?: boolean;
  onRequestUserSession: () => void;
  onClose: () => void;
  onSave: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<void> | void;
}

const CANTON_QUICK_ANCHORS: Record<
  SightingCanton,
  { lat: number; lng: number; alt: number; label: string }
> = {
  Tarrazú: {
    lat: 9.6596,
    lng: -84.0225,
    alt: 1450,
    label: 'San Marcos de Tarrazú',
  },
  Dota: {
    lat: 9.6562,
    lng: -83.9722,
    alt: 1550,
    label: 'Santa María de Dota',
  },
  'León Cortés Castro': {
    lat: 9.6878,
    lng: -84.0431,
    alt: 1560,
    label: 'San Pablo de León Cortés',
  },
  'Zona de amortiguamiento': {
    lat: 9.5612,
    lng: -83.8615,
    alt: 2150,
    label: 'Zona de amortiguamiento CBLS',
  },
};

function brigadaToSightingCanton(brigada?: string): SightingCanton {
  if (brigada === 'Tarrazú') return 'Tarrazú';
  if (brigada === 'León Cortés' || brigada === 'León Cortés Castro') {
    return 'León Cortés Castro';
  }
  return 'Dota';
}

export const ExpressSightingModal: React.FC<ExpressSightingModalProps> = ({
  open,
  speciesList,
  initialSpeciesId,
  currentUser,
  effectiveOffline = false,
  onRequestUserSession,
  onClose,
  onSave,
}) => {
  const [speciesSearch, setSpeciesSearch] = useState<string>('');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(
    initialSpeciesId ?? '',
  );
  const [unknownMode, setUnknownMode] = useState<boolean>(false);
  const [unknownHint, setUnknownHint] = useState<string>('');
  const [quickNotes, setQuickNotes] = useState<string>('');
  const [estatusMigratorio, setEstatusMigratorio] =
    useState<EstatusMigratorioCBLS>(ESTATUS_MIGRATORIO_CBLS.POR_CONFIRMAR);
  const [tipoEvidencia, setTipoEvidencia] = useState<TipoEvidenciaAvistamiento>(
    TIPO_EVIDENCIA_DEFAULT,
  );
  const [trackGuideOpen, setTrackGuideOpen] = useState<boolean>(false);
  const [soundGuideOpen, setSoundGuideOpen] = useState<boolean>(false);
  const mammalsWithTrackCount = useMemo(
    () =>
      speciesList.filter(
        (sp) => sp.taxon === 'Mamíferos' && esUrlHuellaSeguraCBLS(sp.huellaUrl),
      ).length,
    [speciesList],
  );
  const speciesWithSoundCount = useMemo(
    () =>
      speciesList.filter((sp) => esUrlSonidoSeguraCBLS(sp.sonidoUrl)).length,
    [speciesList],
  );
  const userEditedMigratoryRef = useRef<boolean>(false);

  // GPS auto-capture & quick adjustment
  const [latitude, setLatitude] = useState<number>(9.6562);
  const [longitude, setLongitude] = useState<number>(-83.9722);
  const [latInput, setLatInput] = useState<string>('9.65620');
  const [lngInput, setLngInput] = useState<string>('-83.97220');
  const [elevationM, setElevationM] = useState<number>(1550);
  const [elevInput, setElevInput] = useState<string>('1550');
  const [holdridgeZone, setHoldridgeZone] = useState<HoldridgeZoneId>('bmh-P');
  const [canton, setCanton] = useState<SightingCanton>('Dota');
  const [enCbls, setEnCbls] = useState<boolean>(true);
  const [corredorNombre, setCorredorNombre] = useState<string>(
    CORREDORES_EXTERNOS_CR[0],
  );
  const [sitioExterno, setSitioExterno] = useState<string>('');
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<string>('Obteniendo ubicación GPS…');
  const [locating, setLocating] = useState<boolean>(false);
  const [detectedPlaceName, setDetectedPlaceName] = useState<string | null>(null);
  const [isCoarseNetworkGps, setIsCoarseNetworkGps] = useState<boolean>(false);
  const [isOutsideCblsGps, setIsOutsideCblsGps] = useState<boolean>(false);
  const [gpsSource, setGpsSource] = useState<'gps' | 'map' | 'manual' | 'fallback'>('gps');
  const [showManualLocation, setShowManualLocation] = useState<boolean>(false);

  // Quick photo + compressed temporary field evidence for Curation
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [fotoTemporal, setFotoTemporal] = useState<string | null>(null);
  const [fotoNombreArchivo, setFotoNombreArchivo] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState<boolean>(false);
  const [aiSuggestedApplied, setAiSuggestedApplied] = useState<{
    speciesId: string;
    confianza: 'Alta' | 'Media' | 'Baja';
  } | null>(null);

  // Quick video (max 15 MB)
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  // Quick audio recorder or uploaded file (max 8 MB)
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [saving, setSaving] = useState<boolean>(false);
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

  const isOfflineNow = effectiveOffline || !browserOnline;
  const effectiveSaveAsDraft = isOfflineNow || saveAsDraft;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const gpsRequestIdRef = useRef<number>(0);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const unifiedMediaInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  const applyCustomLocation = (
    lat: number,
    lng: number,
    alt: number,
    source: 'map' | 'manual' | 'fallback',
    label?: string | null,
    explicitCanton?: SightingCanton,
  ) => {
    gpsRequestIdRef.current += 1;
    setLocating(false);
    const clampedAlt = Math.max(0, Math.min(3820, Math.round(alt)));
    const insideCbls = estaDentroDelCBLSPorCoords(lat, lng);
    const resolvedCanton =
      explicitCanton ?? (insideCbls ? inferirCantonPorCoordsCBLS(lat, lng) : canton);

    setLatitude(lat);
    setLongitude(lng);
    setLatInput(lat.toFixed(5));
    setLngInput(lng.toFixed(5));
    setElevationM(clampedAlt);
    setElevInput(String(clampedAlt));
    setHoldridgeZone(detectHoldridgeZoneByElevation(clampedAlt));
    if (insideCbls || explicitCanton) {
      setCanton(resolvedCanton);
    }
    setGpsAccuracyM(undefined);
    setIsCoarseNetworkGps(false);
    setIsOutsideCblsGps(!insideCbls);
    setGpsSource(source);
    setDetectedPlaceName(label ?? null);
    setGpsStatus(
      `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${clampedAlt.toLocaleString('es-CR')} m`,
    );
  };

  const fetchAutoGps = () => {
    const reqId = ++gpsRequestIdRef.current;
    const defaultCanton = brigadaToSightingCanton(currentUser?.brigada);
    const defaultAnchor = CANTON_QUICK_ANCHORS[defaultCanton];

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      applyCustomLocation(
        defaultAnchor.lat,
        defaultAnchor.lng,
        defaultAnchor.alt,
        'fallback',
        defaultAnchor.label,
        defaultCanton,
      );
      setGpsStatus('GPS no disponible · Ajusta tu ubicación manualmente');
      setShowManualLocation(true);
      return;
    }

    setLocating(true);
    setGpsStatus('Refinando señal GPS satelital…');
    void obtenerGeolocalizacionForzadaCBLS()
      .then((ubic) => {
        if (reqId !== gpsRequestIdRef.current) return;
        const lat = ubic.lat;
        const lng = ubic.lng;
        const acc = ubic.precisionMetros > 0 ? ubic.precisionMetros : undefined;
        const insideCbls = estaDentroDelCBLSPorCoords(lat, lng);
        const coarse = Boolean(
          ubic.esAproximadaPorRed || (acc !== undefined && acc > 250),
        );
        const elev =
          ubic.altitud > 0
            ? ubic.altitud
            : estimateCblsElevationFromCoords(lat, lng);

        setLatitude(lat);
        setLongitude(lng);
        setLatInput(lat.toFixed(5));
        setLngInput(lng.toFixed(5));
        setElevationM(elev);
        setElevInput(String(elev));
        setHoldridgeZone(detectHoldridgeZoneByElevation(elev));
        if (insideCbls) {
          setCanton(inferirCantonPorCoordsCBLS(lat, lng));
        }
        setGpsAccuracyM(acc);
        setIsCoarseNetworkGps(coarse);
        setIsOutsideCblsGps(!insideCbls);
        setGpsSource('gps');
        setDetectedPlaceName(null);
        setGpsStatus(
          `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${elev.toLocaleString('es-CR')} m`,
        );

        if (ubic.altitud <= 0) {
          void obtenerAltitudRespaldoPorCoordsCBLS(lat, lng).then((resolved) => {
            if (!resolved || reqId !== gpsRequestIdRef.current) return;
            setElevationM(resolved.altitud);
            setElevInput(String(resolved.altitud));
            setHoldridgeZone(detectHoldridgeZoneByElevation(resolved.altitud));
            setGpsStatus(
              `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${resolved.altitud.toLocaleString('es-CR')} m`,
            );
          });
        }

        void obtenerLugarPorCoordsCBLS(lat, lng).then((place) => {
          if (!place || reqId !== gpsRequestIdRef.current) return;
          setDetectedPlaceName(place);
        });
      })
      .catch(() => {
        if (reqId !== gpsRequestIdRef.current) return;
        applyCustomLocation(
          defaultAnchor.lat,
          defaultAnchor.lng,
          defaultAnchor.alt,
          'fallback',
          defaultAnchor.label,
          defaultCanton,
        );
        setGpsStatus('Sin señal GPS ahora · Ajusta tu sector o coordenadas');
        setShowManualLocation(true);
      })
      .finally(() => {
        if (reqId === gpsRequestIdRef.current) {
          setLocating(false);
        }
      });
  };

  useEffect(() => {
    if (!open) {
      gpsRequestIdRef.current += 1;
      setTrackGuideOpen(false);
      setSoundGuideOpen(false);
      return;
    }
    const defaultCanton = brigadaToSightingCanton(currentUser?.brigada);
    const defaultAnchor = CANTON_QUICK_ANCHORS[defaultCanton];
    setSelectedSpeciesId(initialSpeciesId ?? '');
    setSpeciesSearch('');
    setUnknownMode(false);
    setUnknownHint('');
    setQuickNotes('');
    setTipoEvidencia(TIPO_EVIDENCIA_DEFAULT);
    setTrackGuideOpen(false);
    setSoundGuideOpen(false);
    setCanton(defaultCanton);
    setLatitude(defaultAnchor.lat);
    setLongitude(defaultAnchor.lng);
    setLatInput(defaultAnchor.lat.toFixed(5));
    setLngInput(defaultAnchor.lng.toFixed(5));
    setElevationM(defaultAnchor.alt);
    setElevInput(String(defaultAnchor.alt));
    setHoldridgeZone(detectHoldridgeZoneByElevation(defaultAnchor.alt));
    setEnCbls(true);
    setCorredorNombre(CORREDORES_EXTERNOS_CR[0]);
    setSitioExterno('');
    setDetectedPlaceName(null);
    setIsCoarseNetworkGps(false);
    setIsOutsideCblsGps(false);
    setShowManualLocation(false);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setFotoTemporal(null);
    setFotoNombreArchivo(null);
    setCompressingPhoto(false);
    setAiSuggestedApplied(null);
    setVideoFile(null);
    setVideoPreviewUrl(null);
    setAudioBlob(null);
    setAudioPreviewUrl(null);
    setAudioError(null);
    setRecordSeconds(0);
    setSaving(false);
    fetchAutoGps();
  }, [open, initialSpeciesId]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  useEffect(() => {
    if (!open && isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }
  }, [open, isRecording]);

  const matchingSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    if (!q) return speciesList.slice(0, 6);
    return speciesList
      .filter(
        (sp) =>
          sp.commonName.toLowerCase().includes(q) ||
          sp.scientificName.toLowerCase().includes(q) ||
          sp.catalogCode.toLowerCase().includes(q) ||
          sp.taxon.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [speciesList, speciesSearch]);

  const selectedSpecies = useMemo(
    () =>
      !unknownMode && selectedSpeciesId
        ? speciesList.find((s) => s.id === selectedSpeciesId) ?? null
        : null,
    [speciesList, selectedSpeciesId, unknownMode],
  );

  const rangeAlert = useMemo(
    () =>
      evaluarAlertaRangoGeograficoCBLS({
        species: selectedSpecies,
        ambitoRegistro: enCbls
          ? AMBITO_REGISTRO_CBLS.CBLS
          : AMBITO_REGISTRO_CBLS.EXTERNO,
        enCbls,
        canton: enCbls ? canton : undefined,
        brigadaUsuario: currentUser?.brigada,
        latitude,
        longitude,
      }),
    [selectedSpecies, enCbls, canton, currentUser?.brigada, latitude, longitude],
  );

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioError(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setFotoTemporal(null);
    setFotoNombreArchivo(
      generarNombreFotoTemporalCBLS(
        file.name,
        selectedSpecies?.commonName || 'por_identificar',
      ),
    );
    setCompressingPhoto(true);
    void procesarArchivoMultimediaCBLS(file)
      .then(async (processed) => {
        const compressedFile = processed?.archivoProcesado || file;
        setPhotoFile(compressedFile);
        const compressed = await comprimirFotoTemporalCBLS(compressedFile, 1280, 0.8);
        setFotoTemporal(compressed);
      })
      .catch(async () => {
        const compressed = await comprimirFotoTemporalCBLS(file, 1280, 0.8);
        setFotoTemporal(compressed);
      })
      .finally(() => {
        setCompressingPhoto(false);
      });
    e.target.value = '';
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeCheck = validarPesoMultimediaCBLS(file, 'video');
    if (!sizeCheck.ok) {
      setAudioError(sizeCheck.error);
      e.target.value = '';
      return;
    }
    setAudioError(null);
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
      setAudioError(sizeCheck.error);
      e.target.value = '';
      return;
    }
    setAudioError(null);
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioBlob(file);
    setAudioPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleUnifiedMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      handlePhotoChange(e);
      return;
    }
    if (file.type.startsWith('video/')) {
      handleVideoChange(e);
      return;
    }
    if (file.type.startsWith('audio/')) {
      handleAudioFileChange(e);
      return;
    }
    setAudioError(
      'Formato no compatible. Selecciona una fotografía, video o archivo de audio.',
    );
    e.target.value = '';
  };

  const toggleRecording = async () => {
    setAudioError(null);
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setAudioError('Este navegador no permite grabar audio en directo.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const sizeCheck = validarPesoMultimediaCBLS(blob, 'audio');
        if (!sizeCheck.ok) {
          setAudioError(sizeCheck.error);
          return;
        }
        if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setAudioError('No se pudo acceder al micrófono. Verifica permisos.');
    }
  };

  const handleExpressSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequestUserSession();
      return;
    }

    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    setSaving(true);
    try {
      const now = new Date();
      const observedDate = now.toISOString().slice(0, 10);
      const observedTime = now.toTimeString().slice(0, 5);

      const sinEspecieConcreta = unknownMode || !selectedSpecies;

      let resolvedFotoTemporal = fotoTemporal;
      if (photoFile && !resolvedFotoTemporal) {
        resolvedFotoTemporal = await comprimirFotoTemporalCBLS(photoFile, 1280, 0.8);
      }
      const resolvedFotoNombre = resolvedFotoTemporal
        ? fotoNombreArchivo ||
          generarNombreFotoTemporalCBLS(
            photoFile?.name,
            sinEspecieConcreta ? 'por_identificar' : selectedSpecies?.commonName,
          )
        : null;

      const expressFields = armarRegistroCapturaExpressCBLS({
        especieSeleccionada: sinEspecieConcreta ? null : selectedSpecies,
        esPorIdentificar: sinEspecieConcreta,
        fotoTemporal: resolvedFotoTemporal,
        fotoNombreArchivo: resolvedFotoNombre,
      });

      const noteParts: string[] = ['[Captura Express]'];
      if (sinEspecieConcreta) {
        noteParts.push(
          unknownHint.trim()
            ? `Por identificar: ${unknownHint.trim()}.`
            : 'Especie pendiente de identificación curatorial.',
        );
      }
      if (quickNotes.trim()) {
        noteParts.push(quickNotes.trim());
      }

      const observationMethod =
        tipoEvidencia === 'Canto / Vocalización'
          ? 'Bioacústica / Canto'
          : esRastroIndirectoCBLS(tipoEvidencia)
            ? 'Rastro indirecto'
            : audioBlob && !photoFile && !videoFile
              ? 'Bioacústica / Canto'
              : 'En persona';

      const mediaInput: SightingMediaInput | undefined =
        photoFile || videoFile || audioBlob
          ? {
              photoFile: photoFile ?? undefined,
              videoFile: videoFile ?? undefined,
              audioBlob: audioBlob ?? undefined,
              audioMimeType: audioBlob ? audioBlob.type || 'audio/webm' : undefined,
            }
          : undefined;

      const resolvedCorredor = enCbls
        ? NOMBRE_CORREDOR_CBLS
        : corredorNombre.trim() || 'Otro corredor de Costa Rica';
      const resolvedSitioExterno = enCbls
        ? ''
        : sitioExterno.trim() || detectedPlaceName || '';

      const appliedAiMatches =
        !sinEspecieConcreta &&
        aiSuggestedApplied !== null &&
        aiSuggestedApplied.speciesId === selectedSpeciesId;

      await onSave(
        {
          ...expressFields,
          individualCount: 1,
          observationMethod,
          tipoEvidencia,
          estatusMigratorio: normalizarEstatusMigratorioCBLS(estatusMigratorio),
          vitalStatus: esRastroIndirectoCBLS(tipoEvidencia)
            ? 'Rastro sin individuo'
            : 'Vivo',
          enCbls,
          ambitoRegistro: enCbls
            ? AMBITO_REGISTRO_CBLS.CBLS
            : AMBITO_REGISTRO_CBLS.EXTERNO,
          regionBiogeografica: rangeAlert.regionEspecie,
          alertaRangoGeografico: rangeAlert.fueraDeRangoCbls,
          estadoValidacion: effectiveSaveAsDraft
            ? ESTADOS_VALIDACION_CBLS.BORRADOR_PENDIENTE
            : ESTADOS_VALIDACION_CBLS.PENDIENTE_REVISION,
          revisionPrioritaria: rangeAlert.fueraDeRangoCbls,
          requiereCuraduria:
            sinEspecieConcreta ||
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
          gpsAccuracyM,
          idCertainty:
            sinEspecieConcreta || rangeAlert.fueraDeRangoCbls || appliedAiMatches
              ? 'Requiere revisión curatorial'
              : 'Confirmada en campo',
          observedDate,
          observedTime,
          observer: currentUser.observerName,
          observerCode: currentUser.observerCode,
          latitude,
          longitude,
          elevationM,
          locality: enCbls
            ? detectedPlaceName && !isOutsideCblsGps
              ? `${detectedPlaceName} · ${canton}`
              : `Campo Express · ${canton}`
            : resolvedSitioExterno || resolvedCorredor,
          holdridgeZone,
          microhabitat: 'Pendiente de completar en edición',
          notes: noteParts.join(' '),
          weatherCondition: 'Despejado',
        },
        mediaInput,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="express-modal-title"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#020805]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl sm:rounded-2xl">
        {/* Top Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Zap className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="express-modal-title"
                className="truncate text-base font-bold text-white"
              >
                Captura Express (15 s)
              </h2>
              <p className="truncate text-xs text-emerald-200/75">
                Guarda rápido en el monte · Completa detalles luego
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar captura express"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 transition hover:border-emerald-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleExpressSave}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            {/* Active Brigadista */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-800/60 bg-[#0b1f18] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] text-emerald-300/75">Brigadista</p>
                <p className="truncate text-xs font-semibold text-white">
                  {currentUser?.observerName || 'Sin identificar'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestUserSession}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-700/60 bg-[#071711] px-2.5 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/60"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {currentUser ? 'Cambiar' : 'Ingresar'}
              </button>
            </div>

            {/* Full-Width GPS & Quick Location Adjustment Card */}
            {(() => {
              const mapPoint = getPuntoMapaActualCBLS();
              const hasMapPoint = mapPoint.lat !== null && mapPoint.lng !== null;
              const gpsSourceLabel =
                gpsSource === 'map'
                  ? 'Mapa SIG'
                  : gpsSource === 'manual'
                    ? 'Ubicación ajustada'
                    : gpsSource === 'fallback'
                      ? 'Sector base'
                      : 'GPS';
              const gpsRegionLabel = isOutsideCblsGps
                ? detectedPlaceName
                  ? `Fuera del CBLS · ${detectedPlaceName}`
                  : 'Fuera del CBLS'
                : detectedPlaceName
                  ? `${canton} · ${detectedPlaceName}`
                  : canton;

              const accuracyBadgeClass =
                gpsAccuracyM === undefined
                  ? ''
                  : gpsAccuracyM <= 50
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    : gpsAccuracyM <= 250
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-rose-400/50 bg-rose-500/15 text-rose-200';

              return (
                <div className="space-y-2.5 rounded-xl border border-emerald-800/60 bg-[#0b1f18] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-[11px] font-medium text-emerald-300/85">
                          {gpsSourceLabel} · {gpsRegionLabel}
                        </p>
                        {gpsAccuracyM !== undefined && (
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${accuracyBadgeClass}`}
                          >
                            ±{gpsAccuracyM.toLocaleString('es-CR')} m
                          </span>
                        )}
                      </div>
                      <p className="break-words font-mono text-xs text-emerald-100">
                        {gpsStatus}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowManualLocation((prev) => !prev)}
                        aria-expanded={showManualLocation}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition ${
                          showManualLocation
                            ? 'border-emerald-400 bg-emerald-500/20 text-white'
                            : 'border-emerald-700/60 bg-[#071711] text-emerald-200 hover:border-emerald-400/60'
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Ajustar
                      </button>
                      <button
                        type="button"
                        onClick={fetchAutoGps}
                        disabled={locating}
                        title="Volver a leer GPS satelital"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-700/60 bg-[#071711] text-emerald-300 hover:border-emerald-400/60 disabled:opacity-50"
                      >
                        <Compass
                          className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  {(isCoarseNetworkGps || (isOutsideCblsGps && enCbls)) && (
                    <div className="space-y-2 rounded-lg border border-amber-400/45 bg-amber-950/35 px-2.5 py-2 text-[11px] text-amber-100">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <div className="space-y-1">
                          {isCoarseNetworkGps && (
                            <p>
                              Señal aproximada por Wi-Fi/red (error ±
                              {gpsAccuracyM?.toLocaleString('es-CR') ?? '>250'} m). En
                              computadora o interiores el navegador puede marcar el nodo de
                              tu proveedor (p. ej. San José) en lugar de tu punto real.
                            </p>
                          )}
                          {isOutsideCblsGps && enCbls && (
                            <p>
                              Las coordenadas detectadas caen fuera de los límites del CBLS
                              {detectedPlaceName ? ` (${detectedPlaceName})` : ''}.
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pl-5">
                        <button
                          type="button"
                          onClick={() => setShowManualLocation(true)}
                          className="rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/30"
                        >
                          Ajustar ubicación en CBLS
                        </button>
                        {isOutsideCblsGps && enCbls && (
                          <button
                            type="button"
                            onClick={() => {
                              setEnCbls(false);
                              if (!sitioExterno.trim() && detectedPlaceName) {
                                setSitioExterno(detectedPlaceName);
                              }
                            }}
                            className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30"
                          >
                            Cambiar a Fuera del CBLS
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {showManualLocation && (
                    <div className="space-y-2.5 border-t border-emerald-800/60 pt-2.5">
                      {hasMapPoint && (
                        <button
                          type="button"
                          onClick={() => {
                            const mLat = mapPoint.lat!;
                            const mLng = mapPoint.lng!;
                            const mAlt =
                              mapPoint.altitud ??
                              estimateCblsElevationFromCoords(mLat, mLng);
                            applyCustomLocation(
                              mLat,
                              mLng,
                              mAlt,
                              'map',
                              mapPoint.localidad || null,
                              mapPoint.canton ?? undefined,
                            );
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-2 text-left text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
                        >
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                            Usar último punto del Mapa SIG
                          </span>
                          <span className="font-mono text-[10px] text-emerald-200/85">
                            {mapPoint.lat!.toFixed(4)}, {mapPoint.lng!.toFixed(4)}
                          </span>
                        </button>
                      )}

                      <div>
                        <p className="mb-1.5 text-[11px] font-medium text-emerald-200/80">
                          Ubicar rápido por cantón del CBLS:
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            ['Tarrazú', 'Dota', 'León Cortés Castro'] as SightingCanton[]
                          ).map((c) => {
                            const anchor = CANTON_QUICK_ANCHORS[c];
                            const active = enCbls && !isOutsideCblsGps && canton === c;
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => {
                                  setEnCbls(true);
                                  applyCustomLocation(
                                    anchor.lat,
                                    anchor.lng,
                                    anchor.alt,
                                    'manual',
                                    anchor.label,
                                    c,
                                  );
                                }}
                                className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold transition ${
                                  active
                                    ? 'border-emerald-400 bg-emerald-500/20 text-white'
                                    : 'border-emerald-800/70 bg-[#071711] text-emerald-200 hover:border-emerald-500/60'
                                }`}
                              >
                                {c === 'León Cortés Castro' ? 'León Cortés' : c}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label
                            htmlFor="express-lat"
                            className="mb-1 block text-[10px] font-medium text-emerald-300/80"
                          >
                            Latitud
                          </label>
                          <input
                            id="express-lat"
                            type="text"
                            inputMode="decimal"
                            value={latInput}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setLatInput(raw);
                              const parsed = Number.parseFloat(raw.replace(',', '.'));
                              if (Number.isFinite(parsed) && parsed >= -90 && parsed <= 90) {
                                gpsRequestIdRef.current += 1;
                                setLatitude(parsed);
                                const inside = estaDentroDelCBLSPorCoords(parsed, longitude);
                                setIsOutsideCblsGps(!inside);
                                setIsCoarseNetworkGps(false);
                                setGpsAccuracyM(undefined);
                                setGpsSource('manual');
                                setDetectedPlaceName(null);
                                if (inside) setCanton(inferirCantonPorCoordsCBLS(parsed, longitude));
                                setGpsStatus(
                                  `${parsed.toFixed(5)}, ${longitude.toFixed(5)} · ${elevationM.toLocaleString('es-CR')} m`,
                                );
                              }
                            }}
                            className="w-full rounded-lg border border-emerald-800/80 bg-[#071711] px-2 py-1.5 font-mono text-xs text-emerald-50 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="express-lng"
                            className="mb-1 block text-[10px] font-medium text-emerald-300/80"
                          >
                            Longitud
                          </label>
                          <input
                            id="express-lng"
                            type="text"
                            inputMode="decimal"
                            value={lngInput}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setLngInput(raw);
                              const parsed = Number.parseFloat(raw.replace(',', '.'));
                              if (Number.isFinite(parsed) && parsed >= -180 && parsed <= 180) {
                                gpsRequestIdRef.current += 1;
                                setLongitude(parsed);
                                const inside = estaDentroDelCBLSPorCoords(latitude, parsed);
                                setIsOutsideCblsGps(!inside);
                                setIsCoarseNetworkGps(false);
                                setGpsAccuracyM(undefined);
                                setGpsSource('manual');
                                setDetectedPlaceName(null);
                                if (inside) setCanton(inferirCantonPorCoordsCBLS(latitude, parsed));
                                setGpsStatus(
                                  `${latitude.toFixed(5)}, ${parsed.toFixed(5)} · ${elevationM.toLocaleString('es-CR')} m`,
                                );
                              }
                            }}
                            className="w-full rounded-lg border border-emerald-800/80 bg-[#071711] px-2 py-1.5 font-mono text-xs text-emerald-50 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="express-elev"
                            className="mb-1 block text-[10px] font-medium text-emerald-300/80"
                          >
                            Altitud (m)
                          </label>
                          <input
                            id="express-elev"
                            type="text"
                            inputMode="numeric"
                            value={elevInput}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setElevInput(raw);
                              const parsed = Number.parseInt(raw, 10);
                              if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 3820) {
                                gpsRequestIdRef.current += 1;
                                setElevationM(parsed);
                                setHoldridgeZone(detectHoldridgeZoneByElevation(parsed));
                                setGpsSource('manual');
                                setGpsStatus(
                                  `${latitude.toFixed(5)}, ${longitude.toFixed(5)} · ${parsed.toLocaleString('es-CR')} m`,
                                );
                              }
                            }}
                            className="w-full rounded-lg border border-emerald-800/80 bg-[#071711] px-2 py-1.5 font-mono text-xs text-emerald-50 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Geographic Context Selector: Dentro del CBLS vs Otro corredor de CR */}
            <div className="space-y-2 rounded-xl border border-emerald-800/60 bg-[#091a14] p-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-emerald-100">
                  Ubicación del hallazgo
                </p>
                <span
                  className={`font-mono text-[10px] ${
                    enCbls ? 'text-emerald-300/80' : 'text-amber-200/90'
                  }`}
                >
                  {enCbls
                    ? 'Ámbito CBLS · Oficial'
                    : 'Ámbito externo · No suma a rangos CBLS'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={enCbls}
                  onClick={() => setEnCbls(true)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition ${
                    enCbls
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-emerald-600/60'
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Corredor Biológico Los Santos (CBLS)
                  </span>
                  <span className="block text-[10px] text-emerald-200/75">
                    Tarrazú / Dota / León Cortés
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={!enCbls}
                  onClick={() => setEnCbls(false)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition ${
                    !enCbls
                      ? 'border-amber-400/80 bg-amber-500/15 text-amber-50'
                      : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-200/80 hover:border-amber-500/50'
                  }`}
                >
                  <span className="block text-xs font-semibold">
                    Otros sitios / Gira externa
                  </span>
                  <span className="block text-[10px] text-amber-200/75">
                    Bitácora separada · Sin mezclar con CBLS
                  </span>
                </button>
              </div>

              {!enCbls && (
                <div className="grid grid-cols-1 gap-2 rounded-lg border border-amber-500/35 bg-amber-950/20 p-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="express-corredor-cr"
                      className="mb-1 block text-[11px] font-medium text-amber-100"
                    >
                      Corredor biológico (CR)
                    </label>
                    <input
                      id="express-corredor-cr"
                      list="express-corredores-cr-list"
                      type="text"
                      value={corredorNombre}
                      onChange={(e) => setCorredorNombre(e.target.value)}
                      placeholder="Corredor biológico…"
                      className="w-full rounded-lg border border-amber-500/35 bg-[#0b1f18] px-2.5 py-1.5 text-xs text-emerald-50 focus:border-amber-400 focus:outline-none"
                    />
                    <datalist id="express-corredores-cr-list">
                      {CORREDORES_EXTERNOS_CR.map((corredor) => (
                        <option key={corredor} value={corredor} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label
                      htmlFor="express-sitio-externo"
                      className="mb-1 block text-[11px] font-medium text-amber-100"
                    >
                      Sitio o cantón
                    </label>
                    <input
                      id="express-sitio-externo"
                      type="text"
                      value={sitioExterno}
                      onChange={(e) => setSitioExterno(e.target.value)}
                      placeholder="Ej. San Gerardo de Rivas, Pérez Zeledón"
                      className="w-full rounded-lg border border-amber-500/35 bg-[#0b1f18] px-2.5 py-1.5 text-xs text-emerald-50 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Tipo de evidencia (selector rápido tipo píldora) */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-100">
                Tipo de evidencia
              </p>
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
                      onClick={() => setTipoEvidencia(option)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-100'
                          : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-600/60 hover:text-emerald-100'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {tipoEvidencia === 'Huella / Rastro' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-700/60 bg-[#071c15] px-3 py-2">
                  <span className="text-[11px] text-emerald-100/85">
                    ¿Comparando pisadas de mamíferos en campo?
                  </span>
                  <button
                    type="button"
                    onClick={() => setTrackGuideOpen(true)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 hover:text-white"
                  >
                    <Footprints className="h-3.5 w-3.5 text-emerald-300" />
                    Ver guía de huellas
                    {mammalsWithTrackCount > 0 ? ` (${mammalsWithTrackCount})` : ''}
                  </button>
                </div>
              )}

              {tipoEvidencia === 'Canto / Vocalización' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-700/60 bg-[#071c15] px-3 py-2">
                  <span className="text-[11px] text-emerald-100/85">
                    ¿Escuchaste un canto o vocalización en el bosque?
                  </span>
                  <button
                    type="button"
                    onClick={() => setSoundGuideOpen(true)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 hover:text-white"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                    Comparar sonidos
                    {speciesWithSoundCount > 0 ? ` (${speciesWithSoundCount})` : ''}
                  </button>
                </div>
              )}
            </div>

            {/* Quick Media Capture: Photo (Camera/Gallery), Video (<=15MB), Audio (Record/File <=8MB) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs font-semibold text-emerald-100">
                  1. Evidencia rápida (foto, video o audio)
                </p>
                <span className="font-mono text-[10px] text-emerald-300/70">
                  1280 px · Vid ≤15 MB · Aud ≤8 MB
                </span>
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <input
                ref={unifiedMediaInputRef}
                type="file"
                accept="image/*,video/*,audio/*"
                onChange={handleUnifiedMediaChange}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoChange}
                className="hidden"
              />
              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileChange}
                className="hidden"
              />

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    photoFile
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5 text-emerald-300" />
                  Cámara
                </button>

                <button
                  type="button"
                  onClick={() => unifiedMediaInputRef.current?.click()}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    photoFile || videoFile || audioBlob
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5 text-emerald-300" />
                  Carrete / Archivo
                </button>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    videoFile
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  <Video className="h-3.5 w-3.5 text-emerald-300" />
                  {videoFile ? 'Cambiar video' : 'Subir video'}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleRecording()}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    isRecording
                      ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                      : audioBlob
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                        : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current text-rose-300" />
                      Parar ({recordSeconds}s)
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5 text-emerald-300" />
                      Grabar canto
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => audioFileInputRef.current?.click()}
                  className={`col-span-2 flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition sm:col-span-2 ${
                    audioBlob
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  <Headphones className="h-3.5 w-3.5 text-emerald-300" />
                  Subir audio desde archivos
                </button>
              </div>

              {esRastroIndirectoCBLS(tipoEvidencia) && (
                <p className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-amber-100/90">
                  {TIP_CAMPO_RASTRO_ESCALA}
                </p>
              )}

              {audioError && (
                <p role="alert" className="text-xs text-rose-300">
                  {audioError}
                </p>
              )}

              {(photoPreviewUrl || videoPreviewUrl || audioPreviewUrl) && (
                <div className="space-y-2.5 rounded-xl border border-emerald-800/60 bg-[#091a14] p-2.5">
                  {photoPreviewUrl && (
                    <div className="flex items-center gap-2.5">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-emerald-500/40">
                        <img
                          src={photoPreviewUrl}
                          alt="Vista previa rápida"
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Quitar foto"
                          onClick={() => {
                            setPhotoFile(null);
                            setPhotoPreviewUrl(null);
                            setFotoTemporal(null);
                            setFotoNombreArchivo(null);
                            setCompressingPhoto(false);
                            setAiSuggestedApplied(null);
                          }}
                          className="absolute right-0.5 top-0.5 rounded-full bg-black/75 p-0.5 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="min-w-0 text-[11px]">
                        <p className="font-semibold text-emerald-200">
                          {compressingPhoto
                            ? 'Comprimiendo fotografía (1280 px)…'
                            : 'Foto comprimida lista para Curaduría'}
                        </p>
                        <p className="truncate text-emerald-300/70">
                          {fotoNombreArchivo || photoFile?.name || 'Evidencia de campo'}
                        </p>
                      </div>
                    </div>
                  )}

                  {photoPreviewUrl && (
                    <PhotoSpeciesSuggestBox
                      hasPhoto={Boolean(photoPreviewUrl && (photoFile || fotoTemporal))}
                      fotoTemporal={fotoTemporal}
                      photoFile={photoFile}
                      compressingPhoto={compressingPhoto}
                      isOffline={isOfflineNow}
                      speciesList={speciesList}
                      enCbls={enCbls}
                      taxonHint={selectedSpecies?.taxon}
                      elevationM={elevationM}
                      appliedSpeciesId={
                        !unknownMode && aiSuggestedApplied?.speciesId === selectedSpeciesId
                          ? selectedSpeciesId
                          : null
                      }
                      onApplySuggestion={(cand: PhotoSpeciesCandidate) => {
                        setSelectedSpeciesId(cand.speciesId);
                        setUnknownMode(false);
                        setAiSuggestedApplied({
                          speciesId: cand.speciesId,
                          confianza: cand.confianza,
                        });
                        const matchedSp = speciesList.find((s) => s.id === cand.speciesId);
                        if (matchedSp && !userEditedMigratoryRef.current) {
                          setEstatusMigratorio(
                            normalizarEstatusMigratorioCBLS(
                              matchedSp.estatusMigratorio,
                            ),
                          );
                        }
                      }}
                    />
                  )}

                  {videoPreviewUrl && videoFile && (
                    <div className="flex items-center gap-2.5">
                      <video
                        src={videoPreviewUrl}
                        controls
                        className="h-16 w-24 shrink-0 rounded-lg border border-emerald-500/40 bg-black object-cover"
                      />
                      <div className="min-w-0 flex-1 text-[11px]">
                        <p className="truncate font-semibold text-emerald-200">
                          {videoFile.name}
                        </p>
                        <p className="font-mono text-emerald-300/70">
                          {(videoFile.size / (1024 * 1024)).toFixed(1)} MB
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Eliminar video"
                        onClick={() => {
                          setVideoFile(null);
                          setVideoPreviewUrl(null);
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {audioPreviewUrl && (
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <audio
                        controls
                        src={audioPreviewUrl}
                        className="h-8 w-full min-w-0"
                      />
                      <button
                        type="button"
                        aria-label="Eliminar audio"
                        onClick={() => {
                          setAudioBlob(null);
                          setAudioPreviewUrl(null);
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Species Quick Picker or "Por identificar" */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-emerald-100">
                  2. ¿Qué especie observaste?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setUnknownMode((prev) => {
                      const next = !prev;
                      if (next) {
                        setSelectedSpeciesId('');
                        setAiSuggestedApplied(null);
                      }
                      return next;
                    });
                  }}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                    unknownMode
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-200 hover:border-emerald-500/50'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Por identificar / Revisión curatorial
                </button>
              </div>

              {unknownMode ? (
                <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-950/20 p-3">
                  <p className="text-xs text-amber-100/90">
                    Se guardará como <strong>Por identificar (Pendiente de curaduría)</strong> con tu fotografía de campo, sin asignar ninguna otra especie del catálogo.
                  </p>
                  <input
                    type="text"
                    value={unknownHint}
                    onChange={(e) => setUnknownHint(e.target.value)}
                    placeholder="Ej. Ave verde pequeña con pecho amarillo cerca de la quebrada…"
                    className={`${inputClassName} min-h-10 text-xs`}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-300/60" />
                    <input
                      type="search"
                      value={speciesSearch}
                      onChange={(e) => setSpeciesSearch(e.target.value)}
                      placeholder="Buscar por nombre común, científico o código…"
                      className={`${inputClassName} min-h-10 pl-9 text-xs`}
                    />
                  </div>

                  {selectedSpecies ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {selectedSpecies.commonName}
                          </p>
                          <p className="truncate text-[11px] italic text-emerald-200/80">
                            {selectedSpecies.scientificName} · {selectedSpecies.taxon}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Check className="h-4 w-4 text-emerald-400" />
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSpeciesId('');
                            }}
                            aria-label="Quitar especie seleccionada"
                            title="Quitar especie y dejar Por identificar"
                            className="rounded-md border border-emerald-700/60 bg-[#071711] p-1 text-emerald-300 hover:border-amber-400/60 hover:text-amber-200"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {selectedSpecies.taxon === 'Reptiles' &&
                        (/\b(bothriechis|bothrops|lachesis|crotalus|cerrophidion|atropoides|metlapilcoatlus|porthidium)\b/i.test(
                          selectedSpecies.scientificName,
                        ) ||
                          /viperidae/i.test(
                            selectedSpecies.botanicalGroup || '',
                          )) && (
                          <div
                            role="alert"
                            className="flex items-start gap-2 rounded-lg border border-rose-400/50 bg-rose-950/35 px-3 py-2 text-[11px] leading-relaxed text-rose-100"
                          >
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                            <span>
                              <strong className="font-semibold text-rose-200">
                                Precaución Viperidae (Reptil venenoso):
                              </strong>{' '}
                              No manipular. Documentar a distancia segura y registrar percha/altitud.
                            </span>
                          </div>
                        )}
                      {(selectedSpecies.taxon === 'Anfibios' ||
                        esEspecieSalamandraCBLS(selectedSpecies)) && (
                        <div
                          role="note"
                          className="flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-950/25 px-3 py-2 text-[11px] leading-relaxed text-amber-100/95"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span>
                            <strong className="font-semibold text-amber-200">
                              Bioseguridad Bd/Bsal (Anfibios · Plethodontidae / Anura):
                            </strong>{' '}
                            Evita manipular (riesgo de quitridiomicosis Bd/Bsal); usa guantes húmedos sin talco solo si es estrictamente necesario, anota altitud/microhábitat y emplea etiqueta{' '}
                            <code className="rounded bg-amber-900/50 px-1 font-mono text-[10px] text-amber-200">
                              sp.
                            </code>{' '}
                            ante duda taxonómica.
                          </span>
                        </div>
                      )}
                      {(selectedSpecies.taxon === 'Arácnidos' ||
                        selectedSpecies.taxon === 'Insectos' ||
                        selectedSpecies.taxon === 'Crustáceos' ||
                        selectedSpecies.taxon === 'Moluscos') && (
                        <div
                          role="note"
                          className="flex items-start gap-2 rounded-lg border border-orange-400/45 bg-orange-950/25 px-3 py-2 text-[11px] leading-relaxed text-orange-100/95"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-300" />
                          <span>
                            <strong className="font-semibold text-orange-200">
                              Precaución en campo (Invertebrados / Artrópodos):
                            </strong>{' '}
                            Documentar a distancia segura sin manipular: precaución por pelos urticantes en tarántulas y artrópodos, lepidópteros o coleópteros de manejo sensible.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 px-3 py-2 text-[11px] text-amber-100/90">
                      Ninguna especie seleccionada: si guardas así, el registro quedará como{' '}
                      <strong>Por identificar (Pendiente de curaduría)</strong>.
                    </div>
                  )}

                  <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {matchingSpecies.map((sp) => {
                      const active = sp.id === selectedSpeciesId;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => {
                            setSelectedSpeciesId(sp.id);
                            setUnknownMode(false);
                            setAiSuggestedApplied((prev) =>
                              prev?.speciesId === sp.id ? prev : null,
                            );
                            if (!userEditedMigratoryRef.current) {
                              setEstatusMigratorio(
                                normalizarEstatusMigratorioCBLS(
                                  sp.estatusMigratorio,
                                ),
                              );
                            }
                          }}
                          className={`rounded-lg border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-emerald-400 bg-emerald-900/50 text-white'
                              : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-100 hover:border-emerald-600/60'
                          }`}
                        >
                          <span className="block truncate text-xs font-semibold">
                            {sp.commonName}
                          </span>
                          <span className="block truncate text-[10px] italic text-emerald-300/75">
                            {sp.scientificName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Optional migratory status (no audio required) */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-medium text-emerald-200/80">
                  Estatus migratorio (opcional)
                </span>
                <span className="text-[10px] text-emerald-300/70">
                  Por defecto: Por confirmar · Sin audio obligatorio
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Estatus migratorio express"
                className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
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
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-emerald-900/70 bg-[#0b1f18] text-emerald-100/80 hover:border-emerald-600/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional quick note */}
            <div>
              <label
                htmlFor="express-quick-notes"
                className="mb-1 block text-xs font-medium text-emerald-200/80"
              >
                3. Nota breve opcional (microhábitat o conducta)
              </label>
              <input
                id="express-quick-notes"
                type="text"
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="Ej. Cruzando sendero, perchada en roble, cerca de quebrada…"
                className={`${inputClassName} min-h-10 text-xs`}
              />
            </div>

            {rangeAlert.fueraDeRangoCbls && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-rose-400/60 bg-rose-950/35 p-3 text-xs text-rose-100"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-100">
                      {rangeAlert.mensajeAlerta}
                    </p>
                    <p className="text-[11px] leading-relaxed text-rose-100/90">
                      {rangeAlert.motivo}. Se enviará con <strong>revisión prioritaria</strong>{' '}
                      al equipo de curaduría.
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
                    Región: {rangeAlert.regionEspecie}
                  </span>
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-950/20 px-3 py-2.5 text-xs text-amber-100">
              <input
                type="checkbox"
                checked={effectiveSaveAsDraft}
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
                    ? 'Sin internet: se guardará temporalmente como borrador local sin enviarse a Curaduría hasta que lo revises, edites y confirmes el envío.'
                    : 'Guárdalo temporalmente en este dispositivo para revisar la foto, editar los datos y confirmar el envío más tarde.'}
                </span>
              </span>
            </label>

            <p className="flex items-center gap-1.5 text-[11px] text-emerald-300/75">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              Funciona incluso sin señal: se guarda en IndexedDB para revisarlo y enviarlo en casa.
            </p>
          </div>

          {/* Sticky Bottom CTA */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
            <Button tone="quiet" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button
              type="submit"
              tone="primary"
              disabled={saving || compressingPhoto}
              className="min-h-11 flex-1 sm:flex-none sm:px-6"
            >
              <Zap className="h-4 w-4" />
              {saving
                ? 'Guardando…'
                : compressingPhoto
                  ? 'Preparando foto…'
                  : effectiveSaveAsDraft
                    ? 'Guardar borrador'
                    : 'Guardar ya'}
            </Button>
          </div>
        </form>
      </div>

      <MammalTrackGuideModal
        open={trackGuideOpen}
        speciesList={speciesList}
        selectedSpeciesId={selectedSpeciesId}
        onSelectSpecies={(sp) => {
          setSelectedSpeciesId(sp.id);
          setUnknownMode(false);
          setAiSuggestedApplied(null);
        }}
        onClose={() => setTrackGuideOpen(false)}
      />

      <SpeciesSoundGuideModal
        open={soundGuideOpen}
        speciesList={speciesList}
        selectedSpeciesId={selectedSpeciesId}
        onSelectSpecies={(sp) => {
          setSelectedSpeciesId(sp.id);
          setUnknownMode(false);
          setAiSuggestedApplied(null);
        }}
        onClose={() => setSoundGuideOpen(false)}
      />
    </div>
  );
};
