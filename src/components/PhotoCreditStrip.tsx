import React, { useEffect, useState } from 'react';
import { Camera, ExternalLink } from 'lucide-react';

function getSafePhotoSourceUrl(raw?: string | null): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const PhotoCreditStrip = ({
  credit,
  license,
  sourceUrl,
  className = '',
}: {
  credit?: string | null;
  license?: string | null;
  sourceUrl?: string | null;
  className?: string;
}) => {
  const cleanCredit = (credit || '').trim();
  const cleanLicense = (license || '').trim();
  const safeSourceUrl = getSafePhotoSourceUrl(sourceUrl);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!cleanCredit) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-emerald-900/70 bg-[#05120d] px-3 py-1.5 text-[11px] leading-snug text-emerald-200/70 ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Camera className="h-3 w-3 shrink-0 text-emerald-400/75" />
        <span className="text-emerald-200/65">Crédito:</span>
        <span className="font-medium text-emerald-100/90">{cleanCredit}</span>
        {cleanLicense && (
          <span className="text-emerald-300/75">· {cleanLicense}</span>
        )}
      </div>
      {safeSourceUrl &&
        (isOnline ? (
          <a
            href={safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-[11px] text-emerald-300/85 underline-offset-2 transition hover:text-emerald-100 hover:underline"
          >
            Fuente
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        ) : (
          <span
            className="shrink-0 text-[10px] text-emerald-300/55"
            title="Enlace de fuente disponible al recuperar conexión"
          >
            Fuente (sin conexión)
          </span>
        ))}
    </div>
  );
};
