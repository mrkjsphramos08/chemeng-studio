'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Target, XCircle } from 'lucide-react';
import { BinaryVLEResults, PureFluidPVTResults } from '@/lib/thermodynamics';
import {
  PVTDesignConstraints,
  PVTDesignEvaluation,
  VLEDesignConstraints,
  VLEDesignEvaluation,
} from '@/lib/thermodynamics-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface PVTExperimentPanelProps {
  results: PureFluidPVTResults;
  constraints: PVTDesignConstraints;
  evaluation: PVTDesignEvaluation;
  onUpdateConstraints: (patch: Partial<PVTDesignConstraints>) => void;
}

export function PVTExperimentPanel({
  results,
  constraints,
  evaluation,
  onUpdateConstraints,
}: PVTExperimentPanelProps) {
  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
        };
      case 'eos_required':
      case 'exceeds_pressure':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-800/70',
        };
      case 'fails_both':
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

  const { idealGasCheck, pressureCheck } = evaluation;

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="thermo-pvt-experiment-panel"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Real-Gas Departure &amp; Vessel Pressure Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
            Verify whether{' '}
            <strong className="text-slate-900 dark:text-slate-100">{results.fluid.name}</strong> at{' '}
            <span className="font-mono tabular-nums">
              {results.temperature_K.toFixed(1)} K, {results.pressure_bar.toFixed(1)} bar
            </span>{' '}
            stays within ideal-gas error{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              |Z − 1| ≤ {constraints.maxIdealDeviation_pct.toFixed(1)}%
            </strong>{' '}
            and vessel rating{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              P ≤ {constraints.maxOperatingPressure_bar.toFixed(0)} bar
            </strong>
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="thermo-pvt-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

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
                htmlFor="pvt-limit-dev"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Max |Δv| (%)
              </label>
              <NumericDraftInput
                id="pvt-limit-dev"
                value={constraints.maxIdealDeviation_pct}
                onCommit={(val) => onUpdateConstraints({ maxIdealDeviation_pct: val })}
                min={0.5}
                max={50}
                step={0.5}
                aria-label="Maximum allowable ideal gas deviation percentage"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>
            <div>
              <label
                htmlFor="pvt-limit-p"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Max P (bar)
              </label>
              <NumericDraftInput
                id="pvt-limit-p"
                value={constraints.maxOperatingPressure_bar}
                onCommit={(val) => onUpdateConstraints({ maxOperatingPressure_bar: val })}
                min={5}
                max={500}
                step={5}
                aria-label="Maximum vessel pressure rating in bar"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            Tests whether <MathInline latex="PV = nRT" /> suffices or PR EOS is required.
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Ideal-Gas Error
            </span>
            {idealGasCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  idealGasCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                }`}
              >
                {idealGasCheck.pass ? 'IDEAL OK' : 'USE EOS'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              idealGasCheck.pass
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {idealGasCheck.absDeviation_pct !== null
              ? `${idealGasCheck.absDeviation_pct.toFixed(2)}%`
              : '—'}{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / ≤ {idealGasCheck.limit_pct.toFixed(1)}%
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            Z = {results.compressibilityFactor_Z.toFixed(4)} ({results.volumeDeviationPercent < 0 ? 'Attraction' : 'Repulsion'})
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Vessel Rating
            </span>
            {pressureCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  pressureCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {pressureCheck.pass ? 'PASS' : 'OVER'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              pressureCheck.pass
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {results.pressure_bar.toFixed(1)} bar{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / {constraints.maxOperatingPressure_bar.toFixed(0)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            T_r = {results.reducedTemperature_Tr.toFixed(3)} · P_r = {results.reducedPressure_Pr.toFixed(3)}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Cubic Root State
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800">
              {results.rootDiagnosis.hasMultipleValidRoots ? '3 ROOTS' : 'SINGLE'}
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-amber-800 dark:text-amber-400">
            v/b = {results.covolumeRatio_v_over_b.toFixed(2)}×
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight truncate">
            {results.regime}
          </p>
        </div>
      </div>

      <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
          Engineering Interpretation
        </span>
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

interface VLEExperimentPanelProps {
  results: BinaryVLEResults;
  constraints: VLEDesignConstraints;
  evaluation: VLEDesignEvaluation;
  onUpdateConstraints: (patch: Partial<VLEDesignConstraints>) => void;
}

export function VLEExperimentPanel({
  results,
  constraints,
  evaluation,
  onUpdateConstraints,
}: VLEExperimentPanelProps) {
  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge:
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200 dark:border-emerald-800/70',
        };
      case 'below_purity_target':
      case 'outside_flash_window':
        return {
          badge:
            'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200 dark:border-amber-800/70',
        };
      case 'fails_both':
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

  const { purityCheck, flashCheck } = evaluation;

  return (
    <div
      className={`bg-white dark:bg-slate-900 border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="thermo-vle-experiment-panel"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Isothermal Flash Separation Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
            Maintain two-phase equilibrium with vapor enrichment{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              <MathInline latex="y_A" /> ≥ {constraints.targetVaporPurity_yA.toFixed(2)}
            </strong>{' '}
            and flash vapor split{' '}
            <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              V/F ≥ {(constraints.minFlashVaporFraction_betaV * 100).toFixed(0)}%
            </strong>
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="thermo-vle-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Flash Targets
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Editable</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label
                htmlFor="vle-limit-ya"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Min y_A
              </label>
              <NumericDraftInput
                id="vle-limit-ya"
                value={constraints.targetVaporPurity_yA}
                onCommit={(val) => onUpdateConstraints({ targetVaporPurity_yA: val })}
                min={0.05}
                max={0.99}
                step={0.02}
                aria-label="Minimum target vapor mole fraction y_A"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>
            <div>
              <label
                htmlFor="vle-limit-vf"
                className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-0.5 whitespace-nowrap"
              >
                Min V/F
              </label>
              <NumericDraftInput
                id="vle-limit-vf"
                value={constraints.minFlashVaporFraction_betaV}
                onCommit={(val) => onUpdateConstraints({ minFlashVaporFraction_betaV: val })}
                min={0.05}
                max={0.95}
                step={0.05}
                aria-label="Minimum flash vapor fraction V/F"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
            Requires <MathInline latex="P_{\mathrm{dew}} \le P_{\mathrm{sys}} \le P_{\mathrm{bub}}" />.
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Vapor Purity <MathInline latex="y_A" />
            </span>
            {purityCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  purityCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                }`}
              >
                {purityCheck.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              purityCheck.pass
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {purityCheck.actual_yA !== null ? purityCheck.actual_yA.toFixed(3) : '—'}{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / ≥ {purityCheck.target_yA.toFixed(2)}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            α_AB = {results.relativeVolatility_alphaAB.toFixed(2)} · x_A = {results.xA.toFixed(2)}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Flash Split V/F
            </span>
            {flashCheck.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  flashCheck.pass
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                }`}
              >
                {flashCheck.pass ? 'PASS' : flashCheck.isTwoPhase ? 'LOW' : '1-PHASE'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              flashCheck.pass
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {flashCheck.actual_betaV !== null
              ? `${(flashCheck.actual_betaV * 100).toFixed(1)}%`
              : '—'}{' '}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / ≥ {(flashCheck.min_betaV * 100).toFixed(0)}%
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            L/F = {flashCheck.actual_betaV === null ? '—' : ((1 - flashCheck.actual_betaV) * 100).toFixed(1) + '%'}
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              2-Phase Window
            </span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800">
              P_sys
            </span>
          </div>
          <div className="text-base sm:text-lg font-mono font-bold tabular-nums text-amber-800 dark:text-amber-400">
            {results.dewPressureAtComposition_kPa.toFixed(1)}–{results.bubblePressure_kPa.toFixed(1)}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-tight font-mono tabular-nums">
            kPa · Current: {results.systemPressure_kPa.toFixed(1)} kPa
          </p>
        </div>
      </div>

      <div className="bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
          Engineering Interpretation
        </span>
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
