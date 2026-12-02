import type { TrackStats, YearTrackStats } from '../types/spotify';

export function formatMinutes(ms: number): string {
  return Math.round(ms / 60000).toLocaleString();
}

export function formatHours(ms: number): string {
  return Math.round(ms / 3600000).toLocaleString();
}

export function formatDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function formatDate(input: string | number | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  const day = d.getDate().toString().padStart(2, '0');
  const month = (d.getMonth() + 1).toString().padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatRecordDateRange(
  start: string | number | null | undefined,
  end: string | number | null | undefined
): string {
  if (!start) return '';
  const sStr = formatDate(start);
  if (!end) return sStr;
  const eStr = formatDate(end);
  return sStr && eStr && sStr !== eStr ? `${sStr} - ${eStr}` : sStr;
}

export function formatNumber(n: number): string {
  return n.toLocaleString();
}

export function getTrackId(uri: string | null | undefined): string | null {
  if (!uri || uri.startsWith('local:')) return null;
  const parts = uri.split(':');
  return parts[parts.length - 1] ?? null;
}

export function generateGradientColors(str: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 40) % 360;
  return [`hsl(${h1}, 55%, 35%)`, `hsl(${h2}, 60%, 25%)`];
}

export function generateGradient(str: string): string {
  const [c1, c2] = generateGradientColors(str);
  return `linear-gradient(135deg, ${c1}, ${c2})`;
}

export function getInitials(trackName: string | null, artistName: string | null): string {
  const tChar = (trackName || '?')[0] ?? '?';
  const aChar = (artistName || '?')[0] ?? '?';
  return (tChar + aChar).toUpperCase();
}

export function getSpotifyTrackUrl(
  track: Pick<TrackStats | YearTrackStats, 'trackName' | 'artistName'>
): string {
  return `https://open.spotify.com/search/${encodeURIComponent(
    `${track.trackName || ''} ${track.artistName || ''}`.trim()
  )}`;
}

export function getSpotifyArtistUrl(artistName: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(artistName)}`;
}

export function getSpotifyAlbumUrl(albumName: string, artistName: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${albumName} ${artistName}`.trim())}`;
}
