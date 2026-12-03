import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Headphones,
  HelpCircle,
  ImagePlus,
  MapPin,
  Mic,
  Search,
  Square,
  Trash2,
  UserCheck,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type { SightingMediaInput } from '../hooks/useCblsStore';
import type {
  HoldridgeZoneId,
  SightingCanton,
  SightingEntry,
  SpeciesRecord,
  UserSession,
} from '../types/cbls';
import {
  CORREDORES_EXTERNOS_CR,
  NOMBRE_CORREDOR_CBLS,
} from '../utils/corredoresCr';
import {
  detectHoldridgeZoneByElevation,
  estimateCblsElevationFromCoords,
} from '../utils/ecology';
import {
  armarRegistroCapturaExpressCBLS,
  comprimirFotoTemporalCBLS,
  generarNombreFotoTemporalCBLS,
} from '../utils/expressPhoto';
import {
  obtenerGeolocalizacionForzadaCBLS,
  procesarArchivoMultimediaCBLS,
  validarPesoMultimediaCBLS,
} from '../utils/platformCore';
import { Button, inputClassName } from './ui';

interface ExpressSightingModalProps {
  open: boolean;
  speciesList: SpeciesRecord[];
  initialSpeciesId?: string;
  currentUser: UserSession | null;
  onRequestUserSession: () => void;
  onClose: () => void;
  onSave: (
    entry: Omit<SightingEntry, 'id' | 'occurrenceId' | 'synced' | 'createdAt'>,
    mediaInput?: SightingMediaInput,
  ) => Promise<void> | void;
}

function inferCantonFromCoords(lat: number, lng: number): SightingCanton {
  if (lat > 9.69) return 'León Cortés Castro';
  if (lng > -83.95) return 'Dota';
  if (lng < -84.08) return 'Tarrazú';
  return 'Dota';
}

export const ExpressSightingModal: React.FC<ExpressSightingModalProps> = ({
  open,
  speciesList,
  initialSpeciesId,
  currentUser,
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

  // GPS auto-capture
  const [latitude, setLatitude] = useState<number>(9.5525);
  const [longitude, setLongitude] = useState<number>(-83.8065);
  const [elevationM, setElevationM] = useState<number>(2240);
  const [holdridgeZone, setHoldridgeZone] = useState<HoldridgeZoneId>('bp-MB');
  const [canton, setCanton] = useState<SightingCanton>('Dota');
  const [enCbls, setEnCbls] = useState<boolean>(true);
  const [corredorNombre, setCorredorNombre] = useState<string>(
    CORREDORES_EXTERNOS_CR[0],
  );
  const [sitioExterno, setSitioExterno] = useState<string>('');
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<string>('Obteniendo ubicación GPS…');
  const [locating, setLocating] = useState<boolean>(false);

  // Quick photo + compressed temporary field evidence for Curation
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [fotoTemporal, setFotoTemporal] = useState<string | null>(null);
  const [fotoNombreArchivo, setFotoNombreArchivo] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState<boolean>(false);

  // Quick video (max 25 MB)
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);

  // Quick audio recorder or uploaded file (max 10 MB)
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [saving, setSaving] = useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoGalleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  const fetchAutoGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS no disponible · Se usará coordenada base del CBLS');
      return;
    }
    setLocating(true);
    setGpsStatus('Forzando GPS de alta precisión…');
    void obtenerGeolocalizacionForzadaCBLS()
      .then((ubic) => {
        const lat = ubic.lat;
        const lng = ubic.lng;
        const acc = ubic.precisionMetros > 0 ? ubic.precisionMetros : undefined;
        const elev =
          ubic.altitud > 0
            ? ubic.altitud
            : estimateCblsElevationFromCoords(lat, lng);

        setLatitude(lat);
        setLongitude(lng);
        setElevationM(elev);
        setHoldridgeZone(detectHoldridgeZoneByElevation(elev));
        setCanton(inferCantonFromCoords(lat, lng));
        setGpsAccuracyM(acc);
        setGpsStatus(
          `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${elev.toLocaleString('es-CR')} m${
            acc !== undefined ? ` (±${acc} m)` : ''
          }`,
        );
      })
      .catch(() => {
        setGpsStatus('Sin señal GPS ahora · Usando coordenada CBLS (editable luego)');
      })
      .finally(() => {
        setLocating(false);
      });
  };

  useEffect(() => {
    if (!open) return;
    setSelectedSpeciesId(initialSpeciesId ?? '');
    setSpeciesSearch('');
    setUnknownMode(false);
    setUnknownHint('');
    setQuickNotes('');
    setEnCbls(true);
    setCorredorNombre(CORREDORES_EXTERNOS_CR[0]);
    setSitioExterno('');
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
    setFotoTemporal(null);
    setFotoNombreArchivo(null);
    setCompressingPhoto(false);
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

      const observationMethod = audioBlob && !photoFile && !videoFile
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
      const resolvedSitioExterno = enCbls ? '' : sitioExterno.trim();

      await onSave(
        {
          ...expressFields,
          individualCount: 1,
          observationMethod,
          vitalStatus: 'Vivo',
          enCbls,
          corredorNombre: resolvedCorredor,
          sitioExterno: resolvedSitioExterno || undefined,
          canton: enCbls ? canton : undefined,
          gpsAccuracyM,
          idCertainty: sinEspecieConcreta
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
            ? `Campo Express · ${canton}`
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
            {/* Active Brigadista + Auto GPS Strip */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-700/60 bg-[#071711] px-2 text-[11px] font-medium text-emerald-200 hover:border-emerald-400/60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {currentUser ? 'Cambiar' : 'Ingresar'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-800/60 bg-[#0b1f18] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] text-emerald-300/75">
                    GPS · {canton}
                  </p>
                  <p className="truncate font-mono text-[11px] text-emerald-100">
                    {gpsStatus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchAutoGps}
                  disabled={locating}
                  title="Actualizar GPS"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-700/60 bg-[#071711] text-emerald-300 hover:border-emerald-400/60 disabled:opacity-50"
                >
                  <Compass className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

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
                  {enCbls ? 'Inventario CBLS' : 'Registro externo CR'}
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
                  <span className="block text-xs font-semibold">Dentro del CBLS</span>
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
                    Otro corredor / Fuera del CBLS
                  </span>
                  <span className="block text-[10px] text-amber-200/75">
                    Otros corredores o rutas de CR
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

            {/* Quick Media Capture: Photo (Camera/Gallery), Video (<=25MB), Audio (Record/File <=10MB) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-xs font-semibold text-emerald-100">
                  1. Evidencia rápida (foto, video o audio)
                </p>
                <span className="font-mono text-[10px] text-emerald-300/70">
                  1280 px · Vid ≤25 MB · Aud ≤10 MB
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
                ref={photoGalleryInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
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
                  onClick={() => photoGalleryInputRef.current?.click()}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    photoFile
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                      : 'border-emerald-800/80 bg-[#0b1f18] text-emerald-100 hover:border-emerald-500/60'
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5 text-emerald-300" />
                  Foto galería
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
                      if (next) setSelectedSpeciesId('');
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
                          onClick={() => setSelectedSpeciesId('')}
                          aria-label="Quitar especie seleccionada"
                          title="Quitar especie y dejar Por identificar"
                          className="rounded-md border border-emerald-700/60 bg-[#071711] p-1 text-emerald-300 hover:border-amber-400/60 hover:text-amber-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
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

            <p className="flex items-center gap-1.5 text-[11px] text-emerald-300/75">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              Funciona incluso sin señal: se guarda en IndexedDB y sube al volver la conexión.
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
                  : 'Guardar ya'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
