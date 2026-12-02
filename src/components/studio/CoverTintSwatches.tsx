import { Plus } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { StudioConfig } from '../../types/studio';

interface CoverTintSwatchesProps {
  colors: string[];
  config: StudioConfig;
  onChange: (patch: Partial<StudioConfig>) => void;
  compact?: boolean;
}

export function CoverTintSwatches({
  colors,
  config,
  onChange,
  compact = false,
}: CoverTintSwatchesProps) {
  const { t } = useI18n();
  const palette = colors.length > 0 ? colors : ['#1DB954'];
  const customValue =
    config.customTintColor ?? palette[config.coverTintIndex] ?? palette[0] ?? '#1DB954';
  const swatchSize = compact ? 'h-7 w-7' : 'h-8 w-8';

  return (
    <div>
      <div className="mb-1.5 text-[11px] font-bold tracking-wider text-white/55 uppercase">
        {t('studioCoverColorsLabel')}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {palette.map((hex, idx) => {
          const isSelected = !config.customTintColor && config.coverTintIndex === idx;
          return (
            <button
              key={`${hex}-${idx}`}
              type="button"
              onClick={() => onChange({ coverTintIndex: idx, customTintColor: null })}
              aria-label={`${t('studioCoverColorsLabel')} ${idx + 1}`}
              aria-pressed={isSelected}
              style={{ backgroundColor: hex }}
              className={`${swatchSize} cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                isSelected
                  ? 'scale-105 border-white ring-2 ring-white ring-offset-2 ring-offset-bg-secondary'
                  : 'border-white/25'
              }`}
            />
          );
        })}

        <label
          title={t('studioCustomColor')}
          className={`relative flex ${swatchSize} cursor-pointer items-center justify-center overflow-hidden rounded-full border transition-transform hover:scale-110 ${
            config.customTintColor
              ? 'scale-105 border-white ring-2 ring-white ring-offset-2 ring-offset-bg-secondary'
              : 'border-dashed border-white/35 bg-bg-tertiary'
          }`}
          style={config.customTintColor ? { backgroundColor: config.customTintColor } : undefined}
        >
          <Plus
            className={`h-3.5 w-3.5 ${
              config.customTintColor ? 'text-black/80 drop-shadow' : 'text-white/75'
            }`}
            aria-hidden="true"
          />
          <input
            type="color"
            aria-label={t('studioCustomColor')}
            value={customValue}
            onChange={(e) => onChange({ customTintColor: e.target.value })}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
