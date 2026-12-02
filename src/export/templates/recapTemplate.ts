import { translations } from '../../i18n/translations';
import type { Language } from '../../types/app';
import type { ProcessedData } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { formatHours, formatMinutes, formatNumber, getInitials } from '../../utils/format';
import {
  CANVAS_FONT,
  drawCleanHeader,
  drawCoverArt,
  drawEllipsisText,
  drawGlassCard,
  type FrameLayout,
} from '../canvasHelpers';
import type { ThemePalette } from '../themes';

const RANK_COLORS = ['#FFD700', '#C0C0C0', '#CD7F32'];

export function renderRecapTemplate(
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
  const isAll = config.year === 'all' || !data.years[config.year];
  const source = isAll ? data.global : data.years[config.year];
  const artists = (isAll ? data.artists : data.years[config.year].artists).slice(0, 5);
  const tracks = (isAll ? data.tracks : data.years[config.year].tracks).slice(0, 5);

  const periodLabel = isAll ? copy.cardAllTimeBadge : config.year;
  const headerTitle =
    config.showUserName && userName.trim()
      ? `${userName.trim()}${lang === 'it' ? ' · Wrapped' : "'s Wrapped"}`
      : copy.defaultTitle;

  drawCleanHeader(ctx, layout, palette, copy.cardWrappedSuffix, headerTitle, periodLabel);

  const { padX, contentW, bodyTop, bodyH, format } = layout;
  const isSquare = format === 'square';
  const isStory = format === 'story';

  // 1. Hero Stats Block
  const heroH = isStory ? 236 : isSquare ? 156 : 190;
  drawGlassCard(ctx, padX, bodyTop, contentW, heroH, 22, palette, {
    topAccent: true,
    strong: true,
  });

  const totalMin = formatMinutes(source.totalTimeMs);
  const totalHrs = formatHours(source.totalTimeMs);

  ctx.save();
  // Left big hero metric: Total Minutes
  ctx.fillStyle = palette.textMuted;
  ctx.font = `700 ${isSquare ? 17 : 19}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(copy.recapTotalMinutes.toUpperCase(), padX + 34, bodyTop + (isSquare ? 22 : 28));

  ctx.fillStyle = palette.accent;
  ctx.font = `900 ${isStory ? 76 : isSquare ? 54 : 64}px ${CANVAS_FONT}`;
  drawEllipsisText(
    ctx,
    totalMin,
    padX + 34,
    bodyTop + (isSquare ? 48 : 58),
    contentW * 0.52
  );

  ctx.fillStyle = palette.textSecondary;
  ctx.font = `600 ${isSquare ? 18 : 21}px ${CANVAS_FONT}`;
  ctx.fillText(
    `≈ ${totalHrs} ${copy.cardHoursUnit.toLowerCase()}`,
    padX + 34,
    bodyTop + heroH - (isSquare ? 36 : 44)
  );

  // Right 3 compact stat tiles inside hero
  const rightX = padX + contentW * 0.56;
  const rightW = contentW * 0.44 - 28;
  const statItems = [
    { label: copy.cardTracksUnit, val: formatNumber(source.totalTracksListened) },
    { label: copy.cardUniqueTracks, val: formatNumber(source.uniqueTracksListened) },
    { label: copy.cardArtistsUnit, val: formatNumber(source.totalArtists) },
  ];

  const miniRowH = (heroH - 36) / 3;
  statItems.forEach((st, idx) => {
    const sy = bodyTop + 18 + idx * miniRowH;
    if (idx > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(rightX, sy - 2, rightW, 1);
    }
    ctx.fillStyle = palette.textMuted;
    ctx.font = `600 ${isSquare ? 15 : 17}px ${CANVAS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawEllipsisText(ctx, st.label, rightX, sy + miniRowH / 2, rightW * 0.56);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 ${isSquare ? 22 : 25}px ${CANVAS_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(st.val, rightX + rightW, sy + miniRowH / 2);
  });
  ctx.restore();

  // 2. Top 5 Artists & Top 5 Songs Panels
  const gap = isStory ? 26 : 18;
  const listsTop = bodyTop + heroH + gap;
  const listsH = bodyH - heroH - gap;

  const drawTopList = (
    x: number,
    y: number,
    w: number,
    h: number,
    sectionTitle: string,
    mode: 'artists' | 'tracks'
  ) => {
    drawGlassCard(ctx, x, y, w, h, 22, palette);

    const padInner = isSquare ? 22 : 28;
    ctx.save();
    ctx.fillStyle = palette.accent;
    ctx.font = `800 ${isSquare ? 19 : 22}px ${CANVAS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(sectionTitle, x + padInner, y + (isSquare ? 18 : 24));
    ctx.restore();

    const headerOffset = isSquare ? 52 : 66;
    const rowsH = h - headerOffset - 16;
    const rowH = rowsH / 5;
    const artSize = Math.min(isStory ? 74 : isSquare ? 58 : 64, Math.floor(rowH * 0.78));

    const count = mode === 'artists' ? artists.length : tracks.length;
    for (let i = 0; i < count; i++) {
      const ry = y + headerOffset + i * rowH;
      const centerY = ry + rowH / 2;

      if (i > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.fillRect(x + padInner, ry, w - padInner * 2, 1);
      }

      // Rank
      ctx.save();
      ctx.fillStyle = i < 3 ? RANK_COLORS[i] : palette.textMuted;
      ctx.font = `900 ${isSquare ? 22 : 26}px ${CANVAS_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, x + padInner + 14, centerY);
      ctx.restore();

      const artX = x + padInner + 42;
      const artY = centerY - artSize / 2;

      if (mode === 'artists') {
        const artist = artists[i];
        const bmp = artist.topTrackUri ? artworks.get(artist.topTrackUri) : null;
        drawCoverArt(
          ctx,
          bmp,
          artX,
          artY,
          artSize,
          artSize / 2,
          artist.name,
          artist.name.slice(0, 2).toUpperCase(),
          'circle'
        );

        const textX = artX + artSize + 18;
        const metricText =
          config.metric === 'minutes'
            ? `${formatMinutes(artist.totalTimeMs)} ${copy.cardMinUnit}`
            : `${formatNumber(artist.timesListened)} ${copy.cardPlaysUnit}`;

        ctx.save();
        ctx.font = `700 ${isSquare ? 17 : 20}px ${CANVAS_FONT}`;
        const metricW = ctx.measureText(metricText).width + 18;
        const nameMaxW = w - (textX - x) - padInner - metricW;

        ctx.fillStyle = palette.textPrimary;
        ctx.font = `700 ${isSquare ? 21 : 25}px ${CANVAS_FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawEllipsisText(ctx, artist.name, textX, centerY - (isSquare ? 9 : 11), nameMaxW);

        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 ${isSquare ? 15 : 18}px ${CANVAS_FONT}`;
        drawEllipsisText(
          ctx,
          `${formatNumber(artist.uniqueTracks)} ${copy.uniqueTracksLabel}`,
          textX,
          centerY + (isSquare ? 12 : 15),
          nameMaxW
        );

        ctx.fillStyle = palette.accent;
        ctx.font = `800 ${isSquare ? 17 : 20}px ${CANVAS_FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(metricText, x + w - padInner, centerY);
        ctx.restore();
      } else {
        const track = tracks[i];
        const bmp = artworks.get(track.trackUri);
        drawCoverArt(
          ctx,
          bmp,
          artX,
          artY,
          artSize,
          10,
          track.trackName + track.artistName,
          getInitials(track.trackName, track.artistName),
          'square'
        );

        const textX = artX + artSize + 18;
        const metricText =
          config.metric === 'minutes'
            ? `${formatMinutes(track.totalTimeMs)} ${copy.cardMinUnit}`
            : `${formatNumber(track.timesListened)} ${copy.cardPlaysUnit}`;

        ctx.save();
        ctx.font = `700 ${isSquare ? 17 : 20}px ${CANVAS_FONT}`;
        const metricW = ctx.measureText(metricText).width + 18;
        const nameMaxW = w - (textX - x) - padInner - metricW;

        ctx.fillStyle = palette.textPrimary;
        ctx.font = `700 ${isSquare ? 21 : 25}px ${CANVAS_FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawEllipsisText(ctx, track.trackName, textX, centerY - (isSquare ? 9 : 11), nameMaxW);

        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 ${isSquare ? 15 : 18}px ${CANVAS_FONT}`;
        drawEllipsisText(ctx, track.artistName, textX, centerY + (isSquare ? 12 : 15), nameMaxW);

        ctx.fillStyle = palette.accent;
        ctx.font = `800 ${isSquare ? 17 : 20}px ${CANVAS_FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(metricText, x + w - padInner, centerY);
        ctx.restore();
      }
    }
  };

  if (isSquare) {
    // 2 columns side by side for crisp square layout
    const colGap = 18;
    const colW = (contentW - colGap) / 2;
    drawTopList(padX, listsTop, colW, listsH, copy.cardTopArtistsTitle, 'artists');
    drawTopList(padX + colW + colGap, listsTop, colW, listsH, copy.cardTopSongsTitle, 'tracks');
  } else {
    // Stacked panels for Story 9:16 and Feed 4:5
    const panelH = (listsH - gap) / 2;
    drawTopList(padX, listsTop, contentW, panelH, copy.cardTopArtistsTitle, 'artists');
    drawTopList(padX, listsTop + panelH + gap, contentW, panelH, copy.cardTopSongsTitle, 'tracks');
  }
}
