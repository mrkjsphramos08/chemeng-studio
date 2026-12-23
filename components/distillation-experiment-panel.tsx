'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Target,
  XCircle,
} from 'lucide-react';
import { DistillationInputs, DistillationResults, MAX_SAFEGUARD_STAGES } from '@/lib/distillation';
import {
  DISTILLATION_MODEL_REFLUX_BOUNDS,
  DistillationDesignConstraints,
  DistillationDesignEvaluation,
} from '@/lib/distillation-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface DistillationExperimentPanelProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  constraints: DistillationDesignConstraints;
  evaluation: DistillationDesignEvaluation;
  onUpdateConstraints: (patch: Partial<DistillationDesignConstraints>) => void;
}

export function DistillationExperimentPanel({
  inputs,
  results,
  constraints,
  evaluation,
  onUpdateConstraints,
}: DistillationExperimentPanelProps) {
  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
        };
      case 'exceeds_stage_budget':
      case 'exceeds_reflux_limit':
      case 'exceeds_multiple':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-800/70',
        };
      case 'below_minimum_reflux':
      case 'unconverged_stages':
      case 'no_feasible_point_in_range':
      case 'invalid_operating_conditions':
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

  const { operatingPointCheck, feasibilitySearch, internalFlowSummary } = evaluation;
  const { stageCheck, refluxCheck } = operatingPointCheck;
  const { requiredReflux, feasibleWindow } = feasibilitySearch;
  const rMin = results.minimumReflux.minimumRefluxRatio_Rmin;
  const fenskeNmin = results.minimumReflux.fenskeMinimumStages_Nmin;

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="dist-experiment-panel"
    >
      {/* Top Row: Column Design Objective + Headline Status Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Column Design Objective &amp; Specification Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
            Achieve binary separation{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="z_F" /> = {inputs.feedComposition_zF.toFixed(2)} →{' '}
              <MathInline latex="x_D" /> = {inputs.distillateComposition_xD.toFixed(2)} /{' '}
              <MathInline latex="x_B" /> = {inputs.bottomsComposition_xB.toFixed(2)}
            </strong>{' '}
            (<MathInline latex="\alpha" /> = {inputs.relativeVolatility_alpha.toFixed(2)},{' '}
            <MathInline latex="q" /> = {inputs.feedQuality_q.toFixed(2)}) within{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="N" /> ≤ {constraints.maxTheoreticalStages} stages
            </strong>{' '}
            and{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="R" /> ≤ {constraints.maxRefluxRatio.toFixed(2)}
            </strong>
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="dist-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

      {/* Explicit 3-Part Separation Strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
        <span className="text-slate-600 dark:text-slate-400">
          <strong className="text-slate-800 dark:text-slate-200 font-semibold">Inputs:</strong>{' '}
          <span
            className={
              evaluation.inputsAndConstraintsValid
                ? 'text-emerald-800 dark:text-emerald-400 font-medium'
                : 'text-rose-700 dark:text-rose-400 font-semibold'
            }
          >
            {evaluation.inputsAndConstraintsValid ? 'Valid' : 'Invalid'}
          </span>
        </span>
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
        <span className="text-slate-600 dark:text-slate-400" data-testid="dist-op-point-status">
          <strong className="text-slate-800 dark:text-slate-200 font-semibold">Current Point:</strong>{' '}
          <span
            className={
              operatingPointCheck.meetsAllConstraints
                ? 'text-emerald-800 dark:text-emerald-400 font-medium'
                : operatingPointCheck.status === 'below_minimum_reflux' ||
                    operatingPointCheck.status === 'unconverged_stages' ||
                    operatingPointCheck.status === 'invalid_operating_conditions'
                  ? 'text-rose-700 dark:text-rose-400 font-semibold'
                  : 'text-amber-800 dark:text-amber-400 font-medium'
            }
          >
            {operatingPointCheck.statusLabel}
          </span>
        </span>
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
        <span className="text-slate-600 dark:text-slate-400" data-testid="dist-search-feasibility-status">
          <strong className="text-slate-800 dark:text-slate-200 font-semibold">Design Window:</strong>{' '}
          <span
            className={
              feasibilitySearch.feasibleWindowExists
                ? 'text-emerald-800 dark:text-emerald-400 font-medium'
                : 'text-rose-700 dark:text-rose-400 font-semibold'
            }
          >
            {feasibilitySearch.feasibleWindow
              ? `Feasible R ∈ [${feasibilitySearch.feasibleWindow.minR.toFixed(2)}, ${feasibilitySearch.feasibleWindow.maxR.toFixed(2)}]`
              : feasibilitySearch.statusLabel}
          </span>
        </span>
      </div>

      {/* Middle Row: Compact 4-Cell Quantitative Scorecard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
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
                htmlFor="dist-limit-stages"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Max N (stages)
              </label>
              <NumericDraftInput
                id="dist-limit-stages"
                value={constraints.maxTheoreticalStages}
                onCommit={(val) =>
                  onUpdateConstraints({ maxTheoreticalStages: Math.round(val) })
                }
                min={1}
                max={MAX_SAFEGUARD_STAGES}
                step={1}
                aria-label="Maximum allowable integer theoretical stages"
                data-testid="dist-limit-stages-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <div>
              <label
                htmlFor="dist-limit-reflux"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Max R (L/D)
              </label>
              <NumericDraftInput
                id="dist-limit-reflux"
                value={constraints.maxRefluxRatio}
                onCommit={(val) => onUpdateConstraints({ maxRefluxRatio: val })}
                min={DISTILLATION_MODEL_REFLUX_BOUNDS.minR}
                max={DISTILLATION_MODEL_REFLUX_BOUNDS.maxR}
                step={0.1}
                aria-label="Maximum allowable external reflux ratio"
                data-testid="dist-limit-reflux-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            Integer <MathInline latex="N" /> incl. partial reboiler (1), excl. total condenser (0).
          </p>
        </div>

        {/* Cell 2: Theoretical Stages vs. Stage Budget */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Stages <MathInline latex="N" /> vs. Budget
            </span>
            {stageCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  stageCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {stageCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              stageCheck.pass === null
                ? 'text-slate-700 dark:text-slate-300'
                : stageCheck.pass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="dist-eval-stages"
          >
            {stageCheck.actualIntegerStages !== null
              ? `${stageCheck.actualIntegerStages} `
              : operatingPointCheck.status === 'below_minimum_reflux'
                ? 'Pinched'
                : operatingPointCheck.status === 'unconverged_stages'
                  ? 'Unconverged'
                  : 'Invalid'}
            {stageCheck.actualFractionalStages !== null && (
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                ({stageCheck.actualFractionalStages.toFixed(2)} frac)
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            Limit ≤ {constraints.maxTheoreticalStages} · Fenske{' '}
            <MathInline latex="N_{\min}" /> = {fenskeNmin !== null ? fenskeNmin.toFixed(2) : '—'}
          </p>
        </div>

        {/* Cell 3: Operating Reflux & Modeled Internal Vapor Flow */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Reflux <MathInline latex="R" /> &amp; Vapor <MathInline latex="V" />
            </span>
            {refluxCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  refluxCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {refluxCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              refluxCheck.pass === null
                ? 'text-slate-700 dark:text-slate-300'
                : refluxCheck.pass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="dist-eval-reflux"
          >
            {inputs.refluxRatio_R.toFixed(2)}{' '}
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              / {constraints.maxRefluxRatio.toFixed(2)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            <MathInline latex="R_{\min}" /> = {rMin !== null ? rMin.toFixed(3) : '—'} ·{' '}
            <MathInline latex="V" /> ={' '}
            {results.isValid ? `${internalFlowSummary.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h` : '—'}
          </p>
        </div>

        {/* Cell 4: Estimated Min. Reflux for Stage Budget */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Est. <MathInline latex="R" /> for <MathInline latex="N \le" /> {constraints.maxTheoreticalStages}
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                feasibilitySearch.feasibleWindowExists
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
              }`}
            >
              {feasibilitySearch.feasibleWindowExists
                ? 'WINDOW'
                : requiredReflux.belowFenskeLimit
                  ? '< N_min'
                  : 'NO WINDOW'}
            </span>
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              feasibilitySearch.feasibleWindowExists
                ? 'text-indigo-800 dark:text-indigo-300'
                : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="dist-eval-required-reflux"
          >
            {requiredReflux.found && requiredReflux.estimatedRequiredReflux_R !== null
              ? `R ≈ ${requiredReflux.estimatedRequiredReflux_R.toFixed(2)}`
              : 'None in range'}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            {feasibleWindow
              ? `Window [${feasibleWindow.minR.toFixed(2)}, ${feasibleWindow.maxR.toFixed(2)}]`
              : requiredReflux.belowFenskeLimit
                ? `Below Fenske N_min (${fenskeNmin?.toFixed(2) ?? '—'})`
                : requiredReflux.found && requiredReflux.estimatedRequiredReflux_R !== null
                  ? `Exceeds R_max (${constraints.maxRefluxRatio.toFixed(2)})`
                  : `Explored [${requiredReflux.exploredMinR.toFixed(2)}, ${requiredReflux.exploredMaxR.toFixed(1)}]`}
          </p>
        </div>
      </div>

      {/* Bottom Row: Engineering Interpretation */}
      <div
        className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1"
        data-testid="dist-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Scope: constant <MathInline latex="\alpha" />, CMO, 100% ideal theoretical stages (not
            physical trays); <MathInline latex="V" /> (kmol/h) is an internal circulation indicator,
            not kW heat duty.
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
