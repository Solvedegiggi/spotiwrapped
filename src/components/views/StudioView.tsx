import { useRef, useState } from 'react';
import { Archive, Copy, Download, Share2, Sparkles } from 'lucide-react';
import {
  buildCardFilename,
  canShareFiles,
  copyCanvasToClipboard,
  downloadCanvasPng,
  downloadStoryPackZip,
  shareCanvasNative,
} from '../../export/exportActions';
import { useI18n } from '../../i18n/useI18n';
import type { ProcessedData } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';
import { CardPreviewCanvas } from '../studio/CardPreviewCanvas';
import { StudioControls } from '../studio/StudioControls';

interface StudioViewProps {
  data: ProcessedData;
  userName: string;
  config: StudioConfig;
  onConfigChange: (patch: Partial<StudioConfig>) => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

export function StudioView({
  data,
  userName,
  config,
  onConfigChange,
  onNotify,
}: StudioViewProps) {
  const { language, t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [coverPalette, setCoverPalette] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState<'png' | 'copy' | 'share' | 'zip' | null>(null);
  const shareSupported = canShareFiles();

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busyAction) return;
    setBusyAction('png');
    try {
      await downloadCanvasPng(canvas, buildCardFilename(config));
      onNotify(t('toastPngDownloaded'), 'success');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopy = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busyAction) return;
    setBusyAction('copy');
    try {
      const ok = await copyCanvasToClipboard(canvas);
      onNotify(ok ? t('toastCopied') : t('toastCopyFailed'), ok ? 'success' : 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busyAction) return;
    setBusyAction('share');
    try {
      const ok = await shareCanvasNative(canvas, buildCardFilename(config), 'SpotiWrapped');
      if (!ok) onNotify(t('toastShareFailed'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPack = async () => {
    if (busyAction) return;
    setBusyAction('zip');
    try {
      await downloadStoryPackZip(data, config, language, userName);
      onNotify(t('toastPackDownloaded'), 'success');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="fade-in mx-auto flex max-w-[1260px] flex-col gap-6 pb-12">
      <div className="border-b border-white/[0.08] pb-4">
        <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
          <Sparkles className="h-6 w-6 text-accent" aria-hidden="true" />
          <span>{t('studioTitle')}</span>
        </h2>
        <p className="mt-1 text-sm text-white/65">{t('studioSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[400px_1fr]">
        <StudioControls
          data={data}
          config={config}
          coverPalette={coverPalette}
          onChange={onConfigChange}
        />

        <div className="flex flex-col items-center gap-5 rounded-2xl border border-white/[0.08] bg-bg-secondary/60 p-5 sm:p-7">
          <CardPreviewCanvas
            canvasRef={canvasRef}
            data={data}
            config={config}
            userName={userName}
            maxPreviewHeightClass="max-h-[68vh]"
            onCoverPaletteChange={setCoverPalette}
          />

          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadPng}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-bg-primary transition hover:-translate-y-0.5 hover:bg-accent-hover disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t('btnDownloadPng')}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCopy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-bg-tertiary px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-bg-hover disabled:opacity-60"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>{t('btnCopyImage')}</span>
            </button>

            {shareSupported && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleShare}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-bg-tertiary px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-bg-hover disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('btnShareImage')}</span>
              </button>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadPack}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-accent/40 bg-accent/15 px-4 py-2.5 text-sm font-bold text-accent transition hover:bg-accent hover:text-bg-primary disabled:opacity-60"
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>{busyAction === 'zip' ? t('generatingPack') : t('btnDownloadPack')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
