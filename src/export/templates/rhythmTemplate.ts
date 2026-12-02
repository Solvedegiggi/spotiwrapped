import { translations } from '../../i18n/translations';
import type { Language } from '../../types/app';
import type { ListeningArchetype, ProcessedData } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { formatMinutes, formatNumber } from '../../utils/format';
import {
  CANVAS_FONT,
  drawCleanHeader,
  drawEllipsisText,
  drawGlassCard,
  drawMiniBarChart,
  type FrameLayout,
} from '../canvasHelpers';
import type { ThemePalette } from '../themes';

function getArchetypeCopy(archetype: ListeningArchetype, lang: Language) {
  const c = translations[lang];
  switch (archetype) {
    case 'nightOwl':
      return { title: c.archetypeNightOwl, desc: c.archetypeNightOwlDesc, emoji: '🌙' };
    case 'earlyBird':
      return { title: c.archetypeEarlyBird, desc: c.archetypeEarlyBirdDesc, emoji: '🌅' };
    case 'daytime':
      return { title: c.archetypeDaytime, desc: c.archetypeDaytimeDesc, emoji: '☀️' };
    case 'evening':
    default:
      return { title: c.archetypeEvening, desc: c.archetypeEveningDesc, emoji: '🌆' };
  }
}

export function renderRhythmTemplate(
  ctx: CanvasRenderingContext2D,
  layout: FrameLayout,
  palette: ThemePalette,
  data: ProcessedData,
  config: StudioConfig,
  lang: Language,
  userName: string
): void {
  const copy = translations[lang];
  const isAll = config.year === 'all' || !data.years[config.year];
  const source = isAll ? data.global : data.years[config.year];
  const hourly = isAll ? data.hourly : data.years[config.year].hourly;
  const monthly = isAll ? data.monthly : data.years[config.year].monthly;

  const periodLabel = isAll ? copy.cardAllTimeBadge : config.year;
  const headerTitle =
    config.showUserName && userName.trim()
      ? `${userName.trim()} · ${copy.cardRhythmTitle}`
      : copy.cardRhythmTitle;

  drawCleanHeader(ctx, layout, palette, copy.cardWrappedSuffix, headerTitle, periodLabel);

  const { padX, contentW, bodyTop, bodyH, format } = layout;
  const isStory = format === 'story';
  const isSquare = format === 'square';

  // 1. Persona Hero Banner
  const personaH = isStory ? 230 : isSquare ? 158 : 186;
  drawGlassCard(ctx, padX, bodyTop, contentW, personaH, 22, palette, {
    topAccent: true,
    strong: true,
  });

  const arch = getArchetypeCopy(source.listeningArchetype, lang);

  ctx.save();
  ctx.font = `${isStory ? 70 : 54}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(arch.emoji, padX + 34, bodyTop + personaH / 2);

  const textX = padX + (isStory ? 132 : 110);
  const textW = contentW - (textX - padX) - 34;

  ctx.fillStyle = palette.accent;
  ctx.font = `700 ${isSquare ? 15 : 17}px ${CANVAS_FONT}`;
  ctx.textBaseline = 'top';
  ctx.fillText(copy.cardRhythmTitle, textX, bodyTop + (isSquare ? 26 : 34));

  ctx.fillStyle = palette.textPrimary;
  ctx.font = `900 ${isStory ? 44 : isSquare ? 34 : 38}px ${CANVAS_FONT}`;
  ctx.textBaseline = 'middle';
  drawEllipsisText(ctx, arch.title, textX, bodyTop + personaH * 0.52, textW);

  ctx.fillStyle = palette.textSecondary;
  ctx.font = `500 ${isStory ? 21 : 18}px ${CANVAS_FONT}`;
  ctx.textBaseline = 'bottom';
  drawEllipsisText(ctx, arch.desc, textX, bodyTop + personaH - (isSquare ? 24 : 30), textW);
  ctx.restore();

  // 2. 4 Key Metric Tiles
  const gap = isStory ? 24 : 16;
  const tilesTop = bodyTop + personaH + gap;
  const tilesH = isStory ? 148 : isSquare ? 108 : 122;
  const tileGap = 14;
  const tileW = (contentW - tileGap * 3) / 4;

  // Compute monthly totals for the 12 calendar months
  const monthNames = copy.monthNames;
  const monthCounts: number[] = [];
  for (let m = 1; m <= 12; m++) {
    let count = 0;
    if (isAll) {
      for (const [k, val] of Object.entries(monthly)) {
        const parts = k.split('-');
        if (parts.length === 2 && Number.parseInt(parts[1], 10) === m) {
          count += val.count;
        }
      }
    } else {
      const k = `${config.year}-${m.toString().padStart(2, '0')}`;
      count = monthly[k]?.count ?? 0;
    }
    monthCounts.push(count);
  }

  let peakMonthIdx = 0;
  for (let i = 1; i < monthCounts.length; i++) {
    if (monthCounts[i] > monthCounts[peakMonthIdx]) peakMonthIdx = i;
  }

  const avgMinPerDay =
    source.activeDays > 0 ? Math.round(source.totalTimeMs / 60000 / source.activeDays) : 0;

  const tiles = [
    { label: copy.cardActiveDays, val: formatNumber(source.activeDays) },
    { label: copy.cardPeakHourLabel, val: `${source.peakHour.toString().padStart(2, '0')}:00` },
    { label: copy.cardPeakMonthLabel, val: monthNames[peakMonthIdx] ?? '—' },
    { label: copy.cardDailyAvgLabel, val: `${formatMinutes(avgMinPerDay * 60000)}m` },
  ];

  tiles.forEach((tile, idx) => {
    const tx = padX + idx * (tileW + tileGap);
    drawGlassCard(ctx, tx, tilesTop, tileW, tilesH, 16, palette);

    ctx.save();
    ctx.fillStyle = palette.textMuted;
    ctx.font = `700 ${isSquare ? 13 : 14}px ${CANVAS_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawEllipsisText(ctx, tile.label, tx + 18, tilesTop + 18, tileW - 36);

    ctx.fillStyle = idx === 1 ? palette.accent : palette.textPrimary;
    ctx.font = `900 ${isSquare ? 28 : 34}px ${CANVAS_FONT}`;
    ctx.textBaseline = 'bottom';
    drawEllipsisText(ctx, tile.val, tx + 18, tilesTop + tilesH - 18, tileW - 36);
    ctx.restore();
  });

  // 3. 24-Hour Chart & 12-Month Chart
  const chartsTop = tilesTop + tilesH + gap;
  const chartsH = bodyTop + bodyH - chartsTop;
  const chartPanelH = (chartsH - gap) / 2;

  // Hourly Chart
  const hourValues: number[] = [];
  const hourLabels: string[] = [];
  for (let h = 0; h < 24; h++) {
    hourValues.push(hourly[h]?.count ?? 0);
    hourLabels.push(h.toString().padStart(2, '0'));
  }

  drawGlassCard(ctx, padX, chartsTop, contentW, chartPanelH, 22, palette);
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `800 ${isSquare ? 18 : 20}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(copy.cardHourlyTitle, padX + 28, chartsTop + 20);
  ctx.restore();

  drawMiniBarChart(
    ctx,
    padX + 28,
    chartsTop + 60,
    contentW - 56,
    chartPanelH - 80,
    hourValues,
    hourLabels,
    source.peakHour,
    palette,
    3
  );

  // Monthly Chart
  const monthPanelY = chartsTop + chartPanelH + gap;
  drawGlassCard(ctx, padX, monthPanelY, contentW, chartPanelH, 22, palette);
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `800 ${isSquare ? 18 : 20}px ${CANVAS_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(copy.cardMonthlyTitle, padX + 28, monthPanelY + 20);
  ctx.restore();

  drawMiniBarChart(
    ctx,
    padX + 28,
    monthPanelY + 60,
    contentW - 56,
    chartPanelH - 80,
    monthCounts,
    [...monthNames],
    peakMonthIdx,
    palette,
    1
  );
}
