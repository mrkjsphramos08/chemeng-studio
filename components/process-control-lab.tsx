'use client';

import { bindStudy } from '@/lib/study/model';
import { control } from '@/lib/study/control';

import React, { useMemo, useState } from 'react';
import { bindPlan } from '@/lib/guided/notebook';
import { fmt } from '@/lib/study/model';
import { usePlayback } from './lab-shared/viz/use-playback';
import {
  ControllerMode,
  ProcessControlInputs,
  ProcessControlTimePoint,
  PROCESS_CONTROL_PRESETS,
  SensitivityParameterKey,
  simulateProcessControl,
  generateControllerModeComparison,
  generateControlSensitivitySeries,
} from '@/lib/process-control';
import { PROCESS_CONTROL_GUIDED_QUESTIONS } from '@/lib/labs-data';
import { downloadSimulationCsv } from '@/lib/lab-download';
import { formatSignedZero } from '@/lib/navigation';
import {
  LabAdditionalMetricsDisclosure,
  LabAssumptionsCard,
  LabControlGroup,
  LabGuidedInquiryCard,
  LabMetricCard,
  LabParameterPanel,
  LabSliderControlConfig,
  LabTelemetryStrip,
  LabTheoryDisclosureCard,
  LabValidationAlerts,
  LabWorkbenchShell,
  MathInline,
  NumericDraftInput,
} from '@/components/lab-shared';
import { ProcessControlSchematic } from './process-control-schematic';
import {
  ControlChartTab,
  PlaybackSpeed,
  ProcessControlCharts,
  SavedControlScenario,
} from './process-control-charts';
import { ProcessControlExperimentPanel } from './process-control-experiment-panel';
import {
  ControllerPerformanceSpec,
  DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
  evaluateAntiWindupComparison,
  evaluateControlScenarioComparisons,
  evaluateControllerPerformance,
  generateGainTuningSensitivity,
} from '@/lib/process-control-experiment';

const DEFAULT_CONTROL_INPUTS: ProcessControlInputs =
  PROCESS_CONTROL_PRESETS[4].inputs; // Balanced PI Control (Zero Offset)

const PROCESS_CONTROL_ASSUMPTIONS = [
  {
    label: 'Linear SISO FOPDT Plant',
    detail:
      'Single-input, single-output linear time-invariant process $\\tau \\frac{dy}{dt} + y = K_p [u(t - \\theta) + d(t)]$ around baseline $(U_0 = 50\\%, Y_0)$.',
  },
  {
    label: 'Exact ZOH Exponential Step',
    detail:
      'Process state updates via exact zero-order-hold factor $e^{-\\Delta t / \\tau}$ with linear fractional dead-time interpolation for $\\theta / \\Delta t \\notin \\mathbb{Z}$.',
  },
  {
    label: 'Derivative-on-Measurement PID',
    detail:
      'Proportional and integral terms act on $e(t) = r(t) - Y(t)$, while filtered derivative acts on $-dY/dt$ ($\\alpha_D \\tau_D$) to eliminate setpoint derivative kick.',
  },
  {
    label: 'Educational Scope & Safety',
    detail:
      'Normalized $\\%\\,\\mathrm{PV}$ and $\\%\\,\\mathrm{MV}$ units for instructional clarity; not certified for industrial DCS or safety-instrumented plant operation.',
  },
];

const CONTROLLER_MODES: { id: ControllerMode; label: string; shortLabel: string }[] = [
  { id: 'open-loop', label: 'Open-Loop', shortLabel: 'OL' },
  { id: 'P', label: 'P Only', shortLabel: 'P' },
  { id: 'PI', label: 'PI', shortLabel: 'PI' },
  { id: 'PID', label: 'PID', shortLabel: 'PID' },
];

function lookupTimePoint(
  series: ProcessControlTimePoint[],
  targetTime: number
): ProcessControlTimePoint | null {
  if (series.length === 0) return null;
  if (targetTime <= series[0].time_s) return series[0];
  const last = series[series.length - 1];
  if (targetTime >= last.time_s) return last;

  let lo = 0;
  let hi = series.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].time_s < targetTime) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const right = series[lo];
  const left = series[Math.max(0, lo - 1)];
  return Math.abs(right.time_s - targetTime) < Math.abs(targetTime - left.time_s)
    ? right
    : left;
}

export function ProcessControlLab() {
  const [inputs, setInputs] = useState<ProcessControlInputs>(
    DEFAULT_CONTROL_INPUTS
  );
  const [activePresetId, setActivePresetId] = useState<string>(
    'pi-integral-action'
  );
  const [savedScenarios, setSavedScenarios] = useState<SavedControlScenario[]>(
    []
  );
  const [sensitivityParameter, setSensitivityParameter] =
    useState<SensitivityParameterKey>('controllerGain_Kc');
  const [showAnalyticalReference, setShowAnalyticalReference] =
    useState<boolean>(true);
  const [performanceSpec, setPerformanceSpec] =
    useState<ControllerPerformanceSpec>(DEFAULT_CONTROLLER_PERFORMANCE_SPEC);
  const [activeChartTab, setActiveChartTab] =
    useState<ControlChartTab>('response');

  // Live playback state synced between dynamic charts & P&ID schematic
  // Time playback starts only on explicit request. Decorative motion is independent.
  const [playbackTime, setPlaybackTime] = useState<number>(
    DEFAULT_CONTROL_INPUTS.simulationDuration_s
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);

  const results = useMemo(() => simulateProcessControl(inputs), [inputs]);

  const modeComparison = useMemo(
    () => generateControllerModeComparison(inputs),
    [inputs]
  );

  const sensitivitySweep = useMemo(
    () => generateControlSensitivitySeries(inputs, sensitivityParameter),
    [inputs, sensitivityParameter]
  );

  const experimentEvaluation = useMemo(
    () => evaluateControllerPerformance(inputs, results, performanceSpec),
    [inputs, results, performanceSpec]
  );

  const gainSensitivity = useMemo(
    () => generateGainTuningSensitivity(inputs, performanceSpec, 21),
    [inputs, performanceSpec]
  );

  const antiWindupComparison = useMemo(
    () => evaluateAntiWindupComparison(inputs, results, performanceSpec),
    [inputs, results, performanceSpec]
  );

  const scenarioComparison = useMemo(
    () =>
      evaluateControlScenarioComparisons(
        savedScenarios,
        inputs,
        results,
        performanceSpec
      ),
    [savedScenarios, inputs, results, performanceSpec]
  );

  // Clamp playbackTime whenever simulation duration shrinks
  const clampedPlaybackTime = Math.max(
    0,
    Math.min(playbackTime, inputs.simulationDuration_s)
  );

  const activePoint = useMemo(
    () => lookupTimePoint(results.timeSeries, clampedPlaybackTime),
    [results.timeSeries, clampedPlaybackTime]
  );

  usePlayback(
    isPlaying && results.isValid, clampedPlaybackTime, inputs.simulationDuration_s,
    inputs.simulationDuration_s * playbackSpeed / 10, setPlaybackTime, setIsPlaying
  );

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (clampedPlaybackTime >= inputs.simulationDuration_s - 1e-3) {
        setPlaybackTime(0);
      }
      setIsPlaying(true);
    }
  };

  const handleReplay = () => {
    setPlaybackTime(0);
    setIsPlaying(true);
  };

  const handleScrubTime = (t: number) => {
    setIsPlaying(false);
    setPlaybackTime(Math.max(0, Math.min(t, inputs.simulationDuration_s)));
  };

  const updateInput = <K extends keyof ProcessControlInputs>(
    key: K,
    value: ProcessControlInputs[K]
  ) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
    setActivePresetId('custom');
  };

  const handleUpdateSpec = (patch: Partial<ControllerPerformanceSpec>) => {
    setPerformanceSpec((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyPreset = (presetId: string) => {
    const found = PROCESS_CONTROL_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setInputs({ ...found.inputs });
      setActivePresetId(found.id);
      setIsPlaying(false);
      setPlaybackTime(found.inputs.simulationDuration_s);
    }
  };

  const handleSaveScenario = (customLabel?: string) => {
    if (!results.isValid) return;
    const trimmedCustom =
      typeof customLabel === 'string' ? customLabel.trim() : '';
    const presetObj = PROCESS_CONTROL_PRESETS.find(
      (p) => p.id === activePresetId
    );
    const label =
      trimmedCustom.length > 0
        ? trimmedCustom
        : presetObj
          ? `${presetObj.name.replace(/^\d+\.\s*/, '')}`
          : `${inputs.controllerMode} (Kc=${inputs.controllerGain_Kc.toFixed(1)}, θ=${inputs.deadTime_theta_s.toFixed(1)}s)`;

    const newScenario: SavedControlScenario = {
      id: `ctrl-${Date.now()}-${savedScenarios.length + 1}`,
      label,
      inputs: { ...inputs },
      results,
    };

    setSavedScenarios((prev) => [newScenario, ...prev.slice(0, 7)]);
  };

  const handleExportCsv = () => {
    if (!results.isValid) return;
    const { metrics } = results;
    downloadSimulationCsv('entrolume-process-control-fopdt-pid', [
      {
        title:
          'Entrolume — Simulated Process Dynamics & Control Model Configuration & Assumptions (Educational Simulation Only)',
        headers: ['Parameter', 'Value', 'Units / Notes'],
        rows: [
          ['Simulation Data Type', 'Numerically Simulated SISO FOPDT Trajectory', 'Not physical plant telemetry'],
          ['Controller Mode', inputs.controllerMode, 'open-loop / P / PI / PID'],
          ['Process Gain K_p', inputs.processGain_Kp.toFixed(4), '% PV / % MV'],
          ['Process Time Constant tau', inputs.timeConstant_tau_s.toFixed(3), 's'],
          ['Process Dead Time theta', inputs.deadTime_theta_s.toFixed(3), 's'],
          ['Controllability Ratio theta/tau', results.controllabilityRatio_theta_over_tau.toFixed(4), 'dimensionless'],
          ['Initial Process Output Y_0', inputs.initialOutput_Y0.toFixed(2), '% PV'],
          ['Baseline Actuator Bias U_0', results.baselineActuator_U0.toFixed(2), '% MV'],
          ['Controller Proportional Gain K_c', inputs.controllerGain_Kc.toFixed(4), '% MV / % PV'],
          ['Integral Time tau_I', inputs.integralTime_Ti_s.toFixed(3), 's'],
          ['Derivative Time tau_D', inputs.derivativeTime_Td_s.toFixed(3), 's'],
          ['Derivative Filter Factor alpha_D', inputs.derivativeFilterAlpha.toFixed(3), 'dimensionless'],
          ['Actuator Lower Limit U_min', inputs.actuatorMin_Umin.toFixed(2), '% MV'],
          ['Actuator Upper Limit U_max', inputs.actuatorMax_Umax.toFixed(2), '% MV'],
          ['Anti-Windup Protection', inputs.antiWindupEnabled ? 'Enabled (Conditional Integration)' : 'Disabled', '-'],
          ['Setpoint Target Y_sp', inputs.setpointTarget_Ysp.toFixed(2), '% PV'],
          ['Setpoint Step Time t_step', inputs.setpointStepTime_s.toFixed(2), 's'],
          ['Load Disturbance Magnitude d', inputs.disturbanceMagnitude_d.toFixed(2), '% MV equivalent'],
          ['Disturbance Time t_dist', inputs.disturbanceTime_s.toFixed(2), 's'],
          ['Open-Loop Step Magnitude delta_u', inputs.openLoopStep_du.toFixed(2), '% MV'],
          ['Simulation Duration t_sim', inputs.simulationDuration_s.toFixed(2), 's'],
          ['Simulation Time Step dt', inputs.timeStep_dt_s.toFixed(4), 's'],
        ],
      },
      {
        title: 'Simulated Closed-Loop / Open-Loop Performance Metrics',
        headers: ['Metric', 'Value', 'Units / Status'],
        rows: [
          ['Stability Classification', metrics.stabilityStatus, '-'],
          [
            '10%-90% Rise Time t_r',
            metrics.riseTime_10_90_s !== null ? metrics.riseTime_10_90_s.toFixed(3) : 'N/A',
            metrics.riseTimeStatus,
          ],
          ['Peak Process Output Y_peak', metrics.peakOutput_Y.toFixed(3), `% PV at t = ${metrics.peakTime_s.toFixed(2)} s`],
          [
            'Peak Overshoot',
            metrics.overshootPercent !== null ? metrics.overshootPercent.toFixed(2) : 'N/A',
            metrics.overshootStatus,
          ],
          [
            '2% Settling Time t_s',
            metrics.settlingTime_2pct_s !== null ? metrics.settlingTime_2pct_s.toFixed(3) : 'Unsettled',
            metrics.settlingStatus,
          ],
          ['Final Process Output Y(t_end)', metrics.finalOutput_Y.toFixed(4), '% PV'],
          ['Steady-State / Terminal Error e_ss', metrics.steadyStateError_ess.toFixed(4), '% PV'],
          ['Integral Absolute Error (IAE)', metrics.iae.toFixed(3), '% PV * s'],
          ['Integral Time-Weighted Absolute Error (ITAE)', metrics.itae.toFixed(3), '% PV * s^2'],
          ['Actuator Total Variation (TV_u)', metrics.controlEffort_TV.toFixed(3), '% MV'],
          ['Actuator Saturation Duration', metrics.saturationDuration_s.toFixed(2), `s (${metrics.saturationPercent.toFixed(1)}%)`],
          ['Peak Unconstrained Command u_cmd', experimentEvaluation.actuatorSummary.maxCommand_Ucmd.toFixed(2), '% MV'],
          ['Peak Actual Actuator Output U_act', experimentEvaluation.actuatorSummary.maxActual_Uact.toFixed(2), '% MV'],
        ],
      },
      {
        title: 'Controller Performance Specifications & Finite-Horizon Evaluation',
        headers: ['Specification / Check', 'Limit', 'Actual', 'Status'],
        rows: [
          ['Overall Evaluation Status', '-', '-', experimentEvaluation.statusLabel],
          [
            'Maximum Percent Overshoot (% relative to |Δr|)',
            `${performanceSpec.maxOvershootPercent.toFixed(2)}%`,
            experimentEvaluation.checks.overshoot.actualValue !== null
              ? `${experimentEvaluation.checks.overshoot.actualValue.toFixed(2)}%`
              : 'N/A',
            experimentEvaluation.checks.overshoot.pass === null
              ? 'Not Evaluated'
              : experimentEvaluation.checks.overshoot.pass
                ? 'PASS'
                : 'FAIL',
          ],
          [
            'Maximum ±2% Settling Time (s)',
            `${performanceSpec.maxSettlingTime_s.toFixed(2)} s`,
            experimentEvaluation.checks.settling.actualValue !== null
              ? `${experimentEvaluation.checks.settling.actualValue.toFixed(2)} s`
              : experimentEvaluation.checks.settling.applicable
                ? 'Unsettled'
                : 'N/A',
            experimentEvaluation.checks.settling.pass === null
              ? 'Not Evaluated'
              : experimentEvaluation.checks.settling.pass
                ? 'PASS'
                : 'FAIL',
          ],
          [
            `Maximum Finite-Horizon Final Tracking Error |e_final| at t = ${inputs.simulationDuration_s.toFixed(0)} s (% PV)`,
            `${performanceSpec.maxFinalError_pct.toFixed(3)}% PV`,
            experimentEvaluation.checks.finalError.actualValue !== null
              ? `${experimentEvaluation.checks.finalError.actualValue.toFixed(4)}% PV`
              : 'N/A',
            experimentEvaluation.checks.finalError.pass === null
              ? 'Not Evaluated'
              : experimentEvaluation.checks.finalError.pass
                ? 'PASS'
                : 'FAIL',
          ],
          [
            'Optional Actuator Saturation Duration Limit (s)',
            performanceSpec.enableSaturationConstraint
              ? `${performanceSpec.maxSaturationDuration_s.toFixed(2)} s`
              : 'Disabled',
            `${metrics.saturationDuration_s.toFixed(2)} s`,
            !performanceSpec.enableSaturationConstraint
              ? 'Disabled (Informational)'
              : experimentEvaluation.checks.saturation.pass
                ? 'PASS'
                : 'FAIL',
          ],
        ],
      },
      ...(savedScenarios.length > 0
        ? [
            {
              title: `Saved Controller Scenarios Comparison (${
                scenarioComparison.allComparable
                  ? 'Comparable Test Conditions'
                  : scenarioComparison.comparisonWarning ??
                    'Different Test Conditions — Not Directly Ranked'
              })`,
              headers: [
                'Scenario',
                'Mode',
                'Anti-Windup',
                'Kp / tau / theta',
                'Kc / Ti / Td',
                'Overshoot (%)',
                'Settling 2% (s)',
                'Final Error e_final (% PV)',
                'IAE (%*s)',
                'Sat. Duration (s)',
                'Spec Status',
                'Comparable To Live Test',
              ],
              rows: scenarioComparison.rows.map((row) => [
                row.label,
                row.inputs.controllerMode,
                row.inputs.controllerMode === 'PI' ||
                row.inputs.controllerMode === 'PID'
                  ? row.inputs.antiWindupEnabled
                    ? 'ON'
                    : 'OFF'
                  : 'N/A',
                `${row.inputs.processGain_Kp.toFixed(2)} / ${row.inputs.timeConstant_tau_s.toFixed(1)} / ${row.inputs.deadTime_theta_s.toFixed(1)}`,
                row.inputs.controllerMode === 'open-loop'
                  ? `du=${row.inputs.openLoopStep_du.toFixed(1)}%`
                  : `${row.inputs.controllerGain_Kc.toFixed(2)} / ${row.inputs.controllerMode === 'P' ? 'N/A' : row.inputs.integralTime_Ti_s.toFixed(1)} / ${row.inputs.controllerMode === 'PID' ? row.inputs.derivativeTime_Td_s.toFixed(1) : 'N/A'}`,
                row.results.metrics.overshootPercent !== null
                  ? row.results.metrics.overshootPercent.toFixed(2)
                  : 'N/A',
                row.results.metrics.isSettledWithinWindow &&
                row.results.metrics.settlingTime_2pct_s !== null
                  ? row.results.metrics.settlingTime_2pct_s.toFixed(2)
                  : 'Unsettled',
                row.results.metrics.steadyStateError_ess.toFixed(4),
                row.results.metrics.iae.toFixed(2),
                row.results.metrics.saturationDuration_s.toFixed(2),
                row.evaluation.statusLabel,
                row.isComparableToReference
                  ? 'Yes'
                  : `No (${row.conditionDifferences.join('; ')})`,
              ]),
            },
          ]
        : []),
      {
        title: 'Simulated Time-Series Trajectory Data',
        headers: [
          'Time t (s)',
          'Setpoint r (% PV)',
          'Process Output Y (% PV)',
          'Analytical Open-Loop Ref (% PV)',
          'Error e (% PV)',
          'Unconstrained Command u_cmd (% MV)',
          'Actual Actuator U_act (% MV)',
          'Delayed Input U(t-theta) (% MV)',
          'Disturbance d (% MV)',
          'P Term (%)',
          'I Term (%)',
          'D Term (%)',
          'Saturated',
        ],
        rows: results.timeSeries.map((pt) => [
          pt.time_s,
          pt.setpoint_r,
          pt.processOutput_Y,
          pt.analyticalOpenLoop_Y,
          pt.error_e,
          pt.unconstrainedCommand_Ucmd,
          pt.actuatorOutput_Uact,
          pt.delayedActuator_Udel,
          pt.disturbance_d,
          pt.proportionalTerm_P,
          pt.integralTerm_I,
          pt.derivativeTerm_D,
          pt.isSaturated ? 'YES' : 'NO',
        ]),
      },
    ]);
  };

  const isOpenLoop = inputs.controllerMode === 'open-loop';
  const isPIorPID =
    inputs.controllerMode === 'PI' || inputs.controllerMode === 'PID';
  const isPID = inputs.controllerMode === 'PID';

  // Parameter groups & controls for shared LabParameterPanel
  const { pcGroups, pcControls } = useMemo(() => {
    const groups: LabControlGroup[] = [];
    const controls: LabSliderControlConfig<Extract<keyof ProcessControlInputs, string>>[] = [];

    if (!isOpenLoop) {
      groups.push({ id: 'pid-tuning', title: `PID Tuning (${inputs.controllerMode})` });
      controls.push({
        key: 'controllerGain_Kc',
        label: 'Controller Gain',
        symbol: 'Kc',
        symbolLatex: 'K_c',
        unit: '%/%',
        min: 0.1,
        max: 8.0,
        step: 0.1,
        inputMin: 0.05,
        inputMax: 20,
        group: 'pid-tuning',
      });
      if (isPIorPID) {
        controls.push({
          key: 'integralTime_Ti_s',
          label: 'Integral Time',
          symbol: 'τI',
          symbolLatex: '\\tau_I',
          unit: 's',
          min: 1.0,
          max: 80.0,
          step: 0.5,
          inputMin: 0.5,
          inputMax: 200,
          group: 'pid-tuning',
        });
      }
      if (isPID) {
        controls.push(
          {
            key: 'derivativeTime_Td_s',
            label: 'Derivative Time',
            symbol: 'τD',
            symbolLatex: '\\tau_D',
            unit: 's',
            min: 0.0,
            max: 20.0,
            step: 0.25,
            inputMin: 0,
            inputMax: 60,
            group: 'pid-tuning',
          },
          {
            key: 'derivativeFilterAlpha',
            label: 'Derivative Filter',
            symbol: 'αD',
            symbolLatex: '\\alpha_D',
            unit: '—',
            min: 0.05,
            max: 0.5,
            step: 0.05,
            inputMin: 0.02,
            inputMax: 1.0,
            group: 'pid-tuning',
          }
        );
      }
    }

    groups.push(
      { id: 'fopdt-plant', title: 'FOPDT Process Plant' },
      { id: 'forcing', title: 'Setpoint & Load Forcing' }
    );

    controls.push(
      {
        key: 'processGain_Kp',
        label: 'Process Gain',
        symbol: 'Kp',
        symbolLatex: 'K_p',
        unit: '%/%',
        min: 0.2,
        max: 5.0,
        step: 0.1,
        inputMin: 0.1,
        inputMax: 10,
        group: 'fopdt-plant',
      },
      {
        key: 'timeConstant_tau_s',
        label: 'Time Constant',
        symbol: 'τ',
        symbolLatex: '\\tau',
        unit: 's',
        min: 2.0,
        max: 80.0,
        step: 1.0,
        inputMin: 1,
        inputMax: 200,
        group: 'fopdt-plant',
      },
      {
        key: 'deadTime_theta_s',
        label: 'Dead Time / Delay',
        symbol: 'θ',
        symbolLatex: '\\theta',
        unit: 's',
        min: 0.0,
        max: 30.0,
        step: 0.5,
        inputMin: 0,
        inputMax: 100,
        group: 'fopdt-plant',
      },
      !isOpenLoop
        ? {
            key: 'setpointTarget_Ysp',
            label: 'Setpoint Target',
            symbol: 'Ysp',
            symbolLatex: 'Y_{\\mathrm{sp}}',
            unit: '% PV',
            min: 10,
            max: 95,
            step: 1,
            inputMin: 0,
            inputMax: 100,
            group: 'forcing',
          }
        : {
            key: 'openLoopStep_du',
            label: 'Open-Loop Step',
            symbol: 'Δu',
            symbolLatex: '\\Delta u_{\\mathrm{OL}}',
            unit: '% MV',
            min: -30,
            max: 30,
            step: 1,
            inputMin: -50,
            inputMax: 50,
            group: 'forcing',
          },
      {
        key: 'disturbanceMagnitude_d',
        label: 'Load Disturbance',
        symbol: 'd',
        symbolLatex: 'd',
        unit: '% MV',
        min: -25,
        max: 25,
        step: 1,
        inputMin: -50,
        inputMax: 50,
        group: 'forcing',
      }
    );

    return { pcGroups: groups, pcControls: controls };
  }, [inputs.controllerMode, isOpenLoop, isPIorPID, isPID]);

  const handlePanelChange = (
    key: Extract<keyof ProcessControlInputs, string>,
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    if (key === 'controllerMode' || key === 'antiWindupEnabled') return;
    updateInput(key, parsed as ProcessControlInputs[typeof key]);
  };

  const parameterPanel = (
    <div className="divide-y divide-slate-200 dark:divide-slate-800" data-testid="process-control-left-col">
      {/* Controller Mode Selector Rail Section */}
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Controller Mode
          </span>
          <span className="font-mono text-[11px] tabular-nums font-semibold text-slate-600 dark:text-slate-400">
            {isOpenLoop ? 'Manual' : `Loop Kp·Kc = ${results.loopGain_KpKc.toFixed(2)}`}
          </span>
        </div>
        <div
          className="grid grid-cols-4 gap-1 rounded-md bg-slate-200/70 dark:bg-slate-950 p-0.5 border border-slate-200/80 dark:border-slate-800"
          role="group"
          aria-label="Select Controller Mode"
        >
          {CONTROLLER_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={inputs.controllerMode === m.id}
              onClick={() => updateInput('controllerMode', m.id)}
              className={`rounded px-1.5 py-1.5 text-[11px] font-semibold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 ${
                inputs.controllerMode === m.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Actuator Bounds & Anti-Windup */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label
              htmlFor="ctrl-umin"
              className="block text-[10px] font-medium text-slate-600 dark:text-slate-400"
            >
              Min <MathInline latex="U_{\min}" /> (%)
            </label>
            <NumericDraftInput
              id="ctrl-umin"
              aria-label="Minimum Actuator Signal (U_min, %MV)"
              min={-50}
              max={90}
              step={5}
              value={inputs.actuatorMin_Umin}
              onCommit={(val) => updateInput('actuatorMin_Umin', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="ctrl-umax"
              className="block text-[10px] font-medium text-slate-600 dark:text-slate-400"
            >
              Max <MathInline latex="U_{\max}" /> (%)
            </label>
            <NumericDraftInput
              id="ctrl-umax"
              aria-label="Maximum Actuator Signal (U_max, %MV)"
              min={10}
              max={150}
              step={5}
              value={inputs.actuatorMax_Umax}
              onCommit={(val) => updateInput('actuatorMax_Umax', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>

        <label
          className={`flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2.5 py-1.5 text-xs ${
            isPIorPID ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
          }`}
        >
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Anti-Windup Clamping
          </span>
          <input
            type="checkbox"
            checked={inputs.antiWindupEnabled}
            disabled={!isPIorPID}
            onChange={(e) => updateInput('antiWindupEnabled', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-sky-600 focus:ring-sky-600"
          />
        </label>
      </div>

      {/* Shared LabParameterPanel for continuous sliders */}
      <LabParameterPanel<ProcessControlInputs>
        title="Process & Tuning Parameters"
        subtitle="FOPDT & ISA PID inputs · live response"
        groups={pcGroups}
        controls={pcControls}
        values={inputs}
        onChange={handlePanelChange}
        onReset={() => {
          setInputs(DEFAULT_CONTROL_INPUTS);
          setActivePresetId('pi-integral-action');
          setPerformanceSpec(DEFAULT_CONTROLLER_PERFORMANCE_SPEC);
          setIsPlaying(false);
          setPlaybackTime(DEFAULT_CONTROL_INPUTS.simulationDuration_s);
        }}
      />

      {/* Timing & Horizon Settings Rail Section */}
      <div className="p-4 space-y-2">
        <span className="block text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Simulation Timing &amp; Baseline
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <div>
            <label
              htmlFor="proc-y0"
              className="block text-[10px] text-slate-600 dark:text-slate-400"
            >
              <MathInline latex="Y_0" /> (%)
            </label>
            <NumericDraftInput
              id="proc-y0"
              aria-label="Initial Process Output (Y_0, %PV)"
              min={0}
              max={100}
              step={5}
              value={inputs.initialOutput_Y0}
              onCommit={(val) => updateInput('initialOutput_Y0', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="proc-dur"
              className="block text-[10px] text-slate-600 dark:text-slate-400"
            >
              <MathInline latex="t_{\mathrm{sim}}" /> (s)
            </label>
            <NumericDraftInput
              id="proc-dur"
              aria-label="Simulation Horizon (t_sim, s)"
              min={20}
              max={600}
              step={10}
              value={inputs.simulationDuration_s}
              onCommit={(val) => updateInput('simulationDuration_s', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="proc-dt"
              className="block text-[10px] text-slate-600 dark:text-slate-400"
            >
              <MathInline latex="\Delta t" /> (s)
            </label>
            <NumericDraftInput
              id="proc-dt"
              aria-label="Simulation Time Step (dt, s)"
              min={0.05}
              max={1.0}
              step={0.05}
              value={inputs.timeStep_dt_s}
              onCommit={(val) => updateInput('timeStep_dt_s', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <label
              htmlFor="exp-tstep"
              className="block text-[10px] text-slate-600 dark:text-slate-400"
            >
              Step <MathInline latex="t_{\mathrm{step}}" /> (s)
            </label>
            <NumericDraftInput
              id="exp-tstep"
              aria-label="Setpoint Step Time (t_step, s)"
              min={0}
              max={200}
              step={1}
              value={inputs.setpointStepTime_s}
              onCommit={(val) => updateInput('setpointStepTime_s', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="exp-tdist"
              className="block text-[10px] text-slate-600 dark:text-slate-400"
            >
              Dist. <MathInline latex="t_{\mathrm{dist}}" /> (s)
            </label>
            <NumericDraftInput
              id="exp-tdist"
              aria-label="Load Disturbance Step Time (t_dist, s)"
              min={0}
              max={400}
              step={5}
              value={inputs.disturbanceTime_s}
              onCommit={(val) => updateInput('disturbanceTime_s', val)}
              className="mt-0.5 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const toolbarExtra = (
    <div
      className="hidden sm:inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900 p-0.5"
      role="group"
      aria-label="Quick controller mode selector"
    >
      {CONTROLLER_MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => updateInput('controllerMode', m.id)}
          className={`px-2 py-1 text-[11px] font-semibold rounded transition cursor-pointer ${
            inputs.controllerMode === m.id
              ? 'bg-sky-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {m.shortLabel}
        </button>
      ))}
    </div>
  );

  return (
    <LabWorkbenchShell
      guide={bindPlan(
        'control',
        PROCESS_CONTROL_PRESETS[2].inputs,
        inputs,
        (next) => {
          setInputs(next);
          setActivePresetId('custom');
          setIsPlaying(false);
          setPlaybackTime(next.simulationDuration_s);
        },
        {
          processGain_Kp: 'Kp (PV/MV)',
          timeConstant_tau_s: 'Lag (s)',
          deadTime_theta_s: 'Delay (s)',
          initialOutput_Y0: 'Initial PV (%)',
          simulationDuration_s: 'Window (s)',
          timeStep_dt_s: 'Step (s)',
          controllerMode: 'Controller',
          controllerGain_Kc: 'Kc (MV/PV)',
          integralTime_Ti_s: 'Integral time (s)',
          derivativeTime_Td_s: 'Derivative time (s)',
          derivativeFilterAlpha: 'Filter α',
          actuatorMin_Umin: 'MV min (%)',
          actuatorMax_Umax: 'MV max (%)',
          antiWindupEnabled: 'Anti-windup',
          setpointTarget_Ysp: 'Target (%)',
          setpointStepTime_s: 'Step at (s)',
          disturbanceMagnitude_d: 'Load (MV points)',
          disturbanceTime_s: 'Load at (s)',
          openLoopStep_du: 'Manual step (inactive)',
        },
        results.isValid
          ? [
              ['Final error', fmt(results.metrics.steadyStateError_ess) + ' points'],
              ['At limits', fmt(results.metrics.saturationDuration_s) + ' s'],
            ]
          : [],
      )}
      study={bindStudy(control, inputs, results, (next) => { setInputs(next); setActivePresetId('custom'); setIsPlaying(false); setPlaybackTime(next.simulationDuration_s); })}
      labId="process-control"
      labCode="06"
      labTitle="Process Dynamics & Control Virtual Laboratory"
      labShortTitle="Process Control"
      presets={PROCESS_CONTROL_PRESETS.map((p) => ({
        id: p.id,
        label: p.name,
      }))}
      activePresetId={activePresetId}
      onSelectPreset={handleApplyPreset}
      onSaveRun={() => handleSaveScenario()}
      canSaveRun={results.isValid}
      onExportCsv={handleExportCsv}
      canExportCsv={results.isValid}
      onReset={() => {
        setInputs(DEFAULT_CONTROL_INPUTS);
        setActivePresetId('pi-integral-action');
        setPerformanceSpec(DEFAULT_CONTROLLER_PERFORMANCE_SPEC);
        setIsPlaying(false);
        setPlaybackTime(DEFAULT_CONTROL_INPUTS.simulationDuration_s);
      }}
      savedRunsCount={savedScenarios.length}
      analyzeExperimentStatus={experimentEvaluation.status === 'meets_all' ? 'passed' : 'active'}
      toolbarExtra={toolbarExtra}
      parameterPanel={parameterPanel}
      alerts={
        <LabValidationAlerts
          issues={[
            ...results.validationErrors.map((message) => ({
              severity: 'error' as const,
              message,
            })),
            ...results.advisories.map((message) => ({
              severity: 'warning' as const,
              message: message.startsWith('Actuator Saturation')
                ? 'The commanded signal exceeds the actuator limits. Compare the demand and delivered signals in Analyze.'
                : message.startsWith('Proportional-Only')
                ? 'For a stable, unclipped P loop, the predicted offset including the specified load is ' + results.metrics.theoreticalProportionalOffset_ess?.toFixed(3) + ' PV points.'
                : message,
            })),
          ]}
          warningTitle="Process Control & Closed-Loop Stability Advisories"
        />
      }
      simulateContent={
        <div className="space-y-4" data-testid="process-control-right-col">
          {/* 1. 4-Column Instrument Telemetry Strip */}
          <LabTelemetryStrip columns={4}>
            <LabMetricCard
              label="Controller & Loop Status"
              value={
                inputs.controllerMode === 'open-loop'
                  ? 'Open-Loop'
                  : `${inputs.controllerMode} Control`
              }
              subtext={results.metrics.stabilityStatus}
              valueClassName="text-sky-700 dark:text-sky-400"
              testId="kpi-pc-mode"
            />

            <LabMetricCard
              label="Peak Output & Overshoot"
              value={
                results.metrics.overshootPercent !== null
                  ? `${results.metrics.overshootPercent.toFixed(1)}% OS`
                  : `${results.metrics.peakOutput_Y.toFixed(1)}% PV`
              }
              subtext={`Peak Y = ${results.metrics.peakOutput_Y.toFixed(2)}% @ ${results.metrics.peakTime_s.toFixed(1)} s`}
              testId="kpi-pc-overshoot"
            />

            <LabMetricCard
              label="Settling Time ($\pm 2\%$ Band)"
              value={
                results.metrics.settlingTime_2pct_s !== null
                  ? `${results.metrics.settlingTime_2pct_s.toFixed(1)} s`
                  : 'Unsettled'
              }
              subtext={results.metrics.settlingStatus}
              valueClassName={
                results.metrics.isSettledWithinWindow
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-amber-700 dark:text-amber-400'
              }
              testId="kpi-pc-settling"
            />

            <LabMetricCard
              label="Final Tracking Error ($e_{\mathrm{final}}$)"
              value={`${formatSignedZero(results.metrics.steadyStateError_ess, 2, { positivePrefix: true })}%`}
              subtext={
                results.metrics.theoreticalProportionalOffset_ess !== null
                  ? `Theoretical P offset: ${formatSignedZero(results.metrics.theoreticalProportionalOffset_ess, 2)}%`
                  : `Final Y = ${results.metrics.finalOutput_Y.toFixed(2)}% @ t = ${inputs.simulationDuration_s.toFixed(0)} s`
              }
              testId="kpi-pc-ess"
            />
          </LabTelemetryStrip>

          {/* 2. Live Interactive Feedback Block Diagram & Valve/Vessel Schematic */}
          <ProcessControlSchematic
            results={results}
            activePoint={activePoint}
            onTogglePlay={handleTogglePlay}
            onScrubTime={handleScrubTime}
            isPlaying={isPlaying}
          />

          {/* 3. Primary 5-Tab Dynamic Charts with Live Playback Transport Bar */}
          <ProcessControlCharts
            results={results}
            modeComparison={modeComparison}
            sensitivityParameter={sensitivityParameter}
            onSelectSensitivityParameter={setSensitivityParameter}
            sensitivitySweep={sensitivitySweep}
            showAnalyticalReference={showAnalyticalReference}
            onToggleAnalyticalReference={setShowAnalyticalReference}
            savedScenarios={savedScenarios}
            onLoadScenario={(sc) => {
              setInputs({ ...sc.inputs });
              setActivePresetId('custom');
            }}
            onRemoveScenario={(id) =>
              setSavedScenarios((prev) => prev.filter((s) => s.id !== id))
            }
            onClearScenarios={() => setSavedScenarios([])}
            activeTab={activeChartTab}
            onSelectTab={setActiveChartTab}
            renderSection="charts"
            playbackTime={clampedPlaybackTime}
            isPlaying={isPlaying}
            playbackSpeed={playbackSpeed}
            activePoint={activePoint}
            onTogglePlay={handleTogglePlay}
            onReplay={handleReplay}
            onSelectSpeed={setPlaybackSpeed}
            onScrubTime={handleScrubTime}
          />
        </div>
      }
      analyzeContent={
        <div className="space-y-5">
          {/* Controller Performance Objective & Specification Scorecard */}
          <ProcessControlExperimentPanel
            inputs={inputs}
            results={results}
            spec={performanceSpec}
            evaluation={experimentEvaluation}
            antiWindupComparison={antiWindupComparison}
            onUpdateSpec={handleUpdateSpec}
            onToggleAntiWindup={(enabled) =>
              updateInput('antiWindupEnabled', enabled)
            }
            onLoadSaturationPreset={(presetId) => handleApplyPreset(presetId)}
            onFocusActuatorTab={() => {
              setActiveChartTab('actuator');
              document.getElementById('stage-tab-simulate')?.click();
            }}
          />

          {/* Secondary KPIs Disclosure */}
          <LabAdditionalMetricsDisclosure
            count={4}
            summary="Rise time, error integrals, saturation, delay ratio and gain"
            testId="process-control-additional-metrics"
          >
            <LabTelemetryStrip columns={4}>
              <LabMetricCard
                label="10%–90% Rise Time ($t_r$)"
                value={
                  results.metrics.riseTime_10_90_s !== null
                    ? `${results.metrics.riseTime_10_90_s.toFixed(2)} s`
                    : 'Not Reached'
                }
                subtext={results.metrics.riseTimeStatus}
              />

              <LabMetricCard
                label={inputs.controllerMode === 'open-loop' ? 'Deviation from initial PV (IAE)' : 'Tracking error (IAE)'}
                value={`${results.metrics.iae.toFixed(1)} %·s`}
                subtext={`ITAE = ${results.metrics.itae.toFixed(0)} %·s²`}
              />

              <LabMetricCard
                label="Actuator Effort & Saturation"
                value={
                  results.metrics.saturationDuration_s > 0
                    ? `Sat ${results.metrics.saturationDuration_s.toFixed(1)} s`
                    : 'Unsaturated'
                }
                subtext={`Total travel $\\mathrm{TV}_u = ${results.metrics.controlEffort_TV.toFixed(1)}\\%$ MV`}
              />

              <LabMetricCard
                label="Delay Ratio & Loop Gain"
                value={`$\\theta / \\tau$ = ${results.controllabilityRatio_theta_over_tau.toFixed(2)}`}
                subtext={inputs.controllerMode === 'open-loop' ? 'Manual control · no feedback gain' : `Loop gain $K_p K_c = ${results.loopGain_KpKc.toFixed(2)}$`}
              />
            </LabTelemetryStrip>
          </LabAdditionalMetricsDisclosure>
          <div id="study-plots" />

          {/* Interactive Controller Gain (Kc) Tuning Sensitivity Sweep */}
          <ProcessControlCharts
            results={results}
            modeComparison={modeComparison}
            sensitivityParameter={sensitivityParameter}
            onSelectSensitivityParameter={setSensitivityParameter}
            sensitivitySweep={sensitivitySweep}
            showAnalyticalReference={showAnalyticalReference}
            onToggleAnalyticalReference={setShowAnalyticalReference}
            savedScenarios={savedScenarios}
            onLoadScenario={(sc) => {
              setInputs({ ...sc.inputs });
              setActivePresetId('custom');
            }}
            onRemoveScenario={(id) =>
              setSavedScenarios((prev) => prev.filter((s) => s.id !== id))
            }
            onClearScenarios={() => setSavedScenarios([])}
            performanceSpec={performanceSpec}
            gainSensitivity={gainSensitivity}
            renderSection="gain-sensitivity"
          />

          {/* Target-Aware & Fair Scenario Comparison Table */}
          <ProcessControlCharts
            results={results}
            modeComparison={modeComparison}
            sensitivityParameter={sensitivityParameter}
            onSelectSensitivityParameter={setSensitivityParameter}
            sensitivitySweep={sensitivitySweep}
            showAnalyticalReference={showAnalyticalReference}
            onToggleAnalyticalReference={setShowAnalyticalReference}
            savedScenarios={savedScenarios}
            onLoadScenario={(sc) => {
              setInputs({ ...sc.inputs });
              setActivePresetId('custom');
            }}
            onRemoveScenario={(id) =>
              setSavedScenarios((prev) => prev.filter((s) => s.id !== id))
            }
            onClearScenarios={() => setSavedScenarios([])}
            onSaveScenario={handleSaveScenario}
            performanceSpec={performanceSpec}
            scenarioComparison={scenarioComparison}
            renderSection="saved"
          />
        </div>
      }
      learnContent={
        { reference: (<div className="space-y-5">
          {/* Model Assumptions & Scope */}
          <LabAssumptionsCard
            eyebrow="Process Control Model Scope & Numerical Discretization"
            title="First-Order-Plus-Dead-Time (FOPDT) & Discrete PID Assumptions"
            assumptions={PROCESS_CONTROL_ASSUMPTIONS}
          />

          {/* Expandable Theory & Governing Equations */}
          <LabTheoryDisclosureCard
            defaultExpanded
            eyebrow="Process Dynamics & Control Theory Reference"
            title="FOPDT Differential Equations, Laplace Transfer Functions & PID Algorithms"
            subtitle="Complete mathematical formulation for open-loop first-order-plus-dead-time dynamics, P/PI/PID feedback laws, actuator saturation anti-windup, and time-integral performance indices."
            expandLabel="Show Full Control Derivations & Equations"
            collapseLabel="Hide Full Control Derivations"
            concepts={[
              {
                title: '1. First-Order & FOPDT Dynamics',
                body: 'A first-order process ($\\tau \\frac{dy}{dt} + y = K_p u(t - \\theta)$) combines steady-state sensitivity $K_p$, exponential holdup lag $\\tau$, and transport delay $\\theta$.',
              },
              {
                title: '2. P vs. PI Offset Elimination',
                body: 'Proportional control ($u = U_0 + K_c e$) without load or clipping gives the steady-state offset $e_{\\mathrm{ss}} = \\frac{\\Delta r}{1 + K_p K_c}$. For a stable loop with an attainable target, integral reset ($\\frac{1}{\\tau_I}\\int e\\,dt$) drives $e_{\\mathrm{ss}} \\to 0$.',
              },
              {
                title: '3. Derivative on Measurement',
                body: 'Applying filtered derivative action to $-dY/dt$ rather than $de/dt$ provides predictive phase lead without spiking on step changes in $r(t)$.',
              },
              {
                title: '4. Saturation & Anti-Windup',
                body: 'Physical valves clamp at $[U_{\\min}, U_{\\max}]$. Conditional integration freezes $\\int e\\,dt$ when the proposed update would drive the command farther beyond a limit.',
              },
            ]}
            detailedBlocks={[
              {
                title: 'Block 1 · FOPDT Process Dynamics',
                subtitle:
                  'Deviation-variable differential equation, analytical step response, and Laplace transfer function.',
                equations: [
                  {
                    label: 'FOPDT Differential Equation (with Load Disturbance)',
                    equationNumber: '6.1',
                    latex:
                      '\\tau \\frac{dy(t)}{dt} + y(t) = K_p \\left[ u(t - \\theta) + d(t) \\right]',
                    tone: 'teal',
                  },
                  {
                    label: 'Laplace-Domain Process Transfer Function',
                    equationNumber: '6.2',
                    latex: 'G_p(s) = \\frac{Y(s)}{U(s)} = \\frac{K_p e^{-\\theta s}}{\\tau s + 1}',
                  },
                  {
                    label: 'Open-loop step without clipping or load, after the delay',
                    equationNumber: '6.3',
                    latex:
                      'Y(t) = Y_0 + K_p \\Delta u \\left[ 1 - \\exp\\!\\left(-\\frac{t - t_{\\mathrm{step}} - \\theta}{\\tau}\\right) \\right]',
                  },
                ],
                definitions: [
                  {
                    symbolLatex: 'K_p',
                    description: 'Steady-state process gain',
                    unitLatex: '\\%\\,\\mathrm{PV} / \\%\\,\\mathrm{MV}',
                  },
                  {
                    symbolLatex: '\\tau',
                    description: 'First-order process time constant (63.2% response time)',
                    unitLatex: '\\mathrm{s}',
                  },
                  {
                    symbolLatex: '\\theta',
                    description: 'Process dead time / transport lag',
                    unitLatex: '\\mathrm{s}',
                  },
                ],
              },
              {
                title: 'Block 2 · P, PI & Filtered PID Control Laws',
                subtitle:
                  'Feedback error definition, ISA parallel PID law with derivative-on-measurement, and P-only offset.',
                equations: [
                  {
                    label: 'Feedback Tracking Error & P-Only Offset Without Clipping',
                    equationNumber: '6.4',
                    latex:
                      'e(t) = r(t) - Y(t), \\qquad e_{\\mathrm{ss,P}} = \\frac{\\Delta r - K_p d}{1 + K_p K_c}',
                  },
                  {
                    label: 'ISA Standard PID Law (Derivative on Measurement)',
                    equationNumber: '6.5',
                    latex:
                      'u_{\\mathrm{cmd}}(t) = U_0 + K_c \\left[ e(t) + \\frac{1}{\\tau_I}\\int_0^t e(\\tau^{\\prime})\\,d\\tau^{\\prime} - D_f(t) \\right]',
                    tone: 'teal',
                  },
                  {
                    label: 'First-Order Filtered Derivative State',
                    equationNumber: '6.6',
                    latex: '(\\alpha_D \\tau_D)\\frac{dD_f(t)}{dt} + D_f(t) = \\tau_D \\frac{dY(t)}{dt}',
                  },
                ],
                definitions: [
                  {
                    symbolLatex: 'K_c',
                    description: 'Controller proportional gain',
                    unitLatex: '\\%\\,\\mathrm{MV} / \\%\\,\\mathrm{PV}',
                  },
                  {
                    symbolLatex: '\\tau_I, \\tau_D',
                    description: 'Integral reset time and derivative time',
                    unitLatex: '\\mathrm{s}',
                  },
                  {
                    symbolLatex: '\\alpha_D',
                    description: 'Derivative filter factor',
                    unitLatex: '\\text{dimensionless}',
                  },
                ],
              },
              {
                title: 'Block 3 · Saturation & Performance Integrals',
                subtitle:
                  'Actuator clamping, conditional anti-windup, IAE, ITAE, and Total Variation control effort.',
                equations: [
                  {
                    label: 'Actuator Saturation Nonlinearity',
                    equationNumber: '6.7',
                    latex:
                      'U_{\\mathrm{act}}(t) = \\min\\!\\left(U_{\\max},\\; \\max\\!\\left(U_{\\min},\\; u_{\\mathrm{cmd}}(t)\\right)\\right)',
                  },
                  {
                    label: 'Integral Error Indices (IAE & ITAE)',
                    equationNumber: '6.8',
                    note: 'Trapezoidal sums use deviation from initial output in manual mode. The time weight starts at the input step, or the disturbance for a regulation test.',
                    latex:
                      '\\mathrm{IAE} = \\int_0^{t_{\\mathrm{sim}}} |e(t)|\\,dt, \\qquad \\mathrm{ITAE} = \\int_0^{t_{\\mathrm{sim}}} \\max(0,t - t_0)\\,|e(t)|\\,dt',
                    tone: 'teal',
                  },
                  {
                    label: 'Total Variation Actuator Control Effort',
                    equationNumber: '6.9',
                    latex:
                      '\\mathrm{TV}_u = \\sum_{k=1}^{N} \\left| U_{\\mathrm{act}}(t_k) - U_{\\mathrm{act}}(t_{k-1}) \\right|',
                  },
                ],
                definitions: [
                  {
                    symbolLatex: 'u_{\\mathrm{cmd}}, U_{\\mathrm{act}}',
                    description: 'Unconstrained controller demand vs. physical saturated actuator signal',
                    unitLatex: '\\%\\,\\mathrm{MV}',
                  },
                  {
                    symbolLatex: '\\mathrm{IAE}, \\mathrm{ITAE}',
                    description: 'Integral Absolute Error and Time-Weighted Absolute Error',
                    unitLatex: '\\%\\cdot\\mathrm{s}, \\%\\cdot\\mathrm{s}^2',
                  },
                ],
              },
              {
                title: 'Block 4 · Reading the response metrics',
                subtitle: 'Start from the initial PV. Use the setpoint step in feedback, or the process gain times the requested manual step. An overlapping load can change both crossings and peaks.',
                equations: [
                  {
                    label: 'Rise time for a nonzero step',
                    latex: 't_r=t_{90}-t_{10}',
                    note: 'First directional crossings of 10% and 90% of the step are interpolated between samples. Missing crossings leave rise time undefined.',
                  },
                  {
                    label: 'Overshoot in the direction of the step',
                    latex: 'M_p = 100\\frac{\\max_t [\\operatorname{sgn}(s)(Y(t)-Y_0-s)]_+}{|s|}',
                    note: 'Use samples from the step onward and retain only positive excursions. With a load alone, use peak deviation instead.',
                  },
                  {
                    label: 'Settling band for a nonzero step',
                    latex: 'b=\\max(0.05,0.02|s|)',
                    note: 'The output must remain within b PV points through the end of the run. After an excursion, the solver requires a hold of min(15% of duration, max(3 time steps, τ/4)). With zero step it uses max(5, |Kₚd|) as the scale. An event outside the record cannot establish settling.',
                  },
                ],
                definitions: [
                  { symbolLatex: 's', description: 'Signed change in reference output', unit: 'PV points' },
                  { symbolLatex: 'Y_0', description: 'Initial process output', unit: '% PV' },
                  { symbolLatex: 't_{10}, t_{90}', description: 'Threshold crossing times', unit: 's' },
                ],
              },
            ]}
          />

        </div>), practice: (
          <LabGuidedInquiryCard
            questions={PROCESS_CONTROL_GUIDED_QUESTIONS}
            onApplyInputs={(suggested) => {
              setInputs({ ...suggested });
              setActivePresetId('custom');
              setIsPlaying(false);
              setPlaybackTime(suggested.simulationDuration_s);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            derivationHeading="Process Dynamics & Feedback Control Derivation"
          />
        ) }
      }
    />
  );
}
