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
  tone = 'orange',
  className = '',
}: {
  credit?: string | null;
  license?: string | null;
  sourceUrl?: string | null;
  tone?: 'default' | 'orange';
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

  // Regla visual CBLS: los créditos se muestran siempre en color naranja
  const isOrange = tone !== undefined ? true : true;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-3 py-1.5 text-[11px] leading-snug ${
        isOrange
          ? 'border-orange-500/25 bg-[#05120d] text-orange-300'
          : 'border-orange-500/25 bg-[#05120d] text-orange-300'
      } ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Camera className="h-3 w-3 shrink-0 text-orange-400" />
        <span className="text-orange-300/90">Crédito:</span>
        <span className="font-medium text-orange-400">{cleanCredit}</span>
        {cleanLicense && (
          <span className="text-orange-300/85">· {cleanLicense}</span>
        )}
      </div>
      {safeSourceUrl &&
        (isOnline ? (
          <a
            href={safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-[11px] text-orange-300 underline-offset-2 transition hover:text-orange-200 hover:underline"
          >
            Fuente
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        ) : (
          <span
            className="shrink-0 text-[10px] text-orange-300/70"
            title="Enlace de fuente disponible al recuperar conexión"
          >
            Fuente (sin conexión)
          </span>
        ))}
    </div>
  );
};
