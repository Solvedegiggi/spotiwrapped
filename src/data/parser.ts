import type { NormalizedStream, RawBasicStream, RawExtendedStream } from '../types/spotify';

export function parseJsonText(rawText: string): unknown[] | null {
  let text = rawText;
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }
  text = text.trim();
  if (!text) return null;

  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      for (const value of Object.values(record)) {
        if (Array.isArray(value)) {
          return value;
        }
      }
    }
    return null;
  } catch {
    // Fallback: extract individual {...} objects one by one for corrupted/concatenated exports
    const extracted: unknown[] = [];
    let depth = 0;
    let start = -1;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '{') {
        if (depth === 0) start = i;
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0 && start >= 0) {
          try {
            extracted.push(JSON.parse(text.substring(start, i + 1)));
          } catch {
            // Skip malformed object
          }
          start = -1;
        }
      } else if (ch === '"') {
        i++;
        while (i < text.length) {
          if (text[i] === '\\') {
            i++;
          } else if (text[i] === '"') {
            break;
          }
          i++;
        }
      }
    }

    return extracted.length > 0 ? extracted : null;
  }
}

export function normalizeStream(raw: unknown): NormalizedStream | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<RawExtendedStream & RawBasicStream>;

  if (typeof s.ts === 'string' && typeof s.ms_played === 'number') {
    return {
      ts: s.ts,
      ms_played: s.ms_played,
      trackName: s.master_metadata_track_name || null,
      artistName: s.master_metadata_album_artist_name || 'Unknown',
      albumName: s.master_metadata_album_album_name || '',
      trackUri: s.spotify_track_uri || null,
    };
  }

  if (typeof s.endTime === 'string' && typeof s.msPlayed === 'number') {
    return {
      ts: `${s.endTime.replace(' ', 'T')}:00Z`,
      ms_played: s.msPlayed,
      trackName: s.trackName || null,
      artistName: s.artistName || 'Unknown',
      albumName: '',
      trackUri: null,
    };
  }

  return null;
}
