'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Target,
  XCircle,
} from 'lucide-react';
import {
  ReactionEngineeringInputs,
  ReactionEngineeringResults,
} from '@/lib/reaction-engineering';
import {
  ReactionDesignConstraints,
  ReactionDesignEvaluation,
} from '@/lib/reaction-engineering-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface ReactionEngineeringExperimentPanelProps {
  inputs: ReactionEngineeringInputs;
  results: ReactionEngineeringResults;
  constraints: ReactionDesignConstraints;
  evaluation: ReactionDesignEvaluation;
  onUpdateConstraints: (patch: Partial<ReactionDesignConstraints>) => void;
  onUpdateTargetConversion: (targetPct: number) => void;
}

export function ReactionEngineeringExperimentPanel({
  inputs,
  results,
  constraints,
  evaluation,
  onUpdateConstraints,
  onUpdateTargetConversion,
}: ReactionEngineeringExperimentPanelProps) {
  const isBatch = inputs.reactorType === 'batch';

  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
        };
      case 'below_conversion_target':
      case 'exceeds_budget':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-800/70',
        };
      case 'fails_both':
      case 'unachievable_target':
      case 'invalid_inputs':
        return {
          badge:
            'bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-800',
          icon: <XCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-rose-200 dark:border-rose-800/70',
        };
      default:
        return {
          badge:
            'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
          icon: <Info className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-slate-200 dark:border-slate-800',
        };
    }
  })();

  const { conversionCheck, budgetCheck } = evaluation;

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="rxn-experiment-panel"
    >
      {/* Top Row: Objective & Status */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Reactor Sizing Objective &amp; Design Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
            Achieve isothermal conversion{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="X" /> ≥ {inputs.targetConversion_pct.toFixed(0)}%
            </strong>{' '}
            for first-order <MathInline latex="A \to B" /> (<MathInline latex="k" /> ={' '}
            {inputs.rateConstant_per_s.toFixed(4)} s⁻¹) within{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {isBatch
                ? `t ≤ ${constraints.maxBatchTime_s.toFixed(0)} s`
                : `V ≤ ${constraints.maxReactorVolume_m3.toFixed(2)} m³`}
            </strong>
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="rxn-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

      {/* Middle Row: 4-Cell Quantitative Scorecard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* Cell 1: Editable Design Constraints */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Design Limits
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Editable</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label
                htmlFor="rxn-limit-target-x"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Target X (%)
              </label>
              <NumericDraftInput
                id="rxn-limit-target-x"
                value={inputs.targetConversion_pct}
                onCommit={(val) => onUpdateTargetConversion(val)}
                min={0}
                max={100}
                step={1}
                aria-label="Target conversion percentage"
                data-testid="rxn-limit-target-x-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label
                htmlFor="rxn-limit-budget"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                {isBatch ? 'Max t (s)' : 'Max V (m³)'}
              </label>
              <NumericDraftInput
                id="rxn-limit-budget"
                value={isBatch ? constraints.maxBatchTime_s : constraints.maxReactorVolume_m3}
                onCommit={(val) =>
                  isBatch
                    ? onUpdateConstraints({ maxBatchTime_s: val })
                    : onUpdateConstraints({ maxReactorVolume_m3: val })
                }
                min={isBatch ? 5 : 0.1}
                max={isBatch ? 10000 : 500}
                step={isBatch ? 5 : 0.1}
                aria-label={isBatch ? 'Maximum batch reaction time' : 'Maximum reactor volume'}
                data-testid="rxn-limit-budget-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            {isBatch
              ? 'Active reaction hold only (excludes turnaround).'
              : 'Continuous steady-state volume budget.'}
          </p>
        </div>

        {/* Cell 2: Conversion Check */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Conversion <MathInline latex="X" />
            </span>
            {conversionCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  conversionCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {conversionCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              conversionCheck.pass === null
                ? 'text-slate-700 dark:text-slate-300'
                : conversionCheck.pass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="rxn-eval-conversion"
          >
            {conversionCheck.actual_pct !== null
              ? `${conversionCheck.actual_pct.toFixed(1)}%`
              : '—'}{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / ≥ {conversionCheck.target_pct.toFixed(0)}%
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            {conversionCheck.margin_pct !== null
              ? `Margin: ${conversionCheck.margin_pct >= 0 ? '+' : ''}${conversionCheck.margin_pct.toFixed(1)} pp · Da = ${results.activeReactor.damkohlerNumber.toFixed(2)}`
              : 'Resolve input errors'}
          </p>
        </div>

        {/* Cell 3: Volume / Time Budget */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {budgetCheck.metricLabel}
            </span>
            {budgetCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  budgetCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {budgetCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              budgetCheck.pass === null
                ? 'text-slate-700 dark:text-slate-300'
                : budgetCheck.pass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="rxn-eval-budget"
          >
            {budgetCheck.actualValue !== null
              ? `${budgetCheck.actualValue.toFixed(isBatch ? 1 : 2)} ${budgetCheck.unit}`
              : '—'}{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / {budgetCheck.limitValue.toFixed(isBatch ? 0 : 2)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            {budgetCheck.requiredForTarget !== null
              ? `Req. for target: ${budgetCheck.requiredForTarget.toFixed(isBatch ? 1 : 2)} ${budgetCheck.unit}`
              : 'Target unbounded'}
          </p>
        </div>

        {/* Cell 4: CSTR vs. PFR Sizing Penalty */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              CSTR / PFR Ratio
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                budgetCheck.targetFitsBudget
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
              }`}
            >
              {budgetCheck.targetFitsBudget ? 'FEASIBLE' : 'TIGHT'}
            </span>
          </div>
          <div
            className="text-base sm:text-lg font-mono font-bold tabular-nums text-emerald-800 dark:text-emerald-400"
            data-testid="rxn-eval-ratio"
          >
            {evaluation.cstrToPfrVolumeRatio !== null
              ? `${evaluation.cstrToPfrVolumeRatio.toFixed(2)}×`
              : 'Unbounded'}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            {results.targetDesign.requiredVolumePFR_m3 !== null &&
            results.targetDesign.requiredVolumeCSTR_m3 !== null
              ? `PFR ${results.targetDesign.requiredVolumePFR_m3.toFixed(2)} vs CSTR ${results.targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³`
              : 'Requires k > 0 & X < 100%'}
          </p>
        </div>
      </div>

      {/* Bottom Row: Engineering Interpretation */}
      <div
        className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1"
        data-testid="rxn-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Scope: isothermal constant-density <MathInline latex="A \to B" /> (<MathInline latex="-r_A = kC_A" />)
          </span>
        </div>
        <ul className="space-y-0.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
          {evaluation.interpretations.map((line, idx) => (
            <li key={idx} className="leading-snug">
              {line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
