import type { SortColumn, SortDirection } from '../types/app';
import type { TrackStats, YearTrackStats } from '../types/spotify';

const textCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function sortTracks<T extends TrackStats | YearTrackStats>(
  tracks: readonly T[],
  column: SortColumn,
  direction: SortDirection
): T[] {
  const dir = direction === 'asc' ? 1 : -1;

  return tracks.toSorted((a, b) => {
    switch (column) {
      case 'title':
        return dir * textCollator.compare(a.trackName || '', b.trackName || '');
      case 'timesListened':
        return (a.timesListened - b.timesListened) * dir;
      case 'album':
        return dir * textCollator.compare(a.albumName || '', b.albumName || '');
      case 'firstListened':
        return (new Date(a.firstListened).getTime() - new Date(b.firstListened).getTime()) * dir;
      case 'duration':
        return (a.estimatedDurationMs - b.estimatedDurationMs) * dir;
      case 'totalTime':
        return (a.totalTimeMs - b.totalTimeMs) * dir;
      default:
        return 0;
    }
  });
}
