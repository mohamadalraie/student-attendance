import { useEffect, useId, useRef, useState } from 'react';
import { DailyTrendPoint } from '../types';

interface AttendanceTrendChartProps {
  data: DailyTrendPoint[];
}

interface PointXY {
  x: number;
  y: number;
  date: string;
  count: number;
}

/** Format YYYY-MM-DD as compact DD/MM */
function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return parts[2] + '/' + parts[1];
}

/**
 * Generates a smooth cubic Bezier SVG path through points.
 */
function buildSmoothCurvePath(points: PointXY[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
  }

  let d = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = Math.min(points.length - 1, i + 2);
    const p3Pt = points[p3];

    const tension = 0.18;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3Pt.x - p1.x) * tension;
    const cp2y = p2.y - (p3Pt.y - p1.y) * tension;

    d +=
      ' C ' +
      cp1x.toFixed(1) +
      ' ' +
      cp1y.toFixed(1) +
      ', ' +
      cp2x.toFixed(1) +
      ' ' +
      cp2y.toFixed(1) +
      ', ' +
      p2.x.toFixed(1) +
      ' ' +
      p2.y.toFixed(1);
  }
  return d;
}

export function AttendanceTrendChart({ data }: AttendanceTrendChartProps) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 420, height: 110 });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      if (w > 0 && h > 0) {
        setSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.length]);

  if (!data || data.length === 0) {
    return (
      <div className="mt-2 flex flex-1 min-h-[80px] items-center justify-center rounded-xl bg-slate-950/30 text-xs text-sky-200/50">
        لم تبدأ أيام الفترة بعد
      </div>
    );
  }

  const width = size.width;
  const height = size.height;
  const padLeft = 34; // room for crisp Y-axis numbers
  const padRight = 16;
  const padTop = 18; // room for peak/latest value labels above dots
  const padBottom = 10;
  const plotW = Math.max(width - padLeft - padRight, 40);
  const plotH = Math.max(height - padTop - padBottom, 30);

  const counts = data.map((d) => d.count);
  const rawMax = Math.max(...counts);
  const rawMin = Math.min(...counts);

  // Smart Y-axis range based on actual data so daily rises & dips are clearly visible
  const span = rawMax - rawMin;
  const yMin =
    span === 0
      ? Math.max(0, rawMin - 10)
      : Math.max(0, Math.floor(rawMin - span * 0.22));
  const yMax =
    span === 0 ? rawMax + 10 : Math.ceil(rawMax + span * 0.2);
  const yRange = Math.max(yMax - yMin, 1);
  const yMid = Math.round((yMax + yMin) / 2);

  const coords: PointXY[] =
    data.length === 1
      ? [
          {
            x: padLeft + plotW / 2,
            y: padTop + plotH * (1 - (data[0].count - yMin) / yRange),
            date: data[0].date,
            count: data[0].count,
          },
        ]
      : data.map((item, idx) => {
          const x = padLeft + (idx / (data.length - 1)) * plotW;
          const norm = (item.count - yMin) / yRange;
          const y = padTop + plotH * (1 - norm);
          return { x, y, date: item.date, count: item.count };
        });

  const linePath =
    coords.length === 1
      ? 'M ' +
        padLeft +
        ' ' +
        coords[0].y.toFixed(1) +
        ' L ' +
        (width - padRight) +
        ' ' +
        coords[0].y.toFixed(1)
      : buildSmoothCurvePath(coords);

  const baseY = padTop + plotH;
  const areaPath =
    coords.length === 1
      ? 'M ' +
        padLeft +
        ' ' +
        baseY +
        ' L ' +
        padLeft +
        ' ' +
        coords[0].y.toFixed(1) +
        ' L ' +
        (width - padRight) +
        ' ' +
        coords[0].y.toFixed(1) +
        ' L ' +
        (width - padRight) +
        ' ' +
        baseY +
        ' Z'
      : linePath +
        ' L ' +
        coords[coords.length - 1].x.toFixed(1) +
        ' ' +
        baseY +
        ' L ' +
        coords[0].x.toFixed(1) +
        ' ' +
        baseY +
        ' Z';

  let peakIdx = 0;
  let minIdx = 0;
  for (let i = 1; i < coords.length; i += 1) {
    if (coords[i].count >= coords[peakIdx].count) peakIdx = i;
    if (coords[i].count < coords[minIdx].count) minIdx = i;
  }
  const latestIdx = coords.length - 1;
  const activeIdx = hoveredIdx !== null ? hoveredIdx : latestIdx;
  const activePoint = coords[activeIdx];

  const areaGradId = 'trend-area-' + uid;
  const lineGradId = 'trend-line-' + uid;
  const showAllDots = coords.length <= 20;

  return (
    <div className="mt-2 flex flex-1 min-h-0 flex-col rounded-xl border border-sky-300/15 bg-slate-950/40 px-3 pt-2 pb-1.5">
      {/* Header row */}
      <div className="mb-1 flex shrink-0 items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-sky-200/85">
          منحنى الحضور اليومي ({data.length} {data.length === 1 ? 'يوم' : 'أيام'})
        </span>
        <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 font-bold text-cyan-200">
          {hoveredIdx !== null
            ? formatShortDate(activePoint.date) + ': ' + activePoint.count + ' طالب'
            : 'اليوم: ' + coords[latestIdx].count + ' • الأعلى: ' + rawMax}
        </span>
      </div>

      {/* 1:1 Responsive SVG Chart filling full vertical height */}
      <div ref={containerRef} className="relative flex-1 min-h-[75px] w-full" dir="ltr">
        <svg viewBox={'0 0 ' + width + ' ' + height} className="h-full w-full overflow-visible">
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="70%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>

          {/* Y-axis ticks & dashed guide lines */}
          {[
            { val: yMax, y: padTop },
            { val: yMid, y: padTop + plotH / 2 },
            { val: yMin, y: baseY },
          ].map((tick, i) => (
            <g key={i}>
              <text
                x={padLeft - 6}
                y={tick.y}
                textAnchor="end"
                dominantBaseline="central"
                fill="rgba(186, 230, 253, 0.5)"
                fontSize="9.5"
                fontWeight="600"
              >
                {tick.val}
              </text>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke={
                  i === 2
                    ? 'rgba(186, 230, 253, 0.2)'
                    : 'rgba(186, 230, 253, 0.1)'
                }
                strokeDasharray={i === 2 ? undefined : '3 4'}
                strokeWidth="1"
              />
            </g>
          ))}

          {/* Shaded area under curve */}
          <path d={areaPath} fill={'url(#' + areaGradId + ')'} />

          {/* Smooth glowing trend line */}
          <path
            d={linePath}
            fill="none"
            stroke={'url(#' + lineGradId + ')'}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vertical guide on hover */}
          {hoveredIdx !== null && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={baseY}
              stroke="rgba(52, 211, 153, 0.5)"
              strokeDasharray="2 3"
              strokeWidth="1.2"
            />
          )}

          {/* Data dots + direct value labels for Peak and Today */}
          {coords.map((pt, idx) => {
            const isLatest = idx === latestIdx;
            const isPeak = idx === peakIdx && coords.length > 1;
            const isHovered = idx === hoveredIdx;

            if (!showAllDots && !isLatest && !isPeak && !isHovered && idx !== 0) {
              return null;
            }

            const dotColor =
              isHovered || isLatest
                ? '#34d399'
                : isPeak
                  ? '#fbbf24'
                  : '#7dd3fc';
            const r = isHovered ? 5 : isLatest ? 4.5 : isPeak ? 4 : 3;

            const showLabel =
              isHovered ||
              (hoveredIdx === null && (isLatest || (isPeak && peakIdx !== latestIdx)));

            return (
              <g key={pt.date}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={r}
                  fill={dotColor}
                  stroke="#082f49"
                  strokeWidth="1.6"
                />
                {showLabel && (
                  <text
                    x={pt.x}
                    y={pt.y - 9}
                    textAnchor={
                      isLatest ? 'end' : idx === 0 ? 'start' : 'middle'
                    }
                    fill={isHovered || isLatest ? '#6ee7b7' : '#fde68a'}
                    fontSize="10"
                    fontWeight="800"
                  >
                    {pt.count}
                  </text>
                )}
              </g>
            );
          })}

          {/* Hover hit zones */}
          {coords.map((pt, idx) => {
            const sliceW =
              coords.length === 1 ? plotW : plotW / Math.max(coords.length - 1, 1);
            const rectX = Math.max(padLeft, pt.x - sliceW / 2);
            const rectW = Math.min(sliceW, width - padRight - rectX);
            return (
              <rect
                key={'hit-' + pt.date}
                x={rectX}
                y={0}
                width={Math.max(rectW, 10)}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>
      </div>

      {/* Chronological date axis labels */}
      <div
        className="mt-1 flex shrink-0 items-center justify-between text-[10px] font-medium text-sky-200/60"
        style={{ paddingLeft: padLeft + 'px', paddingRight: padRight + 'px' }}
        dir="ltr"
      >
        <span>{formatShortDate(data[0].date)}</span>
        {data.length >= 3 && (
          <span>{formatShortDate(data[Math.floor(data.length / 2)].date)}</span>
        )}
        <span className="font-bold text-emerald-300/90">
          {formatShortDate(data[data.length - 1].date)} (اليوم)
        </span>
      </div>
    </div>
  );
}
