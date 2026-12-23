import React, { useEffect, useRef, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  Plus,
  ImageOff,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import {
  obtenerFraseCBLS,
  type TemaFraseCBLS,
} from '../utils/frasesCbls';
import {
  invalidarBlobFotoEspecieCBLS,
  obtenerFotoCacheMemoriaSyncCBLS,
  obtenerFotoEspecieOfflineCBLS,
} from '../utils/platformCore';
import { PhotoCreditStrip } from './PhotoCreditStrip';

export { PhotoCreditStrip };

export const Surface = ({
  inset = false,
  elevated = false,
  className = '',
  ...props
}: ComponentProps<'div'> & { inset?: boolean; elevated?: boolean }) => {
  const toneClass = inset
    ? '[:where(&)]:bg-background [:where(&)]:border [:where(&)]:border-border'
    : elevated
      ? '[:where(&)]:bg-surface-elevated [:where(&)]:border [:where(&)]:border-primary/25'
      : '[:where(&)]:bg-surface [:where(&)]:border [:where(&)]:border-border';

  return (
    <div
      className={`min-w-0 [:where(&)]:rounded-card [:where(&)]:text-foreground ${toneClass} ${className}`}
      {...props}
    />
  );
};

const buttonTones = {
  primary:
    '[:where(&)]:bg-primary [:where(&)]:text-primary-foreground [:where(&)]:font-semibold hover:brightness-95',
  secondary:
    '[:where(&)]:border [:where(&)]:border-secondary [:where(&)]:bg-transparent [:where(&)]:text-foreground hover:bg-secondary/15',
  quiet:
    '[:where(&)]:border [:where(&)]:border-border [:where(&)]:bg-surface [:where(&)]:text-foreground hover:border-foreground/30',
  ghost:
    '[:where(&)]:bg-transparent [:where(&)]:text-muted hover:text-foreground hover:bg-foreground/5',
  coral:
    '[:where(&)]:border [:where(&)]:border-coral [:where(&)]:bg-coral/15 [:where(&)]:text-foreground hover:bg-coral/25',
};

export const Button = ({
  tone = 'primary',
  type = 'button',
  className = '',
  ...props
}: ComponentProps<'button'> & { tone?: keyof typeof buttonTones }) => (
  <button
    type={type}
    className={`[:where(&)]:inline-flex [:where(&)]:min-h-12 [:where(&)]:items-center [:where(&)]:justify-center [:where(&)]:gap-2 whitespace-nowrap [:where(&)]:rounded-control [:where(&)]:px-4 [:where(&)]:text-sm [:where(&)]:font-medium transition-[transform,opacity,background-color,border-color,color] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${buttonTones[tone]} ${className}`}
    {...props}
  />
);

export const Field = ({
  label,
  hint,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div className={`min-w-0 space-y-1.5 ${className}`}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
    {children}
  </div>
);

export const inputClassName =
  'w-full min-h-12 rounded-control border border-border bg-input px-3.5 py-2.5 text-base text-foreground placeholder:text-muted/65 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary transition-colors duration-150';

export const textareaClassName =
  'w-full rounded-control border border-border bg-input px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted/65 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary transition-colors duration-150';

export const StepperInput = ({
  id,
  value,
  min = 1,
  max = 9999,
  step = 1,
  inputStep,
  unit,
  onChange,
}: {
  id: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  inputStep?: number | 'any';
  unit?: string;
  onChange: (next: number) => void;
}) => {
  const clamp = (n: number) => {
    if (Number.isNaN(n)) return min;
    return Math.min(max, Math.max(min, n));
  };

  const resolvedInputStep =
    inputStep !== undefined ? inputStep : Number.isInteger(step) ? 1 : 'any';

  return (
    <div className="flex min-h-12 items-stretch rounded-control border border-border bg-input">
      <button
        type="button"
        aria-label="Disminuir valor"
        onClick={() => onChange(clamp(Number((value - step).toFixed(4))))}
        disabled={value <= min}
        className="flex min-w-12 items-center justify-center border-r border-border text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
      >
        <Minus className="h-4 w-4" />
      </button>
      <div className="flex flex-1 items-center justify-center gap-1.5 px-3">
        <input
          id={id}
          type="number"
          inputMode={Number.isInteger(step) ? 'numeric' : 'decimal'}
          min={min}
          max={max}
          step={resolvedInputStep}
          value={value}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed)) {
              onChange(clamp(parsed));
            }
          }}
          className="w-full bg-transparent text-center font-mono text-base font-medium tabular-nums text-foreground focus:outline-none"
        />
        {unit ? <span className="shrink-0 font-mono text-xs text-muted">{unit}</span> : null}
      </div>
      <button
        type="button"
        aria-label="Aumentar valor"
        onClick={() => onChange(clamp(Number((value + step).toFixed(4))))}
        disabled={value >= max}
        className="flex min-w-12 items-center justify-center border-l border-border text-foreground transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
};

export interface SpecimenSlide {
  label: string;
  src: string;
  credit?: string;
  license?: string;
  sourceUrl?: string;
  alt?: string;
}

export const ImageLightbox = ({
  open,
  src,
  fallbackSrc,
  alt,
  title,
  scientificName,
  subtitle,
  photoCredit,
  photoLicense,
  photoSourceUrl,
  slides,
  activeSlideIndex,
  onActiveSlideIndexChange,
  sexualDifferences,
  sexualDifferencesTitle = 'Diferencias físicas (♂ / ♀)',
  quoteTema = null,
  onDownload,
  downloadLabel = 'Descargar foto',
  onClose,
}: {
  open: boolean;
  src: string;
  fallbackSrc?: string;
  alt: string;
  title?: string;
  scientificName?: string;
  subtitle?: string;
  photoCredit?: string;
  photoLicense?: string;
  photoSourceUrl?: string;
  slides?: SpecimenSlide[];
  activeSlideIndex?: number;
  onActiveSlideIndexChange?: (index: number) => void;
  sexualDifferences?: string;
  sexualDifferencesTitle?: string;
  quoteTema?: TemaFraseCBLS | null;
  onDownload?: () => void;
  downloadLabel?: string;
  onClose: () => void;
}) => {
  const validSlides = Array.isArray(slides)
    ? slides.filter((s) => Boolean(s?.src?.trim()))
    : [];
  const hasCarousel = validSlides.length >= 2;
  const [internalSlideIndex, setInternalSlideIndex] = useState(0);
  const rawSlideIndex = activeSlideIndex ?? internalSlideIndex;
  const resolvedSlideIndex = hasCarousel
    ? ((rawSlideIndex % validSlides.length) + validSlides.length) % validSlides.length
    : 0;
  const activeSlide = hasCarousel ? validSlides[resolvedSlideIndex] : null;

  const cleanSrc = (activeSlide ? activeSlide.src : src || '').trim();
  const cleanFallbackSrc = activeSlide
    ? activeSlide.src.trim()
    : (fallbackSrc || '').trim() ||
      (cleanSrc && !cleanSrc.startsWith('blob:') ? cleanSrc : '');
  const effectiveAlt = activeSlide?.alt || alt;
  const effectivePhotoCredit = activeSlide
    ? activeSlide.credit ?? photoCredit
    : photoCredit;
  const effectivePhotoLicense = activeSlide
    ? activeSlide.license ?? photoLicense
    : photoLicense;
  const effectivePhotoSourceUrl = activeSlide
    ? activeSlide.sourceUrl ?? photoSourceUrl
    : photoSourceUrl;

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [displaySrc, setDisplaySrc] = useState<string>(cleanSrc || cleanFallbackSrc);
  const [imgError, setImgError] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [quoteText, setQuoteText] = useState<string>(() =>
    obtenerFraseCBLS(quoteTema),
  );

  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);
  const pinchStartRef = useRef<{ distance: number; zoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const clampZoom = (next: number) => Math.min(4, Math.max(1, Number(next.toFixed(2))));

  const showNextQuote = () => {
    setQuoteText(obtenerFraseCBLS(quoteTema));
  };

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const applyZoom = (next: number) => {
    const clamped = clampZoom(next);
    setZoom(clamped);
    if (clamped <= 1) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const selectSlide = (nextIdx: number) => {
    if (!hasCarousel) return;
    const normalized =
      ((nextIdx % validSlides.length) + validSlides.length) % validSlides.length;
    setInternalSlideIndex(normalized);
    onActiveSlideIndexChange?.(normalized);
    resetView();
    setImgError(false);
    setRetryCount(0);
  };

  const goToPrevSlide = () => selectSlide(resolvedSlideIndex - 1);
  const goToNextSlide = () => selectSlide(resolvedSlideIndex + 1);

  useEffect(() => {
    if (!open) return;
    resetView();
    setImgError(false);
    setRetryCount(0);
    const immediateCached = obtenerFotoCacheMemoriaSyncCBLS(cleanSrc);
    setDisplaySrc(immediateCached || cleanSrc || cleanFallbackSrc);

    let active = true;
    if (
      cleanSrc &&
      !immediateCached &&
      !cleanSrc.startsWith('blob:') &&
      !cleanSrc.startsWith('data:')
    ) {
      void obtenerFotoEspecieOfflineCBLS(cleanSrc).then((offlineUrl) => {
        if (active && offlineUrl && offlineUrl !== cleanSrc) {
          setDisplaySrc(offlineUrl);
          setImgError(false);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [open, cleanSrc, cleanFallbackSrc]);

  useEffect(() => {
    if (!open) return;
    setQuoteText(obtenerFraseCBLS(quoteTema));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if (hasCarousel && e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectSlide(resolvedSlideIndex - 1);
      } else if (hasCarousel && e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectSlide(resolvedSlideIndex + 1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom((z) => clampZoom(z + 0.5));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => {
          const next = clampZoom(z - 0.5);
          if (next <= 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose, quoteTema, hasCarousel, resolvedSlideIndex, validSlides.length]);

  const handleRetryImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetUrl = cleanFallbackSrc || cleanSrc;
    if (!targetUrl) return;
    invalidarBlobFotoEspecieCBLS(cleanFallbackSrc || cleanSrc);
    setImgError(false);
    setDisplaySrc(targetUrl);
    setRetryCount((prev) => prev + 1);
  };

  if (!open || typeof document === 'undefined') return null;

  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (zoom <= 1) return;
    e.preventDefault();
    movedRef.current = false;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      movedRef.current = true;
    }
    setOffset({
      x: dragStartRef.current.ox + dx,
      y: dragStartRef.current.oy + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartRef.current = {
        distance: getTouchDistance(e.touches),
        zoom,
      };
      dragStartRef.current = null;
      swipeStartRef.current = null;
      setIsDragging(false);
      return;
    }
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        lastTapRef.current = 0;
        swipeStartRef.current = null;
        applyZoom(zoom > 1.1 ? 1 : 2.25);
        return;
      }
      lastTapRef.current = now;

      if (zoom > 1) {
        swipeStartRef.current = null;
        movedRef.current = false;
        setIsDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          ox: offset.x,
          oy: offset.y,
        };
      } else if (hasCarousel) {
        movedRef.current = false;
        swipeStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDistance(e.touches);
      const scaleFactor = dist / Math.max(1, pinchStartRef.current.distance);
      applyZoom(pinchStartRef.current.zoom * scaleFactor);
      return;
    }
    if (e.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        movedRef.current = true;
      }
      setOffset({
        x: dragStartRef.current.ox + dx,
        y: dragStartRef.current.oy + dy,
      });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      hasCarousel &&
      zoom <= 1 &&
      swipeStartRef.current &&
      e.changedTouches.length > 0
    ) {
      const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
      const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
      if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        movedRef.current = true;
        if (dx < 0) {
          goToNextSlide();
        } else {
          goToPrevSlide();
        }
      }
    }
    pinchStartRef.current = null;
    dragStartRef.current = null;
    swipeStartRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const headingTitle = title || alt;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista detallada de ${headingTitle}`}
      className="fixed inset-0 z-[120] flex flex-col bg-[#020805]/95 text-foreground backdrop-blur-md"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !movedRef.current) {
          onClose();
        }
      }}
    >
      {/* Top Info & Close Bar */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#04110B]/90 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-white sm:text-base">
              {headingTitle}
            </p>
            {hasCarousel && activeSlide && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-orange-400/45 bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-200">
                <span>{activeSlide.label}</span>
                <span className="font-mono text-[10px] text-orange-300/80">
                  {resolvedSlideIndex + 1}/{validSlides.length}
                </span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            {scientificName && (
              <span className="truncate italic text-primary/90">{scientificName}</span>
            )}
            {scientificName && subtitle && <span aria-hidden="true">·</span>}
            {subtitle && <span className="truncate font-mono text-[11px]">{subtitle}</span>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              aria-label={downloadLabel}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-control border border-emerald-400/50 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-100 transition-colors hover:border-emerald-300 hover:bg-emerald-500/25 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Download className="h-4 w-4 text-emerald-300" />
              <span>{downloadLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista detallada"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-control border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:border-coral/60 hover:bg-coral/15 hover:text-coral focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-5 w-5" />
            <span className="hidden sm:inline">Cerrar</span>
          </button>
        </div>
      </div>

      {/* Main Zoomable Image Stage */}
      <div
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 sm:p-5 touch-none select-none ${
          zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget && !movedRef.current) {
            onClose();
          }
          movedRef.current = false;
        }}
      >
        {hasCarousel && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToPrevSlide();
              }}
              aria-label="Vista anterior"
              title="Anterior (←)"
              className="absolute left-3 top-1/2 z-[10] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#04110B]/85 text-white shadow-lg backdrop-blur-sm transition-colors hover:border-orange-400/70 hover:bg-[#081d14] hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-primary sm:left-5"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToNextSlide();
              }}
              aria-label="Vista siguiente"
              title="Siguiente (→)"
              className="absolute right-3 top-1/2 z-[10] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-[#04110B]/85 text-white shadow-lg backdrop-blur-sm transition-colors hover:border-orange-400/70 hover:bg-[#081d14] hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-primary sm:right-5"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}

        {!displaySrc || imgError ? (
          <div
            className="flex max-w-md flex-col items-center justify-center rounded-xl border border-emerald-800/60 bg-[#05120d]/95 p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ImageOff className="mb-3 h-10 w-10 text-emerald-300/65" />
            <p className="text-sm font-semibold text-white">{headingTitle}</p>
            {scientificName && (
              <p className="mt-0.5 text-xs italic text-primary/85">{scientificName}</p>
            )}
            <p className="mt-2.5 text-xs leading-relaxed text-emerald-100/75">
              No se pudo mostrar la fotografía ampliada en este momento. Si estás sin
              conexión y esta imagen aún no está en caché, intenta nuevamente al recuperar señal.
            </p>
            {(cleanFallbackSrc || cleanSrc) && (
              <button
                type="button"
                onClick={handleRetryImage}
                className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-control border border-emerald-400/50 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-100 transition-colors hover:border-emerald-300 hover:bg-emerald-500/25 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reintentar carga
              </button>
            )}
          </div>
        ) : (
          <img
            key={`${displaySrc}-${retryCount}`}
            src={displaySrc}
            alt={effectiveAlt}
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => {
              if (cleanFallbackSrc && displaySrc !== cleanFallbackSrc) {
                invalidarBlobFotoEspecieCBLS(cleanFallbackSrc);
                setDisplaySrc(cleanFallbackSrc);
                return;
              }
              setImgError(true);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              applyZoom(zoom > 1.1 ? 1 : 2.25);
            }}
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
            }}
            className={`max-h-full max-w-full rounded-lg object-contain shadow-2xl ${
              isDragging ? '' : 'transition-transform duration-150 ease-out'
            }`}
          />
        )}
      </div>

      {/* Photo Credit Strip — discreetly below enlarged photograph when present */}
      {effectivePhotoCredit?.trim() && (
        <div
          className="shrink-0 px-3 pb-2 sm:px-6"
          onClick={(e) => e.stopPropagation()}
        >
          <PhotoCreditStrip
            credit={effectivePhotoCredit}
            license={effectivePhotoLicense}
            sourceUrl={effectivePhotoSourceUrl}
            tone="orange"
            className="rounded-lg border border-orange-500/35"
          />
        </div>
      )}

      {/* Physical Sexual Differences Block — directly below enlarged photograph */}
      {sexualDifferences?.trim() && (
        <div
          className="shrink-0 px-3 pb-2 sm:px-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="max-h-32 overflow-y-auto rounded-lg border border-orange-400/35 bg-[#081711]/95 px-3.5 py-2.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-300">
              {sexualDifferencesTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-50/95">
              {sexualDifferences.trim()}
            </p>
          </div>
        </div>
      )}

      {/* CBLS Quote Banner — right above the bottom zoom controls bar */}
      <div
        className="shrink-0 px-3 pb-2 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          id="cblsQuoteBanner"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/20 bg-emerald-950/50 px-4 py-2 text-emerald-100/95"
        >
          <p id="cblsQuoteText" className="cbls-quote-bar m-0">
            “{quoteText}”
          </p>
          <button
            type="button"
            onClick={showNextQuote}
            title="Cambiar frase"
            className="shrink-0 rounded bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-primary"
          >
            Nueva frase
          </button>
        </div>
      </div>

      {/* Bottom Zoom Controls Bar (Thumb-friendly) */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#04110B]/90 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="hidden text-xs text-muted md:block">
          {hasCarousel
            ? 'Usa ← / → o las flechas para alternar vistas · Doble clic o rueda para acercar'
            : 'Doble clic o rueda del ratón para acercar · Arrastra para explorar detalles'}
        </p>
        <p className="text-[11px] text-muted md:hidden">
          {hasCarousel
            ? 'Desliza o usa las flechas · Pellizca para acercar'
            : 'Pellizca o toca dos veces para acercar'}
        </p>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.5)}
            disabled={zoom <= 1}
            aria-label="Alejar imagen"
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-white/15 bg-white/5 text-white transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-35"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={resetView}
            title="Restablecer al 100%"
            className="inline-flex h-11 min-w-[68px] items-center justify-center rounded-control border border-white/15 bg-white/5 px-3 font-mono text-xs font-semibold tabular-nums text-white transition-colors hover:border-primary/50 hover:text-primary"
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.5)}
            disabled={zoom >= 4}
            aria-label="Acercar imagen"
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-white/15 bg-white/5 text-white transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-35"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          {zoom > 1 && (
            <button
              type="button"
              onClick={resetView}
              aria-label="Restablecer vista"
              className="inline-flex h-11 items-center gap-1.5 rounded-control border border-primary/35 bg-primary/15 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ajustar</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export const SpecimenImage = ({
  src,
  resetKey,
  alt,
  scientificName,
  title,
  subtitle,
  photoCredit,
  photoLicense,
  photoSourceUrl,
  slides,
  lightboxSlides,
  deferredSlidesLabel,
  activeSlideIndex,
  onActiveSlideIndexChange,
  sexualDifferences,
  sexualDifferencesTitle,
  slideBadgePosition = 'top-left',
  thumbnailMode = false,
  fit = 'contain',
  zoomable = true,
  showZoomHint = true,
  onDownload,
  downloadLabel,
  className = '',
}: {
  src?: string;
  resetKey?: string;
  alt: string;
  scientificName: string;
  title?: string;
  subtitle?: string;
  photoCredit?: string;
  photoLicense?: string;
  photoSourceUrl?: string;
  slides?: SpecimenSlide[];
  /** Slides deferred until the enlarged lightbox opens (avoids downloading secondary photos in grid thumbnails) */
  lightboxSlides?: SpecimenSlide[];
  /** Optional subtle badge text shown in thumbnailMode when deferred secondary photos exist */
  deferredSlidesLabel?: string;
  activeSlideIndex?: number;
  onActiveSlideIndexChange?: (index: number) => void;
  sexualDifferences?: string;
  sexualDifferencesTitle?: string;
  slideBadgePosition?: 'top-left' | 'top-right';
  /** Lightweight grid thumbnail mode: lazy loading, async decoding, single <img> without blurred backdrop duplicate */
  thumbnailMode?: boolean;
  fit?: 'contain' | 'cover';
  zoomable?: boolean;
  showZoomHint?: boolean;
  onDownload?: () => void;
  downloadLabel?: string;
  className?: string;
}) => {
  const validSlides = Array.isArray(slides)
    ? slides.filter((s) => Boolean(s?.src?.trim()))
    : [];
  const validLightboxSlides = Array.isArray(lightboxSlides)
    ? lightboxSlides.filter((s) => Boolean(s?.src?.trim()))
    : [];
  const hasCarousel = validSlides.length >= 2;
  const effectiveLightboxSlides = hasCarousel
    ? validSlides
    : validLightboxSlides.length >= 2
      ? validLightboxSlides
      : undefined;
  const [internalSlideIndex, setInternalSlideIndex] = useState(0);
  const rawSlideIndex = activeSlideIndex ?? internalSlideIndex;
  const resolvedSlideIndex = hasCarousel
    ? ((rawSlideIndex % validSlides.length) + validSlides.length) % validSlides.length
    : 0;
  const activeSlide = hasCarousel ? validSlides[resolvedSlideIndex] : null;

  const cleanSrc = (activeSlide ? activeSlide.src : src || '').trim();
  const effectiveAlt = activeSlide?.alt || alt;
  const effectiveCredit = activeSlide
    ? activeSlide.credit ?? photoCredit
    : photoCredit;
  const effectiveLicense = activeSlide
    ? activeSlide.license ?? photoLicense
    : photoLicense;
  const effectiveSourceUrl = activeSlide
    ? activeSlide.sourceUrl ?? photoSourceUrl
    : photoSourceUrl;

  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    () => obtenerFotoCacheMemoriaSyncCBLS(cleanSrc) || cleanSrc,
  );
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const handleSelectSlide = (nextIdx: number) => {
    if (!hasCarousel) return;
    const normalized =
      ((nextIdx % validSlides.length) + validSlides.length) % validSlides.length;
    setInternalSlideIndex(normalized);
    onActiveSlideIndexChange?.(normalized);
  };

  useEffect(() => {
    setFailed(false);
    const immediateCached = obtenerFotoCacheMemoriaSyncCBLS(cleanSrc);
    setResolvedSrc(immediateCached || cleanSrc);
    if (!cleanSrc || immediateCached) return;
    let active = true;
    void obtenerFotoEspecieOfflineCBLS(cleanSrc).then((offlineUrl) => {
      if (active && offlineUrl && offlineUrl !== cleanSrc) {
        setResolvedSrc(offlineUrl);
        setFailed(false);
      }
    });
    return () => {
      active = false;
    };
  }, [cleanSrc, resetKey]);

  if (!resolvedSrc || failed) {
    return (
      <div
        role="img"
        aria-label={effectiveAlt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-surface-elevated via-surface to-background p-4 text-center ${className}`}
      >
        <ImageOff className="mb-2 h-8 w-8 text-muted/60" />
        <span className="font-mono text-xs text-secondary">Imagen por URL</span>
        <span className="mt-0.5 max-w-[90%] truncate text-xs italic text-muted">
          {scientificName || effectiveAlt}
        </span>
      </div>
    );
  }

  const handleOpenLightbox = (e: React.MouseEvent | React.KeyboardEvent) => {
    if (!zoomable) return;
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    e.stopPropagation();
    setFailed(false);
    setLightboxOpen(true);
  };

  return (
    <>
      <div
        role={zoomable ? 'button' : undefined}
        tabIndex={zoomable ? 0 : undefined}
        aria-label={
          zoomable
            ? `Ver imagen completa de ${title || effectiveAlt} con detalle`
            : undefined
        }
        title={zoomable ? 'Tocar para ver imagen completa y con detalle' : undefined}
        onClick={zoomable ? handleOpenLightbox : undefined}
        onKeyDown={(e) => {
          if (hasCarousel && e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            handleSelectSlide(resolvedSlideIndex - 1);
            return;
          }
          if (hasCarousel && e.key === 'ArrowRight') {
            e.preventDefault();
            e.stopPropagation();
            handleSelectSlide(resolvedSlideIndex + 1);
            return;
          }
          if (zoomable && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleOpenLightbox(e);
          }
        }}
        onTouchStart={
          hasCarousel
            ? (e) => {
                if (e.touches.length === 1) {
                  swipedRef.current = false;
                  swipeStartRef.current = {
                    x: e.touches[0].clientX,
                    y: e.touches[0].clientY,
                  };
                }
              }
            : undefined
        }
        onTouchEnd={
          hasCarousel
            ? (e) => {
                if (swipeStartRef.current && e.changedTouches.length > 0) {
                  const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
                  const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
                  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                    swipedRef.current = true;
                    handleSelectSlide(
                      dx < 0 ? resolvedSlideIndex + 1 : resolvedSlideIndex - 1,
                    );
                  }
                }
                swipeStartRef.current = null;
              }
            : undefined
        }
        className={`group/specimen relative overflow-hidden bg-[#040D09] ${
          zoomable
            ? 'cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary'
            : ''
        } ${className}`}
      >
        {fit === 'contain' && !thumbnailMode && (
          <>
            <img
              src={resolvedSrc}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-35 blur-xl saturate-125"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35"
            />
          </>
        )}

        {thumbnailMode && fit === 'contain' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,52,36,0.28)_0%,rgba(4,13,9,0.92)_100%)]"
          />
        )}

        <img
          src={resolvedSrc}
          alt={effectiveAlt}
          loading="lazy"
          decoding="async"
          fetchPriority={thumbnailMode ? 'low' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => {
            if (cleanSrc && resolvedSrc !== cleanSrc) {
              invalidarBlobFotoEspecieCBLS(cleanSrc);
              setResolvedSrc(cleanSrc);
              return;
            }
            setFailed(true);
          }}
          className={`relative z-[1] h-full w-full ${
            fit === 'contain' ? 'object-contain' : 'object-cover'
          } ${
            zoomable
              ? 'transition-transform duration-200 ease-out group-hover/specimen:scale-[1.02]'
              : ''
          }`}
        />

        {!hasCarousel && effectiveLightboxSlides && (
          <div
            className={`pointer-events-none absolute top-2.5 z-[3] inline-flex items-center gap-1 rounded-md border border-orange-400/45 bg-[#04110B]/88 px-2 py-0.5 text-[10px] font-semibold text-orange-200 shadow-sm backdrop-blur-sm ${
              slideBadgePosition === 'top-right' ? 'right-2.5' : 'left-3 top-3'
            }`}
          >
            <span>{deferredSlidesLabel || `${effectiveLightboxSlides.length} fotos`}</span>
          </div>
        )}

        {hasCarousel && activeSlide && (
          <>
            <div
              className={`pointer-events-none absolute top-2.5 z-[3] inline-flex items-center gap-1.5 rounded-md border border-orange-400/45 bg-[#04110B]/88 px-2.5 py-1 text-xs font-semibold text-orange-200 shadow-sm backdrop-blur-sm ${
                slideBadgePosition === 'top-right' ? 'right-2.5' : 'left-3 top-3'
              }`}
            >
              <span>{activeSlide.label}</span>
              <span className="font-mono text-[10px] text-orange-300/80">
                {resolvedSlideIndex + 1}/{validSlides.length}
              </span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectSlide(resolvedSlideIndex - 1);
              }}
              aria-label="Vista anterior"
              title="Anterior"
              className="absolute left-2.5 top-1/2 z-[4] inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#04110B]/85 text-white shadow-md backdrop-blur-sm transition-colors hover:border-orange-400/75 hover:bg-[#081d14] hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectSlide(resolvedSlideIndex + 1);
              }}
              aria-label="Vista siguiente"
              title="Siguiente"
              className="absolute right-2.5 top-1/2 z-[4] inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-[#04110B]/85 text-white shadow-md backdrop-blur-sm transition-colors hover:border-orange-400/75 hover:bg-[#081d14] hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {zoomable && showZoomHint && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 z-[2] inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#04110B]/85 px-2 py-1 text-[11px] font-medium text-white/90 shadow-sm backdrop-blur-sm transition-colors group-hover/specimen:border-primary/60 group-hover/specimen:text-primary"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ampliar</span>
          </span>
        )}
      </div>

      {zoomable && lightboxOpen && (
        <ImageLightbox
          open={lightboxOpen}
          src={resolvedSrc || cleanSrc}
          fallbackSrc={cleanSrc}
          alt={effectiveAlt}
          title={title || effectiveAlt}
          scientificName={scientificName}
          subtitle={subtitle}
          photoCredit={effectiveCredit}
          photoLicense={effectiveLicense}
          photoSourceUrl={effectiveSourceUrl}
          slides={effectiveLightboxSlides}
          activeSlideIndex={hasCarousel ? resolvedSlideIndex : undefined}
          onActiveSlideIndexChange={hasCarousel ? handleSelectSlide : undefined}
          sexualDifferences={sexualDifferences}
          sexualDifferencesTitle={sexualDifferencesTitle}
          onDownload={onDownload}
          downloadLabel={downloadLabel}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
};
