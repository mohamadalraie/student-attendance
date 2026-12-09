import { useId, useState } from 'react';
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
 * Generates a smooth monotonic-feeling cubic Bezier SVG path through points
 * so the trend curve looks fluid without sharp zigzags or overshooting below baseline.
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
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const tension = 0.2;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="mt-2 flex h-12 items-center justify-center rounded-xl bg-slate-950/30 text-[11px] text-sky-200/50">
        لم تبدأ أيام الفترة بعد
      </div>
    );
  }

  const width = 420;
  const height = 74;
  const padX = 12;
  const padTop = 10;
  const padBottom = 10;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const counts = data.map((d) => d.count);
  const maxCount = Math.max(...counts, 1);
  const minCount = Math.min(...counts, 0);
  const range = Math.max(maxCount - minCount, 1);

  const coords: PointXY[] =
    data.length === 1
      ? [
        {
          x: padX + plotW / 2,
          y: padTop + plotH * (1 - (data[0].count - minCount) / range),
          date: data[0].date,
          count: data[0].count,
        },
      ]
      : data.map((item, idx) => {
        const x = padX + (idx / (data.length - 1)) * plotW;
        const norm = (item.count - minCount) / range;
        const y = padTop + plotH * (1 - norm);
        return { x, y, date: item.date, count: item.count };
      });

  const linePath =
    coords.length === 1
      ? 'M ' +
      padX +
      ' ' +
      coords[0].y.toFixed(1) +
      ' L ' +
      (width - padX) +
      ' ' +
      coords[0].y.toFixed(1)
      : buildSmoothCurvePath(coords);

  const baseY = padTop + plotH;
  const areaPath =
    coords.length === 1
      ? 'M ' +
      padX +
      ' ' +
      baseY +
      ' L ' +
      padX +
      ' ' +
      coords[0].y.toFixed(1) +
      ' L ' +
      (width - padX) +
      ' ' +
      coords[0].y.toFixed(1) +
      ' L ' +
      (width - padX) +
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

  // Peak index
  let peakIdx = 0;
  for (let i = 1; i < coords.length; i += 1) {
    if (coords[i].count >= coords[peakIdx].count) {
      peakIdx = i;
    }
  }
  const latestIdx = coords.length - 1;
  const activeIdx = hoveredIdx !== null ? hoveredIdx : latestIdx;
  const activePoint = coords[activeIdx];

  const areaGradId = 'trend-area-' + uid;
  const lineGradId = 'trend-line-' + uid;
  const showAllDots = coords.length <= 16;

  return (
      <div className="mt-1.5 rounded-xl border border-sky-300/15 bg-slate-950/35 px-2.5 pt-1.5 pb-1">
        {/* Mini header row: explains the curve clearly */}
          <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="font-semibold text-sky-200/80">
              منحنى الحضور اليومي ({data.length} {data.length === 1 ? 'يوم' : 'أيام'})
            </span>
            <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 font-bold text-cyan-200">
              {hoveredIdx !== null
                ? formatShortDate(activePoint.date) + ': ' + activePoint.count + ' طالب'
                : 'اليوم: ' + coords[latestIdx].count + ' • الأعلى: ' + maxCount}
            </span>
          </div>

          {/* Smooth Curved SVG Line Chart */}
            <div className="relative h-[46px] w-full" dir="ltr">
              <svg
                viewBox={'0 0 ' + width + ' ' + height}
                preserveAspectRatio="none"
                className="h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="70%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>

                {/* Subtle horizontal grid guides */}
                <line
                  x1={padX}
                  y1={padTop}
                  x2={width - padX}
                  y2={padTop}
                  stroke="rgba(186, 230, 253, 0.1)"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <line
                  x1={padX}
                  y1={padTop + plotH / 2}
                  x2={width - padX}
                  y2={padTop + plotH / 2}
                  stroke="rgba(186, 230, 253, 0.08)"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <line
                  x1={padX}
                  y1={baseY}
                  x2={width - padX}
                  y2={baseY}
                  stroke="rgba(186, 230, 253, 0.16)"
                  strokeWidth="1"
                />

                {/* Shaded area under curve */}
                <path d={areaPath} fill={'url(#' + areaGradId + ')'} />

                {/* Smooth glowing trend line */}
                <path
                  d={linePath}
                  fill="none"
                  stroke={'url(#' + lineGradId + ')'}
                  strokeWidth="2.6"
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
                    stroke="rgba(52, 211, 153, 0.45)"
                    strokeDasharray="2 3"
                    strokeWidth="1.2"
                  />
                )}

                {/* Data dots */}
                {coords.map((pt, idx) => {
                  const isLatest = idx === latestIdx;
                  const isPeak = idx === peakIdx && coords.length > 1;
                  const isHovered = idx === hoveredIdx;

                  if (!showAllDots && !isLatest && !isPeak && !isHovered && idx !== 0) {
                    return null;
                  }

                  const dotColor = isHovered || isLatest
                    ? '#34d399'
                    : isPeak
                      ? '#fbbf24'
                      : '#7dd3fc';
                  const r = isHovered ? 4.8 : isLatest ? 4 : isPeak ? 3.5 : 2.5;

                  return (
                    <circle
                      key={pt.date}
                      cx={pt.x}
                      cy={pt.y}
                      r={r}
                      fill={dotColor}
                      stroke="#082f49"
                      strokeWidth="1.5"
                    />
                  );
                })}

                {/* Invisible wide hover targets per day */}
                {coords.map((pt, idx) => {
                  const sliceW =
                    coords.length === 1 ? plotW : plotW / Math.max(coords.length - 1, 1);
                  const rectX = Math.max(padX, pt.x - sliceW / 2);
                  const rectW = Math.min(sliceW, width - padX - rectX);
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

            {/* Chronological date axis labels (left = oldest, right = latest) */}
            <div
              className="mt-0.5 flex items-center justify-between text-[9px] font-medium text-sky-200/55"
              dir="ltr"
            >
              <span>{formatShortDate(data[0].date)}</span>
              {data.length >= 3 && (
                <span>{formatShortDate(data[Math.floor(data.length / 2)].date)}</span>
              )}
              <span className="font-bold text-emerald-300/85">
                {formatShortDate(data[data.length - 1].date)} (اليوم)
              </span>
            </div>
          </div>
          );
}

