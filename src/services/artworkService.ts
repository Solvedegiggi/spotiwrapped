import { getTrackId } from '../utils/format';

export interface ResolvedArtwork {
  thumbUrl: string;
  hdUrl: string;
  fallbackUrl: string;
}

const MAX_CONCURRENT = 4;
const artworkCache = new Map<string, ResolvedArtwork | null>();
const inflightResolves = new Map<string, Promise<ResolvedArtwork | null>>();
const bitmapCache = new Map<string, ImageBitmap | null>();
const inflightBitmaps = new Map<string, Promise<ImageBitmap | null>>();
const colorCache = new Map<string, string>();
const paletteCache = new Map<string, string[]>();

const FALLBACK_PALETTE = ['#1DB954', '#38BDF8', '#A855F7', '#F59E0B', '#F43F5E', '#14B8A6'];

interface QueuedTask {
  run: () => void;
}

const queue: QueuedTask[] = [];
let activeCount = 0;

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  const execute = () => {
    activeCount++;
    fn()
      .then(resolve, reject)
      .finally(() => {
        activeCount--;
        const next = queue.shift();
        if (next) next.run();
      });
  };

  if (activeCount < MAX_CONCURRENT) {
    execute();
  } else {
    queue.push({ run: execute });
  }
  return promise;
}

function buildArtworkUrls(rawThumbUrl: string): ResolvedArtwork {
  const thumbUrl = rawThumbUrl.replace(/\/image\/([a-f0-9]{8})0000[a-f0-9]{4}/, '/image/$100004851');
  const hdUrl = rawThumbUrl.replace(/\/image\/([a-f0-9]{8})0000[a-f0-9]{4}/, '/image/$10000b273');
  return {
    thumbUrl,
    hdUrl,
    fallbackUrl: rawThumbUrl,
  };
}

export async function resolveArtwork(trackUri: string | null | undefined): Promise<ResolvedArtwork | null> {
  if (!trackUri) return null;
  const trackId = getTrackId(trackUri);
  if (!trackId) return null;

  if (artworkCache.has(trackUri)) {
    return artworkCache.get(trackUri) ?? null;
  }

  const inflight = inflightResolves.get(trackUri);
  if (inflight) return inflight;

  const task = enqueue(async () => {
    try {
      const url = `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${trackId}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!resp.ok) {
        artworkCache.set(trackUri, null);
        return null;
      }
      const data = (await resp.json()) as { thumbnail_url?: string };
      if (!data.thumbnail_url) {
        artworkCache.set(trackUri, null);
        return null;
      }
      const resolved = buildArtworkUrls(data.thumbnail_url);
      artworkCache.set(trackUri, resolved);
      return resolved;
    } catch {
      artworkCache.set(trackUri, null);
      return null;
    } finally {
      inflightResolves.delete(trackUri);
    }
  });

  inflightResolves.set(trackUri, task);
  return task;
}

async function fetchImageBlob(url: string): Promise<Blob | null> {
  try {
    const resp = await fetch(url, {
      mode: 'cors',
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return null;
    return await resp.blob();
  } catch {
    return null;
  }
}

export async function loadArtworkBitmap(trackUri: string | null | undefined): Promise<ImageBitmap | null> {
  if (!trackUri) return null;
  const trackId = getTrackId(trackUri);
  if (!trackId) return null;

  if (bitmapCache.has(trackUri)) {
    return bitmapCache.get(trackUri) ?? null;
  }

  const inflight = inflightBitmaps.get(trackUri);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const resolved = await resolveArtwork(trackUri);
      if (!resolved) {
        bitmapCache.set(trackUri, null);
        return null;
      }

      let blob = await fetchImageBlob(resolved.hdUrl);
      if (!blob && resolved.fallbackUrl !== resolved.hdUrl) {
        blob = await fetchImageBlob(resolved.fallbackUrl);
      }
      if (!blob) {
        bitmapCache.set(trackUri, null);
        return null;
      }

      const bitmap = await createImageBitmap(blob);
      bitmapCache.set(trackUri, bitmap);
      return bitmap;
    } catch {
      bitmapCache.set(trackUri, null);
      return null;
    } finally {
      inflightBitmaps.delete(trackUri);
    }
  })();

  inflightBitmaps.set(trackUri, task);
  return task;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(color * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function rgbHexToHue(hex: string): number {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  if (max === r) return (((g - b) / d + (g < b ? 6 : 0)) * 60) % 360;
  if (max === g) return ((b - r) / d + 2) * 60;
  return ((r - g) / d + 4) * 60;
}

function circularHueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return Math.min(diff, 360 - diff);
}

export function extractCoverPalette(
  bitmap: ImageBitmap | null,
  cacheKey?: string
): string[] {
  if (!bitmap) return [...FALLBACK_PALETTE];
  if (cacheKey && paletteCache.has(cacheKey)) {
    return paletteCache.get(cacheKey)!;
  }

  try {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [...FALLBACK_PALETTE];

    ctx.drawImage(bitmap, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    interface HueBucket {
      weight: number;
      scoreSum: number;
      hueCos: number;
      hueSin: number;
      sSum: number;
      lSum: number;
    }

    const buckets = new Map<number, HueBucket>();

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 2;
      const d = max - min;

      if (d < 0.09 || l < 0.12 || l > 0.88) continue;

      const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      let h = 0;
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;

      const bucketIdx = Math.floor(((h % 360) + 360) % 360 / 30);
      const lumWeight = 1 - Math.abs(l - 0.54) * 1.25;
      const pixelWeight = 0.5 + s * 2.2;
      const pixelScore = (s * 2 + lumWeight) * pixelWeight;

      let bucket = buckets.get(bucketIdx);
      if (!bucket) {
        bucket = { weight: 0, scoreSum: 0, hueCos: 0, hueSin: 0, sSum: 0, lSum: 0 };
        buckets.set(bucketIdx, bucket);
      }

      const rad = (h * Math.PI) / 180;
      bucket.weight += pixelWeight;
      bucket.scoreSum += pixelScore;
      bucket.hueCos += Math.cos(rad) * pixelWeight;
      bucket.hueSin += Math.sin(rad) * pixelWeight;
      bucket.sSum += s * pixelWeight;
      bucket.lSum += l * pixelWeight;
    }

    const ranked = Array.from(buckets.values())
      .map((b) => {
        const avgHue = ((Math.atan2(b.hueSin, b.hueCos) * 180) / Math.PI + 360) % 360;
        const avgS = Math.min(92, Math.max(58, Math.round((b.sSum / b.weight) * 100)));
        const avgL = Math.min(66, Math.max(50, Math.round((b.lSum / b.weight) * 100)));
        return {
          hue: avgHue,
          score: b.scoreSum,
          hex: hslToHex(avgHue, avgS, avgL),
        };
      })
      .sort((a, b) => b.score - a.score);

    const picked: Array<{ hue: number; hex: string }> = [];
    for (const candidate of ranked) {
      if (picked.every((p) => circularHueDistance(p.hue, candidate.hue) >= 24)) {
        picked.push({ hue: candidate.hue, hex: candidate.hex });
        if (picked.length >= 6) break;
      }
    }

    // Pad up to 6 distinct options with curated accents that don't clash in hue
    for (const fallbackHex of FALLBACK_PALETTE) {
      if (picked.length >= 6) break;
      const fHue = rgbHexToHue(fallbackHex);
      if (picked.every((p) => circularHueDistance(p.hue, fHue) >= 22)) {
        picked.push({ hue: fHue, hex: fallbackHex });
      }
    }

    const result = picked.map((p) => p.hex);
    if (cacheKey) {
      paletteCache.set(cacheKey, result);
      colorCache.set(cacheKey, result[0]);
    }
    return result;
  } catch {
    return [...FALLBACK_PALETTE];
  }
}

export function extractDominantColor(
  bitmap: ImageBitmap | null,
  cacheKey?: string
): string {
  if (!bitmap) return '#1DB954';
  if (cacheKey && colorCache.has(cacheKey)) {
    return colorCache.get(cacheKey)!;
  }
  const palette = extractCoverPalette(bitmap, cacheKey);
  return palette[0] ?? '#1DB954';
}

export function clearArtworkCaches(): void {
  artworkCache.clear();
  for (const bmp of bitmapCache.values()) {
    bmp?.close();
  }
  bitmapCache.clear();
  colorCache.clear();
  paletteCache.clear();
}
