import { useEffect } from 'react';
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { SortColumn, SortConfig } from '../../types/app';
import type { ProcessedData } from '../../types/spotify';
import { formatMinutes, formatNumber } from '../../utils/format';
import { DEFAULT_DISPLAY_LIMIT, TracksTable } from '../dashboard/TracksTable';

interface ByYearViewProps {
  data: ProcessedData;
  expandedYears: Set<string>;
  scrollToYear: string | null;
  onScrollHandled: () => void;
  sortConfigs: Record<string, SortConfig>;
  displayLimits: Record<string, number>;
  searchQuery: string;
  onBackToSearch: () => void;
  onToggleYear: (year: string) => void;
  onSortYear: (year: string, column: SortColumn) => void;
  onShowMoreYear: (year: string) => void;
  onInspectTrackStats: (trackUri: string) => void;
  onOpenYearStory: (year: string) => void;
}

export function ByYearView({
  data,
  expandedYears,
  scrollToYear,
  onScrollHandled,
  sortConfigs,
  displayLimits,
  searchQuery,
  onBackToSearch,
  onToggleYear,
  onSortYear,
  onShowMoreYear,
  onInspectTrackStats,
  onOpenYearStory,
}: ByYearViewProps) {
  const { t } = useI18n();
  const yearKeys = Object.keys(data.years).sort((a, b) => Number(b) - Number(a));

  useEffect(() => {
    if (!scrollToYear) return;
    const el = document.getElementById(`year-section-${scrollToYear}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    onScrollHandled();
  }, [scrollToYear, onScrollHandled]);

  return (
    <div className="fade-in flex flex-col gap-2">
      {searchQuery && (
        <div className="mb-4">
          <button
            type="button"
            onClick={onBackToSearch}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-accent/25 bg-accent/15 px-5 py-2.5 text-sm font-semibold text-accent transition hover:-translate-y-px hover:border-accent hover:bg-accent hover:text-bg-primary"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>
              {t('backToSearch')} &ldquo;{searchQuery}&rdquo;
            </span>
          </button>
        </div>
      )}

      {yearKeys.map((year) => {
        const yearData = data.years[year];
        const isExpanded = expandedYears.has(year);
        const sortConfig = sortConfigs[year] ?? {
          column: 'timesListened',
          direction: 'desc',
        };
        const limit = displayLimits[year] ?? DEFAULT_DISPLAY_LIMIT;

        return (
          <section
            key={year}
            id={`year-section-${year}`}
            className="overflow-hidden rounded-xl border border-white/[0.08] bg-bg-secondary"
          >
            <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-bg-tertiary sm:px-6 sm:py-4">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => onToggleYear(year)}
                className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-4 text-left select-none focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="min-w-[66px] text-xl font-extrabold text-white sm:text-2xl">
                  {year}
                </span>
                <span
                  className={`flex items-center text-accent transition-transform duration-200 ${
                    isExpanded ? 'rotate-90' : ''
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </span>
                <div className="ml-auto flex flex-wrap gap-x-6 gap-y-1 text-xs text-white/65 max-md:ml-0 max-md:w-full">
                  <span>
                    {t('totalTracksListened')}:{' '}
                    <strong className="font-bold text-accent tabular-nums">
                      {formatNumber(yearData.totalTracksListened)}
                    </strong>
                  </span>
                  <span>
                    {t('uniqueTracksListened')}:{' '}
                    <strong className="font-bold text-accent tabular-nums">
                      {formatNumber(yearData.uniqueTracksListened)}
                    </strong>
                  </span>
                  <span>
                    {t('totalTime')}:{' '}
                    <strong className="font-bold text-accent tabular-nums">
                      {formatMinutes(yearData.totalTimeMs)}
                    </strong>{' '}
                    {t('minutes')}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenYearStory(year)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1.5 text-xs font-bold text-accent transition hover:bg-accent hover:text-bg-primary"
                title={`${t('yearStoryBtn')} ${year}`}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {t('yearStoryBtn')} {year}
                </span>
              </button>
            </div>

            <div className={`accordion-panel ${isExpanded ? 'is-open' : ''}`}>
              {isExpanded && (
                <div className="px-2 pb-5 sm:px-6 sm:pb-6">
                  <TracksTable
                    tracks={yearData.tracks}
                    caption={`${t('tabByYear')} ${year}`}
                    limit={limit}
                    sortConfig={sortConfig}
                    onSort={(col) => onSortYear(year, col)}
                    onShowMore={() => onShowMoreYear(year)}
                    onInspectTrackStats={onInspectTrackStats}
                  />
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
