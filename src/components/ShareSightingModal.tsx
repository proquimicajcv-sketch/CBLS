import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  MapPin,
  Mountain,
  Share2,
  Sprout,
  X,
} from 'lucide-react';
import pumaBackdrop from '../assets/images/puma_hero_backdrop_1794610659168.jpg';
import type {
  BrigadistaProfile,
  SightingEntry,
  SpeciesRecord,
} from '../types/cbls';
import {
  ALIADO_COMUNITARIO_LABEL,
  esAvistamientoVerificado,
  resolveRolForObserver,
  ROLES_CBLS,
} from '../utils/brigadistas';
import { normalizarContextoGeografico } from '../utils/corredoresCr';
import { getHoldridgeZoneInfo } from '../utils/ecology';
import { obtenerNombreAvistamientoCBLS } from '../utils/expressPhoto';
import { obtenerFraseCBLS } from '../utils/frasesCbls';
import {
  calcularRangoBrigadista,
  countSightingsForObserver,
} from '../utils/ranks';
import { renderSightingShareCardBlob } from '../utils/shareCardCanvas';
import { RankBadgeAvatar } from './BrigadistaBadges';
import { Button, SpecimenImage } from './ui';

interface ShareSightingModalProps {
  open: boolean;
  sighting: SightingEntry | null;
  species: SpeciesRecord | null;
  allSightings: SightingEntry[];
  brigadistas?: BrigadistaProfile[];
  onClose: () => void;
}

export const ShareSightingModal: React.FC<ShareSightingModalProps> = ({
  open,
  sighting,
  species,
  allSightings,
  brigadistas,
  onClose,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [exportingImage, setExportingImage] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const quote = useMemo(
    () => (open ? obtenerFraseCBLS() : ''),
    [open],
  );

  if (!open || !sighting) return null;

  const normalizedSighting = normalizarContextoGeografico(sighting);
  const isCbls = normalizedSighting.enCbls;
  const isVerified = esAvistamientoVerificado(sighting);
  const observerRol =
    sighting.rolObservador ??
    resolveRolForObserver(sighting.observer, brigadistas);
  const isAlly =
    observerRol === ROLES_CBLS.ALIADO ||
    sighting.brigadaUsuario === ALIADO_COMUNITARIO_LABEL;
  const observerTotal = countSightingsForObserver(allSightings, sighting.observer);
  const rankProgress = calcularRangoBrigadista(observerTotal);
  const zoneInfo = getHoldridgeZoneInfo(sighting.holdridgeZone);
  const { commonName, scientificName, isPorIdentificar } =
    obtenerNombreAvistamientoCBLS(sighting, species);
  const previewPhotoSrc =
    sighting.fotoTemporal ||
    sighting.photoUrl ||
    (isPorIdentificar ? '' : species?.photoUrl || '');
  const isLocationProtected = sighting.ubicacionOculta === true;
  const protectedRadiusKm = sighting.radioProteccionKm ?? 1;
  const sectorLabel = isLocationProtected
    ? `Área protegida (~${protectedRadiusKm} km) · ${
        isCbls
          ? sighting.canton || 'Corredor Biológico Los Santos'
          : normalizedSighting.corredorNombre || 'Costa Rica'
      }`
    : isCbls
      ? sighting.canton
        ? `${sighting.locality} · ${sighting.canton}`
        : sighting.locality
      : normalizedSighting.sitioExterno || sighting.locality;

  const shareHeaderTitle = isCbls
    ? 'Bitácora CBLS — Corredor Biológico Los Santos'
    : `Bitácora CBLS (Registro externo) — ${normalizedSighting.corredorNombre}`;

  const validationSummaryLine = isVerified
    ? `Validación: ✓ Verificado (Grado Científico) · Curador: ${sighting.validadoPor || 'Equipo CBLS'}`
    : 'Validación: Observación de campo';

  const summaryText = [
    shareHeaderTitle,
    `Especie: ${commonName} (${scientificName})`,
    validationSummaryLine,
    isCbls
      ? `Sector: ${sectorLabel}`
      : `Corredor / Sitio: ${normalizedSighting.corredorNombre} · ${sectorLabel}`,
    `Altitud: ${sighting.elevationM.toLocaleString('es-CR')} m s.n.m. (${zoneInfo.shortName})`,
    `Fecha: ${sighting.observedDate} · ${sighting.observedTime} · ${sighting.individualCount} ind. (${sighting.observationMethod || 'En persona'})`,
    isAlly
      ? `Observador: ${sighting.observer} · ${ALIADO_COMUNITARIO_LABEL}`
      : `Brigadista: ${sighting.observer} · ${rankProgress.actual.titulo} (N${rankProgress.actual.nivel})`,
  ].join('\n');

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setFeedback('Resumen copiado al portapapeles.');
      window.setTimeout(() => {
        setCopied(false);
        setFeedback(null);
      }, 2400);
    } catch {
      setFeedback('No se pudo copiar automáticamente.');
    }
  };

  const handleDownloadOrShareImage = async (preferNativeShare: boolean) => {
    setExportingImage(true);
    setFeedback(null);
    try {
      const blob = await renderSightingShareCardBlob({
        sighting,
        species,
        commonName,
        scientificName,
        sectorLabel,
        rank: rankProgress.actual,
        quote,
        isAlly,
      });

      if (!blob) {
        setFeedback('No se pudo generar la tarjeta en este dispositivo.');
        return;
      }

      const fileName = `Hallazgo_CBLS_${commonName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 32)}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      if (
        preferNativeShare &&
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `Hallazgo CBLS: ${commonName}`,
          text: summaryText,
          files: [file],
        });
        setFeedback('Tarjeta compartida.');
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback('Tarjeta PNG descargada.');
    } catch {
      setFeedback('Puedes copiar el resumen o intentar descargar de nuevo.');
    } finally {
      setExportingImage(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sighting-title"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#020805]/85 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-emerald-700/60 bg-[#071711] text-emerald-50 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
          <h2 id="share-sighting-title" className="text-base font-bold text-white">
            Compartir hallazgo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tarjeta compartible"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#0b1f18] text-emerald-200 hover:border-emerald-400/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Summary Card Preview — matching the exported PNG with Portada Puma face backdrop */}
        <div className="overflow-y-auto p-5">
          <div className="relative overflow-hidden rounded-2xl border border-emerald-400/35 bg-[#040706] shadow-xl">
            {/* Puma Face Chiaroscuro Backdrop */}
            <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
              <img
                src={pumaBackdrop}
                alt=""
                aria-hidden="true"
                className="h-[68%] w-full object-cover object-[center_30%] opacity-90 brightness-110 contrast-110 saturate-[0.75]"
              />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(4,7,6,0.05)_0%,rgba(4,10,8,0.48)_58%,rgba(3,15,10,0.94)_100%)]" />
              <div className="absolute inset-0 bg-gradient-to-b from-[#040807]/75 via-[#030F0A]/25 via-40% to-[#030F0A]" />
            </div>

            <div className="relative z-10 p-5">
              <div
                className={`flex items-start justify-between gap-2 text-[11px] ${
                  isCbls ? 'text-[#A7E8C3]' : 'text-amber-200'
                }`}
              >
                <div className="min-w-0">
                  <span className="block font-mono font-semibold tracking-wide">
                    {shareHeaderTitle}
                  </span>
                  <span
                    className={`text-[10px] ${
                      isCbls ? 'text-emerald-100/75' : 'text-amber-100/80'
                    }`}
                  >
                    {isCbls
                      ? 'Tarrazú · Dota · León Cortés Castro, Costa Rica'
                      : 'Costa Rica · Fuera del CBLS'}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-emerald-200/80">
                  {species?.catalogCode || sighting.occurrenceId}
                </span>
              </div>

              {/* Breathing window so the Puma's face & eyes remain prominently visible */}
              <div className="h-24 sm:h-28" aria-hidden="true" />

              <div className="flex items-center gap-3.5">
                {previewPhotoSrc && (
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-emerald-400/40 bg-[#05100c] shadow-md">
                    <SpecimenImage
                      src={previewPhotoSrc}
                      alt={commonName}
                      scientificName={scientificName}
                      title={commonName}
                      showZoomHint={false}
                      className="h-full w-full"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold leading-snug text-white drop-shadow-sm">
                    {commonName}
                  </h3>
                  <p className="truncate text-sm italic text-emerald-200/95 drop-shadow-sm">
                    {scientificName}
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-200/80">
                    {species?.taxon || 'Biodiversidad'} · {sighting.individualCount} ind. ·{' '}
                    {sighting.observationMethod || 'En persona'}
                  </p>
                  <div className="mt-1.5">
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/55 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                        <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                        Verificado · Curador: {sighting.validadoPor || 'CBLS'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-emerald-800/70 bg-[#05140E]/80 px-2 py-0.5 font-mono text-[10px] text-emerald-200/75">
                        Observación de campo
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-emerald-400/25 bg-[#05140E]/82 p-3 text-xs backdrop-blur-sm">
                <div className="col-span-2 flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-wider text-emerald-300/75">
                      Sector / Cantón
                    </span>
                    <span className="font-medium text-white">{sectorLabel}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Mountain className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-emerald-300/75">
                      Altitud
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {sighting.elevationM.toLocaleString('es-CR')} m s.n.m.
                    </span>
                  </div>
                </div>

                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/75">
                    Fecha y hora
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {sighting.observedDate} · {sighting.observedTime}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3 border-t border-emerald-500/20 pt-3.5">
                {isAlly ? (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-teal-400/60 bg-teal-500/15 text-teal-300">
                    <Sprout className="h-5 w-5" />
                  </div>
                ) : (
                  <RankBadgeAvatar
                    rango={rankProgress.actual}
                    sizeClass="w-11 h-11"
                    locked={observerTotal === 0}
                    showLevelPill
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-emerald-300/80">
                    Registrado por
                  </p>
                  <p className="truncate text-sm font-bold text-orange-400">
                    {sighting.observer}
                  </p>
                  <p className="truncate text-xs text-emerald-200/85">
                    {isAlly
                      ? `${ALIADO_COMUNITARIO_LABEL} · Ciencia Ciudadana`
                      : `${rankProgress.actual.titulo} (N${rankProgress.actual.nivel})`}
                  </p>
                </div>
              </div>

              {quote && (
                <p className="cbls-quote-bar mt-3.5 border-t border-emerald-500/20 pt-3 text-emerald-100/90">
                  “{quote}”
                </p>
              )}
            </div>
          </div>

          {feedback && (
            <p className="mt-3 text-center text-xs font-medium text-emerald-300">
              {feedback}
            </p>
          )}
        </div>

        {/* Share & Download Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-emerald-900/70 bg-[#091a14] px-5 py-3.5">
          <Button
            tone="quiet"
            onClick={() => void handleCopySummary()}
            className="min-h-10 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copiar resumen
              </>
            )}
          </Button>
          <Button
            tone="secondary"
            onClick={() => void handleDownloadOrShareImage(false)}
            disabled={exportingImage}
            className="min-h-10 text-xs"
          >
            <Download className="h-4 w-4" />
            Descargar PNG
          </Button>
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <Button
              tone="primary"
              onClick={() => void handleDownloadOrShareImage(true)}
              disabled={exportingImage}
              className="min-h-10 text-xs"
            >
              <Share2 className="h-4 w-4" />
              Compartir
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
