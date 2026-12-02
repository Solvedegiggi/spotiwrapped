import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { GlobalStats } from '../../types/spotify';
import { formatDate, formatNumber } from '../../utils/format';

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MIN_SPAN_MS = 6 * HOUR_MS;
const MAIN_CHART_HEIGHT = 176;
const MINIMAP_HEIGHT = 46;

type GranularityUnit =
  | '1h'
  | '3h'
  | '6h'
  | '12h'
  | '1d'
  | '3d'
  | '1w'
  | '2w'
  | '1mo'
  | '2mo'
  | '3mo';

interface GranularitySpec {
  id: GranularityUnit;
  stepMs: number;
}

interface ChartBucket {
  startMs: number;
  endMs: number;
  centerMs: number;
  count: number;
}

interface ViewRange {
  start: number;
  end: number;
}

function lowerBound(arr: readonly number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function pickGranularity(spanMs: number): GranularitySpec {
  if (spanMs <= 3 * DAY_MS) return { id: '1h', stepMs: HOUR_MS };
  if (spanMs <= 8 * DAY_MS) return { id: '3h', stepMs: 3 * HOUR_MS };
  if (spanMs <= 18 * DAY_MS) return { id: '6h', stepMs: 6 * HOUR_MS };
  if (spanMs <= 36 * DAY_MS) return { id: '12h', stepMs: 12 * HOUR_MS };
  if (spanMs <= 95 * DAY_MS) return { id: '1d', stepMs: DAY_MS };
  if (spanMs <= 260 * DAY_MS) return { id: '3d', stepMs: 3 * DAY_MS };
  if (spanMs <= 550 * DAY_MS) return { id: '1w', stepMs: 7 * DAY_MS };
  if (spanMs <= 1100 * DAY_MS) return { id: '2w', stepMs: 14 * DAY_MS };
  if (spanMs <= 2200 * DAY_MS) return { id: '1mo', stepMs: 30 * DAY_MS };
  if (spanMs <= 3600 * DAY_MS) return { id: '2mo', stepMs: 60 * DAY_MS };
  return { id: '3mo', stepMs: 90 * DAY_MS };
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

function formatXAxisTick(
  ms: number,
  stepMs: number,
  monthNames: readonly string[]
): string {
  const d = new Date(ms);
  if (stepMs < DAY_MS) {
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
      .toString()
      .padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:00`;
  }
  if (stepMs <= 7 * DAY_MS) {
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1)
      .toString()
      .padStart(2, '0')}`;
  }
  return `${monthNames[d.getMonth()]} '${d.getFullYear().toString().slice(-2)}`;
}

function formatBucketTooltipDate(
  startMs: number,
  endMs: number,
  stepMs: number,
  monthNames: readonly string[]
): string {
  const d = new Date(startMs);
  const nextD = new Date(endMs);
  if (stepMs < DAY_MS) {
    return `${formatDate(d)} ${d.getHours().toString().padStart(2, '0')}:00 – ${nextD
      .getHours()
      .toString()
      .padStart(2, '0')}:00`;
  }
  if (stepMs === DAY_MS) {
    return formatDate(d);
  }
  if (stepMs < 30 * DAY_MS) {
    return `${formatDate(d)} – ${formatDate(nextD)}`;
  }
  if (stepMs === 30 * DAY_MS) {
    return `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  }
  return `${monthNames[d.getMonth()]} ${d.getFullYear()} – ${
    monthNames[nextD.getMonth()]
  } ${nextD.getFullYear()}`;
}

interface InteractiveTimelineChartProps {
  timestamps: number[];
  globalStats: GlobalStats;
  titleText: string;
  titleEmoji?: string;
  isSongSpecific?: boolean;
}

export function InteractiveTimelineChart({
  timestamps,
  globalStats,
  titleText,
  titleEmoji = '📈',
  isSongSpecific = false,
}: InteractiveTimelineChartProps) {
  const { t } = useI18n();
  const monthNames = t('monthNames');

  const stageWrapRef = useRef<HTMLDivElement>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const minimapWrapRef = useRef<HTMLDivElement>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement>(null);

  const [stageWidth, setStageWidth] = useState(800);
  const [minimapWidth, setMinimapWidth] = useState(800);

  // Full domain boundaries
  const domain = useMemo(() => {
    if (isSongSpecific && timestamps.length > 0) {
      const start = timestamps[0];
      const globalEnd = globalStats.lastUpdateTs
        ? new Date(globalStats.lastUpdateTs).getTime()
        : timestamps[timestamps.length - 1];
      let end = Math.max(globalEnd, timestamps[timestamps.length - 1]);
      if (end <= start) end = start + DAY_MS;
      return { start, end, span: Math.max(end - start, DAY_MS) };
    }
    const start = globalStats.earliestTs
      ? new Date(globalStats.earliestTs).getTime()
      : Date.now() - 365 * DAY_MS;
    const rawEnd = globalStats.lastUpdateTs
      ? new Date(globalStats.lastUpdateTs).getTime()
      : Date.now();
    const span = Math.max(rawEnd - start, DAY_MS);
    return { start, end: start + span, span };
  }, [timestamps, globalStats, isSongSpecific]);

  const minSpan = Math.min(domain.span, MIN_SPAN_MS);

  const clampRange = useCallback(
    (start: number, end: number): ViewRange => {
      const targetSpan = Math.max(minSpan, Math.min(domain.span, end - start));
      const clampedStart = Math.max(
        domain.start,
        Math.min(domain.end - targetSpan, start)
      );
      return { start: clampedStart, end: clampedStart + targetSpan };
    },
    [domain.start, domain.end, domain.span, minSpan]
  );

  const [viewRange, setViewRange] = useState<ViewRange>(() => ({
    start: domain.start,
    end: domain.end,
  }));

  useEffect(() => {
    setViewRange({ start: domain.start, end: domain.end });
  }, [domain.start, domain.end, timestamps]);

  // Measure responsive canvas widths
  useEffect(() => {
    const stageEl = stageWrapRef.current;
    const miniEl = minimapWrapRef.current;
    if (!stageEl && !miniEl) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w <= 0) continue;
        if (entry.target === stageEl) setStageWidth(w);
        else if (entry.target === miniEl) setMinimapWidth(w);
      }
    });
    if (stageEl) ro.observe(stageEl);
    if (miniEl) ro.observe(miniEl);
    return () => ro.disconnect();
  }, []);

  // Stationary midnight grid anchor so panning never shifts bucket alignment
  const gridAnchorMs = useMemo(() => {
    const d = new Date(domain.start);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [domain.start]);

  // Adaptive visible buckets + visible play count via binary search
  const { granularity, buckets, fixedMax, visiblePlays } = useMemo(() => {
    const viewSpan = Math.max(1, viewRange.end - viewRange.start);
    const gran = pickGranularity(viewSpan);
    const { stepMs } = gran;

    const firstK = Math.floor((viewRange.start - gridAnchorMs) / stepMs);
    const lastK = Math.floor((viewRange.end - gridAnchorMs) / stepMs);
    const renderStartK = firstK - 1;
    const renderEndK = lastK + 1;
    const bucketCount = Math.max(1, renderEndK - renderStartK + 1);

    const counts = new Uint32Array(bucketCount);
    const queryStart = gridAnchorMs + renderStartK * stepMs;
    const queryEnd = gridAnchorMs + (renderEndK + 1) * stepMs;

    let idx = lowerBound(timestamps, queryStart);
    while (idx < timestamps.length && timestamps[idx] < queryEnd) {
      const k = Math.floor((timestamps[idx] - gridAnchorMs) / stepMs);
      const localIdx = k - renderStartK;
      if (localIdx >= 0 && localIdx < bucketCount) {
        counts[localIdx]++;
      }
      idx++;
    }

    const list: ChartBucket[] = new Array(bucketCount);
    let maxVisible = 0;
    for (let i = 0; i < bucketCount; i++) {
      const k = renderStartK + i;
      const startMs = gridAnchorMs + k * stepMs;
      const count = counts[i];
      if (k >= firstK && k <= lastK && count > maxVisible) {
        maxVisible = count;
      }
      list[i] = {
        startMs,
        endMs: startMs + stepMs,
        centerMs: startMs + stepMs / 2,
        count,
      };
    }

    const visPlays =
      lowerBound(timestamps, viewRange.end + 1) - lowerBound(timestamps, viewRange.start);

    return {
      granularity: gran,
      buckets: list,
      fixedMax: getNiceCeiling(maxVisible),
      visiblePlays: visPlays,
    };
  }, [timestamps, viewRange, gridAnchorMs]);

  // Precompute 140-bin overview silhouette for minimap brush
  const overviewBins = useMemo(() => {
    const binCount = 140;
    const bins = new Uint32Array(binCount);
    const step = domain.span / binCount;
    for (let i = 0; i < timestamps.length; i++) {
      const b = Math.min(binCount - 1, Math.max(0, Math.floor((timestamps[i] - domain.start) / step)));
      bins[b]++;
    }
    let max = 1;
    for (let i = 0; i < binCount; i++) {
      if (bins[i] > max) max = bins[i];
    }
    return { bins, max };
  }, [timestamps, domain.start, domain.span]);

  // Hover + Box-select state
  const [hoverClientX, setHoverClientX] = useState<number | null>(null);
  const [boxSelect, setBoxSelect] = useState<{ startX: number; currentX: number } | null>(null);

  const hoverTarget = useMemo(() => {
    if (hoverClientX === null || boxSelect || stageWidth <= 0 || buckets.length === 0) {
      return null;
    }
    const frac = Math.max(0, Math.min(1, hoverClientX / stageWidth));
    const viewSpan = viewRange.end - viewRange.start;
    const hoverTime = viewRange.start + frac * viewSpan;

    let best = buckets[0];
    let bestDist = Math.abs(best.centerMs - hoverTime);
    for (let i = 1; i < buckets.length; i++) {
      const dist = Math.abs(buckets[i].centerMs - hoverTime);
      if (dist < bestDist) {
        bestDist = dist;
        best = buckets[i];
      }
    }

    const padTop = 14;
    const padBottom = 14;
    const plotH = MAIN_CHART_HEIGHT - padTop - padBottom;
    const px = ((best.centerMs - viewRange.start) / viewSpan) * stageWidth;
    const clampedCount = Math.min(best.count, fixedMax);
    const py = padTop + plotH - (clampedCount / fixedMax) * plotH;

    return {
      bucket: best,
      px,
      py,
      frac: Math.max(0, Math.min(1, px / stageWidth)),
    };
  }, [hoverClientX, boxSelect, stageWidth, buckets, viewRange, fixedMax]);

  // Paint main High-DPI Canvas 2D chart
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas || stageWidth <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(stageWidth * dpr);
    const targetH = Math.round(MAIN_CHART_HEIGHT * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageWidth, MAIN_CHART_HEIGHT);

    const padTop = 14;
    const padBottom = 14;
    const plotH = MAIN_CHART_HEIGHT - padTop - padBottom;
    const viewSpan = Math.max(1, viewRange.end - viewRange.start);

    // 1. Dashed grid lines matching SpotiWrapped style
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const frac of [0, 0.33, 0.66, 1]) {
      const gy = padTop + plotH * frac;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(stageWidth, gy);
      ctx.stroke();
    }
    ctx.restore();

    if (buckets.length === 0) return;

    // 2. Compute plotted points
    const pts = buckets.map((b) => {
      const x = ((b.centerMs - viewRange.start) / viewSpan) * stageWidth;
      const clamped = Math.min(b.count, fixedMax);
      const y = padTop + plotH - (clamped / fixedMax) * plotH;
      return { x, y };
    });

    // 3. Smooth horizontal-tangent spline & area gradient clipped cleanly
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, stageWidth, MAIN_CHART_HEIGHT);
    ctx.clip();

    const buildSplinePath = () => {
      ctx.beginPath();
      if (pts.length === 1) {
        ctx.moveTo(0, pts[0].y);
        ctx.lineTo(stageWidth, pts[0].y);
      } else {
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const midX = (prev.x + curr.x) / 2;
          ctx.bezierCurveTo(midX, prev.y, midX, curr.y, curr.x, curr.y);
        }
      }
    };

    // Area fill
    buildSplinePath();
    const last = pts[pts.length - 1];
    const first = pts[0];
    ctx.lineTo(pts.length === 1 ? stageWidth : last.x, MAIN_CHART_HEIGHT);
    ctx.lineTo(pts.length === 1 ? 0 : first.x, MAIN_CHART_HEIGHT);
    ctx.closePath();

    const areaGrad = ctx.createLinearGradient(0, padTop, 0, MAIN_CHART_HEIGHT);
    areaGrad.addColorStop(0, 'rgba(29, 185, 84, 0.36)');
    areaGrad.addColorStop(1, 'rgba(29, 185, 84, 0.0)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // Crisp stroke line
    buildSplinePath();
    ctx.strokeStyle = '#1DB954';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 4. Box-select zoom overlay
    if (boxSelect) {
      const left = Math.min(boxSelect.startX, boxSelect.currentX);
      const width = Math.abs(boxSelect.currentX - boxSelect.startX);
      ctx.fillStyle = 'rgba(29, 185, 84, 0.16)';
      ctx.fillRect(left, 0, width, MAIN_CHART_HEIGHT);
      ctx.strokeStyle = '#1DB954';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(left, 0);
      ctx.lineTo(left, MAIN_CHART_HEIGHT);
      ctx.moveTo(left + width, 0);
      ctx.lineTo(left + width, MAIN_CHART_HEIGHT);
      ctx.stroke();
    }

    // 5. Hover crosshair + glowing point
    if (hoverTarget && hoverTarget.px >= -4 && hoverTarget.px <= stageWidth + 4) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hoverTarget.px, 0);
      ctx.lineTo(hoverTarget.px, MAIN_CHART_HEIGHT);
      ctx.stroke();

      ctx.shadowColor = '#1DB954';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#1DB954';
      ctx.beginPath();
      ctx.arc(hoverTarget.px, hoverTarget.py, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }, [stageWidth, buckets, viewRange, fixedMax, hoverTarget, boxSelect]);

  // Paint High-DPI Minimap Brush silhouette
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas || minimapWidth <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(minimapWidth * dpr);
    const targetH = Math.round(MINIMAP_HEIGHT * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, minimapWidth, MINIMAP_HEIGHT);

    const { bins, max } = overviewBins;
    const padTop = 6;
    const plotH = MINIMAP_HEIGHT - padTop - 2;

    ctx.beginPath();
    ctx.moveTo(0, MINIMAP_HEIGHT);
    for (let i = 0; i < bins.length; i++) {
      const x = (i / (bins.length - 1)) * minimapWidth;
      const y = padTop + plotH - (bins[i] / max) * plotH;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(minimapWidth, MINIMAP_HEIGHT);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, padTop, 0, MINIMAP_HEIGHT);
    grad.addColorStop(0, 'rgba(29, 185, 84, 0.32)');
    grad.addColorStop(1, 'rgba(29, 185, 84, 0.05)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < bins.length; i++) {
      const x = (i / (bins.length - 1)) * minimapWidth;
      const y = padTop + plotH - (bins[i] / max) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(29, 185, 84, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [minimapWidth, overviewBins]);

  // Wheel zoom (cursor-anchored) & trackpad horizontal pan
  useEffect(() => {
    const stageEl = stageWrapRef.current;
    if (!stageEl) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0) return;

      const isHorizontalPan = !e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY);

      if (isHorizontalPan) {
        const deltaMultiplier = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 200 : 1;
        const dx = e.deltaX * deltaMultiplier;
        setViewRange((prev) => {
          const span = prev.end - prev.start;
          const shiftMs = (dx / rect.width) * span;
          return clampRange(prev.start + shiftMs, prev.end + shiftMs);
        });
        return;
      }

      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const deltaMultiplier = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 200 : 1;
      const normDelta = Math.max(-180, Math.min(180, e.deltaY * deltaMultiplier));
      const factor = Math.exp(normDelta * 0.0024);

      setViewRange((prev) => {
        const prevSpan = prev.end - prev.start;
        const cursorTime = prev.start + frac * prevSpan;
        const newSpan = Math.max(minSpan, Math.min(domain.span, prevSpan * factor));
        const newStart = cursorTime - frac * newSpan;
        return clampRange(newStart, newStart + newSpan);
      });
    };

    stageEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', handleWheel);
  }, [clampRange, domain.span, minSpan]);

  // Pointer drag pan & Shift+drag box-select on main stage
  const stageInteractionRef = useRef<
    | { mode: 'pan'; startX: number; startRange: ViewRange }
    | { mode: 'box'; startX: number }
    | null
  >(null);

  // Two-finger touch pinch-to-zoom state
  const pinchStateRef = useRef<{
    active: boolean;
    startDist: number;
    startRange: ViewRange;
    centerFrac: number;
  }>({ active: false, startDist: 0, startRange: { start: 0, end: 0 }, centerFrac: 0.5 });

  // Minimap brush interaction state
  const brushRef = useRef<{
    mode: 'move' | 'left' | 'right' | 'create';
    startX: number;
    startRange: ViewRange;
  } | null>(null);

  const zoomAtCenter = (factor: number) => {
    setViewRange((prev) => {
      const span = prev.end - prev.start;
      const center = (prev.start + prev.end) / 2;
      const newSpan = Math.max(minSpan, Math.min(domain.span, span * factor));
      return clampRange(center - newSpan / 2, center + newSpan / 2);
    });
  };

  const resetZoom = () => {
    setViewRange({ start: domain.start, end: domain.end });
  };

  const applyPresetSpan = (presetSpanMs: number) => {
    if (presetSpanMs >= domain.span) {
      resetZoom();
      return;
    }
    setViewRange(clampRange(domain.end - presetSpanMs, domain.end));
  };

  const isFullRange =
    viewRange.end - viewRange.start >= domain.span - 1000 &&
    Math.abs(viewRange.start - domain.start) < 1000;

  const canZoomIn = viewRange.end - viewRange.start > minSpan + 1000;

  // Granularity badge label
  const granularityLabel = useMemo(() => {
    switch (granularity.id) {
      case '1h':
        return t('chartGranularityHour');
      case '3h':
        return `3${t('chartGranularityHours')}`;
      case '6h':
        return `6${t('chartGranularityHours')}`;
      case '12h':
        return `12${t('chartGranularityHours')}`;
      case '1d':
        return t('chartGranularityDay');
      case '3d':
        return `3${t('chartGranularityDays')}`;
      case '1w':
        return t('chartGranularityWeek');
      case '2w':
        return t('chartGranularity2Weeks');
      case '1mo':
        return t('chartGranularityMonth');
      case '2mo':
        return `2 ${t('chartGranularityMonths')}`;
      case '3mo':
        return `3 ${t('chartGranularityMonths')}`;
    }
  }, [granularity.id, t]);

  // 6 evenly spaced X-axis labels across current viewport
  const xTicks = useMemo(() => {
    const viewSpan = viewRange.end - viewRange.start;
    const count = 6;
    return Array.from({ length: count }, (_, i) => {
      const frac = i / (count - 1);
      const ms = viewRange.start + frac * viewSpan;
      return {
        pct: frac * 100,
        label: formatXAxisTick(ms, granularity.stepMs, monthNames),
      };
    });
  }, [viewRange, granularity.stepMs, monthNames]);

  // Quick range pills (adaptive to dataset length)
  const quickPresets = useMemo(() => {
    const candidates = [
      { id: '1w', label: t('scale1Week'), ms: 7 * DAY_MS },
      { id: '1m', label: t('scale1Month'), ms: 30 * DAY_MS },
      { id: '6m', label: t('scale6Months'), ms: 180 * DAY_MS },
      { id: '1y', label: t('scale1Year'), ms: 365 * DAY_MS },
    ];
    return candidates.filter((c) => c.ms < domain.span * 0.92);
  }, [domain.span, t]);

  // Minimap selection percentages
  const brushLeftPct = ((viewRange.start - domain.start) / domain.span) * 100;
  const brushWidthPct = ((viewRange.end - viewRange.start) / domain.span) * 100;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-bg-secondary p-5 sm:p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <span aria-hidden="true">{titleEmoji}</span>
            <span>{titleText}</span>
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/55 tabular-nums">
            <span>
              {formatDate(viewRange.start)} – {formatDate(viewRange.end)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-white/75">
              {granularityLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-accent">
              {formatNumber(visiblePlays)} {t('recapPlays')}
            </span>
          </div>
        </div>

        {/* Quick Jumps & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-bg-tertiary p-1">
            {quickPresets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPresetSpan(p.ms)}
                className="cursor-pointer rounded-full px-2.5 py-1 text-[0.72rem] font-semibold text-white/70 transition hover:bg-white/[0.08] hover:text-white"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={resetZoom}
              className={`cursor-pointer rounded-full px-2.5 py-1 text-[0.72rem] font-semibold transition ${
                isFullRange
                  ? 'bg-accent font-bold text-bg-primary'
                  : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {t('scaleAllTime')}
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-bg-tertiary p-1">
            <button
              type="button"
              disabled={!canZoomIn}
              onClick={() => zoomAtCenter(0.55)}
              title={t('chartZoomIn')}
              aria-label={t('chartZoomIn')}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isFullRange}
              onClick={() => zoomAtCenter(1.8)}
              title={t('chartZoomOut')}
              aria-label={t('chartZoomOut')}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isFullRange}
              onClick={resetZoom}
              title={t('chartResetZoom')}
              aria-label={t('chartResetZoom')}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-accent disabled:cursor-not-allowed disabled:opacity-35"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main High-DPI Canvas Stage */}
      <div className="relative flex items-stretch gap-3">
        <div className="flex h-[176px] min-w-[44px] flex-col justify-between py-2.5 text-right text-[0.68rem] font-semibold text-white/50 tabular-nums select-none">
          <span>{formatNumber(fixedMax)}</span>
          <span>{formatNumber(Math.round(fixedMax * 0.66))}</span>
          <span>{formatNumber(Math.round(fixedMax * 0.33))}</span>
          <span>0</span>
        </div>

        <div className="min-w-0 flex-1">
          <div
            ref={stageWrapRef}
            onDoubleClick={resetZoom}
            onPointerDown={(e) => {
              if (e.button !== 0 || pinchStateRef.current.active) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const localX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              e.currentTarget.setPointerCapture(e.pointerId);

              if (e.shiftKey) {
                stageInteractionRef.current = { mode: 'box', startX: localX };
                setBoxSelect({ startX: localX, currentX: localX });
              } else {
                stageInteractionRef.current = {
                  mode: 'pan',
                  startX: e.clientX,
                  startRange: viewRange,
                };
              }
            }}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const localX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const active = stageInteractionRef.current;

              if (active?.mode === 'box') {
                setBoxSelect({ startX: active.startX, currentX: localX });
                return;
              }
              if (active?.mode === 'pan' && rect.width > 0) {
                const dx = e.clientX - active.startX;
                const span = active.startRange.end - active.startRange.start;
                const shiftMs = (dx / rect.width) * span;
                setViewRange(
                  clampRange(active.startRange.start - shiftMs, active.startRange.end - shiftMs)
                );
                setHoverClientX(null);
                return;
              }
              setHoverClientX(localX);
            }}
            onPointerUp={(e) => {
              const active = stageInteractionRef.current;
              if (active?.mode === 'box') {
                const rect = e.currentTarget.getBoundingClientRect();
                const endX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
                const leftPx = Math.min(active.startX, endX);
                const rightPx = Math.max(active.startX, endX);
                if (rightPx - leftPx >= 10 && rect.width > 0) {
                  const span = viewRange.end - viewRange.start;
                  const t1 = viewRange.start + (leftPx / rect.width) * span;
                  const t2 = viewRange.start + (rightPx / rect.width) * span;
                  setViewRange(clampRange(t1, t2));
                }
                setBoxSelect(null);
              }
              stageInteractionRef.current = null;
            }}
            onPointerCancel={() => {
              stageInteractionRef.current = null;
              setBoxSelect(null);
            }}
            onPointerLeave={() => {
              if (!stageInteractionRef.current) setHoverClientX(null);
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 2) {
                stageInteractionRef.current = null;
                setBoxSelect(null);
                const t0 = e.touches[0];
                const t1 = e.touches[1];
                const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
                const rect = e.currentTarget.getBoundingClientRect();
                const midX = (t0.clientX + t1.clientX) / 2 - rect.left;
                pinchStateRef.current = {
                  active: true,
                  startDist: Math.max(1, dist),
                  startRange: viewRange,
                  centerFrac: rect.width > 0 ? Math.max(0, Math.min(1, midX / rect.width)) : 0.5,
                };
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 2 && pinchStateRef.current.active) {
                const t0 = e.touches[0];
                const t1 = e.touches[1];
                const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
                const ratio = pinchStateRef.current.startDist / Math.max(1, dist);
                const { startRange, centerFrac } = pinchStateRef.current;
                const prevSpan = startRange.end - startRange.start;
                const anchorTime = startRange.start + centerFrac * prevSpan;
                const newSpan = Math.max(minSpan, Math.min(domain.span, prevSpan * ratio));
                setViewRange(clampRange(anchorTime - centerFrac * newSpan, anchorTime + (1 - centerFrac) * newSpan));
              }
            }}
            onTouchEnd={(e) => {
              if (e.touches.length < 2) {
                pinchStateRef.current.active = false;
              }
            }}
            style={{
              height: `${MAIN_CHART_HEIGHT}px`,
              cursor: boxSelect ? 'crosshair' : isFullRange ? 'crosshair' : 'grab',
            }}
            className="relative w-full touch-none select-none"
          >
            <canvas ref={mainCanvasRef} className="block h-full w-full" />

            {hoverTarget && (
              <div
                style={{
                  left: `${hoverTarget.px}px`,
                  top: `${Math.max(hoverTarget.py - 12, 16)}px`,
                  transform:
                    hoverTarget.frac < 0.16
                      ? 'translate(0, -120%)'
                      : hoverTarget.frac > 0.84
                        ? 'translate(-100%, -120%)'
                        : 'translate(-50%, -120%)',
                }}
                className="pointer-events-none absolute z-20 rounded-md border border-white/15 bg-bg-tertiary px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
              >
                <strong className="text-accent">
                  {formatBucketTooltipDate(
                    hoverTarget.bucket.startMs,
                    hoverTarget.bucket.endMs,
                    granularity.stepMs,
                    monthNames
                  )}
                </strong>
                : {formatNumber(hoverTarget.bucket.count)} {t('recapPlays')}
              </div>
            )}
          </div>

          {/* X-Axis Labels */}
          <div className="relative h-6 w-full pt-1.5 text-[0.65rem] font-medium text-white/45 select-none">
            {xTicks.map((tick, idx) => {
              const transform =
                idx === 0
                  ? 'translateX(0%)'
                  : idx === xTicks.length - 1
                    ? 'translateX(-100%)'
                    : 'translateX(-50%)';
              return (
                <span
                  key={idx}
                  style={{ left: `${tick.pct}%`, transform }}
                  className="absolute whitespace-nowrap tabular-nums"
                >
                  {tick.label}
                </span>
              );
            })}
          </div>

          {/* Interactive Overview Minimap Brush */}
          <div
            ref={minimapWrapRef}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const target = e.target as HTMLElement;
              const role = target.dataset.brushRole as 'move' | 'left' | 'right' | undefined;
              e.currentTarget.setPointerCapture(e.pointerId);

              if (role === 'left' || role === 'right' || role === 'move') {
                brushRef.current = {
                  mode: role,
                  startX: e.clientX,
                  startRange: viewRange,
                };
              } else {
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                const clickedMs = domain.start + frac * domain.span;
                brushRef.current = {
                  mode: 'create',
                  startX: e.clientX,
                  startRange: { start: clickedMs, end: clickedMs },
                };
              }
            }}
            onPointerMove={(e) => {
              const active = brushRef.current;
              if (!active) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0) return;

              const dx = e.clientX - active.startX;
              const deltaMs = (dx / rect.width) * domain.span;

              if (active.mode === 'move') {
                setViewRange(
                  clampRange(active.startRange.start + deltaMs, active.startRange.end + deltaMs)
                );
              } else if (active.mode === 'left') {
                const newStart = Math.max(
                  domain.start,
                  Math.min(active.startRange.end - minSpan, active.startRange.start + deltaMs)
                );
                setViewRange({ start: newStart, end: active.startRange.end });
              } else if (active.mode === 'right') {
                const newEnd = Math.min(
                  domain.end,
                  Math.max(active.startRange.start + minSpan, active.startRange.end + deltaMs)
                );
                setViewRange({ start: active.startRange.start, end: newEnd });
              } else if (active.mode === 'create' && Math.abs(dx) >= 4) {
                const currFrac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const currMs = domain.start + currFrac * domain.span;
                const a = Math.min(active.startRange.start, currMs);
                const b = Math.max(active.startRange.start, currMs);
                if (b - a >= minSpan) {
                  setViewRange(clampRange(a, b));
                } else {
                  setViewRange(clampRange(a, a + minSpan));
                }
              }
            }}
            onPointerUp={(e) => {
              const active = brushRef.current;
              if (active?.mode === 'create' && Math.abs(e.clientX - active.startX) < 4) {
                const span = viewRange.end - viewRange.start;
                if (span < domain.span - 1000) {
                  setViewRange(
                    clampRange(active.startRange.start - span / 2, active.startRange.start + span / 2)
                  );
                }
              }
              brushRef.current = null;
            }}
            onPointerCancel={() => {
              brushRef.current = null;
            }}
            style={{ height: `${MINIMAP_HEIGHT}px` }}
            className="relative mt-2 w-full cursor-crosshair overflow-hidden rounded-lg border border-white/[0.08] bg-bg-primary/60 select-none touch-none"
          >
            <canvas ref={minimapCanvasRef} className="block h-full w-full pointer-events-none" />

            {/* Dimmed outside regions */}
            <div
              style={{ width: `${Math.max(0, brushLeftPct)}%` }}
              className="pointer-events-none absolute inset-y-0 left-0 bg-black/55"
            />
            <div
              style={{ left: `${Math.min(100, brushLeftPct + brushWidthPct)}%` }}
              className="pointer-events-none absolute inset-y-0 right-0 bg-black/55"
            />

            {/* Draggable Brush Window + Handles */}
            <div
              data-brush-role="move"
              style={{
                left: `${brushLeftPct}%`,
                width: `${Math.max(1.5, brushWidthPct)}%`,
              }}
              className="absolute inset-y-0 cursor-grab border-y border-accent/70 bg-accent/[0.11] active:cursor-grabbing"
            >
              <div
                data-brush-role="left"
                className="absolute inset-y-0 -left-1.5 flex w-3 cursor-ew-resize items-center justify-center"
              >
                <div className="pointer-events-none h-5 w-1 rounded-full bg-accent shadow-[0_0_6px_rgba(29,185,84,0.8)]" />
              </div>
              <div
                data-brush-role="right"
                className="absolute inset-y-0 -right-1.5 flex w-3 cursor-ew-resize items-center justify-center"
              >
                <div className="pointer-events-none h-5 w-1 rounded-full bg-accent shadow-[0_0_6px_rgba(29,185,84,0.8)]" />
              </div>
            </div>
          </div>

          <p className="mt-2 text-center text-[0.68rem] text-white/40 select-none">
            {t('chartInteractionHint')}
          </p>
        </div>
      </div>
    </div>
  );
}
