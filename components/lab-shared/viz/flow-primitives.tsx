'use client';

import React from 'react';
import { useStudioMotion } from '../studio-providers';

export interface FlowStreamPathProps {
  /** SVG path definition `d` */
  d: string;
  /** Stroke color (CSS color or var) */
  stroke: string;
  /** Stroke width in SVG user units */
  strokeWidth?: number;
  /** Normalized physical flow speed in [0, 1] (0 = stagnant, 1 = fastest) */
  flowSpeedNorm?: number;
  /** Flow travel direction along path */
  direction?: 'forward' | 'reverse';
  /** Dash pattern length (dash, gap) */
  dashArray?: string;
  /** Optional explicit opacity */
  opacity?: number;
  /** Optional explicit paused override */
  paused?: boolean;
  /** Optional SVG markerEnd id */
  markerEnd?: string;
  /** Optional SVG markerStart id */
  markerStart?: string;
}

/**
 * GPU-composited flowing fluid stream overlay using CSS stroke-dashoffset keyframes.
 * Speed is strictly computed from `flowSpeedNorm` (0..1); falls back to crisp static dashes
 * when motion is paused or `prefers-reduced-motion: reduce` is active.
 */
export function FlowStreamPath({
  d,
  stroke,
  strokeWidth = 2.5,
  flowSpeedNorm = 0.5,
  direction = 'forward',
  dashArray = '10 14',
  opacity = 0.9,
  paused = false,
  markerEnd,
  markerStart,
}: FlowStreamPathProps) {
  const { effectiveMotionActive } = useStudioMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(flowSpeedNorm) ? flowSpeedNorm : 0));
  const isFlowing = effectiveMotionActive && !paused && clamped > 0.01;
  // Map speed 0.05..1.0 -> duration 3.2s..0.48s
  const durationSec = Math.max(0.45, Math.min(3.4, 3.2 - clamped * 2.72));

  return (
    <path
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeDasharray={dashArray}
      opacity={opacity}
      markerEnd={markerEnd}
      markerStart={markerStart}
      className={
        isFlowing
          ? direction === 'forward'
            ? 'viz-flow-forward'
            : 'viz-flow-reverse'
          : undefined
      }
      style={
        isFlowing
          ? ({ '--viz-duration': `${durationSec.toFixed(2)}s` } as React.CSSProperties)
          : undefined
      }
    />
  );
}

/**
 * Perceptually calibrated thermal color mapping (blue -> cyan -> amber -> crimson)
 * from a temperature T in [minT, maxT].
 */
export function temperatureToThermalColor(T: number, minT: number, maxT: number): string {
  const span = Math.max(1e-6, maxT - minT);
  const t = Math.max(0, Math.min(1, (T - minT) / span));

  // Piecewise RGB stops:
  // 0.00 -> #2563eb (37, 99, 235)
  // 0.35 -> #0891b2 (8, 145, 178)
  // 0.68 -> #f59e0b (245, 158, 11)
  // 1.00 -> #dc2626 (220, 38, 38)
  const stops: [number, [number, number, number]][] = [
    [0.0, [37, 99, 235]],
    [0.35, [8, 145, 178]],
    [0.68, [245, 158, 11]],
    [1.0, [220, 38, 38]],
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const f = (t - t0) / Math.max(1e-6, t1 - t0);
      const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
      const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
      const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
      return `rgb(${r}, ${g}, ${b})`;
    }
  }
  return 'rgb(220, 38, 38)';
}

export interface ThermalGradientDefProps {
  id: string;
  /** Ordered array of temperatures along the exchanger axis */
  temperatures: number[];
  /** Overall thermal scale bounds for consistent color perception */
  minTemp: number;
  maxTemp: number;
  x1?: string;
  y1?: string;
  x2?: string;
  y2?: string;
}

/**
 * Generates a continuous SVG `<linearGradient>` directly from solver axial temperatures.
 */
export function ThermalGradientDef({
  id,
  temperatures,
  minTemp,
  maxTemp,
  x1 = '0%',
  y1 = '0%',
  x2 = '100%',
  y2 = '0%',
}: ThermalGradientDefProps) {
  const sampleCount = Math.min(8, Math.max(2, temperatures.length));
  const stops: { offset: string; color: string }[] = [];

  for (let i = 0; i < sampleCount; i++) {
    const frac = sampleCount === 1 ? 0 : i / (sampleCount - 1);
    const idx = Math.min(
      temperatures.length - 1,
      Math.max(0, Math.round(frac * (temperatures.length - 1)))
    );
    const T = temperatures[idx] ?? minTemp;
    stops.push({
      offset: `${(frac * 100).toFixed(1)}%`,
      color: temperatureToThermalColor(T, minTemp, maxTemp),
    });
  }

  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map((s) => (
        <stop key={s.offset} offset={s.offset} stopColor={s.color} />
      ))}
    </linearGradient>
  );
}

export interface ProcessCalloutTagProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  label: string;
  value: string;
  accentColor?: string;
  align?: 'start' | 'middle';
}

/**
 * Crisp SVG process tag callout box honoring Light/Dark CSS variables.
 */
export function ProcessCalloutTag({
  x,
  y,
  width = 104,
  height = 38,
  label,
  value,
  accentColor = 'var(--lab-accent)',
  align = 'middle',
}: ProcessCalloutTagProps) {
  const rx = align === 'middle' ? x - width / 2 : x;
  const textX = rx + width / 2;

  return (
    <g>
      <rect
        x={rx}
        y={y}
        width={width}
        height={height}
        rx={7}
        fill="var(--svg-callout-bg)"
        stroke="var(--svg-callout-border)"
        strokeWidth={1.2}
      />
      <rect x={rx} y={y + 6} width={3} height={height - 12} rx={1.5} fill={accentColor} />
      <text
        x={textX + 1.5}
        y={y + 14}
        textAnchor="middle"
        fill="var(--svg-text-muted)"
        fontSize={9.5}
        fontWeight={600}
        fontFamily="var(--font-sans), sans-serif"
      >
        {label}
      </text>
      <text
        x={textX + 1.5}
        y={y + 29}
        textAnchor="middle"
        fill="var(--svg-text)"
        fontSize={11}
        fontWeight={700}
        fontFamily="var(--font-mono), monospace"
      >
        {value}
      </text>
    </g>
  );
}
