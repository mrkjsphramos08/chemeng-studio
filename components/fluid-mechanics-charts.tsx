'use client';

import React, { useMemo, useState } from 'react';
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
  ReferenceArea,
  Cell,
} from 'recharts';
import {
  FluidMechanicsInputs,
  FluidMechanicsResults,
  generateFlowSweepSeries,
  generateMoodySeries,
} from '@/lib/fluid-mechanics';
import {
  FluidDesignConstraints,
  FluidDesignEvaluation,
  ScenarioConstraintBadgeStatus,
  evaluateFluidScenarioComparisons,
  generateDiameterSensitivitySeries,
} from '@/lib/fluid-mechanics-experiment';
import { LabChartCard, MathInline } from '@/components/lab-shared';
import { truncateScenarioTickLabel } from '@/lib/navigation';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';

export interface SavedFluidScenario {
  id: string;
  label: string;
  inputs: FluidMechanicsInputs;
  velocity_m_s: number;
  reynoldsNumber: number;
  flowRegime: string;
  darcyFrictionFactor: number;
  frictionalPressureLoss_kPa: number;
  requiredPumpHead_m: number;
  shaftPower_kW: number;
}

interface FluidChartsProps {
  inputs: FluidMechanicsInputs;
  results: FluidMechanicsResults;
  constraints: FluidDesignConstraints;
  evaluation: FluidDesignEvaluation;
  savedScenarios: SavedFluidScenario[];
  onSaveCurrentScenario: (customLabel?: string) => void;
  onRemoveScenario: (id: string) => void;
  onLoadScenario: (inputs: FluidMechanicsInputs) => void;
  onClearScenarios: () => void;
}

function getScenarioBadgeClass(status: ScenarioConstraintBadgeStatus): string {
  switch (status) {
    case 'meets_all':
      return 'bg-emerald-50 text-emerald-900 border-emerald-200';
    case 'exceeds_pressure':
    case 'exceeds_velocity':
    case 'exceeds_multiple':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function FluidMechanicsCharts({
  inputs,
  results,
  constraints,
  evaluation,
  savedScenarios,
  onSaveCurrentScenario,
  onRemoveScenario,
  onLoadScenario,
  onClearScenarios,
}: FluidChartsProps) {
  const [customScenarioLabel, setCustomScenarioLabel] = useState('');
  const [diameterChartMode, setDiameterChartMode] = useState<'pressure' | 'velocity'>(
    'pressure'
  );

  const flowSweepData = useMemo(
    () => generateFlowSweepSeries(inputs, 25),
    [inputs]
  );

  const moodyData = useMemo(
    () => generateMoodySeries(results.relativeRoughness),
    [results.relativeRoughness]
  );

  const diameterSensitivity = useMemo(
    () => generateDiameterSensitivitySeries(inputs, constraints, evaluation, 34),
    [inputs, constraints, evaluation]
  );

  const scenarioComparison = useMemo(
    () =>
      evaluateFluidScenarioComparisons(
        savedScenarios,
        inputs,
        results,
        constraints
      ),
    [savedScenarios, inputs, results, constraints]
  );

  const comparisonChartData = useMemo(() => {
    return scenarioComparison.rows.map((row) => ({
      name: row.label,
      shortName: row.isLive
        ? 'Current Live'
        : truncateScenarioTickLabel(row.label, 16),
      fullName: row.label,
      deltaP_kPa: Number(row.frictionalPressureLoss_kPa.toFixed(2)),
      head_m: Number(row.requiredPumpHead_m.toFixed(2)),
      isLive: row.isLive,
      meetsAll: row.meetsAllConstraints,
    }));
  }, [scenarioComparison]);

  if (!results.isValid) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
        <p className="text-sm font-medium text-slate-700">
          Resolve input validation errors to render fluid hydraulic profiles and Moody friction curves.
        </p>
      </div>
    );
  }

  const maxFlowSweep =
    flowSweepData.length > 0
      ? flowSweepData[flowSweepData.length - 1].flowRate_L_s
      : Math.max(25, inputs.flowRate_L_s);

  const dMinFeasible = evaluation.minimumFeasible.minFeasibleDiameter_m;
  const dMinRes = evaluation.minimumFeasible.minFeasibleResults;
  const showDMinDot =
    dMinFeasible !== null &&
    dMinRes !== null &&
    dMinFeasible >= diameterSensitivity.domainMin_m - 1e-5 &&
    dMinFeasible <= diameterSensitivity.domainMax_m + 1e-5;

  const isPressureMode = diameterChartMode === 'pressure';
  const formattedMaxDp =
    constraints.maxFrictionalPressureLoss_kPa < 1
      ? constraints.maxFrictionalPressureLoss_kPa.toFixed(2)
      : constraints.maxFrictionalPressureLoss_kPa.toFixed(1);

  return (
    <div className="space-y-6">
      {/* Row 0: Target-Aware Pipe Diameter Sensitivity Chart */}
      <LabChartCard
        title="Pipe Diameter ($D$) Hydraulic Sensitivity vs. Design Limits"
        subtitle={
          isPressureMode
            ? `Frictional pressure loss $\\Delta P_{\\mathrm{f}}$ drops steeply with pipe diameter ($\\sim D^{-5}$ in turbulent flow) at fixed $Q = ${inputs.flowRate_L_s.toFixed(1)}\\text{ L/s}$. Dashed line marks active limit $\\Delta P_{\\mathrm{f,max}} = ${formattedMaxDp}\\text{ kPa}$.`
            : `Average fluid velocity $v = 4Q/(\\pi D^2)$ decreases inversely with $D^2$ at fixed $Q = ${inputs.flowRate_L_s.toFixed(1)}\\text{ L/s}$. Dashed line marks active limit $v_{\\max} = ${constraints.maxVelocity_m_s.toFixed(2)}\\text{ m/s}$.`
        }
        rightMeta={
          dMinFeasible !== null
            ? `Min. Feasible $D$ = ${dMinFeasible.toFixed(4)} m`
            : 'No Feasible $D$ in Modeled Range'
        }
        footer={
          <>
            <span>
              Red dot: Active <MathInline latex="D" /> = {inputs.diameter_m.toFixed(3)} m (
              {results.frictionalPressureLoss_kPa.toFixed(2)} kPa,{' '}
              {results.velocity_m_s.toFixed(2)} m/s)
            </span>
            <span>
              {showDMinDot && dMinFeasible !== null
                ? `Teal dot: Min. Feasible D = ${dMinFeasible.toFixed(4)} m (${(
                    dMinFeasible * 1000
                  ).toFixed(1)} mm)`
                : `Modeled range: ${(
                    evaluation.minimumFeasible.searchBounds.minDiameter_m * 1000
                  ).toFixed(0)}–${(
                    evaluation.minimumFeasible.searchBounds.maxDiameter_m * 1000
                  ).toFixed(0)} mm`}
              {diameterSensitivity.hasTransitionalPoints
                ? ' · Includes Transitional band (2,100–4,000)'
                : ''}
            </span>
          </>
        }
      >
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
            role="group"
            aria-label="Select pipe diameter sensitivity chart variable"
          >
            <button
              type="button"
              onClick={() => setDiameterChartMode('pressure')}
              aria-pressed={isPressureMode}
              data-testid="diameter-chart-mode-dp"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                isPressureMode
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Frictional ΔP vs. Diameter
            </button>
            <button
              type="button"
              onClick={() => setDiameterChartMode('velocity')}
              aria-pressed={!isPressureMode}
              data-testid="diameter-chart-mode-velocity"
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                !isPressureMode
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fluid Velocity vs. Diameter
            </button>
          </div>
          <span className="text-[11px] font-mono text-slate-600 tabular-nums">
            H = {results.requiredPumpHead_m.toFixed(2)} m · Ps ={' '}
            {results.shaftPower_kW.toFixed(2)} kW
          </span>
        </div>

        {diameterSensitivity.points.length === 0 ? (
          <div
            className="h-[240px] flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-600 px-4 text-center"
            data-testid="diameter-sensitivity-chart"
          >
            Set volumetric flow rate Q &gt; 0 L/s to evaluate pipe diameter sensitivity against hydraulic limits.
          </div>
        ) : (
          <div className="h-[260px] w-full" data-testid="diameter-sensitivity-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={diameterSensitivity.points}
                margin={{ top: 14, right: 20, left: 6, bottom: 14 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="diameter_m"
                  type="number"
                  domain={[
                    diameterSensitivity.domainMin_m,
                    diameterSensitivity.domainMax_m,
                  ]}
                  tickFormatter={(v) => `${Number(v).toFixed(2)}`}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value: 'Pipe Internal Diameter D (m)',
                    position: 'insideBottom',
                    offset: -8,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <YAxis
                  width={68}
                  tickFormatter={(v) =>
                    isPressureMode
                      ? `${Number(v) >= 100 ? Number(v).toFixed(0) : Number(v).toFixed(1)}`
                      : `${Number(v).toFixed(1)}`
                  }
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value: isPressureMode
                      ? 'Frictional ΔPf (kPa)'
                      : 'Fluid Velocity v (m/s)',
                    angle: -90,
                    position: 'insideLeft',
                    offset: 10,
                    fontSize: 11,
                    fill: '#475569',
                    style: { textAnchor: 'middle' },
                  }}
                />
                <Tooltip
                  labelFormatter={(val) =>
                    `Diameter D = ${Number(val).toFixed(4)} m (${(
                      Number(val) * 1000
                    ).toFixed(1)} mm)`
                  }
                  formatter={(value, name) => [
                    isPressureMode
                      ? `${Number(value ?? 0).toFixed(2)} kPa`
                      : `${Number(value ?? 0).toFixed(3)} m/s`,
                    String(name),
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />

                {/* Active Allowable Constraint Line */}
                <ReferenceLine
                  y={
                    isPressureMode
                      ? constraints.maxFrictionalPressureLoss_kPa
                      : constraints.maxVelocity_m_s
                  }
                  stroke="#D97706"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  ifOverflow="extendDomain"
                  label={{
                    value: isPressureMode
                      ? `Max ΔPf (${formattedMaxDp} kPa)`
                      : `Max v (${constraints.maxVelocity_m_s.toFixed(2)} m/s)`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: '#B45309',
                  }}
                />

                {/* Minimum Feasible Diameter Vertical Reference */}
                {showDMinDot && dMinFeasible !== null && (
                  <ReferenceLine
                    x={Number(dMinFeasible.toFixed(5))}
                    stroke="#0D9488"
                    strokeDasharray="3 3"
                  />
                )}

                <Line
                  type="monotone"
                  dataKey={
                    isPressureMode ? 'frictionalPressureLoss_kPa' : 'velocity_m_s'
                  }
                  name={
                    isPressureMode
                      ? 'Frictional Pressure Loss ΔPf (kPa)'
                      : 'Average Velocity v (m/s)'
                  }
                  stroke={isPressureMode ? '#0F172A' : '#0284C7'}
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />

                {/* Minimum Feasible Diameter Marker */}
                {showDMinDot && dMinFeasible !== null && dMinRes !== null && (
                  <ReferenceDot
                    x={Number(dMinFeasible.toFixed(5))}
                    y={
                      isPressureMode
                        ? Number(dMinRes.frictionalPressureLoss_kPa.toFixed(3))
                        : Number(dMinRes.velocity_m_s.toFixed(4))
                    }
                    r={6}
                    fill="#0D9488"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                )}

                {/* Active Operating Point Marker */}
                {inputs.diameter_m >= diameterSensitivity.domainMin_m - 1e-5 &&
                  inputs.diameter_m <= diameterSensitivity.domainMax_m + 1e-5 && (
                    <ReferenceDot
                      x={Number(inputs.diameter_m.toFixed(5))}
                      y={
                        isPressureMode
                          ? Number(results.frictionalPressureLoss_kPa.toFixed(3))
                          : Number(results.velocity_m_s.toFixed(4))
                      }
                      r={6}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </LabChartCard>

      {/* Row 1: Pressure Loss vs Flow Rate & Reynolds Number vs Flow Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Chart 1: Frictional Pressure Loss vs Volumetric Flow Rate */}
        <LabChartCard
          className="lg:col-span-6"
          title="Frictional Pressure Loss vs. Flow Rate"
          subtitle="$\Delta P_{\mathrm{f}} = \rho g(h_f + h_m)$ grows roughly quadratically with volumetric flow rate $Q$ while geometry and fluid properties stay fixed."
          rightMeta={`Active $\\Delta P_{\\mathrm{f}}$ = ${results.frictionalPressureLoss_kPa.toFixed(2)} kPa`}
          footer={
            <>
              <span>Major Loss hf: {results.majorHeadLoss_m.toFixed(2)} m</span>
              <span>Minor Loss hm: {results.minorHeadLoss_m.toFixed(2)} m</span>
            </>
          }
        >
          <div className="h-[250px] w-full" data-testid="pressure-loss-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={flowSweepData}
                margin={{ top: 12, right: 18, left: 4, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="flowRate_L_s"
                  type="number"
                  domain={[0, maxFlowSweep]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value: 'Volumetric Flow Rate Q (L/s)',
                    position: 'insideBottom',
                    offset: -6,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <YAxis
                  unit=" kPa"
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip
                  labelFormatter={(val) => `Flow Rate Q = ${Number(val).toFixed(2)} L/s`}
                  formatter={(value) => [
                    `${Number(value ?? 0).toFixed(2)} kPa`,
                    'Frictional ΔP',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="frictionalPressureLoss_kPa"
                  name="Frictional ΔP (kPa)"
                  stroke="#0F172A"
                  strokeWidth={2.5}
                  dot={false}
                />
                <ReferenceDot
                  x={Number(inputs.flowRate_L_s.toFixed(3))}
                  y={Number(results.frictionalPressureLoss_kPa.toFixed(3))}
                  r={6}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </LabChartCard>

        {/* Chart 2: Reynolds Number vs Volumetric Flow Rate */}
        <LabChartCard
          className="lg:col-span-6"
          title="Reynolds Number vs. Flow Rate"
          subtitle="$\mathrm{Re} = \frac{\rho v D}{\mu}$ scales linearly with $Q$. Shaded band marks transitional uncertainty ($2,100 \le \mathrm{Re} \le 4,000$)."
          rightMeta={`Active $\\mathrm{Re}$ = ${Math.round(results.reynoldsNumber).toLocaleString()}`}
          footer={
            <>
              <span>Laminar &lt; 2,100 · Turbulent &gt; 4,000</span>
              <span>Active Regime: {results.flowRegime}</span>
            </>
          }
        >
          <div className="h-[250px] w-full" data-testid="reynolds-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={flowSweepData}
                margin={{ top: 12, right: 18, left: 6, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="flowRate_L_s"
                  type="number"
                  domain={[0, maxFlowSweep]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value: 'Volumetric Flow Rate Q (L/s)',
                    position: 'insideBottom',
                    offset: -6,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <YAxis
                  tickFormatter={(v) =>
                    Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(0)}k` : `${v}`
                  }
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip
                  labelFormatter={(val) => `Flow Rate Q = ${Number(val).toFixed(2)} L/s`}
                  formatter={(value) => [
                    Math.round(Number(value ?? 0)).toLocaleString(),
                    'Reynolds Number (Re)',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceArea
                  y1={2100}
                  y2={4000}
                  fill="#F59E0B"
                  fillOpacity={0.18}
                  ifOverflow="hidden"
                />
                <ReferenceLine
                  y={2100}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                />
                <ReferenceLine
                  y={4000}
                  stroke="#B45309"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="reynoldsNumber"
                  name="Reynolds Number (Re)"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={false}
                />
                <ReferenceDot
                  x={Number(inputs.flowRate_L_s.toFixed(3))}
                  y={Number(results.reynoldsNumber.toFixed(1))}
                  r={6}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </LabChartCard>
      </div>

      {/* Row 2: Moody-Style Diagram (f_D vs Re) & Required Pump Head vs Flow Rate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Chart 3: Moody-Style Darcy Friction Factor vs Reynolds Number */}
        <LabChartCard
          className="lg:col-span-7"
          title="Moody-Style Diagram: Darcy Friction Factor ($f_D$) vs. $\mathrm{Re}$"
          subtitle="Log-log chart showing Hagen–Poiseuille laminar flow ($f_D = 64/\mathrm{Re}$) and Colebrook–White turbulent friction at your $\varepsilon/D$ vs. smooth pipe. Transitional band [$2,100\text{–}4,000$] is shaded."
          rightMeta={`$\\varepsilon/D$ = ${results.relativeRoughness.toExponential(2)}`}
          footer={
            <>
              <span>
                Darcy <MathInline latex="f_D" /> ={' '}
                {results.flowRegime === 'Zero Flow'
                  ? '—'
                  : results.darcyFrictionFactor.toFixed(5)}
              </span>
              <span>
                Fanning <MathInline latex="f_F = f_D/4" /> ={' '}
                {results.flowRegime === 'Zero Flow'
                  ? '—'
                  : results.fanningFrictionFactor.toFixed(5)}
              </span>
            </>
          }
        >
          <div className="h-[270px] w-full" data-testid="moody-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={moodyData}
                margin={{ top: 12, right: 20, left: 4, bottom: 14 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="reynoldsNumber"
                  type="number"
                  scale="log"
                  domain={[300, 10000000]}
                  ticks={[300, 1000, 2100, 4000, 10000, 100000, 1000000, 10000000]}
                  tickFormatter={(v) =>
                    Number(v) >= 1000000
                      ? `${Number(v) / 1000000}M`
                      : Number(v) >= 1000
                      ? `${Number(v) / 1000}k`
                      : `${v}`
                  }
                  tick={{ fontSize: 10, fill: '#475569' }}
                  label={{
                    value: 'Reynolds Number Re (Log Scale)',
                    position: 'insideBottom',
                    offset: -8,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <YAxis
                  scale="log"
                  domain={[0.008, 0.25]}
                  ticks={[0.01, 0.02, 0.04, 0.06, 0.1, 0.2]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip
                  labelFormatter={(val) => `Re = ${Math.round(Number(val)).toLocaleString()}`}
                  formatter={(value, name) => [
                    value === null || value === undefined
                      ? '—'
                      : Number(value).toFixed(5),
                    String(name),
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <ReferenceArea
                  x1={2100}
                  x2={4000}
                  fill="#F59E0B"
                  fillOpacity={0.18}
                />
                <Line
                  type="monotone"
                  dataKey="laminarFriction"
                  name="Laminar (64 / Re)"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="turbulentCurrentRoughness"
                  name={`Turbulent (ε/D = ${results.relativeRoughness.toFixed(5)})`}
                  stroke="#0F172A"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="turbulentSmoothPipe"
                  name="Smooth Pipe Limit (ε/D = 0)"
                  stroke="#0D9488"
                  strokeWidth={1.8}
                  strokeDasharray="5 3"
                  dot={false}
                  connectNulls={false}
                />
                {results.reynoldsNumber >= 300 &&
                  results.reynoldsNumber <= 10000000 &&
                  results.darcyFrictionFactor >= 0.008 &&
                  results.darcyFrictionFactor <= 0.25 && (
                    <ReferenceDot
                      x={Number(results.reynoldsNumber.toFixed(1))}
                      y={Number(results.darcyFrictionFactor.toFixed(5))}
                      r={6}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </LabChartCard>

        {/* Chart 4: Required Pump Head vs Flow Rate */}
        <LabChartCard
          className="lg:col-span-5"
          title="Required Pump Head ($H$) vs. Flow Rate"
          subtitle="Static lift plus flow-dependent friction losses ($H = \Delta z + h_f + h_m$)."
          rightMeta={`Active $H$ = ${results.requiredPumpHead_m.toFixed(2)} m`}
          footer={
            <>
              <span>
                Static Elevation <MathInline latex="\Delta z" />: {inputs.elevationDiff_m.toFixed(1)} m
              </span>
              <span>
                Shaft Power <MathInline latex="P_s" />: {results.shaftPower_kW.toFixed(2)} kW
              </span>
            </>
          }
        >
          <div className="h-[270px] w-full" data-testid="pump-head-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={flowSweepData}
                margin={{ top: 12, right: 16, left: 2, bottom: 14 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="flowRate_L_s"
                  type="number"
                  domain={[0, maxFlowSweep]}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  label={{
                    value: 'Volumetric Flow Rate Q (L/s)',
                    position: 'insideBottom',
                    offset: -8,
                    fontSize: 11,
                    fill: '#475569',
                  }}
                />
                <YAxis
                  unit=" m"
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <Tooltip
                  labelFormatter={(val) => `Flow Rate Q = ${Number(val).toFixed(2)} L/s`}
                  formatter={(value, name) => [`${Number(value ?? 0).toFixed(2)} m`, String(name)]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Line
                  type="monotone"
                  dataKey="requiredPumpHead_m"
                  name="Required Pump Head H (m)"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="majorHeadLoss_m"
                  name="Major Loss hf (m)"
                  stroke="#334155"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="minorHeadLoss_m"
                  name="Minor Loss hm (m)"
                  stroke="#0284C7"
                  strokeWidth={1.5}
                  strokeDasharray="2 3"
                  dot={false}
                />
                <ReferenceDot
                  x={Number(inputs.flowRate_L_s.toFixed(3))}
                  y={Number(results.requiredPumpHead_m.toFixed(3))}
                  r={6}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </LabChartCard>
      </div>

      {/* Row 3: Operating Scenario Comparison Workspace */}
      <div
        className="bg-white border border-slate-200 rounded-xl p-5"
        data-testid="fluid-scenario-comparison"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Operating Scenario Comparison Table &amp; Chart
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Compare saved piping designs against the{' '}
              <strong className="text-slate-800">currently active</strong> limits (ΔP<sub>f</sub> ≤{' '}
              {formattedMaxDp} kPa, v ≤{' '}
              {constraints.maxVelocity_m_s.toFixed(2)} m/s).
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
              className="px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-300 rounded-lg w-44 focus-visible:outline-2 focus-visible:outline-teal-700"
            />
            <button
              type="button"
              onClick={() => {
                onSaveCurrentScenario(customScenarioLabel);
                setCustomScenarioLabel('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Labeled Run
            </button>
            {savedScenarios.length > 1 && (
              <button
                type="button"
                onClick={onClearScenarios}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Snapshots
              </button>
            )}
          </div>
        </div>

        <div className="space-y-5">
          {/* Full-Width Comparison Data Table (ensures Status & Actions stay visible without desktop clipping) */}
          <div
            className="min-w-0 overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-teal-700"
            role="region"
            aria-label="Fluid Mechanics Scenario Comparison Table"
            tabIndex={0}
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2 pr-3 whitespace-nowrap">Scenario</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Q (L/s)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">D (m)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">v (m/s)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">ΔP<sub>f</sub> (kPa)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">H (m)</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">P<sub>s</sub> (kW)</th>
                  <th className="py-2 px-2 text-left whitespace-nowrap">Status</th>
                  <th className="py-2 pl-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {scenarioComparison.rows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isLive
                        ? 'bg-teal-50/60 font-semibold text-teal-950'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td
                      className={`py-2.5 pr-3 font-sans whitespace-nowrap ${
                        row.isLive
                          ? 'font-semibold text-teal-900'
                          : 'font-medium text-slate-900'
                      }`}
                    >
                      {row.label}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                      {row.inputs.flowRate_L_s.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                      {row.inputs.diameter_m.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                      {row.velocity_m_s.toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-semibold whitespace-nowrap ${
                        row.isLive ? 'text-teal-800' : 'text-slate-900'
                      }`}
                    >
                      {row.frictionalPressureLoss_kPa.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                      {row.requiredPumpHead_m.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                      {row.shaftPower_kW.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-left font-sans whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded ${getScenarioBadgeClass(
                          row.status
                        )}`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right font-sans whitespace-nowrap">
                      {row.isLive ? (
                        <span className="text-xs text-teal-700">Active</span>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onLoadScenario(row.inputs)}
                            className="text-teal-800 hover:text-teal-950 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveScenario(row.id)}
                            aria-label={`Remove ${row.label}`}
                            className="text-slate-500 hover:text-rose-700 p-1 rounded focus-visible:outline-2 focus-visible:outline-teal-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Full-Width Bar Chart Comparison with Allowable Limit Line */}
          <div className="min-w-0 h-[195px] w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonChartData}
                margin={{ top: 12, right: 16, left: 4, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <YAxis unit=" kPa" width={58} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  labelFormatter={(label, payload) =>
                    payload?.[0]?.payload?.fullName ?? String(label)
                  }
                  formatter={(value) => [
                    `${Number(value ?? 0).toFixed(2)} kPa`,
                    'Frictional ΔP',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={constraints.maxFrictionalPressureLoss_kPa}
                  stroke="#D97706"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  ifOverflow="extendDomain"
                  label={{
                    value: `Max ΔPf (${formattedMaxDp} kPa)`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: '#B45309',
                  }}
                />
                <Bar
                  dataKey="deltaP_kPa"
                  name="Frictional ΔP (kPa)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={64}
                  isAnimationActive={false}
                >
                  {comparisonChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={
                        entry.isLive
                          ? '#0D9488'
                          : entry.meetsAll
                            ? '#059669'
                            : '#475569'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Compact Trade-Off Summary Strip */}
        <div
          className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700"
          data-testid="fluid-scenario-tradeoff-summary"
        >
          <span>
            <strong className="text-slate-900 font-mono tabular-nums">
              {scenarioComparison.passingCount} / {scenarioComparison.totalCompared}
            </strong>{' '}
            compared runs satisfy active limits
          </span>

          {scenarioComparison.smallestPassingDiameterRow ? (
            <span>
              Smallest passing pipe:{' '}
              <strong className="text-slate-900">
                {scenarioComparison.smallestPassingDiameterRow.label}
              </strong>{' '}
              <span className="font-mono tabular-nums">
                (D = {scenarioComparison.smallestPassingDiameterRow.inputs.diameter_m.toFixed(3)} m)
              </span>
            </span>
          ) : (
            <span className="text-amber-800">
              No compared scenario satisfies both active limits
            </span>
          )}

          {(scenarioComparison.lowestPowerPassingRow ??
            scenarioComparison.lowestPowerOverallRow) && (
            <span>
              Lowest modeled shaft power
              {scenarioComparison.lowestPowerPassingRow ? ' (passing)' : ''}:{' '}
              <strong className="text-slate-900">
                {
                  (
                    scenarioComparison.lowestPowerPassingRow ??
                    scenarioComparison.lowestPowerOverallRow
                  )!.label
                }
              </strong>{' '}
              <span className="font-mono tabular-nums">
                (P<sub>s</sub> ={' '}
                {(
                  scenarioComparison.lowestPowerPassingRow ??
                  scenarioComparison.lowestPowerOverallRow
                )!.shaftPower_kW.toFixed(2)}{' '}
                kW)
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
