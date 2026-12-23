'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Target,
  XCircle,
  Info,
} from 'lucide-react';
import { HeatExchangerInputs, HeatExchangerResults } from '@/lib/heat-exchanger';
import {
  HeatExchangerTargetEvaluation,
  HeatExchangerTargetSpec,
  HeatExchangerTargetVariable,
  NOMINAL_MAX_AREA_M2,
} from '@/lib/heat-exchanger-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface HeatExchangerExperimentPanelProps {
  inputs: HeatExchangerInputs;
  results: HeatExchangerResults;
  targetSpec: HeatExchangerTargetSpec;
  evaluation: HeatExchangerTargetEvaluation;
  onChangeTargetVariable: (variable: HeatExchangerTargetVariable) => void;
  onChangeTargetTemp: (nextTemp_C: number) => void;
}

export function HeatExchangerExperimentPanel({
  inputs,
  results,
  targetSpec,
  evaluation,
  onChangeTargetVariable,
  onChangeTargetTemp,
}: HeatExchangerExperimentPanelProps) {
  const isCold = targetSpec.variable === 'Tc_out';

  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'achieved':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-900/70',
        };
      case 'not_achieved':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-900/70',
        };
      case 'unreachable':
        return {
          badge:
            'bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-800',
          icon: <XCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-rose-200 dark:border-rose-900/70',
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

  const formattedDiff = (() => {
    if (!results.isValid) return '—';
    const sign = evaluation.difference_C >= 0 ? '+' : '−';
    return `${sign}${Math.abs(evaluation.difference_C).toFixed(2)} °C`;
  })();

  const diffSubtext = (() => {
    if (!results.isValid) return 'Resolve invalid inputs';
    if (evaluation.status === 'unreachable') {
      return isCold
        ? `Exceeds max ${evaluation.thermodynamicLimit_C.toFixed(1)} °C`
        : `Below min ${evaluation.thermodynamicLimit_C.toFixed(1)} °C`;
    }
    if (evaluation.status === 'achieved') {
      return evaluation.margin_C >= 0
        ? `Meets spec (±${evaluation.tolerance_C.toFixed(1)} °C tol.)`
        : `Within ±${evaluation.tolerance_C.toFixed(1)} °C tolerance`;
    }
    return `Short by ${Math.abs(evaluation.margin_C).toFixed(2)} °C (±${evaluation.tolerance_C.toFixed(1)} °C tol.)`;
  })();

  const requiredAreaDisplay = (() => {
    if (!results.isValid) return { primary: '—', secondary: 'Invalid inputs' };
    if (evaluation.requiredArea_m2 === null) {
      return {
        primary: 'Unreachable',
        secondary:
          evaluation.unreachableReason === 'zero_conductance'
            ? 'Requires U > 0 W/(m²·K)'
            : 'Infinite area / Cmin capped',
      };
    }
    const req = evaluation.requiredArea_m2;
    const delta = evaluation.areaDelta_m2 ?? 0;
    const deltaText =
      Math.abs(delta) < 0.05
        ? 'Matches active area'
        : delta > 0
          ? `+${delta.toFixed(2)} m² needed`
          : `${Math.abs(delta).toFixed(2)} m² surplus`;

    return {
      primary:
        req > NOMINAL_MAX_AREA_M2
          ? `${req.toFixed(1)} m² (>50 m²)`
          : `${req.toFixed(2)} m²`,
      secondary: `${deltaText} (at fixed U, ṁ)`,
    };
  })();

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3.5 sm:p-4 space-y-3`}
      data-testid="hx-experiment-panel"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 shrink-0" style={{ color: 'var(--lab-accent)' }} aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
              Engineering Experiment Objective
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isCold ? (
              <>
                Determine whether this exchanger can heat the cold stream to{' '}
                <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  <MathInline latex="T_{c,\mathrm{out}}" /> ≥ {targetSpec.targetTemp_C.toFixed(1)} °C
                </strong>{' '}
                and evaluate the area, flow, and duty trade-offs.
              </>
            ) : (
              <>
                Determine whether this exchanger can cool the hot stream to{' '}
                <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  <MathInline latex="T_{h,\mathrm{out}}" /> ≤ {targetSpec.targetTemp_C.toFixed(1)} °C
                </strong>{' '}
                and evaluate the area, flow, and duty trade-offs.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
            role="group"
            aria-label="Select target outlet temperature variable"
          >
            <button
              type="button"
              onClick={() => onChangeTargetVariable('Tc_out')}
              aria-pressed={isCold}
              data-testid="hx-target-mode-cold"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                isCold
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Cold Outlet (Tc,out)
            </button>
            <button
              type="button"
              onClick={() => onChangeTargetVariable('Th_out')}
              aria-pressed={!isCold}
              data-testid="hx-target-mode-hot"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !isCold
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Hot Outlet (Th,out)
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap ${statusStyles.badge}`}
            data-testid="hx-target-status"
            role="status"
            aria-live="polite"
          >
            {statusStyles.icon}
            {evaluation.statusLabel}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <label
            htmlFor="hx-target-temp"
            className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1"
          >
            {isCold ? 'Target Tc,out (°C)' : 'Target Th,out (°C)'}
          </label>
          <div className="flex items-center gap-1.5">
            <NumericDraftInput
              id="hx-target-temp"
              value={targetSpec.targetTemp_C}
              onCommit={(val) => onChangeTargetTemp(val)}
              min={-50}
              max={300}
              step={0.5}
              aria-label={
                isCold
                  ? 'Target cold outlet temperature in degrees Celsius'
                  : 'Target hot outlet temperature in degrees Celsius'
              }
              data-testid="hx-target-temp-input"
              className="w-20 sm:w-24 px-2 py-1 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <span className="text-xs font-mono text-slate-600 dark:text-slate-400">°C</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {results.isValid
              ? isCold
                ? `Limit < ${evaluation.thermodynamicLimit_C.toFixed(1)} °C`
                : `Limit > ${evaluation.thermodynamicLimit_C.toFixed(1)} °C`
              : 'Fix inputs for limit'}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Calculated {isCold ? 'Tc,out' : 'Th,out'}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              isCold ? 'text-sky-700 dark:text-sky-400' : 'text-rose-700 dark:text-rose-400'
            }`}
            data-testid="hx-target-calculated"
          >
            {results.isValid ? `${evaluation.calculatedTemp_C.toFixed(2)} °C` : '—'}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            A = {inputs.A.toFixed(1)} m² · ε ={' '}
            {results.isValid ? `${results.effectiveness_pct.toFixed(1)}%` : '—'}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Difference (Calc − Target)
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              evaluation.status === 'achieved'
                ? 'text-emerald-700 dark:text-emerald-400'
                : evaluation.status === 'unreachable'
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-amber-700 dark:text-amber-400'
            }`}
            data-testid="hx-target-diff"
          >
            {formattedDiff}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{diffSubtext}</p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
            Required Area (<MathInline latex="A_{\mathrm{req}}" />)
          </div>
          <div
            className="text-base sm:text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums"
            data-testid="hx-target-required-area"
          >
            {requiredAreaDisplay.primary}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
            {requiredAreaDisplay.secondary}
          </p>
        </div>
      </div>

      <div
        className="bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1"
        data-testid="hx-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Scope: 1D steady-state constant-Cp single-phase countercurrent model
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
