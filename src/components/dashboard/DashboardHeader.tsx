import { Camera, ChevronLeft } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { GlobalStats } from '../../types/spotify';
import { formatDate, formatMinutes, formatNumber } from '../../utils/format';
import { LanguageToggle } from '../common/LanguageToggle';

interface DashboardHeaderProps {
  userName: string;
  globalStats: GlobalStats;
  onChangeHistory: () => void;
  onOpenQuickShare: () => void;
}

export function DashboardHeader({
  userName,
  globalStats,
  onChangeHistory,
  onOpenQuickShare,
}: DashboardHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="sticky top-0 z-[100] border-b border-white/[0.08] bg-[#121212]/92 px-4 py-3 backdrop-blur-xl sm:px-8 sm:py-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onChangeHistory}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-bg-tertiary px-3.5 py-1.5 text-xs font-medium text-white/75 transition hover:border-white/20 hover:bg-bg-hover hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>{t('changeHistory')}</span>
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-center justify-center max-sm:order-first max-sm:mb-1 max-sm:w-full">
          <h1 className="truncate text-center text-lg font-extrabold tracking-tight text-white sm:text-2xl">
            {userName ? (
              <>
                <span className="text-accent">{userName}</span>
                {t('wrappedTitle')}
              </>
            ) : (
              t('defaultTitle')
            )}
          </h1>
          {globalStats.lastUpdateTs && (
            <div className="mt-0.5 text-[0.76rem] font-medium text-white/50">
              {t('lastUpdate')}: {formatDate(globalStats.lastUpdateTs)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickShare}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-accent/40 bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent transition hover:bg-accent hover:text-bg-primary"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('headerStudioBtn')}</span>
          </button>
          <LanguageToggle />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-1.5 pt-1 text-xs sm:text-sm">
        <span className="text-white/65">
          {t('totalTracksListened')}:{' '}
          <strong className="font-bold text-accent tabular-nums">
            {formatNumber(globalStats.totalTracksListened)}
          </strong>
        </span>
        <span className="text-white/65">
          {t('uniqueTracksListened')}:{' '}
          <strong className="font-bold text-accent tabular-nums">
            {formatNumber(globalStats.uniqueTracksListened)}
          </strong>
        </span>
        <span className="text-white/65">
          {t('totalTime')}:{' '}
          <strong className="font-bold text-accent tabular-nums">
            {formatMinutes(globalStats.totalTimeMs)}
          </strong>{' '}
          {t('minutes')}
        </span>
      </div>
    </header>
  );
}
