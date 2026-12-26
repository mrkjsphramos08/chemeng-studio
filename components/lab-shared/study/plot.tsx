'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, type Figure } from '@/lib/study/model';

const colors = [
  'var(--lab-accent)',
  'var(--study-secondary)',
  'var(--svg-text-muted)',
  'var(--svg-text-muted)',
  'var(--svg-text-muted)',
  'var(--lab-accent)',
  'var(--svg-text)',
  'var(--study-secondary)',
];
const dashes = ['', '7 4', '2 4', '5 3', '9 3 2 3', '11 5'];
const top = 16,
  bottom = 194,
  left = 64;

function nearest(rows: Figure['rows'], x: number) {
  let a = 0,
    b = rows.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (rows[m][0] < x) a = m;
    else b = m;
  }
  return x - rows[a][0] <= rows[b][0] - x ? a : b;
}

function geometry(data: Figure, width: number) {
  const { rows, series, steps, dots } = data;
  const lo = rows[0][0],
    hi = rows[rows.length - 1][0];
  let min = Infinity,
    max = -Infinity;
  for (const row of rows)
    for (const value of row.slice(1)) {
      if (value !== null && Number.isFinite(value)) {
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
  if (!Number.isFinite(min)) {
    min = 0;
    max = 1;
  }
  if (max === min) {
    min = Math.min(0, min);
    max = Math.max(0, max) || 1;
  }
  const right = width - 19;
  const x = (n: number) => left + ((right - left) * (n - lo)) / (hi - lo || 1);
  const y = (n: number) => bottom - ((bottom - top) * (n - min)) / (max - min);
  const lines = series.map((label, j) => {
    let path = '',
      start = true;
    for (const row of rows) {
      const v = row[j + 1];
      if (v === null || !Number.isFinite(v)) {
        start = true;
        continue;
      }
      const a = x(row[0]).toFixed(2),
        b = y(v).toFixed(2);
      path += start
        ? 'M' + a + ',' + b
        : steps?.includes(j)
          ? 'H' + a + 'V' + b
          : 'L' + a + ',' + b;
      start = false;
    }
    if (dots?.includes(j))
      return (
        <g key={label} fill={colors[j]}>
          {rows.map(
            (row, k) =>
              row[j + 1] !== null && (
                <circle
                  key={k}
                  cx={x(row[0])}
                  cy={y(row[j + 1]!)}
                  r={series.length > 3 ? 5 : 2.3}
                />
              ),
          )}
        </g>
      );
    return (
      <path
        key={label}
        d={path}
        fill="none"
        stroke={colors[j]}
        strokeWidth={j ? 2 : 2.6}
        strokeDasharray={dashes[j]}
      />
    );
  });
  return { min, max, lo, hi, right, x, y, lines };
}

export function Plot({ data }: { data: Figure }) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(520);
  const [hovering, setHovering] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => {
      if (e.contentRect.width) setWidth(e.contentRect.width);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const { rows, marker, series } = data;
  const { min, max, lo, hi, x, y, right, lines } = useMemo(
    () => geometry(data, width),
    [data, width],
  );
  const selected = index === null ? nearest(rows, marker) : Math.min(index, rows.length - 1);
  const point = rows[selected];
  const inspect = (e: React.PointerEvent<SVGSVGElement>) => {
    setHovering(true);
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setIndex(nearest(rows, lo + ((hi - lo) * (px - left)) / (right - left)));
  };
  const ticks = Math.min(width < 395 ? 2 : 4, data.discrete ? rows.length - 1 : Infinity);
  const readout = [
    data.x + ' ' + fmt(point[0], 6),
    ...series.map((s, j) => s + ' ' + fmt(point[j + 1], 6)),
  ].join(', ');
  return (
    <figure className="study-plot" data-testid="study-plot">
      <figcaption>{data.title}</figcaption>
      <div className="study-axes">
        <span>{data.y}</span>
        <button onClick={() => setIndex(null)} title="Return to reference point">
          {data.markerLabel} · {fmt(marker, 5)}
        </button>
      </div>
      <div className="study-plane">
        <svg
          ref={ref}
          onPointerLeave={() => setHovering(false)}
          width="100%"
          height="224"
          role="img"
          aria-label={data.title + '. ' + readout}
          onPointerMove={inspect}
          onPointerDown={inspect}
        >
          {Array.from({ length: 5 }, (_, k) => {
            const n = min + ((max - min) * k) / 4;
            return (
              <g key={k}>
                <line x1={left} x2={right} y1={y(n)} y2={y(n)} stroke="var(--study-rule)" />
                <text x={left - 8} y={y(n) + 4} textAnchor="end">
                  {fmt(n, 4)}
                </text>
              </g>
            );
          })}
          {Array.from({ length: ticks + 1 }, (_, k) => {
            const n = data.discrete
              ? Math.round(lo + ((hi - lo) * k) / ticks)
              : lo + ((hi - lo) * k) / ticks;
            return (
              <g key={k}>
                <line x1={x(n)} x2={x(n)} y1={top} y2={bottom} stroke="var(--svg-grid)" />
                <text
                  x={x(n)}
                  y={213}
                  textAnchor={k === ticks ? 'end' : k === 0 ? 'start' : 'middle'}
                >
                  {fmt(n, 4)}
                </text>
              </g>
            );
          })}
          <line
            x1={x(marker)}
            x2={x(marker)}
            y1={top}
            y2={bottom}
            stroke={colors[0]}
            strokeDasharray="4 3"
          />
          <path d={`M${x(marker) - 5} 5h10l-5 7Z`} fill={colors[0]} />
          {lines}
          <line
            x1={x(point[0])}
            x2={x(point[0])}
            y1={top}
            y2={bottom}
            stroke="var(--svg-text-muted)"
            opacity=".65"
          />
          {series.map(
            (label, j) =>
              point[j + 1] !== null && (
                <circle
                  key={label}
                  cx={x(point[0])}
                  cy={y(point[j + 1]!)}
                  r={Math.max(3, 5 - j)}
                  stroke="var(--svg-bg)"
                  strokeWidth={1.5}
                  fill={colors[j]}
                />
              ),
          )}
        </svg>
        {hovering && (
          <div
            className="study-tip"
            role="tooltip"
            style={
              x(point[0]) > (left + right) / 2
                ? { right: width - x(point[0]) + 6 }
                : { left: x(point[0]) + 6 }
            }
          >
            <b>
              {data.x} · {fmt(point[0], 5)}
            </b>
            {series.map((label, j) => (
              <div key={label}>
                {label} · {fmt(point[j + 1], 5)}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="study-x">{data.x}</div>
      <input
        type="range"
        aria-label={'Inspect ' + data.x}
        min={0}
        max={rows.length - 1}
        value={selected}
        aria-valuetext={readout}
        onChange={(e) => setIndex(+e.target.value)}
      />
      <div className="study-readout" role="status">
        <b>x = {fmt(point[0], 6)}</b>
        {series.map((label, j) => (
          <span key={label}>
            <svg width="20" height="10" aria-hidden="true">
              {data.dots?.includes(j) ? (
                <circle cx={10} cy={5} r={3} fill={colors[j]} />
              ) : (
                <path
                  d="M0 5h20"
                  stroke={colors[j]}
                  strokeWidth={2.5}
                  strokeDasharray={dashes[j]}
                />
              )}
            </svg>
            {label} <b>{fmt(point[j + 1], 6)}</b>
          </span>
        ))}
      </div>
      <p>{data.note}</p>
    </figure>
  );
}
