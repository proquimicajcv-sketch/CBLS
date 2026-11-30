import React, { useMemo, useState } from 'react';
import { Award, Check, Copy, Download, Share2, X } from 'lucide-react';
import pumaBackdrop from '../assets/images/puma_hero_backdrop_1794610659168.jpg';
import { obtenerFraseCBLS } from '../utils/frasesCbls';
import type { RangoCBLS } from '../utils/ranks';
import { renderRankUpShareCardBlob } from '../utils/shareCardCanvas';
import { RankBadgeAvatar } from './BrigadistaBadges';
import { Button } from './ui';

interface RankUpCelebrationModalProps {
  open: boolean;
  memberName: string;
  newRank: RangoCBLS | null;
  totalSightings: number;
  onClose: () => void;
}

export const RankUpCelebrationModal: React.FC<RankUpCelebrationModalProps> = ({
  open,
  memberName,
  newRank,
  totalSightings,
  onClose,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [exportingImage, setExportingImage] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const quote = useMemo(
    () => (open ? obtenerFraseCBLS('fauna_flora_y_brigada') : ''),
    [open],
  );

  if (!open || !newRank) return null;

  const shareText = `¡Nuevo rango en la Brigada CBLS! ${memberName} alcanzó el Nivel ${newRank.nivel}: ${newRank.titulo} con ${totalSightings} avistamiento${totalSightings === 1 ? '' : 's'} registrado${totalSightings === 1 ? '' : 's'} en el Corredor Biológico Los Santos (Tarrazú · Dota · León Cortés, Costa Rica).`;

  const handleDownloadOrShareCard = async (preferNativeShare: boolean) => {
    setExportingImage(true);
    setFeedback(null);
    try {
      const blob = await renderRankUpShareCardBlob({
        memberName,
        newRank,
        totalSightings,
        quote,
      });

      const fileName = `Rango_CBLS_N${newRank.nivel}_${newRank.archivo}.png`;

      if (blob) {
        const file = new File([blob], fileName, { type: 'image/png' });

        if (
          preferNativeShare &&
          typeof navigator !== 'undefined' &&
          navigator.share &&
          navigator.canShare?.({ files: [file] })
        ) {
          await navigator.share({
            title: `Nuevo rango CBLS: ${newRank.titulo}`,
            text: shareText,
            files: [file],
          });
          setFeedback('Tarjeta de ascenso compartida.');
          return;
        }

        if (!preferNativeShare) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          setFeedback('Tarjeta PNG de ascenso descargada.');
          return;
        }
      }

      if (preferNativeShare && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `Nuevo rango CBLS: ${newRank.titulo}`,
          text: shareText,
        });
        return;
      }

      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setFeedback('Logro copiado al portapapeles.');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setFeedback('Logro copiado al portapapeles.');
        window.setTimeout(() => setCopied(false), 2400);
      } catch {
        setFeedback('No se pudo compartir automáticamente.');
      }
    } finally {
      setExportingImage(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rank-up-title"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#020805]/85 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-emerald-400/45 bg-[#040706] p-6 text-center text-emerald-50 shadow-2xl">
        {/* Portada Puma Face Chiaroscuro Backdrop */}
        <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
          <img
            src={pumaBackdrop}
            alt=""
            aria-hidden="true"
            className="h-[66%] w-full object-cover object-[center_30%] opacity-85 brightness-110 contrast-110 saturate-[0.75]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_28%,rgba(4,7,6,0.06)_0%,rgba(4,10,8,0.52)_58%,rgba(3,15,10,0.96)_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#040807]/70 via-[#030F0A]/25 via-42% to-[#030F0A]" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso de ascenso"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-[#071711]/85 text-emerald-200 backdrop-blur-sm transition hover:border-emerald-400/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10">
          <div className="mx-auto inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A7E8C3] drop-shadow-sm">
            <Award className="h-4 w-4 text-emerald-400" />
            Ascenso en la Brigada CBLS
          </div>

          <div className="mt-16 flex justify-center">
            <div className="rounded-full bg-[#071711]/90 p-2 shadow-[0_0_40px_rgba(52,211,153,0.28)] ring-2 ring-emerald-400/45 backdrop-blur-sm">
              <RankBadgeAvatar
                rango={newRank}
                sizeClass="w-28 h-28"
                locked={false}
                showLevelPill
              />
            </div>
          </div>

          <h2
            id="rank-up-title"
            className="mt-4 font-display text-2xl font-bold text-white drop-shadow-sm"
          >
            {newRank.titulo}
          </h2>

          <p className="mt-1.5 text-sm text-emerald-100/90">
            ¡Felicidades, <strong className="text-white">{memberName}</strong>! Alcanzaste el{' '}
            <span className="font-semibold text-emerald-300">Nivel {newRank.nivel}</span> con{' '}
            <span className="font-mono font-semibold tabular-nums text-white">
              {totalSightings}
            </span>{' '}
            {totalSightings === 1 ? 'avistamiento' : 'avistamientos'}.
          </p>

          {quote && (
            <p className="cbls-quote-bar mt-4 rounded-xl border border-emerald-500/25 bg-[#05140E]/82 px-4 py-2.5 text-emerald-100/90 backdrop-blur-sm">
              “{quote}”
            </p>
          )}

          {feedback && (
            <p className="mt-2.5 text-xs font-medium text-emerald-300">
              {feedback}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Button
              tone="secondary"
              onClick={() => void handleDownloadOrShareCard(false)}
              disabled={exportingImage}
              className="min-h-10 flex-1 text-xs"
            >
              <Download className="h-4 w-4" />
              Descargar PNG
            </Button>
            <Button
              tone="quiet"
              onClick={() => void handleDownloadOrShareCard(true)}
              disabled={exportingImage}
              className="min-h-10 flex-1 text-xs"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" />
                  Copiado
                </>
              ) : typeof navigator !== 'undefined' && 'share' in navigator ? (
                <>
                  <Share2 className="h-4 w-4" />
                  Compartir
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar logro
                </>
              )}
            </Button>
            <Button tone="primary" onClick={onClose} className="min-h-10 w-full text-xs">
              Seguir en campo
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
