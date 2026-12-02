import JSZip from 'jszip';
import type { Language } from '../types/app';
import type { ProcessedData } from '../types/spotify';
import type { StudioConfig } from '../types/studio';
import { renderWrappedCard } from './renderCard';

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export canvas to PNG blob'));
      },
      'image/png',
      1.0
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function buildCardFilename(config: StudioConfig): string {
  const yearSlug = config.template === 'records' ? 'all-time' : config.year;
  return `spotiwrapped-${config.template}-${yearSlug}-${config.format}.png`;
}

export async function downloadCanvasPng(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  const blob = await canvasToBlob(canvas);
  triggerBlobDownload(blob, filename);
}

export async function copyCanvasToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }
  try {
    const blob = await canvasToBlob(canvas);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export function canShareFiles(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareCanvasNative(
  canvas: HTMLCanvasElement,
  filename: string,
  title: string
): Promise<boolean> {
  if (!canShareFiles()) return false;
  try {
    const blob = await canvasToBlob(canvas);
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      return false;
    }
    await navigator.share({
      title,
      files: [file],
    });
    return true;
  } catch {
    return false;
  }
}

export async function downloadStoryPackZip(
  data: ProcessedData,
  baseConfig: StudioConfig,
  lang: Language,
  userName: string
): Promise<void> {
  const zip = new JSZip();
  const offscreen = document.createElement('canvas');

  const specs: Array<{ name: string; patch: Partial<StudioConfig> }> = [
    { name: `01-recap-${baseConfig.year}-${baseConfig.format}.png`, patch: { template: 'recap' } },
    {
      name: `02-top-track-${baseConfig.year}-${baseConfig.format}.png`,
      patch: { template: 'spotlight', spotlightMode: 'track' },
    },
    {
      name: `03-top-artist-${baseConfig.year}-${baseConfig.format}.png`,
      patch: { template: 'spotlight', spotlightMode: 'artist' },
    },
    {
      name: `04-rhythm-${baseConfig.year}-${baseConfig.format}.png`,
      patch: { template: 'rhythm' },
    },
    {
      name: `05-records-all-time-${baseConfig.format}.png`,
      patch: { template: 'records' },
    },
  ];

  for (const spec of specs) {
    const cfg: StudioConfig = { ...baseConfig, ...spec.patch };
    await renderWrappedCard(offscreen, data, cfg, lang, userName);
    const blob = await canvasToBlob(offscreen);
    zip.file(spec.name, blob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, `spotiwrapped-${baseConfig.year}-story-pack.zip`);
}
