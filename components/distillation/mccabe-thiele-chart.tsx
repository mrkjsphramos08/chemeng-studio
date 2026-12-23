'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pause,
  Play,
} from 'lucide-react';
import {
  DistillationInputs,
  DistillationResults,
  equilibriumVaporY,
} from '@/lib/distillation';
import {
  InstrumentCanvasFrame,
  MathInline,
  useStudioMotion,
} from '@/components/lab-shared';

export interface McCabeThieleChartProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  /** Bidirectional hovered/active stage number linked with DistillationSchematic */
  activeStageNumber?: number | null;
  onHoverStage?: (stageNum: number | null) => void;
}

export function McCabeThieleChart({
  inputs,
  results,
  activeStageNumber = null,
  onHoverStage,
}: McCabeThieleChartProps) {
  const { prefersReducedMotion } = useStudioMotion();
  // null means "Show All Stages"; a positive number (1..N) steps up to that stage
  const [visibleStageLimit, setVisibleStageLimit] = useState<number | null>(null);
  const [inspectedStageNumber, setInspectedStageNumber] = useState<number | null>(null);
  const [isTracing, setIsTracing] = useState(false);

  const stages = results.stageCalculation.stages;
  const totalStages = stages.length;

  const canTrace = results.stageCalculation.converged && totalStages > 0 && !prefersReducedMotion;
  const effectiveIsTracing = isTracing && canTrace;

  // Step-by-step animated staircase tracer (respects reduced motion)
  useEffect(() => {
    if (!effectiveIsTracing) return;

    const timer = window.setInterval(() => {
      setVisibleStageLimit((prev) => {
        const next = prev === null ? 1 : prev + 1;
        if (next >= totalStages) {
          setIsTracing(false);
          setInspectedStageNumber(totalStages);
          return totalStages;
        }
        setInspectedStageNumber(next);
        return next;
      });
    }, 420);

    return () => window.clearInterval(timer);
  }, [effectiveIsTracing, totalStages]);

  if (!results.isValid) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Resolve composition or operating parameter validation errors above to render the
          McCabe–Thiele diagram and engineering charts.
        </p>
      </div>
    );
  }

  const activeStageLimit =
    visibleStageLimit === null
      ? totalStages
      : Math.max(1, Math.min(totalStages, visibleStageLimit));

  const effectiveInspectedStageNum =
    activeStageNumber !== null && activeStageNumber <= totalStages
      ? activeStageNumber
      : inspectedStageNumber !== null && inspectedStageNumber <= totalStages
      ? inspectedStageNumber
      : visibleStageLimit !== null && visibleStageLimit <= totalStages
      ? visibleStageLimit
      : results.stageCalculation.feedStageNumber ?? (totalStages > 0 ? 1 : null);

  const inspectedStage =
    effectiveInspectedStageNum !== null
      ? stages.find((s) => s.stageNumber === effectiveInspectedStageNum) ?? null
      : null;

  const plotLeft = 74;
  const plotTop = 28;
  const plotWidth = 540;
  const plotHeight = 460;
  const toSvgX = (xVal: number) => plotLeft + Math.max(0, Math.min(1, xVal)) * plotWidth;
  const toSvgY = (yVal: number) => plotTop + (1 - Math.max(0, Math.min(1, yVal))) * plotHeight;

  const vlePathPoints: string[] = [];
  for (let i = 0; i <= 100; i++) {
    const x = i / 100;
    const y = equilibriumVaporY(x, inputs.relativeVolatility_alpha);
    vlePathPoints.push(`${i === 0 ? 'M' : 'L'} ${toSvgX(x).toFixed(2)} ${toSvgY(y).toFixed(2)}`);
  }
  const vleSvgPath = vlePathPoints.join(' ');

  const {
    intersection_x,
    intersection_y,
    qLineIsVertical,
    qLineIsHorizontal,
    qLineSlope,
    qLineIntercept,
  } = results.operatingLines;

  const xB = inputs.bottomsComposition_xB;
  const zF = inputs.feedComposition_zF;
  const xD = inputs.distillateComposition_xD;

  let qEndX = intersection_x;
  let qEndY = intersection_y;
  const pinchX = results.minimumReflux.pinch_x;
  const pinchY = results.minimumReflux.pinch_y;

  if (qLineIsVertical) {
    qEndX = zF;
    qEndY = Math.max(intersection_y, pinchY ?? zF);
  } else if (qLineIsHorizontal) {
    qEndX = Math.min(intersection_x, pinchX ?? zF);
    qEndY = zF;
  } else if (qLineSlope !== null && qLineIntercept !== null) {
    qEndX = Math.max(0, Math.min(intersection_x, pinchX ?? zF));
    qEndY = Math.max(0, Math.min(1, qLineSlope * qEndX + qLineIntercept));
  }

  const visibleStaircasePoints = results.stageCalculation.staircasePath.filter(
    (pt) => pt.stageNumber <= activeStageLimit
  );
  const staircaseSvgPath = visibleStaircasePoints
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(pt.x).toFixed(2)} ${toSvgY(pt.y).toFixed(2)}`)
    .join(' ');

  const visibleStages = stages.slice(0, activeStageLimit);
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

  const isNearPinch =
    !results.stageCalculation.converged ||
    (results.minimumReflux.operatingToMinRefluxRatio !== null &&
      results.minimumReflux.operatingToMinRefluxRatio < 1.12);

  const handleToggleTrace = () => {
    if (isTracing) {
      setIsTracing(false);
      return;
    }
    if (prefersReducedMotion) {
      setVisibleStageLimit(null);
      return;
    }
    setVisibleStageLimit(1);
    setInspectedStageNumber(1);
    setIsTracing(true);
  };

  return (
    <InstrumentCanvasFrame
      title="Interactive McCabe–Thiele $x\text{–}y$ Diagram (Component A Mole Fraction)"
      subtitle="Equilibrium curve $y^*(x)$, rectifying & stripping operating lines, feed $q$-line, and equilibrium stage stepping. Hover or click any stage to highlight the column tray."
      statusLabel={
        results.stageCalculation.converged && totalStages > 0
          ? `N = ${totalStages} stages · NF = ${results.stageCalculation.feedStageNumber ?? '—'}`
          : results.feasibilityLabel
      }
      statusTone={
        !results.stageCalculation.converged
          ? 'critical'
          : isNearPinch
          ? 'warning'
          : 'nominal'
      }
      exportFilename="entrolume-mccabe-thiele-diagram"
      showMotionToggle={false}
      testId="mccabe-thiele-diagram-card"
      controls={
        results.stageCalculation.converged && totalStages > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg"
            role="group"
            aria-label="Step through McCabe-Thiele equilibrium stages"
            data-testid="stage-stepper-controls"
          >
            <button
              type="button"
              data-testid="stage-trace-play-btn"
              onClick={handleToggleTrace}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isTracing
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/60'
              }`}
            >
              {isTracing ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  Trace
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="stage-step-1-btn"
              onClick={() => {
                setIsTracing(false);
                setVisibleStageLimit(1);
                setInspectedStageNumber(1);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                visibleStageLimit === 1
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              Stg 1
            </button>

            <div className="inline-flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-testid="stage-step-prev-btn"
                onClick={() => {
                  setIsTracing(false);
                  const next = Math.max(1, activeStageLimit - 1);
                  setVisibleStageLimit(next);
                  setInspectedStageNumber(next);
                }}
                disabled={activeStageLimit <= 1}
                aria-label="Previous equilibrium stage"
                className="inline-flex items-center px-1.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                {visibleStageLimit === null
                  ? `All ${totalStages}`
                  : `${activeStageLimit}/${totalStages}`}
              </span>
              <button
                type="button"
                data-testid="stage-step-next-btn"
                onClick={() => {
                  setIsTracing(false);
                  const next = Math.min(totalStages, activeStageLimit + 1);
                  setVisibleStageLimit(next);
                  setInspectedStageNumber(next);
                }}
                disabled={activeStageLimit >= totalStages && visibleStageLimit !== null}
                aria-label="Next equilibrium stage"
                className="inline-flex items-center px-1.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              data-testid="stage-step-all-btn"
              onClick={() => {
                setIsTracing(false);
                setVisibleStageLimit(null);
                setInspectedStageNumber(null);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                visibleStageLimit === null
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Eye className="w-3 h-3" />
              All ({totalStages})
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-3">
        {/* Pinched / Infeasible Warning Callout */}
        {!results.stageCalculation.converged && (
          <div
            className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-lg px-4 py-3 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200"
            data-testid="mccabe-thiele-pinch-banner"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Staircase Suppressed — {results.feasibilityLabel}
              </div>
              <p className="mt-0.5 leading-relaxed">{results.stageCalculation.terminationReason}</p>
            </div>
          </div>
        )}

        {/* Precision Interactive SVG McCabe-Thiele x-y Plot */}
        <div className="w-full" data-testid="mccabe-thiele-svg-container">
          <svg
            viewBox="0 0 680 545"
            className="w-full h-auto select-none"
            role="img"
            aria-label="McCabe-Thiele x-y equilibrium diagram showing VLE curve, y=x diagonal, rectifying operating line, stripping operating line, feed q-line, and equilibrium stages"
          >
            {/* Plot Background */}
            <rect
              x={plotLeft}
              y={plotTop}
              width={plotWidth}
              height={plotHeight}
              fill="var(--svg-surface)"
              stroke="var(--svg-callout-border)"
              strokeWidth="1.5"
            />

            {/* Coordinate Grid Lines & Axis Ticks (0.0 to 1.0) */}
            {ticks.map((t) => {
              const gx = toSvgX(t);
              const gy = toSvgY(t);
              return (
                <g key={t}>
                  <line
                    x1={gx}
                    y1={plotTop}
                    x2={gx}
                    y2={plotTop + plotHeight}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                  />
                  <line
                    x1={plotLeft}
                    y1={gy}
                    x2={plotLeft + plotWidth}
                    y2={gy}
                    stroke="var(--chart-grid)"
                    strokeWidth="1"
                  />
                  <text
                    x={gx}
                    y={plotTop + plotHeight + 18}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="var(--font-mono), monospace"
                    fill="var(--svg-text-muted)"
                  >
                    {t.toFixed(1)}
                  </text>
                  <text
                    x={plotLeft - 10}
                    y={gy + 4}
                    textAnchor="end"
                    fontSize="11"
                    fontFamily="var(--font-mono), monospace"
                    fill="var(--svg-text-muted)"
                  >
                    {t.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text
              x={plotLeft + plotWidth / 2}
              y={plotTop + plotHeight + 42}
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              fill="var(--svg-text)"
            >
              Liquid Mole Fraction of More Volatile Component A, x (mol/mol)
            </text>
            <text
              x={22}
              y={plotTop + plotHeight / 2}
              textAnchor="middle"
              transform={`rotate(-90, 22, ${plotTop + plotHeight / 2})`}
              fontSize="12"
              fontWeight="600"
              fill="var(--svg-text)"
            >
              Vapor Mole Fraction of Component A, y (mol/mol)
            </text>

            {/* 1. Diagonal y = x Reference Line */}
            <line
              x1={toSvgX(0)}
              y1={toSvgY(0)}
              x2={toSvgX(1)}
              y2={toSvgY(1)}
              stroke="var(--svg-text-muted)"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />

            {/* Vertical Drop Lines for xB, zF, and xD */}
            <line
              x1={toSvgX(xB)}
              y1={toSvgY(xB)}
              x2={toSvgX(xB)}
              y2={toSvgY(0)}
              stroke="var(--svg-text-muted)"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <text
              x={toSvgX(xB) + 4}
              y={toSvgY(0.02)}
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              fontWeight="700"
              fill="var(--svg-text-muted)"
            >
              xB={xB.toFixed(2)}
            </text>

            <line
              x1={toSvgX(zF)}
              y1={toSvgY(zF)}
              x2={toSvgX(zF)}
              y2={toSvgY(0)}
              stroke="#0EA5E9"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <text
              x={toSvgX(zF) + 4}
              y={toSvgY(0.02)}
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              fontWeight="700"
              fill="#0EA5E9"
            >
              zF={zF.toFixed(2)}
            </text>

            <line
              x1={toSvgX(xD)}
              y1={toSvgY(xD)}
              x2={toSvgX(xD)}
              y2={toSvgY(0)}
              stroke="#14B8A6"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            <text
              x={toSvgX(xD) - 4}
              y={toSvgY(0.02)}
              textAnchor="end"
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              fontWeight="700"
              fill="#14B8A6"
            >
              xD={xD.toFixed(2)}
            </text>

            {/* 2. Feed q-Line Segment */}
            <line
              x1={toSvgX(zF)}
              y1={toSvgY(zF)}
              x2={toSvgX(qEndX)}
              y2={toSvgY(qEndY)}
              stroke="#8B5CF6"
              strokeWidth="2.2"
              strokeDasharray="6 3"
            />

            {/* 3. Rectifying Operating Line (ROL) */}
            {intersection_x >= 0 && intersection_x <= 1 && (
              <line
                x1={toSvgX(intersection_x)}
                y1={toSvgY(intersection_y)}
                x2={toSvgX(xD)}
                y2={toSvgY(xD)}
                stroke="#0EA5E9"
                strokeWidth="2.5"
              />
            )}

            {/* 4. Stripping Operating Line (SOL) */}
            {intersection_x > xB && intersection_x <= 1 && (
              <line
                x1={toSvgX(xB)}
                y1={toSvgY(xB)}
                x2={toSvgX(intersection_x)}
                y2={toSvgY(intersection_y)}
                stroke="#F59E0B"
                strokeWidth="2.5"
              />
            )}

            {/* 5. Vapor-Liquid Equilibrium Curve y*(x) */}
            <path d={vleSvgPath} fill="none" stroke="#14B8A6" strokeWidth="3" />

            {/* 6. McCabe-Thiele Equilibrium Staircase Path */}
            {results.stageCalculation.converged && staircaseSvgPath && (
              <path
                d={staircaseSvgPath}
                fill="none"
                stroke="var(--svg-stroke)"
                strokeWidth="2.1"
              />
            )}

            {/* 7. Minimum-Reflux Pinch Point Marker on VLE Curve (with proximity ring) */}
            {pinchX !== null && pinchY !== null && (
              <g>
                {isNearPinch && (
                  <circle
                    cx={toSvgX(pinchX)}
                    cy={toSvgY(pinchY)}
                    r="11"
                    fill="#F43F5E"
                    fillOpacity="0.18"
                    stroke="#F43F5E"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  cx={toSvgX(pinchX)}
                  cy={toSvgY(pinchY)}
                  r="4.5"
                  fill="#F43F5E"
                  stroke="var(--svg-surface)"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* 8. Operating-Line Feed Intersection Point */}
            {intersection_x >= 0 &&
              intersection_x <= 1 &&
              intersection_y >= 0 &&
              intersection_y <= 1 && (
                <circle
                  cx={toSvgX(intersection_x)}
                  cy={toSvgY(intersection_y)}
                  r="5"
                  fill="#8B5CF6"
                  stroke="var(--svg-surface)"
                  strokeWidth="1.5"
                />
              )}

            {/* Composition Anchor Dots */}
            <circle cx={toSvgX(xB)} cy={toSvgY(xB)} r="4.5" fill="var(--svg-stroke)" stroke="var(--svg-surface)" strokeWidth="1.5" />
            <circle cx={toSvgX(zF)} cy={toSvgY(zF)} r="4.5" fill="#8B5CF6" stroke="var(--svg-surface)" strokeWidth="1.5" />
            <circle cx={toSvgX(xD)} cy={toSvgY(xD)} r="4.5" fill="#14B8A6" stroke="var(--svg-surface)" strokeWidth="1.5" />

            {/* 9. Interactive Equilibrium Stage Number Badges along VLE Curve */}
            {visibleStages.map((st) => {
              const cx = toSvgX(st.x_eq);
              const cy = toSvgY(st.y_in);
              const isFeed = st.section === 'feed';
              const isSelected = st.stageNumber === effectiveInspectedStageNum;
              const isLinkedHover = st.stageNumber === activeStageNumber;
              const showNumberBadge =
                totalStages <= 18 ||
                st.stageNumber === 1 ||
                st.stageNumber === totalStages ||
                isFeed ||
                isSelected ||
                st.stageNumber % 2 === 0;

              return (
                <g
                  key={st.stageNumber}
                  onClick={() => setInspectedStageNumber(st.stageNumber)}
                  onMouseEnter={() => {
                    setInspectedStageNumber(st.stageNumber);
                    onHoverStage?.(st.stageNumber);
                  }}
                  onMouseLeave={() => onHoverStage?.(null)}
                  className="cursor-pointer"
                >
                  {isLinkedHover && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={11}
                      fill="#6366F1"
                      fillOpacity={0.22}
                      stroke="#6366F1"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : isFeed ? 5.5 : 4}
                    fill={isSelected ? '#4F46E5' : isFeed ? '#0D9488' : 'var(--svg-surface)'}
                    stroke={isSelected ? '#A5B4FC' : isFeed ? 'var(--svg-stroke)' : 'var(--svg-stroke)'}
                    strokeWidth="2"
                  />
                  {showNumberBadge && (
                    <g transform={`translate(${cx - 10}, ${cy - 12})`}>
                      <rect
                        x="-9"
                        y="-9"
                        width="18"
                        height="14"
                        rx="3"
                        fill={isSelected ? '#4F46E5' : isFeed ? '#0D9488' : 'var(--svg-callout-bg)'}
                        stroke={isFeed ? '#0D9488' : 'var(--svg-callout-border)'}
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="1"
                        textAnchor="middle"
                        fontSize="9"
                        fontFamily="var(--font-mono), monospace"
                        fontWeight="700"
                        fill={isSelected || isFeed ? '#FFFFFF' : 'var(--svg-text)'}
                      >
                        {st.stageNumber}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Diagram Legend & Interactive Stage Readout Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
          <div className="lg:col-span-7 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-4 h-0.5 bg-teal-500 inline-block" />
              VLE (<MathInline latex="\alpha" /> = {inputs.relativeVolatility_alpha.toFixed(2)})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-4 h-0.5 bg-sky-500 inline-block" />
              ROL (<MathInline latex="L/V" /> = {results.operatingLines.rectifyingSlope.toFixed(3)})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-4 h-0.5 bg-amber-500 inline-block" />
              SOL (<MathInline latex="\bar{L}/\bar{V}" /> = {results.operatingLines.strippingSlope.toFixed(3)})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-4 h-0.5 bg-violet-500 inline-block" />
              <MathInline latex="q" />-Line ({inputs.feedQuality_q.toFixed(2)})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              Pinch (<MathInline latex="R_{\min}" /> ={' '}
              {results.minimumReflux.minimumRefluxRatio_Rmin !== null
                ? results.minimumReflux.minimumRefluxRatio_Rmin.toFixed(3)
                : '—'}
              )
            </span>
          </div>

          {/* Active Stage Inspector Readout */}
          <div
            className="lg:col-span-5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200"
            data-testid="mccabe-thiele-stage-inspector"
          >
            {inspectedStage ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between font-sans font-semibold text-slate-900 dark:text-slate-100">
                  <span>
                    Stage {inspectedStage.stageNumber} of {totalStages} ·{' '}
                    {inspectedStage.section === 'feed'
                      ? 'Optimal Feed Stage (NF)'
                      : inspectedStage.stageNumber === totalStages
                      ? 'Partial Reboiler'
                      : inspectedStage.section === 'rectifying'
                      ? 'Rectifying'
                      : 'Stripping'}
                  </span>
                  <span className="text-indigo-700 dark:text-indigo-400 font-mono">
                    eff = {(inspectedStage.stageEfficiencyFraction * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-700 dark:text-slate-300">
                  <MathInline
                    latex={`y_{${inspectedStage.stageNumber}} = ${inspectedStage.y_in.toFixed(3)} \\rightarrow x^*_{${inspectedStage.stageNumber}} = ${inspectedStage.x_eq.toFixed(3)} \\rightarrow y_{${inspectedStage.stageNumber + 1}} = ${inspectedStage.y_next.toFixed(3)}`}
                  />
                </div>
              </div>
            ) : (
              <div className="text-slate-600 dark:text-slate-400 font-sans">
                Increase reflux ratio <MathInline latex="R" /> above{' '}
                <MathInline latex="R_{\min}" /> to inspect individual equilibrium stages.
              </div>
            )}
          </div>
        </div>
      </div>
    </InstrumentCanvasFrame>
  );
}
