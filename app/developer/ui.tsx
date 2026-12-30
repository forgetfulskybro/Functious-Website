'use client';

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { SeriesPoint } from '@/lib/developerTypes';
import { formatInt } from '@/lib/developerFormat';

export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}

export function Card({
  title,
  subtitle,
  right,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const hasHeader = Boolean(title || subtitle || right);
  return (
    <section
      className={`rounded-xl border border-white/10 bg-bg-card p-5 ${className}`}
    >
      {hasHeader && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-white">{title}</h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs leading-relaxed text-white/40">
                {subtitle}
              </p>
            )}
          </div>
          {right && <div className="shrink-0 text-xs text-white/40">{right}</div>}
        </div>
      )}
      <div className={hasHeader ? 'mt-4' : ''}>{children}</div>
    </section>
  );
}

export function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-bg-card p-4">
      <p className="truncate text-xs text-white/40">{label}</p>
      <p className="mt-2 truncate text-xl font-semibold tabular-nums tracking-tight text-white sm:text-2xl">
        {value}
      </p>
      {hint && <p className="mt-1 truncate text-[11px] text-white/30">{hint}</p>}
    </div>
  );
}

export function Notice({
  tone = 'warn',
  children,
}: {
  tone?: 'warn' | 'bad' | 'info';
  children: ReactNode;
}) {
  const styles =
    tone === 'bad'
      ? 'border-rose-400/20 bg-rose-400/[0.06] text-rose-200/80'
      : tone === 'info'
        ? 'border-white/10 bg-white/[0.03] text-white/55'
        : 'border-amber-400/20 bg-amber-400/[0.06] text-amber-200/80';
  return (
    <div className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${styles}`}>
      {children}
    </div>
  );
}

export function EmptyText({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-white/35">{children}</p>;
}

export function CheckIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export function CrossIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

export interface BarListItem {
  label: string;
  value: number;
  display?: string;
  sub?: string;
}

export function BarList({
  items,
  format = formatInt,
}: {
  items: BarListItem[];
  format?: (value: number) => string;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={`${item.label}-${index}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-white/80">{item.label}</span>
            <span className="shrink-0 tabular-nums text-white/50">
              {item.display ?? format(item.value)}
            </span>
          </div>
          {item.sub && (
            <p className="mt-0.5 truncate text-[11px] text-white/30">{item.sub}</p>
          )}
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-orange"
              style={{
                width: `${Math.min(
                  100,
                  Math.max(item.value > 0 ? 2 : 0, (item.value / max) * 100),
                )}%`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function HoverTooltip({
  label,
  value,
  left,
  top,
  width,
  below = false,
}: {
  label: string;
  value: string;
  left: number;
  top: number;
  width: number;
  below?: boolean;
}) {
  const half = 64;
  const clampedLeft = Math.min(
    Math.max(left, half),
    Math.max(width - half, half),
  );
  return (
    <div
      className="pointer-events-none absolute z-20 whitespace-nowrap rounded-lg border border-white/15 bg-[#1c1c1c] px-2.5 py-1.5 shadow-xl shadow-black/40"
      style={{
        left: clampedLeft,
        top: below ? top + 12 : top - 10,
        transform: below ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
      }}
    >
      <p className="text-[10px] leading-none text-white/45">{label}</p>
      <p className="mt-1 text-xs font-medium leading-none tabular-nums text-white">
        {value}
      </p>
    </div>
  );
}

export function LineChart({
  points,
  format = formatInt,
  height = 140,
  emptyText = 'Not enough data yet.',
  zeroBaseline = false,
}: {
  points: SeriesPoint[];
  format?: (value: number) => string;
  height?: number;
  emptyText?: string;
  zeroBaseline?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hover, setHover] = useState<{
    index: number;
    left: number;
    top: number;
    width: number;
  } | null>(null);

  const valid = points
    .map((point, index) => ({
      index,
      label: point.label,
      value: point.value,
    }))
    .filter(
      (point): point is { index: number; label: string; value: number } =>
        point.value != null && Number.isFinite(point.value),
    );

  if (valid.length === 0) return <EmptyText>{emptyText}</EmptyText>;

  const W = 600;
  const H = 160;
  const PAD_X = 8;
  const PAD_Y = 16;
  const values = valid.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const lo = zeroBaseline
    ? 0
    : span === 0
      ? Math.max(0, min - Math.max(1, Math.abs(min) * 0.05))
      : Math.max(0, min - span * 0.15);
  const hi = zeroBaseline
    ? Math.max(max * 1.1, max + 1)
    : span === 0
      ? max + Math.max(1, Math.abs(max) * 0.05)
      : max + span * 0.1;
  const range = hi - lo || 1;

  const x = (index: number) =>
    PAD_X +
    (points.length === 1
      ? (W - 2 * PAD_X) / 2
      : (index / (points.length - 1)) * (W - 2 * PAD_X));
  const y = (value: number) =>
    H - PAD_Y - ((value - lo) / range) * (H - 2 * PAD_Y);

  const runs: { index: number; value: number }[][] = [];
  for (const point of valid) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && point.index === lastRun[lastRun.length - 1].index + 1) {
      lastRun.push(point);
    } else {
      runs.push([point]);
    }
  }

  const pathFor = (run: { index: number; value: number }[]) =>
    run
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${x(point.index).toFixed(1)},${y(point.value).toFixed(1)}`,
      )
      .join(' ');

  const active =
    hover && hover.index >= 0 && hover.index < points.length && hover.width > 0
      ? hover
      : null;
  const activePoint = active
    ? valid.find((point) => point.index === active.index) ?? null
    : null;

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const plotWidth = ((W - 2 * PAD_X) / W) * rect.width;
    const plotLeft = (PAD_X / W) * rect.width;
    const rel = Math.min(
      Math.max(event.clientX - rect.left - plotLeft, 0),
      plotWidth,
    );
    const rawIndex =
      points.length === 1
        ? 0
        : Math.round((rel / plotWidth) * (points.length - 1));
    const target = Math.min(Math.max(rawIndex, 0), points.length - 1);
    const nearest = valid.reduce((best, point) =>
      Math.abs(point.index - target) < Math.abs(best.index - target)
        ? point
        : best,
    );
    setHover({
      index: nearest.index,
      left: (x(nearest.index) / W) * rect.width,
      top: (y(nearest.value) / H) * rect.height,
      width: rect.width,
    });
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums text-white/35">
        <span>{format(max)}</span>
        <span>{format(min)}</span>
      </div>
      <div
        className="relative"
        onPointerMove={handleMove}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Chart from ${points[0].label} to ${points[points.length - 1].label}`}
          className="block w-full"
          style={{ height }}
        >
          <line
            x1={0}
            x2={W}
            y1={H - PAD_Y}
            y2={H - PAD_Y}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {runs.map((run, runIndex) => {
            const line = pathFor(run);
            return (
              <g key={`run-${runIndex}`}>
                {run.length > 1 && (
                  <>
                    <path
                      d={`${line} L${x(run[run.length - 1].index).toFixed(1)},${H - PAD_Y} L${x(run[0].index).toFixed(1)},${H - PAD_Y} Z`}
                      fill="rgba(212,85,16,0.12)"
                    />
                    <path
                      d={line}
                      fill="none"
                      stroke="#D45510"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}
              </g>
            );
          })}
          {active && (
            <line
              x1={x(active.index)}
              x2={x(active.index)}
              y1={0}
              y2={H}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          )}
          {valid.length === 1 ? (
            <circle
              cx={x(valid[0].index)}
              cy={y(valid[0].value)}
              r={4}
              fill="#FF8C00"
            />
          ) : (
            valid.map((point) => (
              <circle
                key={`dot-${point.index}`}
                cx={x(point.index)}
                cy={y(point.value)}
                r={1.8}
                fill="#FF8C00"
              />
            ))
          )}
        </svg>
        {activePoint && active && (
          <>
            <span
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg-card bg-orange-warm"
              style={{ left: active.left, top: active.top }}
            />
            <HoverTooltip
              label={activePoint.label}
              value={format(activePoint.value)}
              left={active.left}
              top={active.top}
              width={active.width}
            />
          </>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-white/30">
        <span>{points[0].label}</span>
        {points.length > 2 && (
          <span>{points[Math.floor(points.length / 2)].label}</span>
        )}
        <span>{points[points.length - 1].label}</span>
      </div>
    </div>
  );
}

export function BarChart({
  points,
  format = formatInt,
  height = 140,
  emptyText = 'No data yet.',
}: {
  points: { label: string; value: number }[];
  format?: (value: number) => string;
  height?: number;
  emptyText?: string;
}) {
  const barsRef = useRef<HTMLDivElement | null>(null);
  const [hover, setHover] = useState<{
    index: number;
    left: number;
    top: number;
    width: number;
  } | null>(null);

  const total = points.reduce((sum, point) => sum + point.value, 0);
  if (!points.length || total === 0) return <EmptyText>{emptyText}</EmptyText>;

  const max = Math.max(...points.map((point) => point.value), 1);
  const n = points.length;
  const labelIndices =
    n <= 4
      ? points.map((_, index) => index)
      : [
          0,
          Math.floor((n - 1) / 3),
          Math.floor((2 * (n - 1)) / 3),
          n - 1,
        ];

  const active =
    hover && hover.index >= 0 && hover.index < points.length ? hover : null;
  const activePoint = active ? points[active.index] : null;

  const handleEnter = (
    event: ReactPointerEvent<HTMLDivElement>,
    index: number,
  ) => {
    const container = barsRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cell = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const value = points[index].value;
    const pct = value > 0 ? Math.max(2.5, (value / max) * 100) : 0;
    setHover({
      index,
      left: cell.left - rect.left + cell.width / 2,
      top: rect.height * (1 - pct / 100),
      width: rect.width,
    });
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[11px] tabular-nums text-white/35">
        <span>Peak {format(max)}</span>
        <span>Total {format(total)}</span>
      </div>
      <div
        ref={barsRef}
        className="relative flex items-end gap-[3px]"
        style={{ height }}
        onPointerLeave={() => setHover(null)}
      >
        {points.map((point, index) => {
          const pct =
            point.value > 0 ? Math.max(2.5, (point.value / max) * 100) : 0;
          const isActive = active?.index === index;
          return (
            <div
              key={`${point.label}-${index}`}
              className="group relative h-full flex-1"
              onPointerEnter={(event) => handleEnter(event, index)}
            >
              <div
                className={`absolute inset-x-0 bottom-0 rounded-t-[2px] transition-colors ${
                  isActive
                    ? 'bg-orange-warm'
                    : 'bg-orange/75 group-hover:bg-orange-warm'
                }`}
                style={{ height: `${pct}%` }}
              />
            </div>
          );
        })}
        {activePoint && active && (
          <HoverTooltip
            label={activePoint.label}
            value={format(activePoint.value)}
            left={active.left}
            top={active.top}
            width={active.width}
          />
        )}
      </div>
      <div className="mt-2 flex justify-between text-[11px] tabular-nums text-white/30">
        {labelIndices.map((index) => (
          <span key={index}>{points[index].label}</span>
        ))}
      </div>
    </div>
  );
}
