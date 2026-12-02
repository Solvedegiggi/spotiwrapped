import { useEffect, useState, type RefObject } from 'react';
import { renderWrappedCard } from '../../export/renderCard';
import { FORMAT_DIMENSIONS } from '../../export/themes';
import { useI18n } from '../../i18n/useI18n';
import type { ProcessedData } from '../../types/spotify';
import type { StudioConfig } from '../../types/studio';

interface CardPreviewCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  data: ProcessedData;
  config: StudioConfig;
  userName: string;
  maxPreviewHeightClass?: string;
  onCoverPaletteChange?: (colors: string[]) => void;
}

export function CardPreviewCanvas({
  canvasRef,
  data,
  config,
  userName,
  maxPreviewHeightClass = 'max-h-[72vh]',
  onCoverPaletteChange,
}: CardPreviewCanvasProps) {
  const { language, t } = useI18n();
  const [rendering, setRendering] = useState(true);
  const dims = FORMAT_DIMENSIONS[config.format];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    setRendering(true);

    void renderWrappedCard(canvas, data, config, language, userName)
      .then((result) => {
        if (!cancelled && result?.coverPalette) {
          onCoverPaletteChange?.(result.coverPalette);
        }
      })
      .catch(() => {
        // Fallback already handled inside renderWrappedCard
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canvasRef, data, config, language, userName, onCoverPaletteChange]);

  return (
    <div className="relative flex w-full items-center justify-center">
      <div
        style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
        className={`relative overflow-hidden rounded-2xl border border-white/15 bg-bg-primary shadow-[0_20px_60px_rgba(0,0,0,0.65)] ${maxPreviewHeightClass} w-auto max-w-full`}
      >
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          className="block h-full w-full object-contain"
        />
        {rendering && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 backdrop-blur-[2px]">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-accent" />
            <span className="text-xs font-semibold text-white/85">{t('renderingPreview')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
