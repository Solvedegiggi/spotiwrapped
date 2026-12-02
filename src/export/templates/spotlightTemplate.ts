import { translations } from '../../i18n/translations';
import type { Language } from '../../types/app';
import type { ProcessedData } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { formatDate, formatHours, formatMinutes, formatNumber, getInitials } from '../../utils/format';
import {
  CANVAS_FONT,
  drawCleanHeader,
  drawCoverArt,
  drawEllipsisText,
  drawGlassCard,
  drawPillBadge,
  type FrameLayout,
} from '../canvasHelpers';
import { type ThemePalette, withAlpha } from '../themes';

export function renderSpotlightTemplate(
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
  const isArtistMode = config.spotlightMode === 'artist';

  const artists = isAll ? data.artists : data.years[config.year].artists;
  const tracks = isAll ? data.tracks : data.years[config.year].tracks;

  const periodLabel = isAll ? copy.cardAllTimeBadge : config.year;
  const headerTitle =
    config.showUserName && userName.trim()
      ? `${userName.trim()}${lang === 'it' ? ' · Top 5' : "'s Top 5"}`
      : 'Top 5 Spotlight';

  drawCleanHeader(ctx, layout, palette, copy.cardWrappedSuffix, headerTitle, periodLabel);

  const { padX, contentW, bodyTop, bodyH, format } = layout;
  const isStory = format === 'story';
  const isSquare = format === 'square';

  const topArtist = artists[0];
  const topTrack = tracks[0];
  if (!topArtist && !topTrack) return;

  const focusUri = isArtistMode ? topArtist?.topTrackUri : topTrack?.trackUri;
  const focusBmp = focusUri ? artworks.get(focusUri) : null;
  const focusTitle = isArtistMode ? topArtist.name : topTrack.trackName;
  const focusSub = isArtistMode
    ? `${formatNumber(topArtist.uniqueTracks)} ${copy.uniqueTracksLabel}`
    : `${topTrack.artistName}${topTrack.albumName ? ` · ${topTrack.albumName}` : ''}`;

  // Centered hero tag
  const tagText = isArtistMode ? copy.cardTopArtistTag : copy.cardTopTrackTag;
  ctx.save();
  ctx.font = `700 ${isSquare ? 16 : 18}px ${CANVAS_FONT}`;
  const tagW = ctx.measureText(tagText).width + 32;
  ctx.restore();

  const tagY = bodyTop + (isStory ? 18 : 6);
  drawPillBadge(ctx, tagText, padX + (contentW - tagW) / 2, tagY, palette, {
    filled: false,
    fontSize: isSquare ? 16 : 18,
    height: isSquare ? 34 : 38,
    padX: 16,
  });

  // Hero Cover Art with vibrant radial aura
  const coverSize = isStory ? 410 : isSquare ? 250 : 320;
  const coverX = padX + (contentW - coverSize) / 2;
  const coverY = tagY + (isStory ? 58 : 46);

  ctx.save();
  const aura = ctx.createRadialGradient(
    coverX + coverSize / 2,
    coverY + coverSize / 2,
    coverSize * 0.22,
    coverX + coverSize / 2,
    coverY + coverSize / 2,
    coverSize * 0.85
  );
  aura.addColorStop(0, withAlpha(palette.accent, 0.36));
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(
    coverX - coverSize * 0.4,
    coverY - coverSize * 0.4,
    coverSize * 1.8,
    coverSize * 1.8
  );
  ctx.restore();

  drawCoverArt(
    ctx,
    focusBmp,
    coverX,
    coverY,
    coverSize,
    isArtistMode ? coverSize / 2 : 24,
    focusTitle,
    isArtistMode ? focusTitle.slice(0, 2).toUpperCase() : getInitials(topTrack.trackName, topTrack.artistName),
    isArtistMode ? 'circle' : 'square'
  );

  // Title & Artist
  const titleY = coverY + coverSize + (isStory ? 54 : 42);
  ctx.save();
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `900 ${isStory ? 48 : isSquare ? 36 : 42}px ${CANVAS_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  drawEllipsisText(ctx, focusTitle, padX + contentW / 2, titleY, contentW - 24, 'center');

  ctx.fillStyle = palette.textSecondary;
  ctx.font = `600 ${isStory ? 25 : isSquare ? 20 : 22}px ${CANVAS_FONT}`;
  drawEllipsisText(
    ctx,
    focusSub,
    padX + contentW / 2,
    titleY + (isStory ? 38 : 30),
    contentW - 40,
    'center'
  );
  ctx.restore();

  // 3 Stat Cards
  const statsY = titleY + (isStory ? 68 : 50);
  const statsH = isStory ? 150 : isSquare ? 114 : 128;
  const colGap = 16;
  const statW = (contentW - colGap * 2) / 3;

  const cardsData = isArtistMode
    ? [
        {
          label: copy.cardPlaysUnit,
          value: formatNumber(topArtist.timesListened),
          sub: copy.recapPlays,
        },
        {
          label: copy.cardMinUnit,
          value: formatMinutes(topArtist.totalTimeMs),
          sub: `≈ ${formatHours(topArtist.totalTimeMs)}h`,
        },
        {
          label: copy.cardUniqueTracks,
          value: formatNumber(topArtist.uniqueTracks),
          sub: copy.cardTracksUnit.toLowerCase(),
        },
      ]
    : [
        {
          label: copy.cardPlaysUnit,
          value: formatNumber(topTrack.timesListened),
          sub: copy.recapPlays,
        },
        {
          label: copy.cardMinUnit,
          value: formatMinutes(topTrack.totalTimeMs),
          sub: `≈ ${formatHours(topTrack.totalTimeMs)}h`,
        },
        {
          label: copy.cardFirstHeard,
          value: formatDate(topTrack.firstListened),
          sub: isAll ? 'all-time' : config.year,
        },
      ];

  cardsData.forEach((c, idx) => {
    const cx = padX + idx * (statW + colGap);
    drawGlassCard(ctx, cx, statsY, statW, statsH, 18, palette, { topAccent: idx === 0 });
    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = `700 ${isSquare ? 14 : 15}px ${CANVAS_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    drawEllipsisText(ctx, c.label, cx + statW / 2, statsY + (isSquare ? 16 : 20), statW - 24, 'center');

    ctx.fillStyle = idx === 0 ? palette.accent : palette.textPrimary;
    ctx.font = `900 ${c.value.length > 7 ? (isSquare ? 26 : 32) : isSquare ? 32 : 40}px ${CANVAS_FONT}`;
    ctx.textBaseline = 'middle';
    drawEllipsisText(ctx, c.value, cx + statW / 2, statsY + statsH * 0.56, statW - 20, 'center');

    ctx.fillStyle = palette.textSecondary;
    ctx.font = `500 ${isSquare ? 13 : 15}px ${CANVAS_FONT}`;
    ctx.textBaseline = 'bottom';
    drawEllipsisText(ctx, c.sub, cx + statW / 2, statsY + statsH - (isSquare ? 14 : 16), statW - 20, 'center');
    ctx.restore();
  });

  // Runner-Ups #2..#5 (Full Top 5!)
  const runners = isArtistMode ? artists.slice(1, 5) : tracks.slice(1, 5);
  const runnerY = statsY + statsH + (isStory ? 24 : 16);
  const remainingH = bodyTop + bodyH - runnerY;

  if (runners.length > 0 && remainingH >= 150) {
    const runnerH = isStory ? Math.min(460, remainingH) : remainingH;
    drawGlassCard(ctx, padX, runnerY, contentW, runnerH, 20, palette);

    ctx.save();
    ctx.fillStyle = palette.accent;
    ctx.font = `800 ${isSquare ? 16 : 18}px ${CANVAS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.cardRunnerUps, padX + 26, runnerY + (isSquare ? 16 : 20));
    ctx.restore();

    const listTop = runnerY + (isSquare ? 44 : 54);
    const listBottomPad = isSquare ? 12 : 16;

    if (isSquare) {
      // 2x2 grid for #2..#5 in square format so all 5 fit comfortably
      const colW = (contentW - 52 - 18) / 2;
      const cellH = (runnerH - (listTop - runnerY) - listBottomPad - 10) / 2;
      const smallArt = Math.min(54, Math.floor(cellH * 0.72));

      runners.forEach((item, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const rx = padX + 26 + col * (colW + 18);
        const ry = listTop + row * (cellH + 10);
        const cy = ry + cellH / 2;

        ctx.save();
        ctx.fillStyle = idx === 0 ? '#C0C0C0' : idx === 1 ? '#CD7F32' : palette.textMuted;
        ctx.font = `900 20px ${CANVAS_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${idx + 2}`, rx + 18, cy);
        ctx.restore();

        const itemUri = 'trackUri' in item ? item.trackUri : item.topTrackUri;
        const itemBmp = itemUri ? artworks.get(itemUri) : null;
        const itemTitle = 'trackName' in item ? item.trackName : item.name;
        const itemSub =
          'artistName' in item
            ? item.artistName
            : `${formatNumber(item.uniqueTracks)} ${copy.uniqueTracksLabel}`;
        const itemStat =
          config.metric === 'minutes'
            ? `${formatMinutes(item.totalTimeMs)} ${copy.cardMinUnit}`
            : `${formatNumber(item.timesListened)} ${copy.cardPlaysUnit}`;

        const artX = rx + 42;
        drawCoverArt(
          ctx,
          itemBmp,
          artX,
          cy - smallArt / 2,
          smallArt,
          isArtistMode ? smallArt / 2 : 8,
          itemTitle + itemSub,
          itemTitle.slice(0, 2).toUpperCase(),
          isArtistMode ? 'circle' : 'square'
        );

        ctx.save();
        const tx = artX + smallArt + 12;
        ctx.font = `700 15px ${CANVAS_FONT}`;
        const statW2 = ctx.measureText(itemStat).width + 12;
        const maxW = rx + colW - tx - statW2;

        ctx.fillStyle = palette.textPrimary;
        ctx.font = `700 18px ${CANVAS_FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawEllipsisText(ctx, itemTitle, tx, cy - 9, maxW);

        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 14px ${CANVAS_FONT}`;
        drawEllipsisText(ctx, itemSub, tx, cy + 11, maxW);

        ctx.fillStyle = palette.accent;
        ctx.font = `800 15px ${CANVAS_FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(itemStat, rx + colW, cy);
        ctx.restore();
      });
    } else {
      // Single-column stack of #2..#5 for Story 9:16 and Post 4:5
      const rowH = (runnerH - (listTop - runnerY) - listBottomPad) / runners.length;
      const smallArt = Math.min(62, Math.floor(rowH * 0.72));
      const titleFont = rowH >= 85 ? 23 : 20;
      const subFont = rowH >= 85 ? 17 : 15;

      runners.forEach((item, idx) => {
        const ry = listTop + idx * rowH;
        const cy = ry + rowH / 2;

        if (idx > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.fillRect(padX + 26, ry, contentW - 52, 1);
        }

        ctx.save();
        ctx.fillStyle = idx === 0 ? '#C0C0C0' : idx === 1 ? '#CD7F32' : palette.textMuted;
        ctx.font = `900 ${rowH >= 85 ? 24 : 21}px ${CANVAS_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${idx + 2}`, padX + 46, cy);
        ctx.restore();

        const itemUri = 'trackUri' in item ? item.trackUri : item.topTrackUri;
        const itemBmp = itemUri ? artworks.get(itemUri) : null;
        const itemTitle = 'trackName' in item ? item.trackName : item.name;
        const itemSub =
          'artistName' in item
            ? item.artistName
            : `${formatNumber(item.uniqueTracks)} ${copy.uniqueTracksLabel}`;
        const itemStat =
          config.metric === 'minutes'
            ? `${formatMinutes(item.totalTimeMs)} ${copy.cardMinUnit}`
            : `${formatNumber(item.timesListened)} ${copy.cardPlaysUnit}`;

        drawCoverArt(
          ctx,
          itemBmp,
          padX + 78,
          cy - smallArt / 2,
          smallArt,
          isArtistMode ? smallArt / 2 : 8,
          itemTitle + itemSub,
          itemTitle.slice(0, 2).toUpperCase(),
          isArtistMode ? 'circle' : 'square'
        );

        ctx.save();
        const tx = padX + 78 + smallArt + 16;
        ctx.font = `800 18px ${CANVAS_FONT}`;
        const statW2 = ctx.measureText(itemStat).width + 20;
        const maxW = contentW - (tx - padX) - 26 - statW2;

        ctx.fillStyle = palette.textPrimary;
        ctx.font = `700 ${titleFont}px ${CANVAS_FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawEllipsisText(ctx, itemTitle, tx, cy - (rowH >= 85 ? 11 : 9), maxW);

        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 ${subFont}px ${CANVAS_FONT}`;
        drawEllipsisText(ctx, itemSub, tx, cy + (rowH >= 85 ? 13 : 11), maxW);

        ctx.fillStyle = palette.accent;
        ctx.font = `800 18px ${CANVAS_FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(itemStat, padX + contentW - 26, cy);
        ctx.restore();
      });
    }
  }
}
