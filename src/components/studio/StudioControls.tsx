import { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { ProcessedData } from '../../types/spotify';
import type {
  CardFormatId,
  CardTemplateId,
  CardThemeId,
  StudioConfig,
} from '../../types/studio';
import { formatNumber } from '../../utils/format';
import { BrandedSelect } from '../common/BrandedSelect';
import { CoverTintSwatches } from './CoverTintSwatches';

interface StudioControlsProps {
  data: ProcessedData;
  config: StudioConfig;
  coverPalette: string[];
  onChange: (patch: Partial<StudioConfig>) => void;
}

const TEMPLATES: Array<{
  id: CardTemplateId;
  emoji: string;
  titleKey:
    | 'templateRecap'
    | 'templateSpotlight'
    | 'templateRecords'
    | 'templateSong'
    | 'templateRhythm';
  descKey:
    | 'templateRecapDesc'
    | 'templateSpotlightDesc'
    | 'templateRecordsDesc'
    | 'templateSongDesc'
    | 'templateRhythmDesc';
}> = [
  { id: 'recap', emoji: '🏆', titleKey: 'templateRecap', descKey: 'templateRecapDesc' },
  { id: 'spotlight', emoji: '👑', titleKey: 'templateSpotlight', descKey: 'templateSpotlightDesc' },
  { id: 'records', emoji: '⚡', titleKey: 'templateRecords', descKey: 'templateRecordsDesc' },
  { id: 'song', emoji: '💿', titleKey: 'templateSong', descKey: 'templateSongDesc' },
  { id: 'rhythm', emoji: '🕐', titleKey: 'templateRhythm', descKey: 'templateRhythmDesc' },
];

const FORMATS: Array<{
  id: CardFormatId;
  labelKey: 'formatStory' | 'formatPortrait' | 'formatSquare';
  dimsKey: 'formatStoryDims' | 'formatPortraitDims' | 'formatSquareDims';
}> = [
  { id: 'story', labelKey: 'formatStory', dimsKey: 'formatStoryDims' },
  { id: 'portrait', labelKey: 'formatPortrait', dimsKey: 'formatPortraitDims' },
  { id: 'square', labelKey: 'formatSquare', dimsKey: 'formatSquareDims' },
];

const THEMES: Array<{
  id: CardThemeId;
  labelKey: 'themeClassic' | 'themeEmerald' | 'themeDynamic' | 'themeMinimal';
  swatchClass: string;
}> = [
  { id: 'classic', labelKey: 'themeClassic', swatchClass: 'bg-gradient-to-br from-[#121212] to-[#1DB954]' },
  { id: 'emerald', labelKey: 'themeEmerald', swatchClass: 'bg-gradient-to-br from-[#091c11] to-[#1ED760]' },
  { id: 'dynamic', labelKey: 'themeDynamic', swatchClass: 'bg-gradient-to-br from-amber-500 via-rose-500 to-indigo-500' },
  { id: 'minimal', labelKey: 'themeMinimal', swatchClass: 'bg-gradient-to-br from-[#0a0a0a] to-white/70' },
];

export function StudioControls({
  data,
  config,
  coverPalette,
  onChange,
}: StudioControlsProps) {
  const { t } = useI18n();
  const periodSelectId = useId();
  const [songSearch, setSongSearch] = useState('');

  const availableYears = useMemo(
    () => Object.keys(data.years).sort((a, b) => Number(b) - Number(a)),
    [data.years]
  );

  const matchingSongs = useMemo(() => {
    const q = songSearch.trim().toLowerCase();
    const pool = q
      ? data.tracks.filter(
          (tr) =>
            tr.trackName.toLowerCase().includes(q) ||
            tr.artistName.toLowerCase().includes(q)
        )
      : data.tracks;
    return pool.slice(0, 8);
  }, [songSearch, data.tracks]);

  const activeSong =
    (config.selectedSongUri ? data.trackMap[config.selectedSongUri] : undefined) ?? data.tracks[0];

  const showPeriod =
    config.template === 'recap' ||
    config.template === 'spotlight' ||
    config.template === 'rhythm';

  const showMetric = config.template === 'recap' || config.template === 'spotlight';

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.08] bg-bg-secondary p-5 sm:p-6">
      {/* 1. Template Selection */}
      <div>
        <div className="mb-2.5 text-xs font-bold tracking-wider text-white/60 uppercase">
          {t('studioTemplateLabel')}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {TEMPLATES.map((tpl) => {
            const active = config.template === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChange({ template: tpl.id })}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-accent bg-accent/15 shadow-[0_0_20px_rgba(29,185,84,0.12)]'
                    : 'border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]'
                }`}
              >
                <span className="text-lg leading-none" aria-hidden="true">
                  {tpl.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-bold ${active ? 'text-accent' : 'text-white'}`}>
                    {t(tpl.titleKey)}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-white/55">
                    {t(tpl.descKey)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Dimensions / Aspect Ratio */}
      <div>
        <div className="mb-2.5 text-xs font-bold tracking-wider text-white/60 uppercase">
          {t('studioFormatLabel')}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {FORMATS.map((fmt) => {
            const active = config.format === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onChange({ format: fmt.id })}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center transition ${
                  active
                    ? 'border-accent bg-accent text-bg-primary'
                    : 'border-white/10 bg-bg-tertiary text-white/80 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="text-xs font-extrabold">{t(fmt.labelKey)}</div>
                <div
                  className={`mt-0.5 text-[10px] font-medium tabular-nums ${
                    active ? 'text-bg-primary/80' : 'text-white/45'
                  }`}
                >
                  {t(fmt.dimsKey)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Theme */}
      <div>
        <div className="mb-2.5 text-xs font-bold tracking-wider text-white/60 uppercase">
          {t('studioThemeLabel')}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((thm) => {
            const active = config.theme === thm.id;
            return (
              <button
                key={thm.id}
                type="button"
                onClick={() => onChange({ theme: thm.id })}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-accent bg-accent/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-white/75 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className={`h-4 w-4 shrink-0 rounded-full border border-white/25 ${thm.swatchClass}`} />
                <span className="truncate text-xs font-bold">{t(thm.labelKey)}</span>
              </button>
            );
          })}
        </div>
        {config.theme === 'dynamic' && (
          <div className="mt-3">
            <CoverTintSwatches colors={coverPalette} config={config} onChange={onChange} />
          </div>
        )}
      </div>

      {/* 4. Conditional Contextual Controls */}
      <div className="flex flex-col gap-4 border-t border-white/[0.08] pt-4">
        {showPeriod && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={periodSelectId}
              className="text-xs font-bold tracking-wider text-white/60 uppercase"
            >
              {t('studioPeriodLabel')}
            </label>
            <BrandedSelect
              id={periodSelectId}
              value={config.year}
              onChange={(e) => onChange({ year: e.target.value })}
            >
              <option value="all">{t('recapAllYears')}</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </BrandedSelect>
          </div>
        )}

        {config.template === 'spotlight' && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-white/60 uppercase">
              {t('studioSpotlightLabel')}
            </span>
            <div className="flex gap-1 rounded-full bg-bg-tertiary p-1">
              {(
                [
                  { id: 'track', label: t('spotlightTrack') },
                  { id: 'artist', label: t('spotlightArtist') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ spotlightMode: opt.id })}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                    config.spotlightMode === opt.id
                      ? 'bg-accent text-bg-primary'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {showMetric && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-white/60 uppercase">
              {t('studioMetricLabel')}
            </span>
            <div className="flex gap-1 rounded-full bg-bg-tertiary p-1">
              {(
                [
                  { id: 'plays', label: t('metricPlays') },
                  { id: 'minutes', label: t('metricMinutes') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ metric: opt.id })}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                    config.metric === opt.id
                      ? 'bg-accent text-bg-primary'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.template === 'song' && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold tracking-wider text-white/60 uppercase">
              {t('studioSongLabel')}
            </span>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/45" />
              <input
                type="text"
                value={songSearch}
                onChange={(e) => setSongSearch(e.target.value)}
                placeholder={activeSong ? `${activeSong.trackName} — ${activeSong.artistName}` : t('searchSongPlaceholder')}
                className="w-full rounded-lg border border-white/10 bg-bg-tertiary py-2 pr-3 pl-8 text-xs text-white outline-none placeholder:text-white/55 focus:border-accent"
              />
            </div>
            <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-lg border border-white/[0.06] bg-bg-primary/50 p-1">
              {matchingSongs.map((track) => {
                const isSelected = activeSong?.trackUri === track.trackUri;
                return (
                  <button
                    key={track.trackUri}
                    type="button"
                    onClick={() => onChange({ selectedSongUri: track.trackUri })}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                      isSelected
                        ? 'bg-accent/20 text-accent'
                        : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="truncate font-semibold">
                      {track.trackName} · <span className="font-normal opacity-75">{track.artistName}</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-bold tabular-nums opacity-80">
                      {formatNumber(track.timesListened)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Toggles */}
        <div className="flex flex-col gap-2 pt-1">
          <div className="text-xs font-bold tracking-wider text-white/60 uppercase">
            {t('studioOptionsLabel')}
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-white/75 select-none">
            <input
              type="checkbox"
              checked={config.showUserName}
              onChange={(e) => onChange({ showUserName: e.target.checked })}
              className="h-4 w-4 rounded accent-accent"
            />
            <span>{t('studioShowName')}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-white/75 select-none">
            <input
              type="checkbox"
              checked={config.showWatermark}
              onChange={(e) => onChange({ showWatermark: e.target.checked })}
              className="h-4 w-4 rounded accent-accent"
            />
            <span>{t('studioShowWatermark')}</span>
          </label>
        </div>
      </div>
    </div>
  );
}
