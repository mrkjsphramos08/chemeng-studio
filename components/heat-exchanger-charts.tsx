'use client';

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceDot,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  HeatExchangerInputs,
  HeatExchangerResults,
} from '@/lib/heat-exchanger';
import {
  DEFAULT_HEAT_EXCHANGER_TARGET,
  HeatExchangerTargetEvaluation,
  HeatExchangerTargetSpec,
  evaluateHeatExchangerTarget,
  evaluateScenarioComparisons,
  generateTargetSensitivitySeries,
} from '@/lib/heat-exchanger-experiment';
import { EngineeringTooltip, MathInline } from '@/components/lab-shared';
import { truncateScenarioTickLabel } from '@/lib/navigation';
import { Plus, Trash2, RotateCcw } from 'lucide-react';

export interface SavedScenario {
  id: string;
  label: string;
  inputs: HeatExchangerInputs;
  Q_kW: number;
  effectiveness_pct: number;
  NTU: number;
  Cr: number;
  Th_out: number;
  Tc_out: number;
}

interface ChartsProps {
  inputs: HeatExchangerInputs;
  results: HeatExchangerResults;
  savedScenarios: SavedScenario[];
  targetSpec?: HeatExchangerTargetSpec;
  targetEvaluation?: HeatExchangerTargetEvaluation;
  onSaveCurrentScenario: (customLabel?: string) => void;
  onRemoveScenario: (id: string) => void;
  onLoadScenario: (inputs: HeatExchangerInputs) => void;
  onClearScenarios: () => void;
  /** 'primary' renders Axial Profile for Simulate tab; 'analyze' renders Sensitivity + Saved Runs for Analyze tab */
  section?: 'all' | 'primary' | 'analyze';
  probePos?: number | null;
  onProbeChange?: (pos: number | null) => void;
}

type SensitivityParam = 'A' | 'mh' | 'mc' | 'U';
type SensitivityViewMode = 'target-temp' | 'duty-effectiveness';

const PARAM_META: Record<
  SensitivityParam,
  { label: string; unit: string; shortLabel: string }
> = {
  A: { label: 'Heat Transfer Area (A)', unit: 'm²', shortLabel: 'Area A (m²)' },
  mh: { label: 'Hot Stream Flow Rate (mh)', unit: 'kg/s', shortLabel: 'Hot Flow mh (kg/s)' },
  mc: { label: 'Cold Stream Flow Rate (mc)', unit: 'kg/s', shortLabel: 'Cold Flow mc (kg/s)' },
  U: {
    label: 'Overall Heat Transfer Coeff. (U)',
    unit: 'W/(m²·K)',
    shortLabel: 'Coeff. U (W/m²·K)',
  },
};

export function HeatExchangerCharts({
  inputs,
  results,
  savedScenarios,
  targetSpec = DEFAULT_HEAT_EXCHANGER_TARGET,
  targetEvaluation,
  onSaveCurrentScenario,
  onRemoveScenario,
  onLoadScenario,
  onClearScenarios,
  section = 'all',
  probePos = null,
  onProbeChange,
}: ChartsProps) {
  const [sensitivityParam, setSensitivityParam] = useState<SensitivityParam>('A');
  const [sensitivityView, setSensitivityView] =
    useState<SensitivityViewMode>('target-temp');
  const [customScenarioLabel, setCustomScenarioLabel] = useState<string>('');

  const activeEvaluation = useMemo(
    () =>
      targetEvaluation ??
      evaluateHeatExchangerTarget(inputs, results, targetSpec),
    [inputs, results, targetSpec, targetEvaluation]
  );

  const sensitivityData = useMemo(
    () => generateTargetSensitivitySeries(inputs, sensitivityParam, 28),
    [inputs, sensitivityParam]
  );

  const scenarioComparison = useMemo(
    () =>
      evaluateScenarioComparisons(savedScenarios, inputs, results, targetSpec),
    [savedScenarios, inputs, results, targetSpec]
  );

  const scenarioStatusMap = useMemo(() => {
    const map = new Map<string, (typeof scenarioComparison.entries)[number]>();
    for (const entry of scenarioComparison.entries) {
      map.set(entry.id, entry);
    }
    return map;
  }, [scenarioComparison]);

  const tempSensitivityDomain = useMemo((): [number, number] => {
    const temps: number[] = [inputs.Tc_in, inputs.Th_in, results.Tc_out, results.Th_out];
    for (const pt of sensitivityData) {
      temps.push(pt.Tc_out, pt.Th_out);
    }
    const span = Math.max(20, inputs.Th_in - inputs.Tc_in);
    if (
      Number.isFinite(targetSpec.targetTemp_C) &&
      targetSpec.targetTemp_C >= inputs.Tc_in - span * 0.4 &&
      targetSpec.targetTemp_C <= inputs.Th_in + span * 0.4
    ) {
      temps.push(targetSpec.targetTemp_C);
    }
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    return [Math.floor(minT - 5), Math.ceil(maxT + 8)];
  }, [inputs.Tc_in, inputs.Th_in, results.Tc_out, results.Th_out, sensitivityData, targetSpec.targetTemp_C]);

  const showRequiredAreaDot = useMemo(() => {
    if (
      sensitivityParam !== 'A' ||
      activeEvaluation.requiredArea_m2 === null ||
      sensitivityData.length < 2
    ) {
      return false;
    }
    const minX = sensitivityData[0].parameterValue;
    const maxX = sensitivityData[sensitivityData.length - 1].parameterValue;
    return (
      activeEvaluation.requiredArea_m2 >= minX &&
      activeEvaluation.requiredArea_m2 <= maxX
    );
  }, [sensitivityParam, activeEvaluation.requiredArea_m2, sensitivityData]);

  const inletOutletBarData = useMemo(() => {
    if (!results.isValid) return [];
    return [
      {
        name: 'Hot Stream (Th)',
        Inlet: Number(inputs.Th_in.toFixed(2)),
        Outlet: Number(results.Th_out.toFixed(2)),
        delta: -Number(results.deltaTh.toFixed(2)),
      },
      {
        name: 'Cold Stream (Tc)',
        Inlet: Number(inputs.Tc_in.toFixed(2)),
        Outlet: Number(results.Tc_out.toFixed(2)),
        delta: Number(results.deltaTc.toFixed(2)),
      },
    ];
  }, [inputs.Th_in, inputs.Tc_in, results]);

  const currentParamValue = inputs[sensitivityParam];

  const comparisonChartData = useMemo(() => {
    const items = savedScenarios.map((s) => ({
      name: s.label,
      shortName: truncateScenarioTickLabel(s.label, 16),
      fullName: s.label,
      Q_kW: Number(s.Q_kW.toFixed(1)),
      effectiveness_pct: Number(s.effectiveness_pct.toFixed(1)),
      Th_out: Number(s.Th_out.toFixed(1)),
      Tc_out: Number(s.Tc_out.toFixed(1)),
      isLive: false,
    }));

    if (results.isValid) {
      items.push({
        name: 'Current Live Run',
        shortName: 'Current Live',
        fullName: 'Current Live Run',
        Q_kW: Number(results.Q_kW.toFixed(1)),
        effectiveness_pct: Number(results.effectiveness_pct.toFixed(1)),
        Th_out: Number(results.Th_out.toFixed(1)),
        Tc_out: Number(results.Tc_out.toFixed(1)),
        isLive: true,
      });
    }
    return items;
  }, [savedScenarios, results]);

  if (!results.isValid) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Resolve input validation errors to render scientific temperature profiles and sensitivity charts.
        </p>
      </div>
    );
  }

  const renderAxialProfileCard = () => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
            Countercurrent Axial Temperature Profile <MathInline latex="T(x/L)" />
          </h3>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
            <MathInline latex="x/L = 0" /> (Hot In) → <MathInline latex="x/L = 1" /> (Cold In)
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-3">
          Move the probe above or point to a sample to compare both bulk temperatures at the same position.
        </p>
      </div>

      <div className="h-[245px] w-full" data-testid="axial-profile-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={results.axialProfile}
            margin={{ top: 10, right: 20, left: 0, bottom: 12 }}
            onMouseMove={(state) => {
              if (!onProbeChange) return;
              const raw = state?.activeLabel;
              if (raw !== undefined && raw !== null) {
                const n = Number(raw);
                if (Number.isFinite(n)) onProbeChange(n);
              }
            }}
            onMouseLeave={() => onProbeChange?.(null)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
            <XAxis
              dataKey="normalizedPosition"
              type="number"
              domain={[0, 1]}
              tickCount={6}
              tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
              axisLine={{ stroke: 'var(--chart-axis-line)' }}
              label={{
                value: 'Dimensionless Axial Position (x / L)',
                position: 'insideBottom',
                offset: -6,
                fontSize: 11,
                fill: 'var(--chart-axis)',
              }}
            />
            <YAxis
              unit=" °C"
              tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
              axisLine={{ stroke: 'var(--chart-axis-line)' }}
              domain={[
                Math.max(0, Math.floor(inputs.Tc_in - 10)),
                Math.ceil(inputs.Th_in + 10),
              ]}
            />
            <Tooltip
              content={
                <EngineeringTooltip
                  labelFormatter={(val) =>
                    `Position x/L = ${Number(val).toFixed(2)} (A ≈ ${(Number(val) * inputs.A).toFixed(1)} m²)`
                  }
                  valueFormatter={(v) => `${Number(v).toFixed(2)} °C`}
                />
              }
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            {probePos !== null && (
              <ReferenceLine
                x={probePos}
                stroke="#F59E0B"
                strokeWidth={1.8}
                strokeDasharray="4 3"
              />
            )}
            <Line
              isAnimationActive={false}
              type="linear"
              dataKey="Th"
              name="Hot Stream Th(x) [→]"
              stroke="#DC2626"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: '#DC2626' }}
              activeDot={{ r: 5 }}
            />
            <Line
              isAnimationActive={false}
              type="linear"
              dataKey="Tc"
              name="Cold Stream Tc(x) [←]"
              stroke="#0284C7"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: '#0284C7' }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
        <span>
          Hot-End <MathInline latex="\Delta T_1" /> = {results.approachTempHotEnd.toFixed(2)} °C
        </span>
        <span>
          Cold-End <MathInline latex="\Delta T_2" /> = {results.approachTempColdEnd.toFixed(2)} °C
        </span>
        <span>
          <MathInline latex="\mathrm{LMTD}" /> = {results.LMTD.toFixed(2)} °C
        </span>
      </div>
    </div>
  );

  if (section === 'primary') {
    return renderAxialProfileCard();
  }

  return (
    <div className="space-y-5">
      {section === 'all' && renderAxialProfileCard()}

      {/* Inlet vs Outlet Terminal Temperatures */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Inlet vs. Outlet Temperatures (<MathInline latex="T_h, T_c" />)
          </h3>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
            <MathInline latex="\Delta T_{\max}" /> = {(inputs.Th_in - inputs.Tc_in).toFixed(1)} °C
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
          Terminal stream temperatures showing hot fluid cooling (−{results.deltaTh.toFixed(1)} °C)
          and cold fluid heating (+{results.deltaTc.toFixed(1)} °C).
        </p>

        <div className="h-[230px] w-full" data-testid="inlet-outlet-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={inletOutletBarData}
              margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              barGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: 'var(--chart-axis)', fontWeight: 500 }}
                axisLine={{ stroke: 'var(--chart-axis-line)' }}
              />
              <YAxis
                unit=" °C"
                tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                axisLine={{ stroke: 'var(--chart-axis-line)' }}
                domain={[0, Math.ceil(Math.max(inputs.Th_in, results.Tc_out) * 1.1)]}
              />
              <Tooltip
                content={
                  <EngineeringTooltip valueFormatter={(v) => `${Number(v).toFixed(2)} °C`} />
                }
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
              <Bar isAnimationActive={false} dataKey="Inlet" name="Inlet Temp (°C)" fill="var(--chart-axis)" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="Outlet" name="Outlet Temp (°C)" fill="#0D9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span>Hot Drop: {inputs.Th_in.toFixed(1)} → {results.Th_out.toFixed(1)} °C</span>
          <span>Cold Rise: {inputs.Tc_in.toFixed(1)} → {results.Tc_out.toFixed(1)} °C</span>
        </div>
      </div>

      {/* Parametric Engineering Sensitivity */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {sensitivityView === 'target-temp' ? (
                  <>
                    Engineering Sensitivity: Outlet Temperatures (<MathInline latex="T_{c,\mathrm{out}}, T_{h,\mathrm{out}}" />) vs. Target
                  </>
                ) : (
                  <>
                    Heat Duty (<MathInline latex="Q" />) &amp; Effectiveness (<MathInline latex="\varepsilon" />) Response
                  </>
                )}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Sweeps <strong className="text-slate-800 dark:text-slate-200">{PARAM_META[sensitivityParam].label}</strong> using the authoritative <MathInline latex="\varepsilon\text{–}\mathrm{NTU}" /> solver.
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start md:self-auto"
              role="group"
              aria-label="Select sensitivity chart view"
            >
              <button
                type="button"
                onClick={() => setSensitivityView('target-temp')}
                aria-pressed={sensitivityView === 'target-temp'}
                data-testid="sensitivity-view-target"
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  sensitivityView === 'target-temp'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Outlet Temp. vs. Target (°C)
              </button>
              <button
                type="button"
                onClick={() => setSensitivityView('duty-effectiveness')}
                aria-pressed={sensitivityView === 'duty-effectiveness'}
                data-testid="sensitivity-view-duty"
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  sensitivityView === 'duty-effectiveness'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Heat Duty Q &amp; ε
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Sweep independent variable:
            </span>
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
              role="group"
              aria-label="Select sensitivity parameter"
            >
              {(['A', 'U', 'mh', 'mc'] as SensitivityParam[]).map((param) => (
                <button
                  key={param}
                  type="button"
                  onClick={() => setSensitivityParam(param)}
                  aria-pressed={sensitivityParam === param}
                  data-testid={`sensitivity-param-${param}`}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    sensitivityParam === param
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {PARAM_META[param].shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-[270px] w-full" data-testid="sensitivity-chart">
          <ResponsiveContainer width="100%" height="100%">
            {sensitivityView === 'target-temp' ? (
              <LineChart
                data={sensitivityData}
                margin={{ top: 16, right: 24, left: 12, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="parameterValue"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                  label={{
                    value: `${PARAM_META[sensitivityParam].label} [${PARAM_META[sensitivityParam].unit}]`,
                    position: 'insideBottom',
                    offset: -6,
                    fontSize: 11,
                    fill: 'var(--chart-axis)',
                  }}
                />
                <YAxis
                  width={68}
                  domain={tempSensitivityDomain}
                  unit=" °C"
                  tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                  label={{
                    value: 'Outlet Temp. (°C)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: -2,
                    style: { textAnchor: 'middle' },
                    fontSize: 11,
                    fill: 'var(--chart-axis)',
                  }}
                />
                <Tooltip
                  content={
                    <EngineeringTooltip
                      labelFormatter={(val) =>
                        `${PARAM_META[sensitivityParam].shortLabel}: ${val} ${PARAM_META[sensitivityParam].unit}`
                      }
                      valueFormatter={(v) => `${Number(v).toFixed(2)} °C`}
                    />
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />

                {Number.isFinite(targetSpec.targetTemp_C) &&
                  targetSpec.targetTemp_C >= tempSensitivityDomain[0] &&
                  targetSpec.targetTemp_C <= tempSensitivityDomain[1] && (
                    <ReferenceLine
                      y={targetSpec.targetTemp_C}
                      stroke={activeEvaluation.status === 'unreachable' ? '#E11D48' : '#0D9488'}
                      strokeWidth={2}
                      strokeDasharray="6 3"
                      label={{
                        value: `Target = ${targetSpec.targetTemp_C.toFixed(1)} °C`,
                        position: 'insideTopRight',
                        fill: activeEvaluation.status === 'unreachable' ? '#FB7185' : '#14B8A6',
                        fontSize: 11,
                        fontWeight: 600,
                      }}
                    />
                  )}

                {sensitivityParam !== 'mh' &&
                  sensitivityParam !== 'mc' &&
                  activeEvaluation.thermodynamicLimit_C >= tempSensitivityDomain[0] &&
                  activeEvaluation.thermodynamicLimit_C <= tempSensitivityDomain[1] && (
                    <ReferenceLine
                      y={activeEvaluation.thermodynamicLimit_C}
                      stroke="var(--chart-axis)"
                      strokeWidth={1.25}
                      strokeDasharray="3 3"
                      label={{
                        value: `Thermo Limit ${activeEvaluation.thermodynamicLimit_C.toFixed(1)} °C`,
                        position: 'insideBottomRight',
                        fill: 'var(--chart-axis)',
                        fontSize: 10,
                      }}
                    />
                  )}

                <Line

                  isAnimationActive={false}
                  type="linear"
                  dataKey="Tc_out"
                  name="Cold Outlet Tc,out (°C)"
                  stroke="#0284C7"
                  strokeWidth={targetSpec.variable === 'Tc_out' ? 2.75 : 1.75}
                  dot={false}
                />
                <Line
                  isAnimationActive={false}
                  type="linear"
                  dataKey="Th_out"
                  name="Hot Outlet Th,out (°C)"
                  stroke="#DC2626"
                  strokeWidth={targetSpec.variable === 'Th_out' ? 2.75 : 1.75}
                  strokeDasharray={targetSpec.variable === 'Th_out' ? undefined : '5 3'}
                  dot={false}
                />

                {showRequiredAreaDot && activeEvaluation.requiredArea_m2 !== null && (
                  <ReferenceDot
                    x={Number(activeEvaluation.requiredArea_m2.toFixed(2))}
                    y={targetSpec.targetTemp_C}
                    r={5.5}
                    fill="#0D9488"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )}

                <ReferenceDot
                  x={currentParamValue}
                  y={Number(activeEvaluation.calculatedTemp_C.toFixed(2))}
                  r={6}
                  fill="#F59E0B"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </LineChart>
            ) : (
              <LineChart
                data={sensitivityData}
                margin={{ top: 12, right: 20, left: 12, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="parameterValue"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                  label={{
                    value: `${PARAM_META[sensitivityParam].label} [${PARAM_META[sensitivityParam].unit}]`,
                    position: 'insideBottom',
                    offset: -6,
                    fontSize: 11,
                    fill: 'var(--chart-axis)',
                  }}
                />
                <YAxis
                  yAxisId="left"
                  width={54}
                  tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                  label={{
                    value: 'Heat Duty Q (kW)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 4,
                    fontSize: 11,
                    fill: 'var(--chart-axis)',
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  width={50}
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: '#14B8A6' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                  label={{
                    value: 'Effectiveness ε (%)',
                    angle: 90,
                    position: 'insideRight',
                    offset: 4,
                    fontSize: 11,
                    fill: '#14B8A6',
                  }}
                />
                <Tooltip
                  content={
                    <EngineeringTooltip
                      labelFormatter={(val) =>
                        `${PARAM_META[sensitivityParam].shortLabel}: ${val} ${PARAM_META[sensitivityParam].unit}`
                      }
                    />
                  }
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Line
                  isAnimationActive={false}
                  yAxisId="left"
                  type="linear"
                  dataKey="Q_kW"
                  name="Heat Duty Q (kW)"
                  stroke="#EA580C"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  isAnimationActive={false}
                  yAxisId="right"
                  type="linear"
                  dataKey="effectiveness_pct"
                  name="Effectiveness ε (%)"
                  stroke="#14B8A6"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                />
                <ReferenceDot
                  yAxisId="left"
                  x={currentParamValue}
                  y={Number(results.Q_kW.toFixed(2))}
                  r={6}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          {sensitivityView === 'target-temp' ? (
            <>
              <span>
                Active point:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {sensitivityParam} = {currentParamValue} {PARAM_META[sensitivityParam].unit}
                </strong>{' '}
                →{' '}
                <strong className="font-mono text-sky-700 dark:text-sky-400">
                  {targetSpec.variable === 'Tc_out' ? 'Tc,out' : 'Th,out'} ={' '}
                  {activeEvaluation.calculatedTemp_C.toFixed(2)} °C
                </strong>
                {showRequiredAreaDot && activeEvaluation.requiredArea_m2 !== null && (
                  <>
                    {' · '}Required:{' '}
                    <strong className="font-mono text-teal-700 dark:text-teal-400">
                      Areq = {activeEvaluation.requiredArea_m2.toFixed(2)} m²
                    </strong>
                  </>
                )}
              </span>
              <span className="font-mono">
                {activeEvaluation.localAreaSensitivity_C_per_m2 !== null
                  ? `Local Slope |dT/dA| = ${activeEvaluation.localAreaSensitivity_C_per_m2.toFixed(2)} °C/m²`
                  : `Thermodynamic Limit = ${activeEvaluation.thermodynamicLimit_C.toFixed(1)} °C`}
              </span>
            </>
          ) : (
            <>
              <span>
                Active operating point:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {sensitivityParam} = {currentParamValue} {PARAM_META[sensitivityParam].unit}
                </strong>{' '}
                →{' '}
                <strong className="font-mono text-teal-700 dark:text-teal-400">
                  Q = {results.Q_kW.toFixed(2)} kW (ε = {results.effectiveness_pct.toFixed(1)}%)
                </strong>
              </span>
              <span className="font-mono">
                Thermodynamic Limit Qmax = {results.Qmax_kW.toFixed(1)} kW
              </span>
            </>
          )}
        </div>
      </div>

      {/* Multi-Scenario Comparison Workspace */}
      <div
        id="saved-runs-section"
        className="scroll-mt-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        data-testid="scenario-comparison-section"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Operating Scenario Comparison Table &amp; Chart
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Compare saved operating snapshots across Heat Duty (Q), Effectiveness (ε), NTU, and outlet temperatures.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customScenarioLabel}
              onChange={(e) => setCustomScenarioLabel(e.target.value)}
              placeholder="Optional custom label..."
              aria-label="Optional custom scenario label"
              maxLength={32}
              className="px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg w-44 focus-visible:outline-2 focus-visible:outline-teal-700"
            />
            <button
              type="button"
              onClick={() => {
                onSaveCurrentScenario(customScenarioLabel);
                setCustomScenarioLabel('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Labeled Run
            </button>
            {savedScenarios.length > 1 && (
              <button
                type="button"
                onClick={onClearScenarios}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Snapshots
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 min-w-0 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonChartData}
                margin={{ top: 10, right: 12, left: 0, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  interval={0}
                  tick={{ fontSize: 10, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                />
                <YAxis
                  unit=" kW"
                  tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                  axisLine={{ stroke: 'var(--chart-axis-line)' }}
                />
                <Tooltip
                  content={
                    <EngineeringTooltip
                      valueFormatter={(v, name) =>
                        name.includes('Heat') ? `${Number(v).toFixed(1)} kW` : `${Number(v).toFixed(1)}%`
                      }
                    />
                  }
                />
                <Bar isAnimationActive={false} dataKey="Q_kW" name="Heat Transfer Rate (kW)" radius={[4, 4, 0, 0]}>
                  {comparisonChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.isLive ? '#0D9488' : 'var(--chart-axis)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div
            className="lg:col-span-7 min-w-0 overflow-x-auto rounded-lg"
            role="region"
            aria-label="Heat Exchanger Scenario Comparison Table"
            tabIndex={0}
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                  <th className="py-2 pr-3 whitespace-nowrap">Scenario</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">A (m²)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">mh / mc</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">NTU</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">ε (%)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Q (kW)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Th,out / Tc,out</th>
                  <th className="py-2 px-2 text-center whitespace-nowrap">Target</th>
                  <th className="py-2 pl-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                {savedScenarios.map((scenario) => {
                  const evalItem = scenarioStatusMap.get(scenario.id);
                  const badgeClass =
                    evalItem?.status === 'achieved'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : evalItem?.status === 'unreachable'
                        ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
                  return (
                    <tr key={scenario.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 pr-3 font-sans font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {scenario.label}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {scenario.inputs.A.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {scenario.inputs.mh.toFixed(1)} / {scenario.inputs.mc.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {scenario.NTU.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {scenario.effectiveness_pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {scenario.Q_kW.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {scenario.Th_out.toFixed(1)} / {scenario.Tc_out.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-center font-sans whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold border rounded ${badgeClass}`}
                        >
                          {evalItem?.statusShortLabel ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-sans">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onLoadScenario(scenario.inputs)}
                            className="text-teal-700 dark:text-teal-400 hover:underline font-semibold cursor-pointer"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveScenario(scenario.id)}
                            aria-label={`Remove ${scenario.label}`}
                            className="text-slate-500 dark:text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {(() => {
                  const liveEvalItem = scenarioStatusMap.get('__live__');
                  const liveBadgeClass =
                    liveEvalItem?.status === 'achieved'
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                      : liveEvalItem?.status === 'unreachable'
                        ? 'bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                        : 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800';
                  return (
                    <tr className="bg-teal-50/60 dark:bg-teal-950/35 font-semibold text-teal-950 dark:text-teal-100">
                      <td className="py-2.5 pr-3 font-sans font-semibold text-teal-900 dark:text-teal-300">
                        Current Live Run
                      </td>
                      <td className="py-2.5 px-2 text-right">{inputs.A.toFixed(1)}</td>
                      <td className="py-2.5 px-2 text-right">
                        {inputs.mh.toFixed(1)} / {inputs.mc.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right">{results.NTU.toFixed(2)}</td>
                      <td className="py-2.5 px-2 text-right">
                        {results.effectiveness_pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right text-teal-800 dark:text-teal-300">
                        {results.Q_kW.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {results.Th_out.toFixed(1)} / {results.Tc_out.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-center font-sans whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold border rounded ${liveBadgeClass}`}
                        >
                          {liveEvalItem?.statusShortLabel ?? '—'}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-sans text-xs text-teal-700 dark:text-teal-400">
                        Active
                      </td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>

        <div
          className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-950/60 border rounded-lg px-3.5 py-2.5"
          data-testid="scenario-tradeoff-summary"
        >
          <span className="font-semibold text-slate-900 dark:text-white">Comparison Trade-Off: </span>
          {scenarioComparison.summaryText}
        </div>
      </div>
    </div>
  );
}
