import React from 'react';

export const edge = '#344957';
export const steel = 'url(#bench-steel)';
export const shaft = 'url(#bench-shaft)';
export const enamel = 'url(#enamel)';
export const glass = 'url(#bench-glass)';
export const brassMetal = 'url(#bronze)';
export const water = 'url(#water)';
export const ink = 'var(--svg-text)';
export const muted = 'var(--svg-text-muted)';
export const mono = 'var(--font-mono)';
export const blue = '#246e98';
export const red = '#b34e33';
export const green = '#187d73';
export const brass = '#af7025';

type Location = { x: number; y: number };
type Mount = Location & { rotate?: number; scale?: number };
type Finish = [number, string, number?][];

function Finish({
  id,
  stops,
  horizontal = false,
}: {
  id: string;
  stops: Finish;
  horizontal?: boolean;
}) {
  return (
    <linearGradient id={id} x2={horizontal ? 0 : 1} y2={horizontal ? 1 : 0}>
      {stops.map(([offset, color, opacity]) => (
        <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
      ))}
    </linearGradient>
  );
}

// Across a cylindrical surface, the softbox reflection sits above the centreline.
// Profiles are rotated with the part, including in a standalone vector export.
const stainless: Finish = [
  [0, '#506270'],
  [0.05, '#b0bec6'],
  [0.19, '#ecf1f2'],
  [0.24, '#ffffff'],
  [0.32, '#e3ebee'],
  [0.56, '#a7b5bf'],
  [0.69, '#788995'],
  [0.83, '#53636f'],
  [0.94, '#9eafb8'],
  [1, '#d6e1e5'],
];
const bronze: Finish = [
  [0, '#704526'],
  [0.16, '#e8b973'],
  [0.27, '#fff0be'],
  [0.43, '#e7b675'],
  [0.73, '#9b612d'],
  [0.89, '#704322'],
  [1, '#f4ce88'],
];
const pane: Finish = [
  [0, '#284961', 0.45],
  [0.035, '#e9ffff', 0.8],
  [0.08, '#3d778a', 0.2],
  [0.14, 'white', 0.16],
  [0.155, 'white', 0.68],
  [0.205, 'white', 0.26],
  [0.28, 'white', 0.05],
  [0.65, 'white', 0],
  [0.87, '#163d54', 0.18],
  [0.94, 'white', 0.45],
  [1, '#315266', 0.37],
];
export function Materials() {
  return (
    <>
      <Finish id="bench-steel" stops={stainless} horizontal />
      <Finish id="bench-shaft" stops={stainless} />
      <Finish id="bronze" stops={bronze} horizontal />
      <Finish id="bench-glass" stops={pane} />
      <Finish id="sleeve" stops={pane} horizontal />
      <Finish
        id="enamel"
        horizontal
        stops={[
          [0, '#1a3949'],
          [0.15, '#36627a'],
          [0.26, '#527c8e'],
          [0.45, '#25536a'],
          [0.82, '#102c40'],
          [1, '#29556b'],
        ]}
      />
      <Finish
        id="water"
        horizontal
        stops={[
          [0, '#abdae1'],
          [1, '#639cb4'],
        ]}
      />
      <Finish
        id="studio"
        horizontal
        stops={[
          [0, 'var(--svg-bg)'],
          [0.82, 'var(--svg-surface)'],
          [1, 'var(--svg-surface-alt)'],
        ]}
      />
      <radialGradient id="bench-shadow">
        <stop stopColor="#152d3b" stopOpacity=".4" />
        <stop offset="1" stopColor="#24374d" stopOpacity="0" />
      </radialGradient>
      <pattern id="section" width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill="#e2e9eb" />
        <path d="M0 5L5 0" stroke="#687b86" strokeWidth=".85" />
      </pattern>
    </>
  );
}

export function Bolt({ x, y, scale = 1 }: Location & { scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy=".7" r="4.5" fill="#193447" opacity=".65" />
      <path d="M-4 0l2 -3.5h4L4 0 2 3.5H-2Z" stroke={edge} strokeWidth=".55" fill={steel} />
      <circle r="1.6" fill="#344651" />
    </g>
  );
}

export function Union({ x, y, rotate = 0, scale = 1, gold = false }: Mount & { gold?: boolean }) {
  const metal = gold ? brassMetal : steel;
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
      stroke={edge}
      strokeWidth=".8"
    >
      <rect x="-14" y="-10" width="28" height="20" fill={metal} />
      <path d="M-12 -10v20M-9 -10v20M6 -10v20M9 -10v20M12 -10v20" opacity=".6" />
      <path d="M-7 -10L-5 -13H4L6 -10V10L4 13H-5L-7 10Z" fill={metal} />
      <path d="M-7 -6.5H6M-7 6.5H6" />
      <path d="M-5 -12V12" stroke="#fff" opacity=".5" />
    </g>
  );
}

export function Flange({ x, y, h, rotate = 0 }: Mount & { h: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} stroke={edge} strokeWidth=".85">
      <rect x="-3" y={2 - h / 2} width="6" height={h - 4} fill="#152d3b" />
      {[-1, 1].map((i) => (
        <g key={i} transform={`scale(${i} 1)`}>
          <path d={`M2 ${-h / 2}h7l1 2v${h - 4}l-1 2H2Z`} fill={steel} />
          <path d={`M4 ${1 - h / 2}v${h - 2}`} stroke="white" opacity=".6" />
          {[-1, 1].map((j) => (
            <g key={j} transform={`translate(10 ${j * (h / 2 - 6)})`}>
              <rect x="0" y="-2" width="8" height="4" fill={steel} />
              <rect x="1" y="-4" width="5" height="8" fill={steel} />
              <path d="M1 1.5h5" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

export function Rail({ x, y, w }: Location & { w: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={w / 2} cy="17" rx={w * 0.64} ry="9" fill="url(#bench-shadow)" />
      {[18, w - 18].map((cx) => (
        <g key={cx}>
          <rect x={cx - 12} y="10" width="24" height="7" rx="2" fill="#192e3b" />
        </g>
      ))}
      <rect width={w} height="12" rx="1" fill={steel} stroke={edge} />
      <path d={`M2 6h${w - 4}`} stroke="#263f50" strokeWidth="3" />
      {[18, w - 18].map((cx) => (
        <Bolt key={cx} x={cx} y={6} scale={0.8} />
      ))}
      {[0, w - 5].map((a) => (
        <rect key={a} x={a} width="5" height="12" fill="#294556" />
      ))}
    </g>
  );
}

export function Stand({ x, y, base, width = 54 }: Location & { base: number; width?: number }) {
  return (
    <g transform={`translate(${x} ${base})`} stroke={edge} strokeWidth=".9">
      <rect x="-9" y={y - base} width="18" height={base - y} fill={shaft} />
      <path d={`M-2 ${y - base}V0M3 ${y - base}V0`} opacity=".5" />
      <path d={`M-10 -24L${4 - width / 2} -4H${width / 2 - 4}L10 -24V-5H-10Z`} fill={enamel} />
      <rect x={-width / 2} y="-6" width={width} height="6" fill={steel} />
      {[-1, 1].map((i) => (
        <rect key={i} x={i * (width / 2 - 6) - 3} y="-9" width="6" height="3" fill={steel} />
      ))}
    </g>
  );
}

export function Arrow({ x, y, rotate = 0, scale = 1, color = ink }: Mount & { color?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
      d="M-12 -1H3V-4.5L13 0 3 4.5V1H-12Z"
      fill={color}
    />
  );
}

export function Readout({
  x,
  y,
  label,
  value,
  align = 'start',
  color = muted,
}: Location & {
  label: string;
  value: string;
  align?: 'start' | 'middle' | 'end';
  color?: string;
}) {
  return (
    <g transform={`translate(${x} ${y})`} textAnchor={align}>
      <text fontSize="11" fontWeight="700" letterSpacing="1.4" fill={muted}>
        {label}
      </text>
      <text y="21" fontSize="16" fontFamily={mono} fill={ink}>
        {value}
      </text>
      <path
        d={align === 'end' ? 'M-1 30h-24' : align === 'middle' ? 'M-12 30h24' : 'M1 30h24'}
        stroke={color}
        strokeWidth="2"
      />
    </g>
  );
}

export function Leader({
  x,
  y,
  toX,
  toY,
  color = muted,
}: Location & { toX: number; toY: number; color?: string }) {
  return (
    <g stroke={color} strokeWidth="1" fill="none">
      <path
        d={`M${x} ${y}L${x + Math.sign(toX - x) * Math.min(Math.abs(toX - x), Math.abs(toY - y))} ${toY}H${toX}`}
      />
      <circle cx={x} cy={y} r="2.6" fill="var(--svg-bg)" />
    </g>
  );
}

export function Valve({ x, y, scale = 1, rotate = 0 }: Mount) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
      stroke={edge}
      strokeWidth="1"
    >
      <path d="M-29 -12H-14Q0 -24 14 -12H29V12H14Q0 28 -14 12H-29Z" fill={brassMetal} />
      <rect x="-4" y="-50" width="8" height="32" fill={shaft} />
      <path d="M-14 -11L-10 -33H10L14 -11Z" fill={brassMetal} />
      <Union x={0} y={-30} rotate={90} gold scale={0.92} />
      <rect x="-24" y="-53" width="48" height="7" rx="3" fill="#ad452c" />
      <path d="M-20 -51H20" stroke="#f59b6f" />
      <rect x="-5" y="-56" width="10" height="4" fill={steel} />
      {[-1, 1].map((i) => (
        <Union key={i} x={i * 29} y={0} scale={1.1} />
      ))}
      <Bolt x={0} y={2} scale={1.45} />
    </g>
  );
}

export function Motor({ x, y, rotate = 0, scale = 1 }: Mount) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}
      stroke={edge}
      strokeWidth="1"
    >
      <rect x="-60" y="-8" width="44" height="16" fill={steel} />
      <rect x="-40" y="-24" width="78" height="48" rx="8" fill={enamel} />
      <path d="M28 -24h13q7 0 7 8v32q0 8 -7 8H28Z" fill={enamel} />
      <rect x="-35" y="-26" width="62" height="52" rx="3" fill={enamel} />
      {Array.from({ length: 9 }, (_, k) => (
        <g key={k} transform={`translate(0 ${k * 5 - 20})`}>
          <path d="M-32 0H24M34 0H43" stroke="#0d2b3e" strokeWidth="2.7" />
          <path d="M-32 -1.4H24" stroke="#7595a0" />
        </g>
      ))}
      <rect x="-46" y="-20" width="7" height="40" fill={steel} />
      <rect x="-15" y="-33" width="27" height="12" fill={enamel} />
      <rect x="-19" y="-35" width="35" height="4" fill={steel} />
      <rect x="-20" y="-8" width="27" height="15" rx="1" fill="#b3c5cc" />
      <path d="M-16 -4H3M-16 0H-2M-16 3H3" />
    </g>
  );
}

export function Display({
  x,
  y,
  label,
  value,
  width = 132,
}: Location & { label: string; value: string; width?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} textAnchor="middle">
      <rect x={-width / 2} y="-29" width={width} height="58" rx="4" fill={steel} stroke={edge} />
      <rect x={3 - width / 2} y="-26" width={width - 6} height="52" rx="2" fill="#1f3544" />
      <rect
        x={10 - width / 2}
        y="-4"
        width={width - 20}
        height="24"
        fill="#102432"
        stroke="#426071"
      />
      <text y="-11" letterSpacing="1.2" fontSize="10" fill="#e2ebed">
        {label}
      </text>
      <text y="13" fontFamily={mono} fontSize={value.length > 11 ? 13 : 16} fill="#afe6dc">
        {value}
      </text>
      {[-1, 1].map((i) => (
        <Bolt key={i} x={i * (width / 2 - 10)} y={-17} scale={0.65} />
      ))}
    </g>
  );
}
