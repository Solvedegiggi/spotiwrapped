import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/useI18n';
import type { TimeScaleId } from '../../types/app';
import type { GlobalStats } from '../../types/spotify';
import { formatDate, formatNumber } from '../../utils/format';

interface ScaleConfig {
  id: TimeScaleId;
  labelKey:
    | 'scale1Day'
    | 'scale1Week'
    | 'scale2Weeks'
    | 'scale1Month'
    | 'scale3Months'
    | 'scale6Months'
    | 'scale1Year'
    | 'scale3Years'
    | 'scale6Years'
    | 'scale12Years'
    | 'scaleAllTime';
  windowMs: number;
  stepMs: number | null;
  numBuckets: number;
}

const TIME_SCALE_CONFIGS: Record<TimeScaleId, ScaleConfig> = {
  '1d': { id: '1d', labelKey: 'scale1Day', windowMs: 24 * 3600 * 1000, stepMs: 3600 * 1000, numBuckets: 24 },
  '1w': { id: '1w', labelKey: 'scale1Week', windowMs: 7 * 24 * 3600 * 1000, stepMs: 6 * 3600 * 1000, numBuckets: 28 },
  '2w': { id: '2w', labelKey: 'scale2Weeks', windowMs: 14 * 24 * 3600 * 1000, stepMs: 12 * 3600 * 1000, numBuckets: 28 },
  '1m': { id: '1m', labelKey: 'scale1Month', windowMs: 30 * 24 * 3600 * 1000, stepMs: 24 * 3600 * 1000, numBuckets: 30 },
  '3m': { id: '3m', labelKey: 'scale3Months', windowMs: 90 * 24 * 3600 * 1000, stepMs: 3 * 24 * 3600 * 1000, numBuckets: 30 },
  '6m': { id: '6m', labelKey: 'scale6Months', windowMs: 26 * 7 * 24 * 3600 * 1000, stepMs: 7 * 24 * 3600 * 1000, numBuckets: 26 },
  '1y': { id: '1y', labelKey: 'scale1Year', windowMs: 26 * 14 * 24 * 3600 * 1000, stepMs: 14 * 24 * 3600 * 1000, numBuckets: 26 },
  '3y': { id: '3y', labelKey: 'scale3Years', windowMs: 36 * 30 * 24 * 3600 * 1000, stepMs: 30 * 24 * 3600 * 1000, numBuckets: 36 },
  '6y': { id: '6y', labelKey: 'scale6Years', windowMs: 36 * 60 * 24 * 3600 * 1000, stepMs: 60 * 24 * 3600 * 1000, numBuckets: 36 },
  '12y': { id: '12y', labelKey: 'scale12Years', windowMs: 36 * 120 * 24 * 3600 * 1000, stepMs: 120 * 24 * 3600 * 1000, numBuckets: 36 },
  all: { id: 'all', labelKey: 'scaleAllTime', windowMs: Infinity, stepMs: null, numBuckets: 36 },
};

const SCALE_ORDER: TimeScaleId[] = ['1d', '1w', '2w', '1m', '3m', '6m', '1y', '3y', '6y', '12y', 'all'];

function getClosestScaleConfig(spanMs: number): ScaleConfig {
  const candidates: TimeScaleId[] = ['1d', '1w', '2w', '1m', '3m', '6m', '1y', '3y', '6y', '12y'];
  let closest = TIME_SCALE_CONFIGS[candidates[0]];
  let minDiff = Math.abs(spanMs - closest.windowMs);

  for (let i = 1; i < candidates.length; i++) {
    const cfg = TIME_SCALE_CONFIGS[candidates[i]];
    const diff = Math.abs(spanMs - cfg.windowMs);
    if (diff < minDiff) {
      minDiff = diff;
      closest = cfg;
    }
  }
  return closest;
}

function getNiceCeiling(n: number): number {
  if (n <= 3) return 3;
  if (n <= 5) return 5;
  if (n <= 10) return 10;
  const mag = Math.pow(10, Math.floor(Math.log10(n)));
  const norm = n / mag;
  let nice = 10.0;
  if (norm <= 1.2) nice = 1.2;
  else if (norm <= 1.5) nice = 1.5;
  else if (norm <= 2.0) nice = 2.0;
  else if (norm <= 2.5) nice = 2.5;
  else if (norm <= 3.0) nice = 3.0;
  else if (norm <= 4.0) nice = 4.0;
  else if (norm <= 5.0) nice = 5.0;
  else if (norm <= 6.0) nice = 6.0;
  else if (norm <= 8.0) nice = 8.0;
  return Math.ceil(nice * mag);
}

function formatXAxisLabel(scaleId: TimeScaleId, d: Date, monthNames: readonly string[]): string {
  if (scaleId === '1d') {
    return `${d.getHours().toString().padStart(2, '0')}:00`;
  }
  if (scaleId === '1w' || scaleId === '2w' || scaleId === '1m' || scaleId === '3m') {
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}`;
  }
  return `${monthNames[d.getMonth()]} '${d.getFullYear().toString().slice(-2)}`;
}

function formatTooltipRange(
  scaleId: TimeScaleId,
  d: Date,
  nextD: Date,
  monthNames: readonly string[]
): string {
  if (scaleId === '1d' || scaleId === '1w') {
    return `${formatDate(d)} ${d.getHours().toString().padStart(2, '0')}:00 - ${nextD.getHours().toString().padStart(2, '0')}:00`;
  }
  if (scaleId === '2w') {
    return `${formatDate(d)} ${d.getHours() < 12 ? '00:00 - 12:00' : '12:00 - 24:00'}`;
  }
  if (scaleId === '1m') {
    return formatDate(d);
  }
  if (scaleId === '3m' || scaleId === '6m' || scaleId === '1y') {
    return `${formatDate(d)} – ${formatDate(nextD)}`;
  }
  if (scaleId === '3y') {
    return `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  }
  return `${monthNames[d.getMonth()]} ${d.getFullYear()} – ${monthNames[nextD.getMonth()]} ${nextD.getFullYear()}`;
}

export type TargetTimeValue = number | 'START' | null;

interface InteractiveTimelineChartProps {
  timestamps: number[];
  globalStats: GlobalStats;
  currentScale: TimeScaleId;
  onScaleChange: (scale: TimeScaleId) => void;
  targetTimeMs: TargetTimeValue;
  onTimeChange: (target: TargetTimeValue) => void;
  titleText: string;
  titleEmoji?: string;
  isSongSpecific?: boolean;
}

export function InteractiveTimelineChart({
  timestamps,
  globalStats,
  currentScale,
  onScaleChange,
  targetTimeMs,
  onTimeChange,
  titleText,
  titleEmoji = '📈',
  isSongSpecific = false,
}: InteractiveTimelineChartProps) {
  const { t } = useI18n();
  const monthNames = t('monthNames');
  const rawUid = useId().replace(/:/g, '');
  const clipId = `clip_${rawUid}`;
  const gradId = `grad_${rawUid}`;

  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [hoverInfo, setHoverInfo] = useState<{
    leftPx: number;
    topPx: number;
    frac: number;
    dateLabel: string;
    count: number;
  } | null>(null);

  const computed = useMemo(() => {
    let startMs: number;
    let endMs: number;
    let totalSpanMs: number;

    if (isSongSpecific && timestamps.length > 0) {
      startMs = timestamps[0];
      const globalEnd = globalStats.lastUpdateTs
        ? new Date(globalStats.lastUpdateTs).getTime()
        : timestamps[timestamps.length - 1];
      endMs = Math.max(globalEnd, timestamps[timestamps.length - 1]);
      if (endMs <= startMs) endMs = startMs + 24 * 3600 * 1000;
      totalSpanMs = Math.max(endMs - startMs, 24 * 3600 * 1000);
    } else {
      startMs = globalStats.earliestTs
        ? new Date(globalStats.earliestTs).getTime()
        : Date.now() - 365 * 24 * 3600 * 1000;
      endMs = globalStats.lastUpdateTs ? new Date(globalStats.lastUpdateTs).getTime() : Date.now();
      totalSpanMs = globalStats.totalSpanMs || Math.max(endMs - startMs, 24 * 3600 * 1000);
    }

    const availableScales = SCALE_ORDER.filter((key) => {
      if (key === 'all') return true;
      return TIME_SCALE_CONFIGS[key].windowMs <= totalSpanMs;
    });

    const effectiveScale: TimeScaleId = availableScales.includes(currentScale)
      ? currentScale
      : 'all';

    const activeConfig =
      effectiveScale === 'all'
        ? getClosestScaleConfig(totalSpanMs)
        : TIME_SCALE_CONFIGS[effectiveScale];
    const stepMs = activeConfig.stepMs ?? 24 * 3600 * 1000;

    const baseDate = new Date(startMs);
    if (stepMs < 24 * 3600 * 1000) {
      baseDate.setMinutes(0, 0, 0);
    } else {
      baseDate.setHours(0, 0, 0, 0);
    }
    const baseTime = baseDate.getTime();

    const totalBuckets = Math.max(Math.ceil((endMs - baseTime) / stepMs) + 1, 1);
    const allCounts = new Uint32Array(totalBuckets);
    let maxCount = 0;

    for (let i = 0; i < timestamps.length; i++) {
      const b = Math.floor((timestamps[i] - baseTime) / stepMs);
      if (b >= 0 && b < totalBuckets) {
        allCounts[b]++;
        if (allCounts[b] > maxCount) maxCount = allCounts[b];
      }
    }

    const visibleBuckets =
      effectiveScale === 'all'
        ? totalBuckets
        : Math.min(activeConfig.numBuckets, totalBuckets);
    const isScrollable = effectiveScale !== 'all' && totalBuckets > visibleBuckets;
    const maxViewPos = Math.max(0, totalBuckets - visibleBuckets);

    return {
      startMs,
      totalSpanMs,
      availableScales,
      effectiveScale,
      activeConfig,
      stepMs,
      baseTime,
      totalBuckets,
      allCounts,
      visibleBuckets,
      isScrollable,
      maxViewPos,
      fixedMax: getNiceCeiling(maxCount),
    };
  }, [timestamps, globalStats, currentScale, isSongSpecific]);

  const computeInitialViewPos = useCallback(() => {
    const { maxViewPos, baseTime, stepMs, visibleBuckets } = computed;
    if (targetTimeMs === null) return maxViewPos;
    if (targetTimeMs === 'START') return 0;
    const targetK = (targetTimeMs - baseTime) / stepMs;
    return Math.max(0, Math.min(maxViewPos, targetK - visibleBuckets / 2));
  }, [computed, targetTimeMs]);

  const [viewPos, setViewPos] = useState<number>(computeInitialViewPos);

  useEffect(() => {
    setViewPos(computeInitialViewPos());
  }, [computeInitialViewPos]);

  // Sync scrollbar track width & position
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !computed.isScrollable) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll > 0 && computed.maxViewPos > 0) {
      scroller.scrollLeft = (viewPos / computed.maxViewPos) * maxScroll;
    }
  }, [viewPos, computed.isScrollable, computed.maxViewPos]);

  const notifyPosition = useCallback(
    (pos: number) => {
      if (!computed.isScrollable) return;
      if (computed.maxViewPos <= 0 || pos >= computed.maxViewPos - 0.5) {
        onTimeChange(null);
      } else if (pos <= 0.5) {
        onTimeChange('START');
      } else {
        const centerTime =
          computed.baseTime + (pos + computed.visibleBuckets / 2) * computed.stepMs;
        onTimeChange(centerTime);
      }
    },
    [computed, onTimeChange]
  );

  // Non-passive wheel panning on stage
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !computed.isScrollable) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const stepBuckets =
        Math.sign(delta) * Math.max(Math.round(computed.visibleBuckets * 0.15), 1);
      setViewPos((prev) => {
        const next = Math.max(0, Math.min(computed.maxViewPos, prev + stepBuckets));
        notifyPosition(next);
        return next;
      });
    };

    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleWheel);
  }, [computed.isScrollable, computed.visibleBuckets, computed.maxViewPos, notifyPosition]);

  // Drag-to-pan handling
  const dragState = useRef<{ active: boolean; startX: number; startPos: number }>({
    active: false,
    startX: 0,
    startPos: 0,
  });

  useEffect(() => {
    if (!computed.isScrollable) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragState.current.active) return;
      const dx = e.clientX - dragState.current.startX;
      const chartW = stageRef.current?.clientWidth || 800;
      const denom = computed.visibleBuckets > 1 ? computed.visibleBuckets - 1 : 1;
      const bucketsPerPx = denom / chartW;
      const next = Math.max(
        0,
        Math.min(computed.maxViewPos, dragState.current.startPos - dx * bucketsPerPx)
      );
      setViewPos(next);
      notifyPosition(next);
    };

    const handleMouseUp = () => {
      if (dragState.current.active) {
        dragState.current.active = false;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [computed.isScrollable, computed.visibleBuckets, computed.maxViewPos, notifyPosition]);

  const svgH = 160;
  const svgW = 800;
  const padTop = 15;
  const padBottom = 15;
  const plotH = svgH - padTop - padBottom;

  const { linePath, areaPath, xLabels } = useMemo(() => {
    const { totalBuckets, visibleBuckets, allCounts, fixedMax, baseTime, stepMs, activeConfig } =
      computed;
    const clampedPos = Math.max(0, Math.min(computed.maxViewPos, viewPos));
    const spacing = visibleBuckets > 1 ? svgW / (visibleBuckets - 1) : svgW;
    const startK = Math.max(0, Math.floor(clampedPos) - 1);
    const endK = Math.min(totalBuckets - 1, Math.ceil(clampedPos + visibleBuckets));

    const pts: Array<{ x: number; y: number }> = [];
    for (let k = startK; k <= endK; k++) {
      const x = (k - clampedPos) * spacing;
      const count = allCounts[k];
      const clamped = Math.min(count, fixedMax);
      const y = padTop + plotH - (clamped / fixedMax) * plotH;
      pts.push({ x, y });
    }

    let d = '';
    if (pts.length === 1) {
      d = `M 0 ${pts[0].y} L ${svgW} ${pts[0].y}`;
    } else if (pts.length > 1) {
      d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midX = (prev.x + curr.x) / 2;
        d += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
      }
    }

    const area =
      pts.length > 0
        ? `${d} L ${pts[pts.length - 1].x} ${svgH} L ${pts[0].x} ${svgH} Z`
        : '';

    const numLabels = Math.min(6, visibleBuckets);
    const denom = visibleBuckets > 1 ? visibleBuckets - 1 : 1;
    const labels: Array<{ pct: number; text: string }> = [];
    for (let i = 0; i < numLabels; i++) {
      const frac = numLabels > 1 ? i / (numLabels - 1) : 0.5;
      const k = Math.round(clampedPos + frac * denom);
      if (k >= 0 && k < totalBuckets) {
        labels.push({
          pct: frac * 100,
          text: formatXAxisLabel(activeConfig.id, new Date(baseTime + k * stepMs), monthNames),
        });
      }
    }

    return { linePath: d, areaPath: area, xLabels: labels };
  }, [computed, viewPos, plotH, monthNames]);

  const scrollbarWidthStyle = useMemo(() => {
    if (!computed.isScrollable) return '100%';
    const ratio = computed.totalBuckets / computed.visibleBuckets;
    const pct = Math.min(2500, Math.max(160, Math.round(ratio * 100)));
    return `${pct}%`;
  }, [computed]);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-bg-secondary p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <span aria-hidden="true">{titleEmoji}</span>
          <span>{titleText}</span>
        </h3>

        <div className="flex flex-wrap gap-1 rounded-full bg-bg-tertiary p-1">
          {computed.availableScales.map((scaleKey) => {
            const cfg = TIME_SCALE_CONFIGS[scaleKey];
            const active = scaleKey === computed.effectiveScale;
            return (
              <button
                key={scaleKey}
                type="button"
                onClick={() => {
                  if (scaleKey !== computed.effectiveScale) {
                    onScaleChange(scaleKey);
                  }
                }}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[0.72rem] font-semibold transition ${
                  active
                    ? 'bg-accent font-bold text-bg-primary'
                    : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {t(cfg.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative flex h-[195px] items-stretch gap-3">
        <div className="flex h-[160px] min-w-[44px] flex-col justify-between py-2.5 text-right text-[0.68rem] font-semibold text-white/50 tabular-nums select-none">
          <span>{formatNumber(computed.fixedMax)}</span>
          <span>{formatNumber(Math.round(computed.fixedMax * 0.66))}</span>
          <span>{formatNumber(Math.round(computed.fixedMax * 0.33))}</span>
          <span>0</span>
        </div>

        <div
          ref={stageRef}
          onMouseDown={(e) => {
            if (!computed.isScrollable) return;
            dragState.current = { active: true, startX: e.clientX, startPos: viewPos };
          }}
          onClick={(e) => {
            if (computed.isScrollable || !stageRef.current) return;
            const rect = stageRef.current.getBoundingClientRect();
            const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            if (frac >= 0.98) onTimeChange(null);
            else if (frac <= 0.02) onTimeChange('START');
            else onTimeChange(computed.startMs + frac * computed.totalSpanMs);
          }}
          onMouseMove={(e) => {
            if (!stageRef.current) return;
            const rect = stageRef.current.getBoundingClientRect();
            const mouseX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
            const frac = mouseX / rect.width;
            const denom = computed.visibleBuckets > 1 ? computed.visibleBuckets - 1 : 1;
            const targetK = Math.max(
              0,
              Math.min(computed.totalBuckets - 1, Math.round(viewPos + frac * denom))
            );
            const ptPixelX = ((targetK - viewPos) / denom) * rect.width;
            const count = computed.allCounts[targetK] ?? 0;
            const clamped = Math.min(count, computed.fixedMax);
            const ptPixelY = padTop + plotH - (clamped / computed.fixedMax) * plotH;
            const time = computed.baseTime + targetK * computed.stepMs;

            setHoverInfo({
              leftPx: ptPixelX,
              topPx: ptPixelY,
              frac,
              dateLabel: formatTooltipRange(
                computed.activeConfig.id,
                new Date(time),
                new Date(time + computed.stepMs),
                monthNames
              ),
              count,
            });
          }}
          onMouseLeave={() => setHoverInfo(null)}
          style={{ cursor: computed.isScrollable ? 'grab' : 'pointer' }}
          className="relative h-full min-w-0 flex-1 touch-pan-y select-none"
        >
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
            className="block h-[160px] w-full overflow-visible"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1DB954" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#1DB954" stopOpacity="0.0" />
              </linearGradient>
              <clipPath id={clipId}>
                <rect x="0" y="0" width={svgW} height={svgH} />
              </clipPath>
            </defs>
            <line x1="0" y1={padTop} x2={svgW} y2={padTop} className="chart-grid-line" />
            <line
              x1="0"
              y1={padTop + plotH * 0.33}
              x2={svgW}
              y2={padTop + plotH * 0.33}
              className="chart-grid-line"
            />
            <line
              x1="0"
              y1={padTop + plotH * 0.66}
              x2={svgW}
              y2={padTop + plotH * 0.66}
              className="chart-grid-line"
            />
            <line
              x1="0"
              y1={padTop + plotH}
              x2={svgW}
              y2={padTop + plotH}
              className="chart-grid-line"
            />
            <g clipPath={`url(#${clipId})`}>
              {areaPath && <path d={areaPath} className="chart-area" fill={`url(#${gradId})`} />}
              {linePath && <path d={linePath} className="chart-line" />}
            </g>
          </svg>

          {hoverInfo && (
            <>
              <div
                style={{ left: `${hoverInfo.leftPx}px` }}
                className="pointer-events-none absolute top-0 bottom-[22px] z-10 w-px bg-white/35"
              />
              <div
                style={{ left: `${hoverInfo.leftPx}px`, top: `${hoverInfo.topPx}px` }}
                className="pointer-events-none absolute z-11 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent shadow-[0_0_10px_#1DB954]"
              />
              <div
                style={{
                  left: `${hoverInfo.leftPx}px`,
                  top: `${Math.max(hoverInfo.topPx - 12, 16)}px`,
                  transform:
                    hoverInfo.frac < 0.15
                      ? 'translate(0, -120%)'
                      : hoverInfo.frac > 0.85
                        ? 'translate(-100%, -120%)'
                        : 'translate(-50%, -120%)',
                }}
                className="pointer-events-none absolute z-12 rounded-md border border-white/15 bg-bg-tertiary px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
              >
                <strong className="text-accent">{hoverInfo.dateLabel}</strong>:{' '}
                {formatNumber(hoverInfo.count)} {t('recapPlays')}
              </div>
            </>
          )}

          <div className="relative h-6 w-full pt-1.5 text-[0.65rem] font-medium text-white/45 select-none">
            {xLabels.map((lbl, idx) => (
              <span
                key={idx}
                style={{ left: `${lbl.pct}%`, transform: 'translateX(-50%)' }}
                className="absolute whitespace-nowrap"
              >
                {lbl.text}
              </span>
            ))}
          </div>
        </div>
      </div>

      {computed.isScrollable && (
        <div
          ref={scrollRef}
          onScroll={(e) => {
            if (dragState.current.active) return;
            const el = e.currentTarget;
            const maxScroll = el.scrollWidth - el.clientWidth;
            if (maxScroll > 0 && computed.maxViewPos > 0) {
              const progress = Math.max(0, Math.min(1, el.scrollLeft / maxScroll));
              const next = progress * computed.maxViewPos;
              setViewPos(next);
              notifyPosition(next);
            }
          }}
          className="mt-1 h-2.5 w-full overflow-x-auto overflow-y-hidden rounded bg-white/[0.04]"
        >
          <div style={{ width: scrollbarWidthStyle }} className="h-px" />
        </div>
      )}
    </div>
  );
}
