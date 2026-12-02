'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Info,
  ShieldAlert,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react';
import { ProcessControlInputs, ProcessControlResults } from '@/lib/process-control';
import {
  AntiWindupComparisonSummary,
  ControllerPerformanceEvaluation,
  ControllerPerformanceSpec,
} from '@/lib/process-control-experiment';
import { MathInline, NumericDraftInput } from '@/components/lab-shared';

interface ProcessControlExperimentPanelProps {
  inputs: ProcessControlInputs;
  results: ProcessControlResults;
  spec: ControllerPerformanceSpec;
  evaluation: ControllerPerformanceEvaluation;
  antiWindupComparison: AntiWindupComparisonSummary;
  onUpdateSpec: (patch: Partial<ControllerPerformanceSpec>) => void;
  onToggleAntiWindup: (enabled: boolean) => void;
  onLoadSaturationPreset: (presetId: 'saturation-windup' | 'anti-windup-protected') => void;
  onFocusActuatorTab: () => void;
}

export function ProcessControlExperimentPanel({
  inputs,
  results,
  spec,
  evaluation,
  antiWindupComparison,
  onUpdateSpec,
  onToggleAntiWindup,
  onLoadSaturationPreset,
  onFocusActuatorTab,
}: ProcessControlExperimentPanelProps) {
  const statusStyles = (() => {
    switch (evaluation.status) {
      case 'meets_all':
        return {
          badge: 'bg-emerald-50 text-emerald-900 border-emerald-300',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-emerald-200',
        };
      case 'excessive_overshoot':
      case 'settling_exceeded':
      case 'tracking_error_exceeded':
      case 'saturation_exceeded':
      case 'insufficient_horizon':
        return {
          badge: 'bg-amber-50 text-amber-900 border-amber-300',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
          borderAccent: 'border-amber-200',
        };
      case 'multiple_violated':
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

  const { checks, actuatorSummary } = evaluation;
  const stepDelta = evaluation.setpointStepDelta_pct;

  return (
    <div
      className={`bg-white border ${statusStyles.borderAccent} rounded-xl p-3 sm:p-3.5 space-y-2.5`}
      data-testid="pc-experiment-panel"
    >
      {/* Top Row: Controller Objective + Live Status Badge */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="min-w-0 space-y-0.5 flex-1">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">
              Controller Performance Objective &amp; Specification Scorecard
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-snug">
            Tune{' '}
            <strong className="text-slate-900">
              {inputs.controllerMode === 'open-loop'
                ? 'Open-Loop'
                : `${inputs.controllerMode} controller`}
            </strong>{' '}
            for setpoint step{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              {inputs.initialOutput_Y0.toFixed(0)}% → {inputs.setpointTarget_Ysp.toFixed(0)}%
            </strong>{' '}
            (Δr = {stepDelta >= 0 ? '+' : ''}
            {stepDelta.toFixed(1)}% PV) targeting{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              OS ≤ {spec.maxOvershootPercent.toFixed(1)}%
            </strong>
            ,{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              <MathInline latex="t_s" /> ≤ {spec.maxSettlingTime_s.toFixed(0)} s
            </strong>
            ,{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              |<MathInline latex="e_{\mathrm{final}}" />| ≤ {spec.maxFinalError_pct.toFixed(2)}%
            </strong>
            {spec.enableSaturationConstraint && (
              <>
                , and{' '}
                <strong className="text-slate-900 font-mono tabular-nums">
                  Sat ≤ {spec.maxSaturationDuration_s.toFixed(0)} s
                </strong>
              </>
            )}
            .
          </p>
        </div>

        <span
          className={`self-start inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border rounded-md whitespace-nowrap shrink-0 ${statusStyles.badge}`}
          data-testid="pc-design-status"
          role="status"
          aria-live="polite"
        >
          {statusStyles.icon}
          {evaluation.statusLabel}
        </span>
      </div>

      {/* Middle Row: Compact 4-Cell Quantitative Scorecard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {/* Cell 1: Editable Performance Specification Limits */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Performance Limits
            </span>
            <label className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={spec.enableSaturationConstraint}
                onChange={(e) =>
                  onUpdateSpec({ enableSaturationConstraint: e.target.checked })
                }
                data-testid="pc-sat-limit-toggle"
                className="w-3 h-3 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Sat. limit
            </label>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label
                htmlFor="pc-spec-os"
                className="block text-[10px] font-medium text-slate-600 mb-0.5 whitespace-nowrap"
              >
                OS (%)
              </label>
              <NumericDraftInput
                id="pc-spec-os"
                value={spec.maxOvershootPercent}
                onCommit={(val) => onUpdateSpec({ maxOvershootPercent: val })}
                min={0}
                max={200}
                step={1}
                aria-label="Maximum allowable percent overshoot"
                data-testid="pc-spec-os-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label
                htmlFor="pc-spec-ts"
                className="block text-[10px] font-medium text-slate-600 mb-0.5 whitespace-nowrap"
              >
                t<sub>s</sub> (s)
              </label>
              <NumericDraftInput
                id="pc-spec-ts"
                value={spec.maxSettlingTime_s}
                onCommit={(val) => onUpdateSpec({ maxSettlingTime_s: val })}
                min={1}
                max={5000}
                step={5}
                aria-label="Maximum allowable 2 percent settling time in seconds"
                data-testid="pc-spec-ts-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label
                htmlFor="pc-spec-efinal"
                className="block text-[10px] font-medium text-slate-600 mb-0.5 whitespace-nowrap"
              >
                |e<sub>f</sub>| (%)
              </label>
              <NumericDraftInput
                id="pc-spec-efinal"
                value={spec.maxFinalError_pct}
                onCommit={(val) => onUpdateSpec({ maxFinalError_pct: val })}
                min={0}
                max={50}
                step={0.1}
                aria-label="Maximum allowable finite-horizon final tracking error in percent PV"
                data-testid="pc-spec-efinal-input"
                className="w-full px-1.5 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
          {spec.enableSaturationConstraint && (
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
              <label
                htmlFor="pc-spec-sat"
                className="text-[10px] font-medium text-slate-700 whitespace-nowrap"
              >
                Max Saturation (s)
              </label>
              <NumericDraftInput
                id="pc-spec-sat"
                value={spec.maxSaturationDuration_s}
                onCommit={(val) => onUpdateSpec({ maxSaturationDuration_s: val })}
                min={0}
                max={5000}
                step={1}
                aria-label="Maximum allowable actuator saturation duration in seconds"
                data-testid="pc-spec-sat-input"
                className="w-20 px-1.5 py-0.5 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          )}
        </div>

        {/* Cell 2: Percent Overshoot Check */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Overshoot (% Δr)
            </span>
            {checks.overshoot.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  checks.overshoot.pass
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {checks.overshoot.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              checks.overshoot.pass === null
                ? 'text-slate-700'
                : checks.overshoot.pass
                  ? 'text-emerald-800'
                  : 'text-rose-700'
            }`}
            data-testid="pc-eval-overshoot"
          >
            {results.isValid && checks.overshoot.actualValue !== null
              ? `${checks.overshoot.actualValue.toFixed(2)}%`
              : 'N/A'}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight">
            {checks.overshoot.summary}
          </p>
        </div>

        {/* Cell 3: ±2% Settling Time Check */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              ±2% Settling (<MathInline latex="t_s" />)
            </span>
            {checks.settling.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  checks.settling.pass
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {checks.settling.pass ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              checks.settling.pass === null
                ? 'text-slate-700'
                : checks.settling.pass
                  ? 'text-emerald-800'
                  : 'text-rose-700'
            }`}
            data-testid="pc-eval-settling"
          >
            {!results.isValid || !checks.settling.applicable
              ? 'N/A'
              : checks.settling.actualValue !== null
                ? `${checks.settling.actualValue.toFixed(1)} s`
                : 'Unsettled'}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight">
            {checks.settling.summary}
          </p>
        </div>

        {/* Cell 4: Finite-Horizon Final Error + Actuator Saturation Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Final |<MathInline latex="e_{\mathrm{final}}" />| &amp; Valve
            </span>
            {checks.finalError.pass !== null && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  checks.finalError.pass && checks.saturation.pass !== false
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {checks.finalError.pass && checks.saturation.pass !== false ? 'PASS' : 'FAIL'}
              </span>
            )}
          </div>
          <div
            className={`text-base sm:text-lg font-mono font-bold tabular-nums ${
              checks.finalError.pass === null
                ? 'text-slate-700'
                : checks.finalError.pass
                  ? 'text-emerald-800'
                  : 'text-rose-700'
            }`}
            data-testid="pc-eval-efinal"
          >
            {results.isValid && checks.finalError.actualValue !== null
              ? `${checks.finalError.actualValue.toFixed(3)}% PV`
              : results.isValid
                ? `${Math.abs(results.metrics.steadyStateError_ess).toFixed(3)}% PV`
                : '—'}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-tight font-mono tabular-nums">
            {actuatorSummary.isSaturated
              ? `Sat ${actuatorSummary.saturationDuration_s.toFixed(1)} s · cmd ${actuatorSummary.maxCommand_Ucmd.toFixed(0)}% / act ${actuatorSummary.maxActual_Uact.toFixed(0)}%`
              : `Unsaturated · act max ${actuatorSummary.maxActual_Uact.toFixed(1)}%`}
          </p>
        </div>
      </div>

      {/* Actuator Saturation & Anti-Windup Experiment Strip */}
      <div
        className={`rounded-lg border px-2.5 py-2 space-y-2 ${
          actuatorSummary.isSaturated
            ? 'bg-amber-50/60 border-amber-200'
            : 'bg-slate-50/70 border-slate-200'
        }`}
        data-testid="pc-antiwindup-panel"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <Gauge className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-800">
              Saturation &amp; Anti-Windup
            </span>
            {actuatorSummary.isSaturated ? (
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                Active Clamp: {actuatorSummary.saturationDuration_s.toFixed(1)} s
              </span>
            ) : (
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                · Unsaturated ({actuatorSummary.minActual_Uact.toFixed(0)}%–{actuatorSummary.maxActual_Uact.toFixed(0)}% in [{inputs.actuatorMin_Umin.toFixed(0)}, {inputs.actuatorMax_Umax.toFixed(0)}])
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onLoadSaturationPreset('saturation-windup')}
              data-testid="pc-load-windup-off"
              className="px-2 py-0.5 text-[11px] font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Preset 9: Windup OFF
            </button>
            <button
              type="button"
              onClick={() => onLoadSaturationPreset('anti-windup-protected')}
              data-testid="pc-load-windup-on"
              className="px-2 py-0.5 text-[11px] font-medium rounded border border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 transition-colors cursor-pointer"
            >
              Preset 10: Anti-Windup ON
            </button>
            {antiWindupComparison.applicable && antiWindupComparison.isSaturationActiveInPair && (
              <button
                type="button"
                onClick={() => onToggleAntiWindup(!inputs.antiWindupEnabled)}
                data-testid="pc-quick-toggle-aw"
                className="px-2 py-0.5 text-[11px] font-semibold rounded border border-slate-800 bg-slate-800 text-white hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Switch to Anti-Windup {inputs.antiWindupEnabled ? 'OFF' : 'ON'}
              </button>
            )}
            <button
              type="button"
              onClick={onFocusActuatorTab}
              className="px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-white text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
            >
              Inspect U(t)
            </button>
          </div>
        </div>

        {antiWindupComparison.applicable && antiWindupComparison.isSaturationActiveInPair && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-0.5">
            {/* Anti-Windup OFF */}
            <div
              className={`rounded-md border px-2.5 py-2 text-xs ${
                !inputs.antiWindupEnabled
                  ? 'bg-white border-amber-400 ring-1 ring-amber-300'
                  : 'bg-white/80 border-slate-200'
              }`}
              data-testid="pc-aw-off-summary"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  Anti-Windup OFF {!inputs.antiWindupEnabled ? '(Active)' : '(Counterfactual)'}
                </span>
                <span className="text-[10px] font-mono text-slate-600">
                  {antiWindupComparison.offEvaluation.statusLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px] tabular-nums text-slate-700">
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Peak u_cmd</span>
                  <strong className="text-rose-700">
                    {antiWindupComparison.offResults.metrics.maxCommand_Ucmd.toFixed(1)}%
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Sat. Dur.</span>
                  <strong>
                    {antiWindupComparison.offResults.metrics.saturationDuration_s.toFixed(1)} s
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Overshoot</span>
                  <strong>
                    {antiWindupComparison.offResults.metrics.overshootPercent !== null
                      ? `${antiWindupComparison.offResults.metrics.overshootPercent.toFixed(1)}%`
                      : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">t_s / IAE</span>
                  <strong>
                    {antiWindupComparison.offResults.metrics.settlingTime_2pct_s !== null
                      ? `${antiWindupComparison.offResults.metrics.settlingTime_2pct_s.toFixed(1)}s`
                      : 'Unset.'}{' '}
                    / {antiWindupComparison.offResults.metrics.iae.toFixed(0)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Anti-Windup ON */}
            <div
              className={`rounded-md border px-2.5 py-2 text-xs ${
                inputs.antiWindupEnabled
                  ? 'bg-white border-emerald-400 ring-1 ring-emerald-300'
                  : 'bg-white/80 border-slate-200'
              }`}
              data-testid="pc-aw-on-summary"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Anti-Windup ON {inputs.antiWindupEnabled ? '(Active)' : '(Counterfactual)'}
                </span>
                <span className="text-[10px] font-mono text-slate-600">
                  {antiWindupComparison.onEvaluation.statusLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px] tabular-nums text-slate-700">
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Peak u_cmd</span>
                  <strong className="text-slate-900">
                    {antiWindupComparison.onResults.metrics.maxCommand_Ucmd.toFixed(1)}%
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Sat. Dur.</span>
                  <strong>
                    {antiWindupComparison.onResults.metrics.saturationDuration_s.toFixed(1)} s
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">Overshoot</span>
                  <strong className="text-emerald-800">
                    {antiWindupComparison.onResults.metrics.overshootPercent !== null
                      ? `${antiWindupComparison.onResults.metrics.overshootPercent.toFixed(1)}%`
                      : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-sans">t_s / IAE</span>
                  <strong>
                    {antiWindupComparison.onResults.metrics.settlingTime_2pct_s !== null
                      ? `${antiWindupComparison.onResults.metrics.settlingTime_2pct_s.toFixed(1)}s`
                      : 'Unset.'}{' '}
                    / {antiWindupComparison.onResults.metrics.iae.toFixed(0)}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row: Solver-Derived Engineering Interpretation */}
      <div
        className="bg-slate-50/80 border border-slate-200/80 rounded-lg px-3 py-2 space-y-1"
        data-testid="pc-engineering-interpretation"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
            Engineering Interpretation
          </span>
          <span className="text-[11px] text-slate-500">
            Scope: finite-horizon FOPDT + discrete ISA PID simulation (final error is evaluated at t ={' '}
            {inputs.simulationDuration_s.toFixed(0)} s; does not certify industrial stability margins)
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
