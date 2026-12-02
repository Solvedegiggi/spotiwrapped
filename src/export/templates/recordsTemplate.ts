import { translations } from '../../i18n/translations';
import type { Language } from '../../types/app';
import type { ProcessedData, TrackStats } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { formatDate, formatNumber, formatRecordDateRange, getInitials } from '../../utils/format';
import {
  CANVAS_FONT,
  drawCleanHeader,
  drawCoverArt,
  drawEllipsisText,
  drawGlassCard,
  type FrameLayout,
} from '../canvasHelpers';
import type { ThemePalette } from '../themes';

interface RecordEntry {
  tag: string;
  title: string;
  sub: string;
  value: string;
  unit: string;
  dateRange: string;
  track: TrackStats | null;
}

export function renderRecordsTemplate(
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
  const headerTitle =
    config.showUserName && userName.trim()
      ? `${userName.trim()} · ${copy.cardRecordsTitle}`
      : copy.cardRecordsTitle;

  drawCleanHeader(ctx, layout, palette, copy.cardWrappedSuffix, headerTitle, copy.cardAllTimeBadge);

  const { padX, contentW, bodyTop, bodyH, format } = layout;
  const isStory = format === 'story';
  const isSquare = format === 'square';
  const r = data.records;

  const entries: RecordEntry[] = [];

  if (r.allTime) {
    entries.push({
      tag: copy.statsRecordAllTime.toUpperCase(),
      title: r.allTime.trackName,
      sub: r.allTime.artistName,
      value: formatNumber(r.allTime.timesListened),
      unit: copy.cardPlaysUnit,
      dateRange: `${copy.thFirstListened}: ${formatDate(r.allTime.firstListened)}`,
      track: r.allTime,
    });
  }

  if (r.streak.track) {
    entries.push({
      tag: copy.statsRecordStreak.toUpperCase(),
      title: r.streak.track.trackName,
      sub: r.streak.track.artistName,
      value: formatNumber(r.streak.count),
      unit: copy.cardConsecutivePlays,
      dateRange: formatRecordDateRange(r.streak.start, r.streak.end),
      track: r.streak.track,
    });
  }

  if (r.peak1Day.track) {
    entries.push({
      tag: copy.cardPeak24h,
      title: r.peak1Day.track.trackName,
      sub: r.peak1Day.track.artistName,
      value: formatNumber(r.peak1Day.count),
      unit: copy.cardPlaysUnit,
      dateRange: formatRecordDateRange(r.peak1Day.start, r.peak1Day.end),
      track: r.peak1Day.track,
    });
  }

  if (r.peak7Days.track) {
    entries.push({
      tag: copy.cardPeak7d,
      title: r.peak7Days.track.trackName,
      sub: r.peak7Days.track.artistName,
      value: formatNumber(r.peak7Days.count),
      unit: copy.cardPlaysUnit,
      dateRange: formatRecordDateRange(r.peak7Days.start, r.peak7Days.end),
      track: r.peak7Days.track,
    });
  }

  if (isStory && r.peak30Days.track) {
    entries.push({
      tag: copy.cardPeak30d,
      title: r.peak30Days.track.trackName,
      sub: r.peak30Days.track.artistName,
      value: formatNumber(r.peak30Days.count),
      unit: copy.cardPlaysUnit,
      dateRange: formatRecordDateRange(r.peak30Days.start, r.peak30Days.end),
      track: r.peak30Days.track,
    });
  }

  if (r.dailyStreak.days > 0) {
    entries.push({
      tag: copy.cardDailyStreak,
      title: `${formatNumber(data.global.activeDays)} ${copy.cardActiveDays.toLowerCase()}`,
      sub: copy.cardRecordsSubtitle,
      value: formatNumber(r.dailyStreak.days),
      unit: copy.cardDaysUnit,
      dateRange: formatRecordDateRange(r.dailyStreak.start, r.dailyStreak.end),
      track: null,
    });
  }

  // Subtitle line
  ctx.save();
  ctx.fillStyle = palette.textSecondary;
  ctx.font = `500 ${isSquare ? 19 : 21}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawEllipsisText(ctx, copy.cardRecordsSubtitle, padX, bodyTop + 4, contentW);
  ctx.restore();

  const gridTop = bodyTop + (isStory ? 50 : 42);
  const gridH = bodyH - (isStory ? 50 : 42);

  if (isStory) {
    // 1-column spacious vertical stack (5 or 6 rich cards)
    const count = Math.min(entries.length, 6);
    const gap = 18;
    const cardH = (gridH - gap * (count - 1)) / count;
    const artSize = Math.min(118, Math.floor(cardH * 0.62));

    for (let i = 0; i < count; i++) {
      const item = entries[i];
      const cy = gridTop + i * (cardH + gap);
      drawGlassCard(ctx, padX, cy, contentW, cardH, 20, palette, { topAccent: true });

      const padI = 26;
      const artX = padX + padI;
      const artY = cy + (cardH - artSize) / 2 + 8;

      if (item.track) {
        drawCoverArt(
          ctx,
          artworks.get(item.track.trackUri),
          artX,
          artY,
          artSize,
          12,
          item.title + item.sub,
          getInitials(item.title, item.sub),
          'square'
        );
      } else {
        drawCoverArt(ctx, null, artX, artY, artSize, 12, 'daily-streak', '🔥', 'square');
      }

      const infoX = artX + artSize + 22;
      ctx.save();
      ctx.font = `900 42px ${CANVAS_FONT}`;
      const valW = ctx.measureText(item.value).width + 26;
      const textW = contentW - (infoX - padX) - padI - valW;

      // Tag label
      ctx.fillStyle = palette.textMuted;
      ctx.font = `700 15px ${CANVAS_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawEllipsisText(ctx, item.tag, infoX, cy + 20, textW);

      // Track Title
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 26px ${CANVAS_FONT}`;
      ctx.textBaseline = 'middle';
      drawEllipsisText(ctx, item.title, infoX, cy + cardH * 0.5, textW);

      // Artist & Date
      ctx.fillStyle = palette.textSecondary;
      ctx.font = `500 18px ${CANVAS_FONT}`;
      ctx.textBaseline = 'bottom';
      drawEllipsisText(
        ctx,
        item.dateRange ? `${item.sub} · ${item.dateRange}` : item.sub,
        infoX,
        cy + cardH - 18,
        textW
      );

      // Right Metric
      ctx.fillStyle = palette.accent;
      ctx.font = `900 44px ${CANVAS_FONT}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.value, padX + contentW - padI, cy + cardH * 0.44);

      ctx.fillStyle = palette.textMuted;
      ctx.font = `700 15px ${CANVAS_FONT}`;
      ctx.fillText(item.unit, padX + contentW - padI, cy + cardH * 0.72);
      ctx.restore();
    }
  } else {
    // 2x2 or 2-col grid for 4:5 and 1:1
    const showItems = entries.slice(0, 4);
    const cols = 2;
    const rows = Math.ceil(showItems.length / cols);
    const gap = 18;
    const cardW = (contentW - gap) / 2;
    const cardH = (gridH - gap * (rows - 1)) / rows;
    const artSize = isSquare ? 80 : 96;

    showItems.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = padX + col * (cardW + gap);
      const cy = gridTop + row * (cardH + gap);

      drawGlassCard(ctx, cx, cy, cardW, cardH, 20, palette, { topAccent: true });

      const padI = 24;
      ctx.save();
      ctx.fillStyle = palette.textMuted;
      ctx.font = `700 15px ${CANVAS_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawEllipsisText(ctx, item.tag, cx + padI, cy + 20, cardW - padI * 2);
      ctx.restore();

      const contentY = cy + (isSquare ? 52 : 60);
      if (item.track) {
        drawCoverArt(
          ctx,
          artworks.get(item.track.trackUri),
          cx + padI,
          contentY,
          artSize,
          12,
          item.title + item.sub,
          getInitials(item.title, item.sub),
          'square'
        );
      } else {
        drawCoverArt(ctx, null, cx + padI, contentY, artSize, 12, 'daily-streak', '🔥', 'square');
      }

      const tx = cx + padI + artSize + 18;
      const tw = cardW - padI * 2 - artSize - 18;

      ctx.save();
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 ${isSquare ? 22 : 25}px ${CANVAS_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawEllipsisText(ctx, item.title, tx, contentY + 4, tw);

      ctx.fillStyle = palette.textSecondary;
      ctx.font = `500 ${isSquare ? 16 : 18}px ${CANVAS_FONT}`;
      drawEllipsisText(ctx, item.sub, tx, contentY + (isSquare ? 34 : 38), tw);

      ctx.fillStyle = palette.accent;
      ctx.font = `900 ${isSquare ? 40 : 48}px ${CANVAS_FONT}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(item.value, cx + padI, cy + cardH - (isSquare ? 42 : 48));

      ctx.fillStyle = palette.textSecondary;
      ctx.font = `900 ${isSquare ? 40 : 48}px ${CANVAS_FONT}`;
      const numActualW = ctx.measureText(item.value).width;
      ctx.font = `700 15px ${CANVAS_FONT}`;
      ctx.fillText(item.unit, cx + padI + numActualW + 10, cy + cardH - (isSquare ? 48 : 54));

      ctx.fillStyle = palette.textMuted;
      ctx.font = `500 15px ${CANVAS_FONT}`;
      drawEllipsisText(ctx, item.dateRange, cx + padI, cy + cardH - 18, cardW - padI * 2);
      ctx.restore();
    });
  }
}
