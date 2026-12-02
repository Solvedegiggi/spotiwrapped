import { useId, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { SortColumn, SortConfig } from '../../types/app';
import type { TrackStats, YearTrackStats } from '../../types/spotify';
import {
  formatDate,
  formatDuration,
  formatMinutes,
  formatNumber,
  getInitials,
  getSpotifyAlbumUrl,
  getSpotifyArtistUrl,
  getSpotifyTrackUrl,
} from '../../utils/format';
import { sortTracks } from '../../utils/sorting';
import { Artwork } from '../common/Artwork';

export const DEFAULT_DISPLAY_LIMIT = 100;
export const DISPLAY_INCREMENT = 100;

interface TracksTableProps {
  tracks: ReadonlyArray<TrackStats | YearTrackStats>;
  caption: string;
  limit: number;
  sortConfig: SortConfig;
  onSort: (column: SortColumn) => void;
  onShowMore: () => void;
  onInspectTrackStats: (trackUri: string) => void;
}

export function TracksTable({
  tracks,
  caption,
  limit,
  sortConfig,
  onSort,
  onShowMore,
  onInspectTrackStats,
}: TracksTableProps) {
  const { t } = useI18n();
  const captionId = useId();
  const [sortStatus, setSortStatus] = useState('');

  const sortedTracks = useMemo(
    () => sortTracks(tracks, sortConfig.column, sortConfig.direction),
    [tracks, sortConfig.column, sortConfig.direction]
  );

  const visibleTracks = useMemo(() => sortedTracks.slice(0, limit), [sortedTracks, limit]);

  const columns: Array<{
    id: 'rank' | 'artwork' | SortColumn;
    label: string;
    sortable: boolean;
    thClass: string;
  }> = [
    { id: 'rank', label: t('thRank'), sortable: false, thClass: 'w-12 text-center' },
    { id: 'artwork', label: '', sortable: false, thClass: 'w-14' },
    { id: 'title', label: t('thTitle'), sortable: true, thClass: 'text-left' },
    { id: 'timesListened', label: t('thTimesListened'), sortable: true, thClass: 'col-numeric text-right' },
    { id: 'album', label: t('thAlbum'), sortable: true, thClass: 'text-left hidden md:table-cell' },
    { id: 'firstListened', label: t('thFirstListened'), sortable: true, thClass: 'text-left whitespace-nowrap' },
    { id: 'duration', label: t('thDuration'), sortable: true, thClass: 'col-numeric text-right' },
    { id: 'totalTime', label: t('thTotalTime'), sortable: true, thClass: 'col-numeric text-right' },
  ];

  const handleSortClick = (colId: SortColumn, label: string) => {
    const nextDir =
      sortConfig.column === colId
        ? sortConfig.direction === 'asc'
          ? 'descending'
          : 'ascending'
        : colId === 'title' || colId === 'album'
          ? 'ascending'
          : 'descending';
    setSortStatus(`${label}, ${nextDir}, ${sortedTracks.length}`);
    onSort(colId);
  };

  return (
    <div>
      <div role="status" className="sr-only-status">
        {sortStatus}
      </div>

      <div
        role="region"
        aria-labelledby={captionId}
        tabIndex={0}
        className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-accent"
      >
        <table className="tracks-table w-full min-w-[640px] border-separate border-spacing-0">
          <caption id={captionId} className="sr-only-status">
            {caption}
          </caption>
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((col) => {
                const isSorted = col.sortable && sortConfig.column === col.id;
                const ariaSort = isSorted
                  ? sortConfig.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : undefined;

                return (
                  <th
                    key={col.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`border-b border-white/[0.08] bg-bg-secondary px-3 py-2.5 text-[0.72rem] font-semibold tracking-wider text-white/55 uppercase select-none whitespace-nowrap ${col.thClass}`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        aria-description="Sortable"
                        onClick={() => handleSortClick(col.id as SortColumn, col.label)}
                        className="sort-header-btn"
                      >
                        <span>{col.label}</span>
                        <span className="sort-icon" aria-hidden="true" />
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleTracks.map((track, idx) => (
              <tr
                key={track.trackUri}
                className="group transition-colors duration-150 hover:bg-bg-hover"
              >
                <td className="border-b border-white/[0.03] px-3 py-2 text-center text-sm font-bold text-white/45 tabular-nums group-hover:text-white">
                  {idx + 1}
                </td>
                <td className="border-b border-white/[0.03] px-2 py-1.5">
                  <Artwork
                    trackUri={track.trackUri}
                    seed={track.trackName + track.artistName}
                    initials={getInitials(track.trackName, track.artistName)}
                    className="h-10 w-10"
                    resolution="thumb"
                  />
                </td>
                <td className="border-b border-white/[0.03] px-3 py-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={getSpotifyTrackUrl(track)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={track.trackName}
                        className="max-w-[180px] truncate text-sm font-semibold text-white transition-colors hover:text-accent hover:underline group-hover:text-accent sm:max-w-[300px]"
                      >
                        {track.trackName}
                      </a>
                      <button
                        type="button"
                        onClick={() => onInspectTrackStats(track.trackUri)}
                        title={t('songStatsBtn')}
                        aria-label={`${t('songStatsBtn')}: ${track.trackName}`}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/70 transition hover:-translate-y-px hover:border-accent hover:bg-accent/15 hover:text-accent"
                      >
                        <BarChart3 className="h-3 w-3" aria-hidden="true" />
                        <span>{t('songStatsBtn')}</span>
                      </button>
                    </div>
                    <a
                      href={getSpotifyArtistUrl(track.artistName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={track.artistName}
                      className="max-w-[180px] truncate text-xs text-white/50 hover:text-accent hover:underline sm:max-w-[300px]"
                    >
                      {track.artistName}
                    </a>
                  </div>
                </td>
                <td className="border-b border-white/[0.03] px-3 py-2 text-right text-sm text-white/75 tabular-nums group-hover:text-white">
                  {formatNumber(track.timesListened)}
                </td>
                <td className="hidden max-w-[200px] truncate border-b border-white/[0.03] px-3 py-2 text-sm text-white/65 group-hover:text-white md:table-cell">
                  {track.albumName ? (
                    <a
                      href={getSpotifyAlbumUrl(track.albumName, track.artistName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={track.albumName}
                      className="hover:text-accent hover:underline"
                    >
                      {track.albumName}
                    </a>
                  ) : (
                    ''
                  )}
                </td>
                <td className="border-b border-white/[0.03] px-3 py-2 text-sm whitespace-nowrap text-white/65 tabular-nums group-hover:text-white">
                  {formatDate(track.firstListened)}
                </td>
                <td className="border-b border-white/[0.03] px-3 py-2 text-right text-sm text-white/65 tabular-nums group-hover:text-white">
                  {formatDuration(track.estimatedDurationMs)}
                </td>
                <td className="border-b border-white/[0.03] px-3 py-2 text-right text-sm text-white/75 tabular-nums group-hover:text-white">
                  {formatMinutes(track.totalTimeMs)} {t('recapMin')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedTracks.length > limit && (
        <div className="py-5 text-center">
          <button
            type="button"
            onClick={onShowMore}
            className="cursor-pointer rounded-full border border-white/10 bg-bg-tertiary px-8 py-2.5 text-sm font-semibold text-white/80 transition hover:scale-[1.02] hover:border-white/20 hover:bg-bg-hover hover:text-white"
          >
            {t('showMore')} ({Math.min(sortedTracks.length - limit, DISPLAY_INCREMENT)}{' '}
            {t('moreItems')})
          </button>
        </div>
      )}
    </div>
  );
}
