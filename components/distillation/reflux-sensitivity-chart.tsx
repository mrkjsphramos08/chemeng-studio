'use client';

import React, { useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DistillationInputs, DistillationResults } from '@/lib/distillation';
import {
  DistillationDesignConstraints,
  INTERNAL_FLOW_DISCLAIMER,
  TargetAwareRefluxSensitivityResult,
} from '@/lib/distillation-experiment';
import { EngineeringTooltip, MathInline } from '@/components/lab-shared';

export interface RefluxSensitivityChartProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  constraints: DistillationDesignConstraints;
  sensitivity: TargetAwareRefluxSensitivityResult;
}

export function RefluxSensitivityChart({
  inputs,
  results,
  constraints,
  sensitivity,
}: RefluxSensitivityChartProps) {
  const [sensitivityMode, setSensitivityMode] = useState<'stages' | 'vapor'>('stages');

  return (
    <div
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3"
      data-testid="reflux-sensitivity-card"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
            {sensitivityMode === 'stages'
              ? 'Target-Aware Reflux–Stage Trade-Off: Integer & Fractional Stages vs. Reflux Ratio (R)'
              : 'Modeled Internal Vapor Circulation (V, V̄) vs. Reflux Ratio (R)'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
            {sensitivityMode === 'stages' ? (
              <>
                Plots step-function integer stages <MathInline latex="N" /> (which govern{' '}
                <MathInline latex={`N \\le ${constraints.maxTheoreticalStages}`} />) alongside
                fractional <MathInline latex="N_{\mathrm{frac}}" />, showing{' '}
                <MathInline latex="R_{\min}" />, Fenske <MathInline latex="N_{\min}" />, allowable{' '}
                <MathInline latex="R_{\max}" />, and the feasible reflux window.
              </>
            ) : (
              <>
                Plots Constant Molar Overflow internal vapor flows{' '}
                <MathInline latex="V = (R+1)D" /> and{' '}
                <MathInline latex="\bar{V} = V - (1-q)F" /> in kmol/h — a qualitative internal
                circulation load indicator, not condenser/reboiler heat duty (kW).
              </>
            )}
          </p>
        </div>

        <div
          className="inline-flex items-center self-start rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 shrink-0"
          role="tablist"
          aria-label="Reflux sensitivity chart mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sensitivityMode === 'stages'}
            onClick={() => setSensitivityMode('stages')}
            data-testid="dist-sens-mode-stages"
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              sensitivityMode === 'stages'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Stages vs. R
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sensitivityMode === 'vapor'}
            onClick={() => setSensitivityMode('vapor')}
            data-testid="dist-sens-mode-vapor"
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              sensitivityMode === 'vapor'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Vapor Flow V vs. R
          </button>
        </div>
      </div>

      {sensitivityMode === 'stages' ? (
        <div className="h-[290px] w-full" data-testid="reflux-vs-stages-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={sensitivity.points}
              margin={{ top: 14, right: 20, left: 12, bottom: 24 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="refluxRatio_R"
                type="number"
                domain={[sensitivity.plotMinR, sensitivity.plotMaxR]}
                tickFormatter={(v: number) => v.toFixed(1)}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'External Reflux Ratio R = L / D',
                  position: 'insideBottom',
                  offset: -12,
                  fontSize: 11,
                  fill: 'var(--chart-axis)',
                }}
              />
              <YAxis
                width={58}
                domain={[0, sensitivity.yAxisMaxStages]}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Theoretical Stages N',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 6,
                  style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0].payload as (typeof sensitivity.points)[number];
                  return (
                    <div
                      className="rounded-xl border px-3 py-2.5 shadow-lg text-xs space-y-1 backdrop-blur-md"
                      style={{
                        backgroundColor: 'var(--chart-tooltip-bg)',
                        borderColor: 'var(--chart-tooltip-border)',
                        color: 'var(--chart-tooltip-text)',
                      }}
                    >
                      <div className="font-mono font-bold">
                        Reflux R = {pt.refluxRatio_R.toFixed(3)}
                      </div>
                      {pt.isConverged && pt.integerStages_N !== null ? (
                        <>
                          <div className="font-mono">
                            Integer N: <strong>{pt.integerStages_N}</strong> (
                            {pt.fractionalStages_N?.toFixed(2)} frac)
                          </div>
                          <div className="font-mono opacity-85">
                            Rectifying V: {pt.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h
                          </div>
                          <div
                            className={`font-semibold ${
                              pt.meetsAllConstraints
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {pt.meetsAllConstraints
                              ? 'Meets N_max & R_max'
                              : !pt.meetsStageBudget && !pt.meetsRefluxLimit
                              ? 'Exceeds N_max & R_max'
                              : !pt.meetsStageBudget
                              ? `Exceeds N_max (${constraints.maxTheoreticalStages})`
                              : `Exceeds R_max (${constraints.maxRefluxRatio.toFixed(2)})`}
                          </div>
                        </>
                      ) : (
                        <div className="font-semibold text-rose-600 dark:text-rose-400">
                          {pt.isBelowOrAtRmin
                            ? 'Pinched (R ≤ R_min — infinite stages)'
                            : 'Unconverged (>120 safeguard stages)'}
                        </div>
                      )}
                    </div>
                  );
                }}
              />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11, paddingTop: 16 }} />

              {sensitivity.feasibleWindow &&
                sensitivity.feasibleWindow.minR <= sensitivity.plotMaxR && (
                  <ReferenceArea
                    x1={Math.max(sensitivity.plotMinR, sensitivity.feasibleWindow.minR)}
                    x2={Math.min(sensitivity.plotMaxR, sensitivity.feasibleWindow.maxR)}
                    y1={0}
                    y2={constraints.maxTheoreticalStages}
                    fill="#10B981"
                    fillOpacity={0.14}
                    stroke="#10B981"
                    strokeOpacity={0.4}
                    strokeDasharray="3 3"
                  />
                )}

              <ReferenceLine
                y={constraints.maxTheoreticalStages}
                stroke="#D97706"
                strokeWidth={1.8}
                strokeDasharray="6 4"
                label={{
                  value: `Max N = ${constraints.maxTheoreticalStages}`,
                  position: 'insideTopRight',
                  dy: -6,
                  fill: '#D97706',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />

              {sensitivity.fenskeMinimumStages_Nmin !== null && (
                <ReferenceLine
                  y={sensitivity.fenskeMinimumStages_Nmin}
                  stroke="var(--chart-axis)"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  label={{
                    value: `Fenske N_min = ${sensitivity.fenskeMinimumStages_Nmin.toFixed(2)}`,
                    position: 'insideBottomRight',
                    fill: 'var(--chart-axis)',
                    fontSize: 10,
                  }}
                />
              )}

              {sensitivity.minimumReflux_Rmin !== null && (
                <ReferenceLine
                  x={sensitivity.minimumReflux_Rmin}
                  stroke="#E11D48"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  label={{
                    value: `R_min = ${sensitivity.minimumReflux_Rmin.toFixed(2)}`,
                    position: 'insideTopLeft',
                    fill: '#E11D48',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}

              {constraints.maxRefluxRatio >= sensitivity.plotMinR &&
                constraints.maxRefluxRatio <= sensitivity.plotMaxR && (
                  <ReferenceLine
                    x={constraints.maxRefluxRatio}
                    stroke="#6366F1"
                    strokeWidth={1.6}
                    strokeDasharray="5 3"
                    label={{
                      value: `Max R = ${constraints.maxRefluxRatio.toFixed(2)}`,
                      position: 'insideTopRight',
                      fill: '#6366F1',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  />
                )}

              {sensitivity.estimatedRequiredReflux_R !== null &&
                sensitivity.estimatedRequiredReflux_R >= sensitivity.plotMinR &&
                sensitivity.estimatedRequiredReflux_R <= sensitivity.plotMaxR && (
                  <ReferenceLine
                    x={sensitivity.estimatedRequiredReflux_R}
                    stroke="#14B8A6"
                    strokeWidth={1.4}
                    strokeDasharray="2 3"
                    label={{
                      value: `Est. R_req = ${sensitivity.estimatedRequiredReflux_R.toFixed(2)}`,
                      position: 'insideBottomLeft',
                      fill: '#14B8A6',
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                )}

              <Line
                type="stepAfter"
                dataKey="integerStages_N"
                name="Integer Stages N (governs N_max)"
                stroke="#6366F1"
                strokeWidth={2.25}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="fractionalStages_N"
                name="Fractional Stages N_frac"
                stroke="#14B8A6"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />

              {results.stageCalculation.converged &&
                results.stageCalculation.totalTheoreticalStages !== null &&
                inputs.refluxRatio_R >= sensitivity.plotMinR &&
                inputs.refluxRatio_R <= sensitivity.plotMaxR && (
                  <ReferenceDot
                    x={Number(inputs.refluxRatio_R.toFixed(4))}
                    y={results.stageCalculation.totalTheoreticalStages}
                    r={6}
                    fill="#E11D48"
                    stroke="var(--svg-surface)"
                    strokeWidth={2}
                  />
                )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[290px] w-full" data-testid="reflux-vs-vapor-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={sensitivity.points}
              margin={{ top: 14, right: 20, left: 16, bottom: 24 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="refluxRatio_R"
                type="number"
                domain={[sensitivity.plotMinR, sensitivity.plotMaxR]}
                tickFormatter={(v: number) => v.toFixed(1)}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'External Reflux Ratio R = L / D',
                  position: 'insideBottom',
                  offset: -12,
                  fontSize: 11,
                  fill: 'var(--chart-axis)',
                }}
              />
              <YAxis
                width={64}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Vapor Flow (kmol/h)',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 6,
                  style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                }}
              />
              <Tooltip
                content={
                  <EngineeringTooltip
                    labelFormatter={(l) => `Reflux Ratio R = ${Number(l).toFixed(3)}`}
                    valueFormatter={(v) => `${Number(v).toFixed(1)} kmol/h`}
                  />
                }
              />
              <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11, paddingTop: 16 }} />

              {sensitivity.feasibleWindow &&
                sensitivity.feasibleWindow.minR <= sensitivity.plotMaxR && (
                  <ReferenceArea
                    x1={Math.max(sensitivity.plotMinR, sensitivity.feasibleWindow.minR)}
                    x2={Math.min(sensitivity.plotMaxR, sensitivity.feasibleWindow.maxR)}
                    fill="#10B981"
                    fillOpacity={0.12}
                  />
                )}

              {sensitivity.minimumReflux_Rmin !== null && (
                <ReferenceLine
                  x={sensitivity.minimumReflux_Rmin}
                  stroke="#E11D48"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  label={{
                    value: `R_min = ${sensitivity.minimumReflux_Rmin.toFixed(2)}`,
                    position: 'insideTopLeft',
                    fill: '#E11D48',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}

              {constraints.maxRefluxRatio >= sensitivity.plotMinR &&
                constraints.maxRefluxRatio <= sensitivity.plotMaxR && (
                  <ReferenceLine
                    x={constraints.maxRefluxRatio}
                    stroke="#6366F1"
                    strokeWidth={1.6}
                    strokeDasharray="5 3"
                    label={{
                      value: `Max R = ${constraints.maxRefluxRatio.toFixed(2)}`,
                      position: 'insideTopRight',
                      fill: '#6366F1',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  />
                )}

              <Line
                type="monotone"
                dataKey="rectifyingVapor_V_kmol_h"
                name="Rectifying Vapor V = (R+1)D (kmol/h)"
                stroke="#14B8A6"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="strippingVapor_Vbar_kmol_h"
                name="Stripping Vapor V̄ (kmol/h)"
                stroke="var(--chart-axis)"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
              />

              {inputs.refluxRatio_R >= sensitivity.plotMinR &&
                inputs.refluxRatio_R <= sensitivity.plotMaxR && (
                  <ReferenceDot
                    x={Number(inputs.refluxRatio_R.toFixed(4))}
                    y={Number(results.internalFlows.rectifyingVapor_V_kmol_h.toFixed(2))}
                    r={6}
                    fill="#E11D48"
                    stroke="var(--svg-surface)"
                    strokeWidth={2}
                  />
                )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
        <span>
          {sensitivityMode === 'stages'
            ? 'Honest chart gap at R ≤ R_min reflects infinite stage requirement (never plotted as zero). Crimson dot = active operating point.'
            : INTERNAL_FLOW_DISCLAIMER}
        </span>
        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
          Active: R = {inputs.refluxRatio_R.toFixed(2)} · N ={' '}
          {results.stageCalculation.totalTheoreticalStages ?? 'Pinched'} · V ={' '}
          {results.internalFlows.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h
        </span>
      </div>
    </div>
  );
}
