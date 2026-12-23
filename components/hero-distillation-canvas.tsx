'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  DEFAULT_DISTILLATION_INPUTS,
  DistillationInputs,
  calculateDistillation,
} from '@/lib/distillation';
import { MathInline } from '@/components/lab-shared';

interface HeroDistillationCanvasProps {
  onOpenLab: (labId?: string) => void;
}

const FEED_QUALITY_OPTIONS: { value: number; label: string; short: string }[] = [
  { value: 1.0, label: 'Sat. Liquid', short: 'q = 1.0' },
  { value: 0.5, label: 'Two-Phase', short: 'q = 0.5' },
  { value: 0.0, label: 'Sat. Vapor', short: 'q = 0.0' },
];

const REFLUX_MIN = 1.0;
const REFLUX_MAX = 5.0;
const REFLUX_STEP = 0.05;

// SVG Plot Geometry (460 x 284 viewBox)
const VB_W = 460;
const VB_H = 284;
const PAD_L = 46;
const PAD_R = 18;
const PAD_T = 16;
const PAD_B = 34;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

function mapX(x: number): number {
  return PAD_L + Math.max(0, Math.min(1, x)) * PLOT_W;
}

function mapY(y: number): number {
  return PAD_T + (1 - Math.max(0, Math.min(1, y))) * PLOT_H;
}

export function HeroDistillationCanvas({ onOpenLab }: HeroDistillationCanvasProps) {
  const [refluxRatio, setRefluxRatio] = useState<number>(
    DEFAULT_DISTILLATION_INPUTS.refluxRatio_R
  );
  const [feedQuality, setFeedQuality] = useState<number>(
    DEFAULT_DISTILLATION_INPUTS.feedQuality_q
  );

  const inputs: DistillationInputs = useMemo(
    () => ({
      ...DEFAULT_DISTILLATION_INPUTS,
      refluxRatio_R: refluxRatio,
      feedQuality_q: feedQuality,
    }),
    [refluxRatio, feedQuality]
  );

  const results = useMemo(() => calculateDistillation(inputs), [inputs]);

  // Smooth equilibrium curve y*(x) = alpha*x / (1 + (alpha - 1)*x)
  const eqPath = useMemo(() => {
    const alpha = inputs.relativeVolatility_alpha;
    const pts: string[] = [];
    const steps = 64;
    for (let i = 0; i <= steps; i += 1) {
      const x = i / steps;
      const y = (alpha * x) / (1 + (alpha - 1) * x);
      pts.push(`${i === 0 ? 'M' : 'L'}${mapX(x).toFixed(2)},${mapY(y).toFixed(2)}`);
    }
    return pts.join(' ');
  }, [inputs.relativeVolatility_alpha]);

  const { operatingLines, minimumReflux, stageCalculation } = results;
  const {
    feedComposition_zF: zF,
    distillateComposition_xD: xD,
    bottomsComposition_xB: xB,
    relativeVolatility_alpha: alpha,
  } = inputs;

  // Staircase SVG polyline points
  const staircasePoints = useMemo(() => {
    if (!stageCalculation.converged || stageCalculation.staircasePath.length === 0) {
      return '';
    }
    return stageCalculation.staircasePath
      .map((pt) => `${mapX(pt.x).toFixed(2)},${mapY(pt.y).toFixed(2)}`)
      .join(' ');
  }, [stageCalculation.converged, stageCalculation.staircasePath]);

  const reflPct = ((refluxRatio - REFLUX_MIN) / (REFLUX_MAX - REFLUX_MIN)) * 100;
  const isPinched = !stageCalculation.converged;
  const isNearRmin = results.feasibilityStatus === 'near_minimum_reflux';

  const statusTone = isPinched
    ? 'text-amber-700 dark:text-amber-400'
    : isNearRmin
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-emerald-700 dark:text-emerald-400';

  const statusText = isPinched
    ? 'Pinched (R ≤ R_min)'
    : isNearRmin
      ? 'Near Minimum Reflux'
      : 'Converged';

  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

  // Clamp q-line / intersection endpoint inside [0, 1] for crisp rendering even when pinched
  const qEndX = Math.max(0, Math.min(1, operatingLines.intersection_x));
  const qEndY = Math.max(0, Math.min(1, operatingLines.intersection_y));

  return (
    <div
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      data-testid="hero-interactive-preview"
    >
      {/* Instrument Header Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            Binary McCabe–Thiele Column
          </span>
          <span className="hidden sm:inline font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            α={alpha.toFixed(1)} · zF={zF.toFixed(2)} · xD={xD.toFixed(2)} · xB={xB.toFixed(2)}
          </span>
        </div>
        <span
          className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap ${statusTone}`}
          data-testid="hero-distillation-status"
        >
          {statusText}
        </span>
      </div>

      {/* Live 60fps SVG McCabe–Thiele Canvas */}
      <div className="px-3 pt-3 pb-2 bg-white dark:bg-slate-900">
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Live McCabe-Thiele diagram for alpha ${alpha}, reflux ratio ${refluxRatio.toFixed(2)}, and feed quality ${feedQuality.toFixed(1)}`}
          data-testid="hero-mccabe-thiele-svg"
        >
          {/* Plot Surface */}
          <rect
            x={PAD_L}
            y={PAD_T}
            width={PLOT_W}
            height={PLOT_H}
            fill="var(--svg-surface)"
            stroke="var(--svg-stroke-subtle)"
            strokeWidth="1"
          />

          {/* Gridlines & Axis Ticks */}
          {ticks.map((t) => {
            const gx = mapX(t);
            const gy = mapY(t);
            return (
              <g key={t}>
                {t > 0 && t < 1 && (
                  <>
                    <line
                      x1={gx}
                      y1={PAD_T}
                      x2={gx}
                      y2={PAD_T + PLOT_H}
                      stroke="var(--svg-grid)"
                      strokeWidth="1"
                    />
                    <line
                      x1={PAD_L}
                      y1={gy}
                      x2={PAD_L + PLOT_W}
                      y2={gy}
                      stroke="var(--svg-grid)"
                      strokeWidth="1"
                    />
                  </>
                )}
                <text
                  x={gx}
                  y={PAD_T + PLOT_H + 14}
                  textAnchor="middle"
                  fill="var(--svg-text-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {t.toFixed(1)}
                </text>
                <text
                  x={PAD_L - 7}
                  y={gy + 3.5}
                  textAnchor="end"
                  fill="var(--svg-text-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {t.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={PAD_L + PLOT_W / 2}
            y={VB_H - 5}
            textAnchor="middle"
            fill="var(--svg-text-muted)"
            fontSize="10.5"
            fontFamily="var(--font-mono)"
          >
            Liquid Mole Fraction, x
          </text>
          <text
            x={13}
            y={PAD_T + PLOT_H / 2}
            textAnchor="middle"
            fill="var(--svg-text-muted)"
            fontSize="10.5"
            fontFamily="var(--font-mono)"
            transform={`rotate(-90 13 ${PAD_T + PLOT_H / 2})`}
          >
            Vapor Mole Fraction, y
          </text>

          {/* 45-degree Diagonal (y = x) */}
          <line
            x1={mapX(0)}
            y1={mapY(0)}
            x2={mapX(1)}
            y2={mapY(1)}
            stroke="var(--svg-stroke-subtle)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Equilibrium Curve y*(x) */}
          <path
            d={eqPath}
            fill="none"
            stroke="#0f766e"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* q-Line */}
          <line
            x1={mapX(zF)}
            y1={mapY(zF)}
            x2={mapX(qEndX)}
            y2={mapY(qEndY)}
            stroke="#d97706"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />

          {/* Rectifying Operating Line (ROL) */}
          <line
            x1={mapX(xD)}
            y1={mapY(xD)}
            x2={mapX(qEndX)}
            y2={mapY(qEndY)}
            stroke="#4f46e5"
            strokeWidth="1.8"
          />

          {/* Stripping Operating Line (SOL) */}
          <line
            x1={mapX(xB)}
            y1={mapY(xB)}
            x2={mapX(qEndX)}
            y2={mapY(qEndY)}
            stroke="#0284c7"
            strokeWidth="1.8"
          />

          {/* Dynamic McCabe-Thiele Equilibrium Staircase */}
          {staircasePoints && (
            <polyline
              points={staircasePoints}
              fill="none"
              stroke="var(--svg-text)"
              strokeWidth="1.35"
              strokeLinejoin="miter"
              data-testid="hero-staircase-polyline"
            />
          )}

          {/* Stage Equilibrium Nodes & Optimal Feed Stage Highlight */}
          {stageCalculation.converged &&
            stageCalculation.stages.map((st) => {
              const isFeed = st.stageNumber === stageCalculation.feedStageNumber;
              return (
                <circle
                  key={st.stageNumber}
                  cx={mapX(st.x_eq)}
                  cy={mapY(st.y_in)}
                  r={isFeed ? 3.5 : 2}
                  fill={isFeed ? '#d97706' : 'var(--svg-text)'}
                  stroke={isFeed ? 'var(--svg-bg)' : 'none'}
                  strokeWidth={isFeed ? 1.2 : 0}
                />
              );
            })}

          {/* Terminal Specification Anchors (xB, zF, xD) */}
          <circle cx={mapX(xB)} cy={mapY(xB)} r="3" fill="#0284c7" />
          <circle cx={mapX(zF)} cy={mapY(zF)} r="3" fill="#d97706" />
          <circle cx={mapX(xD)} cy={mapY(xD)} r="3" fill="#4f46e5" />

          {/* Pinch Callout Overlay when R <= R_min */}
          {isPinched &&
            minimumReflux.pinch_x !== null &&
            minimumReflux.pinch_y !== null && (
              <g>
                <circle
                  cx={mapX(minimumReflux.pinch_x)}
                  cy={mapY(minimumReflux.pinch_y)}
                  r="5"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="1.8"
                />
                <rect
                  x={PAD_L + 10}
                  y={PAD_T + 10}
                  width="206"
                  height="26"
                  rx="4"
                  fill="var(--svg-callout-bg)"
                  stroke="#d97706"
                  strokeWidth="1"
                />
                <text
                  x={PAD_L + 18}
                  y={PAD_T + 26.5}
                  fill="var(--svg-text)"
                  fontSize="10.5"
                  fontFamily="var(--font-mono)"
                >
                  Pinch · Raise R &gt;{' '}
                  {minimumReflux.minimumRefluxRatio_Rmin?.toFixed(2) ?? 'Rmin'}
                </text>
              </g>
            )}

          {/* Compact Inline Legend (Bottom-Right Inside Plot) */}
          <g transform={`translate(${PAD_L + PLOT_W - 142}, ${PAD_T + PLOT_H - 46})`}>
            <rect
              x="0"
              y="0"
              width="134"
              height="38"
              rx="4"
              fill="var(--svg-callout-bg)"
              stroke="var(--svg-callout-border)"
              strokeWidth="0.9"
            />
            <line x1="8" y1="12" x2="22" y2="12" stroke="#0f766e" strokeWidth="2" />
            <text
              x="27"
              y="15"
              fill="var(--svg-text-muted)"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              VLE y*(x)
            </text>
            <line x1="82" y1="12" x2="96" y2="12" stroke="#4f46e5" strokeWidth="1.8" />
            <text
              x="101"
              y="15"
              fill="var(--svg-text-muted)"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              ROL
            </text>
            <line
              x1="8"
              y1="27"
              x2="22"
              y2="27"
              stroke="#d97706"
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
            <text
              x="27"
              y="30"
              fill="var(--svg-text-muted)"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              q-Line
            </text>
            <line x1="82" y1="27" x2="96" y2="27" stroke="#0284c7" strokeWidth="1.8" />
            <text
              x="101"
              y="30"
              fill="var(--svg-text-muted)"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
            >
              SOL
            </text>
          </g>
        </svg>
      </div>

      {/* Live Interactive Controls */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* Reflux Ratio R Slider */}
        <div className="sm:col-span-7 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor="hero-reflux-slider"
              className="font-medium text-slate-800 dark:text-slate-200"
            >
              Reflux Ratio (<MathInline latex="R = L/D" />)
            </label>
            <span
              className="font-mono font-semibold tabular-nums text-indigo-700 dark:text-indigo-400"
              data-testid="hero-reflux-readout"
            >
              {refluxRatio.toFixed(2)}
              {minimumReflux.operatingToMinRefluxRatio !== null && (
                <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  ({minimumReflux.operatingToMinRefluxRatio.toFixed(2)}× Rmin)
                </span>
              )}
            </span>
          </div>
          <div className="relative flex items-center h-4">
            <div
              aria-hidden="true"
              className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-[width] duration-75"
                style={{ width: `${Math.max(0, Math.min(100, reflPct))}%` }}
              />
            </div>
            <input
              id="hero-reflux-slider"
              type="range"
              min={REFLUX_MIN}
              max={REFLUX_MAX}
              step={REFLUX_STEP}
              value={refluxRatio}
              onChange={(e) => setRefluxRatio(parseFloat(e.target.value))}
              aria-label="Reflux ratio R"
              data-testid="hero-reflux-slider"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer peer z-10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white dark:bg-slate-100 border-2 border-indigo-600 dark:border-indigo-400 transition-transform peer-hover:scale-110 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1 peer-focus-visible:ring-indigo-500"
              style={{ left: `${Math.max(0, Math.min(100, reflPct))}%` }}
            />
          </div>
        </div>

        {/* Feed Quality q Segmented Toggle */}
        <div className="sm:col-span-5 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Feed Quality (<MathInline latex="q" />)
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {FEED_QUALITY_OPTIONS.find((o) => o.value === feedQuality)?.label}
            </span>
          </div>
          <div
            className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Feed thermal quality q"
          >
            {FEED_QUALITY_OPTIONS.map((opt) => {
              const active = Math.abs(feedQuality - opt.value) < 1e-4;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFeedQuality(opt.value)}
                  data-testid={`hero-q-${Math.round(opt.value * 10)}`}
                  className={`px-1.5 py-1 rounded text-[11px] font-mono font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3-Column Monospace SI Telemetry Strip */}
      <div className="grid grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-800">
        <div className="bg-white dark:bg-slate-900 px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Theoretical Stages (<MathInline latex="N" />)
          </div>
          <div
            className={`text-sm sm:text-base font-mono font-semibold tabular-nums mt-0.5 ${
              isPinched
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-indigo-700 dark:text-indigo-400'
            }`}
            data-testid="hero-metric-stages"
          >
            {stageCalculation.converged &&
            stageCalculation.totalTheoreticalStages !== null &&
            stageCalculation.fractionalTheoreticalStages !== null
              ? `${stageCalculation.totalTheoreticalStages} (${stageCalculation.fractionalTheoreticalStages.toFixed(1)})`
              : '∞ Pinched'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Feed Stage (<MathInline latex="N_F" />)
          </div>
          <div
            className="text-sm sm:text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5"
            data-testid="hero-metric-feed-stage"
          >
            {stageCalculation.converged && stageCalculation.feedStageNumber !== null
              ? `Stage ${stageCalculation.feedStageNumber}`
              : '—'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Min. Reflux (<MathInline latex="R_{\min}" />)
          </div>
          <div
            className="text-sm sm:text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5"
            data-testid="hero-metric-rmin"
          >
            {minimumReflux.minimumRefluxRatio_Rmin !== null
              ? minimumReflux.minimumRefluxRatio_Rmin.toFixed(3)
              : '—'}
          </div>
        </div>
      </div>

      {/* Subtle Direct Workbench Link Footer */}
      <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 flex items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          Fenske <MathInline latex="N_{\min}" /> ={' '}
          {minimumReflux.fenskeMinimumStages_Nmin?.toFixed(2) ?? '—'} · CMO Solver
        </span>
        <button
          type="button"
          onClick={() => onOpenLab('distillation')}
          className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded"
          data-testid="hero-preview-launch"
        >
          Open full Distillation Workbench
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
