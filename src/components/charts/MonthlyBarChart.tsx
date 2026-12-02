import { useId } from 'react';
import { useI18n } from '../../i18n/useI18n';
import type { MonthlyBucket } from '../../types/spotify';
import { formatNumber } from '../../utils/format';
import { BrandedSelect } from '../common/BrandedSelect';

interface MonthlyBarChartProps {
  monthlyData: Record<string, MonthlyBucket>;
  selectedYear: string;
  availableYears: string[];
  onYearChange: (year: string) => void;
  titleText?: string;
  titleEmoji?: string;
}

export function MonthlyBarChart({
  monthlyData,
  selectedYear,
  availableYears,
  onYearChange,
  titleText,
  titleEmoji = '📅',
}: MonthlyBarChartProps) {
  const { t } = useI18n();
  const selectId = useId();
  const monthNames = t('monthNames');

  const monthValues = monthNames.map((name, idx) => {
    const m = idx + 1;
    let count = 0;
    if (selectedYear === 'all') {
      for (const [key, val] of Object.entries(monthlyData)) {
        const parts = key.split('-');
        if (parts.length === 2 && Number.parseInt(parts[1], 10) === m) {
          count += val.count || 0;
        }
      }
    } else {
      const key = `${selectedYear}-${m.toString().padStart(2, '0')}`;
      count = monthlyData[key]?.count ?? 0;
    }
    return { monthName: name, count };
  });

  const maxCount = Math.max(...monthValues.map((m) => m.count), 0);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-bg-secondary p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <span aria-hidden="true">{titleEmoji}</span>
          <span>{titleText ?? t('recapMonthlyActivity')}</span>
        </h3>
        <BrandedSelect
          id={selectId}
          aria-label={t('recapSelectYear')}
          value={selectedYear}
          onChange={(e) => onYearChange(e.target.value)}
        >
          <option value="all">{t('recapAllYears')}</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </BrandedSelect>
      </div>

      <div className="flex h-[195px] items-stretch gap-3">
        <div className="flex h-[160px] min-w-[44px] flex-col justify-between py-2.5 text-right text-[0.68rem] font-semibold text-white/50 tabular-nums select-none">
          <span>{formatNumber(maxCount)}</span>
          <span>{formatNumber(Math.round(maxCount / 2))}</span>
          <span>0</span>
        </div>

        <div className="flex h-full min-w-0 flex-1 items-end gap-1 pt-2">
          {monthValues.map((m) => {
            const pct = maxCount > 0 ? (m.count / maxCount) * 100 : 0;
            return (
              <div
                key={m.monthName}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                <div className="flex h-[160px] w-full items-end justify-center">
                  <div
                    style={{ height: `${Math.max(pct, 1.5)}%` }}
                    className="group relative w-full max-w-[38px] min-h-[2px] rounded-t bg-gradient-to-b from-accent to-accent/35 transition-all hover:brightness-125"
                  >
                    <div className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-10 -translate-x-1/2 rounded bg-bg-tertiary px-2 py-1 text-[0.7rem] font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                      {m.monthName}: {formatNumber(m.count)} {t('recapPlays')}
                    </div>
                  </div>
                </div>
                <span className="text-[0.65rem] font-medium text-white/45">{m.monthName}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
