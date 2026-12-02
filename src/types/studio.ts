export type CardTemplateId = 'recap' | 'spotlight' | 'records' | 'song' | 'rhythm';

export type CardFormatId = 'story' | 'portrait' | 'square';

export type CardThemeId = 'classic' | 'emerald' | 'dynamic' | 'minimal';

export type MetricMode = 'plays' | 'minutes';

export type SpotlightMode = 'track' | 'artist';

export interface StudioConfig {
  template: CardTemplateId;
  format: CardFormatId;
  theme: CardThemeId;
  coverTintIndex: number;
  customTintColor: string | null;
  year: string; // 'all' or year string e.g. '2026'
  metric: MetricMode;
  spotlightMode: SpotlightMode;
  selectedSongUri: string | null;
  showUserName: boolean;
  showWatermark: boolean;
}
