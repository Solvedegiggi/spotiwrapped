import { useI18n } from '../../i18n/useI18n';
import type { HourlyBucket } from '../../types/spotify';
import { formatNumber } from '../../utils/format';

interface HourlyBarChartProps {
  hourlyData: Record<number, HourlyBucket>;
  titleText?: string;
  titleEmoji?: string;
}

export function HourlyBarChart({
  hourlyData,
  titleText,
  titleEmoji = '🕐',
}: HourlyBarChartProps) {
  const { t } = useI18n();

  const hours = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    count: hourlyData[h]?.count ?? 0,
  }));

  const maxCount = Math.max(...hours.map((h) => h.count), 0);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-bg-secondary p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <span aria-hidden="true">{titleEmoji}</span>
          <span>{titleText ?? t('recapHourlyActivity')}</span>
        </h3>
      </div>

      <div className="flex h-[195px] items-stretch gap-3">
        <div className="flex h-[160px] min-w-[44px] flex-col justify-between py-2.5 text-right text-[0.68rem] font-semibold text-white/50 tabular-nums select-none">
          <span>{formatNumber(maxCount)}</span>
          <span>{formatNumber(Math.round(maxCount / 2))}</span>
          <span>0</span>
        </div>

        <div className="flex h-full min-w-0 flex-1 items-end gap-[3px] pt-2">
          {hours.map((h) => {
            const pct = maxCount > 0 ? (h.count / maxCount) * 100 : 0;
            return (
              <div
                key={h.hour}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                <div className="flex h-[160px] w-full items-end justify-center">
                  <div
                    style={{ height: `${Math.max(pct, 1.5)}%` }}
                    className="group relative w-full max-w-[32px] min-h-[2px] rounded-t bg-gradient-to-b from-accent to-accent/35 transition-all hover:brightness-125"
                  >
                    <div className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-10 -translate-x-1/2 rounded bg-bg-tertiary px-2 py-1 text-[0.7rem] font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                      {h.hour.toString().padStart(2, '0')}:00 · {formatNumber(h.count)}{' '}
                      {t('recapPlays')}
                    </div>
                  </div>
                </div>
                <span className="text-[0.62rem] font-medium text-white/45 tabular-nums">
                  {h.hour.toString().padStart(2, '0')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
