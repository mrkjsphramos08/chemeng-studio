'use client';

import React from 'react';

export const ink = 'var(--svg-text)';
export const muted = 'var(--svg-text-muted)';
export const steel = 'url(#bench-steel)';
export const shaft = 'url(#bench-shaft)';
export const glass = 'url(#bench-glass)';
export const blue = '#087bac';
export const red = '#d54c28';
export const green = '#008473';
export const brass = '#b56a14';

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
  const metal = ['#41566b', '#aabbca', '#f8fcff', '#cad7df', '#93a6b8', '#526578', '#a5b7c5'];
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
            <Gradient id="bench-steel" vertical colors={metal} />
            <Gradient id="bench-shaft" colors={metal} />
            <linearGradient id="bench-glass">
              {[
                [0, 0.02],
                [0.06, 0.38],
                [0.12, 0.08],
                [0.17, 0.58],
                [0.22, 0.12],
                [0.7, 0.02],
                [0.85, 0.18],
                [0.92, 0.52],
                [1, 0.06],
              ].map(([x, a]) => (
                <stop key={x} offset={x} stopColor="white" stopOpacity={a} />
              ))}
            </linearGradient>
            <pattern id="bench-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M24 0H0V24" fill="none" stroke="var(--svg-grid)" strokeWidth="1" />
            </pattern>
            <radialGradient id="bench-shadow">
              <stop stopColor="#24374d" stopOpacity=".26" />
              <stop offset="1" stopColor="#24374d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="800" height={height} fill="var(--svg-surface)" />
          <rect width="800" height={height} fill="url(#bench-grid)" />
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

export function Support({
  x,
  y,
  base = 255,
  width = 44,
}: {
  x: number;
  y: number;
  base?: number;
  width?: number;
}) {
  return (
    <g transform={`translate(${x} ${base})`} stroke="#435969">
      <ellipse cy="6" rx={width * 1.4} ry="10" fill="url(#bench-shadow)" stroke="none" />
      <rect x={-width * 0.25} y={y - base} width={width * 0.5} height={base - y} fill={shaft} />
      <rect x={-width * 0.5} y="-4" width={width} height="9" rx="2" fill={steel} />
      {[-1, 1].map((i) => (
        <rect key={i} x={width * i * 0.39 - 2} y="-7" width="4" height="3" fill="#617383" />
      ))}
    </g>
  );
}

export function Pipe({
  d,
  color = blue,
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
      <path d={d} stroke="#42586b" strokeWidth={w + 2} />
      <path d={d} stroke="#cbd9e4" strokeWidth={w} />
      <path d={d} stroke={color} strokeWidth={w * 0.68} />
      <path d={d} stroke="white" opacity=".32" strokeWidth={w * 0.15} transform="translate(-1 -2)" />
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
      strokeWidth="2.5"
      strokeLinecap="round"
      opacity=".86"
      strokeDasharray="7 25"
      className="bench-flow"
      style={{ animationDuration: 0.32 + 1.7 / (1 + rate * 4) + 's' }}
    />
  );
}

export function Collar({
  x,
  y,
  h = 52,
  rotate = 0,
}: {
  x: number;
  y: number;
  h?: number;
  rotate?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} stroke="#43576a">
      <rect x="-10" y={-h / 2} width="20" height={h} rx="3" fill={steel} />
      <path d={`M0 ${-h / 2}v${h}`} strokeWidth="2" />
      {[-1, 1].map((i) => (
        <rect key={i} x="-13" width="26" height="5" y={i * (h / 2 - 6) - 2.5} rx="1" fill={steel} />
      ))}
    </g>
  );
}

export function Tag({
  x,
  y,
  label,
  value,
  color = muted,
}: {
  x: number;
  y: number;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} textAnchor="middle">
      <text y="-10" fontSize="12" letterSpacing="1" fill={muted}>
        {label}
      </text>
      <text y="12" fontFamily="var(--font-mono)" fontWeight="600" fontSize="16" fill={ink}>
        {value}
      </text>
      <path d="M-16 22h32" stroke={color} strokeWidth="3" />
    </g>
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
    onChange?.(Math.round(100 * Math.max(0, Math.min(1, (e.clientX - box.left) / box.width))) / 100);
  }
  return (
    <g>
      <g transform={`translate(${x + w * fraction} ${y})`}>
        <path d={`M0 -10V${h + 10}`} stroke="white" strokeWidth="4" />
        <path d={`M0 -10V${h + 10}`} stroke="#142f48" strokeWidth="2" />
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
