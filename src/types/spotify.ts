export interface RawExtendedStream {
  ts: string;
  ms_played: number;
  master_metadata_track_name?: string | null;
  master_metadata_album_artist_name?: string | null;
  master_metadata_album_album_name?: string | null;
  spotify_track_uri?: string | null;
}

export interface RawBasicStream {
  endTime: string;
  msPlayed: number;
  trackName?: string | null;
  artistName?: string | null;
}

export interface NormalizedStream {
  ts: string;
  ms_played: number;
  trackName: string | null;
  artistName: string;
  albumName: string;
  trackUri: string | null;
}

export interface MonthlyBucket {
  totalTimeMs: number;
  count: number;
}

export interface HourlyBucket {
  totalTimeMs: number;
  count: number;
}

export interface YearSummaryBucket {
  timesListened: number;
  totalTimeMs: number;
}

export type ListeningArchetype = 'nightOwl' | 'earlyBird' | 'daytime' | 'evening';

export interface TrackStats {
  trackUri: string;
  trackName: string;
  artistName: string;
  albumName: string;
  timesListened: number;
  totalTimeMs: number;
  firstListened: string;
  estimatedDurationMs: number;
  years: Record<string, YearSummaryBucket>;
  streamTimestamps: number[];
  monthlyMap: Record<string, MonthlyBucket>;
  hourlyMap: Record<number, HourlyBucket>;
  maxStreak: number;
}

export interface YearTrackStats {
  trackUri: string;
  trackName: string;
  artistName: string;
  albumName: string;
  timesListened: number;
  totalTimeMs: number;
  firstListened: string;
  estimatedDurationMs: number;
}

export interface ArtistStats {
  name: string;
  totalTimeMs: number;
  timesListened: number;
  uniqueTracks: number;
  topTrackUri: string | null;
  years: Record<string, YearSummaryBucket>;
}

export interface YearArtistStats {
  name: string;
  totalTimeMs: number;
  timesListened: number;
  uniqueTracks: number;
  topTrackUri: string | null;
}

export interface AlbumStats {
  name: string;
  artistName: string;
  totalTimeMs: number;
  timesListened: number;
  uniqueTracks: number;
  trackUris: string[];
  topTrackUri: string | null;
  years: Record<string, YearSummaryBucket>;
}

export interface YearData {
  totalTracksListened: number;
  uniqueTracksListened: number;
  totalTimeMs: number;
  totalArtists: number;
  activeDays: number;
  peakHour: number;
  peakMonthKey: string | null;
  listeningArchetype: ListeningArchetype;
  tracks: YearTrackStats[];
  artists: YearArtistStats[];
  monthly: Record<string, MonthlyBucket>;
  hourly: Record<number, HourlyBucket>;
}

export interface PeakWindowRecord {
  track: TrackStats | null;
  count: number;
  start: number | null;
  end: number | null;
}

export interface StreakRecord {
  track: TrackStats | null;
  count: number;
  start: string | null;
  end: string | null;
}

export interface DailyStreakRecord {
  days: number;
  start: string | null;
  end: string | null;
}

export interface AccountRecords {
  allTime: TrackStats | null;
  lastYear: {
    track: YearTrackStats | null;
    year: string | null;
  };
  streak: StreakRecord;
  peak1Day: PeakWindowRecord;
  peak7Days: PeakWindowRecord;
  peak30Days: PeakWindowRecord;
  peak365Days: PeakWindowRecord;
  dailyStreak: DailyStreakRecord;
}

export interface GlobalStats {
  totalTracksListened: number;
  uniqueTracksListened: number;
  totalTimeMs: number;
  totalArtists: number;
  activeDays: number;
  peakHour: number;
  peakMonthKey: string | null;
  listeningArchetype: ListeningArchetype;
  lastUpdateTs: string;
  earliestTs: string;
  totalSpanMs: number;
}

export interface ProcessedData {
  global: GlobalStats;
  tracks: TrackStats[];
  trackMap: Record<string, TrackStats>;
  years: Record<string, YearData>;
  artists: ArtistStats[];
  albums: AlbumStats[];
  monthly: Record<string, MonthlyBucket>;
  hourly: Record<number, HourlyBucket>;
  allStreamTimestamps: number[];
  records: AccountRecords;
}
