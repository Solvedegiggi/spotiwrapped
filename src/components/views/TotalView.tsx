import { ChevronLeft } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { SortColumn, SortConfig } from '../../types/app';
import type { ProcessedData } from '../../types/spotify';
import { TracksTable } from '../dashboard/TracksTable';

interface TotalViewProps {
  data: ProcessedData;
  sortConfig: SortConfig;
  displayLimit: number;
  searchQuery: string;
  onBackToSearch: () => void;
  onSort: (column: SortColumn) => void;
  onShowMore: () => void;
  onInspectTrackStats: (trackUri: string) => void;
}

export function TotalView({
  data,
  sortConfig,
  displayLimit,
  searchQuery,
  onBackToSearch,
  onSort,
  onShowMore,
  onInspectTrackStats,
}: TotalViewProps) {
  const { t } = useI18n();

  return (
    <div className="fade-in">
      {searchQuery && (
        <div className="mb-6">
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

      <TracksTable
        tracks={data.tracks}
        caption={t('tabTotal')}
        limit={displayLimit}
        sortConfig={sortConfig}
        onSort={onSort}
        onShowMore={onShowMore}
        onInspectTrackStats={onInspectTrackStats}
      />
    </div>
  );
}
