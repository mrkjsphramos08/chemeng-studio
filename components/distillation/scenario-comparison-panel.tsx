'use client';

import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { DistillationInputs, DistillationResults } from '@/lib/distillation';
import type {
  DistillationDesignConstraints,
  DistillationScenarioComparisonSummary,
  EvaluatedDistillationScenario,
} from '@/lib/distillation-experiment';
import { LabChartCard, MathInline } from '@/components/lab-shared';
import { truncateScenarioTickLabel } from '@/lib/navigation';
import type { SavedDistillationScenario } from './types';

export interface ScenarioComparisonPanelProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  constraints: DistillationDesignConstraints;
  savedScenarios: SavedDistillationScenario[];
  comparison: DistillationScenarioComparisonSummary;
  onSaveCurrentScenario: (customLabel?: string) => void;
  onRemoveScenario: (id: string) => void;
  onLoadScenario: (inputs: DistillationInputs) => void;
  onClearScenarios: () => void;
}

export function ScenarioComparisonPanel({
  inputs,
  results,
  constraints,
  savedScenarios,
  comparison,
  onSaveCurrentScenario,
  onRemoveScenario,
  onLoadScenario,
  onClearScenarios,
}: ScenarioComparisonPanelProps) {
  const [customScenarioLabel, setCustomScenarioLabel] = useState('');

  const scenarioComparisonBars = useMemo(() => {
    return comparison.rows
      .filter((row) => row.totalTheoreticalStages !== null && row.fractionalTheoreticalStages !== null)
      .map((row) => ({
        id: row.id,
        name: row.label,
        shortName: truncateScenarioTickLabel(row.isLive ? 'Current Live' : row.label, 16),
        fullName: row.label,
        integerStages: row.totalTheoreticalStages ?? 0,
        fractionalStages: Number((row.fractionalTheoreticalStages ?? 0).toFixed(2)),
        refluxRatio: Number(row.inputs.refluxRatio_R.toFixed(2)),
        vaporFlowV: Number(row.rectifyingVapor_V_kmol_h.toFixed(1)),
        meetsAllConstraints: row.meetsAllConstraints,
        isLive: row.isLive,
      }));
  }, [comparison.rows]);

  const evaluatedRowById = useMemo(() => {
    const map = new Map<string, EvaluatedDistillationScenario>();
    for (const row of comparison.rows) {
      map.set(row.id, row);
    }
    return map;
  }, [comparison.rows]);

  const liveEvaluatedRow = evaluatedRowById.get('live') ?? null;

  const renderScenarioStatusBadge = (row: EvaluatedDistillationScenario | undefined) => {
    if (!row) return null;
    if (row.meetsAllConstraints) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
          Meets Limits
        </span>
      );
    }
    if (row.operatingPointStatus === 'below_minimum_reflux') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
          Below R_min
        </span>
      );
    }
    if (row.operatingPointStatus === 'unconverged_stages') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
          Unconverged
        </span>
      );
    }
    if (row.operatingPointStatus === 'exceeds_stage_budget') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
          Exceeds N
        </span>
      );
    }
    if (row.operatingPointStatus === 'exceeds_reflux_limit') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
          Exceeds R
        </span>
      );
    }
    if (row.operatingPointStatus === 'exceeds_multiple') {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
          Exceeds N &amp; R
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
        Invalid
      </span>
    );
  };

  return (
    <div id="saved-runs-section" className="space-y-5 scroll-mt-16">
      {/* Target-Aware Scenario Comparison Bar Chart */}
      <LabChartCard
        title="Scenario Comparison: Required Integer Theoretical Stages ($N$) vs. Stage Budget"
        subtitle={`Compares converged saved runs and the current live configuration against the active stage budget ($N \\le ${constraints.maxTheoreticalStages}$). Pinched/unconverged runs are omitted from stage bars and flagged in the table below.`}
        rightMeta={`${savedScenarios.length} Saved Run${savedScenarios.length === 1 ? '' : 's'} · ${comparison.passingCount} Passing`}
        footer={
          <>
            <span>Emerald = meets both active limits · Amber/Slate = fails active limits</span>
            <span>Includes partial reboiler (1 stage); dashed line = Max N</span>
          </>
        }
      >
        <div className="h-[240px] w-full" data-testid="distillation-scenario-barchart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={scenarioComparisonBars}
              margin={{ top: 12, right: 18, left: 10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis
                dataKey="shortName"
                interval={0}
                tick={{ fontSize: 10, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
              />
              <YAxis
                width={54}
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                stroke="var(--chart-axis)"
                label={{
                  value: 'Integer Stages N',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 4,
                  style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const p = payload[0].payload as (typeof scenarioComparisonBars)[number];
                  return (
                    <div
                      className="rounded-xl border px-3 py-2 shadow-lg text-xs backdrop-blur-md space-y-0.5"
                      style={{
                        backgroundColor: 'var(--chart-tooltip-bg)',
                        borderColor: 'var(--chart-tooltip-border)',
                        color: 'var(--chart-tooltip-text)',
                      }}
                    >
                      <div className="font-semibold">{p.fullName}</div>
                      <div className="font-mono">
                        Stages: <strong>{p.integerStages}</strong> ({p.fractionalStages.toFixed(2)} frac)
                      </div>
                      <div className="font-mono opacity-85">
                        R = {p.refluxRatio.toFixed(2)} · V = {p.vaporFlowV.toFixed(1)} kmol/h
                      </div>
                    </div>
                  );
                }}
              />
              <ReferenceLine
                y={constraints.maxTheoreticalStages}
                stroke="#D97706"
                strokeWidth={1.8}
                strokeDasharray="6 4"
                label={{
                  value: `Max N = ${constraints.maxTheoreticalStages}`,
                  position: 'insideTopRight',
                  fill: '#D97706',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <Bar
                dataKey="integerStages"
                radius={[6, 6, 0, 0]}
                maxBarSize={54}
                isAnimationActive={false}
              >
                {scenarioComparisonBars.map((entry, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      entry.meetsAllConstraints
                        ? entry.isLive
                          ? '#10B981'
                          : '#14B8A6'
                        : entry.isLive
                        ? '#F59E0B'
                        : '#64748B'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </LabChartCard>

      {/* Operating Scenario Comparison Table */}
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        data-testid="distillation-scenario-comparison-card"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Distillation Scenario Comparison Table
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              All saved runs and the current live run are evaluated against the{' '}
              <strong className="text-slate-800 dark:text-slate-200">currently active</strong>{' '}
              constraints (<MathInline latex={`N \\le ${constraints.maxTheoreticalStages}`} />,{' '}
              <MathInline latex={`R \\le ${constraints.maxRefluxRatio.toFixed(2)}`} />) without
              modifying stored run outputs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customScenarioLabel}
              onChange={(e) => setCustomScenarioLabel(e.target.value)}
              placeholder="Optional custom label..."
              aria-label="Optional custom scenario label"
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-600 w-44"
            />
            <button
              type="button"
              onClick={() => {
                onSaveCurrentScenario(customScenarioLabel);
                setCustomScenarioLabel('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Labeled Run
            </button>
            {savedScenarios.length > 1 && (
              <button
                type="button"
                onClick={onClearScenarios}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Table
              </button>
            )}
          </div>
        </div>

        {/* Fair Comparison Guardrail Banner or Comparable Trade-Off Summary */}
        {!comparison.isComparable && comparison.comparisonWarning ? (
          <div
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200"
            data-testid="dist-comparison-warning"
            role="status"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="font-bold">{comparison.comparisonWarning}</div>
              <p className="text-amber-900 dark:text-amber-200/90 leading-snug">
                {comparison.tradeoffSummary}
              </p>
            </div>
          </div>
        ) : (
          <div
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
            data-testid="dist-comparison-summary"
          >
            <strong className="text-slate-900 dark:text-slate-100">Comparable Trade-Off Summary:</strong>{' '}
            {comparison.tradeoffSummary}
          </div>
        )}

        {/* Mobile Stacked Scenario Cards (< 640px) */}
        <div className="sm:hidden space-y-3" data-testid="distillation-scenario-mobile-cards">
          {savedScenarios.map((s) => {
            const evalRow = evaluatedRowById.get(s.id);
            return (
              <div
                key={`mob-${s.id}`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/60 p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{s.label}</span>
                    {renderScenarioStatusBadge(evalRow)}
                  </div>
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadScenario(s.inputs)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-md cursor-pointer"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveScenario(s.id)}
                      aria-label={`Remove ${s.label}`}
                      className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">α &amp; Feed q</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      α={s.inputs.relativeVolatility_alpha.toFixed(2)} · q={s.inputs.feedQuality_q.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Reflux R (Rmin)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {s.inputs.refluxRatio_R.toFixed(2)} (
                      {s.minimumReflux_Rmin !== null ? s.minimumReflux_Rmin.toFixed(2) : '—'})
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Stages N (NF)</div>
                    <div className="font-semibold text-indigo-700 dark:text-indigo-400">
                      {s.totalTheoreticalStages !== null && s.fractionalTheoreticalStages !== null
                        ? `${s.totalTheoreticalStages} (${s.fractionalTheoreticalStages.toFixed(2)}) · NF=${s.feedStageNumber ?? '—'}`
                        : evalRow?.operatingPointStatus === 'unconverged_stages'
                        ? 'Unconverged'
                        : 'Pinched'}
                    </div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-slate-200/80 dark:border-slate-800">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Vapor V</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {evalRow ? `${evalRow.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h` : '—'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tablet & Desktop Full Comparison Table */}
        <div
          className="hidden sm:block overflow-x-auto rounded-lg"
          role="region"
          aria-label="Distillation Scenario Comparison Table"
          tabIndex={0}
          data-testid="distillation-comparison-table-scroller"
        >
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-sans">
                <th className="py-2 px-2 font-semibold whitespace-nowrap">Scenario</th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  <MathInline latex="\alpha / q" />
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  <MathInline latex="R\,(R_{\min})" />
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  <MathInline latex="z_F \to x_D / x_B" />
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  Stages <MathInline latex="N" />
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  Feed <MathInline latex="N_F" />
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">
                  Vapor <MathInline latex="V" /> (kmol/h)
                </th>
                <th className="py-2 px-1.5 font-semibold whitespace-nowrap">Design Status</th>
                <th className="py-2 px-2 font-semibold text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {savedScenarios.map((s) => {
                const evalRow = evaluatedRowById.get(s.id);
                const isLowestR =
                  comparison.isComparable && comparison.lowestRefluxPassingId === s.id;
                const isLowestN =
                  comparison.isComparable && comparison.lowestStagesPassingId === s.id;

                return (
                  <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-2 font-sans font-medium text-slate-900 dark:text-slate-100 max-w-[175px] whitespace-normal leading-snug">
                      <div>{s.label}</div>
                      {(isLowestR || isLowestN) && (
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {isLowestR && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-[10px] font-semibold">
                              Lowest R / V
                            </span>
                          )}
                          {isLowestN && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">
                              Fewest N
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {s.inputs.relativeVolatility_alpha.toFixed(2)} / {s.inputs.feedQuality_q.toFixed(2)}
                    </td>
                    <td className="py-2 px-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {s.inputs.refluxRatio_R.toFixed(2)}{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        ({s.minimumReflux_Rmin !== null ? s.minimumReflux_Rmin.toFixed(2) : '—'})
                      </span>
                    </td>
                    <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {s.inputs.feedComposition_zF.toFixed(2)}→
                      {s.inputs.distillateComposition_xD.toFixed(2)}/
                      {s.inputs.bottomsComposition_xB.toFixed(2)}
                    </td>
                    <td className="py-2 px-1.5 font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                      {s.totalTheoreticalStages !== null && s.fractionalTheoreticalStages !== null ? (
                        `${s.totalTheoreticalStages} (${s.fractionalTheoreticalStages.toFixed(2)})`
                      ) : (
                        <span className="text-rose-700 dark:text-rose-400">
                          {evalRow?.operatingPointStatus === 'unconverged_stages'
                            ? 'Unconverged'
                            : 'Pinched'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {s.feedStageNumber !== null ? `Stg ${s.feedStageNumber}` : '—'}
                    </td>
                    <td className="py-2 px-1.5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {evalRow ? evalRow.rectifyingVapor_V_kmol_h.toFixed(1) : '—'}
                    </td>
                    <td className="py-2 px-1.5 whitespace-nowrap">
                      {renderScenarioStatusBadge(evalRow)}
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 font-sans">
                        <button
                          type="button"
                          onClick={() => onLoadScenario(s.inputs)}
                          aria-label={`Load ${s.label}`}
                          className="px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveScenario(s.id)}
                          aria-label={`Remove ${s.label}`}
                          className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 transition-colors cursor-pointer rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* Current Live Run Row */}
              <tr className="bg-indigo-50/50 dark:bg-indigo-950/35 font-semibold">
                <td className="py-2 px-2 font-sans text-indigo-950 dark:text-indigo-100 max-w-[175px] whitespace-normal leading-snug">
                  <div>Current Live Run</div>
                  {comparison.isComparable &&
                    (comparison.lowestRefluxPassingId === 'live' ||
                      comparison.lowestStagesPassingId === 'live') && (
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {comparison.lowestRefluxPassingId === 'live' && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/70 text-indigo-900 dark:text-indigo-200 border border-indigo-300 dark:border-indigo-700 text-[10px] font-semibold">
                            Lowest R / V
                          </span>
                        )}
                        {comparison.lowestStagesPassingId === 'live' && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">
                            Fewest N
                          </span>
                        )}
                      </div>
                    )}
                </td>
                <td className="py-2 px-1.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {inputs.relativeVolatility_alpha.toFixed(2)} / {inputs.feedQuality_q.toFixed(2)}
                </td>
                <td className="py-2 px-1.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {inputs.refluxRatio_R.toFixed(2)}{' '}
                  <span className="text-slate-500 dark:text-slate-400 font-normal">
                    (
                    {results.minimumReflux.minimumRefluxRatio_Rmin !== null
                      ? results.minimumReflux.minimumRefluxRatio_Rmin.toFixed(2)
                      : '—'}
                    )
                  </span>
                </td>
                <td className="py-2 px-1.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {inputs.feedComposition_zF.toFixed(2)}→{inputs.distillateComposition_xD.toFixed(2)}/
                  {inputs.bottomsComposition_xB.toFixed(2)}
                </td>
                <td className="py-2 px-1.5 text-indigo-800 dark:text-indigo-300 whitespace-nowrap">
                  {results.stageCalculation.totalTheoreticalStages !== null &&
                  results.stageCalculation.fractionalTheoreticalStages !== null ? (
                    `${results.stageCalculation.totalTheoreticalStages} (${results.stageCalculation.fractionalTheoreticalStages.toFixed(2)})`
                  ) : (
                    <span className="text-rose-700 dark:text-rose-400">
                      {liveEvaluatedRow?.operatingPointStatus === 'unconverged_stages'
                        ? 'Unconverged'
                        : 'Pinched'}
                    </span>
                  )}
                </td>
                <td className="py-2 px-1.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {results.stageCalculation.feedStageNumber !== null
                    ? `Stg ${results.stageCalculation.feedStageNumber}`
                    : '—'}
                </td>
                <td className="py-2 px-1.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {results.internalFlows.rectifyingVapor_V_kmol_h.toFixed(1)}
                </td>
                <td className="py-2 px-1.5 whitespace-nowrap">
                  {renderScenarioStatusBadge(liveEvaluatedRow ?? undefined)}
                </td>
                <td className="py-2 px-2 text-right font-sans text-[11px] text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                  Active
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
