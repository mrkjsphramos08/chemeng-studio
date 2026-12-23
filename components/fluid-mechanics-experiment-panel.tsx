'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Target,
  XCircle,
} from 'lucide-react';
import { FluidMechanicsInputs, FluidMechanicsResults } from '@/lib/fluid-mechanics';
import {
  FluidDesignConstraints,
  FluidDesignEvaluation,
} from '@/lib/fluid-mechanics-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface FluidMechanicsExperimentPanelProps {
  inputs: FluidMechanicsInputs;
  results: FluidMechanicsResults;
  constraints: FluidDesignConstraints;
  evaluation: FluidDesignEvaluation;
  onChangeMaxPressureLoss: (nextMax_kPa: number) => void;
  onChangeMaxVelocity: (nextMax_m_s: number) => void;
}

export function FluidMechanicsExperimentPanel({
  inputs,
  results,
  constraints,
  evaluation,
  onChangeMaxPressureLoss,
  onChangeMaxVelocity,
}: FluidMechanicsExperimentPanelProps) {
  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
        };
      case 'exceeds_pressure':
      case 'exceeds_velocity':
      case 'exceeds_multiple':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-800/70',
        };
      case 'no_feasible_diameter':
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

  const { candidate, minimumFeasible } = evaluation;
  const rangeMinMm = (minimumFeasible.searchBounds.minDiameter_m * 1000).toFixed(0);
  const rangeMaxMm = (minimumFeasible.searchBounds.maxDiameter_m * 1000).toFixed(0);

  const dpSubtext = (() => {
    if (!results.isValid) return 'Resolve invalid inputs';
    if (!candidate.isApplicable) {
      return candidate.inapplicableReason === 'zero_flow'
        ? 'Zero flow (inapplicable)'
        : 'Enter valid limits';
    }
    const marginText = candidate.pressureLossPass
      ? `Under limit by ${candidate.pressureMargin_kPa.toFixed(2)} kPa`
      : `Exceeds by ${Math.abs(candidate.pressureMargin_kPa).toFixed(2)} kPa`;
    return inputs.elevationDiff_m > 0 ? `${marginText} · excl. Δz` : marginText;
  })();

  const velocitySubtext = (() => {
    if (!results.isValid) return 'Resolve invalid inputs';
    if (!candidate.isApplicable) {
      return candidate.inapplicableReason === 'zero_flow'
        ? 'Set Q > 0 L/s to size'
        : 'Enter valid limits';
    }
    return candidate.velocityPass
      ? `Under limit by ${candidate.velocityMargin_m_s.toFixed(2)} m/s`
      : `Exceeds by ${Math.abs(candidate.velocityMargin_m_s).toFixed(2)} m/s`;
  })();

  const minDiameterDisplay = (() => {
    if (!results.isValid || !candidate.isApplicable) {
      return {
        primary: '—',
        secondary:
          candidate.inapplicableReason === 'zero_flow'
            ? 'Requires Q > 0 L/s'
            : 'Check inputs & limits',
      };
    }
    const dMin = minimumFeasible.minFeasibleDiameter_m;
    if (dMin === null) {
      return {
        primary: 'None in range',
        secondary: `Modeled: ${rangeMinMm}–${rangeMaxMm} mm`,
      };
    }
    const deltaMm = (dMin - inputs.diameter_m) * 1000;
    const deltaLabel =
      Math.abs(deltaMm) < 0.2
        ? 'At threshold'
        : deltaMm > 0
          ? `+${deltaMm.toFixed(1)} mm needed`
          : `${Math.abs(deltaMm).toFixed(1)} mm margin`;
    return {
      primary: `${dMin.toFixed(4)} m`,
      secondary: `${(dMin * 1000).toFixed(1)} mm · ${deltaLabel} (${rangeMinMm}–${rangeMaxMm} mm)`,
    };
  })();

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3.5 sm:p-4 space-y-3`}
      data-testid="fluid-experiment-panel"
    >
      {/* Top Row: Pipe Sizing Objective + Live Status Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Pipe Sizing &amp; Hydraulic Design Objective
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Design a pipe to deliver{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="Q" /> = {inputs.flowRate_L_s.toFixed(1)} L/s
            </strong>{' '}
            with frictional loss{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="\Delta P_{\mathrm{f}}" /> ≤{' '}
              {constraints.maxFrictionalPressureLoss_kPa < 1
                ? constraints.maxFrictionalPressureLoss_kPa.toFixed(2)
                : constraints.maxFrictionalPressureLoss_kPa.toFixed(1)}{' '}
              kPa
            </strong>{' '}
            and velocity{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="v" /> ≤ {constraints.maxVelocity_m_s.toFixed(2)} m/s
            </strong>
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="fluid-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

      {/* Middle Row: Compact 4-Cell Quantitative Scorecard */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* Cell 1: Editable Hydraulic Design Limits */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Allowable Design Limits
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label
                htmlFor="fluid-max-dp"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5"
              >
                Max ΔP<sub>f</sub> (kPa)
              </label>
              <NumericDraftInput
                id="fluid-max-dp"
                value={constraints.maxFrictionalPressureLoss_kPa}
                onCommit={(val) => onChangeMaxPressureLoss(val)}
                min={0.01}
                max={10000}
                step={1}
                aria-label="Maximum allowable frictional pressure loss in kPa"
                data-testid="fluid-max-dp-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
            </div>
            <div>
              <label
                htmlFor="fluid-max-velocity"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5"
              >
                Max v (m/s)
              </label>
              <NumericDraftInput
                id="fluid-max-velocity"
                value={constraints.maxVelocity_m_s}
                onCommit={(val) => onChangeMaxVelocity(val)}
                min={0.01}
                max={50}
                step={0.1}
                aria-label="Maximum allowable fluid velocity in meters per second"
                data-testid="fluid-max-velocity-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/40"
              />
            </div>
          </div>
        </div>

        {/* Cell 2: Calculated Frictional Pressure Loss */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Frictional <MathInline latex="\Delta P_{\mathrm{f}}" />
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              !candidate.isApplicable
                ? 'text-slate-700 dark:text-slate-300'
                : candidate.pressureLossPass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="fluid-eval-dp"
          >
            {results.isValid ? `${results.frictionalPressureLoss_kPa.toFixed(2)} kPa` : '—'}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight">{dpSubtext}</p>
        </div>

        {/* Cell 3: Calculated Fluid Velocity */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Fluid Velocity (<MathInline latex="v" />)
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              !candidate.isApplicable
                ? 'text-slate-700 dark:text-slate-300'
                : candidate.velocityPass
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-amber-800 dark:text-amber-400'
            }`}
            data-testid="fluid-eval-velocity"
          >
            {results.isValid ? `${results.velocity_m_s.toFixed(2)} m/s` : '—'}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight">{velocitySubtext}</p>
        </div>

        {/* Cell 4: Minimum Feasible Diameter Within Modeled Range */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Min. Feasible Diameter
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              evaluation.status === 'no_feasible_diameter'
                ? 'text-rose-800 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
            data-testid="fluid-min-diameter"
          >
            {minDiameterDisplay.primary}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums leading-tight">
            {minDiameterDisplay.secondary}
          </p>
        </div>
      </div>

      {/* Bottom Row: Solver-Derived Engineering Interpretation */}
      <div
        className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1"
        data-testid="fluid-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Scope: steady Darcy–Weisbach/Colebrook–White pipe hydraulics (no pump H–Q curve, cavitation/NPSH, or pipe cost/NPS sizing)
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
