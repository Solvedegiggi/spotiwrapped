import { translations } from '../../i18n/translations';
import type { Language } from '../../types/app';
import type { ProcessedData, TrackStats } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { formatDate, formatDuration, formatMinutes, formatNumber, getInitials } from '../../utils/format';
import {
  CANVAS_FONT,
  drawCleanHeader,
  drawCoverArt,
  drawEllipsisText,
  drawGlassCard,
  drawMiniAreaSparkline,
  type FrameLayout,
} from '../canvasHelpers';
import { type ThemePalette, withAlpha } from '../themes';

function computeSongTimelineBuckets(track: TrackStats, bucketCount = 24): number[] {
  const ts = track.streamTimestamps;
  if (ts.length === 0) return new Array(bucketCount).fill(0);
  const start = ts[0];
  const end = ts[ts.length - 1];
  const span = Math.max(end - start, 24 * 3600 * 1000);
  const step = span / bucketCount;
  const counts = new Array<number>(bucketCount).fill(0);
  for (let i = 0; i < ts.length; i++) {
    const idx = Math.min(bucketCount - 1, Math.floor((ts[i] - start) / step));
    counts[idx]++;
  }
  return counts;
}

function getSongPeak24h(track: TrackStats): number {
  const ts = track.streamTimestamps;
  let best = 0;
  let left = 0;
  for (let r = 0; r < ts.length; r++) {
    while (ts[r] - ts[left] > 24 * 3600 * 1000) left++;
    if (r - left + 1 > best) best = r - left + 1;
  }
  return best;
}

export function renderSongTemplate(
  ctx: CanvasRenderingContext2D,
  layout: FrameLayout,
  palette: ThemePalette,
  data: ProcessedData,
  config: StudioConfig,
  lang: Language,
  userName: string,
  artworks: Map<string, ImageBitmap | null>
): void {
  const copy = translations[lang];
  const track =
    (config.selectedSongUri ? data.trackMap[config.selectedSongUri] : undefined) ?? data.tracks[0];
  if (!track) return;

  const globalRank = data.tracks.findIndex((t) => t.trackUri === track.trackUri) + 1;
  const headerTitle =
    config.showUserName && userName.trim()
      ? `${userName.trim()} · ${copy.statsThisSong}`
      : copy.statsThisSong;

  drawCleanHeader(
    ctx,
    layout,
    palette,
    copy.cardGlobalRank,
    headerTitle,
    `#${formatNumber(globalRank)} / ${formatNumber(data.tracks.length)}`
  );

  const { padX, contentW, bodyTop, bodyH, format } = layout;
  const isStory = format === 'story';
  const isSquare = format === 'square';
  const bmp = artworks.get(track.trackUri);

  // 1. Track Hero Card
  const heroH = isStory ? 340 : isSquare ? 228 : 260;
  drawGlassCard(ctx, padX, bodyTop, contentW, heroH, 24, palette, {
    topAccent: true,
    strong: true,
  });

  const padI = 30;
  const artSize = isStory ? 240 : isSquare ? 168 : 196;
  const artY = bodyTop + (heroH - artSize) / 2;

  // Aura behind cover
  ctx.save();
  const aura = ctx.createRadialGradient(
    padX + padI + artSize / 2,
    artY + artSize / 2,
    artSize * 0.15,
    padX + padI + artSize / 2,
    artY + artSize / 2,
    artSize * 0.9
  );
  aura.addColorStop(0, withAlpha(palette.accent, 0.3));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(padX, bodyTop, artSize + padI * 2, heroH);
  ctx.restore();

  drawCoverArt(
    ctx,
    bmp,
    padX + padI,
    artY,
    artSize,
    18,
    track.trackName + track.artistName,
    getInitials(track.trackName, track.artistName),
    'square'
  );

  const infoX = padX + padI + artSize + 28;
  const infoW = contentW - padI * 2 - artSize - 28;

  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `800 ${isSquare ? 16 : 18}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`#${formatNumber(globalRank)} ${copy.cardGlobalRank}`, infoX, artY + 6);

  ctx.fillStyle = palette.textPrimary;
  ctx.font = `900 ${isStory ? 44 : isSquare ? 34 : 38}px ${CANVAS_FONT}`;
  ctx.textBaseline = 'middle';
  drawEllipsisText(ctx, track.trackName, infoX, artY + artSize * 0.44, infoW);

  ctx.fillStyle = palette.textSecondary;
  ctx.font = `600 ${isStory ? 26 : 21}px ${CANVAS_FONT}`;
  drawEllipsisText(ctx, track.artistName, infoX, artY + artSize * 0.68, infoW);

  if (track.albumName) {
    ctx.fillStyle = palette.textMuted;
    ctx.font = `500 ${isStory ? 20 : 17}px ${CANVAS_FONT}`;
    ctx.textBaseline = 'bottom';
    drawEllipsisText(ctx, track.albumName, infoX, artY + artSize - 4, infoW);
  }
  ctx.restore();

  // 2. Metrics Grid (6 badges in 3x2 for story/portrait, or 3x2 compact in square)
  const gap = isStory ? 24 : 16;
  const badgesTop = bodyTop + heroH + gap;
  const peak24 = getSongPeak24h(track);

  const metrics = [
    { label: copy.badgeTotalPlays, value: formatNumber(track.timesListened), accent: true },
    { label: copy.badgeTotalTime, value: `${formatMinutes(track.totalTimeMs)} ${copy.recapMin}` },
    { label: copy.badgeFirstListened, value: formatDate(track.firstListened) },
    { label: copy.badgePersonalStreak, value: `${track.maxStreak}×` },
    { label: copy.badgePeak1Day, value: `${peak24} ${copy.recapPlays}` },
    { label: copy.badgeDuration, value: formatDuration(track.estimatedDurationMs) },
  ];

  const badgeRows = 2;
  const badgeCols = 3;
  const badgesH = isStory ? 340 : isSquare ? 228 : 260;
  const bGap = 14;
  const bW = (contentW - bGap * (badgeCols - 1)) / badgeCols;
  const bH = (badgesH - bGap * (badgeRows - 1)) / badgeRows;

  metrics.forEach((m, idx) => {
    const c = idx % badgeCols;
    const r = Math.floor(idx / badgeCols);
    const bx = padX + c * (bW + bGap);
    const by = badgesTop + r * (bH + bGap);
    drawGlassCard(ctx, bx, by, bW, bH, 16, palette);

    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = `700 ${isSquare ? 14 : 15}px ${CANVAS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawEllipsisText(ctx, m.label.toUpperCase(), bx + 20, by + 18, bW - 40);

    ctx.fillStyle = m.accent ? palette.accent : palette.textPrimary;
    ctx.font = `800 ${m.value.length > 9 ? (isSquare ? 24 : 28) : isSquare ? 28 : 34}px ${CANVAS_FONT}`;
    ctx.textBaseline = 'bottom';
    drawEllipsisText(ctx, m.value, bx + 20, by + bH - 18, bW - 40);
    ctx.restore();
  });

  // 3. Vector Area Sparkline of Listening Timeline
  const chartTop = badgesTop + badgesH + gap;
  const chartH = bodyTop + bodyH - chartTop;

  drawGlassCard(ctx, padX, chartTop, contentW, chartH, 22, palette);

  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `800 ${isSquare ? 18 : 21}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(copy.cardTimelineTitle, padX + 28, chartTop + 24);

  const firstStr = formatDate(track.firstListened);
  const lastTs =
    track.streamTimestamps.length > 0
      ? formatDate(track.streamTimestamps[track.streamTimestamps.length - 1])
      : firstStr;

  ctx.fillStyle = palette.textMuted;
  ctx.font = `600 16px ${CANVAS_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${firstStr} → ${lastTs}`, padX + contentW - 28, chartTop + 26);
  ctx.restore();

  const buckets = computeSongTimelineBuckets(track, 24);
  const sparkTop = chartTop + 68;
  const sparkH = chartH - 96;
  drawMiniAreaSparkline(ctx, padX + 28, sparkTop, contentW - 56, sparkH, buckets, palette);
}
