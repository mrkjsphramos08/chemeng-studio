'use client';

import { phaseSplit } from '@/lib/thermodynamics-experiment';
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
  PureFluidPVTInputs,
  PureFluidPVTResults,
  ZvsPressurePoint,
  PVIsothermPoint,
  BinaryVLEInputs,
  BinaryVLEResults,
  BinaryPxyPoint,
} from '@/lib/thermodynamics';
import { MathInline } from '@/components/lab-shared/math';
import { EngineeringTooltip } from '@/components/lab-shared/viz';
import { getNextTabIndex } from '@/lib/numeric-input';
import { RotateCcw, Trash2 } from 'lucide-react';

export interface SavedPVTScenario {
  id: string;
  label: string;
  inputs: PureFluidPVTInputs;
  fluidCode: string;
  temperature_K: number;
  pressure_bar: number;
  Z_PR: number;
  v_ideal_L_mol: number;
  v_PR_L_mol: number;
  deviationPercent: number;
  regime: string;
}

interface PureFluidPVTChartsProps {
  results: PureFluidPVTResults;
  pressureSweepSeries: ZvsPressurePoint[];
  isothermData: {
    points: PVIsothermPoint[];
    labels: {
      activeT_K: number;
      criticalT_K: number;
      highT_K: number;
    };
  };
  savedScenarios: SavedPVTScenario[];
  onLoadScenario?: (inputs: PureFluidPVTInputs) => void;
  onRemoveScenario: (id: string) => void;
  onClearScenarios: () => void;
  renderSection?: 'all' | 'charts' | 'saved';
}

type PVTChartTab = 'z-vs-p' | 'volume-comparison' | 'pv-isotherms' | 'deviation';

export function PureFluidPVTCharts({
  results,
  pressureSweepSeries,
  isothermData,
  savedScenarios,
  onLoadScenario,
  onRemoveScenario,
  onClearScenarios,
  renderSection = 'all',
}: PureFluidPVTChartsProps) {
  const [activeTab, setActiveTab] = useState<PVTChartTab>('z-vs-p');
  const pvtTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const showCharts = renderSection === 'all' || renderSection === 'charts';
  const showSaved = renderSection === 'all' || renderSection === 'saved';

  return (
    <div className="space-y-5">
      {showCharts && (
        <div
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
          data-testid="thermo-pvt-charts-card"
        >
          <div className="mb-3 flex flex-col justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 lg:flex-row lg:items-center">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-amber-700 dark:text-amber-400 uppercase">
                Real-Gas PVT Diagnostics · {results.fluid.name} ({results.fluid.formula})
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {activeTab === 'z-vs-p' &&
                  `Compressibility Factor Z vs. Pressure at T = ${results.temperature_K.toFixed(1)} K`}
                {activeTab === 'volume-comparison' &&
                  `Ideal-Gas vs. Peng–Robinson Molar Volume v vs. Pressure (T = ${results.temperature_K.toFixed(1)} K)`}
                {activeTab === 'pv-isotherms' &&
                  `Peng–Robinson Pressure–Volume (P–v) Isotherms for ${results.fluid.name}`}
                {activeTab === 'deviation' &&
                  `Relative Ideal-Gas Molar Volume Deviation (%) vs. Pressure`}
              </h3>
            </div>

            <div
              className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
              role="tablist"
              aria-label="Real-Gas PVT Visualization Tabs"
            >
              {(
                [
                  { id: 'z-vs-p', label: '1. Z vs. P' },
                  { id: 'volume-comparison', label: '2. Molar Volume v(P)' },
                  { id: 'pv-isotherms', label: '3. P–v Isotherms' },
                  { id: 'deviation', label: '4. Ideal Deviation (%)' },
                ] as const
              ).map((tab, idx, arr) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      pvtTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`thermo-pvt-tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`thermo-pvt-panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => {
                      const nextIdx = getNextTabIndex(idx, arr.length, e.key);
                      if (nextIdx === null) return;
                      e.preventDefault();
                      setActiveTab(arr[nextIdx].id);
                      pvtTabRefs.current[nextIdx]?.focus();
                    }}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            id={`thermo-pvt-panel-${activeTab}`}
            aria-labelledby={`thermo-pvt-tab-${activeTab}`}
            tabIndex={0}
            className="rounded-lg"
          >
            {activeTab === 'z-vs-p' && (
              <div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pressureSweepSeries}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="pressure_bar"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Absolute Pressure P (bar)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Compressibility Factor Z (-)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Pressure P = ${label} bar`}
                            valueFormatter={(val) => Number(val).toFixed(4)}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="linear"
                        dataKey="Z_ideal"
                        name="Ideal Gas Reference (Z = 1.000)"
                        stroke="var(--chart-axis)"
                        strokeWidth={1.8}
                        strokeDasharray="6 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="Z_PR_selected"
                        name={`Peng–Robinson Z (${results.fluid.formula}, T = ${results.temperature_K.toFixed(0)} K)`}
                        stroke="#d97706"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceLine
                        x={Number(results.pressure_bar.toFixed(2))}
                        stroke="#d97706"
                        strokeDasharray="3 3"
                      />
                      <ReferenceDot
                        x={Number(results.pressure_bar.toFixed(2))}
                        y={Number(results.compressibilityFactor_Z.toFixed(4))}
                        r={5.5}
                        fill="#d97706"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Engineering Interpretation:</strong>{' '}
                  When <MathInline latex="Z < 1" />, long-range intermolecular attraction (
                  <MathInline latex="a\alpha" />) pulls molecules together so the real fluid occupies
                  less volume than an ideal gas. At very high pressures, finite molecular size (
                  <MathInline latex="b" />) drives <MathInline latex="Z > 1" />.
                </p>
              </div>
            )}

            {activeTab === 'volume-comparison' && (
              <div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pressureSweepSeries.filter((pt) => pt.pressure_bar >= 5)}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="pressure_bar"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Absolute Pressure P (bar)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Molar Volume v (L/mol)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Pressure P = ${label} bar`}
                            valueFormatter={(val) => `${Number(val).toFixed(4)} L/mol`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="linear"
                        dataKey="v_ideal_L_mol"
                        name="Ideal Gas v_ideal = RT/P (L/mol)"
                        stroke="#0284c7"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="v_PR_L_mol"
                        name="Peng–Robinson v_PR = ZRT/P (L/mol)"
                        stroke="#d97706"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceLine
                        x={Number(results.pressure_bar.toFixed(2))}
                        stroke="#d97706"
                        strokeDasharray="3 3"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Engineering Interpretation:</strong>{' '}
                  At <MathInline latex={`P = ${results.pressure_bar.toFixed(1)}\\,\\mathrm{bar}`} />, ideal gas
                  predicts{' '}
                  <MathInline latex={`v_{\\mathrm{ideal}} = ${results.idealMolarVolume_L_mol.toFixed(4)}\\,\\mathrm{L/mol}`} />{' '}
                  whereas Peng–Robinson predicts{' '}
                  <MathInline latex={`v_{\\mathrm{PR}} = ${results.prMolarVolume_L_mol.toFixed(4)}\\,\\mathrm{L/mol}`} />.
                </p>
              </div>
            )}

            {activeTab === 'pv-isotherms' && (
              <div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={isothermData.points}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="molarVolume_L_mol"
                        type="number"
                        scale="log"
                        domain={['dataMin', 'dataMax']}
                        tickFormatter={(v) => Number(v).toFixed(2)}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Molar Volume v (L/mol, log scale)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={[-25, 250]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Pressure P (bar)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Molar Volume v = ${label} L/mol`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} bar`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="linear"
                        dataKey="P_ideal_activeT_bar"
                        name={`Ideal Gas @ T = ${isothermData.labels.activeT_K.toFixed(1)} K`}
                        stroke="var(--chart-axis)"
                        strokeWidth={1.75}
                        strokeDasharray="5 5"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="P_PR_activeT_bar"
                        name={`PR Active (T = ${isothermData.labels.activeT_K.toFixed(1)} K)`}
                        stroke="#d97706"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="P_PR_criticalT_bar"
                        name={`PR Critical (T_c = ${isothermData.labels.criticalT_K.toFixed(1)} K)`}
                        stroke="#ef4444"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="P_PR_highT_bar"
                        name={`PR Supercritical (1.2 T_c = ${isothermData.labels.highT_K.toFixed(1)} K)`}
                        stroke="#6366f1"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceLine
                        y={Number(results.fluid.Pc_bar.toFixed(2))}
                        stroke="#ef4444"
                        strokeDasharray="3 3"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Engineering Interpretation:</strong>{' '}
                  Below <MathInline latex={`T_c = ${results.fluid.Tc_K.toFixed(2)}\\,\\mathrm{K}`} />, the
                  Peng–Robinson isotherm exhibits a van der Waals loop where three molar volumes share
                  the same pressure. At <MathInline latex="T = T_c" />, the critical inflection point occurs at{' '}
                  <MathInline latex={`P_c = ${results.fluid.Pc_bar.toFixed(2)}\\,\\mathrm{bar}`} />.
                </p>
              </div>
            )}

            {activeTab === 'deviation' && (
              <div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pressureSweepSeries}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="pressure_bar"
                        type="number"
                        domain={['dataMin', 'dataMax']}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Absolute Pressure P (bar)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Volume Deviation (%)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Pressure P = ${label} bar`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)}%`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <ReferenceLine y={0} stroke="var(--chart-axis)" strokeDasharray="4 4" />
                      <Line
                        type="linear"
                        dataKey="deviationPercent"
                        name="Volume Error vs. Ideal Gas (%) = (Z - 1) × 100%"
                        stroke="#e11d48"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceDot
                        x={Number(results.pressure_bar.toFixed(2))}
                        y={Number(results.volumeDeviationPercent.toFixed(2))}
                        r={5.5}
                        fill="#e11d48"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Design Consequence:</strong>{' '}
                  Sizing equipment using <MathInline latex="PV = nRT" /> when{' '}
                  <MathInline latex={`Z = ${results.compressibilityFactor_Z.toFixed(3)}`} /> introduces a{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {results.volumeDeviationPercent >= 0 ? '+' : ''}
                    {results.volumeDeviationPercent.toFixed(2)}%
                  </strong>{' '}
                  volumetric error.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved PVT Scenarios Comparison Table */}
      {showSaved && (
        <div
          id="saved-runs-section"
          className="scroll-mt-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          data-testid="thermo-pvt-saved-table"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                Scenario Comparison Workspace
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Saved Pure-Fluid PVT States ({savedScenarios.length})
              </h4>
            </div>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={onClearScenarios}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Saved States
              </button>
            )}
          </div>

          {savedScenarios.length === 0 && (
            <p className="mb-3 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
              Click <strong className="text-slate-900 dark:text-slate-100">Save Run</strong> in the top bar to snapshot states and compare compressibility factors <MathInline latex="Z" />, molar volumes, and ideal-gas deviations.
            </p>
          )}
          <div
            className="overflow-x-auto rounded-lg"
            role="region"
            aria-label="Thermodynamics Pure-Fluid PVT Scenario Comparison Table"
            tabIndex={0}
          >
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-bold tracking-tight text-slate-700 dark:text-slate-300">
                  <th className="px-3 py-2 whitespace-nowrap">Scenario</th>
                  <th className="px-3 py-2 whitespace-nowrap">Fluid</th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="T" /> (K)</th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="P" /> (bar)</th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="Z_{\mathrm{PR}}" /> (-)</th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="v_{\mathrm{ideal}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="v_{\mathrm{PR}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap">Deviation (%)</th>
                  <th className="px-3 py-2 whitespace-nowrap">Regime</th>
                  <th className="px-2 py-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {savedScenarios.map((sc) => (
                  <tr key={sc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{sc.label}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.fluidCode}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.temperature_K.toFixed(1)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.pressure_bar.toFixed(1)}</td>
                    <td className="px-3 py-2 font-mono font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">{sc.Z_PR.toFixed(4)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.v_ideal_L_mol.toFixed(4)}</td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{sc.v_PR_L_mol.toFixed(4)}</td>
                    <td className={`px-3 py-2 font-mono font-semibold whitespace-nowrap ${sc.deviationPercent < 0 ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {sc.deviationPercent >= 0 ? '+' : ''}{sc.deviationPercent.toFixed(2)}%
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{sc.regime}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onLoadScenario && (
                          <button
                            type="button"
                            onClick={() => onLoadScenario(sc.inputs)}
                            aria-label={`Load scenario ${sc.label}`}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Load
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveScenario(sc.id)}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          aria-label={`Remove scenario ${sc.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                <tr className="bg-amber-50/70 dark:bg-amber-950/35 font-semibold text-amber-950 dark:text-amber-100" data-testid="thermo-pvt-live-row">
                  <td className="px-3 py-2 font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap">Current Live Run</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.fluid.formula}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.temperature_K.toFixed(1)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.pressure_bar.toFixed(1)}</td>
                  <td className="px-3 py-2 font-mono font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">{results.compressibilityFactor_Z.toFixed(4)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.idealMolarVolume_L_mol.toFixed(4)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.prMolarVolume_L_mol.toFixed(4)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">
                    {results.volumeDeviationPercent >= 0 ? '+' : ''}{results.volumeDeviationPercent.toFixed(2)}%
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{results.regime}</td>
                  <td className="px-2 py-2 text-right text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap">Active</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MODULE B CHARTS: IDEAL BINARY VAPOR–LIQUID EQUILIBRIUM (P-x-y, y-x, PARTIAL P)
// ============================================================================

function splitLabel(beta: number | null) {
  return beta === null ? 'Indeterminate' : (100 * beta).toFixed(2) + '%';
}

export interface SavedVLEScenario {
  id: string;
  label: string;
  inputs: BinaryVLEInputs;
  xA: number;
  psatA_kPa: number;
  psatB_kPa: number;
  alphaAB: number;
  bubbleP_kPa: number;
  dewP_kPa: number;
  yA_eq: number;
  phaseState: string;
  split: number | null;
}

interface BinaryVLEChartsProps {
  results: BinaryVLEResults;
  pxySeries: BinaryPxyPoint[];
  savedScenarios: SavedVLEScenario[];
  onLoadScenario?: (inputs: BinaryVLEInputs) => void;
  onRemoveScenario: (id: string) => void;
  onClearScenarios: () => void;
  renderSection?: 'all' | 'charts' | 'saved';
}

type VLEChartTab = 'pxy-diagram' | 'yx-diagram' | 'partial-pressures';

export function BinaryVLECharts({
  results,
  pxySeries,
  savedScenarios,
  onLoadScenario,
  onRemoveScenario,
  onClearScenarios,
  renderSection = 'all',
}: BinaryVLEChartsProps) {
  const [activeTab, setActiveTab] = useState<VLEChartTab>('pxy-diagram');
  const vleTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const showCharts = renderSection === 'all' || renderSection === 'charts';
  const showSaved = renderSection === 'all' || renderSection === 'saved';

  const isTwoPhase =
    results.phaseStateAtSystemPressure === 'Two-Phase Vapor–Liquid Equilibrium';

  return (
    <div className="space-y-5">
      {showCharts && (
        <div
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
          data-testid="thermo-vle-charts-card"
        >
          <div className="mb-3 flex flex-col justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 lg:flex-row lg:items-center">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-amber-700 dark:text-amber-400 uppercase">
                Ideal Binary Phase Equilibrium · Raoult&apos;s &amp; Dalton&apos;s Laws
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {activeTab === 'pxy-diagram' && (
                  <>
                    Isothermal <MathInline latex="P\text{–}x\text{–}y" /> Phase Diagram &amp; Tie-Line{' '}
                    <span className="whitespace-nowrap inline-flex items-baseline">
                      (<MathInline latex={`\\alpha_{AB} = ${results.relativeVolatility_alphaAB.toFixed(2)}`} />)
                    </span>
                  </>
                )}
                {activeTab === 'yx-diagram' && (
                  <>
                    Vapor vs. Liquid Equilibrium Composition{' '}
                    <span className="whitespace-nowrap inline-flex items-baseline">
                      (<MathInline latex="y_A" /> vs. <MathInline latex="x_A" />)
                    </span>
                  </>
                )}
                {activeTab === 'partial-pressures' && (
                  <>
                    Raoult&apos;s Law Partial Pressures (<MathInline latex="p_A, p_B" />) vs. <MathInline latex="x_A" />
                  </>
                )}
              </h3>
            </div>

            <div
              className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
              role="tablist"
              aria-label="Binary VLE Visualization Tabs"
            >
              {(
                [
                  { id: 'pxy-diagram', content: <>1. <MathInline latex="P\text{–}x\text{–}y" /> Diagram</> },
                  { id: 'yx-diagram', content: <>2. <MathInline latex="y_A" /> vs. <MathInline latex="x_A" /></> },
                  { id: 'partial-pressures', content: <>3. Partial <MathInline latex="p_A, p_B" /></> },
                ] as const
              ).map((tab, idx, arr) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      vleTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`thermo-vle-tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`thermo-vle-panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => {
                      const nextIdx = getNextTabIndex(idx, arr.length, e.key);
                      if (nextIdx === null) return;
                      e.preventDefault();
                      setActiveTab(arr[nextIdx].id);
                      vleTabRefs.current[nextIdx]?.focus();
                    }}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.content}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tabpanel"
            id={`thermo-vle-panel-${activeTab}`}
            aria-labelledby={`thermo-vle-tab-${activeTab}`}
            tabIndex={0}
            className="rounded-lg"
          >
            {activeTab === 'pxy-diagram' && (
              <div>
                <div className="h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pxySeries}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="moleFraction"
                        type="number"
                        domain={[0, 1]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Mole Fraction of Component A (x_A liquid / y_A vapor)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Pressure P (kPa)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Mole Fraction = ${Number(label).toFixed(2)}`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} kPa`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />

                      <Line
                        type="linear"
                        dataKey="bubblePressure_kPa"
                        name="Bubble-Point Curve P_bubble(x_A) [Liquid]"
                        stroke="#0284c7"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="dewPressure_kPa"
                        name="Dew-Point Curve P_dew(y_A) [Vapor]"
                        stroke="#f59e0b"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />

                      <ReferenceLine
                        x={Number(results.xA.toFixed(4))}
                        stroke="var(--chart-axis)"
                        strokeDasharray="3 3"
                      />
                      <ReferenceLine
                        y={Number(results.systemPressure_kPa.toFixed(3))}
                        stroke="#10b981"
                        strokeDasharray="5 3"
                      />

                      {/* Bold Horizontal Lever-Rule Tie-Line Segment when inside 2-phase lens */}
                      {isTwoPhase &&
                        results.tieLineLiquid_xA !== null &&
                        results.tieLineVapor_yA !== null && (
                          <ReferenceLine
                            segment={[
                              {
                                x: Number(results.tieLineLiquid_xA.toFixed(4)),
                                y: Number(results.systemPressure_kPa.toFixed(3)),
                              },
                              {
                                x: Number(results.tieLineVapor_yA.toFixed(4)),
                                y: Number(results.systemPressure_kPa.toFixed(3)),
                              },
                            ]}
                            stroke="#f59e0b"
                            strokeWidth={3.2}
                          />
                        )}

                      <ReferenceDot
                        x={Number(results.xA.toFixed(4))}
                        y={Number(results.bubblePressure_kPa.toFixed(3))}
                        r={4.5}
                        fill="#0284c7"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                      <ReferenceDot
                        x={Number(results.xA.toFixed(4))}
                        y={Number(results.dewPressureAtComposition_kPa.toFixed(3))}
                        r={4.5}
                        fill="#f59e0b"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                      <ReferenceDot
                        x={Number(results.xA.toFixed(4))}
                        y={Number(results.systemPressure_kPa.toFixed(3))}
                        r={6}
                        fill="#10b981"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />

                      {isTwoPhase &&
                        results.tieLineLiquid_xA !== null &&
                        results.tieLineVapor_yA !== null && (
                          <>
                            <ReferenceDot
                              x={Number(results.tieLineLiquid_xA.toFixed(4))}
                              y={Number(results.systemPressure_kPa.toFixed(3))}
                              r={5}
                              fill="#0284c7"
                              stroke="var(--svg-stroke)"
                              strokeWidth={1.5}
                            />
                            <ReferenceDot
                              x={Number(results.tieLineVapor_yA.toFixed(4))}
                              y={Number(results.systemPressure_kPa.toFixed(3))}
                              r={5}
                              fill="#f59e0b"
                              stroke="var(--svg-stroke)"
                              strokeWidth={1.5}
                            />
                          </>
                        )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Live Lever-Rule Bar when inside Two-Phase Envelope */}
                {isTwoPhase && phaseSplit(results)!==null &&
                  results.tieLineLiquid_xA !== null &&
                  results.tieLineVapor_yA !== null && (
                    <div className="mt-2.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/35 px-3 py-2 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                        <span className="font-semibold text-sky-800 dark:text-sky-300">
                          Liquid Arm (L/F = {((1 - results.vaporMoleFraction_betaV) * 100).toFixed(1)}% · x_A = {results.tieLineLiquid_xA.toFixed(3)})
                        </span>
                        <span className="font-semibold text-amber-800 dark:text-amber-300">
                          Vapor Arm (V/F = {(results.vaporMoleFraction_betaV * 100).toFixed(1)}% · y_A = {results.tieLineVapor_yA.toFixed(3)})
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                        <div
                          className="h-full bg-sky-600"
                          style={{ width: `${(1 - results.vaporMoleFraction_betaV) * 100}%` }}
                        />
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${results.vaporMoleFraction_betaV * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Reading the P–x–y Diagram:</strong>{' '}
                  Above the <strong className="text-slate-800 dark:text-slate-200">Bubble-Point Line</strong>{' '}
                  lies compressed liquid; below the <strong className="text-slate-800 dark:text-slate-200">Dew-Point Curve</strong>{' '}
                  lies superheated vapor. Inside the lens, the amber horizontal tie-line connects equilibrium liquid{' '}
                  <MathInline latex="x_A" /> to equilibrium vapor <MathInline latex="y_A" />.
                </p>
              </div>
            )}

            {activeTab === 'yx-diagram' && (
              <div>
                <div className="h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pxySeries}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="moleFraction"
                        type="number"
                        domain={[0, 1]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Liquid Mole Fraction x_A (-)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        domain={[0, 1]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Equilibrium Vapor y_A (-)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Liquid x_A = ${Number(label).toFixed(2)}`}
                            valueFormatter={(val) => Number(val).toFixed(4)}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="linear"
                        dataKey="diagonal_x"
                        name="45° Diagonal Reference (y_A = x_A)"
                        stroke="var(--chart-axis)"
                        strokeWidth={1.75}
                        strokeDasharray="5 5"
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="equilibriumVapor_yA"
                        name={`Raoult–Dalton VLE y_A(x_A) [α_AB = ${results.relativeVolatility_alphaAB.toFixed(2)}]`}
                        stroke="#d97706"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceDot
                        x={Number(results.xA.toFixed(4))}
                        y={Number(results.equilibriumVapor_yA.toFixed(4))}
                        r={5.5}
                        fill="#d97706"
                        stroke="var(--svg-surface)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Bridge to Distillation:</strong>{' '}
                  Combining Raoult&apos;s and Dalton&apos;s laws yields{' '}
                  <MathInline latex="y_A = \frac{\alpha_{AB} x_A}{1 + (\alpha_{AB} - 1)x_A}" /> where{' '}
                  <MathInline latex="\alpha_{AB} = P_A^{\mathrm{sat}}/P_B^{\mathrm{sat}}" />.
                </p>
              </div>
            )}

            {activeTab === 'partial-pressures' && (
              <div>
                <div className="h-[310px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={pxySeries}
                      margin={{ top: 12, right: 24, left: 10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="moleFraction"
                        type="number"
                        domain={[0, 1]}
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Liquid Mole Fraction x_A (-)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--chart-axis)' }}
                        label={{
                          value: 'Pressure Contribution (kPa)',
                          angle: -90,
                          position: 'insideLeft',
                          fontSize: 11,
                          fill: 'var(--chart-axis)',
                        }}
                      />
                      <Tooltip
                        content={
                          <EngineeringTooltip
                            labelFormatter={(label) => `Liquid x_A = ${Number(label).toFixed(2)}`}
                            valueFormatter={(val) => `${Number(val).toFixed(2)} kPa`}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="linear"
                        dataKey="bubblePressure_kPa"
                        name="Total Bubble Pressure P_total = p_A + p_B"
                        stroke="#d97706"
                        strokeWidth={2.75}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="partialPressureA_kPa"
                        name="Partial Pressure p_A = x_A · P_A^sat"
                        stroke="#0284c7"
                        strokeWidth={2.25}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="linear"
                        dataKey="partialPressureB_kPa"
                        name="Partial Pressure p_B = (1 - x_A) · P_B^sat"
                        stroke="#6366f1"
                        strokeWidth={2.25}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <ReferenceLine
                        x={Number(results.xA.toFixed(4))}
                        stroke="var(--chart-axis)"
                        strokeDasharray="3 3"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Linearity of Raoult&apos;s Law:</strong>{' '}
                  Each partial vapor pressure varies linearly with <MathInline latex="x_i" />, so{' '}
                  <MathInline latex="P_{\mathrm{bubble}} = p_A + p_B" /> connects{' '}
                  <MathInline latex="P_B^{\mathrm{sat}}" /> to <MathInline latex="P_A^{\mathrm{sat}}" />.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved VLE Scenarios Table */}
      {showSaved && (
        <div
          id="saved-runs-section"
          className="scroll-mt-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          data-testid="thermo-vle-saved-table"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                Scenario Comparison Workspace
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Saved Binary VLE States ({savedScenarios.length})
              </h4>
            </div>
            {savedScenarios.length > 0 && (
              <button
                type="button"
                onClick={onClearScenarios}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Saved States
              </button>
            )}
          </div>

          {savedScenarios.length === 0 && (
            <p className="mb-3 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
              Click <strong className="text-slate-900 dark:text-slate-100">Save Run</strong> in the top bar to snapshot states and compare relative volatility <MathInline latex="\alpha_{AB}" />, bubble/dew pressures, and vapor fraction.
            </p>
          )}
          <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">Pressures in kPa. The vapor composition refers to the first bubble. V/F uses the actual cell pressure.</p>
          <div
            className="overflow-x-auto rounded-lg"
            role="region"
            aria-label="Thermodynamics Binary VLE Scenario Comparison Table"
            tabIndex={0}
          >
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-bold tracking-tight text-slate-700 dark:text-slate-300">
                  <th className="px-3 py-2 whitespace-nowrap">Scenario</th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="x_A" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="P_A^{\mathrm{sat}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="P_B^{\mathrm{sat}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="\alpha_{AB}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="P_{\mathrm{bub}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="P_{\mathrm{dew}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap"><MathInline latex="y_{A,\mathrm{bub}}" /></th>
                  <th className="px-3 py-2 whitespace-nowrap">Cell P (kPa)</th>
                  <th className="px-3 py-2 whitespace-nowrap">Vapor V/F</th>
                  <th className="px-3 py-2 whitespace-nowrap">Phase State</th>
                  <th className="px-2 py-2 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {savedScenarios.map((sc) => (
                  <tr key={sc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">{sc.label}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.xA.toFixed(3)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.psatA_kPa.toFixed(1)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.psatB_kPa.toFixed(1)}</td>
                    <td className="px-3 py-2 font-mono font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">{sc.alphaAB.toFixed(2)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.bubbleP_kPa.toFixed(2)}</td>
                    <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{sc.dewP_kPa.toFixed(2)}</td>
                    <td className="px-3 py-2 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">{sc.yA_eq.toFixed(4)}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{sc.inputs.systemPressure_kPa.toFixed(2)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{splitLabel(sc.split)}</td>
                    <td className="px-3 py-2">{sc.phaseState}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onLoadScenario && (
                          <button
                            type="button"
                            onClick={() => onLoadScenario(sc.inputs)}
                            aria-label={`Load scenario ${sc.label}`}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Load
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveScenario(sc.id)}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          aria-label={`Remove scenario ${sc.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                <tr className="bg-amber-50/70 dark:bg-amber-950/35 font-semibold text-amber-950 dark:text-amber-100" data-testid="thermo-vle-live-row">
                  <td className="px-3 py-2 font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap">Current Live Run</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.xA.toFixed(3)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.psatA_kPa.toFixed(1)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.psatB_kPa.toFixed(1)}</td>
                  <td className="px-3 py-2 font-mono font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">{results.relativeVolatility_alphaAB.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.bubblePressure_kPa.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono whitespace-nowrap">{results.dewPressureAtComposition_kPa.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono font-bold whitespace-nowrap">{results.equilibriumVapor_yA.toFixed(4)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{results.systemPressure_kPa.toFixed(2)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{splitLabel(phaseSplit(results))}</td>
                  <td className="px-3 py-2">{results.phaseStateAtSystemPressure}</td>
                  <td className="px-2 py-2 text-right text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap">Active</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
