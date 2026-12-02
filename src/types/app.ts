export type Language = 'en' | 'it';

export type ViewMode = 'total' | 'byYear' | 'recap' | 'stats' | 'search' | 'studio';

export type SortColumn =
  | 'title'
  | 'timesListened'
  | 'album'
  | 'firstListened'
  | 'duration'
  | 'totalTime';

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  column: SortColumn;
  direction: SortDirection;
}

export type TimeScaleId =
  | '1d'
  | '1w'
  | '2w'
  | '1m'
  | '3m'
  | '6m'
  | '1y'
  | '3y'
  | '6y'
  | '12y'
  | 'all';

export type SearchFilter = 'all' | 'songs' | 'artists';

export interface SavedSessionMeta {
  id: string;
  userName: string;
  fileLabel: string;
  savedAt: number;
  lastUpdateTs?: string;
  totalTracksListened: number;
  uniqueTracksListened: number;
  totalTimeMs: number;
  yearRange: string;
}

export interface WorkerProgress {
  phase: 'reading' | 'extracting' | 'parsing' | 'aggregating';
  percent: number;
  currentFile?: string;
  processedFiles?: number;
  totalFiles?: number;
  streamsFound?: number;
}

export type HistoryErrorCode =
  | 'invalidJson'
  | 'emptyFile'
  | 'invalidZip'
  | 'noStreamsInZip'
  | 'workerFailed';
