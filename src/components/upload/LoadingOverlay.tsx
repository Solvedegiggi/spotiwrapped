import { useI18n } from '../../i18n/useI18n';
import type { WorkerProgress } from '../../types/app';
import { formatNumber } from '../../utils/format';

interface LoadingOverlayProps {
  progress: WorkerProgress | null;
}

export function LoadingOverlay({ progress }: LoadingOverlayProps) {
  const { t } = useI18n();
  const percent = progress?.percent ?? 10;

  let phaseLabel: string = t('loadingText');
  if (progress) {
    switch (progress.phase) {
      case 'reading':
        phaseLabel = t('workerPhaseReading');
        break;
      case 'extracting':
        phaseLabel = t('workerPhaseExtracting');
        break;
      case 'parsing':
        phaseLabel = t('workerPhaseParsing');
        break;
      case 'aggregating':
        phaseLabel = t('workerPhaseAggregating');
        break;
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-5 bg-black/85 px-6 backdrop-blur-md"
    >
      <div className="h-12 w-12 animate-spin rounded-full border-[3px] border-white/10 border-t-accent" />

      <div className="w-full max-w-sm text-center">
        <p className="mb-3 text-sm font-semibold text-white">{phaseLabel}</p>

        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-accent transition-all duration-200"
            style={{ width: `${Math.min(100, Math.max(5, percent))}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-white/55 tabular-nums">
          <span className="truncate pr-2">
            {progress?.currentFile ? progress.currentFile : `${percent}%`}
          </span>
          <span className="shrink-0">
            {progress?.processedFiles && progress.totalFiles
              ? `${progress.processedFiles}/${progress.totalFiles} ${t('workerFilesLabel')}`
              : `${percent}%`}
          </span>
        </div>

        {progress?.streamsFound !== undefined && progress.streamsFound > 0 && (
          <div className="mt-1.5 text-xs font-medium text-accent tabular-nums">
            {formatNumber(progress.streamsFound)} {t('workerStreamsLabel')}
          </div>
        )}
      </div>
    </div>
  );
}
