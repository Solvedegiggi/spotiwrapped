import { useId } from 'react';
import { BarChart3, Camera, ChevronLeft, Sparkles } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { ProcessedData } from '../../types/spotify';
import {
  formatHours,
  formatMinutes,
  formatNumber,
  getInitials,
  getSpotifyAlbumUrl,
  getSpotifyArtistUrl,
  getSpotifyTrackUrl,
} from '../../utils/format';
import { Artwork } from '../common/Artwork';
import { BrandedSelect } from '../common/BrandedSelect';

interface RecapViewProps {
  data: ProcessedData;
  selectedYear: string;
  onYearChange: (year: string) => void;
  searchQuery: string;
  onBackToSearch: () => void;
  onInspectTrackStats: (trackUri: string) => void;
  onOpenWrappedDialog: (year: string) => void;
}

export function RecapView({
  data,
  selectedYear,
  onYearChange,
  searchQuery,
  onBackToSearch,
  onInspectTrackStats,
  onOpenWrappedDialog,
}: RecapViewProps) {
  const { t } = useI18n();
  const selectId = useId();
  const years = Object.keys(data.years).sort((a, b) => Number(b) - Number(a));
  const isAll = selectedYear === 'all' || !data.years[selectedYear];
  const source = isAll ? data.global : data.years[selectedYear];
  const artists = (isAll ? data.artists : data.years[selectedYear].artists).slice(0, 10);
  const tracks = (isAll ? data.tracks : data.years[selectedYear].tracks).slice(0, 10);

  const overviewCards = [
    {
      icon: '🎵',
      value: formatMinutes(source.totalTimeMs),
      label: t('recapTotalMinutes'),
      sub: `(~${formatHours(source.totalTimeMs)}h)`,
    },
    { icon: '🔊', value: formatNumber(source.totalTracksListened), label: t('recapTotalSongs') },
    { icon: '💿', value: formatNumber(source.uniqueTracksListened), label: t('recapUniqueSongs') },
    { icon: '🎤', value: formatNumber(source.totalArtists), label: t('recapTotalArtists') },
  ];

  const rankColor = (idx: number) => {
    if (idx === 0) return 'text-[#FFD700]';
    if (idx === 1) return 'text-[#C0C0C0]';
    if (idx === 2) return 'text-[#CD7F32]';
    return 'text-white/40';
  };

  return (
    <div className="fade-in mx-auto flex max-w-[1000px] flex-col gap-7">
      {searchQuery && (
        <div>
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

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <h2 className="text-2xl font-extrabold tracking-tight text-white">{t('tabRecap')}</h2>
        <BrandedSelect
          id={selectId}
          label={t('recapSelectYear')}
          value={selectedYear}
          onChange={(e) => onYearChange(e.target.value)}
        >
          <option value="all">{t('recapAllYears')}</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </BrandedSelect>
      </div>

      {/* Share Wrapped Story CTA Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent/35 bg-gradient-to-r from-accent/15 via-accent/[0.06] to-bg-secondary p-5 shadow-[0_0_24px_rgba(29,185,84,0.1)]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">{t('recapShareBannerTitle')}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-white/70 sm:text-sm">
              {t('recapShareBannerDesc')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenWrappedDialog(isAll ? 'all' : selectedYear)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-bg-primary transition hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_6px_20px_rgba(29,185,84,0.3)]"
        >
          <Camera className="h-4 w-4" />
          <span>{t('recapShareBannerBtn')}</span>
        </button>
      </div>

      {/* Overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewCards.map((card) => (
          <div
            key={card.label}
            className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-bg-secondary p-6 text-center transition hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-lg"
          >
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent via-accent-hover to-[#15c44b] opacity-0 transition-opacity group-hover:opacity-100" />
            <div className="mb-2 text-2xl" aria-hidden="true">
              {card.icon}
            </div>
            <div className="mb-1 text-3xl font-extrabold tracking-tight text-accent tabular-nums">
              {card.value}
            </div>
            {card.sub && <div className="mb-1 text-xs text-white/45">{card.sub}</div>}
            <div className="text-[0.75rem] font-semibold tracking-wider text-white/55 uppercase">
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {/* Top Artists */}
      <section className="rounded-xl border border-white/[0.08] bg-bg-secondary p-5 sm:p-7">
        <h3 className="mb-5 flex items-center gap-2 text-lg font-bold text-white">
          <span aria-hidden="true">👑</span>
          <span>{t('recapTopArtists')}</span>
        </h3>
        <div className="flex flex-col gap-1">
          {artists.map((artist, i) => (
            <div
              key={artist.name}
              className="flex items-center gap-4 rounded-lg px-3 py-3 transition hover:bg-bg-tertiary sm:px-4"
            >
              <div className={`min-w-7 text-center text-lg font-extrabold ${rankColor(i)}`}>
                {i + 1}
              </div>
              <Artwork
                trackUri={artist.topTrackUri}
                seed={artist.name}
                initials={artist.name.substring(0, 2).toUpperCase()}
                className="h-12 w-12"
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
                <div className="mt-0.5 text-xs text-white/50">
                  {formatNumber(artist.uniqueTracks)} {t('uniqueTracksLabel')} ·{' '}
                  {formatNumber(artist.timesListened)} {t('recapPlays')}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[0.95rem] font-bold text-accent tabular-nums">
                  {formatMinutes(artist.totalTimeMs)}
                </div>
                <div className="text-[0.7rem] text-white/45">{t('recapMin')}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Top Songs */}
      <section className="rounded-xl border border-white/[0.08] bg-bg-secondary p-5 sm:p-7">
        <h3 className="mb-5 flex items-center gap-2 text-lg font-bold text-white">
          <span aria-hidden="true">🏆</span>
          <span>{t('recapTopSongs')}</span>
        </h3>
        <div className="flex flex-col gap-1">
          {tracks.map((track, i) => (
            <div
              key={track.trackUri}
              className="flex items-center gap-4 rounded-lg px-3 py-3 transition hover:bg-bg-tertiary sm:px-4"
            >
              <div className={`min-w-7 text-center text-lg font-extrabold ${rankColor(i)}`}>
                {i + 1}
              </div>
              <Artwork
                trackUri={track.trackUri}
                seed={track.trackName + track.artistName}
                initials={getInitials(track.trackName, track.artistName)}
                className="h-12 w-12"
                resolution="thumb"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={getSpotifyTrackUrl(track)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-[0.95rem] font-semibold text-white hover:text-accent hover:underline"
                  >
                    {track.trackName}
                  </a>
                  <button
                    type="button"
                    onClick={() => onInspectTrackStats(track.trackUri)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/70 transition hover:border-accent hover:bg-accent/15 hover:text-accent"
                  >
                    <BarChart3 className="h-3 w-3" aria-hidden="true" />
                    <span>{t('songStatsBtn')}</span>
                  </button>
                </div>
                <div className="mt-0.5 truncate text-xs text-white/50">
                  <a
                    href={getSpotifyArtistUrl(track.artistName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-accent hover:underline"
                  >
                    {track.artistName}
                  </a>
                  {track.albumName && (
                    <>
                      {' · '}
                      <a
                        href={getSpotifyAlbumUrl(track.albumName, track.artistName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-accent hover:underline"
                      >
                        {track.albumName}
                      </a>
                    </>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[0.95rem] font-bold text-accent tabular-nums">
                  {formatNumber(track.timesListened)}
                </div>
                <div className="text-[0.7rem] text-white/45">{t('recapPlays')}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
