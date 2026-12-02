import type { CardFormatId } from '../types/studio';
import { generateGradientColors } from '../utils/format';
import { type ThemePalette, withAlpha } from './themes';

export const CANVAS_FONT =
  '"Inter Variable", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export interface FrameLayout {
  width: number;
  height: number;
  format: CardFormatId;
  padX: number;
  padTop: number;
  padBottom: number;
  contentW: number;
  bodyTop: number;
  bodyBottom: number;
  bodyH: number;
}

export function getFrameLayout(
  width: number,
  height: number,
  format: CardFormatId
): FrameLayout {
  const padX = format === 'story' ? 68 : format === 'portrait' ? 64 : 60;
  const padTop = format === 'story' ? 128 : format === 'portrait' ? 62 : 52;
  const padBottom = format === 'story' ? 112 : format === 'portrait' ? 54 : 46;
  const headerH = format === 'story' ? 142 : format === 'portrait' ? 124 : 114;
  const footerH = format === 'story' ? 54 : 44;

  const bodyTop = padTop + headerH;
  const bodyBottom = height - padBottom - footerH;

  return {
    width,
    height,
    format,
    padX,
    padTop,
    padBottom,
    contentW: width - padX * 2,
    bodyTop,
    bodyBottom,
    bodyH: bodyBottom - bodyTop,
  };
}

let cachedNoisePatternCanvas: HTMLCanvasElement | null = null;

function getNoiseCanvas(): HTMLCanvasElement {
  if (cachedNoisePatternCanvas) return cachedNoisePatternCanvas;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const img = g.createImageData(size, size);
    const d = img.data;
    let seed = 42197;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 0xff;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 10;
    }
    g.putImageData(img, 0, 0);
  }
  cachedNoisePatternCanvas = c;
  return c;
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThemePalette
): void {
  const baseGrad = ctx.createLinearGradient(0, 0, width * 0.4, height);
  baseGrad.addColorStop(0, palette.bgBase);
  baseGrad.addColorStop(0.55, palette.bgSecondary);
  baseGrad.addColorStop(1, palette.bgBase);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Ambient glow top-left
  const g1 = ctx.createRadialGradient(
    width * 0.18,
    height * 0.16,
    10,
    width * 0.18,
    height * 0.16,
    width * 0.72
  );
  g1.addColorStop(0, palette.glowPrimary);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  // Ambient glow bottom-right
  const g2 = ctx.createRadialGradient(
    width * 0.85,
    height * 0.82,
    10,
    width * 0.85,
    height * 0.82,
    width * 0.68
  );
  g2.addColorStop(0, palette.glowSecondary);
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric ring accent in background
  ctx.save();
  ctx.strokeStyle = withAlpha(palette.accent, palette.id === 'minimal' ? 0.05 : 0.08);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(width * 0.9, height * 0.14, width * 0.24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width * 0.1, height * 0.88, width * 0.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle film grain texture
  const noisePattern = ctx.createPattern(getNoiseCanvas(), 'repeat');
  if (noisePattern) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = noisePattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

export function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  palette: ThemePalette,
  options?: { topAccent?: boolean; strong?: boolean; borderColor?: string }
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = options?.strong ? palette.cardStrongFill : palette.cardFill;
  ctx.fill();

  ctx.strokeStyle = options?.borderColor ?? palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (options?.topAccent) {
    ctx.clip();
    const stripe = ctx.createLinearGradient(x, y, x + w, y);
    stripe.addColorStop(0, palette.accent);
    stripe.addColorStop(0.65, palette.accentSecondary);
    stripe.addColorStop(1, withAlpha(palette.accent, 0.2));
    ctx.fillStyle = stripe;
    ctx.fillRect(x, y, w, 4);
  }
  ctx.restore();
}

export function drawEllipsisText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
): void {
  ctx.save();
  ctx.textAlign = align;
  let str = text;
  if (ctx.measureText(str).width <= maxWidth) {
    ctx.fillText(str, x, y);
    ctx.restore();
    return;
  }

  const ellipsis = '…';
  while (str.length > 1 && ctx.measureText(str + ellipsis).width > maxWidth) {
    str = str.slice(0, -1);
  }
  ctx.fillText(str.trimEnd() + ellipsis, x, y);
  ctx.restore();
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === maxLines - 1 && i === lines.length - 1) {
      drawEllipsisText(ctx, line, x, y + i * lineHeight, maxWidth, ctx.textAlign);
    } else {
      ctx.fillText(line, x, y + i * lineHeight);
    }
  }

  return lines.length;
}

export function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  palette: ThemePalette,
  options?: { filled?: boolean; fontSize?: number; height?: number; padX?: number }
): number {
  const fontSize = options?.fontSize ?? 19;
  const h = options?.height ?? 38;
  const padX = options?.padX ?? 18;
  const filled = options?.filled ?? false;

  ctx.save();
  ctx.font = `700 ${fontSize}px ${CANVAS_FONT}`;
  const textW = ctx.measureText(label).width;
  const w = textW + padX * 2;

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  if (filled) {
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.fillStyle = palette.pillTextOnAccent;
  } else {
    ctx.fillStyle = withAlpha(palette.accent, 0.14);
    ctx.fill();
    ctx.strokeStyle = withAlpha(palette.accent, 0.42);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = palette.accent;
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, y + h / 2 + 1);
  ctx.restore();
  return w;
}

export function drawCoverArt(
  ctx: CanvasRenderingContext2D,
  bitmap: ImageBitmap | null | undefined,
  x: number,
  y: number,
  size: number,
  radius: number,
  fallbackSeed: string,
  initials: string,
  shape: 'square' | 'circle' = 'square'
): void {
  ctx.save();
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x, y, size, size, radius);
  }
  ctx.clip();

  if (bitmap) {
    // Cover-fit crop
    const srcRatio = bitmap.width / bitmap.height;
    let sx = 0;
    let sy = 0;
    let sw = bitmap.width;
    let sh = bitmap.height;
    if (srcRatio > 1) {
      sw = bitmap.height;
      sx = (bitmap.width - sw) / 2;
    } else if (srcRatio < 1) {
      sh = bitmap.width;
      sy = (bitmap.height - sh) / 2;
    }
    ctx.drawImage(bitmap, sx, sy, sw, sh, x, y, size, size);
  } else {
    const [c1, c2] = generateGradientColors(fallbackSeed);
    const grad = ctx.createLinearGradient(x, y, x + size, y + size);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = `800 ${Math.round(size * 0.34)}px ${CANVAS_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, x + size / 2, y + size / 2 + 2);
  }

  ctx.restore();

  // Subtle rim border
  ctx.save();
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x, y, size, size, radius);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawCleanHeader(
  ctx: CanvasRenderingContext2D,
  layout: FrameLayout,
  palette: ThemePalette,
  badgeText: string,
  titleText: string,
  rightBadgeText: string
): void {
  const { padX, padTop, contentW } = layout;

  drawPillBadge(ctx, badgeText, padX, padTop, palette, {
    filled: true,
    fontSize: 18,
    height: 36,
    padX: 16,
  });

  ctx.save();
  ctx.font = `700 18px ${CANVAS_FONT}`;
  const rightPillW = ctx.measureText(rightBadgeText).width + 32;
  ctx.restore();

  drawPillBadge(ctx, rightBadgeText, padX + contentW - rightPillW, padTop, palette, {
    filled: false,
    fontSize: 18,
    height: 36,
    padX: 16,
  });

  // Main Header Title
  const titleY = padTop + (layout.format === 'story' ? 88 : 80);
  ctx.save();
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `900 ${layout.format === 'story' ? 50 : 44}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  drawEllipsisText(ctx, titleText, padX, titleY, contentW);
  ctx.restore();

  // Subtle separator gradient rule
  const lineY = layout.bodyTop - 16;
  const ruleGrad = ctx.createLinearGradient(padX, lineY, padX + contentW, lineY);
  ruleGrad.addColorStop(0, withAlpha(palette.accent, 0.7));
  ruleGrad.addColorStop(0.5, withAlpha(palette.cardBorder, 0.7));
  ruleGrad.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(padX, lineY, contentW, 2);
}

export function drawBrandFooter(
  ctx: CanvasRenderingContext2D,
  layout: FrameLayout,
  palette: ThemePalette,
  showWatermark: boolean,
  leftNote: string
): void {
  const { padX, contentW, bodyBottom, height, padBottom } = layout;
  const footerY = bodyBottom + (height - padBottom - bodyBottom) / 2 + 6;

  ctx.save();
  ctx.fillStyle = palette.textMuted;
  ctx.font = `600 18px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawEllipsisText(ctx, leftNote, padX, footerY, contentW * 0.55);

  if (showWatermark) {
    // Music note dot + SpotiWrapped wordmark on right
    const brand = 'SpotiWrapped';
    ctx.font = `800 20px ${CANVAS_FONT}`;
    const brandW = ctx.measureText(brand).width;

    ctx.beginPath();
    ctx.arc(padX + contentW - brandW - 18, footerY, 6, 0, Math.PI * 2);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    ctx.fillStyle = palette.textSecondary;
    ctx.textAlign = 'right';
    ctx.fillText(brand, padX + contentW, footerY);
  }
  ctx.restore();
}

export function drawMiniBarChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  values: number[],
  labels: string[],
  peakIndex: number,
  palette: ThemePalette,
  labelStep = 1
): void {
  const maxVal = Math.max(...values, 1);
  const labelAreaH = 26;
  const barAreaH = h - labelAreaH;
  const n = values.length;
  const gap = Math.max(4, Math.min(12, Math.floor(w / (n * 4))));
  const barW = (w - gap * (n - 1)) / n;

  for (let i = 0; i < n; i++) {
    const val = values[i];
    const ratio = val / maxVal;
    const barH = Math.max(6, Math.round(ratio * barAreaH));
    const bx = x + i * (barW + gap);
    const by = y + barAreaH - barH;
    const isPeak = i === peakIndex;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, [Math.min(6, barW / 2), Math.min(6, barW / 2), 2, 2]);
    if (isPeak) {
      ctx.fillStyle = palette.accent;
    } else {
      const grad = ctx.createLinearGradient(bx, by, bx, by + barH);
      grad.addColorStop(0, withAlpha(palette.accent, 0.58));
      grad.addColorStop(1, withAlpha(palette.accent, 0.16));
      ctx.fillStyle = grad;
    }
    ctx.fill();

    if (i % labelStep === 0 && labels[i]) {
      ctx.fillStyle = isPeak ? palette.accent : palette.textMuted;
      ctx.font = `${isPeak ? '700' : '500'} 15px ${CANVAS_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(labels[i], bx + barW / 2, y + h);
    }
    ctx.restore();
  }
}

export function drawMiniAreaSparkline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  values: number[],
  palette: ThemePalette
): void {
  if (values.length < 2) return;
  const maxVal = Math.max(...values, 1);

  const pts = values.map((v, idx) => ({
    px: x + (idx / (values.length - 1)) * w,
    py: y + h - (v / maxVal) * (h - 12) - 4,
  }));

  ctx.save();

  // Horizontal subtle guide lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (const frac of [0.25, 0.6, 0.95]) {
    const gy = y + h * frac;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Smooth curve path
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev.px + curr.px) / 2;
    ctx.bezierCurveTo(midX, prev.py, midX, curr.py, curr.px, curr.py);
  }

  // Area fill
  ctx.save();
  ctx.lineTo(pts[pts.length - 1].px, y + h);
  ctx.lineTo(pts[0].px, y + h);
  ctx.closePath();
  const areaGrad = ctx.createLinearGradient(0, y, 0, y + h);
  areaGrad.addColorStop(0, withAlpha(palette.accent, 0.42));
  areaGrad.addColorStop(1, withAlpha(palette.accent, 0.0));
  ctx.fillStyle = areaGrad;
  ctx.fill();
  ctx.restore();

  // Stroke line
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev.px + curr.px) / 2;
    ctx.bezierCurveTo(midX, prev.py, midX, curr.py, curr.px, curr.py);
  }
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}
