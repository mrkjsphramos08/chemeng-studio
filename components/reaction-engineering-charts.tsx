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
  Cell,
} from 'recharts';
import {
  ReactionEngineeringInputs,
  ReactionEngineeringResults,
  ReactorType,
  generateBatchTimeSeries,
  generatePfrVolumeSeries,
  generateResidenceTimeComparisonSeries,
  generateTargetConversionSizingSeries,
} from '@/lib/reaction-engineering';
import { LabChartCard, MathInline } from '@/components/lab-shared';
import { EngineeringTooltip } from '@/components/lab-shared/viz';
import { truncateScenarioTickLabel } from '@/lib/navigation';
import { Info, Plus, RotateCcw, Trash2 } from 'lucide-react';

export interface SavedReactionScenario {
  id: string;
  label: string;
  inputs: ReactionEngineeringInputs;
  reactorType: ReactorType;
  characteristicTime_s: number;
  conversion_pct: number;
  outletConcentration_mol_m3: number;
  reactionRate_mol_m3_s: number;
  requiredVolumeCSTR_m3: number | null;
  requiredVolumePFR_m3: number | null;
}

interface ReactionChartsProps {
  inputs: ReactionEngineeringInputs;
  results: ReactionEngineeringResults;
  savedScenarios: SavedReactionScenario[];
  onSaveCurrentScenario: (customLabel?: string) => void;
  onRemoveScenario: (id: string) => void;
  onLoadScenario: (inputs: ReactionEngineeringInputs) => void;
  onClearScenarios: () => void;
  section?: 'all' | 'primary' | 'analyze';
  activeAxialFrac?: number | null;
  onAxialProbeChange?: (frac: number | null) => void;
  batchCursorTime_s?: number;
}

export function ReactionEngineeringCharts({
  inputs,
  results,
  savedScenarios,
  onSaveCurrentScenario,
  onRemoveScenario,
  onLoadScenario,
  onClearScenarios,
  section = 'all',
  activeAxialFrac = null,
  onAxialProbeChange,
  batchCursorTime_s,
}: ReactionChartsProps) {
  const [customScenarioLabel, setCustomScenarioLabel] = useState('');

  const batchTimeSeries = useMemo(
    () => generateBatchTimeSeries(inputs, 41),
    [inputs]
  );

  const residenceTimeSeries = useMemo(
    () => generateResidenceTimeComparisonSeries(inputs, 41),
    [inputs]
  );

  const pfrVolumeSeries = useMemo(
    () => generatePfrVolumeSeries(inputs, 41),
    [inputs]
  );

  const targetSizingSeries = useMemo(
    () => generateTargetConversionSizingSeries(inputs),
    [inputs]
  );

  const reactorComparisonBars = useMemo(() => {
    if (!results.isValid) return [];
    const eqTime = results.equivalentCharacteristicTime_s;
    return [
      {
        reactor: `Batch (t=${eqTime.toFixed(1)}s)`,
        conversion_pct: Number(results.pfrAtBatchTime.conversion_pct.toFixed(2)),
        concentration_mol_m3: Number(
          results.pfrAtBatchTime.outletConcentration_mol_m3.toFixed(2)
        ),
        isSelected: inputs.reactorType === 'batch',
      },
      {
        reactor: `CSTR (τ=${eqTime.toFixed(1)}s)`,
        conversion_pct: Number(results.cstrAtBatchTime.conversion_pct.toFixed(2)),
        concentration_mol_m3: Number(
          results.cstrAtBatchTime.outletConcentration_mol_m3.toFixed(2)
        ),
        isSelected: inputs.reactorType === 'cstr',
      },
      {
        reactor: `PFR (τ=${eqTime.toFixed(1)}s)`,
        conversion_pct: Number(results.pfrAtBatchTime.conversion_pct.toFixed(2)),
        concentration_mol_m3: Number(
          results.pfrAtBatchTime.outletConcentration_mol_m3.toFixed(2)
        ),
        isSelected: inputs.reactorType === 'pfr',
      },
    ];
  }, [inputs.reactorType, results]);

  const savedComparisonBarData = useMemo(() => {
    const rows = savedScenarios.map((s) => ({
      name: s.label,
      shortName: truncateScenarioTickLabel(s.label, 16),
      fullName: s.label,
      conversion_pct: Number(s.conversion_pct.toFixed(2)),
      isLive: false,
    }));
    if (results.isValid) {
      rows.push({
        name: 'Current Live Run',
        shortName: 'Current Live',
        fullName: 'Current Live Run',
        conversion_pct: Number(results.activeReactor.conversion_pct.toFixed(2)),
        isLive: true,
      });
    }
    return rows;
  }, [savedScenarios, results]);

  if (!results.isValid) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Resolve kinetic or operating validation errors above to render reactor conversion curves and sizing charts.
        </p>
      </div>
    );
  }

  const active = results.activeReactor;
  const maxBatchTime =
    batchTimeSeries.length > 0 ? batchTimeSeries[batchTimeSeries.length - 1].time_s : 100;
  const maxTau =
    residenceTimeSeries.length > 0
      ? residenceTimeSeries[residenceTimeSeries.length - 1].tau_s
      : 100;

  const showPrimary = section === 'all' || section === 'primary';
  const showAnalyze = section === 'all' || section === 'analyze';

  const probedVolume_m3 =
    activeAxialFrac !== null && inputs.reactorVolume_m3 > 0
      ? activeAxialFrac * inputs.reactorVolume_m3
      : null;

  return (
    <div className="space-y-5">
      {/* PRIMARY STAGE CHARTS */}
      {showPrimary && (
        <>
          {/* BATCH-SPECIFIC CHARTS (1 & 2) */}
          {inputs.reactorType === 'batch' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Chart 1: Batch CA(t) vs Time */}
              <LabChartCard
                className="lg:col-span-6"
                title="Batch Reactor: Reactant Concentration $C_A(t)$ vs. Time"
                subtitle="Exponential first-order decay $C_A(t) = C_{A,0} e^{-kt}$ in a closed, isothermal, constant-density vessel."
                rightMeta={`$C_A(${inputs.batchTime_s.toFixed(1)}\\text{ s})$ = ${active.outletConcentration_mol_m3.toFixed(1)} mol/m³`}
                footer={
                  <>
                    <span>
                      Initial <MathInline latex="C_{A,0}" />:{' '}
                      {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
                    </span>
                    <span>
                      Rate <MathInline latex="k" />: {inputs.rateConstant_per_s.toFixed(4)} s⁻¹
                    </span>
                  </>
                }
              >
                <div className="h-[250px] w-full" data-testid="batch-concentration-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={batchTimeSeries}
                      margin={{ top: 12, right: 18, left: 4, bottom: 14 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, maxBatchTime]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Reaction Time t (s)',
                          position: 'insideBottom',
                          offset: -8,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={[0, inputs.initialConcentration_mol_m3]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'CA (mol/m³)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(val) => `Reaction Time t = ${Number(val).toFixed(1)} s`}
                            valueFormatter={(value) => `${Number(value).toFixed(2)} mol/m³`}
                          />
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                      {batchCursorTime_s !== undefined && batchCursorTime_s <= maxBatchTime && (
                        <ReferenceLine
                          x={Number(batchCursorTime_s.toFixed(2))}
                          stroke="#F59E0B"
                          strokeWidth={1.8}
                          strokeDasharray="4 3"
                        />
                      )}
                      <Line
                        isAnimationActive={false}
                        type="linear"
                        dataKey="concentration_mol_m3"
                        name="Concentration CA(t) (mol/m³)"
                        stroke="#0284C7"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      {inputs.batchTime_s <= maxBatchTime && (
                        <ReferenceDot
                          x={Number(inputs.batchTime_s.toFixed(3))}
                          y={Number(active.outletConcentration_mol_m3.toFixed(3))}
                          r={5.5}
                          fill="#DC2626"
                          stroke="var(--svg-surface)"
                          strokeWidth={2}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </LabChartCard>

              {/* Chart 2: Batch Conversion X(t) vs Time */}
              <LabChartCard
                className="lg:col-span-6"
                title="Batch Reactor: Conversion $X(t)$ vs. Time"
                subtitle="First-order batch conversion $X(t) = 1 - e^{-kt}$ rises steeply early and approaches $100\%$ asymptotically."
                rightMeta={`$X(${inputs.batchTime_s.toFixed(1)}\\text{ s})$ = ${active.conversion_pct.toFixed(2)}%`}
                footer={
                  <>
                    <span>
                      Target <MathInline latex="t_{\mathrm{req}}" /> ({inputs.targetConversion_pct}%):{' '}
                      {results.targetDesign.isTargetAchievable &&
                      results.targetDesign.requiredBatchTime_s !== null
                        ? `${results.targetDesign.requiredBatchTime_s.toFixed(1)} s`
                        : 'Unbounded'}
                    </span>
                    <span>Excludes turnaround time</span>
                  </>
                }
              >
                <div className="h-[250px] w-full" data-testid="batch-conversion-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={batchTimeSeries}
                      margin={{ top: 12, right: 18, left: 4, bottom: 14 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="time_s"
                        type="number"
                        domain={[0, maxBatchTime]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Reaction Time t (s)',
                          position: 'insideBottom',
                          offset: -8,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        unit="%"
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(val) => `Reaction Time t = ${Number(val).toFixed(1)} s`}
                            valueFormatter={(value) => `${Number(value).toFixed(2)} %`}
                          />
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                      {inputs.targetConversion_pct > 0 && inputs.targetConversion_pct < 100 && (
                        <ReferenceLine
                          y={inputs.targetConversion_pct}
                          stroke="#10B981"
                          strokeDasharray="4 4"
                          strokeWidth={1.3}
                        />
                      )}
                      {batchCursorTime_s !== undefined && batchCursorTime_s <= maxBatchTime && (
                        <ReferenceLine
                          x={Number(batchCursorTime_s.toFixed(2))}
                          stroke="#F59E0B"
                          strokeWidth={1.8}
                          strokeDasharray="4 3"
                        />
                      )}
                      <Line
                        isAnimationActive={false}
                        type="linear"
                        dataKey="conversion_pct"
                        name="Batch Conversion X(t) (%)"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      {inputs.batchTime_s <= maxBatchTime && (
                        <ReferenceDot
                          x={Number(inputs.batchTime_s.toFixed(3))}
                          y={Number(active.conversion_pct.toFixed(3))}
                          r={5.5}
                          fill="#DC2626"
                          stroke="var(--svg-surface)"
                          strokeWidth={2}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </LabChartCard>
            </div>
          )}

          {/* CONTINUOUS COMPARISON & SPATIAL PROFILE ROW */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Chart 3: Continuous Reactors — Conversion X vs Residence Time tau */}
            <LabChartCard
              className="lg:col-span-6"
              title="Continuous Reactors: Conversion $X$ vs. Residence Time $\tau$"
              subtitle="Compares Ideal PFR ($X = 1 - e^{-k\tau}$) against Ideal CSTR ($X = \frac{k\tau}{1 + k\tau}$) across space time $\tau = V/q$."
              rightMeta={
                results.residenceTime_s !== null
                  ? `$\\tau$ = ${results.residenceTime_s.toFixed(1)} s`
                  : `$t_{\\mathrm{eq}}$ = ${results.equivalentCharacteristicTime_s.toFixed(1)} s`
              }
              footer={
                <>
                  <span>
                    <MathInline latex="X_{\mathrm{PFR}}(\tau)" />:{' '}
                    {results.pfrAtBatchTime.conversion_pct.toFixed(2)}%
                  </span>
                  <span>
                    <MathInline latex="X_{\mathrm{CSTR}}(\tau)" />:{' '}
                    {results.cstrAtBatchTime.conversion_pct.toFixed(2)}%
                  </span>
                </>
              }
            >
              <div className="h-[255px] w-full" data-testid="residence-time-comparison-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={residenceTimeSeries}
                    margin={{ top: 12, right: 18, left: 4, bottom: 14 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis
                      dataKey="tau_s"
                      type="number"
                      domain={[0, maxTau]}
                      tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                      label={{
                        value: 'Continuous Residence Time τ = V/q (s)',
                        position: 'insideBottom',
                        offset: -8,
                        fontSize: 11,
                        fill: 'var(--chart-axis)',
                      }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      unit="%"
                      tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                    />
                    <Tooltip
                      content={
                        <EngineeringTooltip
                          labelFormatter={(val) => `Residence Time τ = ${Number(val).toFixed(1)} s`}
                          valueFormatter={(value) => `${Number(value).toFixed(2)} %`}
                        />
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    {inputs.targetConversion_pct > 0 && inputs.targetConversion_pct < 100 && (
                      <ReferenceLine
                        y={inputs.targetConversion_pct}
                        stroke="#10B981"
                        strokeDasharray="4 4"
                        strokeWidth={1.2}
                      />
                    )}
                    <Line
                      isAnimationActive={false}
                      type="linear"
                      dataKey="pfrConversion_pct"
                      name="Ideal PFR Conversion (%)"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      isAnimationActive={false}
                      type="linear"
                      dataKey="cstrConversion_pct"
                      name="Ideal CSTR Conversion (%)"
                      stroke="#6366F1"
                      strokeWidth={2.5}
                      strokeDasharray="5 3"
                      dot={false}
                    />
                    {inputs.reactorType !== 'batch' &&
                      results.residenceTime_s !== null &&
                      results.residenceTime_s <= maxTau && (
                        <ReferenceDot
                          x={Number(results.residenceTime_s.toFixed(3))}
                          y={Number(active.conversion_pct.toFixed(3))}
                          r={5.5}
                          fill="#DC2626"
                          stroke="var(--svg-surface)"
                          strokeWidth={2}
                        />
                      )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </LabChartCard>

            {/* Chart 4: PFR Axial Concentration CA(V) (linked bidirectionally with PFR schematic) */}
            {inputs.reactorType === 'pfr' ? (
              <LabChartCard
                className="lg:col-span-6"
                title="Plug Flow Reactor (PFR): Concentration $C_A(V)$ vs. Volume"
                subtitle="Spatial depletion profile $C_A(V) = C_{A,0} e^{-kV/q}$ synced with the tubular PFR schematic probe."
                rightMeta={`$C_{A,\\mathrm{out}}$ = ${active.outletConcentration_mol_m3.toFixed(1)} mol/m³`}
                footer={
                  <>
                    <span>
                      Inlet <MathInline latex="C_{A,0}" />:{' '}
                      {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
                    </span>
                    <span>
                      Total <MathInline latex="V" />: {inputs.reactorVolume_m3.toFixed(2)} m³
                    </span>
                  </>
                }
              >
                <div className="h-[255px] w-full" data-testid="pfr-volume-profile-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pfrVolumeSeries}
                      margin={{ top: 12, right: 18, left: 4, bottom: 14 }}
                      onMouseMove={(state) => {
                        if (!onAxialProbeChange || inputs.reactorVolume_m3 <= 0) return;
                        const labelNum = Number(state?.activeLabel);
                        if (Number.isFinite(labelNum)) {
                          onAxialProbeChange(
                            Math.min(1, Math.max(0, labelNum / inputs.reactorVolume_m3))
                          );
                        }
                      }}
                      onMouseLeave={() => onAxialProbeChange?.(null)}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="volume_m3"
                        type="number"
                        domain={[0, Math.max(inputs.reactorVolume_m3, 0.01)]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Axial Reactor Volume V (m³)',
                          position: 'insideBottom',
                          offset: -8,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={[0, inputs.initialConcentration_mol_m3]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'CA (mol/m³)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(val) =>
                              `Reactor Position V = ${Number(val).toFixed(3)} m³`
                            }
                            valueFormatter={(value) => `${Number(value).toFixed(2)} mol/m³`}
                          />
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                      {probedVolume_m3 !== null && (
                        <ReferenceLine
                          x={Number(probedVolume_m3.toFixed(4))}
                          stroke="#F59E0B"
                          strokeWidth={1.8}
                          strokeDasharray="4 3"
                        />
                      )}
                      <Line
                        isAnimationActive={false}
                        type="linear"
                        dataKey="concentration_mol_m3"
                        name="PFR Concentration CA(V) (mol/m³)"
                        stroke="#0284C7"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <ReferenceDot
                        x={Number(inputs.reactorVolume_m3.toFixed(4))}
                        y={Number(active.outletConcentration_mol_m3.toFixed(3))}
                        r={5.5}
                        fill="#DC2626"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </LabChartCard>
            ) : inputs.reactorType === 'cstr' ? (
              <div
                className="lg:col-span-6 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between"
                data-testid="cstr-uniform-mixing-note"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>Ideal CSTR Mixing Assumption · No Axial Concentration Profile</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Why Ideal CSTRs Have No Spatial Concentration Profile
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Unlike a Plug Flow Reactor where concentration drops continuously along reactor volume{' '}
                    <MathInline latex="C_A(V)" />, an Ideal CSTR assumes{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      instantaneous, complete mixing
                    </strong>
                    . As soon as feed <MathInline latex="C_{A,0}" /> enters the tank, it drops
                    immediately to the uniform outlet concentration{' '}
                    <span className="font-mono font-semibold text-emerald-800 dark:text-emerald-300">
                      <MathInline latex="C_A" /> = {active.outletConcentration_mol_m3.toFixed(2)} mol/m³
                    </span>{' '}
                    everywhere inside the vessel.
                  </p>
                  <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-1.5 text-xs font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                    <div>
                      Uniform Vessel &amp; Outlet <MathInline latex="C_A" /> ={' '}
                      {active.outletConcentration_mol_m3.toFixed(2)} mol/m³
                    </div>
                    <div>
                      Uniform Reaction Rate <MathInline latex="-r_A" /> ={' '}
                      {active.reactionRate_mol_m3_s.toFixed(3)} mol/(m³·s)
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      Design Balance: <MathInline latex="V = \frac{q(C_{A,0} - C_A)}{-r_A}" /> ={' '}
                      {inputs.reactorVolume_m3.toFixed(2)} m³
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  Switch to <strong className="text-slate-800 dark:text-slate-200">Ideal PFR</strong> to inspect the continuous spatial <MathInline latex="C_A(V)" /> profile.
                </div>
              </div>
            ) : (
              <LabChartCard
                className="lg:col-span-6"
                title="Reactor Performance Comparison at Equivalent Time"
                subtitle={`Compares Batch conversion at $t = ${results.equivalentCharacteristicTime_s.toFixed(1)}\\text{ s}$ against steady CSTR and PFR at $\\tau = ${results.equivalentCharacteristicTime_s.toFixed(1)}\\text{ s}$.`}
                rightMeta={`$k = ${inputs.rateConstant_per_s.toFixed(4)}\\text{ s}^{-1}$`}
                footer={
                  <>
                    <span>Batch t excludes turnaround</span>
                    <span>Continuous τ = V / q</span>
                  </>
                }
              >
                <div className="h-[255px] w-full" data-testid="reactor-performance-comparison-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={reactorComparisonBars}
                      margin={{ top: 12, right: 16, left: 0, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="reactor" interval={0} tick={{ fontSize: 10, fill: 'var(--chart-axis)' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            valueFormatter={(value) => `${Number(value).toFixed(2)} %`}
                          />
                        }
                      />
                      <Bar isAnimationActive={false} dataKey="conversion_pct" name="Conversion X (%)" radius={[4, 4, 0, 0]}>
                        {reactorComparisonBars.map((entry, idx) => (
                          <Cell
                            key={`rxn-bar-${idx}`}
                            fill={entry.isSelected ? '#10B981' : 'var(--chart-axis)'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </LabChartCard>
            )}
          </div>
        </>
      )}

      {/* ANALYZE STAGE CHARTS & SCENARIO COMPARISON */}
      {showAnalyze && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {inputs.reactorType !== 'batch' && (
              <LabChartCard
                className="lg:col-span-5"
                title="Reactor Performance Comparison ($t = \tau$)"
                subtitle={`Conversion at identical characteristic time (Batch $t = ${results.equivalentCharacteristicTime_s.toFixed(1)}\\text{ s}$ vs. continuous $\\tau = ${results.equivalentCharacteristicTime_s.toFixed(1)}\\text{ s}$).`}
                rightMeta={`$\\mathrm{Da}$ = ${active.damkohlerNumber.toFixed(2)}`}
                footer={
                  <>
                    <span>Batch t excludes turnaround</span>
                    <span>PFR = Batch at t = τ</span>
                  </>
                }
              >
                <div className="h-[255px] w-full" data-testid="reactor-performance-comparison-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={reactorComparisonBars}
                      margin={{ top: 12, right: 14, left: 0, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="reactor" interval={0} tick={{ fontSize: 10, fill: 'var(--chart-axis)' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            valueFormatter={(value) => `${Number(value).toFixed(2)} %`}
                          />
                        }
                      />
                      <Bar isAnimationActive={false} dataKey="conversion_pct" name="Conversion X (%)" radius={[4, 4, 0, 0]}>
                        {reactorComparisonBars.map((entry, idx) => (
                          <Cell
                            key={`rxn-bar-cont-${idx}`}
                            fill={entry.isSelected ? '#10B981' : 'var(--chart-axis)'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </LabChartCard>
            )}

            {/* Chart 6: Required Reactor Volume V_req vs Target Conversion */}
            <LabChartCard
              className={inputs.reactorType === 'batch' ? 'lg:col-span-12' : 'lg:col-span-7'}
              title="Required Reactor Volume $V_{\mathrm{req}}$ vs. Target Conversion (CSTR vs. PFR)"
              subtitle="Demonstrates the steep CSTR sizing penalty $V_{\mathrm{CSTR}} = \frac{q X}{k(1 - X)}$ vs. PFR $V_{\mathrm{PFR}} = -\frac{q}{k}\ln(1 - X)$ as $X \rightarrow 95\%$."
              rightMeta={
                results.targetDesign.isTargetAchievable &&
                results.targetDesign.cstrToPfrVolumeRatio !== null
                  ? `$V_{\\mathrm{CSTR}} / V_{\\mathrm{PFR}}$ = ${results.targetDesign.cstrToPfrVolumeRatio.toFixed(2)}× at ${inputs.targetConversion_pct}%`
                  : 'Target unbounded at $X = 100\\%$ or $k = 0$'
              }
              footer={
                <>
                  <span>
                    <MathInline latex="V_{\mathrm{req,PFR}}" />:{' '}
                    {results.targetDesign.requiredVolumePFR_m3 !== null
                      ? `${results.targetDesign.requiredVolumePFR_m3.toFixed(2)} m³`
                      : 'Unbounded'}
                  </span>
                  <span>
                    <MathInline latex="V_{\mathrm{req,CSTR}}" />:{' '}
                    {results.targetDesign.requiredVolumeCSTR_m3 !== null
                      ? `${results.targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³`
                      : 'Unbounded'}
                  </span>
                </>
              }
            >
              {targetSizingSeries.length > 0 ? (
                <div className="h-[255px] w-full" data-testid="required-volume-sizing-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={targetSizingSeries}
                      margin={{ top: 12, right: 18, left: 4, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="targetConversion_pct"
                        type="number"
                        domain={[5, 95]}
                        unit="%"
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Target Conversion X_target (%) [Plotted up to 95%]',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        unit=" m³"
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(val) => `Target Conversion = ${val}%`}
                            valueFormatter={(value) => `${Number(value).toFixed(3)} m³`}
                          />
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '16px' }} />
                      <Line
                        isAnimationActive={false}
                        type="linear"
                        dataKey="cstrRequiredVolume_m3"
                        name="Required CSTR Volume (m³)"
                        stroke="#EF4444"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        isAnimationActive={false}
                        type="linear"
                        dataKey="pfrRequiredVolume_m3"
                        name="Required PFR Volume (m³)"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      {results.targetDesign.isTargetAchievable &&
                        inputs.targetConversion_pct >= 5 &&
                        inputs.targetConversion_pct <= 95 &&
                        results.targetDesign.requiredVolumeCSTR_m3 !== null && (
                          <ReferenceDot
                            x={inputs.targetConversion_pct}
                            y={Number(results.targetDesign.requiredVolumeCSTR_m3.toFixed(4))}
                            r={5}
                            fill="#EF4444"
                            stroke="var(--svg-surface)"
                            strokeWidth={2}
                          />
                        )}
                      {results.targetDesign.isTargetAchievable &&
                        inputs.targetConversion_pct >= 5 &&
                        inputs.targetConversion_pct <= 95 &&
                        results.targetDesign.requiredVolumePFR_m3 !== null && (
                          <ReferenceDot
                            x={inputs.targetConversion_pct}
                            y={Number(results.targetDesign.requiredVolumePFR_m3.toFixed(4))}
                            r={5}
                            fill="#10B981"
                            stroke="var(--svg-surface)"
                            strokeWidth={2}
                          />
                        )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-center">
                  Required reactor volume diverges when rate constant k = 0 s⁻¹ or flow rate q = 0 m³/s. Set k &gt; 0 and q &gt; 0 to plot continuous sizing curves.
                </div>
              )}
            </LabChartCard>
          </div>

          {/* OPERATING SCENARIO COMPARISON TABLE & CHART */}
          <div
            id="saved-runs-section"
            className="scroll-mt-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
            data-testid="reaction-scenario-comparison"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Operating Scenario Comparison Table &amp; Chart
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Snapshot Batch, CSTR, and PFR operating runs to compare conversion, outlet concentration, reaction rate, and target reactor sizing side by side.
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
                  className="px-3 py-2 text-xs text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg w-44 focus-visible:outline-2 focus-visible:outline-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveCurrentScenario(customScenarioLabel);
                    setCustomScenarioLabel('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Labeled Run
                </button>
                {savedScenarios.length > 1 && (
                  <button
                    type="button"
                    onClick={onClearScenarios}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Snapshots
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Bar Chart */}
              <div className="lg:col-span-4 min-w-0 h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={savedComparisonBarData}
                    margin={{ top: 10, right: 12, left: 0, bottom: 12 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      interval={0}
                      tick={{ fontSize: 10, fill: 'var(--chart-axis)' }}
                    />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--chart-axis)' }} />
                    <Tooltip
                      content={
                        <EngineeringTooltip
                          valueFormatter={(value) => `${Number(value).toFixed(2)} %`}
                        />
                      }
                    />
                    <Bar isAnimationActive={false} dataKey="conversion_pct" name="Conversion X (%)" radius={[4, 4, 0, 0]}>
                      {savedComparisonBarData.map((entry, index) => (
                        <Cell
                          key={`rxn-saved-cell-${index}`}
                          fill={entry.isLive ? '#10B981' : 'var(--chart-axis)'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Comparison Table */}
              <div
                className="lg:col-span-8 min-w-0 overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-emerald-600"
                role="region"
                aria-label="Reaction Engineering Scenario Comparison Table"
                tabIndex={0}
              >
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                      <th className="py-2 pr-3 whitespace-nowrap">Scenario</th>
                      <th className="py-2 px-2 whitespace-nowrap">Reactor</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">k (s⁻¹)</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">t or τ (s)</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">X (%)</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">CA (mol/m³)</th>
                      <th className="py-2 px-2 text-right whitespace-nowrap">V_CSTR / V_PFR</th>
                      <th className="py-2 pl-2 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {savedScenarios.map((scenario) => (
                      <tr key={scenario.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-sans font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {scenario.label}
                        </td>
                        <td className="py-2.5 px-2 font-sans font-semibold text-slate-700 dark:text-slate-300 uppercase whitespace-nowrap">
                          {scenario.reactorType}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {scenario.inputs.rateConstant_per_s.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {scenario.characteristicTime_s.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {scenario.conversion_pct.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {scenario.outletConcentration_mol_m3.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {scenario.requiredVolumeCSTR_m3 !== null &&
                          scenario.requiredVolumePFR_m3 !== null
                            ? `${scenario.requiredVolumeCSTR_m3.toFixed(2)} / ${scenario.requiredVolumePFR_m3.toFixed(2)}`
                            : '—'}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-sans whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onLoadScenario(scenario.inputs)}
                              className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveScenario(scenario.id)}
                              aria-label={`Remove ${scenario.label}`}
                              className="text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {/* Live Row */}
                    <tr className="bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold text-emerald-950 dark:text-emerald-100">
                      <td className="py-2.5 pr-3 font-sans font-semibold text-emerald-900 dark:text-emerald-200 whitespace-nowrap">
                        Current Live Run
                      </td>
                      <td className="py-2.5 px-2 font-sans uppercase whitespace-nowrap">
                        {inputs.reactorType}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {inputs.rateConstant_per_s.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {active.characteristicTime_s.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                        {active.conversion_pct.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {active.outletConcentration_mol_m3.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {results.targetDesign.requiredVolumeCSTR_m3 !== null &&
                        results.targetDesign.requiredVolumePFR_m3 !== null
                          ? `${results.targetDesign.requiredVolumeCSTR_m3.toFixed(2)} / ${results.targetDesign.requiredVolumePFR_m3.toFixed(2)}`
                          : 'Unbounded'}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-sans text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        Active
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
