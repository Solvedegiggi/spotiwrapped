import { useMemo } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { SearchFilter, ViewMode } from '../../types/app';
import type { ArtistStats, ProcessedData, TrackStats, YearSummaryBucket } from '../../types/spotify';
import {
  formatMinutes,
  formatNumber,
  getInitials,
  getSpotifyArtistUrl,
  getSpotifyTrackUrl,
} from '../../utils/format';
import { Artwork } from '../common/Artwork';

interface SearchViewProps {
  data: ProcessedData;
  searchQuery: string;
  searchFilter: SearchFilter;
  previousViewMode: ViewMode | '';
  expandedKeys: Set<string>;
  onSearchQueryChange: (q: string) => void;
  onSearchFilterChange: (f: SearchFilter) => void;
  onToggleExpandKey: (key: string) => void;
  onBackToPreviousView: () => void;
  onJumpToYear: (year: string) => void;
  onInspectTrackStats: (trackUri: string) => void;
}

function YearBreakdownTable({
  totalPlays,
  totalMs,
  yearsMap,
  onJumpToYear,
}: {
  totalPlays: number;
  totalMs: number;
  yearsMap: Record<string, YearSummaryBucket>;
  onJumpToYear: (year: string) => void;
}) {
  const { t } = useI18n();
  const yearsSorted = Object.entries(yearsMap).sort((a, b) => Number(b[0]) - Number(a[0]));

  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className="border-b border-white/[0.08] px-3 py-2 text-left text-[0.7rem] font-semibold tracking-wider text-white/50 uppercase">
            {t('yearCol')}
          </th>
          <th className="border-b border-white/[0.08] px-3 py-2 text-right text-[0.7rem] font-semibold tracking-wider text-white/50 uppercase">
            {t('playsCol')}
          </th>
          <th className="border-b border-white/[0.08] px-3 py-2 text-right text-[0.7rem] font-semibold tracking-wider text-white/50 uppercase">
            {t('minutesCol')}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr className="bg-white/[0.02] font-bold text-white">
          <td className="border-b border-white/[0.08] px-3 py-2.5 text-sm">{t('totalLabel')}</td>
          <td className="border-b border-white/[0.08] px-3 py-2.5 text-right text-sm tabular-nums">
            {formatNumber(totalPlays)}
          </td>
          <td className="border-b border-white/[0.08] px-3 py-2.5 text-right text-sm tabular-nums">
            {formatMinutes(totalMs)}
          </td>
        </tr>
        {yearsSorted.map(([year, stats]) => (
          <tr key={year}>
            <td className="border-b border-white/[0.03] px-3 py-2 text-sm">
              <button
                type="button"
                onClick={() => onJumpToYear(year)}
                className="cursor-pointer font-semibold text-accent hover:text-accent-hover hover:underline"
              >
                {year}
              </button>
            </td>
            <td className="border-b border-white/[0.03] px-3 py-2 text-right text-sm text-white/70 tabular-nums">
              {formatNumber(stats.timesListened)}
            </td>
            <td className="border-b border-white/[0.03] px-3 py-2 text-right text-sm text-white/70 tabular-nums">
              {formatMinutes(stats.totalTimeMs)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SearchView({
  data,
  searchQuery,
  searchFilter,
  previousViewMode,
  expandedKeys,
  onSearchQueryChange,
  onSearchFilterChange,
  onToggleExpandKey,
  onBackToPreviousView,
  onJumpToYear,
  onInspectTrackStats,
}: SearchViewProps) {
  const { t } = useI18n();

  const { songs, artists } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { songs: [] as TrackStats[], artists: [] as ArtistStats[] };

    const matchingSongs =
      searchFilter === 'all' || searchFilter === 'songs'
        ? data.tracks.filter(
            (tr) =>
              tr.trackName.toLowerCase().includes(q) ||
              tr.artistName.toLowerCase().includes(q) ||
              tr.albumName.toLowerCase().includes(q)
          )
        : [];

    const matchingArtists =
      searchFilter === 'all' || searchFilter === 'artists'
        ? data.artists.filter((ar) => ar.name.toLowerCase().includes(q))
        : [];

    return { songs: matchingSongs, artists: matchingArtists };
  }, [searchQuery, searchFilter, data.tracks, data.artists]);

  const previousTabLabel =
    previousViewMode === 'total'
      ? t('tabTotal')
      : previousViewMode === 'byYear'
        ? t('tabByYear')
        : previousViewMode === 'recap'
          ? t('tabRecap')
          : previousViewMode === 'stats'
            ? t('tabStats')
            : '';

  const trimmed = searchQuery.trim();
  const displayedSongs = searchFilter === 'all' ? songs.slice(0, 5) : songs;
  const displayedArtists = searchFilter === 'all' ? artists.slice(0, 5) : artists;

  return (
    <div className="fade-in mx-auto flex max-w-[900px] flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <h2 className="text-2xl font-extrabold tracking-tight text-white">{t('tabSearch')}</h2>
        {previousViewMode && previousTabLabel && (
          <button
            type="button"
            onClick={onBackToPreviousView}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-bg-tertiary px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-white/20 hover:bg-bg-hover hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>
              {t('backToTab')} {previousTabLabel}
            </span>
          </button>
        )}
      </div>

      {/* Search bar */}
      <div className="flex items-center rounded-2xl border border-white/10 bg-bg-secondary px-4 py-1 transition focus-within:border-accent focus-within:bg-bg-elevated focus-within:ring-2 focus-within:ring-accent/25">
        <Search className="mr-3 h-4 w-4 text-white/55" aria-hidden="true" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder={t('searchPlaceholder')}
          autoComplete="off"
          aria-label={t('searchPlaceholder')}
          className="w-full bg-transparent py-3 text-base text-white outline-none placeholder:text-white/40"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onSearchQueryChange('')}
            className="cursor-pointer p-1 text-white/55 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: t('searchPillAll') },
            { id: 'songs', label: t('searchPillSongs') },
            { id: 'artists', label: t('searchPillArtists') },
          ] as const
        ).map((pill) => {
          const active = searchFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => onSearchFilterChange(pill.id)}
              className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-accent bg-accent text-bg-primary'
                  : 'border-white/10 bg-bg-tertiary text-white/70 hover:border-white/20 hover:bg-bg-hover hover:text-white'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Results */}
      {!trimmed ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-16 text-center text-white/65">
          <div className="text-4xl opacity-35" aria-hidden="true">
            🔍
          </div>
          <p>{t('searchEmptyPrompt')}</p>
        </div>
      ) : songs.length === 0 && artists.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-16 text-center text-white/65">
          <p>
            {t('searchNoResults')} &ldquo;
            <strong className="text-accent">{trimmed}</strong>&rdquo;
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {displayedSongs.length > 0 && (
            <section className="flex flex-col gap-4">
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-2">
                <h3 className="text-lg font-bold text-white">{t('searchPillSongs')}</h3>
                {searchFilter === 'all' && songs.length > 5 && (
                  <button
                    type="button"
                    onClick={() => onSearchFilterChange('songs')}
                    className="cursor-pointer text-sm font-semibold text-accent hover:text-accent-hover hover:underline"
                  >
                    {t('seeAll')}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {displayedSongs.map((song) => {
                  const key = `song:${song.trackUri}`;
                  const expanded = expandedKeys.has(key);
                  return (
                    <div
                      key={key}
                      className={`overflow-hidden rounded-xl border transition ${
                        expanded
                          ? 'border-accent/25 bg-bg-elevated shadow-md'
                          : 'border-white/[0.08] bg-bg-secondary hover:border-white/15 hover:bg-bg-elevated'
                      }`}
                    >
                      <div className="flex items-center gap-4 p-4">
                        <Artwork
                          trackUri={song.trackUri}
                          seed={song.trackName + song.artistName}
                          initials={getInitials(song.trackName, song.artistName)}
                          className="h-10 w-10"
                          resolution="thumb"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={getSpotifyTrackUrl(song)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate text-[0.95rem] font-semibold text-white hover:text-accent hover:underline"
                            >
                              {song.trackName}
                            </a>
                            <button
                              type="button"
                              onClick={() => onInspectTrackStats(song.trackUri)}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/70 transition hover:border-accent hover:bg-accent/15 hover:text-accent"
                            >
                              <BarChart3 className="h-3 w-3" aria-hidden="true" />
                              <span>{t('songStatsBtn')}</span>
                            </button>
                          </div>
                          <a
                            href={getSpotifyArtistUrl(song.artistName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-xs text-white/55 hover:text-accent hover:underline"
                          >
                            {song.artistName}
                          </a>
                        </div>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={song.trackName}
                          onClick={() => onToggleExpandKey(key)}
                          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
                        >
                          <ChevronRight
                            className={`h-5 w-5 transition-transform duration-200 ${
                              expanded ? 'rotate-90 text-accent' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <div className={`accordion-panel ${expanded ? 'is-open' : ''}`}>
                        {expanded && (
                          <div className="border-t border-white/[0.04] px-4 pt-3 pb-5 sm:pl-[72px] sm:pr-6">
                            <YearBreakdownTable
                              totalPlays={song.timesListened}
                              totalMs={song.totalTimeMs}
                              yearsMap={song.years}
                              onJumpToYear={onJumpToYear}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {displayedArtists.length > 0 && (
            <section className="flex flex-col gap-4">
              <div className="flex items-end justify-between border-b border-white/[0.08] pb-2">
                <h3 className="text-lg font-bold text-white">{t('searchPillArtists')}</h3>
                {searchFilter === 'all' && artists.length > 5 && (
                  <button
                    type="button"
                    onClick={() => onSearchFilterChange('artists')}
                    className="cursor-pointer text-sm font-semibold text-accent hover:text-accent-hover hover:underline"
                  >
                    {t('seeAll')}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {displayedArtists.map((artist) => {
                  const key = `artist:${artist.name}`;
                  const expanded = expandedKeys.has(key);
                  const artistSongs = expanded
                    ? data.tracks.filter((tr) => tr.artistName === artist.name).slice(0, 10)
                    : [];

                  return (
                    <div
                      key={key}
                      className={`overflow-hidden rounded-xl border transition ${
                        expanded
                          ? 'border-accent/25 bg-bg-elevated shadow-md'
                          : 'border-white/[0.08] bg-bg-secondary hover:border-white/15 hover:bg-bg-elevated'
                      }`}
                    >
                      <div className="flex items-center gap-4 p-4">
                        <Artwork
                          trackUri={artist.topTrackUri}
                          seed={artist.name}
                          initials={artist.name.substring(0, 2).toUpperCase()}
                          className="h-10 w-10"
                          shape="circle"
                          resolution="thumb"
                        />
                        <div className="min-w-0 flex-1">
                          <a
                            href={getSpotifyArtistUrl(artist.name)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-[0.95rem] font-semibold text-white hover:text-accent hover:underline"
                          >
                            {artist.name}
                          </a>
                          <div className="truncate text-xs text-white/55">
                            {formatNumber(artist.uniqueTracks)} {t('uniqueTracksLabel')} ·{' '}
                            {formatNumber(artist.timesListened)} {t('recapPlays')}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={artist.name}
                          onClick={() => onToggleExpandKey(key)}
                          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
                        >
                          <ChevronRight
                            className={`h-5 w-5 transition-transform duration-200 ${
                              expanded ? 'rotate-90 text-accent' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <div className={`accordion-panel ${expanded ? 'is-open' : ''}`}>
                        {expanded && (
                          <div className="flex flex-col gap-6 border-t border-white/[0.04] px-4 pt-4 pb-6 sm:pl-[72px] sm:pr-6">
                            <div>
                              <h4 className="mb-3 border-l-2 border-accent pl-2 text-xs font-bold tracking-wider text-white/75 uppercase">
                                {t('listeningStatsSubtitle')}
                              </h4>
                              <YearBreakdownTable
                                totalPlays={artist.timesListened}
                                totalMs={artist.totalTimeMs}
                                yearsMap={artist.years}
                                onJumpToYear={onJumpToYear}
                              />
                            </div>

                            <div>
                              <h4 className="mb-3 border-l-2 border-accent pl-2 text-xs font-bold tracking-wider text-white/75 uppercase">
                                {t('topListenedSongsSubtitle')}
                              </h4>
                              <div className="flex flex-col gap-1.5">
                                {artistSongs.map((song, idx) => {
                                  const subKey = `subsong:${song.trackUri}`;
                                  const subExpanded = expandedKeys.has(subKey);
                                  return (
                                    <div
                                      key={subKey}
                                      className={`overflow-hidden rounded-lg border transition ${
                                        subExpanded
                                          ? 'border-accent/25 bg-accent/[0.03]'
                                          : 'border-white/[0.04] bg-white/[0.015] hover:border-white/10'
                                      }`}
                                    >
                                      <div className="flex items-center gap-3 px-4 py-3">
                                        <span className="min-w-[18px] text-center text-xs font-bold text-white/40">
                                          {idx + 1}
                                        </span>
                                        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                                          <div className="flex min-w-0 items-center gap-2">
                                            <a
                                              href={getSpotifyTrackUrl(song)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="truncate text-sm font-semibold text-white hover:text-accent hover:underline"
                                            >
                                              {song.trackName}
                                            </a>
                                            <button
                                              type="button"
                                              onClick={() => onInspectTrackStats(song.trackUri)}
                                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/70 transition hover:border-accent hover:bg-accent/15 hover:text-accent"
                                            >
                                              <BarChart3 className="h-3 w-3" aria-hidden="true" />
                                              <span>{t('songStatsBtn')}</span>
                                            </button>
                                          </div>
                                          <span className="shrink-0 text-xs text-white/50 tabular-nums">
                                            {formatNumber(song.timesListened)} {t('recapPlays')} ·{' '}
                                            {formatMinutes(song.totalTimeMs)} {t('recapMin')}
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          aria-expanded={subExpanded}
                                          aria-label={song.trackName}
                                          onClick={() => onToggleExpandKey(subKey)}
                                          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
                                        >
                                          <ChevronRight
                                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                              subExpanded ? 'rotate-90 text-accent' : ''
                                            }`}
                                          />
                                        </button>
                                      </div>

                                      <div className={`accordion-panel ${subExpanded ? 'is-open' : ''}`}>
                                        {subExpanded && (
                                          <div className="border-t border-white/[0.04] px-4 pt-2 pb-4">
                                            <YearBreakdownTable
                                              totalPlays={song.timesListened}
                                              totalMs={song.totalTimeMs}
                                              yearsMap={song.years}
                                              onJumpToYear={onJumpToYear}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
