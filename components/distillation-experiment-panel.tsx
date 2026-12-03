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
          badge: 'bg-emerald-50 text-emerald-900 border-emerald-300',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200',
        };
      case 'exceeds_stage_budget':
      case 'exceeds_reflux_limit':
      case 'exceeds_multiple':
        return {
          badge: 'bg-amber-50 text-amber-900 border-amber-300',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200',
        };
      case 'below_minimum_reflux':
      case 'unconverged_stages':
      case 'no_feasible_point_in_range':
      case 'invalid_operating_conditions':
        return {
          badge: 'bg-rose-50 text-rose-900 border-rose-300',
          icon: <XCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-rose-200',
        };
      default:
        return {
          badge: 'bg-slate-100 text-slate-800 border-slate-300',
          icon: <Info className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-slate-200',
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
      className={`bg-white border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="dist-experiment-panel"
    >
      {/* Top Row: Column Design Objective + Headline Status Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Column Design Objective &amp; Specification Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-snug">
            Achieve binary separation{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              <MathInline latex="z_F" /> = {inputs.feedComposition_zF.toFixed(2)} →{' '}
              <MathInline latex="x_D" /> = {inputs.distillateComposition_xD.toFixed(2)} /{' '}
              <MathInline latex="x_B" /> = {inputs.bottomsComposition_xB.toFixed(2)}
            </strong>{' '}
            (<MathInline latex="\alpha" /> = {inputs.relativeVolatility_alpha.toFixed(2)},{' '}
            <MathInline latex="q" /> = {inputs.feedQuality_q.toFixed(2)}) within{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              <MathInline latex="N" /> ≤ {constraints.maxTheoreticalStages} stages
            </strong>{' '}
            and{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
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

      {/* Explicit 3-Part Separation Strip: Validity · Current Point · Overall Feasibility Window */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] bg-slate-50/90 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
        <span className="text-slate-600">
          <strong className="text-slate-800 font-semibold">Inputs:</strong>{' '}
          <span
            className={
              evaluation.inputsAndConstraintsValid
                ? 'text-emerald-800 font-medium'
                : 'text-rose-700 font-semibold'
            }
          >
            {evaluation.inputsAndConstraintsValid ? 'Valid' : 'Invalid'}
          </span>
        </span>
        <span className="text-slate-300" aria-hidden="true">
          |
        </span>
        <span className="text-slate-600" data-testid="dist-op-point-status">
          <strong className="text-slate-800 font-semibold">Current Point:</strong>{' '}
          <span
            className={
              operatingPointCheck.meetsAllConstraints
                ? 'text-emerald-800 font-medium'
                : operatingPointCheck.status === 'below_minimum_reflux' ||
                    operatingPointCheck.status === 'unconverged_stages' ||
                    operatingPointCheck.status === 'invalid_operating_conditions'
                  ? 'text-rose-700 font-semibold'
                  : 'text-amber-800 font-medium'
            }
          >
            {operatingPointCheck.statusLabel}
          </span>
        </span>
        <span className="text-slate-300" aria-hidden="true">
          |
        </span>
        <span className="text-slate-600" data-testid="dist-search-feasibility-status">
          <strong className="text-slate-800 font-semibold">Design Window:</strong>{' '}
          <span
            className={
              feasibilitySearch.feasibleWindowExists
                ? 'text-emerald-800 font-medium'
                : 'text-rose-700 font-semibold'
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
        {/* Cell 1: Editable Column Design Constraints */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Design Limits
            </span>
            <span className="text-[10px] font-mono text-slate-500">Editable</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label
                htmlFor="dist-limit-stages"
                className="block text-[10px] font-medium text-slate-600 mb-0.5 whitespace-nowrap"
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
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label
                htmlFor="dist-limit-reflux"
                className="block text-[10px] font-medium text-slate-600 mb-0.5 whitespace-nowrap"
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
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 leading-tight">
            Integer <MathInline latex="N" /> incl. partial reboiler (1), excl. total condenser (0).
          </p>
        </div>

        {/* Cell 2: Theoretical Stages vs. Stage Budget */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Stages <MathInline latex="N" /> vs. Budget
            </span>
            {stageCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  stageCheck.pass
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {stageCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              stageCheck.pass === null
                ? 'text-slate-700'
                : stageCheck.pass
                  ? 'text-emerald-800'
                  : 'text-rose-700'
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
              <span className="text-xs font-medium text-slate-600">
                ({stageCheck.actualFractionalStages.toFixed(2)} frac)
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight font-mono tabular-nums">
            Limit ≤ {constraints.maxTheoreticalStages} · Fenske{' '}
            <MathInline latex="N_{\min}" /> = {fenskeNmin !== null ? fenskeNmin.toFixed(2) : '—'}
          </p>
        </div>

        {/* Cell 3: Operating Reflux & Modeled Internal Vapor Flow */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Reflux <MathInline latex="R" /> &amp; Vapor <MathInline latex="V" />
            </span>
            {refluxCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  refluxCheck.pass
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {refluxCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              refluxCheck.pass === null
                ? 'text-slate-700'
                : refluxCheck.pass
                  ? 'text-emerald-800'
                  : 'text-rose-700'
            }`}
            data-testid="dist-eval-reflux"
          >
            {inputs.refluxRatio_R.toFixed(2)}{' '}
            <span className="text-xs font-medium text-slate-600">
              / {constraints.maxRefluxRatio.toFixed(2)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight font-mono tabular-nums">
            <MathInline latex="R_{\min}" /> = {rMin !== null ? rMin.toFixed(3) : '—'} ·{' '}
            <MathInline latex="V" /> ={' '}
            {results.isValid ? `${internalFlowSummary.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h` : '—'}
          </p>
        </div>

        {/* Cell 4: Estimated Min. Reflux for Stage Budget (Distinct from R_min) */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Est. <MathInline latex="R" /> for <MathInline latex="N \le" /> {constraints.maxTheoreticalStages}
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                feasibilitySearch.feasibleWindowExists
                  ? 'bg-teal-50 text-teal-900 border-teal-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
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
              feasibilitySearch.feasibleWindowExists ? 'text-teal-900' : 'text-rose-700'
            }`}
            data-testid="dist-eval-required-reflux"
          >
            {requiredReflux.found && requiredReflux.estimatedRequiredReflux_R !== null
              ? `R ≈ ${requiredReflux.estimatedRequiredReflux_R.toFixed(2)}`
              : 'None in range'}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight font-mono tabular-nums">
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

      {/* Bottom Row: Solver-Derived Engineering Interpretation + Scope Disclosure */}
      <div
        className="bg-slate-50/80 border border-slate-200/80 rounded-lg px-3 py-2 space-y-1"
        data-testid="dist-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500">
            Scope: constant <MathInline latex="\alpha" />, CMO, 100% ideal theoretical stages (not
            physical trays); <MathInline latex="V" /> (kmol/h) is an internal circulation indicator,
            not kW heat duty.
          </span>
        </div>
        <ul className="space-y-0.5 text-xs text-slate-700 list-disc pl-4">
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
