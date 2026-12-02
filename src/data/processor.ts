import type {
  AccountRecords,
  AlbumStats,
  ArtistStats,
  DailyStreakRecord,
  HourlyBucket,
  ListeningArchetype,
  MonthlyBucket,
  PeakWindowRecord,
  ProcessedData,
  TrackStats,
  YearArtistStats,
  YearData,
  YearSummaryBucket,
  YearTrackStats,
} from '../types/spotify';
import { normalizeStream } from './parser';

const MIN_PLAY_MS = 3000;

interface DatedStream {
  ts: string;
  timeMs: number;
  ms_played: number;
  trackName: string;
  artistName: string;
  albumName: string;
  trackUri: string;
}

interface InternalTrack extends TrackStats {
  durations: number[];
}

interface InternalArtist {
  name: string;
  totalTimeMs: number;
  timesListened: number;
  uniqueTracks: Set<string>;
  years: Record<string, YearSummaryBucket>;
}

interface InternalAlbum {
  name: string;
  artistName: string;
  totalTimeMs: number;
  timesListened: number;
  uniqueTracks: Set<string>;
  years: Record<string, YearSummaryBucket>;
}

interface InternalYear {
  trackMap: Record<string, YearTrackStats>;
  artistMap: Record<string, {
    name: string;
    totalTimeMs: number;
    timesListened: number;
    uniqueTracks: Set<string>;
  }>;
  monthlyMap: Record<string, MonthlyBucket>;
  hourlyMap: Record<number, HourlyBucket>;
  activeDays: Set<string>;
  totalTimeMs: number;
  totalStreams: number;
}

export function estimateTrackDuration(durations: number[]): number {
  if (durations.length === 0) return 0;
  if (durations.length === 1) return durations[0];

  const freq = new Map<number, { count: number; maxMs: number }>();
  for (let i = 0; i < durations.length; i++) {
    const ms = durations[i];
    const sec = Math.round(ms / 1000);
    const existing = freq.get(sec);
    if (!existing) {
      freq.set(sec, { count: 1, maxMs: ms });
    } else {
      existing.count++;
      if (ms > existing.maxMs) existing.maxMs = ms;
    }
  }

  let maxCount = 0;
  let bestSec = -1;
  let bestMs = 0;

  for (const [sec, entry] of freq.entries()) {
    if (entry.count > maxCount || (entry.count === maxCount && sec > bestSec)) {
      maxCount = entry.count;
      bestSec = sec;
      bestMs = entry.maxMs;
    }
  }

  return bestMs;
}

function computePeakHour(hourly: Record<number, HourlyBucket>): number {
  let peakHour = 0;
  let maxPlays = -1;
  for (let h = 0; h < 24; h++) {
    const count = hourly[h]?.count ?? 0;
    if (count > maxPlays) {
      maxPlays = count;
      peakHour = h;
    }
  }
  return peakHour;
}

function computePeakMonthKey(monthly: Record<string, MonthlyBucket>): string | null {
  let peakKey: string | null = null;
  let maxPlays = -1;
  for (const [key, bucket] of Object.entries(monthly)) {
    if (bucket.count > maxPlays) {
      maxPlays = bucket.count;
      peakKey = key;
    }
  }
  return peakKey;
}

function computeListeningArchetype(hourly: Record<number, HourlyBucket>): ListeningArchetype {
  const buckets: Record<ListeningArchetype, { sum: number; hours: number }> = {
    nightOwl: { sum: 0, hours: 5 }, // 00 - 04
    earlyBird: { sum: 0, hours: 7 }, // 05 - 11
    daytime: { sum: 0, hours: 6 }, // 12 - 17
    evening: { sum: 0, hours: 6 }, // 18 - 23
  };

  for (let h = 0; h < 24; h++) {
    const count = hourly[h]?.count ?? 0;
    if (h <= 4) buckets.nightOwl.sum += count;
    else if (h <= 11) buckets.earlyBird.sum += count;
    else if (h <= 17) buckets.daytime.sum += count;
    else buckets.evening.sum += count;
  }

  let best: ListeningArchetype = 'evening';
  let bestAvg = -1;
  for (const [key, val] of Object.entries(buckets) as Array<
    [ListeningArchetype, { sum: number; hours: number }]
  >) {
    const avg = val.sum / val.hours;
    if (avg > bestAvg) {
      bestAvg = avg;
      best = key;
    }
  }
  return best;
}

function computeDailyStreak(dayKeys: Set<string>): DailyStreakRecord {
  if (dayKeys.size === 0) {
    return { days: 0, start: null, end: null };
  }

  const parsed = Array.from(dayKeys)
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      const dayIndex = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
      return { key, dayIndex };
    })
    .sort((a, b) => a.dayIndex - b.dayIndex);

  let bestDays = 1;
  let bestStartKey = parsed[0].key;
  let bestEndKey = parsed[0].key;

  let curDays = 1;
  let curStartKey = parsed[0].key;

  for (let i = 1; i < parsed.length; i++) {
    if (parsed[i].dayIndex === parsed[i - 1].dayIndex + 1) {
      curDays++;
    } else {
      if (curDays > bestDays) {
        bestDays = curDays;
        bestStartKey = curStartKey;
        bestEndKey = parsed[i - 1].key;
      }
      curDays = 1;
      curStartKey = parsed[i].key;
    }
  }

  if (curDays > bestDays) {
    bestDays = curDays;
    bestStartKey = curStartKey;
    bestEndKey = parsed[parsed.length - 1].key;
  }

  return {
    days: bestDays,
    start: `${bestStartKey}T12:00:00Z`,
    end: `${bestEndKey}T12:00:00Z`,
  };
}

function getPeakWindow(candidateTracks: TrackStats[], windowMs: number): PeakWindowRecord {
  let bestCount = 0;
  let bestTrack: TrackStats | null = null;
  let bestStart: number | null = null;
  let bestEnd: number | null = null;

  for (let i = 0; i < candidateTracks.length; i++) {
    const track = candidateTracks[i];
    if (track.timesListened <= bestCount) break;
    const tsList = track.streamTimestamps;
    if (tsList.length <= bestCount) continue;

    let left = 0;
    for (let right = 0; right < tsList.length; right++) {
      while (tsList[right] - tsList[left] > windowMs) {
        left++;
      }
      const count = right - left + 1;
      if (count > bestCount) {
        bestCount = count;
        bestTrack = track;
        bestStart = tsList[left];
        bestEnd = tsList[right];
      }
    }
  }

  return { track: bestTrack, count: bestCount, start: bestStart, end: bestEnd };
}

export function processRawData(rawData: unknown[]): ProcessedData | { error: 'empty' } {
  const dated: DatedStream[] = [];

  for (let i = 0; i < rawData.length; i++) {
    const n = normalizeStream(rawData[i]);
    if (!n || n.ms_played <= MIN_PLAY_MS || !n.trackName) continue;
    const timeMs = Date.parse(n.ts);
    if (Number.isNaN(timeMs)) continue;

    dated.push({
      ts: n.ts,
      timeMs,
      ms_played: n.ms_played,
      trackName: n.trackName,
      artistName: n.artistName,
      albumName: n.albumName,
      trackUri: n.trackUri || `local:${n.artistName}:${n.trackName}`,
    });
  }

  if (dated.length === 0) {
    return { error: 'empty' };
  }

  dated.sort((a, b) => a.timeMs - b.timeMs);

  const earliestTs = dated[0].ts;
  const latestTs = dated[dated.length - 1].ts;
  const totalSpanMs = Math.max(dated[dated.length - 1].timeMs - dated[0].timeMs, 0);
  const allStreamTimestamps: number[] = new Array(dated.length);

  const internalTrackMap: Record<string, InternalTrack> = {};
  const artistMap: Record<string, InternalArtist> = {};
  const albumMap: Record<string, InternalAlbum> = {};
  const yearMap: Record<string, InternalYear> = {};
  const monthlyMap: Record<string, MonthlyBucket> = {};
  const hourlyMap: Record<number, HourlyBucket> = {};
  const globalActiveDays = new Set<string>();
  let totalTimeMs = 0;

  for (let i = 0; i < dated.length; i++) {
    const s = dated[i];
    const uri = s.trackUri;
    const ms = s.ms_played;
    const date = new Date(s.timeMs);
    const year = date.getFullYear().toString();
    const monthPadded = (date.getMonth() + 1).toString().padStart(2, '0');
    const dayPadded = date.getDate().toString().padStart(2, '0');
    const monthKey = `${year}-${monthPadded}`;
    const dayKey = `${year}-${monthPadded}-${dayPadded}`;
    const hour = date.getHours();

    totalTimeMs += ms;
    allStreamTimestamps[i] = s.timeMs;
    globalActiveDays.add(dayKey);

    let track = internalTrackMap[uri];
    if (!track) {
      track = {
        trackUri: uri,
        trackName: s.trackName,
        artistName: s.artistName,
        albumName: s.albumName,
        timesListened: 0,
        totalTimeMs: 0,
        firstListened: s.ts,
        estimatedDurationMs: 0,
        durations: [],
        years: {},
        streamTimestamps: [],
        monthlyMap: {},
        hourlyMap: {},
        maxStreak: 1,
      };
      internalTrackMap[uri] = track;
    }

    track.timesListened++;
    track.totalTimeMs += ms;
    track.durations.push(ms);
    track.streamTimestamps.push(s.timeMs);

    if (!track.monthlyMap[monthKey]) {
      track.monthlyMap[monthKey] = { count: 0, totalTimeMs: 0 };
    }
    track.monthlyMap[monthKey].count++;
    track.monthlyMap[monthKey].totalTimeMs += ms;

    if (!track.hourlyMap[hour]) {
      track.hourlyMap[hour] = { count: 0, totalTimeMs: 0 };
    }
    track.hourlyMap[hour].count++;
    track.hourlyMap[hour].totalTimeMs += ms;

    if (s.ts < track.firstListened) track.firstListened = s.ts;

    if (!track.years[year]) {
      track.years[year] = { timesListened: 0, totalTimeMs: 0 };
    }
    track.years[year].timesListened++;
    track.years[year].totalTimeMs += ms;

    // Artist aggregation
    let artist = artistMap[s.artistName];
    if (!artist) {
      artist = {
        name: s.artistName,
        totalTimeMs: 0,
        timesListened: 0,
        uniqueTracks: new Set(),
        years: {},
      };
      artistMap[s.artistName] = artist;
    }
    artist.totalTimeMs += ms;
    artist.timesListened++;
    artist.uniqueTracks.add(uri);

    if (!artist.years[year]) {
      artist.years[year] = { timesListened: 0, totalTimeMs: 0 };
    }
    artist.years[year].timesListened++;
    artist.years[year].totalTimeMs += ms;

    // Album aggregation
    if (s.albumName) {
      const albumKey = `${s.albumName} - ${s.artistName}`;
      let album = albumMap[albumKey];
      if (!album) {
        album = {
          name: s.albumName,
          artistName: s.artistName,
          totalTimeMs: 0,
          timesListened: 0,
          uniqueTracks: new Set(),
          years: {},
        };
        albumMap[albumKey] = album;
      }
      album.totalTimeMs += ms;
      album.timesListened++;
      album.uniqueTracks.add(uri);

      if (!album.years[year]) {
        album.years[year] = { timesListened: 0, totalTimeMs: 0 };
      }
      album.years[year].timesListened++;
      album.years[year].totalTimeMs += ms;
    }

    // Year aggregation
    let yData = yearMap[year];
    if (!yData) {
      yData = {
        trackMap: {},
        artistMap: {},
        monthlyMap: {},
        hourlyMap: {},
        activeDays: new Set(),
        totalTimeMs: 0,
        totalStreams: 0,
      };
      yearMap[year] = yData;
    }
    yData.totalTimeMs += ms;
    yData.totalStreams++;
    yData.activeDays.add(dayKey);

    let yt = yData.trackMap[uri];
    if (!yt) {
      yt = {
        trackUri: uri,
        trackName: s.trackName,
        artistName: s.artistName,
        albumName: s.albumName,
        timesListened: 0,
        totalTimeMs: 0,
        firstListened: s.ts,
        estimatedDurationMs: 0,
      };
      yData.trackMap[uri] = yt;
    }
    yt.timesListened++;
    yt.totalTimeMs += ms;
    if (s.ts < yt.firstListened) yt.firstListened = s.ts;

    let ya = yData.artistMap[s.artistName];
    if (!ya) {
      ya = {
        name: s.artistName,
        totalTimeMs: 0,
        timesListened: 0,
        uniqueTracks: new Set(),
      };
      yData.artistMap[s.artistName] = ya;
    }
    ya.totalTimeMs += ms;
    ya.timesListened++;
    ya.uniqueTracks.add(uri);

    if (!yData.monthlyMap[monthKey]) {
      yData.monthlyMap[monthKey] = { totalTimeMs: 0, count: 0 };
    }
    yData.monthlyMap[monthKey].totalTimeMs += ms;
    yData.monthlyMap[monthKey].count++;

    if (!yData.hourlyMap[hour]) {
      yData.hourlyMap[hour] = { totalTimeMs: 0, count: 0 };
    }
    yData.hourlyMap[hour].totalTimeMs += ms;
    yData.hourlyMap[hour].count++;

    // Global monthly & hourly
    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { totalTimeMs: 0, count: 0 };
    }
    monthlyMap[monthKey].totalTimeMs += ms;
    monthlyMap[monthKey].count++;

    if (!hourlyMap[hour]) {
      hourlyMap[hour] = { totalTimeMs: 0, count: 0 };
    }
    hourlyMap[hour].totalTimeMs += ms;
    hourlyMap[hour].count++;
  }

  // Fill missing hours globally
  for (let h = 0; h < 24; h++) {
    if (!hourlyMap[h]) hourlyMap[h] = { totalTimeMs: 0, count: 0 };
  }

  // Calculate consecutive stream streaks before building final clean TrackStats map
  let maxStreak = 0;
  let maxStreakTrackUri: string | null = null;
  let maxStreakStart: string | null = null;
  let maxStreakEnd: string | null = null;

  let currentStreak = 0;
  let currentStreakUri: string | null = null;
  let currentStreakStart: string | null = null;

  for (let i = 0; i < dated.length; i++) {
    const s = dated[i];
    if (s.trackUri === currentStreakUri) {
      currentStreak++;
    } else {
      if (currentStreakUri && internalTrackMap[currentStreakUri]) {
        if (currentStreak > internalTrackMap[currentStreakUri].maxStreak) {
          internalTrackMap[currentStreakUri].maxStreak = currentStreak;
        }
      }
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
        maxStreakTrackUri = currentStreakUri;
        maxStreakStart = currentStreakStart;
        maxStreakEnd = dated[i - 1].ts;
      }
      currentStreakUri = s.trackUri;
      currentStreak = 1;
      currentStreakStart = s.ts;
    }
  }

  if (currentStreakUri && internalTrackMap[currentStreakUri]) {
    if (currentStreak > internalTrackMap[currentStreakUri].maxStreak) {
      internalTrackMap[currentStreakUri].maxStreak = currentStreak;
    }
    if (currentStreak > maxStreak) {
      maxStreak = currentStreak;
      maxStreakTrackUri = currentStreakUri;
      maxStreakStart = currentStreakStart;
      maxStreakEnd = dated[dated.length - 1].ts;
    }
  }

  // Finalize durations & strip durations array into clean TrackStats objects
  const trackMap: Record<string, TrackStats> = {};
  for (const [uri, t] of Object.entries(internalTrackMap)) {
    const estimatedDurationMs = estimateTrackDuration(t.durations);
    const { durations: _unused, ...cleanTrack } = t;
    cleanTrack.estimatedDurationMs = estimatedDurationMs;
    trackMap[uri] = cleanTrack;
  }

  const globalTracks = Object.values(trackMap).sort((a, b) => b.timesListened - a.timesListened);

  // Pre-index top track URI per artist and per album in O(T)
  const topTrackByArtist = new Map<string, string>();
  const topTrackByAlbum = new Map<string, string>();
  for (const t of globalTracks) {
    if (!topTrackByArtist.has(t.artistName)) {
      topTrackByArtist.set(t.artistName, t.trackUri);
    }
    if (t.albumName) {
      const aKey = `${t.albumName} - ${t.artistName}`;
      if (!topTrackByAlbum.has(aKey)) {
        topTrackByAlbum.set(aKey, t.trackUri);
      }
    }
  }

  const artists: ArtistStats[] = Object.values(artistMap)
    .map((a) => ({
      name: a.name,
      totalTimeMs: a.totalTimeMs,
      timesListened: a.timesListened,
      uniqueTracks: a.uniqueTracks.size,
      topTrackUri: topTrackByArtist.get(a.name) ?? null,
      years: a.years,
    }))
    .sort((a, b) => b.totalTimeMs - a.totalTimeMs);

  const albums: AlbumStats[] = Object.values(albumMap)
    .map((a) => {
      const aKey = `${a.name} - ${a.artistName}`;
      return {
        name: a.name,
        artistName: a.artistName,
        totalTimeMs: a.totalTimeMs,
        timesListened: a.timesListened,
        uniqueTracks: a.uniqueTracks.size,
        trackUris: Array.from(a.uniqueTracks),
        topTrackUri: topTrackByAlbum.get(aKey) ?? null,
        years: a.years,
      };
    })
    .sort((a, b) => b.totalTimeMs - a.totalTimeMs);

  // Convert year data
  const years: Record<string, YearData> = {};
  for (const [year, data] of Object.entries(yearMap)) {
    for (const [uri, yt] of Object.entries(data.trackMap)) {
      yt.estimatedDurationMs = trackMap[uri].estimatedDurationMs;
    }

    const yTracks = Object.values(data.trackMap).sort((a, b) => b.timesListened - a.timesListened);
    const yTopTrackByArtist = new Map<string, string>();
    for (const t of yTracks) {
      if (!yTopTrackByArtist.has(t.artistName)) {
        yTopTrackByArtist.set(t.artistName, t.trackUri);
      }
    }

    const yArtists: YearArtistStats[] = Object.values(data.artistMap)
      .map((a) => ({
        name: a.name,
        totalTimeMs: a.totalTimeMs,
        timesListened: a.timesListened,
        uniqueTracks: a.uniqueTracks.size,
        topTrackUri: yTopTrackByArtist.get(a.name) ?? null,
      }))
      .sort((a, b) => b.totalTimeMs - a.totalTimeMs);

    const yHourly: Record<number, HourlyBucket> = {};
    for (let h = 0; h < 24; h++) {
      yHourly[h] = data.hourlyMap[h] || { totalTimeMs: 0, count: 0 };
    }

    years[year] = {
      totalTracksListened: data.totalStreams,
      uniqueTracksListened: yTracks.length,
      totalTimeMs: data.totalTimeMs,
      totalArtists: yArtists.length,
      activeDays: data.activeDays.size,
      peakHour: computePeakHour(yHourly),
      peakMonthKey: computePeakMonthKey(data.monthlyMap),
      listeningArchetype: computeListeningArchetype(yHourly),
      tracks: yTracks,
      artists: yArtists,
      monthly: data.monthlyMap,
      hourly: yHourly,
    };
  }

  const dayMs = 24 * 3600 * 1000;
  const yearKeysSorted = Object.keys(years).sort((a, b) => Number(b) - Number(a));
  const latestYear = yearKeysSorted[0] ?? null;
  const topTrackLastYear = latestYear ? (years[latestYear]?.tracks[0] ?? null) : null;

  const records: AccountRecords = {
    allTime: globalTracks[0] ?? null,
    lastYear: { track: topTrackLastYear, year: latestYear },
    streak: {
      track: maxStreakTrackUri ? (trackMap[maxStreakTrackUri] ?? null) : null,
      count: maxStreak,
      start: maxStreakStart,
      end: maxStreakEnd,
    },
    peak1Day: getPeakWindow(globalTracks, dayMs),
    peak7Days: getPeakWindow(globalTracks, 7 * dayMs),
    peak30Days: getPeakWindow(globalTracks, 30 * dayMs),
    peak365Days: getPeakWindow(globalTracks, 365 * dayMs),
    dailyStreak: computeDailyStreak(globalActiveDays),
  };

  return {
    global: {
      totalTracksListened: dated.length,
      uniqueTracksListened: globalTracks.length,
      totalTimeMs,
      totalArtists: artists.length,
      activeDays: globalActiveDays.size,
      peakHour: computePeakHour(hourlyMap),
      peakMonthKey: computePeakMonthKey(monthlyMap),
      listeningArchetype: computeListeningArchetype(hourlyMap),
      lastUpdateTs: latestTs,
      earliestTs,
      totalSpanMs,
    },
    tracks: globalTracks,
    trackMap,
    years,
    artists,
    albums,
    monthly: monthlyMap,
    hourly: hourlyMap,
    allStreamTimestamps,
    records,
  };
}
