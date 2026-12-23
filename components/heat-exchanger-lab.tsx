'use client';

import React, { useState, useMemo } from 'react';
import {
  HeatExchangerInputs,
  DEFAULT_HEAT_EXCHANGER_INPUTS,
  OPERATING_PRESETS,
  calculateHeatExchanger,
} from '@/lib/heat-exchanger';
import {
  DEFAULT_HEAT_EXCHANGER_TARGET,
  HeatExchangerTargetSpec,
  HeatExchangerTargetVariable,
  evaluateHeatExchangerTarget,
} from '@/lib/heat-exchanger-experiment';
import { GUIDED_EXPLORATION_QUESTIONS } from '@/lib/labs-data';
import { downloadSimulationCsv } from '@/lib/lab-download';
import {
  LabAdditionalMetricsDisclosure,
  LabAssumptionsCard,
  LabControlGroup,
  LabGuidedInquiryCard,
  LabMetricCard,
  LabParameterPanel,
  LabSliderControlConfig,
  LabTheoryDisclosureCard,
  LabValidationAlerts,
  LabWorkbenchShell,
  MathInline,
  useLinkedProbe,
} from '@/components/lab-shared';
import { HeatExchangerExperimentPanel } from './heat-exchanger-experiment-panel';
import { HeatExchangerSchematic } from './heat-exchanger-schematic';
import { HeatExchangerCharts, SavedScenario } from './heat-exchanger-charts';
import { CheckCircle2 } from 'lucide-react';

const CONTROL_GROUPS: LabControlGroup[] = [
  { id: 'temperatures', title: 'Inlet Stream Temperatures' },
  { id: 'streams', title: 'Flow Rates & Heat Capacities' },
  { id: 'equipment', title: 'Exchanger Conductance & Geometry' },
];

const PARAMETER_CONTROLS: LabSliderControlConfig<
  Extract<keyof HeatExchangerInputs, string>
>[] = [
  {
    key: 'Th_in',
    label: 'Hot Inlet Temp.',
    symbol: 'Th,in',
    symbolLatex: 'T_{h,\\mathrm{in}}',
    unit: '°C',
    unitLatex: '^\\circ\\mathrm{C}',
    min: 30,
    max: 220,
    step: 1,
    inputStep: 'any',
    group: 'temperatures',
  },
  {
    key: 'Tc_in',
    label: 'Cold Inlet Temp.',
    symbol: 'Tc,in',
    symbolLatex: 'T_{c,\\mathrm{in}}',
    unit: '°C',
    unitLatex: '^\\circ\\mathrm{C}',
    min: 5,
    max: 120,
    step: 1,
    inputStep: 'any',
    group: 'temperatures',
  },
  {
    key: 'mh',
    label: 'Hot Mass Flow',
    symbol: 'mh',
    symbolLatex: '\\dot{m}_h',
    unit: 'kg/s',
    unitLatex: '\\mathrm{kg/s}',
    min: 0.2,
    max: 8.0,
    step: 0.1,
    inputStep: 'any',
    group: 'streams',
  },
  {
    key: 'mc',
    label: 'Cold Mass Flow',
    symbol: 'mc',
    symbolLatex: '\\dot{m}_c',
    unit: 'kg/s',
    unitLatex: '\\mathrm{kg/s}',
    min: 0.2,
    max: 8.0,
    step: 0.1,
    inputStep: 'any',
    group: 'streams',
  },
  {
    key: 'Cph_kJ',
    label: 'Hot Specific Heat',
    symbol: 'Cp,h',
    symbolLatex: 'C_{p,h}',
    unit: 'kJ/kg·K',
    unitLatex: '\\mathrm{kJ/(kg\\cdot K)}',
    min: 1.0,
    max: 5.0,
    step: 0.02,
    inputStep: 'any',
    group: 'streams',
  },
  {
    key: 'Cpc_kJ',
    label: 'Cold Specific Heat',
    symbol: 'Cp,c',
    symbolLatex: 'C_{p,c}',
    unit: 'kJ/kg·K',
    unitLatex: '\\mathrm{kJ/(kg\\cdot K)}',
    min: 1.0,
    max: 5.0,
    step: 0.02,
    inputStep: 'any',
    group: 'streams',
  },
  {
    key: 'U',
    label: 'Overall Coeff.',
    symbol: 'U',
    symbolLatex: 'U',
    unit: 'W/m²·K',
    unitLatex: '\\mathrm{W/(m^2\\cdot K)}',
    min: 50,
    max: 2500,
    step: 10,
    inputStep: 'any',
    group: 'equipment',
  },
  {
    key: 'A',
    label: 'Surface Area',
    symbol: 'A',
    symbolLatex: 'A',
    unit: 'm²',
    unitLatex: '\\mathrm{m^2}',
    min: 0.5,
    max: 50.0,
    step: 0.5,
    inputStep: 'any',
    group: 'equipment',
  },
];

const HEAT_EXCHANGER_ASSUMPTIONS = [
  { label: '1. Steady-state operation', detail: '$\\partial T/\\partial t = 0$, constant mass flows' },
  { label: '2. Ideal countercurrent flow', detail: 'Pure 1D; no cross-flow $F_T$ penalty' },
  { label: '3. Single-phase fluids', detail: 'Liquid or gas only throughout' },
  { label: '4. Constant specific heats', detail: '$C_{p,h}$ and $C_{p,c}$ independent of $T$' },
  { label: '5. Constant overall $U$', detail: 'Uniform conductance over area $A$' },
  { label: '6. No ambient heat losses', detail: 'Adiabatic outer wall ($Q_h = Q_c$)' },
  { label: '7. Negligible axial conduction', detail: 'Advection dominates ($\\mathrm{Pe} \\gg 1$)' },
  { label: '8. No pressure-drop model', detail: '$\\Delta P$ and pumping power omitted' },
  { label: '9. No phase-change model', detail: 'No boiling/condensation latent heat' },
];

function buildInitialScenario(): SavedScenario {
  const res = calculateHeatExchanger(DEFAULT_HEAT_EXCHANGER_INPUTS);
  return {
    id: 'baseline-default',
    label: 'Baseline (A=12m²)',
    inputs: { ...DEFAULT_HEAT_EXCHANGER_INPUTS },
    Q_kW: res.Q_kW,
    effectiveness_pct: res.effectiveness_pct,
    NTU: res.NTU,
    Cr: res.Cr,
    Th_out: res.Th_out,
    Tc_out: res.Tc_out,
  };
}

export function HeatExchangerLab() {
  const [inputs, setInputs] = useState<HeatExchangerInputs>({
    ...DEFAULT_HEAT_EXCHANGER_INPUTS,
  });
  const [selectedPresetId, setSelectedPresetId] = useState<string>('baseline-water');
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => [
    buildInitialScenario(),
  ]);
  const [targetSpec, setTargetSpec] = useState<HeatExchangerTargetSpec>({
    ...DEFAULT_HEAT_EXCHANGER_TARGET,
  });

  const axialProbe = useLinkedProbe<number>(null);

  const results = useMemo(() => calculateHeatExchanger(inputs), [inputs]);
  const targetEvaluation = useMemo(
    () => evaluateHeatExchangerTarget(inputs, results, targetSpec),
    [inputs, results, targetSpec]
  );

  const handleInputChange = (
    key: Extract<keyof HeatExchangerInputs, string>,
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setSelectedPresetId('');
    setInputs((prev) => ({
      ...prev,
      [key]: parsed,
    }));
  };

  const handleReset = () => {
    setSelectedPresetId('baseline-water');
    setInputs({ ...DEFAULT_HEAT_EXCHANGER_INPUTS });
    setTargetSpec({ ...DEFAULT_HEAT_EXCHANGER_TARGET });
  };

  const handleChangeTargetVariable = (variable: HeatExchangerTargetVariable) => {
    setTargetSpec((prev) => {
      if (prev.variable === variable) return prev;
      const defaultTemp =
        variable === 'Tc_out'
          ? Math.round(
              Math.min(inputs.Th_in - 10, inputs.Tc_in + (inputs.Th_in - inputs.Tc_in) * 0.74)
            )
          : Math.round(
              Math.max(inputs.Tc_in + 10, inputs.Th_in - (inputs.Th_in - inputs.Tc_in) * 0.58)
            );
      return {
        ...prev,
        variable,
        targetTemp_C: Number.isFinite(defaultTemp) ? defaultTemp : prev.targetTemp_C,
      };
    });
  };

  const handleChangeTargetTemp = (nextTemp_C: number) => {
    if (!Number.isFinite(nextTemp_C)) return;
    setTargetSpec((prev) => ({
      ...prev,
      targetTemp_C: nextTemp_C,
    }));
  };

  const handleSelectPreset = (presetId: string) => {
    const found = OPERATING_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSelectedPresetId(found.id);
      setInputs({ ...found.inputs });
    }
  };

  const handleApplyGuidedInputs = (guidedInputs: HeatExchangerInputs) => {
    setSelectedPresetId('');
    setInputs({ ...guidedInputs });
  };

  const handleSaveCurrentScenario = (customLabel?: string) => {
    if (!results.isValid) return;
    const nextNumber = savedScenarios.length + 1;
    const trimmed = customLabel?.trim();
    const newScenario: SavedScenario = {
      id: `run-${Date.now()}`,
      label: trimmed ? trimmed : `Run #${nextNumber} (A=${inputs.A.toFixed(1)}m²)`,
      inputs: { ...inputs },
      Q_kW: results.Q_kW,
      effectiveness_pct: results.effectiveness_pct,
      NTU: results.NTU,
      Cr: results.Cr,
      Th_out: results.Th_out,
      Tc_out: results.Tc_out,
    };
    setSavedScenarios((prev) => [...prev, newScenario]);
  };

  const handleRemoveScenario = (id: string) => {
    setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearScenarios = () => {
    setSavedScenarios([buildInitialScenario()]);
  };

  const handleDownloadCsv = () => {
    if (!results.isValid) return;
    downloadSimulationCsv('entrolume-heat-exchanger-run', [
      {
        title: 'Entrolume — Countercurrent Heat Exchanger Operating Inputs (SI)',
        headers: ['Parameter', 'Symbol', 'Value', 'Unit'],
        rows: [
          ['Hot Inlet Temperature', 'Th,in', inputs.Th_in, 'degC'],
          ['Cold Inlet Temperature', 'Tc,in', inputs.Tc_in, 'degC'],
          ['Hot Mass Flow Rate', 'mh', inputs.mh, 'kg/s'],
          ['Cold Mass Flow Rate', 'mc', inputs.mc, 'kg/s'],
          ['Hot Specific Heat', 'Cp,h', inputs.Cph_kJ, 'kJ/(kg*K)'],
          ['Cold Specific Heat', 'Cp,c', inputs.Cpc_kJ, 'kJ/(kg*K)'],
          ['Overall Heat Transfer Coeff.', 'U', inputs.U, 'W/(m^2*K)'],
          ['Heat Transfer Area', 'A', inputs.A, 'm^2'],
        ],
      },
      {
        title: 'Computed ε–NTU Results',
        headers: ['Quantity', 'Symbol', 'Value', 'Unit'],
        rows: [
          ['Heat Transfer Rate', 'Q', results.Q_kW.toFixed(4), 'kW'],
          ['Maximum Possible Heat Duty', 'Qmax', results.Qmax_kW.toFixed(4), 'kW'],
          ['Hot Outlet Temperature', 'Th,out', results.Th_out.toFixed(4), 'degC'],
          ['Cold Outlet Temperature', 'Tc,out', results.Tc_out.toFixed(4), 'degC'],
          ['Effectiveness', 'epsilon', results.effectiveness_pct.toFixed(4), '%'],
          ['Number of Transfer Units', 'NTU', results.NTU.toFixed(4), 'dimensionless'],
          ['Capacity Rate Ratio', 'Cr', results.Cr.toFixed(4), 'dimensionless'],
          ['Hot Capacity Rate', 'Ch', results.Ch_kW_K.toFixed(4), 'kW/K'],
          ['Cold Capacity Rate', 'Cc', results.Cc_kW_K.toFixed(4), 'kW/K'],
          ['Log-Mean Temp Difference', 'LMTD', results.LMTD.toFixed(4), 'degC'],
          ['First Law Residual', '|Qh-Qc|', results.energyBalanceResidual_W.toExponential(3), 'W'],
        ],
      },
      {
        title: 'Engineering Target Evaluation',
        headers: ['Metric', 'Value', 'Unit'],
        rows: [
          ['Target Variable', targetSpec.variable, ''],
          ['Target Temperature', targetSpec.targetTemp_C.toFixed(2), 'degC'],
          ['Calculated Temperature', targetEvaluation.calculatedTemp_C.toFixed(2), 'degC'],
          ['Difference (Calc - Target)', targetEvaluation.difference_C.toFixed(2), 'degC'],
          ['Status', targetEvaluation.statusLabel, ''],
          ['Thermodynamic Limit', targetEvaluation.thermodynamicLimit_C.toFixed(2), 'degC'],
          [
            'Required Area (at fixed U, flows)',
            targetEvaluation.requiredArea_m2 !== null
              ? targetEvaluation.requiredArea_m2.toFixed(2)
              : 'Unreachable',
            targetEvaluation.requiredArea_m2 !== null ? 'm^2' : '',
          ],
        ],
      },
      {
        title: 'Saved Scenario Comparison Runs',
        headers: ['Label', 'A (m^2)', 'U (W/m^2K)', 'Q (kW)', 'eps (%)', 'NTU', 'Cr', 'Th,out (C)', 'Tc,out (C)'],
        rows: savedScenarios.map((s) => [
          s.label,
          s.inputs.A,
          s.inputs.U,
          s.Q_kW.toFixed(2),
          s.effectiveness_pct.toFixed(2),
          s.NTU.toFixed(3),
          s.Cr.toFixed(3),
          s.Th_out.toFixed(2),
          s.Tc_out.toFixed(2),
        ]),
      },
    ]);
  };

  return (
    <LabWorkbenchShell
      labId="heat-exchanger"
      labCode="01"
      labTitle="Countercurrent Heat Exchanger Virtual Laboratory"
      labShortTitle="Heat Exchanger"
      presets={OPERATING_PRESETS.map((p) => ({ id: p.id, label: p.name }))}
      activePresetId={selectedPresetId}
      onSelectPreset={handleSelectPreset}
      onSaveRun={() => handleSaveCurrentScenario()}
      canSaveRun={results.isValid}
      onExportCsv={handleDownloadCsv}
      canExportCsv={results.isValid}
      onReset={handleReset}
      savedRunsCount={savedScenarios.length}
      alerts={
        <LabValidationAlerts
          issues={results.validationIssues}
          warningTitle="Educational Model Advisory (Simplified Constant-Property Calculation)"
        />
      }
      parameterPanel={
        <LabParameterPanel<HeatExchangerInputs>
          subtitle="Consistent SI inputs · instant $\varepsilon\text{–}\mathrm{NTU}$ update"
          groups={CONTROL_GROUPS}
          controls={PARAMETER_CONTROLS}
          values={inputs}
          onChange={handleInputChange}
          onReset={handleReset}
          footerContent={
            results.isValid ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg font-mono text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-emerald-800 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  First Law Verified
                </span>
                <span className="whitespace-nowrap">
                  <MathInline latex="|Q_h - Q_c|" /> = {results.energyBalanceResidual_W.toExponential(1)} W
                </span>
              </div>
            ) : null
          }
        />
      }
      simulateContent={
        <div className="space-y-4" data-testid="heat-exchanger-lab-workspace">
          {/* Primary 4 KPI Summary */}
          <div
            className="grid grid-cols-2 xl:grid-cols-4 gap-3"
            data-testid="results-dashboard"
          >
            <LabMetricCard
              label="Heat Transfer Rate ($Q$)"
              value={results.isValid ? `${results.Q_kW.toFixed(2)} kW` : '—'}
              subtext={`$Q_{\\max}$ = ${results.isValid ? `${results.Qmax_kW.toFixed(1)} kW` : '—'} · $UA$ = ${results.isValid ? `${(results.UA_W_K / 1000).toFixed(2)} kW/K` : '—'}`}
              testId="metric-heat-duty"
            />
            <LabMetricCard
              label="Effectiveness ($\\varepsilon$)"
              value={results.isValid ? `${results.effectiveness_pct.toFixed(2)}%` : '—'}
              subtext={`$\\mathrm{NTU}$ = ${results.isValid ? results.NTU.toFixed(3) : '—'} · $C_r$ = ${results.isValid ? results.Cr.toFixed(3) : '—'}`}
              testId="metric-effectiveness"
              valueClassName="text-lg sm:text-xl text-teal-700 dark:text-teal-400"
            />
            <LabMetricCard
              label="Hot Outlet ($T_{h,\\mathrm{out}}$)"
              value={results.isValid ? `${results.Th_out.toFixed(2)} °C` : '—'}
              subtext={`$\\Delta T_h$ = −${results.isValid ? results.deltaTh.toFixed(2) : '0.00'} °C`}
              testId="metric-hot-outlet"
              valueClassName="text-lg sm:text-xl text-rose-700 dark:text-rose-400"
            />
            <LabMetricCard
              label="Cold Outlet ($T_{c,\\mathrm{out}}$)"
              value={results.isValid ? `${results.Tc_out.toFixed(2)} °C` : '—'}
              subtext={`$\\Delta T_c$ = +${results.isValid ? results.deltaTc.toFixed(2) : '0.00'} °C`}
              testId="metric-cold-outlet"
              valueClassName="text-lg sm:text-xl text-sky-700 dark:text-sky-400"
            />
          </div>

          {/* Primary Interactive Process Schematic (Linked Probe) */}
          <HeatExchangerSchematic
            inputs={inputs}
            results={results}
            probePos={axialProbe.activeValue}
            onProbeChange={axialProbe.setProbe}
          />

          {/* Primary Axial Temperature Profile (Linked Probe) */}
          <HeatExchangerCharts
            section="primary"
            inputs={inputs}
            results={results}
            savedScenarios={savedScenarios}
            targetSpec={targetSpec}
            targetEvaluation={targetEvaluation}
            onSaveCurrentScenario={handleSaveCurrentScenario}
            onRemoveScenario={handleRemoveScenario}
            onLoadScenario={handleApplyGuidedInputs}
            onClearScenarios={handleClearScenarios}
            probePos={axialProbe.activeValue}
            onProbeChange={axialProbe.setProbe}
          />

          {/* Engineering Experiment Objective & Live Target Evaluation */}
          <HeatExchangerExperimentPanel
            inputs={inputs}
            results={results}
            targetSpec={targetSpec}
            evaluation={targetEvaluation}
            onChangeTargetVariable={handleChangeTargetVariable}
            onChangeTargetTemp={handleChangeTargetTemp}
          />

          {/* Secondary KPIs */}
          <LabAdditionalMetricsDisclosure
            count={2}
            summary="$\\mathrm{NTU}$, Capacity Ratio ($C_r$), and Stream Heat Capacity Rates ($C_h / C_c$)"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <LabMetricCard
                label="Number of Transfer Units ($\\mathrm{NTU}$)"
                value={results.isValid ? results.NTU.toFixed(3) : '—'}
                subtext={`Capacity Ratio $C_r$ = ${results.isValid ? results.Cr.toFixed(3) : '—'}`}
                testId="metric-ntu"
              />
              <LabMetricCard
                label="Heat Capacity Rates ($C_h / C_c$)"
                value={
                  results.isValid
                    ? `${results.Ch_kW_K.toFixed(2)} / ${results.Cc_kW_K.toFixed(2)} kW/K`
                    : '—'
                }
                subtext={`$C_{\\min}$ = ${results.isValid ? `${results.Cmin_kW_K.toFixed(2)} kW/K` : '—'} (${results.limitingStream})`}
                testId="metric-capacity-rates"
              />
            </div>
          </LabAdditionalMetricsDisclosure>
        </div>
      }
      analyzeContent={
        <HeatExchangerCharts
          section="analyze"
          inputs={inputs}
          results={results}
          savedScenarios={savedScenarios}
          targetSpec={targetSpec}
          targetEvaluation={targetEvaluation}
          onSaveCurrentScenario={handleSaveCurrentScenario}
          onRemoveScenario={handleRemoveScenario}
          onLoadScenario={handleApplyGuidedInputs}
          onClearScenarios={handleClearScenarios}
        />
      }
      learnContent={
        <div className="space-y-5" data-testid="learning-panel">
          {/* Live Physical Interpretation + Documented Assumptions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-teal-800 dark:text-teal-400 mb-1">
                  Live Engineering Interpretation
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white mb-3">
                  Physical Analysis of Current Operating State
                </h3>

                {results.isValid ? (
                  <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <p>
                      Under current conditions, the{' '}
                      <strong className="text-slate-900 dark:text-white">{results.limitingStream}</strong>{' '}
                      sets the minimum heat capacity rate (
                      <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        <MathInline latex="C_{\min}" /> = {results.Cmin_kW_K.toFixed(2)} kW/K
                      </span>
                      ) and bounds maximum duty (
                      <span className="font-mono text-xs">
                        <MathInline latex="Q_{\max}" /> = {results.Qmax_kW.toFixed(1)} kW
                      </span>
                      ).
                    </p>
                    <p>
                      At{' '}
                      <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        <MathInline latex="\mathrm{NTU}" /> = {results.NTU.toFixed(2)}
                      </span>{' '}
                      and{' '}
                      <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                        <MathInline latex="C_r" /> = {results.Cr.toFixed(3)}
                      </span>
                      , countercurrent flow achieves{' '}
                      <strong className="font-mono text-teal-700 dark:text-teal-400">
                        <MathInline latex="\varepsilon" /> = {results.effectiveness_pct.toFixed(1)}%
                      </strong>{' '}
                      (Q = {results.Q_kW.toFixed(1)} kW, LMTD = {results.LMTD.toFixed(2)} °C).
                    </p>
                    {results.Tc_out > results.Th_out ? (
                      <div className="text-teal-950 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-lg p-3 text-xs leading-relaxed">
                        <strong>
                          Temperature Cross Observed (<MathInline latex="T_{c,\mathrm{out}} > T_{h,\mathrm{out}}" />):
                        </strong>{' '}
                        Cold outlet ({results.Tc_out.toFixed(1)} °C) exceeds hot outlet ({results.Th_out.toFixed(1)} °C) by{' '}
                        {(results.Tc_out - results.Th_out).toFixed(1)} °C while{' '}
                        <MathInline latex="T_h(x) > T_c(x)" /> holds locally everywhere.
                      </div>
                    ) : (
                      <div className="text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs leading-relaxed">
                        <strong>No Temperature Cross:</strong> Hot outlet ({results.Th_out.toFixed(1)} °C) exits warmer than cold outlet ({results.Tc_out.toFixed(1)} °C).
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-rose-700 dark:text-rose-400 font-medium">
                    Simulation paused: resolve the physical input validation errors above.
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  Residual <MathInline latex="|Q_h - Q_c|" /> = {results.energyBalanceResidual_W.toExponential(2)} W
                </span>
                <span>First Law Verified</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <LabAssumptionsCard
                eyebrow="Model Scope & Limitations · Ideal Countercurrent $\varepsilon\text{–}\mathrm{NTU}$"
                title="Documented Engineering Assumptions"
                assumptions={HEAT_EXCHANGER_ASSUMPTIONS}
              />
            </div>
          </div>

          <LabTheoryDisclosureCard
            eyebrow="Conceptual Reference · Core Variables & Physical Meaning"
            title="Understanding the Effectiveness–NTU ($\varepsilon\text{–}\mathrm{NTU}$) Method"
            subtitle="When only inlet temperatures and exchanger size ($UA$) are given, the $\varepsilon\text{–}\mathrm{NTU}$ method solves for outlet temperatures directly without trial-and-error iteration."
            expandLabel="Expand Detailed Equations & Limiting Cases"
            collapseLabel="Hide Detailed Equations & Limiting Cases"
            concepts={[
              {
                title: 'Heat Capacity Rates ($C_h, C_c, C_r$)',
                body: (
                  <>
                    <MathInline latex="C = \dot{m} C_p" /> measures energy required per kelvin of
                    temperature change. <MathInline latex="C_r = C_{\min}/C_{\max}" /> ranges from{' '}
                    <MathInline latex="0" /> to <MathInline latex="1" />.
                  </>
                ),
              },
              {
                title: 'Transfer Units ($\\mathrm{NTU}$) & Effectiveness ($\\varepsilon$)',
                body: (
                  <>
                    <MathInline latex="\mathrm{NTU} = UA / C_{\min}" /> measures thermal size;{' '}
                    <MathInline latex="\varepsilon = Q / Q_{\max}" /> is the fraction of maximum
                    thermodynamic duty transferred.
                  </>
                ),
              },
              {
                title: 'Diminishing Returns of Area ($A$)',
                body: (
                  <>
                    As fluid temperatures converge along the exchanger, local driving force{' '}
                    <MathInline latex="\Delta T" /> shrinks—causing <MathInline latex="Q" /> to
                    level off asymptotically toward <MathInline latex="Q_{\max}" />.
                  </>
                ),
              },
              {
                title: 'Approach $\\Delta T$ & Temperature Cross',
                body: (
                  <>
                    Terminal approaches <MathInline latex="\Delta T_1" /> and{' '}
                    <MathInline latex="\Delta T_2" /> govern <MathInline latex="\mathrm{LMTD}" />.
                    Countercurrent flow permits <MathInline latex="T_{c,\mathrm{out}} > T_{h,\mathrm{out}}" />.
                  </>
                ),
              },
            ]}
            detailedBlocks={[
              {
                title: '01. Capacity Rates & Maximum Duty',
                subtitle:
                  'Convert specific heat from $\\mathrm{kJ/(kg\\cdot K)}$ to $\\mathrm{J/(kg\\cdot K)}$ internally:',
                equations: [
                  {
                    label: 'Stream Heat Capacity Rates',
                    latex: 'C_h = \\dot{m}_h C_{p,h}, \\quad C_c = \\dot{m}_c C_{p,c}',
                    equationNumber: '1',
                  },
                  {
                    label: 'Capacity Rate Ratio',
                    latex: 'C_{\\min} = \\min(C_h, C_c), \\quad C_r = \\frac{C_{\\min}}{C_{\\max}} \\in [0, 1]',
                    equationNumber: '2',
                  },
                  {
                    label: 'Thermodynamic Maximum Duty',
                    latex: 'Q_{\\max} = C_{\\min}\\left(T_{h,\\mathrm{in}} - T_{c,\\mathrm{in}}\\right)',
                    equationNumber: '3',
                    tone: 'teal',
                  },
                ],
                definitions: [
                  { symbolLatex: '\\dot{m}_h, \\dot{m}_c', description: 'Hot and cold mass flow rates', unitLatex: '\\mathrm{kg/s}' },
                  { symbolLatex: 'C_{\\min}, C_{\\max}', description: 'Smaller and larger capacity rates', unitLatex: '\\mathrm{W/K}' },
                ],
              },
              {
                title: '02. Ideal Countercurrent $\\varepsilon\\text{–}\\mathrm{NTU}$ Relations',
                subtitle: 'Analytical solution of steady-state 1D enthalpy balances:',
                equations: [
                  {
                    label: 'Number of Transfer Units',
                    latex: '\\mathrm{NTU} = \\frac{UA}{C_{\\min}}',
                    equationNumber: '4',
                  },
                  {
                    label: 'Countercurrent Effectiveness ($C_r < 1$)',
                    latex: '\\varepsilon = \\frac{1 - \\exp\\!\\left[-\\mathrm{NTU}(1 - C_r)\\right]}{1 - C_r \\exp\\!\\left[-\\mathrm{NTU}(1 - C_r)\\right]}',
                    equationNumber: '5',
                    tone: 'teal',
                  },
                  {
                    label: 'Balanced & Phase-Change Limits',
                    latex: '\\varepsilon\\big|_{C_r = 1} = \\frac{\\mathrm{NTU}}{1 + \\mathrm{NTU}}, \\quad \\varepsilon\\big|_{C_r \\to 0} = 1 - e^{-\\mathrm{NTU}}',
                    equationNumber: '6',
                  },
                ],
              },
              {
                title: '03. Terminal Outlets & Log-Mean $\\Delta T$',
                subtitle: 'First Law conservation guarantees $Q_h = Q_c = Q = UA\\,\\mathrm{LMTD}$:',
                equations: [
                  {
                    label: 'Actual Heat Transfer Rate',
                    latex: 'Q = \\varepsilon Q_{\\max}',
                    equationNumber: '7',
                    tone: 'teal',
                  },
                  {
                    label: 'Terminal Stream Outlet Temperatures',
                    latex: 'T_{h,\\mathrm{out}} = T_{h,\\mathrm{in}} - \\frac{Q}{C_h}, \\quad T_{c,\\mathrm{out}} = T_{c,\\mathrm{in}} + \\frac{Q}{C_c}',
                    equationNumber: '8',
                  },
                  {
                    label: 'Log-Mean Temperature Difference',
                    latex: '\\mathrm{LMTD} = \\frac{\\Delta T_1 - \\Delta T_2}{\\ln(\\Delta T_1 / \\Delta T_2)}',
                    equationNumber: '9',
                  },
                ],
              },
            ]}
          />

          <LabGuidedInquiryCard<HeatExchangerInputs>
            questions={GUIDED_EXPLORATION_QUESTIONS}
            onApplyInputs={handleApplyGuidedInputs}
            derivationHeading="Thermodynamic & Transport Derivation"
          />
        </div>
      }
    />
  );
}
