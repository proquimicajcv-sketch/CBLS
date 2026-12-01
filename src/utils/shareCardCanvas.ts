import pumaBackdrop from '../assets/images/puma_hero_backdrop_1794610659168.jpg';
import type { SightingEntry, SpeciesRecord } from '../types/cbls';
import type { RangoCBLS } from './ranks';

const CBLS_LOGO_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-11-12_at_10.43.47_e0604207.jpeg';

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const isLocalOrInline =
      src.startsWith('/') ||
      src.startsWith('data:') ||
      src.startsWith('blob:');
    if (!isLocalOrInline) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focalX = 0.5,
  focalY = 0.34,
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return;

  const targetRatio = dw / dh;
  const sourceRatio = imgW / imgH;

  let sx = 0;
  let sy = 0;
  let sw = imgW;
  let sh = imgH;

  if (sourceRatio > targetRatio) {
    sw = imgH * targetRatio;
    sx = (imgW - sw) * focalX;
  } else {
    sh = imgW / targetRatio;
    sy = (imgH - sh) * focalY;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export function wrapCanvasText(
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

/**
 * Draws the signature Portada Puma face chiaroscuro backdrop onto a square/portrait canvas,
 * preserving the dramatic eyes and snout in the upper-center while ensuring crisp text contrast.
 */
export async function drawPumaCardBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): Promise<void> {
  // Deep dark-emerald base matching #040706 -> #030F0A
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#040706');
  baseGrad.addColorStop(0.5, '#06140F');
  baseGrad.addColorStop(1, '#030F0A');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Prominent Puma face backdrop matching Portada hero
  try {
    const pumaImg = await loadImageElement(pumaBackdrop);
    ctx.save();
    ctx.globalAlpha = 0.88;
    // Draw Puma across the upper ~68% with cover crop so its face & eyes sit prominently in the upper-center
    drawCoverImage(ctx, pumaImg, 0, 0, width, Math.round(height * 0.72), 0.5, 0.3);
    ctx.restore();

    // Radial chiaroscuro vignette letting the Puma's eyes shine through center while softening edges
    const radial = ctx.createRadialGradient(
      width * 0.5,
      height * 0.3,
      width * 0.08,
      width * 0.5,
      height * 0.32,
      width * 0.65,
    );
    radial.addColorStop(0, 'rgba(4, 7, 6, 0.06)');
    radial.addColorStop(0.58, 'rgba(4, 10, 8, 0.48)');
    radial.addColorStop(1, 'rgba(3, 15, 10, 0.92)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);

    // Top scrim for institutional header legibility + bottom fade into solid dark-emerald canvas
    const verticalScrim = ctx.createLinearGradient(0, 0, 0, height);
    verticalScrim.addColorStop(0, 'rgba(4, 8, 7, 0.72)');
    verticalScrim.addColorStop(0.18, 'rgba(4, 8, 7, 0.14)');
    verticalScrim.addColorStop(0.42, 'rgba(3, 15, 10, 0.28)');
    verticalScrim.addColorStop(0.64, 'rgba(3, 15, 10, 0.88)');
    verticalScrim.addColorStop(1, 'rgba(3, 15, 10, 0.98)');
    ctx.fillStyle = verticalScrim;
    ctx.fillRect(0, 0, width, height);
  } catch {
    // Fallback subtle emerald glow if backdrop fails to load
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.25,
      40,
      width * 0.5,
      height * 0.3,
      width * 0.6,
    );
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.14)');
    glow.addColorStop(1, 'rgba(3, 15, 10, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle emerald architectural border frame
  drawRoundedRectPath(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.strokeStyle = 'rgba(167, 232, 195, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

export interface SightingShareCardParams {
  sighting: SightingEntry;
  species: SpeciesRecord | null;
  commonName: string;
  scientificName: string;
  sectorLabel: string;
  rank: RangoCBLS;
  quote: string;
  isAlly?: boolean;
}

export async function renderSightingShareCardBlob(
  params: SightingShareCardParams,
): Promise<Blob | null> {
  const {
    sighting,
    species,
    commonName,
    scientificName,
    sectorLabel,
    rank,
    quote,
    isAlly = false,
  } = params;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  await drawPumaCardBackdrop(ctx, 1080, 1080);

  const isCbls = sighting.enCbls !== false;
  const externalCorridor =
    sighting.corredorNombre?.trim() || 'Otro corredor de Costa Rica';

  // Top Header Row: Institutional title left + CBLS crest right
  ctx.fillStyle = isCbls ? '#A7E8C3' : '#FCD34D';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  wrapCanvasText(
    ctx,
    isCbls
      ? 'BITÁCORA CBLS — CORREDOR BIOLÓGICO LOS SANTOS'
      : `BITÁCORA CBLS (REGISTRO EXTERNO) — ${externalCorridor.toUpperCase()}`,
    72,
    94,
    820,
    26,
    2,
  );

  ctx.fillStyle = isCbls
    ? 'rgba(226, 250, 236, 0.78)'
    : 'rgba(254, 243, 199, 0.82)';
  ctx.font = '400 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isCbls
      ? 'Tarrazú · Dota · León Cortés Castro, Costa Rica'
      : 'Costa Rica · Fuera del CBLS (fuera de métricas oficiales)',
    72,
    144,
  );

  const codeLabel = species?.catalogCode || sighting.occurrenceId;
  if (codeLabel) {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = isCbls
      ? 'rgba(184, 235, 208, 0.85)'
      : 'rgba(253, 230, 138, 0.85)';
    ctx.font = '600 19px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(codeLabel, 916, 102);
    ctx.restore();
  }

  // Subtle CBLS official logo in rounded dark container on top-right
  try {
    const logoImg = await loadImageElement(CBLS_LOGO_PATH);
    ctx.save();
    drawRoundedRectPath(ctx, 932, 68, 76, 76, 16);
    ctx.fillStyle = 'rgba(5, 18, 13, 0.88)';
    ctx.fill();
    ctx.clip();
    drawCoverImage(ctx, logoImg, 936, 72, 68, 68, 0.5, 0.5);
    ctx.restore();

    drawRoundedRectPath(ctx, 932, 68, 76, 76, 16);
    ctx.strokeStyle = 'rgba(167, 232, 195, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } catch {
    // Logo is decorative; skip if unavailable
  }

  // Leave generous breathing window (y ~ 148..396) so the Puma's face & eyes stand out vividly!
  const speciesBlockY = 408;

  // Optional species/sighting thumbnail next to title (prioritize field fotoTemporal)
  const isPorIdentificar =
    sighting.esPorIdentificar === true ||
    sighting.especieId === null ||
    sighting.speciesId === 'por-identificar';
  const thumbSrc =
    sighting.fotoTemporal ||
    sighting.photoUrl ||
    (isPorIdentificar ? '' : species?.photoUrl || '');
  let textStartX = 72;
  let titleMaxWidth = 936;

  if (thumbSrc) {
    try {
      const thumbImg = await loadImageElement(thumbSrc);
      ctx.save();
      drawRoundedRectPath(ctx, 72, speciesBlockY - 8, 120, 120, 20);
      ctx.fillStyle = '#05100c';
      ctx.fill();
      ctx.clip();
      drawCoverImage(ctx, thumbImg, 72, speciesBlockY - 8, 120, 120, 0.5, 0.45);
      ctx.restore();

      drawRoundedRectPath(ctx, 72, speciesBlockY - 8, 120, 120, 20);
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      textStartX = 216;
      titleMaxWidth = 792;
    } catch {
      // Skip thumbnail cleanly if external CORS blocks drawing
    }
  }

  // Species common & scientific name
  ctx.save();
  ctx.shadowColor = 'rgba(2, 8, 5, 0.85)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px system-ui, -apple-system, sans-serif';
  const afterTitleY = wrapCanvasText(
    ctx,
    commonName,
    textStartX,
    speciesBlockY + 32,
    titleMaxWidth,
    48,
    2,
  );
  ctx.restore();

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'italic 29px Georgia, serif';
  ctx.fillText(scientificName, textStartX, afterTitleY - 2);

  ctx.fillStyle = 'rgba(184, 235, 208, 0.85)';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${species?.taxon || 'Biodiversidad'} · ${sighting.individualCount} ind. · ${sighting.observationMethod || 'En persona'}`,
    textStartX,
    afterTitleY + 30,
  );

  // Translucent dark-emerald glass metadata panel
  const boxY = Math.max(544, afterTitleY + 46);
  const boxH = 196;
  drawRoundedRectPath(ctx, 72, boxY, 936, boxH, 22);
  ctx.fillStyle = 'rgba(6, 22, 16, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('SECTOR Y CANTÓN', 106, boxY + 40);

  // Scientific Verification Seal pill (top-right inside glass metadata panel)
  const isVerified = sighting.estadoValidacion === 'verificado';
  const badgeText = isVerified
    ? `✓ VERIFICADO · CURADOR: ${(sighting.validadoPor || 'CBLS').toUpperCase()}`
    : 'OBSERVACIÓN DE CAMPO';
  ctx.save();
  ctx.font = '700 15px ui-monospace, SFMono-Regular, monospace';
  const measuredPillW = Math.min(520, Math.ceil(ctx.measureText(badgeText).width) + 28);
  const pillX = 976 - measuredPillW;
  const pillY = boxY + 18;
  drawRoundedRectPath(ctx, pillX, pillY, measuredPillW, 30, 15);
  ctx.fillStyle = isVerified
    ? 'rgba(16, 185, 129, 0.24)'
    : 'rgba(10, 31, 23, 0.85)';
  ctx.fill();
  ctx.strokeStyle = isVerified
    ? 'rgba(110, 231, 183, 0.65)'
    : 'rgba(110, 231, 183, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = isVerified ? '#a7f3d0' : 'rgba(167, 243, 208, 0.72)';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, pillX + measuredPillW / 2, pillY + 20, measuredPillW - 18);
  ctx.restore();

  ctx.fillStyle = '#f0fdf4';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  wrapCanvasText(ctx, sectorLabel, 106, boxY + 74, 868, 32, 1);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('FECHA Y HORA', 106, boxY + 128);
  ctx.fillText('ALTITUD', 450, boxY + 128);
  ctx.fillText('REGISTRO', 760, boxY + 128);

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(
    `${sighting.observedDate} · ${sighting.observedTime}`,
    106,
    boxY + 164,
  );
  ctx.fillText(
    `${sighting.elevationM.toLocaleString('es-CR')} m s.n.m.`,
    450,
    boxY + 164,
  );
  ctx.fillText(`${sighting.individualCount} ind.`, 760, boxY + 164);

  // Brigadista / Aliado & Rank Badge row
  const badgeRowY = boxY + boxH + 28;
  if (isAlly) {
    ctx.fillStyle = 'rgba(20, 184, 166, 0.18)';
    ctx.beginPath();
    ctx.arc(122, badgeRowY + 44, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.fillStyle = '#99f6e4';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AC', 122, badgeRowY + 54);
    ctx.restore();
  } else {
    try {
      const badgeImg = await loadImageElement(`/img/${rank.archivo}.png`);
      ctx.save();
      ctx.beginPath();
      ctx.arc(122, badgeRowY + 44, 44, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(badgeImg, 72, badgeRowY - 6, 100, 100);
      ctx.restore();

      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(122, badgeRowY + 44, 44, 0, Math.PI * 2);
      ctx.stroke();
    } catch {
      ctx.fillStyle = '#0d261d';
      ctx.beginPath();
      ctx.arc(122, badgeRowY + 44, 44, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('REGISTRADO POR', 192, badgeRowY + 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 29px system-ui, -apple-system, sans-serif';
  ctx.fillText(sighting.observer, 192, badgeRowY + 56);

  ctx.fillStyle = isAlly ? '#99f6e4' : '#a7f3d0';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    isAlly
      ? 'Aliado Comunitario · Ciencia Ciudadana'
      : `Nivel ${rank.nivel} · ${rank.titulo}`,
    192,
    badgeRowY + 86,
  );

  // Conservation quote footer
  if (quote) {
    const dividerY = badgeRowY + 106;
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, dividerY);
    ctx.lineTo(1008, dividerY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(209, 250, 229, 0.88)';
    ctx.font = 'italic 23px Georgia, serif';
    wrapCanvasText(ctx, `“${quote}”`, 72, dividerY + 36, 936, 32, 2);
  }

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export interface RankUpShareCardParams {
  memberName: string;
  newRank: RangoCBLS;
  totalSightings: number;
  quote: string;
}

export async function renderRankUpShareCardBlob(
  params: RankUpShareCardParams,
): Promise<Blob | null> {
  const { memberName, newRank, totalSightings, quote } = params;

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  await drawPumaCardBackdrop(ctx, 1080, 1080);

  // Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A7E8C3';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('ASCENSO EN LA BRIGADA · BITÁCORA CBLS', 540, 104);

  ctx.fillStyle = 'rgba(226, 250, 236, 0.78)';
  ctx.font = '400 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('Corredor Biológico Los Santos · Costa Rica', 540, 138);
  ctx.restore();

  // Rank Medal positioned below the Puma's eyes so both face and medal shine
  const medalCenterY = 516;
  const medalRadius = 112;

  ctx.save();
  ctx.shadowColor = 'rgba(52, 211, 153, 0.35)';
  ctx.shadowBlur = 36;
  ctx.fillStyle = '#071711';
  ctx.beginPath();
  ctx.arc(540, medalCenterY, medalRadius + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  try {
    const badgeImg = await loadImageElement(`/img/${newRank.archivo}.png`);
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, medalCenterY, medalRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(
      badgeImg,
      540 - medalRadius * 1.12,
      medalCenterY - medalRadius * 1.12,
      medalRadius * 2.24,
      medalRadius * 2.24,
    );
    ctx.restore();
  } catch {
    ctx.fillStyle = '#0d261d';
    ctx.beginPath();
    ctx.arc(540, medalCenterY, medalRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(540, medalCenterY, medalRadius + 4, 0, Math.PI * 2);
  ctx.stroke();

  // Rank title & member info
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(newRank.titulo, 540, 710);

  ctx.fillStyle = '#86efac';
  ctx.font = '700 28px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(
    `NIVEL ${newRank.nivel} · ${totalSightings} ${totalSightings === 1 ? 'AVISTAMIENTO' : 'AVISTAMIENTOS'}`,
    540,
    756,
  );

  ctx.fillStyle = '#f0fdf4';
  ctx.font = '600 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(memberName, 540, 816);
  ctx.restore();

  // Quote box
  if (quote) {
    drawRoundedRectPath(ctx, 96, 868, 888, 128, 20);
    ctx.fillStyle = 'rgba(6, 22, 16, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(209, 250, 229, 0.9)';
    ctx.font = 'italic 24px Georgia, serif';
    wrapCanvasText(ctx, `“${quote}”`, 128, 916, 824, 34, 2);
  }

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}
