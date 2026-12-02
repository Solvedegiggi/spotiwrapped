import type { CardFormatId, CardThemeId } from '../types/studio';

export interface CanvasDimensions {
  width: number;
  height: number;
}

export const FORMAT_DIMENSIONS: Record<CardFormatId, CanvasDimensions> = {
  story: { width: 1080, height: 1920 },
  portrait: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
};

export interface ThemePalette {
  id: CardThemeId;
  bgBase: string;
  bgSecondary: string;
  cardFill: string;
  cardStrongFill: string;
  cardBorder: string;
  accent: string;
  accentSecondary: string;
  glowPrimary: string;
  glowSecondary: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  pillTextOnAccent: string;
}

export function withAlpha(color: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, alpha));
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${clamped})`;
    }
  }
  const hslMatch = /^hsl\(([^)]+)\)$/i.exec(color);
  if (hslMatch) {
    return `hsla(${hslMatch[1]}, ${clamped})`;
  }
  return color;
}

export function getThemePalette(themeId: CardThemeId, dynamicAccent?: string): ThemePalette {
  switch (themeId) {
    case 'emerald':
      return {
        id: 'emerald',
        bgBase: '#09110c',
        bgSecondary: '#0f1c14',
        cardFill: 'rgba(255, 255, 255, 0.055)',
        cardStrongFill: 'rgba(29, 185, 84, 0.12)',
        cardBorder: 'rgba(30, 215, 96, 0.2)',
        accent: '#1ED760',
        accentSecondary: '#15c44b',
        glowPrimary: 'rgba(29, 185, 84, 0.34)',
        glowSecondary: 'rgba(16, 185, 129, 0.18)',
        textPrimary: '#FFFFFF',
        textSecondary: '#C8D6CE',
        textMuted: '#7E9688',
        pillTextOnAccent: '#08140C',
      };

    case 'dynamic': {
      const accent = dynamicAccent || '#1DB954';
      return {
        id: 'dynamic',
        bgBase: '#0f1012',
        bgSecondary: '#17181c',
        cardFill: 'rgba(255, 255, 255, 0.055)',
        cardStrongFill: withAlpha(accent, 0.14),
        cardBorder: withAlpha(accent, 0.25),
        accent,
        accentSecondary: withAlpha(accent, 0.72),
        glowPrimary: withAlpha(accent, 0.34),
        glowSecondary: withAlpha(accent, 0.16),
        textPrimary: '#FFFFFF',
        textSecondary: '#C6C8CE',
        textMuted: '#888B94',
        pillTextOnAccent: '#0B0B0D',
      };
    }

    case 'minimal':
      return {
        id: 'minimal',
        bgBase: '#0A0A0A',
        bgSecondary: '#131313',
        cardFill: 'rgba(255, 255, 255, 0.035)',
        cardStrongFill: 'rgba(255, 255, 255, 0.065)',
        cardBorder: 'rgba(255, 255, 255, 0.1)',
        accent: '#1DB954',
        accentSecondary: '#FFFFFF',
        glowPrimary: 'rgba(255, 255, 255, 0.06)',
        glowSecondary: 'rgba(29, 185, 84, 0.1)',
        textPrimary: '#FFFFFF',
        textSecondary: '#B8B8B8',
        textMuted: '#6E6E6E',
        pillTextOnAccent: '#090909',
      };

    case 'classic':
    default:
      return {
        id: 'classic',
        bgBase: '#121212',
        bgSecondary: '#181818',
        cardFill: 'rgba(255, 255, 255, 0.045)',
        cardStrongFill: 'rgba(24, 24, 24, 0.94)',
        cardBorder: 'rgba(255, 255, 255, 0.09)',
        accent: '#1DB954',
        accentSecondary: '#1ED760',
        glowPrimary: 'rgba(29, 185, 84, 0.22)',
        glowSecondary: 'rgba(29, 185, 84, 0.11)',
        textPrimary: '#FFFFFF',
        textSecondary: '#B3B3B3',
        textMuted: '#787878',
        pillTextOnAccent: '#121212',
      };
  }
}
