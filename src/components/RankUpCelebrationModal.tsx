import React, { useMemo, useState } from 'react';
import { Award, Check, Copy, Share2, X } from 'lucide-react';
import { obtenerFraseCBLS } from '../utils/frasesCbls';
import type { RangoCBLS } from '../utils/ranks';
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

  const quote = useMemo(
    () => (open ? obtenerFraseCBLS('fauna_flora_y_brigada') : ''),
    [open],
  );

  if (!open || !newRank) return null;

  const shareText = `¡Nuevo rango en la Brigada CBLS! ${memberName} alcanzó el Nivel ${newRank.nivel}: ${newRank.titulo} con ${totalSightings} avistamiento${totalSightings === 1 ? '' : 's'} registrado${totalSightings === 1 ? '' : 's'} en el Corredor Biológico Los Santos (Tarrazú · Dota · León Cortés, Costa Rica).`;

  const handleShareOrCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `Nuevo rango CBLS: ${newRank.titulo}`,
          text: shareText,
        });
        return;
      }
    } catch {
      // Fallback to clipboard copy if user dismissed or share failed
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // ignore clipboard errors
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
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-emerald-400/45 bg-[#091a14] p-6 text-center text-emerald-50 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso de ascenso"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-800/70 bg-[#071711] text-emerald-200 transition hover:border-emerald-400/60 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
          <Award className="h-4 w-4 text-emerald-400" />
          Ascenso en la Brigada CBLS
        </div>

        <div className="mt-5 flex justify-center">
          <div className="rounded-full p-2 ring-2 ring-emerald-400/35 bg-[#071711] shadow-[0_0_40px_rgba(52,211,153,0.22)]">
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
          className="mt-4 font-display text-2xl font-bold text-white"
        >
          {newRank.titulo}
        </h2>

        <p className="mt-1.5 text-sm text-emerald-200/90">
          ¡Felicidades, <strong className="text-white">{memberName}</strong>! Alcanzaste el{' '}
          <span className="font-semibold text-emerald-300">Nivel {newRank.nivel}</span> con{' '}
          <span className="font-mono font-semibold tabular-nums text-white">
            {totalSightings}
          </span>{' '}
          {totalSightings === 1 ? 'avistamiento' : 'avistamientos'}.
        </p>

        {quote && (
          <p className="cbls-quote-bar mt-4 rounded-xl border border-emerald-800/60 bg-[#071711] px-4 py-2.5 text-emerald-100/90">
            “{quote}”
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            tone="secondary"
            onClick={() => void handleShareOrCopy()}
            className="min-h-11 flex-1"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" />
                Logro copiado
              </>
            ) : typeof navigator !== 'undefined' && 'share' in navigator ? (
              <>
                <Share2 className="h-4 w-4" />
                Compartir logro
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copiar logro
              </>
            )}
          </Button>
          <Button tone="primary" onClick={onClose} className="min-h-11 flex-1">
            Seguir en campo
          </Button>
        </div>
      </div>
    </div>
  );
};
