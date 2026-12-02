import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Camera, Music2, Search, X } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { TimeScaleId } from '../../types/app';
import type { ProcessedData, TrackStats, YearTrackStats } from '../../types/spotify';
import {
  formatDate,
  formatDuration,
  formatMinutes,
  formatNumber,
  formatRecordDateRange,
  getInitials,
  getSpotifyAlbumUrl,
  getSpotifyArtistUrl,
  getSpotifyTrackUrl,
} from '../../utils/format';
import { Artwork } from '../common/Artwork';
import { HourlyBarChart } from '../charts/HourlyBarChart';
import {
  InteractiveTimelineChart,
  type TargetTimeValue,
} from '../charts/InteractiveTimelineChart';
import { MonthlyBarChart } from '../charts/MonthlyBarChart';

interface StatsViewProps {
  data: ProcessedData;
  selectedSongUri: string | null;
  scrollToSongSection: boolean;
  onScrollToSongHandled: () => void;
  onSelectSongUri: (uri: string | null) => void;
  onOpenRecordsCard: () => void;
  onOpenSongCard: (trackUri: string) => void;
}

function getTrackPersonalRecords(track: TrackStats) {
  const tsList = track.streamTimestamps;
  let peak1Day = 0;
  let l1 = 0;
  for (let r = 0; r < tsList.length; r++) {
    while (tsList[r] - tsList[l1] > 24 * 3600 * 1000) l1++;
    if (r - l1 + 1 > peak1Day) peak1Day = r - l1 + 1;
  }
  let peak7Days = 0;
  let l7 = 0;
  for (let r = 0; r < tsList.length; r++) {
    while (tsList[r] - tsList[l7] > 7 * 24 * 3600 * 1000) l7++;
    if (r - l7 + 1 > peak7Days) peak7Days = r - l7 + 1;
  }
  return {
    streak: track.maxStreak || 1,
    peak1Day,
    peak7Days,
  };
}

export function StatsView({
  data,
  selectedSongUri,
  scrollToSongSection,
  onScrollToSongHandled,
  onSelectSongUri,
  onOpenRecordsCard,
  onOpenSongCard,
}: StatsViewProps) {
  const { t } = useI18n();
  const availableYears = useMemo(
    () => Object.keys(data.years).sort((a, b) => Number(b) - Number(a)),
    [data.years]
  );

  // All Songs chart states
  const [allScale, setAllScale] = useState<TimeScaleId>('all');
  const [allTargetTime, setAllTargetTime] = useState<TargetTimeValue>(null);
  const [allMonthlyYear, setAllMonthlyYear] = useState<string>('all');

  // Selected Song chart states
  const [songScale, setSongScale] = useState<TimeScaleId>('all');
  const [songTargetTime, setSongTargetTime] = useState<TargetTimeValue>(null);
  const [songMonthlyYear, setSongMonthlyYear] = useState<string>('all');

  // Song Search Dropdown
  const selectedTrack = selectedSongUri ? data.trackMap[selectedSongUri] ?? null : null;
  const [songQuery, setSongQuery] = useState<string>(
    selectedTrack ? `${selectedTrack.trackName} — ${selectedTrack.artistName}` : ''
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const thisSongSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (selectedTrack) {
      setSongQuery(`${selectedTrack.trackName} — ${selectedTrack.artistName}`);
    } else {
      setSongQuery('');
    }
    setSongTargetTime(null);
  }, [selectedSongUri, selectedTrack]);

  useEffect(() => {
    if (scrollToSongSection) {
      thisSongSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onScrollToSongHandled();
    }
  }, [scrollToSongSection, onScrollToSongHandled]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const searchMatches = useMemo(() => {
    const q = songQuery.trim().toLowerCase();
    if (!q) return [];
    return data.tracks
      .filter(
        (tr) =>
          tr.trackName.toLowerCase().includes(q) || tr.artistName.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [songQuery, data.tracks]);

  const records = data.records;
  const recordCards: Array<{
    label: string;
    emoji: string;
    track: TrackStats | YearTrackStats;
    value: number;
    desc: string;
    dateInfo: string;
  }> = [];

  if (records.allTime) {
    recordCards.push({
      label: t('statsRecordAllTime'),
      emoji: '👑',
      track: records.allTime,
      value: records.allTime.timesListened,
      desc: t('statsPeakCount'),
      dateInfo: `${t('thFirstListened')}: ${formatDate(records.allTime.firstListened)}`,
    });
  }
  if (records.lastYear.track && records.lastYear.year) {
    recordCards.push({
      label: `${t('statsRecordLastYear')} (${records.lastYear.year})`,
      emoji: '⭐',
      track: records.lastYear.track,
      value: records.lastYear.track.timesListened,
      desc: t('statsPeakCount'),
      dateInfo: records.lastYear.year,
    });
  }
  if (records.streak.track) {
    recordCards.push({
      label: t('statsRecordStreak'),
      emoji: '🔥',
      track: records.streak.track,
      value: records.streak.count,
      desc: t('statsStreakCount'),
      dateInfo: formatRecordDateRange(records.streak.start, records.streak.end),
    });
  }
  if (records.peak1Day.track) {
    recordCards.push({
      label: t('statsRecord1Day'),
      emoji: '⚡',
      track: records.peak1Day.track,
      value: records.peak1Day.count,
      desc: t('statsPeakCount'),
      dateInfo: formatRecordDateRange(records.peak1Day.start, records.peak1Day.end),
    });
  }
  if (records.peak7Days.track) {
    recordCards.push({
      label: t('statsRecord7Days'),
      emoji: '📅',
      track: records.peak7Days.track,
      value: records.peak7Days.count,
      desc: t('statsPeakCount'),
      dateInfo: formatRecordDateRange(records.peak7Days.start, records.peak7Days.end),
    });
  }
  if (records.peak30Days.track) {
    recordCards.push({
      label: t('statsRecord30Days'),
      emoji: '🌕',
      track: records.peak30Days.track,
      value: records.peak30Days.count,
      desc: t('statsPeakCount'),
      dateInfo: formatRecordDateRange(records.peak30Days.start, records.peak30Days.end),
    });
  }
  if (records.peak365Days.track) {
    recordCards.push({
      label: t('statsRecord365Days'),
      emoji: '🪐',
      track: records.peak365Days.track,
      value: records.peak365Days.count,
      desc: t('statsPeakCount'),
      dateInfo: formatRecordDateRange(records.peak365Days.start, records.peak365Days.end),
    });
  }

  const personalRecords = selectedTrack ? getTrackPersonalRecords(selectedTrack) : null;
  const allTimeRank = selectedTrack
    ? data.tracks.findIndex((tr) => tr.trackUri === selectedTrack.trackUri) + 1
    : 0;

  return (
    <div className="fade-in mx-auto flex max-w-[1200px] flex-col gap-12 pb-16">
      {/* ALL SONGS SECTION */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
            <span aria-hidden="true">🌐</span>
            <span>{t('statsAllSongs')}</span>
          </h2>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-accent/15 px-3 py-1 text-[0.72rem] font-bold tracking-wider text-accent uppercase">
              {t('statsGeneralOverview')}
            </span>
            <button
              type="button"
              onClick={onOpenRecordsCard}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-bold text-accent transition hover:bg-accent hover:text-bg-primary"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('shareRecordsBtn')}</span>
            </button>
          </div>
        </div>

        {/* Records Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {recordCards.map((card) => (
            <article
              key={card.label}
              className="relative flex flex-col gap-3 overflow-hidden rounded-xl border border-white/[0.08] bg-bg-secondary p-4 transition hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg"
            >
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent to-transparent opacity-80" />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[0.72rem] font-bold tracking-wider text-white/65 uppercase">
                  <span aria-hidden="true">{card.emoji}</span>
                  <span>{card.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectSongUri(card.track.trackUri);
                    thisSongSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/70 transition hover:border-accent hover:bg-accent/15 hover:text-accent"
                >
                  <BarChart3 className="h-3 w-3" aria-hidden="true" />
                  <span>{t('songStatsBtn')}</span>
                </button>
              </div>

              <div className="flex items-center gap-3.5">
                <Artwork
                  trackUri={card.track.trackUri}
                  seed={card.track.trackName + card.track.artistName}
                  initials={getInitials(card.track.trackName, card.track.artistName)}
                  className="h-13 w-13"
                  resolution="thumb"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[0.95rem] font-bold text-white" title={card.track.trackName}>
                    {card.track.trackName}
                  </div>
                  <div className="truncate text-xs text-white/65" title={card.track.artistName}>
                    {card.track.artistName}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-accent tabular-nums">
                      {formatNumber(card.value)}
                    </span>
                    <span className="text-xs text-white/50">{card.desc}</span>
                  </div>
                </div>
              </div>

              {card.dateInfo && (
                <div className="border-t border-white/[0.04] pt-2 text-[0.7rem] text-white/45">
                  {card.dateInfo}
                </div>
              )}
            </article>
          ))}
        </div>

        <InteractiveTimelineChart
          timestamps={data.allStreamTimestamps}
          globalStats={data.global}
          currentScale={allScale}
          onScaleChange={setAllScale}
          targetTimeMs={allTargetTime}
          onTimeChange={setAllTargetTime}
          titleText={t('statsStreamsOverTime')}
          titleEmoji="📈"
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <MonthlyBarChart
            monthlyData={data.monthly}
            selectedYear={allMonthlyYear}
            availableYears={availableYears}
            onYearChange={setAllMonthlyYear}
            titleText={t('statsMonthlyActivity')}
          />
          <HourlyBarChart
            hourlyData={data.hourly}
            titleText={t('statsListeningHours')}
          />
        </div>
      </section>

      {/* THIS SONG SECTION */}
      <section ref={thisSongSectionRef} id="this-song-section" className="flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <h2 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
            <span aria-hidden="true">🎵</span>
            <span>{t('statsThisSong')}</span>
          </h2>
        </div>

        {/* Autocomplete song search */}
        <div ref={searchWrapRef} className="relative w-full max-w-[580px]">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-white/45"
              aria-hidden="true"
            />
            <input
              type="text"
              value={songQuery}
              onChange={(e) => {
                setSongQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => {
                if (songQuery.trim()) setDropdownOpen(true);
              }}
              placeholder={t('searchSongPlaceholder')}
              autoComplete="off"
              className="w-full rounded-full border border-white/10 bg-bg-secondary py-3 pr-10 pl-10 text-sm text-white outline-none transition placeholder:text-white/40 focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            {songQuery && (
              <button
                type="button"
                aria-label="Clear"
                onClick={() => {
                  setSongQuery('');
                  setDropdownOpen(false);
                  onSelectSongUri(null);
                }}
                className="absolute right-3.5 cursor-pointer p-1 text-white/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {dropdownOpen && songQuery.trim() && (
            <div className="absolute top-[calc(100%+8px)] right-0 left-0 z-[100] max-h-[380px] overflow-y-auto rounded-xl border border-white/15 bg-bg-secondary shadow-2xl">
              {searchMatches.length === 0 ? (
                <div className="px-4 py-3 text-xs text-white/50">
                  {t('searchNoResults')} &ldquo;{songQuery}&rdquo;
                </div>
              ) : (
                searchMatches.map((item) => (
                  <button
                    key={item.trackUri}
                    type="button"
                    onClick={() => {
                      onSelectSongUri(item.trackUri);
                      setDropdownOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 border-b border-white/[0.04] px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-bg-hover"
                  >
                    <Artwork
                      trackUri={item.trackUri}
                      seed={item.trackName + item.artistName}
                      initials={getInitials(item.trackName, item.artistName)}
                      className="h-10 w-10"
                      resolution="thumb"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">
                        {item.trackName}
                      </div>
                      <div className="truncate text-xs text-white/60">{item.artistName}</div>
                    </div>
                    <div className="shrink-0 text-xs font-semibold text-accent tabular-nums">
                      {formatNumber(item.timesListened)} {t('recapPlays')}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Empty state or Song Detail */}
        {!selectedTrack || !personalRecords ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/15 bg-bg-secondary px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
              <Music2 className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white">{t('emptySearchTitle')}</h3>
            <p className="max-w-md text-sm leading-relaxed text-white/65">{t('emptySearchDesc')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Hero Card */}
            <div className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-bg-secondary p-6">
              <div className="flex flex-wrap items-center gap-6">
                <Artwork
                  trackUri={selectedTrack.trackUri}
                  seed={selectedTrack.trackName + selectedTrack.artistName}
                  initials={getInitials(selectedTrack.trackName, selectedTrack.artistName)}
                  className="h-24 w-24 shadow-lg"
                  resolution="hd"
                />
                <div className="min-w-[220px] flex-1">
                  <a
                    href={getSpotifyTrackUrl(selectedTrack)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-2xl font-extrabold text-white hover:text-accent hover:underline"
                  >
                    {selectedTrack.trackName}
                  </a>
                  <div className="mt-1 text-sm text-white/65">
                    <a
                      href={getSpotifyArtistUrl(selectedTrack.artistName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-accent hover:underline"
                    >
                      {selectedTrack.artistName}
                    </a>
                    {selectedTrack.albumName && (
                      <>
                        {' · '}
                        <a
                          href={getSpotifyAlbumUrl(selectedTrack.albumName, selectedTrack.artistName)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-accent hover:underline"
                        >
                          {selectedTrack.albumName}
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSongCard(selectedTrack.trackUri)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-bold text-bg-primary transition hover:-translate-y-0.5 hover:bg-accent-hover"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{t('shareSongCardBtn')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: t('badgeTotalPlays'),
                    value: formatNumber(selectedTrack.timesListened),
                    sub: t('recapPlays'),
                  },
                  {
                    label: t('badgeTotalTime'),
                    value: formatMinutes(selectedTrack.totalTimeMs),
                    sub: t('minutes'),
                  },
                  {
                    label: t('badgeAllTimeRank'),
                    value: `#${allTimeRank}`,
                    sub: `/ ${formatNumber(data.tracks.length)}`,
                  },
                  {
                    label: t('badgeDuration'),
                    value: formatDuration(selectedTrack.estimatedDurationMs),
                    sub: 'min:sec',
                  },
                  {
                    label: t('badgeFirstListened'),
                    value: formatDate(selectedTrack.firstListened),
                    sub: t('thFirstListened'),
                  },
                  {
                    label: t('badgePersonalStreak'),
                    value: `${personalRecords.streak}`,
                    sub: t('statsStreakCount'),
                  },
                  {
                    label: t('badgePeak1Day'),
                    value: `${personalRecords.peak1Day}`,
                    sub: `${t('recapPlays')} / 24h`,
                  },
                  {
                    label: t('badgePeak7Days'),
                    value: `${personalRecords.peak7Days}`,
                    sub: `${t('recapPlays')} / 7d`,
                  },
                ].map((badge) => (
                  <div
                    key={badge.label}
                    className="flex flex-col gap-1 rounded-lg border border-white/[0.06] bg-bg-tertiary px-3.5 py-3"
                  >
                    <span className="text-[0.68rem] font-bold tracking-wider text-white/50 uppercase">
                      {badge.label}
                    </span>
                    <span className="text-lg font-extrabold text-accent tabular-nums">
                      {badge.value}
                    </span>
                    <span className="text-[0.68rem] text-white/45">{badge.sub}</span>
                  </div>
                ))}
              </div>
            </div>

            <InteractiveTimelineChart
              timestamps={selectedTrack.streamTimestamps}
              globalStats={data.global}
              currentScale={songScale}
              onScaleChange={setSongScale}
              targetTimeMs={songTargetTime}
              onTimeChange={setSongTargetTime}
              titleText={`${t('statsStreamsOverTime')}: ${selectedTrack.trackName}`}
              titleEmoji="📈"
              isSongSpecific
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <MonthlyBarChart
                monthlyData={selectedTrack.monthlyMap}
                selectedYear={songMonthlyYear}
                availableYears={availableYears}
                onYearChange={setSongMonthlyYear}
                titleText={t('statsMonthlyActivity')}
              />
              <HourlyBarChart
                hourlyData={selectedTrack.hourlyMap}
                titleText={t('statsListeningHours')}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
