'use client';

import React from 'react';
import { Materials, ink } from './apparatus';

const SurfaceMaterials = React.memo(Materials);

export function Gradient({
  id,
  colors,
  vertical = false,
}: {
  id: string;
  colors: string[];
  vertical?: boolean;
}) {
  return (
    <linearGradient id={id} x2={vertical ? 0 : 1} y2={vertical ? 1 : 0}>
      {colors.map((color, i) => (
        <stop key={i} offset={i / Math.max(1, colors.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  );
}

/** One apparatus is mounted per workbench. Keep all materials in the exported SVG. */
export function Bench({
  label,
  height = 312,
  children,
  readings,
}: {
  label: string;
  height?: number;
  children: React.ReactNode;
  readings: Record<string, string>;
}) {
  return (
    <>
      <div className="bench-window" role="region" aria-label="Apparatus drawing" tabIndex={0}>
        <svg
          className="bench-drawing"
          width="100%"
          viewBox={'0 0 800 ' + height}
          role="img"
          aria-label={label}
          fontFamily="var(--font-sans)"
          fontSize={13}
          fontWeight={600}
          fill={ink}
        >
          <title>{label}</title>
          <defs>
            <SurfaceMaterials />
          </defs>
          <rect width="800" height={height} fill="url(#studio)" />
          {children}
        </svg>
      </div>
      <dl className="bench-mobile">
        {Object.entries(readings).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function Pipe({
  d,
  color = '#5089a6',
  w = 18,
  rate = 0,
}: {
  d: string;
  color?: string;
  w?: number;
  rate?: number;
}) {
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={d} stroke="#364f60" strokeWidth={w + 2} />
      <path d={d} stroke="#acbcc8" strokeWidth={w} />
      <path d={d} stroke={color} strokeWidth={w * 0.72} />
      <path
        d={d}
        stroke="#183043"
        opacity=".24"
        strokeWidth={w * 0.18}
        transform={`translate(0 ${w * 0.28})`}
      />
      <path
        d={d}
        stroke="white"
        opacity=".6"
        strokeWidth={w * 0.14}
        transform={`translate(${-w * 0.23} ${-w * 0.23})`}
      />
      {rate > 0 && <Flow d={d} rate={rate} />}
    </g>
  );
}

/** Relative motion cue. Rate is scaled to each experiment, never a transit time. */
export function Flow({ d, rate, color = 'white' }: { d: string; rate: number; color?: string }) {
  if (!(rate > 0)) return null;
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth="1.7"
      strokeLinecap="round"
      opacity=".86"
      strokeDasharray="10 22"
      className="bench-flow"
      style={{ animationDuration: 0.32 + 1.7 / (1 + rate * 4) + 's' }}
    />
  );
}

export function Probe({
  x,
  y,
  w,
  h,
  fraction,
  onChange,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fraction: number;
  onChange?: (v: number) => void;
}) {
  function sample(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    onChange?.(
      Math.round(100 * Math.max(0, Math.min(1, (e.clientX - box.left) / box.width))) / 100,
    );
  }
  return (
    <g>
      <g transform={`translate(${x + w * fraction} ${y})`}>
        <path d={`M0 -10V${h + 10}`} stroke="white" strokeWidth="3" />
        <path d={`M0 -10V${h + 10}`} stroke="#142f48" strokeWidth="1.3" />
        <path d={`M-7 -17h14L0 -7Z M-7 ${h + 17}h14l-7 -10Z`} fill={ink} />
      </g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="transparent"
        cursor="crosshair"
        onPointerDown={sample}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) sample(e);
        }}
      />
    </g>
  );
}

export function Inspect({
  label,
  value,
  max = 100,
  min = 0,
  onChange,
  children,
}: {
  label: string;
  value: number;
  max?: number;
  min?: number;
  onChange?: (value: number) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bench-inspect">
      <label>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange?.(+e.target.value)}
        />
      </label>
      <output>{children}</output>
    </div>
  );
}

export function Notes({ children }: { children: React.ReactNode }) {
  return <div className="bench-notes">{children}</div>;
}

export function NoSample() {
  return (
    <p className="p-6 text-sm" role="status">
      Check the highlighted inputs to restore the apparatus and calculated readings.
    </p>
  );
}
