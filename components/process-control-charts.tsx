'use client';

import React, { useRef, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';
import {
  ProcessControlInputs,
  ProcessControlResults,
  ProcessControlTimePoint,
  ControllerComparisonSummary,
  SensitivityParameterKey,
  SensitivitySweepResult,
} from '@/lib/process-control';
import {
  ControlScenarioComparisonSummary,
  ControllerEvaluationStatus,
  ControllerPerformanceSpec,
  GainSensitivityResult,
} from '@/lib/process-control-experiment';
import { MathInline } from '@/components/lab-shared/math';
import { EngineeringTooltip } from '@/components/lab-shared';
import { formatSignedZero } from '@/lib/navigation';
import { getNextTabIndex } from '@/lib/numeric-input';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Info,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from 'lucide-react';

export interface SavedControlScenario {
  id: string;
  label: string;
  inputs: ProcessControlInputs;
  results: ProcessControlResults;
}

export type ControlChartTab =
  | 'response'
  | 'actuator'
  | 'error'
  | 'comparison'
  | 'sensitivity';

export type PlaybackSpeed = 0.5 | 1 | 2;

interface ProcessControlChartsProps {
  results: ProcessControlResults;
  modeComparison: ControllerComparisonSummary;
  sensitivityParameter: SensitivityParameterKey;
  onSelectSensitivityParameter: (key: SensitivityParameterKey) => void;
  sensitivitySweep: SensitivitySweepResult;
  showAnalyticalReference: boolean;
  onToggleAnalyticalReference: (show: boolean) => void;
  savedScenarios: SavedControlScenario[];
  onLoadScenario: (scenario: SavedControlScenario) => void;
  onRemoveScenario: (id: string) => void;
  onClearScenarios: () => void;
  onSaveScenario?: (customLabel?: string) => void;
  activeTab?: ControlChartTab;
  onSelectTab?: (tab: ControlChartTab) => void;
  performanceSpec?: ControllerPerformanceSpec;
  gainSensitivity?: GainSensitivityResult;
  scenarioComparison?: ControlScenarioComparisonSummary;
  renderSection?: 'all' | 'charts' | 'gain-sensitivity' | 'saved';
  // Live playback transport props
  playbackTime?: number;
  isPlaying?: boolean;
  playbackSpeed?: PlaybackSpeed;
  activePoint?: ProcessControlTimePoint | null;
  onTogglePlay?: () => void;
  onReplay?: () => void;
  onSelectSpeed?: (speed: PlaybackSpeed) => void;
  onScrubTime?: (time_s: number) => void;
}

function getCompactStatusBadge(status: ControllerEvaluationStatus): {
  label: string;
  classes: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'meets_all':
      return {
        label: 'Meets Specs',
        classes:
          'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
        icon: <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'excessive_overshoot':
      return {
        label: 'High Overshoot',
        classes:
          'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'settling_exceeded':
      return {
        label: 'Slow Settling',
        classes:
          'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'tracking_error_exceeded':
      return {
        label: 'Error Exceeded',
        classes:
          'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'saturation_exceeded':
      return {
        label: 'Sat. Exceeded',
        classes:
          'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'insufficient_horizon':
      return {
        label: 'Short Horizon',
        classes:
          'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
        icon: <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'multiple_violated':
      return {
        label: 'Multiple Fail',
        classes:
          'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
        icon: <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    case 'invalid_operating_conditions':
      return {
        label: 'Invalid',
        classes:
          'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
        icon: <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
    default:
      return {
        label: 'Not Evaluated',
        classes:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        icon: <Info className="h-3 w-3 shrink-0" aria-hidden="true" />,
      };
  }
}

export function ProcessControlCharts({
  results,
  modeComparison,
  sensitivityParameter,
  onSelectSensitivityParameter,
  sensitivitySweep,
  showAnalyticalReference,
  onToggleAnalyticalReference,
  savedScenarios,
  onLoadScenario,
  onRemoveScenario,
  onClearScenarios,
  onSaveScenario,
  activeTab: controlledTab,
  onSelectTab,
  performanceSpec,
  gainSensitivity,
  scenarioComparison,
  renderSection = 'all',
  playbackTime,
  isPlaying = false,
  playbackSpeed = 1,
  activePoint,
  onTogglePlay,
  onReplay,
  onSelectSpeed,
  onScrubTime,
}: ProcessControlChartsProps) {
  const [internalTab, setInternalTab] = useState<ControlChartTab>('response');
  const [gainChartMode, setGainChartMode] = useState<'overshoot' | 'settling'>('overshoot');
  const [scenarioDraftLabel, setScenarioDraftLabel] = useState('');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: ControlChartTab) => {
    if (onSelectTab) {
      onSelectTab(tab);
    } else {
      setInternalTab(tab);
    }
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { inputs, timeSeries, metrics } = results;

  const tabs: { id: ControlChartTab; label: string; subtitle: string }[] = [
    {
      id: 'response',
      label: '1. Process Response Y(t)',
      subtitle: 'Setpoint vs. Controlled Variable',
    },
    {
      id: 'actuator',
      label: '2. Controller Output U(t)',
      subtitle: 'Command u_cmd vs. Saturated U_act',
    },
    {
      id: 'error',
      label: '3. Control Error e(t)',
      subtitle: 'Tracking Error & PID Components',
    },
    {
      id: 'comparison',
      label: '4. P vs. PI vs. PID',
      subtitle: 'Mode Comparison on Current Plant',
    },
    {
      id: 'sensitivity',
      label: '5. Parameter Sensitivity',
      subtitle: '0.5× / 1.0× / 2.0× Tuning Sweep',
    },
  ];

  const sensitivityOptions: {
    key: SensitivityParameterKey;
    label: string;
    latex: string;
  }[] = [
    { key: 'controllerGain_Kc', label: 'Controller Gain', latex: 'K_c' },
    { key: 'integralTime_Ti_s', label: 'Integral Time', latex: '\\tau_I' },
    { key: 'derivativeTime_Td_s', label: 'Derivative Time', latex: '\\tau_D' },
    { key: 'timeConstant_tau_s', label: 'Process Time Constant', latex: '\\tau' },
    { key: 'deadTime_theta_s', label: 'Process Dead Time', latex: '\\theta' },
  ];

  const showCharts = renderSection === 'all' || renderSection === 'charts';
  const showGainSensitivity = renderSection === 'all' || renderSection === 'gain-sensitivity';
  const showSaved = renderSection === 'all' || renderSection === 'saved';

  const activeGainPoint = gainSensitivity?.points.find((p) => p.isActive) ?? null;

  // ±2% settling band around setpoint for closed-loop setpoint step
  const stepDelta = Math.abs(inputs.setpointTarget_Ysp - inputs.initialOutput_Y0);
  const showSettlingBand = inputs.controllerMode !== 'open-loop' && stepDelta > 1e-3;
  const settlingHalfBand = Math.max(0.05, 0.02 * stepDelta);
  const showPeakMarker =
    inputs.controllerMode !== 'open-loop' &&
    metrics.overshootPercent !== null &&
    metrics.overshootPercent > 0.5;

  return (
    <div className="space-y-5">
      {/* Main Chart Card */}
      {showCharts && (
        <div
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs"
          data-testid="process-control-charts-card"
        >
          <div className="mb-3 flex flex-col justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 lg:flex-row lg:items-center">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-sky-700 dark:text-sky-400 uppercase">
                Dynamic Time-Domain Diagnostics
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Closed-Loop &amp; Open-Loop Trajectory Analysis
              </h3>
            </div>

            {/* Chart Tab Selector */}
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Process Control Chart Tabs"
            >
              {tabs.map((tab, idx) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`pc-chart-tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`pc-chart-panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => {
                      const nextIdx = getNextTabIndex(idx, tabs.length, e.key);
                      if (nextIdx === null) return;
                      e.preventDefault();
                      setActiveTab(tabs[nextIdx].id);
                      tabRefs.current[nextIdx]?.focus();
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 ${
                      isSelected
                        ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Simulation Playback Transport Bar (Synced with P&ID Valve & Vessel) */}
          {onTogglePlay && onScrubTime && playbackTime !== undefined && (
            <div
              className="mb-3.5 flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 px-3 py-2"
              data-testid="pc-playback-bar"
            >
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  data-testid="pc-playback-toggle"
                  aria-label={isPlaying ? 'Pause simulation playback' : 'Play simulation playback'}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 px-2.5 py-1 text-xs font-semibold text-white transition cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Play
                    </>
                  )}
                </button>
                {onReplay && (
                  <button
                    type="button"
                    onClick={onReplay}
                    data-testid="pc-playback-replay"
                    aria-label="Replay simulation from t = 0"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Replay
                  </button>
                )}
                {onSelectSpeed && (
                  <div
                    className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
                    role="group"
                    aria-label="Playback speed"
                  >
                    {([0.5, 1, 2] as PlaybackSpeed[]).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onSelectSpeed(spd)}
                        className={`px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded transition cursor-pointer ${
                          playbackSpeed === spd
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-1 items-center gap-2 min-w-[160px]">
                <input
                  type="range"
                  min={0}
                  max={inputs.simulationDuration_s}
                  step={Math.max(0.1, inputs.timeStep_dt_s)}
                  value={Math.min(playbackTime, inputs.simulationDuration_s)}
                  onChange={(e) => onScrubTime(Number(e.target.value))}
                  aria-label="Scrub simulation time cursor"
                  data-testid="pc-playback-scrubber"
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </div>

              {activePoint && (
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                  <span className="font-bold text-sky-700 dark:text-sky-400">
                    t={activePoint.time_s.toFixed(1)}s
                  </span>
                  <span>
                    Y=<strong>{activePoint.processOutput_Y.toFixed(1)}%</strong>
                  </span>
                  <span>
                    U=<strong>{activePoint.actuatorOutput_Uact.toFixed(1)}%</strong>
                  </span>
                  <span>e={formatSignedZero(activePoint.error_e, 1)}%</span>
                  {activePoint.isSaturated && (
                    <span className="rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                      SAT
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            role="tabpanel"
            id={`pc-chart-panel-${activeTab}`}
            aria-labelledby={`pc-chart-tab-${activeTab}`}
            tabIndex={0}
            className="focus-visible:outline-2 focus-visible:outline-sky-600 rounded-lg"
          >
            {/* Tab 1: Process Response Y(t) vs Time */}
            {activeTab === 'response' && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Tracks controlled process variable <MathInline latex="Y(t)" /> against
                    setpoint <MathInline latex="r(t)" /> over{' '}
                    <MathInline latex={`0 \\le t \\le ${inputs.simulationDuration_s}\\,\\mathrm{s}`} />.
                    {Math.abs(inputs.disturbanceMagnitude_d) > 1e-4 && (
                      <>
                        {' '}
                        Load disturbance{' '}
                        <MathInline
                          latex={`d = ${inputs.disturbanceMagnitude_d.toFixed(1)}\\%`}
                        />{' '}
                        activates at{' '}
                        <MathInline
                          latex={`t = ${inputs.disturbanceTime_s.toFixed(1)}\\,\\mathrm{s}`}
                        />
                        .
                      </>
                    )}
                  </p>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showAnalyticalReference}
                      onChange={(e) => onToggleAnalyticalReference(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 accent-sky-600 focus:ring-sky-600"
                    />
                    <span>Overlay Open-Loop Analytical Reference</span>
                  </label>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={timeSeries}
                      margin={{ top: 10, right: 24, left: 8, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, inputs.simulationDuration_s]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        label={{
                          value: 'Time t (s)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 12,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        domain={['auto', 'auto']}
                        label={{
                          value: 'Process Variable Y / Setpoint r (% PV)',
                          angle: -90,
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: 12, fill: 'var(--chart-axis)' },
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `t = ${Number(label).toFixed(2)} s`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} % PV`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={32} />

                      {/* ±2% Settling Band Reference Lines */}
                      {showSettlingBand && (
                        <>
                          <ReferenceLine
                            y={inputs.setpointTarget_Ysp + settlingHalfBand}
                            stroke="#10b981"
                            strokeOpacity={0.35}
                            strokeDasharray="2 3"
                          />
                          <ReferenceLine
                            y={inputs.setpointTarget_Ysp - settlingHalfBand}
                            stroke="#10b981"
                            strokeOpacity={0.35}
                            strokeDasharray="2 3"
                          />
                        </>
                      )}

                      {inputs.controllerMode !== 'open-loop' && (
                        <Line
                          type="stepAfter"
                          dataKey="setpoint_r"
                          name="Setpoint r(t)"
                          stroke="#64748b"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          dot={false}
                          isAnimationActive={false}
                        />
                      )}

                      <Line
                        type="monotone"
                        dataKey="processOutput_Y"
                        name={`Process Output Y(t) [${inputs.controllerMode}]`}
                        stroke="#0284c7"
                        strokeWidth={2.6}
                        dot={false}
                        isAnimationActive={false}
                      />

                      {showAnalyticalReference && (
                        <Line
                          type="monotone"
                          dataKey="analyticalOpenLoop_Y"
                          name="Analytical Open-Loop FOPDT Reference"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          strokeDasharray="3 3"
                          dot={false}
                          isAnimationActive={false}
                        />
                      )}

                      {Math.abs(inputs.disturbanceMagnitude_d) > 1e-4 && (
                        <ReferenceLine
                          x={inputs.disturbanceTime_s}
                          stroke="#e11d48"
                          strokeDasharray="4 4"
                          label={{
                            value: `Disturbance d=${inputs.disturbanceMagnitude_d}%`,
                            position: 'insideTopRight',
                            fill: '#e11d48',
                            fontSize: 11,
                          }}
                        />
                      )}

                      {showPeakMarker && (
                        <ReferenceDot
                          x={metrics.peakTime_s}
                          y={metrics.peakOutput_Y}
                          r={4.5}
                          fill="#f59e0b"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      )}

                      {playbackTime !== undefined && (
                        <ReferenceLine
                          x={playbackTime}
                          stroke="#0ea5e9"
                          strokeWidth={1.8}
                          strokeDasharray="2 2"
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Tab 2: Controller Output U_cmd(t) & Saturated Actuator U_act(t) */}
            {activeTab === 'actuator' && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Compares unconstrained controller command{' '}
                    <MathInline latex="u_{\mathrm{cmd}}(t)" /> against actual saturated
                    valve/actuator signal <MathInline latex="U_{\mathrm{act}}(t)" /> bounded by{' '}
                    <MathInline
                      latex={`[${inputs.actuatorMin_Umin.toFixed(0)}\\%,\\; ${inputs.actuatorMax_Umax.toFixed(0)}\\%]`}
                    />
                    .
                  </p>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Saturation Duration: {metrics.saturationDuration_s.toFixed(1)} s (
                    {metrics.saturationPercent.toFixed(1)}%)
                  </span>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={timeSeries}
                      margin={{ top: 10, right: 24, left: 8, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, inputs.simulationDuration_s]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        label={{
                          value: 'Time t (s)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 12,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        domain={['auto', 'auto']}
                        label={{
                          value: 'Manipulated Variable (% MV)',
                          angle: -90,
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: 12, fill: 'var(--chart-axis)' },
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `t = ${Number(label).toFixed(2)} s`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} % MV`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={32} />

                      <ReferenceLine
                        y={inputs.actuatorMax_Umax}
                        stroke="#ef4444"
                        strokeDasharray="4 4"
                        label={{
                          value: `U(max) = ${inputs.actuatorMax_Umax}%`,
                          position: 'insideTopRight',
                          fill: '#ef4444',
                          fontSize: 11,
                        }}
                      />
                      <ReferenceLine
                        y={inputs.actuatorMin_Umin}
                        stroke="#ef4444"
                        strokeDasharray="4 4"
                        label={{
                          value: `U(min) = ${inputs.actuatorMin_Umin}%`,
                          position: 'insideBottomRight',
                          fill: '#ef4444',
                          fontSize: 11,
                        }}
                      />

                      <Line
                        type="monotone"
                        dataKey="unconstrainedCommand_Ucmd"
                        name="Unconstrained Controller Demand u(cmd)"
                        stroke="#6366f1"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="actuatorOutput_Uact"
                        name="Actual Saturated Actuator U(act)"
                        stroke="#0284c7"
                        strokeWidth={2.6}
                        dot={false}
                        isAnimationActive={false}
                      />
                      {inputs.deadTime_theta_s > 0 && (
                        <Line
                          type="monotone"
                          dataKey="delayedActuator_Udel"
                          name={`Delayed Process Input U(t − θ)`}
                          stroke="#f59e0b"
                          strokeWidth={1.8}
                          dot={false}
                          isAnimationActive={false}
                        />
                      )}

                      {playbackTime !== undefined && (
                        <ReferenceLine
                          x={playbackTime}
                          stroke="#0ea5e9"
                          strokeWidth={1.8}
                          strokeDasharray="2 2"
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Tab 3: Control Error e(t) & PID Action Breakdown */}
            {activeTab === 'error' && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Displays feedback tracking error <MathInline latex="e(t) = r(t) - Y(t)" /> and
                    individual Proportional (<MathInline latex="P" />
                    ), Integral (<MathInline latex="I" />
                    ), and Filtered Derivative (<MathInline latex="D" />) contributions.
                  </p>
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    IAE = {metrics.iae.toFixed(1)} %·s · ITAE = {metrics.itae.toFixed(0)} %·s²
                  </span>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={timeSeries}
                      margin={{ top: 10, right: 24, left: 8, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, inputs.simulationDuration_s]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        label={{
                          value: 'Time t (s)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 12,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        domain={['auto', 'auto']}
                        label={{
                          value: 'Error e(t) & Controller Terms (%)',
                          angle: -90,
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: 12, fill: 'var(--chart-axis)' },
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `t = ${Number(label).toFixed(2)} s`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} %`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={32} />

                      <ReferenceLine y={0} stroke="var(--chart-axis)" strokeWidth={1.5} />

                      <Line
                        type="monotone"
                        dataKey="error_e"
                        name="Tracking Error e(t) = r(t) − Y(t)"
                        stroke="#e11d48"
                        strokeWidth={2.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="proportionalTerm_P"
                        name="Proportional Term K_c·e(t)"
                        stroke="#0284c7"
                        strokeWidth={1.8}
                        dot={false}
                        isAnimationActive={false}
                      />
                      {(inputs.controllerMode === 'PI' ||
                        inputs.controllerMode === 'PID') && (
                        <Line
                          type="monotone"
                          dataKey="integralTerm_I"
                          name="Integral Term (K_c/τ_I)∫e dt"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      )}
                      {inputs.controllerMode === 'PID' && (
                        <Line
                          type="monotone"
                          dataKey="derivativeTerm_D"
                          name="Filtered Derivative Term −K_c·D_f(t)"
                          stroke="#f59e0b"
                          strokeWidth={1.8}
                          dot={false}
                          isAnimationActive={false}
                        />
                      )}

                      {playbackTime !== undefined && (
                        <ReferenceLine
                          x={playbackTime}
                          stroke="#0ea5e9"
                          strokeWidth={1.8}
                          strokeDasharray="2 2"
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Tab 4: P vs. PI vs. PID Controller Mode Comparison */}
            {activeTab === 'comparison' && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Directly compares <strong>P</strong>, <strong>PI</strong>, and{' '}
                    <strong>PID</strong> controllers on the current FOPDT plant (
                    <MathInline
                      latex={`K_p = ${inputs.processGain_Kp.toFixed(2)}, \\; \\tau = ${inputs.timeConstant_tau_s.toFixed(1)}\\,\\mathrm{s}, \\; \\theta = ${inputs.deadTime_theta_s.toFixed(1)}\\,\\mathrm{s}`}
                    />
                    ) under identical setpoint and disturbance inputs.
                  </p>
                  <div className="flex flex-wrap gap-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                    <span>
                      P Offset:{' '}
                      <strong>
                        {formatSignedZero(modeComparison.pMetrics.steadyStateError_ess, 2)}%
                      </strong>
                    </span>
                    <span>
                      PI IAE: <strong>{modeComparison.piMetrics.iae.toFixed(1)}</strong>
                    </span>
                    <span>
                      PID IAE: <strong>{modeComparison.pidMetrics.iae.toFixed(1)}</strong>
                    </span>
                  </div>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={modeComparison.series}
                      margin={{ top: 10, right: 24, left: 8, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, inputs.simulationDuration_s]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        label={{
                          value: 'Time t (s)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 12,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        domain={['auto', 'auto']}
                        label={{
                          value: 'Process Output Y(t) (% PV)',
                          angle: -90,
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: 12, fill: 'var(--chart-axis)' },
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `t = ${Number(label).toFixed(2)} s`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} % PV`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={32} />

                      <Line
                        type="stepAfter"
                        dataKey="setpoint_r"
                        name="Setpoint r(t)"
                        stroke="#64748b"
                        strokeWidth={1.8}
                        strokeDasharray="5 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="pControl_Y"
                        name="P Controller (Proportional Only)"
                        stroke="#6366f1"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="piControl_Y"
                        name="PI Controller (Proportional-Integral)"
                        stroke="#f59e0b"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="pidControl_Y"
                        name="PID Controller (Filtered Derivative)"
                        stroke="#0284c7"
                        strokeWidth={2.6}
                        dot={false}
                        isAnimationActive={false}
                      />

                      {playbackTime !== undefined && (
                        <ReferenceLine
                          x={playbackTime}
                          stroke="#0ea5e9"
                          strokeWidth={1.6}
                          strokeDasharray="2 2"
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Tab 5: Parameter Sensitivity Explorer */}
            {activeTab === 'sensitivity' && (
              <div>
                <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Explore how halving (<MathInline latex="0.5\times" />) or doubling (
                    <MathInline latex="2.0\times" />) a process or tuning parameter alters
                    closed-loop damping, speed, and stability.
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {sensitivityOptions.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onSelectSensitivityParameter(opt.key)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                          sensitivityParameter === opt.key
                            ? 'border-sky-600 bg-sky-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label} (<MathInline latex={opt.latex} />)
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={sensitivitySweep.series}
                      margin={{ top: 10, right: 24, left: 8, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, inputs.simulationDuration_s]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        label={{
                          value: 'Time t (s)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 12,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        stroke="var(--chart-axis)"
                        domain={['auto', 'auto']}
                        label={{
                          value: 'Process Output Y(t) (% PV)',
                          angle: -90,
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: 12, fill: 'var(--chart-axis)' },
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `t = ${Number(label).toFixed(2)} s`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} % PV`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={32} />

                      <Line
                        type="stepAfter"
                        dataKey="setpoint_r"
                        name="Setpoint r(t)"
                        stroke="#64748b"
                        strokeWidth={1.8}
                        strokeDasharray="5 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="lowCase_Y"
                        name={sensitivitySweep.lowLabel}
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="nominalCase_Y"
                        name={sensitivitySweep.nominalLabel}
                        stroke="#0284c7"
                        strokeWidth={2.6}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="highCase_Y"
                        name={sensitivitySweep.highLabel}
                        stroke="#e11d48"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />

                      {playbackTime !== undefined && (
                        <ReferenceLine
                          x={playbackTime}
                          stroke="#0ea5e9"
                          strokeWidth={1.6}
                          strokeDasharray="2 2"
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Controller Gain (Kc) Tuning Sensitivity Chart (Mode A: Overshoot vs Kc, Mode B: Settling Time vs Kc) */}
      {showGainSensitivity && gainSensitivity && performanceSpec && (
        <div
          className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-3"
          data-testid="pc-gain-sensitivity-card"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal
                  className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-bold tracking-wider text-sky-700 dark:text-sky-400 uppercase">
                  Controller Tuning Sensitivity Sweep
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Performance Trade-Off vs. Proportional Gain (<MathInline latex="K_c" />)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Direct FOPDT–PID sweep holding plant, step, actuator bounds,{' '}
                <MathInline latex="\tau_I" />, and <MathInline latex="\tau_D" /> fixed (
                {gainSensitivity.points.length} samples). Unsettled points are shown as gaps, never
                zero.
              </p>
            </div>

            <div
              className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-0.5 self-start sm:self-auto"
              role="group"
              aria-label="Gain sensitivity metric mode"
            >
              <button
                type="button"
                onClick={() => setGainChartMode('overshoot')}
                data-testid="pc-gain-mode-overshoot"
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                  gainChartMode === 'overshoot'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Overshoot vs. K<sub>c</sub>
              </button>
              <button
                type="button"
                onClick={() => setGainChartMode('settling')}
                data-testid="pc-gain-mode-settling"
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                  gainChartMode === 'settling'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Settling Time vs. K<sub>c</sub>
              </button>
            </div>
          </div>

          {!gainSensitivity.applicable ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-4 text-xs text-slate-600 dark:text-slate-400">
              {gainSensitivity.inapplicableMessage}
            </div>
          ) : (
            <>
              <div className="h-[270px] w-full" data-testid="pc-gain-sensitivity-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={gainSensitivity.points}
                    margin={{ top: 12, right: 20, bottom: 20, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis
                      dataKey="kc"
                      type="number"
                      domain={[gainSensitivity.minKc, gainSensitivity.maxKc]}
                      tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                      stroke="var(--chart-axis)"
                      tickFormatter={(v) => Number(v).toFixed(1)}
                      label={{
                        value: 'Controller Gain Kc (% MV / % PV)',
                        position: 'insideBottom',
                        offset: -12,
                        fontSize: 11,
                        fill: 'var(--chart-axis)',
                      }}
                    />
                    <YAxis
                      width={66}
                      tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                      stroke="var(--chart-axis)"
                      tickFormatter={(v) => Number(v).toFixed(0)}
                      label={{
                        value:
                          gainChartMode === 'overshoot'
                            ? 'Overshoot (% Δr)'
                            : '±2% Settling Time (s)',
                        angle: -90,
                        position: 'insideLeft',
                        offset: 6,
                        style: { textAnchor: 'middle', fontSize: 11, fill: 'var(--chart-axis)' },
                      }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const pt = payload[0].payload as GainSensitivityResult['points'][number];
                        const badge = getCompactStatusBadge(pt.status);
                        return (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 p-2.5 shadow-md text-xs space-y-1">
                            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-1">
                              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                Kc = {pt.kc.toFixed(2)} {pt.isActive ? '(Active)' : ''}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded border ${badge.classes}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                              <span>Overshoot:</span>
                              <span className="text-right font-semibold">
                                {pt.overshootPercent !== null
                                  ? `${pt.overshootPercent.toFixed(2)}%`
                                  : 'N/A'}
                              </span>
                              <span>±2% Settling:</span>
                              <span className="text-right font-semibold">
                                {pt.settlingTime_2pct_s !== null
                                  ? `${pt.settlingTime_2pct_s.toFixed(1)} s`
                                  : 'Unsettled'}
                              </span>
                              <span>|e_final|:</span>
                              <span className="text-right">{pt.finalAbsError_pct.toFixed(3)}%</span>
                              <span>IAE:</span>
                              <span className="text-right">{pt.iae.toFixed(1)} %·s</span>
                              <span>Sat. Dur.:</span>
                              <span className="text-right">
                                {pt.saturationDuration_s.toFixed(1)} s
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      height={26}
                      wrapperStyle={{ fontSize: '11px' }}
                    />

                    {/* Allowable performance limit dashed line */}
                    {gainChartMode === 'overshoot' ? (
                      <ReferenceLine
                        y={performanceSpec.maxOvershootPercent}
                        stroke="#dc2626"
                        strokeDasharray="6 4"
                        strokeWidth={1.5}
                        label={{
                          value: `Max OS (${performanceSpec.maxOvershootPercent.toFixed(1)}%)`,
                          position: 'insideTopRight',
                          fontSize: 10,
                          fill: '#ef4444',
                        }}
                      />
                    ) : (
                      <ReferenceLine
                        y={performanceSpec.maxSettlingTime_s}
                        stroke="#dc2626"
                        strokeDasharray="6 4"
                        strokeWidth={1.5}
                        label={{
                          value: `Max ts (${performanceSpec.maxSettlingTime_s.toFixed(0)} s)`,
                          position: 'insideTopLeft',
                          fontSize: 10,
                          fill: '#ef4444',
                        }}
                      />
                    )}

                    {/* Current operating Kc vertical reference */}
                    <ReferenceLine
                      x={gainSensitivity.activeKc}
                      stroke="var(--chart-axis)"
                      strokeDasharray="3 3"
                      strokeWidth={1.2}
                    />

                    {gainChartMode === 'overshoot' ? (
                      <Line
                        type="monotone"
                        dataKey="overshootPercent"
                        name="Percent Overshoot (%)"
                        stroke="#0284c7"
                        strokeWidth={2.4}
                        dot={{ r: 2.5, fill: '#0284c7', strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ) : (
                      <Line
                        type="monotone"
                        dataKey="settlingTime_2pct_s"
                        name="±2% Settling Time (s)"
                        stroke="#10b981"
                        strokeWidth={2.4}
                        dot={{ r: 2.5, fill: '#10b981', strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    )}

                    {/* Active Kc operating point marker */}
                    {activeGainPoint &&
                      gainChartMode === 'overshoot' &&
                      activeGainPoint.overshootPercent !== null && (
                        <ReferenceDot
                          x={activeGainPoint.kc}
                          y={activeGainPoint.overshootPercent}
                          r={6}
                          fill="#dc2626"
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      )}
                    {activeGainPoint &&
                      gainChartMode === 'settling' &&
                      activeGainPoint.settlingTime_2pct_s !== null && (
                        <ReferenceDot
                          x={activeGainPoint.kc}
                          y={activeGainPoint.settlingTime_2pct_s}
                          r={6}
                          fill="#dc2626"
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      )}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
                <p className="leading-snug flex-1 min-w-[220px]">{gainSensitivity.summaryNote}</p>
                {gainChartMode === 'settling' &&
                  activeGainPoint &&
                  activeGainPoint.settlingTime_2pct_s === null && (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Active Kc = {activeGainPoint.kc.toFixed(2)} is unsettled within t_sim
                    </span>
                  )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Target-Aware & Fair Scenario Comparison Table */}
      {showSaved && (
        <div
          id="saved-runs-section"
          className="scroll-mt-16 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-3"
          data-testid="process-control-saved-table"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-sky-700 dark:text-sky-400 uppercase">
                Target-Aware &amp; Fair Controller Comparison
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Compare Saved Controller Scenarios ({savedScenarios.length} saved + Live)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                All rows are evaluated against the currently active performance specifications;
                changing limits re-evaluates pass/fail badges without altering historical
                trajectories.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onSaveScenario && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveScenario(scenarioDraftLabel.trim() || undefined);
                    setScenarioDraftLabel('');
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={scenarioDraftLabel}
                    onChange={(e) => setScenarioDraftLabel(e.target.value)}
                    placeholder="Scenario label (optional)"
                    aria-label="Custom scenario label"
                    data-testid="pc-scenario-label-input"
                    className="w-40 sm:w-44 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <button
                    type="submit"
                    data-testid="pc-save-scenario-inline"
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-600 bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 transition cursor-pointer whitespace-nowrap"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Save Current
                  </button>
                </form>
              )}
              {savedScenarios.length > 0 && (
                <button
                  type="button"
                  onClick={onClearScenarios}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Fair Comparison Banner or Comparable Trade-Off Summary */}
          {scenarioComparison && !scenarioComparison.allComparable ? (
            <div
              className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-xs text-amber-950 dark:text-amber-200"
              role="alert"
              data-testid="pc-comparison-warning"
            >
              <AlertTriangle
                className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <div className="font-bold text-amber-900 dark:text-amber-300">
                  {scenarioComparison.comparisonWarning}
                </div>
                <p className="text-amber-900/90 dark:text-amber-200/90 leading-snug">
                  {scenarioComparison.tradeoffNote}
                </p>
              </div>
            </div>
          ) : scenarioComparison ? (
            <div
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
              data-testid="pc-comparison-summary"
            >
              {scenarioComparison.tradeoffNote}
            </div>
          ) : null}

          <div
            className="overflow-x-auto rounded-lg border border-slate-200/80 dark:border-slate-800 focus-visible:outline-2 focus-visible:outline-sky-600"
            role="region"
            aria-label="Process Control Scenario Comparison Table"
            tabIndex={0}
          >
            <table className="w-full min-w-[780px] border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 text-slate-700 dark:text-slate-300">
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">Scenario</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">Mode</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">
                    Plant (<MathInline latex="K_p,\tau,\theta" />)
                  </th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">
                    Tuning (<MathInline latex="K_c,\tau_I,\tau_D" />)
                  </th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">OS</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">
                    t<sub>s</sub> (2%)
                  </th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">
                    <MathInline latex="e_{\mathrm{final}}" />
                  </th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">IAE</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">Sat.</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">Status</th>
                  <th className="px-2 py-2 font-semibold whitespace-nowrap">Act.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {(scenarioComparison?.rows ?? []).map((row) => {
                  const m = row.results.metrics;
                  const inp = row.inputs;
                  const badge = getCompactStatusBadge(row.evaluation.status);
                  const isLowestIae =
                    scenarioComparison?.allComparable &&
                    scenarioComparison.lowestIaeRowId === row.id &&
                    savedScenarios.length > 0;
                  const matchingSaved = !row.isLive
                    ? savedScenarios.find((s) => s.id === row.id)
                    : undefined;

                  return (
                    <tr
                      key={row.id}
                      className={
                        row.isLive
                          ? 'bg-sky-50/40 dark:bg-sky-950/30 hover:bg-sky-50/70 dark:hover:bg-sky-950/45'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="px-2 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span className="max-w-[140px] truncate" title={row.label}>
                            {row.label}
                          </span>
                          {row.isLive && (
                            <span className="rounded bg-sky-100 dark:bg-sky-900/60 px-1 py-0.5 text-[9px] font-semibold text-sky-900 dark:text-sky-300">
                              Live
                            </span>
                          )}
                          {!row.isComparableToReference && (
                            <span
                              title={`Differs from active test in: ${row.conditionDifferences.join(', ')}`}
                              className="rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-1 py-0.5 text-[9px] font-semibold text-amber-900 dark:text-amber-300"
                            >
                              Diff.
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 font-mono font-semibold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                        {inp.controllerMode}
                        {inp.controllerMode === 'PI' || inp.controllerMode === 'PID'
                          ? inp.antiWindupEnabled
                            ? '·AW'
                            : '·NoAW'
                          : ''}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {inp.processGain_Kp.toFixed(1)}/{inp.timeConstant_tau_s.toFixed(0)}/
                        {inp.deadTime_theta_s.toFixed(0)}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {inp.controllerMode === 'open-loop'
                          ? `Δu=${inp.openLoopStep_du.toFixed(0)}%`
                          : `${inp.controllerGain_Kc.toFixed(1)}/${
                              inp.controllerMode === 'P'
                                ? '—'
                                : `${inp.integralTime_Ti_s.toFixed(0)}`
                            }/${
                              inp.controllerMode === 'PID'
                                ? `${inp.derivativeTime_Td_s.toFixed(1)}`
                                : '—'
                            }`}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {m.overshootPercent !== null
                          ? `${m.overshootPercent.toFixed(1)}%`
                          : 'N/A'}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {m.isSettledWithinWindow && m.settlingTime_2pct_s !== null
                          ? `${m.settlingTime_2pct_s.toFixed(1)}s`
                          : 'Unset.'}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatSignedZero(m.steadyStateError_ess, 2)}%
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        <span>{m.iae.toFixed(0)}</span>
                        {isLowestIae && (
                          <span className="ml-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-1 py-0.5 text-[9px] font-sans font-semibold text-slate-700 dark:text-slate-300">
                            Min
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {m.saturationDuration_s > 1e-6
                          ? `${m.saturationDuration_s.toFixed(1)}s`
                          : '0s'}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.classes}`}
                        >
                          {badge.icon}
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {row.isLive ? (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            Live
                          </span>
                        ) : matchingSaved ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onLoadScenario(matchingSaved)}
                              title={`Restore ${matchingSaved.label}`}
                              aria-label={`Restore ${matchingSaved.label}`}
                              className="inline-flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveScenario(matchingSaved.id)}
                              title={`Remove ${matchingSaved.label}`}
                              aria-label={`Remove ${matchingSaved.label}`}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
