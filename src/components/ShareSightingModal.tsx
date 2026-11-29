import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MapPin,
  Mountain,
  Share2,
  X,
} from 'lucide-react';
import type { SightingEntry, SpeciesRecord } from '../types/cbls';
import { getHoldridgeZoneInfo } from '../utils/ecology';
import { obtenerFraseCBLS } from '../utils/frasesCbls';
import {
  calcularRangoBrigadista,
  countSightingsForObserver,
} from '../utils/ranks';
import { RankBadgeAvatar } from './BrigadistaBadges';
import { Button, SpecimenImage } from './ui';

interface ShareSightingModalProps {
  open: boolean;
  sighting: SightingEntry | null;
  species: SpeciesRecord | null;
  allSightings: SightingEntry[];
  onClose: () => void;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let linesDrawn = 0;

  for (let n = 0; n < words.length; n++) {
    const testLine = line ? `${line} ${words[n]}` : words[n];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line.trimEnd()}…`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = words[n];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export const ShareSightingModal: React.FC<ShareSightingModalProps> = ({
  open,
  sighting,
  species,
  allSightings,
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

  const observerTotal = countSightingsForObserver(allSightings, sighting.observer);
  const rankProgress = calcularRangoBrigadista(observerTotal);
  const zoneInfo = getHoldridgeZoneInfo(sighting.holdridgeZone);
  const commonName = species?.commonName || 'Especie registrada';
  const scientificName = species?.scientificName || 'Pendiente de determinación';
  const sectorLabel = sighting.canton
    ? `${sighting.locality} · ${sighting.canton}`
    : sighting.locality;

  const summaryText = [
    `Hallazgo en el Corredor Biológico Los Santos (Bitácora CBLS)`,
    `Especie: ${commonName} (${scientificName})`,
    `Sector: ${sectorLabel}`,
    `Altitud: ${sighting.elevationM.toLocaleString('es-CR')} m s.n.m. (${zoneInfo.shortName})`,
    `Fecha: ${sighting.observedDate} · ${sighting.observedTime} · ${sighting.individualCount} ind. (${sighting.observationMethod || 'En persona'})`,
    `Brigadista: ${sighting.observer} · ${rankProgress.actual.titulo} (N${rankProgress.actual.nivel})`,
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

  const renderCardBlob = async (): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Background gradient matching #071711 -> #0b1f18
    const bg = ctx.createLinearGradient(0, 0, 1080, 1080);
    bg.addColorStop(0, '#071711');
    bg.addColorStop(0.55, '#091a14');
    bg.addColorStop(1, '#0d261d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle border frame
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1008, 1008);

    // Header kicker
    ctx.fillStyle = '#86efac';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('BITÁCORA CBLS · CORREDOR BIOLÓGICO LOS SANTOS', 76, 108);

    ctx.fillStyle = 'rgba(209, 250, 229, 0.72)';
    ctx.font = '400 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('Tarrazú · Dota · León Cortés Castro, Costa Rica', 76, 144);

    // Species name block
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 54px system-ui, -apple-system, sans-serif';
    const nextY = wrapCanvasText(ctx, commonName, 76, 236, 928, 62, 2);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'italic 34px Georgia, serif';
    ctx.fillText(scientificName, 76, nextY + 6);

    // Metadata box
    const boxY = nextY + 46;
    ctx.fillStyle = 'rgba(7, 23, 17, 0.85)';
    ctx.fillRect(76, boxY, 928, 250);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(76, boxY, 928, 250);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('SECTOR Y CANTÓN', 110, boxY + 50);
    ctx.fillStyle = '#f0fdf4';
    ctx.font = '500 28px system-ui, -apple-system, sans-serif';
    wrapCanvasText(ctx, sectorLabel, 110, boxY + 88, 860, 34, 1);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('FECHA Y HORA', 110, boxY + 158);
    ctx.fillText('ALTITUD', 430, boxY + 158);
    ctx.fillText('REGISTRO', 720, boxY + 158);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px ui-monospace, monospace';
    ctx.fillText(`${sighting.observedDate} · ${sighting.observedTime}`, 110, boxY + 198);
    ctx.fillText(`${sighting.elevationM.toLocaleString('es-CR')} m s.n.m.`, 430, boxY + 198);
    ctx.fillText(`${sighting.individualCount} ind.`, 720, boxY + 198);

    // Brigadista + Rank badge row
    const badgeSectionY = boxY + 296;
    try {
      const badgeImg = await loadImageElement(
        `/img/${rankProgress.actual.archivo}.png`,
      );
      ctx.save();
      ctx.beginPath();
      ctx.arc(146, badgeSectionY + 56, 56, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(badgeImg, 82, badgeSectionY - 8, 128, 128);
      ctx.restore();

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(146, badgeSectionY + 56, 56, 0, Math.PI * 2);
      ctx.stroke();
    } catch {
      // Fallback circle if badge cannot draw
      ctx.fillStyle = '#0d261d';
      ctx.beginPath();
      ctx.arc(146, badgeSectionY + 56, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('REGISTRADO POR', 230, badgeSectionY + 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(sighting.observer, 230, badgeSectionY + 74);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '500 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Nivel ${rankProgress.actual.nivel} · ${rankProgress.actual.titulo}`,
      230,
      badgeSectionY + 108,
    );

    // Conservation quote footer
    if (quote) {
      ctx.fillStyle = 'rgba(209, 250, 229, 0.82)';
      ctx.font = 'italic 26px Georgia, serif';
      wrapCanvasText(ctx, `“${quote}”`, 76, 910, 928, 36, 3);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadOrShareImage = async (preferNativeShare: boolean) => {
    setExportingImage(true);
    setFeedback(null);
    try {
      const blob = await renderCardBlob();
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

        {/* Visual Summary Card Preview */}
        <div className="overflow-y-auto p-5">
          <div className="overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-[#071711] via-[#091a14] to-[#0d261d] p-5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-300/85">
              <span className="font-mono font-semibold tracking-wide">
                BITÁCORA CBLS · LOS SANTOS
              </span>
              <span className="font-mono text-emerald-200/70">
                {species?.catalogCode || sighting.occurrenceId}
              </span>
            </div>

            <div className="mt-3.5 flex items-center gap-3.5">
              {(sighting.photoUrl || species?.photoUrl) && (
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-emerald-500/30 bg-[#05100c]">
                  <SpecimenImage
                    src={sighting.photoUrl || species?.photoUrl || ''}
                    alt={commonName}
                    scientificName={scientificName}
                    title={commonName}
                    showZoomHint={false}
                    className="h-full w-full"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold leading-snug text-white">
                  {commonName}
                </h3>
                <p className="truncate text-sm italic text-emerald-200/90">
                  {scientificName}
                </p>
                <p className="mt-0.5 text-xs text-emerald-300/75">
                  {species?.taxon || 'Biodiversidad'} · {sighting.individualCount} ind. ·{' '}
                  {sighting.observationMethod || 'En persona'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-emerald-800/60 bg-[#071711]/85 p-3 text-xs">
              <div className="col-span-2 flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/70">
                    Sector / Cantón
                  </span>
                  <span className="font-medium text-white">{sectorLabel}</span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Mountain className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/70">
                    Altitud
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {sighting.elevationM.toLocaleString('es-CR')} m s.n.m.
                  </span>
                </div>
              </div>

              <div>
                <span className="block text-[10px] uppercase tracking-wider text-emerald-300/70">
                  Fecha y hora
                </span>
                <span className="font-mono font-semibold tabular-nums text-white">
                  {sighting.observedDate} · {sighting.observedTime}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 border-t border-emerald-800/60 pt-3.5">
              <RankBadgeAvatar
                rango={rankProgress.actual}
                sizeClass="w-11 h-11"
                locked={observerTotal === 0}
                showLevelPill
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-emerald-300/75">
                  Registrado por
                </p>
                <p className="truncate text-sm font-bold text-white">
                  {sighting.observer}
                </p>
                <p className="truncate text-xs text-emerald-200/85">
                  {rankProgress.actual.titulo} (N{rankProgress.actual.nivel})
                </p>
              </div>
            </div>

            {quote && (
              <p className="cbls-quote-bar mt-3.5 border-t border-emerald-900/70 pt-3 text-emerald-100/85">
                “{quote}”
              </p>
            )}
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
