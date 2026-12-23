'use client';

import React, { useMemo, useState } from 'react';
import {
  DEFAULT_DISTILLATION_INPUTS,
  DISTILLATION_PRESETS,
  DistillationInputs,
  calculateDistillation,
} from '@/lib/distillation';
import { DISTILLATION_GUIDED_EXPLORATION_QUESTIONS } from '@/lib/labs-data';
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
import {
  DEFAULT_DISTILLATION_CONSTRAINTS,
  DistillationDesignConstraints,
  INTERNAL_FLOW_DISCLAIMER,
  evaluateDistillationDesign,
  evaluateDistillationScenarioComparisons,
  generateTargetAwareRefluxSensitivity,
} from '@/lib/distillation-experiment';
import { DistillationExperimentPanel } from './distillation-experiment-panel';
import { DistillationSchematic } from './distillation-schematic';
import {
  DistillationCharts,
  SavedDistillationScenario,
} from './distillation-charts';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

const DISTILLATION_CONTROL_GROUPS: LabControlGroup[] = [
  { id: 'feed-compositions', title: 'Feed & Product Compositions (Component A)' },
  { id: 'vle-reflux', title: 'VLE Volatility ($\\alpha$) & Operating Reflux ($R$)' },
  { id: 'feed-quality', title: 'Feed Thermal Condition ($q$-Line)' },
];

const DISTILLATION_CONTROLS: LabSliderControlConfig<
  Extract<keyof DistillationInputs, string>
>[] = [
  {
    key: 'feedFlow_kmol_h',
    label: 'Feed Molar Flow Rate',
    symbol: 'F',
    symbolLatex: 'F',
    unit: 'kmol/h',
    unitLatex: '\\mathrm{kmol/h}',
    min: 10,
    max: 500,
    step: 5,
    inputMin: 1,
    inputMax: 10000,
    inputStep: 'any',
    group: 'feed-compositions',
  },
  {
    key: 'feedComposition_zF',
    label: 'Feed Composition',
    symbol: 'zF',
    symbolLatex: 'z_F',
    unit: 'mol/mol',
    unitLatex: '\\mathrm{mol/mol}',
    min: 0.1,
    max: 0.9,
    step: 0.01,
    inputMin: 0.01,
    inputMax: 0.99,
    inputStep: 'any',
    group: 'feed-compositions',
    helperText: 'Must satisfy normal ordering: $0 < x_B < z_F < x_D < 1$',
  },
  {
    key: 'distillateComposition_xD',
    label: 'Distillate Purity',
    symbol: 'xD',
    symbolLatex: 'x_D',
    unit: 'mol/mol',
    unitLatex: '\\mathrm{mol/mol}',
    min: 0.6,
    max: 0.99,
    step: 0.01,
    inputMin: 0.02,
    inputMax: 0.999,
    inputStep: 'any',
    group: 'feed-compositions',
  },
  {
    key: 'bottomsComposition_xB',
    label: 'Bottoms Composition',
    symbol: 'xB',
    symbolLatex: 'x_B',
    unit: 'mol/mol',
    unitLatex: '\\mathrm{mol/mol}',
    min: 0.01,
    max: 0.4,
    step: 0.01,
    inputMin: 0.001,
    inputMax: 0.98,
    inputStep: 'any',
    group: 'feed-compositions',
  },
  {
    key: 'relativeVolatility_alpha',
    label: 'Relative Volatility',
    symbol: 'α',
    symbolLatex: '\\alpha',
    unit: 'dimensionless',
    min: 1.15,
    max: 6.0,
    step: 0.05,
    inputMin: 1.01,
    inputMax: 20,
    inputStep: 'any',
    group: 'vle-reflux',
    helperText: 'Constant VLE: $y^* = \\frac{\\alpha x}{1 + (\\alpha - 1)x}$ ($\\alpha > 1$)',
  },
  {
    key: 'refluxRatio_R',
    label: 'Operating Reflux Ratio',
    symbol: 'R',
    symbolLatex: 'R',
    unit: 'L / D',
    unitLatex: 'L/D',
    min: 0.5,
    max: 8.0,
    step: 0.05,
    inputMin: 0.05,
    inputMax: 50,
    inputStep: 'any',
    group: 'vle-reflux',
    helperText: 'Rectifying slope $L/V = R / (R + 1)$',
  },
  {
    key: 'feedQuality_q',
    label: 'Feed Thermal Quality',
    symbol: 'q',
    symbolLatex: 'q',
    unit: 'liquid frac.',
    min: 0.0,
    max: 1.0,
    step: 0.05,
    inputMin: 0.0,
    inputMax: 1.0,
    inputStep: 'any',
    group: 'feed-quality',
    helperText: '$q = 1.0$ sat. liquid · $0 < q < 1$ two-phase · $q = 0.0$ sat. vapor',
  },
];

const DISTILLATION_MODEL_ASSUMPTIONS = [
  {
    label: '1. Hypothetical binary mixture ($A$ & $B$)',
    detail: 'Light component $A$ more volatile than heavy component $B$; no multicomponent effects',
  },
  {
    label: '2. Constant relative volatility ($\\alpha > 1$)',
    detail: 'Ideal/near-ideal VLE $y^* = \\frac{\\alpha x}{1+(\\alpha-1)x}$; no azeotropes or strong nonidealities',
  },
  {
    label: '3. Constant Molar Overflow (CMO)',
    detail: 'Equal molar latent heats and negligible sensible/wall heat losses keep $L, V$ and $\\bar{L}, \\bar{V}$ constant',
  },
  {
    label: '4. Steady-state single-feed column',
    detail: 'One feed $F$ ($0 \\le q \\le 1$), one overhead distillate $D$, and one bottoms product $B$',
  },
  {
    label: '5. Ideal equilibrium stages',
    detail: 'Vapor and liquid leaving each stage are in complete thermodynamic equilibrium ($\\eta = 100\\%$)',
  },
  {
    label: '6. Condenser & reboiler convention',
    detail: 'Total condenser = $0$ equilibrium stages; Partial reboiler = $1$ equilibrium stage',
  },
  {
    label: '7. No tray hydraulics or $T$–$P$ profiles',
    detail: 'Flooding, weeping, entrainment, pressure drop, and stage temperatures are not modeled',
  },
];

const FEED_QUALITY_QUICK_OPTIONS = [
  { label: 'Sat. Liquid', shortDesc: 'q = 1.00', qValue: 1.0 },
  { label: 'Two-Phase', shortDesc: 'q = 0.50', qValue: 0.5 },
  { label: 'Sat. Vapor', shortDesc: 'q = 0.00', qValue: 0.0 },
];

function buildInitialDistillationScenario(): SavedDistillationScenario {
  const res = calculateDistillation(DEFAULT_DISTILLATION_INPUTS);
  return {
    id: 'distillation-baseline-default',
    label: 'Baseline (α=2.5, R=2.0, q=1.0)',
    inputs: { ...DEFAULT_DISTILLATION_INPUTS },
    distillateFlow_kmol_h: res.materialBalance.distillateFlow_kmol_h,
    bottomsFlow_kmol_h: res.materialBalance.bottomsFlow_kmol_h,
    minimumReflux_Rmin: res.minimumReflux.minimumRefluxRatio_Rmin,
    totalTheoreticalStages: res.stageCalculation.totalTheoreticalStages,
    fractionalTheoreticalStages: res.stageCalculation.fractionalTheoreticalStages,
    feedStageNumber: res.stageCalculation.feedStageNumber,
    feasibilityLabel: res.feasibilityLabel,
  };
}

export function DistillationLab() {
  const [inputs, setInputs] = useState<DistillationInputs>({
    ...DEFAULT_DISTILLATION_INPUTS,
  });
  const [designConstraints, setDesignConstraints] = useState<DistillationDesignConstraints>({
    ...DEFAULT_DISTILLATION_CONSTRAINTS,
  });
  const [selectedPresetId, setSelectedPresetId] = useState<string>('baseline-moderate-alpha');
  const [savedScenarios, setSavedScenarios] = useState<SavedDistillationScenario[]>(() => [
    buildInitialDistillationScenario(),
  ]);

  // Bidirectional stage hover probe linking McCabe-Thiele diagram <-> Distillation column trays
  const stageProbe = useLinkedProbe<number>();

  const results = useMemo(() => calculateDistillation(inputs), [inputs]);

  const designEvaluation = useMemo(
    () => evaluateDistillationDesign(inputs, results, designConstraints),
    [inputs, results, designConstraints]
  );

  const refluxSensitivity = useMemo(
    () => generateTargetAwareRefluxSensitivity(inputs, designConstraints, designEvaluation),
    [inputs, designConstraints, designEvaluation]
  );

  const scenarioComparison = useMemo(
    () =>
      evaluateDistillationScenarioComparisons(
        savedScenarios,
        inputs,
        results,
        designConstraints
      ),
    [savedScenarios, inputs, results, designConstraints]
  );

  const handleUpdateDesignConstraints = (patch: Partial<DistillationDesignConstraints>) => {
    setDesignConstraints((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const handleInputChange = (
    key: Extract<keyof DistillationInputs, string>,
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setSelectedPresetId('custom');
    setInputs((prev) => ({
      ...prev,
      [key]: parsed,
    }));
  };

  const handleQuickFeedQuality = (qVal: number) => {
    setSelectedPresetId('custom');
    setInputs((prev) => ({
      ...prev,
      feedQuality_q: qVal,
    }));
  };

  const handleReset = () => {
    setSelectedPresetId('baseline-moderate-alpha');
    setInputs({ ...DEFAULT_DISTILLATION_INPUTS });
    setDesignConstraints({ ...DEFAULT_DISTILLATION_CONSTRAINTS });
  };

  const handleSelectPreset = (presetId: string) => {
    const found = DISTILLATION_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSelectedPresetId(found.id);
      setInputs({ ...found.inputs });
    }
  };

  const handleApplyGuidedInputs = (guidedInputs: DistillationInputs) => {
    setSelectedPresetId('custom');
    setInputs({ ...guidedInputs });
  };

  const handleSaveCurrentScenario = (customLabel?: string) => {
    if (!results.isValid) return;
    const nextNumber = savedScenarios.length + 1;
    const trimmed = customLabel?.trim();
    const newScenario: SavedDistillationScenario = {
      id: `distillation-run-${Date.now()}`,
      label: trimmed
        ? trimmed
        : `Run #${nextNumber} (α=${inputs.relativeVolatility_alpha.toFixed(1)}, R=${inputs.refluxRatio_R.toFixed(2)}, q=${inputs.feedQuality_q.toFixed(1)})`,
      inputs: { ...inputs },
      distillateFlow_kmol_h: results.materialBalance.distillateFlow_kmol_h,
      bottomsFlow_kmol_h: results.materialBalance.bottomsFlow_kmol_h,
      minimumReflux_Rmin: results.minimumReflux.minimumRefluxRatio_Rmin,
      totalTheoreticalStages: results.stageCalculation.totalTheoreticalStages,
      fractionalTheoreticalStages: results.stageCalculation.fractionalTheoreticalStages,
      feedStageNumber: results.stageCalculation.feedStageNumber,
      feasibilityLabel: results.feasibilityLabel,
    };
    setSavedScenarios((prev) => [...prev, newScenario]);
  };

  const handleRemoveScenario = (id: string) => {
    setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearScenarios = () => {
    setSavedScenarios([buildInitialDistillationScenario()]);
  };

  const handleDownloadCsv = () => {
    if (!results.isValid) return;
    const { materialBalance, internalFlows, operatingLines, minimumReflux, stageCalculation } =
      results;
    const { operatingPointCheck, feasibilitySearch } = designEvaluation;
    const { requiredReflux, feasibleWindow } = feasibilitySearch;
    const evaluatedById = new Map(scenarioComparison.rows.map((r) => [r.id, r]));

    downloadSimulationCsv('entrolume-binary-distillation-mccabe-thiele', [
      {
        title: 'Entrolume — Binary Distillation Simulation Report (Generated Simulation Data, Not Experimental Measurements)',
        headers: ['Assumption / Convention', 'Specification'],
        rows: [
          ['Thermodynamic Model', 'Hypothetical binary mixture (A more volatile than B), Constant Relative Volatility alpha'],
          ['Column Flow Model', 'Steady-State Constant Molar Overflow (CMO), Adiabatic Column Sections'],
          ['Stage Convention', 'Total Condenser = 0 Equilibrium Stages; Partial Reboiler = 1 Equilibrium Stage (Ideal Theoretical Stages != Physical Trays)'],
          ['Internal Vapor Flow Scope', INTERNAL_FLOW_DISCLAIMER],
          ['Solver Feasibility Status', results.feasibilityLabel],
          ['Column Design Evaluation Status', designEvaluation.statusLabel],
        ],
      },
      {
        title: 'Column Design Constraints & Feasibility Evaluation',
        headers: ['Design Quantity', 'Value', 'Unit / Note'],
        rows: [
          ['Maximum Theoretical Stages (N_max)', designConstraints.maxTheoreticalStages, 'integer stages (incl. partial reboiler, excl. condenser)'],
          ['Maximum Allowable Reflux Ratio (R_max)', designConstraints.maxRefluxRatio.toFixed(3), 'L / D'],
          ['Current Operating-Point Status', operatingPointCheck.statusLabel, operatingPointCheck.meetsAllConstraints ? 'PASS' : 'FAIL'],
          ['Stage Budget Check', operatingPointCheck.stageCheck.pass === null ? 'Not Evaluated' : operatingPointCheck.stageCheck.pass ? 'PASS' : 'FAIL', operatingPointCheck.stageCheck.summary],
          ['Reflux Limit Check', operatingPointCheck.refluxCheck.pass === null ? 'Not Evaluated' : operatingPointCheck.refluxCheck.pass ? 'PASS' : 'FAIL', operatingPointCheck.refluxCheck.summary],
          ['Overall Feasibility Search', feasibilitySearch.statusLabel, feasibleWindow ? `Feasible R in [${feasibleWindow.minR.toFixed(3)}, ${feasibleWindow.maxR.toFixed(3)}]` : 'No feasible window within active R_max'],
          ['Estimated Min. Reflux for Stage Budget (R_req)', requiredReflux.found && requiredReflux.estimatedRequiredReflux_R !== null ? requiredReflux.estimatedRequiredReflux_R.toFixed(3) : 'None in explored range', 'distinct from infinite-stage R_min'],
          ['Explored Validated Reflux Domain', `[${requiredReflux.exploredMinR.toFixed(3)}, ${requiredReflux.exploredMaxR.toFixed(2)}]`, 'model search bounds'],
          ['Scenario Set Fair Comparability', scenarioComparison.isComparable ? 'Comparable (only R varies)' : scenarioComparison.comparisonWarning ?? 'Not Comparable', scenarioComparison.isComparable ? `${scenarioComparison.passingCount} of ${scenarioComparison.rows.length} runs meet active limits` : `Differs in: ${scenarioComparison.differingParameters.join('; ')}`],
        ],
      },
      {
        title: 'Operating Input Specifications',
        headers: ['Parameter', 'Symbol', 'Value', 'Unit'],
        rows: [
          ['Feed Molar Flow Rate', 'F', inputs.feedFlow_kmol_h, 'kmol/h'],
          ['Feed Light-Component Mole Fraction', 'zF', inputs.feedComposition_zF, 'mol/mol'],
          ['Distillate Light-Component Mole Fraction', 'xD', inputs.distillateComposition_xD, 'mol/mol'],
          ['Bottoms Light-Component Mole Fraction', 'xB', inputs.bottomsComposition_xB, 'mol/mol'],
          ['Relative Volatility', 'alpha', inputs.relativeVolatility_alpha, 'dimensionless'],
          ['Operating Reflux Ratio', 'R', inputs.refluxRatio_R, 'mol/mol (L/D)'],
          ['Feed Thermal Quality', 'q', inputs.feedQuality_q, 'dimensionless (0 <= q <= 1)'],
        ],
      },
      {
        title: 'Computed Material Balances, Operating Lines & Stage Requirements',
        headers: ['Quantity', 'Symbol', 'Value', 'Unit / Note'],
        rows: [
          ['Distillate Molar Flow Rate', 'D', materialBalance.distillateFlow_kmol_h.toFixed(4), 'kmol/h'],
          ['Bottoms Molar Flow Rate', 'B', materialBalance.bottomsFlow_kmol_h.toFixed(4), 'kmol/h'],
          ['Light Component Recovery in Distillate', 'Recovery_A', materialBalance.lightRecoveryInDistillate_pct.toFixed(2), '%'],
          ['Rectifying Liquid Flow', 'L', internalFlows.rectifyingLiquid_L_kmol_h.toFixed(4), 'kmol/h'],
          ['Rectifying Vapor Flow (CMO Circulation Indicator)', 'V', internalFlows.rectifyingVapor_V_kmol_h.toFixed(4), 'kmol/h (not kW heat duty)'],
          ['Stripping Liquid Flow', 'L_bar', internalFlows.strippingLiquid_Lbar_kmol_h.toFixed(4), 'kmol/h'],
          ['Stripping Vapor Flow (CMO Circulation Indicator)', 'V_bar', internalFlows.strippingVapor_Vbar_kmol_h.toFixed(4), 'kmol/h (not kW heat duty)'],
          ['Minimum Reflux Ratio', 'R_min', minimumReflux.minimumRefluxRatio_Rmin !== null ? minimumReflux.minimumRefluxRatio_Rmin.toFixed(4) : 'N/A', 'L_min / D'],
          ['Operating-to-Minimum Reflux Ratio', 'R / R_min', minimumReflux.operatingToMinRefluxRatio !== null ? minimumReflux.operatingToMinRefluxRatio.toFixed(4) : 'N/A', 'dimensionless'],
          ['Fenske Minimum Stages (Total Reflux)', 'N_min', minimumReflux.fenskeMinimumStages_Nmin !== null ? minimumReflux.fenskeMinimumStages_Nmin.toFixed(4) : 'N/A', 'stages'],
          ['Operating-Line Feed Intersection', '(x_int, y_int)', `(${operatingLines.intersection_x.toFixed(4)}, ${operatingLines.intersection_y.toFixed(4)})`, 'mol/mol'],
          ['Total Theoretical Equilibrium Stages (Integer)', 'N_total', stageCalculation.totalTheoreticalStages !== null ? stageCalculation.totalTheoreticalStages : 'Unresolved / Pinched', 'includes partial reboiler'],
          ['Column Theoretical Trays', 'N_trays', stageCalculation.columnTheoreticalTrays !== null ? stageCalculation.columnTheoreticalTrays : 'Unresolved / Pinched', 'excludes partial reboiler'],
          ['Fractional Theoretical Stage Requirement', 'N_frac', stageCalculation.fractionalTheoreticalStages !== null ? stageCalculation.fractionalTheoreticalStages.toFixed(4) : 'Unresolved / Pinched', 'stages'],
          ['Optimal Feed Stage Location', 'N_F', stageCalculation.feedStageNumber !== null ? stageCalculation.feedStageNumber : 'Unresolved / Pinched', 'counted from top = 1'],
        ],
      },
      {
        title: 'McCabe-Thiele Equilibrium Stage Stepping Coordinates',
        headers: ['Stage Number', 'Column Section', 'Entering Vapor y_n', 'Equilibrium Liquid x_n*', 'Next Operating Vapor y_{n+1}', 'Stage Fraction'],
        rows: stageCalculation.stages.map((st) => [
          st.stageNumber,
          st.section.toUpperCase(),
          st.y_in.toFixed(4),
          st.x_eq.toFixed(4),
          st.y_next.toFixed(4),
          st.stageEfficiencyFraction.toFixed(4),
        ]),
      },
      {
        title: 'Saved Scenario Comparison Runs (Evaluated Against Active Constraints)',
        headers: ['Scenario Label', 'alpha', 'q', 'R', 'R_min', 'zF', 'xD', 'xB', 'D (kmol/h)', 'B (kmol/h)', 'V (kmol/h)', 'N_total', 'N_frac', 'Feed Stage NF', 'Design Status'],
        rows: savedScenarios.map((s) => {
          const evalRow = evaluatedById.get(s.id);
          return [
            s.label,
            s.inputs.relativeVolatility_alpha.toFixed(2),
            s.inputs.feedQuality_q.toFixed(2),
            s.inputs.refluxRatio_R.toFixed(2),
            s.minimumReflux_Rmin !== null ? s.minimumReflux_Rmin.toFixed(3) : 'N/A',
            s.inputs.feedComposition_zF.toFixed(2),
            s.inputs.distillateComposition_xD.toFixed(2),
            s.inputs.bottomsComposition_xB.toFixed(2),
            s.distillateFlow_kmol_h.toFixed(2),
            s.bottomsFlow_kmol_h.toFixed(2),
            evalRow ? evalRow.rectifyingVapor_V_kmol_h.toFixed(2) : 'N/A',
            s.totalTheoreticalStages ?? (evalRow?.operatingPointStatus === 'unconverged_stages' ? 'Unconverged' : 'Pinched'),
            s.fractionalTheoreticalStages !== null ? s.fractionalTheoreticalStages.toFixed(2) : (evalRow?.operatingPointStatus === 'unconverged_stages' ? 'Unconverged' : 'Pinched'),
            s.feedStageNumber ?? 'N/A',
            evalRow ? evalRow.statusLabel : s.feasibilityLabel,
          ];
        }),
      },
    ]);
  };

  const { materialBalance, internalFlows, operatingLines, minimumReflux, stageCalculation } =
    results;

  return (
    <div data-testid="distillation-lab-workspace">
      <LabWorkbenchShell
        labId="distillation"
        labCode="04"
        labTitle="Distillation & Separation Processes Virtual Laboratory"
        labShortTitle="Distillation"
        presets={DISTILLATION_PRESETS.map((p) => ({ id: p.id, label: p.label }))}
        activePresetId={selectedPresetId === 'custom' ? '' : selectedPresetId}
        onSelectPreset={handleSelectPreset}
        onSaveRun={() => handleSaveCurrentScenario()}
        canSaveRun={results.isValid}
        onExportCsv={handleDownloadCsv}
        canExportCsv={results.isValid}
        onReset={handleReset}
        savedRunsCount={savedScenarios.length}
        parameterPanel={
          <div className="lg:col-span-4 min-w-0 space-y-3 lg:sticky lg:top-16 lg:max-h-[calc(100vh-4.75rem)] lg:overflow-y-auto subtle-scrollbar">
            {/* Quick-Select Feed Thermal Condition (q) Card */}
            <div
              className="bg-slate-50/85 dark:bg-slate-900/80 border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 space-y-2"
              data-testid="feed-quality-quick-selector"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Feed Thermal Quality (<MathInline latex="q" />-Line)
                </h2>
                <span className="text-[11px] font-mono text-indigo-700 dark:text-indigo-400 font-semibold">
                  <MathInline latex="q" /> = {inputs.feedQuality_q.toFixed(2)}
                </span>
              </div>
              <div
                className="grid grid-cols-3 gap-1.5"
                role="group"
                aria-label="Feed Thermal Quality Preset"
              >
                {FEED_QUALITY_QUICK_OPTIONS.map((opt) => {
                  const isActive = Math.abs(inputs.feedQuality_q - opt.qValue) < 1e-4;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      data-testid={`quick-q-btn-${Math.round(opt.qValue * 100)}`}
                      onClick={() => handleQuickFeedQuality(opt.qValue)}
                      aria-pressed={isActive}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white dark:bg-slate-950/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="text-[11px] font-semibold leading-tight">{opt.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 font-mono ${
                          isActive ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.shortDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <LabParameterPanel<DistillationInputs>
              className="lg:static lg:max-h-none lg:overflow-visible"
              subtitle="Molar flow ($\mathrm{kmol/h}$) & mole fraction inputs"
              groups={DISTILLATION_CONTROL_GROUPS}
              controls={DISTILLATION_CONTROLS}
              values={inputs}
              onChange={handleInputChange}
              onReset={handleReset}
              footerContent={
                results.isValid ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg font-mono text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-slate-900 dark:text-slate-100">
                      {stageCalculation.converged ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      {results.feasibilityLabel}
                    </span>
                    <span>
                      <MathInline latex="R_{\min}" /> ={' '}
                      {minimumReflux.minimumRefluxRatio_Rmin !== null
                        ? minimumReflux.minimumRefluxRatio_Rmin.toFixed(3)
                        : '—'}
                    </span>
                  </div>
                ) : null
              }
            />
          </div>
        }
        alerts={
          <LabValidationAlerts
            issues={results.validationIssues}
            warningTitle="Distillation Feasibility & Pinch Advisory"
          />
        }
        simulateContent={
          <div className="space-y-4">
            {/* Primary 4 KPI Summary */}
            <div
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
              data-testid="distillation-results-dashboard"
            >
              <LabMetricCard
                label="Theoretical Stages ($N$)"
                value={
                  !results.isValid
                    ? '—'
                    : stageCalculation.converged &&
                      stageCalculation.totalTheoreticalStages !== null &&
                      stageCalculation.fractionalTheoreticalStages !== null
                    ? `${stageCalculation.totalTheoreticalStages} (${stageCalculation.fractionalTheoreticalStages.toFixed(2)})`
                    : 'Pinched / Unresolved'
                }
                subtext={
                  !results.isValid
                    ? '—'
                    : stageCalculation.converged &&
                      stageCalculation.columnTheoreticalTrays !== null
                    ? `${stageCalculation.columnTheoreticalTrays} trays + 1 partial reboiler`
                    : 'Increase reflux ratio $R$ above $R_{\\min}$'
                }
                testId="metric-theoretical-stages"
                valueClassName={
                  results.isValid && !stageCalculation.converged
                    ? 'text-lg text-amber-700 dark:text-amber-400'
                    : 'text-xl sm:text-2xl text-indigo-700 dark:text-indigo-400'
                }
              />
              <LabMetricCard
                label="Optimal Feed Stage ($N_F$)"
                value={
                  !results.isValid
                    ? '—'
                    : stageCalculation.converged && stageCalculation.feedStageNumber !== null
                    ? `Stage ${stageCalculation.feedStageNumber}`
                    : 'Unresolved'
                }
                subtext={
                  !results.isValid
                    ? '—'
                    : stageCalculation.converged &&
                      stageCalculation.rectifyingStageCount !== null &&
                      stageCalculation.strippingStageCount !== null
                    ? `${stageCalculation.rectifyingStageCount} rectifying · ${stageCalculation.strippingStageCount} stripping/reb.`
                    : 'Requires feasible staircase'
                }
                testId="metric-feed-stage"
              />
              <LabMetricCard
                label="Operating Reflux ($R = L/D$)"
                value={results.isValid ? `${inputs.refluxRatio_R.toFixed(2)}` : '—'}
                subtext={
                  results.isValid && minimumReflux.operatingToMinRefluxRatio !== null
                    ? `${minimumReflux.operatingToMinRefluxRatio.toFixed(2)}× $R_{\\min}$ · $L/V = ${operatingLines.rectifyingSlope.toFixed(3)}$`
                    : '—'
                }
                testId="metric-operating-reflux"
              />
              <LabMetricCard
                label="Minimum Reflux ($R_{\min}$)"
                value={
                  results.isValid && minimumReflux.minimumRefluxRatio_Rmin !== null
                    ? `${minimumReflux.minimumRefluxRatio_Rmin.toFixed(3)}`
                    : '—'
                }
                subtext={
                  results.isValid &&
                  minimumReflux.pinch_x !== null &&
                  minimumReflux.pinch_y !== null
                    ? `Pinch $(${minimumReflux.pinch_x.toFixed(3)}, ${minimumReflux.pinch_y.toFixed(3)})$`
                    : '—'
                }
                testId="metric-minimum-reflux"
              />
            </div>

            {/* Column Design Objective Scorecard */}
            <DistillationExperimentPanel
              inputs={inputs}
              results={results}
              constraints={designConstraints}
              evaluation={designEvaluation}
              onUpdateConstraints={handleUpdateDesignConstraints}
            />

            {/* Primary Interactive McCabe–Thiele Diagram (Linked to Column Trays) */}
            <DistillationCharts
              inputs={inputs}
              results={results}
              savedScenarios={savedScenarios}
              onSaveCurrentScenario={handleSaveCurrentScenario}
              onRemoveScenario={handleRemoveScenario}
              onLoadScenario={handleApplyGuidedInputs}
              onClearScenarios={handleClearScenarios}
              renderSection="diagram"
              activeStageNumber={stageProbe.activeValue}
              onHoverStage={stageProbe.setProbe}
            />

            {/* Interactive Column Schematic (Linked to McCabe–Thiele Stages) */}
            <DistillationSchematic
              inputs={inputs}
              results={results}
              activeStageNumber={stageProbe.activeValue}
              onHoverStage={stageProbe.setProbe}
            />

            {/* Collapsible Secondary KPIs */}
            <LabAdditionalMetricsDisclosure
              count={5}
              summary="Distillate & Bottoms Flows ($D, B$), Fenske $N_{\\min}$, Internal Flows, and Balance Check"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 pt-2">
                <LabMetricCard
                  label="Distillate Molar Flow ($D$)"
                  value={
                    results.isValid
                      ? `${materialBalance.distillateFlow_kmol_h.toFixed(2)} kmol/h`
                      : '—'
                  }
                  subtext={
                    results.isValid
                      ? `$x_D = ${inputs.distillateComposition_xD.toFixed(3)}$ · $A$ Recovery: ${materialBalance.lightRecoveryInDistillate_pct.toFixed(1)}%`
                      : '—'
                  }
                  testId="metric-distillate-flow"
                />
                <LabMetricCard
                  label="Bottoms Molar Flow ($B$)"
                  value={
                    results.isValid
                      ? `${materialBalance.bottomsFlow_kmol_h.toFixed(2)} kmol/h`
                      : '—'
                  }
                  subtext={
                    results.isValid
                      ? `$x_B = ${inputs.bottomsComposition_xB.toFixed(3)}$ · Feed $F = ${inputs.feedFlow_kmol_h.toFixed(1)}\\,\\mathrm{kmol/h}$`
                      : '—'
                  }
                  testId="metric-bottoms-flow"
                />
                <LabMetricCard
                  label="Relative Volatility ($\alpha$) & Fenske $N_{\min}$"
                  value={
                    results.isValid ? `α = ${inputs.relativeVolatility_alpha.toFixed(2)}` : '—'
                  }
                  subtext={
                    results.isValid && minimumReflux.fenskeMinimumStages_Nmin !== null
                      ? `Fenske $N_{\\min}$ ($R \\to \\infty$) = ${minimumReflux.fenskeMinimumStages_Nmin.toFixed(2)} stages`
                      : '—'
                  }
                  testId="metric-volatility-fenske"
                />
                <LabMetricCard
                  label="Internal Column Section Flows"
                  value={
                    results.isValid
                      ? `V = ${internalFlows.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h`
                      : '—'
                  }
                  subtext={
                    results.isValid
                      ? `$L = ${internalFlows.rectifyingLiquid_L_kmol_h.toFixed(1)}$ · $\\bar{L} = ${internalFlows.strippingLiquid_Lbar_kmol_h.toFixed(1)}$ · $\\bar{V} = ${internalFlows.strippingVapor_Vbar_kmol_h.toFixed(1)}$`
                      : '—'
                  }
                  testId="metric-internal-flows"
                />
                <LabMetricCard
                  label="Material Balance & Feasibility"
                  value={
                    !results.isValid
                      ? 'Invalid'
                      : materialBalance.isBalanced
                      ? 'Balanced (0.00 Δ)'
                      : 'Check Balance'
                  }
                  subtext={
                    results.isValid
                      ? `$F = D + B$ (${materialBalance.feedFlow_kmol_h.toFixed(1)} kmol/h) · ${operatingLines.feedRegimeLabel}`
                      : '—'
                  }
                  testId="metric-material-balance"
                />
              </div>
            </LabAdditionalMetricsDisclosure>
          </div>
        }
        analyzeContent={
          <div className="space-y-5">
            <DistillationCharts
              inputs={inputs}
              results={results}
              savedScenarios={savedScenarios}
              onSaveCurrentScenario={handleSaveCurrentScenario}
              onRemoveScenario={handleRemoveScenario}
              onLoadScenario={handleApplyGuidedInputs}
              onClearScenarios={handleClearScenarios}
              renderSection="secondary"
              designConstraints={designConstraints}
              designEvaluation={designEvaluation}
              refluxSensitivity={refluxSensitivity}
              scenarioComparison={scenarioComparison}
            />

            {/* Live Physical Interpretation Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400 mb-1">
                  Live McCabe–Thiele Column Interpretation
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Physical Analysis of Current Binary Separation State
                </h3>

                {results.isValid ? (
                  <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <p>
                      Separating{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        <MathInline latex="F" /> = {inputs.feedFlow_kmol_h.toFixed(1)} kmol/h
                      </strong>{' '}
                      of feed (<MathInline latex="z_F" /> ={' '}
                      <span className="font-mono">{inputs.feedComposition_zF.toFixed(2)}</span>)
                      into distillate (<MathInline latex="x_D" /> ={' '}
                      <span className="font-mono">{inputs.distillateComposition_xD.toFixed(2)}</span>)
                      and bottoms (<MathInline latex="x_B" /> ={' '}
                      <span className="font-mono">{inputs.bottomsComposition_xB.toFixed(2)}</span>)
                      yields{' '}
                      <strong className="font-mono text-indigo-700 dark:text-indigo-400">
                        <MathInline latex="D" /> = {materialBalance.distillateFlow_kmol_h.toFixed(2)} kmol/h
                      </strong>{' '}
                      and{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        <MathInline latex="B" /> = {materialBalance.bottomsFlow_kmol_h.toFixed(2)} kmol/h
                      </strong>
                      , recovering{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        {materialBalance.lightRecoveryInDistillate_pct.toFixed(1)}%
                      </strong>{' '}
                      of Component A in the overhead distillate.
                    </p>

                    <p>
                      At relative volatility{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        <MathInline latex="\alpha" /> = {inputs.relativeVolatility_alpha.toFixed(2)}
                      </span>{' '}
                      and feed quality{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        <MathInline latex="q" /> = {inputs.feedQuality_q.toFixed(2)}
                      </span>
                      , the minimum reflux ratio is{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        <MathInline latex="R_{\min}" /> ={' '}
                        {minimumReflux.minimumRefluxRatio_Rmin !== null
                          ? minimumReflux.minimumRefluxRatio_Rmin.toFixed(3)
                          : '—'}
                      </strong>{' '}
                      and the Fenske total-reflux minimum stage limit is{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        <MathInline latex="N_{\min}" /> ={' '}
                        {minimumReflux.fenskeMinimumStages_Nmin !== null
                          ? minimumReflux.fenskeMinimumStages_Nmin.toFixed(2)
                          : '—'}
                      </strong>
                      .
                    </p>

                    {stageCalculation.converged &&
                    stageCalculation.totalTheoreticalStages !== null &&
                    stageCalculation.fractionalTheoreticalStages !== null ? (
                      <p>
                        Operating at{' '}
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          <MathInline latex="R" /> = {inputs.refluxRatio_R.toFixed(2)} (
                          {(minimumReflux.operatingToMinRefluxRatio ?? 1).toFixed(2)}×{' '}
                          <MathInline latex="R_{\min}" />)
                        </span>{' '}
                        requires{' '}
                        <strong className="font-mono text-indigo-700 dark:text-indigo-400">
                          {stageCalculation.totalTheoreticalStages} graphical equilibrium stages (
                          {stageCalculation.fractionalTheoreticalStages.toFixed(2)} fractional stages)
                        </strong>{' '}
                        with optimal feed entry at{' '}
                        <strong className="font-mono text-slate-900 dark:text-slate-100">
                          Stage <MathInline latex="N_F" /> = {stageCalculation.feedStageNumber}
                        </strong>{' '}
                        ({stageCalculation.columnTheoreticalTrays} theoretical column trays plus 1
                        partial reboiler).
                      </p>
                    ) : (
                      <p className="text-amber-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-xs">
                        <strong>Pinch / Non-Convergence Notice:</strong>{' '}
                        {stageCalculation.terminationReason}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-rose-700 dark:text-rose-400 font-medium">
                    Simulation paused: resolve the composition ordering or parameter validation errors
                    above to compute column material balances and McCabe–Thiele stages.
                  </p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>Constant Relative Volatility · Constant Molar Overflow</span>
                <span>Total Condenser (0) · Partial Reboiler (1)</span>
              </div>
            </div>
          </div>
        }
        learnContent={
          <div className="space-y-5" data-testid="distillation-learning-panel">
            <LabAssumptionsCard
              eyebrow="Model Scope & Limitations · Ideal Binary Distillation"
              title="Documented Engineering Assumptions"
              assumptions={DISTILLATION_MODEL_ASSUMPTIONS}
            />

            <LabTheoryDisclosureCard
              eyebrow="Conceptual Reference · McCabe–Thiele Equations"
              title="Understanding VLE, Operating Lines, $q$-Line, and Stage Stepping"
              subtitle="From constant-relative-volatility phase equilibrium and Constant Molar Overflow balances to minimum reflux pinch points $R_{\min}$ and Fenske limits $N_{\min}$."
              expandLabel="Expand McCabe–Thiele Equations"
              collapseLabel="Hide McCabe–Thiele Equations"
              concepts={[
                {
                  title: 'Vapor–Liquid Equilibrium (VLE)',
                  body: (
                    <>
                      Constant relative volatility <MathInline latex="\alpha > 1" /> gives{' '}
                      <MathInline latex="y^* = \frac{\alpha x}{1 + (\alpha - 1)x}" />. As{' '}
                      <MathInline latex="\alpha \to 1" />, <MathInline latex="y^* \to x" /> and
                      separation becomes increasingly difficult.
                    </>
                  ),
                },
                {
                  title: 'Rectifying & Stripping Lines',
                  body: (
                    <>
                      Under Constant Molar Overflow, rectifying slope is{' '}
                      <MathInline latex="\frac{L}{V} = \frac{R}{R + 1}" /> through{' '}
                      <MathInline latex="(x_D, x_D)" /> and stripping slope is{' '}
                      <MathInline latex="\frac{\bar{L}}{\bar{V}}" /> through{' '}
                      <MathInline latex="(x_B, x_B)" />.
                    </>
                  ),
                },
                {
                  title: 'Feed Quality & q-Line',
                  body: (
                    <>
                      Feed thermal quality <MathInline latex="q" /> sets the <MathInline latex="q" />
                      -line slope <MathInline latex="\frac{q}{q - 1}" /> through{' '}
                      <MathInline latex="(z_F, z_F)" />, governing where the two operating lines
                      intersect.
                    </>
                  ),
                },
                {
                  title: 'Minimum Reflux & Fenske Limit',
                  body: (
                    <>
                      At <MathInline latex="R = R_{\min}" />, the operating lines touch the VLE curve
                      (pinch, <MathInline latex="N \to \infty" />). At total reflux (
                      <MathInline latex="R \to \infty" />), stages reach Fenske{' '}
                      <MathInline latex="N_{\min}" />.
                    </>
                  ),
                },
              ]}
              detailedBlocks={[
                {
                  title: '01. Vapor–Liquid Equilibrium & Fenske Equation',
                  subtitle: 'Constant relative volatility $\\alpha = \\frac{y_A / x_A}{y_B / x_B}$ across column stages:',
                  equations: [
                    { latex: 'y^*(x) = \\frac{\\alpha x}{1 + (\\alpha - 1)x}', equationNumber: '4.1', tone: 'teal' },
                    { latex: 'x^*(y) = \\frac{y}{\\alpha - (\\alpha - 1)y}', equationNumber: '4.2' },
                    {
                      latex: 'N_{\\min} = \\frac{\\ln\\left[\\left(\\frac{x_D}{1 - x_D}\\right)\\left(\\frac{1 - x_B}{x_B}\\right)\\right]}{\\ln(\\alpha)}',
                      equationNumber: '4.3',
                      tone: 'muted',
                    },
                  ],
                  definitions: [
                    { symbolLatex: 'x,\\, y^*(x)', description: 'Liquid and equilibrium vapor mole fractions of light component A', unitLatex: '\\mathrm{mol/mol}' },
                    { symbolLatex: '\\alpha', description: 'Relative volatility of light component A to heavy component B', unitLatex: '\\text{dimensionless}' },
                    { symbolLatex: 'N_{\\min}', description: 'Fenske minimum theoretical equilibrium stages at total reflux ($R \\to \\infty$)', unitLatex: '\\text{stages}' },
                  ],
                },
                {
                  title: '02. Overall Material Balances & Rectifying Line',
                  subtitle: 'Steady-state total and light-component balances around column and condenser:',
                  equations: [
                    { latex: 'F = D + B, \\qquad F z_F = D x_D + B x_B', equationNumber: '4.4' },
                    { latex: 'D = F \\frac{z_F - x_B}{x_D - x_B}, \\qquad B = F - D', equationNumber: '4.5', tone: 'teal' },
                    { latex: 'y_{\\mathrm{ROL}}(x) = \\frac{R}{R + 1} x + \\frac{x_D}{R + 1}', equationNumber: '4.6' },
                  ],
                  definitions: [
                    { symbolLatex: 'F,\\, D,\\, B', description: 'Feed, distillate, and bottoms molar flow rates', unitLatex: '\\mathrm{kmol/h}' },
                    { symbolLatex: 'z_F,\\, x_D,\\, x_B', description: 'Feed, distillate, and bottoms mole fractions of component A', unitLatex: '\\mathrm{mol/mol}' },
                    { symbolLatex: 'R = L/D', description: 'External operating reflux ratio returned to top tray', unitLatex: '\\mathrm{mol/mol}' },
                  ],
                },
                {
                  title: '03. Feed $q$-Line & Stripping Operating Line',
                  subtitle: 'Transition across the feed stage under Constant Molar Overflow ($0 \\le q \\le 1$):',
                  equations: [
                    { latex: '\\bar{L} = L + qF, \\quad \\bar{V} = V - (1 - q)F', equationNumber: '4.7' },
                    { latex: 'y_q(x) = \\frac{q}{q - 1} x - \\frac{z_F}{q - 1} \\quad (q \\ne 1)', equationNumber: '4.8', tone: 'teal' },
                    { latex: 'y_{\\mathrm{SOL}}(x) = \\frac{\\bar{L}}{\\bar{V}} x - \\frac{B}{\\bar{V}} x_B', equationNumber: '4.9', tone: 'muted' },
                  ],
                  definitions: [
                    { symbolLatex: 'q', description: 'Feed thermal quality (moles of saturated liquid formed on feed tray per mole of feed)', unitLatex: '\\text{dimensionless}' },
                    { symbolLatex: 'L,\\, V,\\, \\bar{L},\\, \\bar{V}', description: 'Rectifying and stripping internal liquid and vapor molar flow rates', unitLatex: '\\mathrm{kmol/h}' },
                  ],
                },
              ]}
            />

            <LabGuidedInquiryCard<DistillationInputs>
              questions={DISTILLATION_GUIDED_EXPLORATION_QUESTIONS}
              onApplyInputs={handleApplyGuidedInputs}
              derivationHeading="McCabe–Thiele & Binary Distillation Derivation"
            />
          </div>
        }
      />
    </div>
  );
}
