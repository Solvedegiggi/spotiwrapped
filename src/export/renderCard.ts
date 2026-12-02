import { extractCoverPalette, loadArtworkBitmap } from '../services/artworkService';
import type { Language } from '../types/app';
import type { ProcessedData } from '../types/spotify';
import type { StudioConfig } from '../types/studio';
import { formatDate } from '../utils/format';
import { drawBackground, drawBrandFooter, getFrameLayout } from './canvasHelpers';
import { renderRecapTemplate } from './templates/recapTemplate';
import { renderRecordsTemplate } from './templates/recordsTemplate';
import { renderRhythmTemplate } from './templates/rhythmTemplate';
import { renderSongTemplate } from './templates/songTemplate';
import { renderSpotlightTemplate } from './templates/spotlightTemplate';
import { FORMAT_DIMENSIONS, getThemePalette } from './themes';

function collectRequiredArtworkUris(
  data: ProcessedData,
  config: StudioConfig
): { uris: string[]; primaryUri: string | null } {
  const isAll = config.year === 'all' || !data.years[config.year];
  const artists = isAll ? data.artists : data.years[config.year].artists;
  const tracks = isAll ? data.tracks : data.years[config.year].tracks;
  const uriSet = new Set<string>();
  let primaryUri: string | null = null;

  switch (config.template) {
    case 'recap': {
      artists.slice(0, 5).forEach((a) => {
        if (a.topTrackUri) uriSet.add(a.topTrackUri);
      });
      tracks.slice(0, 5).forEach((t) => {
        uriSet.add(t.trackUri);
      });
      primaryUri = tracks[0]?.trackUri ?? artists[0]?.topTrackUri ?? null;
      break;
    }
    case 'spotlight': {
      const list = config.spotlightMode === 'artist' ? artists.slice(0, 5) : tracks.slice(0, 5);
      list.forEach((item) => {
        const uri = 'trackUri' in item ? item.trackUri : item.topTrackUri;
        if (uri) {
          if (!primaryUri) primaryUri = uri;
          uriSet.add(uri);
        }
      });
      break;
    }
    case 'records': {
      const r = data.records;
      const candidates = [
        r.allTime?.trackUri,
        r.streak.track?.trackUri,
        r.peak1Day.track?.trackUri,
        r.peak7Days.track?.trackUri,
        r.peak30Days.track?.trackUri,
      ];
      candidates.forEach((u) => {
        if (u) {
          if (!primaryUri) primaryUri = u;
          uriSet.add(u);
        }
      });
      break;
    }
    case 'song': {
      const target =
        (config.selectedSongUri ? data.trackMap[config.selectedSongUri] : undefined) ??
        data.tracks[0];
      if (target) {
        primaryUri = target.trackUri;
        uriSet.add(target.trackUri);
      }
      break;
    }
    case 'rhythm': {
      primaryUri = tracks[0]?.trackUri ?? null;
      if (primaryUri) uriSet.add(primaryUri);
      break;
    }
  }

  return { uris: Array.from(uriSet), primaryUri };
}

export async function renderWrappedCard(
  canvas: HTMLCanvasElement,
  data: ProcessedData,
  config: StudioConfig,
  lang: Language,
  userName: string
): Promise<{ coverPalette: string[] }> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dims = FORMAT_DIMENSIONS[config.format];
  if (canvas.width !== dims.width) canvas.width = dims.width;
  if (canvas.height !== dims.height) canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return { coverPalette: ['#1DB954'] };

  const { uris, primaryUri } = collectRequiredArtworkUris(data, config);
  const artworkEntries = await Promise.all(
    uris.map(async (uri) => [uri, await loadArtworkBitmap(uri)] as const)
  );
  const artworks = new Map<string, ImageBitmap | null>(artworkEntries);

  const primaryBmp = primaryUri ? (artworks.get(primaryUri) ?? null) : null;
  const coverPalette = extractCoverPalette(primaryBmp, primaryUri ?? undefined);

  let dynamicAccent: string | undefined;
  if (config.theme === 'dynamic') {
    dynamicAccent =
      config.customTintColor ??
      coverPalette[config.coverTintIndex] ??
      coverPalette[0] ??
      '#1DB954';
  }

  const palette = getThemePalette(config.theme, dynamicAccent);
  const layout = getFrameLayout(dims.width, dims.height, config.format);

  ctx.clearRect(0, 0, dims.width, dims.height);
  drawBackground(ctx, dims.width, dims.height, palette);

  switch (config.template) {
    case 'recap':
      renderRecapTemplate(ctx, layout, palette, data, config, lang, userName, artworks);
      break;
    case 'spotlight':
      renderSpotlightTemplate(ctx, layout, palette, data, config, lang, userName, artworks);
      break;
    case 'records':
      renderRecordsTemplate(ctx, layout, palette, data, config, lang, userName, artworks);
      break;
    case 'song':
      renderSongTemplate(ctx, layout, palette, data, config, lang, userName, artworks);
      break;
    case 'rhythm':
      renderRhythmTemplate(ctx, layout, palette, data, config, lang, userName);
      break;
  }

  const rangeNote = `${formatDate(data.global.earliestTs)} – ${formatDate(data.global.lastUpdateTs)}`;
  drawBrandFooter(ctx, layout, palette, config.showWatermark, rangeNote);

  return { coverPalette };
}
