'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_REACTION_ENGINEERING_INPUTS,
  REACTION_ENGINEERING_PRESETS,
  ReactionEngineeringInputs,
  ReactorType,
  calculateReactionEngineering,
  generateBatchTimeSeries,
} from '@/lib/reaction-engineering';
import {
  DEFAULT_REACTION_CONSTRAINTS,
  ReactionDesignConstraints,
  evaluateReactionDesign,
} from '@/lib/reaction-engineering-experiment';
import { REACTION_GUIDED_EXPLORATION_QUESTIONS } from '@/lib/labs-data';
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
  useStudioMotion,
} from '@/components/lab-shared';
import { useLinkedProbe } from '@/components/lab-shared/viz';
import { ReactionEngineeringSchematic } from './reaction-engineering-schematic';
import {
  ReactionEngineeringCharts,
  SavedReactionScenario,
} from './reaction-engineering-charts';
import { ReactionEngineeringExperimentPanel } from './reaction-engineering-experiment-panel';
import { CheckCircle2, Info } from 'lucide-react';

const REACTION_CONTROL_GROUPS: LabControlGroup[] = [
  { id: 'kinetics', title: 'Reaction Kinetics ($A \\rightarrow B$, First-Order)' },
  { id: 'batch-op', title: 'Batch Vessel & Reaction Time' },
  { id: 'continuous-op', title: 'Continuous Reactor Sizing & Flow' },
  { id: 'design-target', title: 'Target Conversion Design Goal' },
];

type ReactionNumericField = Exclude<
  Extract<keyof ReactionEngineeringInputs, string>,
  'reactorType'
>;

const ALL_REACTION_CONTROLS: LabSliderControlConfig<
  Extract<keyof ReactionEngineeringInputs, string>
>[] = [
  {
    key: 'initialConcentration_mol_m3',
    label: 'Initial Concentration',
    symbol: 'CA0',
    symbolLatex: 'C_{A,0}',
    unit: 'mol/m³',
    unitLatex: '\\mathrm{mol/m^3}',
    min: 100,
    max: 3000,
    step: 50,
    inputMin: 1,
    inputMax: 20000,
    inputStep: 'any',
    group: 'kinetics',
  },
  {
    key: 'rateConstant_per_s',
    label: 'Rate Constant',
    symbol: 'k',
    symbolLatex: 'k',
    unit: 's⁻¹',
    unitLatex: '\\mathrm{s^{-1}}',
    min: 0,
    max: 0.2,
    step: 0.002,
    inputMin: 0,
    inputMax: 10,
    inputStep: 'any',
    group: 'kinetics',
    helperText: 'Irreversible first-order kinetics: $-r_A = k C_A$ (isothermal)',
  },
  {
    key: 'batchTime_s',
    label: 'Batch Reaction Time',
    symbol: 't',
    symbolLatex: 't',
    unit: 's',
    unitLatex: '\\mathrm{s}',
    min: 0,
    max: 300,
    step: 5,
    inputMin: 0,
    inputMax: 10000,
    inputStep: 'any',
    group: 'batch-op',
    helperText: 'Active reaction time only (excludes filling, emptying & cleaning)',
  },
  {
    key: 'reactorVolume_m3',
    label: 'Reactor Volume',
    symbol: 'V',
    symbolLatex: 'V',
    unit: 'm³',
    unitLatex: '\\mathrm{m^3}',
    min: 0,
    max: 10,
    step: 0.1,
    inputMin: 0,
    inputMax: 500,
    inputStep: 'any',
    group: 'continuous-op',
  },
  {
    key: 'volumetricFlowRate_m3_s',
    label: 'Volumetric Flow Rate',
    symbol: 'q',
    symbolLatex: 'q',
    unit: 'm³/s',
    unitLatex: '\\mathrm{m^3/s}',
    min: 0.002,
    max: 0.1,
    step: 0.002,
    inputMin: 0.0001,
    inputMax: 50,
    inputStep: 'any',
    group: 'continuous-op',
  },
  {
    key: 'targetConversion_pct',
    label: 'Target Conversion',
    symbol: 'X_target',
    symbolLatex: 'X_{\\mathrm{target}}',
    unit: '%',
    min: 5,
    max: 100,
    step: 1,
    inputMin: 0,
    inputMax: 100,
    inputStep: 'any',
    group: 'design-target',
    helperText: '$100\\%$ conversion is an asymptotic limit requiring infinite $t$ or $V$',
  },
];

const REACTION_MODEL_ASSUMPTIONS = [
  {
    label: '1. Single irreversible reaction',
    detail: '$A \\rightarrow B$ only; no reverse equilibrium or side reactions',
  },
  {
    label: '2. First-order kinetics',
    detail: 'Rate law $-r_A = k C_A$ with constant $k$ at fixed $T$',
  },
  {
    label: '3. Isothermal & constant density',
    detail: 'No energy balance, $\\Delta T$, or volumetric expansion ($\\varepsilon_A = 0$)',
  },
  {
    label: '4. Single liquid phase',
    detail: 'Constant-density homogeneous reaction mixture',
  },
  {
    label: '5. Ideal reactor hydrodynamics',
    detail: 'Complete CSTR backmixing; zero axial dispersion in PFR',
  },
  {
    label: '6. Batch cycle scope',
    detail: 'Batch time $t$ excludes filling, emptying & turnaround',
  },
  {
    label: '7. Asymptotic 100% limit',
    detail: 'Exact $X = 100\\%$ is unreachable in finite time or volume',
  },
];

const REACTOR_OPTIONS: { id: ReactorType; label: string; shortLabel: string; shortDesc: string }[] = [
  { id: 'batch', label: 'Batch Reactor', shortLabel: 'Batch', shortDesc: 'Closed · t' },
  { id: 'cstr', label: 'Ideal CSTR', shortLabel: 'CSTR', shortDesc: 'Mixed · τ=V/q' },
  { id: 'pfr', label: 'Ideal PFR', shortLabel: 'PFR', shortDesc: 'Plug · τ=V/q' },
];

function buildInitialReactionScenario(): SavedReactionScenario {
  const res = calculateReactionEngineering(DEFAULT_REACTION_ENGINEERING_INPUTS);
  return {
    id: 'reaction-baseline-default',
    label: 'Baseline (PFR, Da=1.5)',
    inputs: { ...DEFAULT_REACTION_ENGINEERING_INPUTS },
    reactorType: DEFAULT_REACTION_ENGINEERING_INPUTS.reactorType,
    characteristicTime_s: res.activeReactor.characteristicTime_s,
    conversion_pct: res.activeReactor.conversion_pct,
    outletConcentration_mol_m3: res.activeReactor.outletConcentration_mol_m3,
    reactionRate_mol_m3_s: res.activeReactor.reactionRate_mol_m3_s,
    requiredVolumeCSTR_m3: res.targetDesign.requiredVolumeCSTR_m3,
    requiredVolumePFR_m3: res.targetDesign.requiredVolumePFR_m3,
  };
}

export function ReactionEngineeringLab() {
  const [inputs, setInputs] = useState<ReactionEngineeringInputs>({
    ...DEFAULT_REACTION_ENGINEERING_INPUTS,
  });
  const [selectedPresetId, setSelectedPresetId] = useState<string>('baseline-pfr');
  const [constraints, setConstraints] = useState<ReactionDesignConstraints>({
    ...DEFAULT_REACTION_CONSTRAINTS,
  });
  const [savedScenarios, setSavedScenarios] = useState<SavedReactionScenario[]>(() => [
    buildInitialReactionScenario(),
  ]);

  // Bidirectional linked axial probe for PFR schematic <-> chart
  const axialProbe = useLinkedProbe<number>(null);

  // Batch kinetics live scrubber state
  const { effectiveMotionActive } = useStudioMotion();
  const effectivePaused = !effectiveMotionActive;
  const [batchCursorTime, setBatchCursorTime] = useState<number>(
    DEFAULT_REACTION_ENGINEERING_INPUTS.batchTime_s
  );
  const [isBatchPlaying, setIsBatchPlaying] = useState<boolean>(false);
  const [batchSpeed, setBatchSpeed] = useState<1 | 2 | 4>(1);
  const lastFrameRef = useRef<number | null>(null);

  const results = useMemo(() => calculateReactionEngineering(inputs), [inputs]);
  const evaluation = useMemo(
    () => evaluateReactionDesign(inputs, results, constraints),
    [inputs, results, constraints]
  );

  const batchMaxTime_s = useMemo(() => {
    const series = generateBatchTimeSeries(inputs, 10);
    return series.length > 0 ? series[series.length - 1].time_s : Math.max(inputs.batchTime_s * 1.4, 60);
  }, [inputs]);


  // Batch kinetics animation loop (GPU-friendly rAF, stops automatically when global motion paused)
  useEffect(() => {
    if (!isBatchPlaying || inputs.reactorType !== 'batch' || effectivePaused || !results.isValid) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (now: number) => {
      if (lastFrameRef.current !== null) {
        const dtSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
        // Scale playback so full batch horizon plays cleanly in ~8 seconds at 1×
        const simRate = (batchMaxTime_s / 8) * batchSpeed;
        setBatchCursorTime((prev) => {
          const next = prev + dtSec * simRate;
          if (next >= batchMaxTime_s) {
            setIsBatchPlaying(false);
            return batchMaxTime_s;
          }
          return next;
        });
      }
      lastFrameRef.current = now;
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isBatchPlaying, inputs.reactorType, effectivePaused, results.isValid, batchMaxTime_s, batchSpeed]);

  // Filter controls and groups dynamically to display ONLY parameters relevant to the selected reactor
  const { visibleGroups, visibleControls } = useMemo(() => {
    const isBatch = inputs.reactorType === 'batch';
    const filteredControls = ALL_REACTION_CONTROLS.filter((ctrl) => {
      if (isBatch) {
        return ctrl.key !== 'volumetricFlowRate_m3_s';
      }
      return ctrl.key !== 'batchTime_s';
    }).map((ctrl) => {
      if (ctrl.key === 'reactorVolume_m3' && isBatch) {
        return { ...ctrl, group: 'batch-op' };
      }
      return ctrl;
    });

    const activeGroupIds = new Set(filteredControls.map((c) => c.group));
    const filteredGroups = REACTION_CONTROL_GROUPS.filter((g) => activeGroupIds.has(g.id));
    return { visibleGroups: filteredGroups, visibleControls: filteredControls };
  }, [inputs.reactorType]);

  const handleReactorTypeChange = (reactorType: ReactorType) => {
    setSelectedPresetId('custom');
    setIsBatchPlaying(false);
    axialProbe.clearAll();
    setInputs((prev) => ({
      ...prev,
      reactorType,
    }));
  };

  const handleNumericInputChange = (
    key: Extract<keyof ReactionEngineeringInputs, string>,
    rawValue: string
  ) => {
    if (key === 'reactorType') return;
    const numericKey = key as ReactionNumericField;
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setSelectedPresetId('custom');
    if (numericKey === 'batchTime_s') {
      setIsBatchPlaying(false);
      setBatchCursorTime(parsed);
    }
    setInputs((prev) => ({
      ...prev,
      [numericKey]: parsed,
    }));
  };

  const handleUpdateConstraints = (patch: Partial<ReactionDesignConstraints>) => {
    setConstraints((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateTargetConversion = (val: number) => {
    if (!Number.isFinite(val)) return;
    const clamped = Math.min(100, Math.max(0, val));
    setSelectedPresetId('custom');
    setInputs((prev) => ({ ...prev, targetConversion_pct: clamped }));
  };

  const handleReset = () => {
    setSelectedPresetId('baseline-pfr');
    setIsBatchPlaying(false);
    axialProbe.clearAll();
    setInputs({ ...DEFAULT_REACTION_ENGINEERING_INPUTS });
    setConstraints({ ...DEFAULT_REACTION_CONSTRAINTS });
    setBatchCursorTime(DEFAULT_REACTION_ENGINEERING_INPUTS.batchTime_s);
  };

  const handleSelectPreset = (presetId: string) => {
    const found = REACTION_ENGINEERING_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSelectedPresetId(found.id);
      setIsBatchPlaying(false);
      axialProbe.clearAll();
      setInputs({ ...found.inputs });
      setBatchCursorTime(found.inputs.batchTime_s);
    }
  };

  const handleApplyGuidedInputs = (guidedInputs: ReactionEngineeringInputs) => {
    setSelectedPresetId('custom');
    setIsBatchPlaying(false);
    axialProbe.clearAll();
    setInputs({ ...guidedInputs });
    setBatchCursorTime(guidedInputs.batchTime_s);
  };

  const handleToggleBatchPlay = () => {
    if (effectivePaused) return;
    if (!isBatchPlaying && batchCursorTime >= batchMaxTime_s - 0.5) {
      setBatchCursorTime(0);
    }
    setIsBatchPlaying((prev) => !prev);
  };

  const handleReplayBatch = () => {
    setBatchCursorTime(0);
    if (!effectivePaused) {
      setIsBatchPlaying(true);
    }
  };

  const handleScrubBatchTime = (time_s: number) => {
    setIsBatchPlaying(false);
    setBatchCursorTime(time_s);
  };

  const handleSaveCurrentScenario = (customLabel?: string) => {
    if (!results.isValid) return;
    const nextNumber = savedScenarios.length + 1;
    const trimmed = customLabel?.trim();
    const newScenario: SavedReactionScenario = {
      id: `reaction-run-${Date.now()}`,
      label: trimmed
        ? trimmed
        : `Run #${nextNumber} (${inputs.reactorType.toUpperCase()}, X=${results.activeReactor.conversion_pct.toFixed(1)}%)`,
      inputs: { ...inputs },
      reactorType: inputs.reactorType,
      characteristicTime_s: results.activeReactor.characteristicTime_s,
      conversion_pct: results.activeReactor.conversion_pct,
      outletConcentration_mol_m3: results.activeReactor.outletConcentration_mol_m3,
      reactionRate_mol_m3_s: results.activeReactor.reactionRate_mol_m3_s,
      requiredVolumeCSTR_m3: results.targetDesign.requiredVolumeCSTR_m3,
      requiredVolumePFR_m3: results.targetDesign.requiredVolumePFR_m3,
    };
    setSavedScenarios((prev) => [...prev, newScenario]);
  };

  const handleRemoveScenario = (id: string) => {
    setSavedScenarios((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearScenarios = () => {
    setSavedScenarios([buildInitialReactionScenario()]);
  };

  const handleDownloadCsv = () => {
    if (!results.isValid) return;
    const active = results.activeReactor;
    downloadSimulationCsv('entrolume-reaction-engineering-run', [
      {
        title: 'Entrolume — Chemical Reaction Engineering Operating Inputs (SI)',
        headers: ['Parameter', 'Symbol', 'Value', 'Unit'],
        rows: [
          ['Selected Reactor Type', 'Reactor', inputs.reactorType.toUpperCase(), 'ideal'],
          ['Initial Reactant Concentration', 'CA0', inputs.initialConcentration_mol_m3, 'mol/m^3'],
          ['First-Order Rate Constant', 'k', inputs.rateConstant_per_s, 's^-1'],
          ['Reactor Volume', 'V', inputs.reactorVolume_m3, 'm^3'],
          [
            inputs.reactorType === 'batch' ? 'Batch Reaction Time' : 'Volumetric Flow Rate',
            inputs.reactorType === 'batch' ? 't' : 'q',
            inputs.reactorType === 'batch' ? inputs.batchTime_s : inputs.volumetricFlowRate_m3_s,
            inputs.reactorType === 'batch' ? 's (reaction only)' : 'm^3/s',
          ],
          ['Target Conversion Goal', 'X_target', inputs.targetConversion_pct, '%'],
        ],
      },
      {
        title: 'Computed Reactor Performance Results',
        headers: ['Quantity', 'Symbol', 'Value', 'Unit / Note'],
        rows: [
          [
            inputs.reactorType === 'batch' ? 'Reaction Time' : 'Residence Time (V/q)',
            active.timeSymbol,
            active.characteristicTime_s.toFixed(4),
            's',
          ],
          ['Damkohler Number', 'Da', active.damkohlerNumber.toFixed(4), 'dimensionless'],
          ['Outlet / Final Concentration', 'CA', active.outletConcentration_mol_m3.toFixed(4), 'mol/m^3'],
          ['Fractional Conversion', 'X', active.conversion_pct.toFixed(4), '%'],
          ['Reaction Rate', '-rA', active.reactionRate_mol_m3_s.toFixed(5), 'mol/(m^3*s)'],
          [
            'Required Batch Time (Target X)',
            't_req',
            results.targetDesign.requiredBatchTime_s !== null
              ? results.targetDesign.requiredBatchTime_s.toFixed(4)
              : 'Unbounded / Unachievable',
            's',
          ],
          [
            'Required Ideal PFR Volume (Target X)',
            'V_req,PFR',
            results.targetDesign.requiredVolumePFR_m3 !== null
              ? results.targetDesign.requiredVolumePFR_m3.toFixed(4)
              : 'Unbounded / Unachievable',
            'm^3',
          ],
          [
            'Required Ideal CSTR Volume (Target X)',
            'V_req,CSTR',
            results.targetDesign.requiredVolumeCSTR_m3 !== null
              ? results.targetDesign.requiredVolumeCSTR_m3.toFixed(4)
              : 'Unbounded / Unachievable',
            'm^3',
          ],
        ],
      },
      {
        title: 'Saved Scenario Comparison Runs',
        headers: [
          'Label',
          'Reactor',
          'CA0 (mol/m^3)',
          'k (s^-1)',
          't or tau (s)',
          'X (%)',
          'CA (mol/m^3)',
          'V_req,CSTR (m^3)',
          'V_req,PFR (m^3)',
        ],
        rows: savedScenarios.map((s) => [
          s.label,
          s.reactorType.toUpperCase(),
          s.inputs.initialConcentration_mol_m3,
          s.inputs.rateConstant_per_s,
          s.characteristicTime_s.toFixed(2),
          s.conversion_pct.toFixed(2),
          s.outletConcentration_mol_m3.toFixed(2),
          s.requiredVolumeCSTR_m3 !== null ? s.requiredVolumeCSTR_m3.toFixed(3) : 'Unbounded',
          s.requiredVolumePFR_m3 !== null ? s.requiredVolumePFR_m3.toFixed(3) : 'Unbounded',
        ]),
      },
    ]);
  };

  const active = results.activeReactor;
  const targetDesign = results.targetDesign;

  const presetsList = useMemo(
    () => REACTION_ENGINEERING_PRESETS.map((p) => ({ id: p.id, label: p.name })),
    []
  );

  // Compact reactor switcher in the 48px Studio Top Bar
  const toolbarExtra = (
    <div
      className="hidden sm:inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 p-0.5"
      role="group"
      aria-label="Quick Reactor Switcher"
    >
      {REACTOR_OPTIONS.map((opt) => {
        const isActive = inputs.reactorType === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleReactorTypeChange(opt.id)}
            aria-pressed={isActive}
            className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
              isActive
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );

  const parameterPanel = (
    <div className="space-y-3">
      {/* Reactor Type Selector Card */}
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2"
        data-testid="reactor-type-selector"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Select Ideal Reactor
          </h2>
          <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold uppercase">
            {inputs.reactorType}
          </span>
        </div>
        <div
          className="grid grid-cols-3 gap-1.5"
          role="group"
          aria-label="Ideal Reactor Type"
        >
          {REACTOR_OPTIONS.map((opt) => {
            const isActive = inputs.reactorType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleReactorTypeChange(opt.id)}
                aria-pressed={isActive}
                data-testid={`select-reactor-${opt.id}`}
                className={`px-2 py-2 rounded-lg border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  isActive
                    ? 'bg-slate-900 dark:bg-emerald-600 border-slate-900 dark:border-emerald-500 text-white'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold leading-tight">{opt.shortLabel}</div>
                <div
                  className={`text-[10px] mt-0.5 font-mono ${
                    isActive ? 'text-emerald-200 dark:text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {opt.shortDesc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shared Parameter Panel */}
      <LabParameterPanel<ReactionEngineeringInputs>
        subtitle="Active reactor SI inputs (auto-filtered)"
        groups={visibleGroups}
        controls={visibleControls}
        values={inputs}
        onChange={handleNumericInputChange}
        onReset={handleReset}
        className="lg:static lg:max-h-none lg:overflow-visible"
        footerContent={
          results.isValid ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg font-mono text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-sans font-semibold text-slate-900 dark:text-slate-100">
                {inputs.rateConstant_per_s === 0 ? (
                  <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                {active.label}
              </span>
              <span>
                <MathInline latex="\mathrm{Da}" /> = {active.damkohlerNumber.toFixed(2)}
              </span>
            </div>
          ) : null
        }
      />
    </div>
  );

  const simulateContent = (
    <div className="space-y-4">
      <ReactionEngineeringExperimentPanel
        inputs={inputs}
        results={results}
        constraints={constraints}
        evaluation={evaluation}
        onUpdateConstraints={handleUpdateConstraints}
        onUpdateTargetConversion={handleUpdateTargetConversion}
      />

      <ReactionEngineeringSchematic
        inputs={inputs}
        results={results}
        activeAxialFrac={axialProbe.activeValue}
        onAxialProbeChange={axialProbe.setProbe}
        batchCursorTime_s={batchCursorTime}
        batchMaxTime_s={batchMaxTime_s}
        isBatchPlaying={isBatchPlaying}
        batchSpeed={batchSpeed}
        onToggleBatchPlay={handleToggleBatchPlay}
        onReplayBatch={handleReplayBatch}
        onScrubBatchTime={handleScrubBatchTime}
        onBatchSpeedChange={setBatchSpeed}
      />

      {/* Primary 4 KPI Summary */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
        data-testid="reaction-results-dashboard"
      >
        <LabMetricCard
          label="Fractional Conversion ($X$)"
          value={results.isValid ? `${active.conversion_pct.toFixed(2)}%` : '—'}
          subtext={
            results.isValid
              ? `CSTR(eq): ${results.cstrAtBatchTime.conversion_pct.toFixed(1)}% · PFR(eq): ${results.pfrAtBatchTime.conversion_pct.toFixed(1)}%`
              : '—'
          }
          testId="metric-conversion"
          valueClassName="text-xl sm:text-2xl text-emerald-700 dark:text-emerald-400"
        />
        <LabMetricCard
          label="Outlet / Final Conc. ($C_A$)"
          value={
            results.isValid
              ? `${active.outletConcentration_mol_m3.toFixed(2)} mol/m³`
              : '—'
          }
          subtext={
            results.isValid
              ? `Feed $C_{A,0} = ${inputs.initialConcentration_mol_m3.toFixed(1)}\\,\\mathrm{mol/m^3}$`
              : '—'
          }
          testId="metric-concentration"
        />
        <LabMetricCard
          label={
            inputs.reactorType === 'batch'
              ? 'Batch Reaction Time ($t$)'
              : 'Residence Time ($\\tau$)'
          }
          value={
            results.isValid
              ? `${active.characteristicTime_s.toFixed(2)} s`
              : '—'
          }
          subtext={
            inputs.reactorType === 'batch'
              ? 'Reaction hold only (excludes turnaround)'
              : `$\\tau = V / q$ · Damköhler $\\mathrm{Da} = ${active.damkohlerNumber.toFixed(2)}$`
          }
          testId="metric-characteristic-time"
        />
        <LabMetricCard
          label={`Target Sizing ($X_{\\mathrm{target}} = ${inputs.targetConversion_pct}\\%$)`}
          value={
            !results.isValid
              ? '—'
              : !targetDesign.isTargetAchievable
                ? 'Unbounded'
                : inputs.reactorType === 'batch'
                  ? `${(targetDesign.requiredBatchTime_s ?? 0).toFixed(1)} s`
                  : inputs.reactorType === 'cstr'
                    ? `${(targetDesign.requiredVolumeCSTR_m3 ?? 0).toFixed(2)} m³`
                    : `${(targetDesign.requiredVolumePFR_m3 ?? 0).toFixed(2)} m³`
          }
          subtext={
            !results.isValid
              ? '—'
              : !targetDesign.isTargetAchievable
                ? inputs.targetConversion_pct === 100
                  ? '$X = 100\\%$ requires infinite $t$ or $V$'
                  : '$k = 0\\,\\mathrm{s^{-1}}$ gives zero conversion'
                : targetDesign.requiredVolumeCSTR_m3 !== null &&
                    targetDesign.requiredVolumePFR_m3 !== null
                  ? `$V_{\\mathrm{CSTR}}$: ${targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³ vs $V_{\\mathrm{PFR}}$: ${targetDesign.requiredVolumePFR_m3.toFixed(2)} m³ (${(targetDesign.cstrToPfrVolumeRatio ?? 1).toFixed(2)}×)`
                  : `Required batch $t_{\\mathrm{req}} = ${(targetDesign.requiredBatchTime_s ?? 0).toFixed(1)}\\,\\mathrm{s}$`
          }
          testId="metric-target-sizing"
          valueClassName={
            results.isValid && !targetDesign.isTargetAchievable
              ? 'text-xl text-amber-700 dark:text-amber-400'
              : 'text-xl sm:text-2xl text-slate-900 dark:text-slate-100'
          }
        />
      </div>

      {/* Collapsible Secondary KPIs */}
      <LabAdditionalMetricsDisclosure
        count={2}
        summary="Reaction Rate ($-r_A$) and Active Reactor Volume ($V$)"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <LabMetricCard
            label="Reaction Rate ($-r_A$)"
            value={
              results.isValid
                ? `${active.reactionRate_mol_m3_s.toFixed(3)} mol/(m³·s)`
                : '—'
            }
            subtext={
              results.isValid
                ? `$-r_A = k C_A$ (initial $-r_{A,0} = ${(inputs.rateConstant_per_s * inputs.initialConcentration_mol_m3).toFixed(2)}$)`
                : '—'
            }
            testId="metric-reaction-rate"
          />
          <LabMetricCard
            label="Active Reactor Volume ($V$)"
            value={
              results.isValid ? `${inputs.reactorVolume_m3.toFixed(2)} m³` : '—'
            }
            subtext={
              results.isValid
                ? inputs.reactorType === 'batch' && active.molesConverted_mol !== null
                  ? `Converted batch moles: ${active.molesConverted_mol.toFixed(1)} mol`
                  : active.molarFlowConverted_mol_s !== null
                    ? `Molar conversion: ${active.molarFlowConverted_mol_s.toFixed(2)} mol/s`
                    : '—'
                : '—'
            }
            testId="metric-reactor-volume"
          />
        </div>
      </LabAdditionalMetricsDisclosure>

      {/* Primary Kinetic Curves */}
      <ReactionEngineeringCharts
        section="primary"
        inputs={inputs}
        results={results}
        savedScenarios={savedScenarios}
        onSaveCurrentScenario={handleSaveCurrentScenario}
        onRemoveScenario={handleRemoveScenario}
        onLoadScenario={handleApplyGuidedInputs}
        onClearScenarios={handleClearScenarios}
        activeAxialFrac={axialProbe.activeValue}
        onAxialProbeChange={axialProbe.setProbe}
        batchCursorTime_s={inputs.reactorType === 'batch' ? batchCursorTime : undefined}
      />
    </div>
  );

  const analyzeContent = (
    <div className="space-y-5">
      <ReactionEngineeringCharts
        section="analyze"
        inputs={inputs}
        results={results}
        savedScenarios={savedScenarios}
        onSaveCurrentScenario={handleSaveCurrentScenario}
        onRemoveScenario={handleRemoveScenario}
        onLoadScenario={handleApplyGuidedInputs}
        onClearScenarios={handleClearScenarios}
      />

      {/* Live Physical Analysis Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">
            Live Reaction Kinetics Interpretation
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Physical Analysis of Current Reactor State
          </h3>

          {results.isValid ? (
            <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <p>
                For the <strong className="text-slate-900 dark:text-slate-100">{active.label}</strong>{' '}
                at{' '}
                <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                  <MathInline latex={active.timeSymbol === 'τ' ? '\\tau' : 't'} /> ={' '}
                  {active.characteristicTime_s.toFixed(1)} s
                </span>{' '}
                and dimensionless Damköhler number{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  <MathInline latex="\mathrm{Da}" /> = {active.damkohlerNumber.toFixed(2)}
                </strong>
                , conversion reaches{' '}
                <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                  <MathInline latex="X" /> = {active.conversion_pct.toFixed(2)}%
                </strong>{' '}
                with reactant concentration{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">
                  <MathInline latex="C_A" /> = {active.outletConcentration_mol_m3.toFixed(2)} mol/m³
                </strong>
                .
              </p>

              <p>
                At identical characteristic time ({active.characteristicTime_s.toFixed(1)} s),{' '}
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Ideal PFR and Batch reactors achieve identical conversion (
                  {results.pfrAtBatchTime.conversion_pct.toFixed(2)}%)
                </span>{' '}
                because plug-flow fluid elements experience the same reaction-time history as a batch
                vessel, whereas an{' '}
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Ideal CSTR achieves {results.cstrAtBatchTime.conversion_pct.toFixed(2)}%
                </span>{' '}
                because immediate backmixing drops its entire interior to the lower outlet concentration.
              </p>

              {targetDesign.isTargetAchievable &&
              targetDesign.requiredVolumeCSTR_m3 !== null &&
              targetDesign.requiredVolumePFR_m3 !== null ? (
                <p>
                  To hit{' '}
                  <span className="font-mono text-xs font-semibold">
                    <MathInline latex="X_{\mathrm{target}}" /> = {inputs.targetConversion_pct}%
                  </span>
                  , an Ideal CSTR requires{' '}
                  <strong className="font-mono text-rose-700 dark:text-rose-400">
                    {targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³
                  </strong>{' '}
                  versus{' '}
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                    {targetDesign.requiredVolumePFR_m3.toFixed(2)} m³
                  </strong>{' '}
                  for an Ideal PFR (a{' '}
                  <strong className="font-mono text-slate-900 dark:text-slate-100">
                    {(targetDesign.cstrToPfrVolumeRatio ?? 1).toFixed(2)}×
                  </strong>{' '}
                  volume penalty). Batch operation requires{' '}
                  <span className="font-mono text-xs font-semibold">
                    <MathInline latex="t_{\mathrm{req}}" /> ={' '}
                    {(targetDesign.requiredBatchTime_s ?? 0).toFixed(1)} s
                  </span>{' '}
                  of active reaction time (excluding filling, emptying, and turnaround).
                </p>
              ) : (
                <p className="text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-xs">
                  <strong>Target Sizing Notice:</strong> {targetDesign.unachievableReason}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-rose-700 dark:text-rose-400 font-medium">
              Simulation paused: resolve the kinetic or operating validation errors above to compute
              reactor conversion and sizing metrics.
            </p>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span>
            First-Order Irreversible <MathInline latex="A \rightarrow B \quad (-r_A = k C_A)" />
          </span>
          <span>Isothermal · Constant Density</span>
        </div>
      </div>
    </div>
  );

  const learnContent = (
    <div className="space-y-6" data-testid="reaction-learning-panel">
      <LabAssumptionsCard
        eyebrow="Model Scope & Limitations · Ideal Isothermal Reactors"
        title="Documented Engineering Assumptions"
        assumptions={REACTION_MODEL_ASSUMPTIONS}
      />

      <LabTheoryDisclosureCard
        eyebrow="Conceptual Reference · Reactor Design Equations"
        title="Understanding Batch, CSTR, and PFR Material Balances"
        subtitle="From mole balances and rate laws to Damköhler numbers $\mathrm{Da}$, residence time $\tau$, and why CSTRs require larger volumes at high conversion."
        expandLabel="Expand Reactor Design Equations"
        collapseLabel="Hide Reactor Design Equations"
        concepts={[
          {
            title: 'Batch Reactor (Closed)',
            body: (
              <>
                Unsteady uniform vessel: <MathInline latex="C_A(t) = C_{A,0} e^{-kt}" /> and{' '}
                <MathInline latex="X = 1 - e^{-kt}" />. Time <MathInline latex="t" /> excludes
                turnaround.
              </>
            ),
          },
          {
            title: 'Ideal CSTR (Backmixed)',
            body: (
              <>
                Algebraic mole balance: <MathInline latex="X = \frac{k\tau}{1 + k\tau}" />, operating
                everywhere at the low outlet concentration <MathInline latex="C_{A,\mathrm{out}}" />.
              </>
            ),
          },
          {
            title: 'Ideal PFR (Tubular)',
            body: (
              <>
                Differential balance yields <MathInline latex="C_A(V) = C_{A,0} e^{-kV/q}" />,
                matching Batch performance when <MathInline latex="\tau = t" />.
              </>
            ),
          },
          {
            title: 'Target Sizing Ratio',
            body: (
              <>
                <MathInline latex="V_{\mathrm{CSTR}} = \frac{qX}{k(1-X)}" /> grows as{' '}
                <MathInline latex="(1-X)^{-1}" />, diverging much faster than{' '}
                <MathInline latex="-\ln(1-X)" /> as <MathInline latex="X \to 100\%" />.
              </>
            ),
          },
        ]}
        detailedBlocks={[
          {
            title: '01. Batch Reactor Design Equations',
            subtitle: 'Constant-volume isothermal mole balance $\\frac{dN_A}{dt} = r_A V$:',
            equations: [
              {
                latex: '\\frac{dC_A}{dt} = -k C_A, \\qquad C_A(0) = C_{A,0}',
                equationNumber: '3.1',
              },
              {
                latex: 'C_A(t) = C_{A,0} e^{-kt}, \\qquad X(t) = 1 - e^{-kt}',
                equationNumber: '3.2',
                tone: 'teal',
              },
              {
                latex: 't_{\\mathrm{req}} = -\\frac{\\ln(1 - X_{\\mathrm{target}})}{k}',
                equationNumber: '3.3',
                tone: 'muted',
              },
            ],
            definitions: [
              {
                symbolLatex: 'C_A(t),\\, C_{A,0}',
                description: 'Instantaneous and initial concentration of reactant A',
                unitLatex: '\\mathrm{mol/m^3}',
              },
              {
                symbolLatex: 'k',
                description: 'First-order reaction rate constant at reactor temperature',
                unitLatex: '\\mathrm{s^{-1}}',
              },
              {
                symbolLatex: 't,\\, t_{\\mathrm{req}}',
                description: 'Active batch reaction time and required time for target conversion',
                unitLatex: '\\mathrm{s}',
              },
            ],
          },
          {
            title: '02. Ideal CSTR Design Equations',
            subtitle: 'Steady backmixed algebraic mole balance $F_{A,0} - F_A + r_A V = 0$:',
            equations: [
              {
                latex: '\\tau = \\frac{V}{q}, \\qquad \\mathrm{Da} = k \\tau',
                equationNumber: '3.4',
              },
              {
                latex: 'C_A = \\frac{C_{A,0}}{1 + k\\tau}, \\qquad X = \\frac{k\\tau}{1 + k\\tau}',
                equationNumber: '3.5',
                tone: 'teal',
              },
              {
                latex: 'V_{\\mathrm{req,CSTR}} = \\frac{q X_{\\mathrm{target}}}{k (1 - X_{\\mathrm{target}})}',
                equationNumber: '3.6',
                tone: 'muted',
              },
            ],
            definitions: [
              {
                symbolLatex: '\\tau',
                description: 'Continuous space time (mean hydraulic residence time)',
                unitLatex: '\\mathrm{s}',
              },
              {
                symbolLatex: '\\mathrm{Da}',
                description: 'First-order Damköhler number (reaction rate vs. convection rate)',
                unitLatex: '\\text{dimensionless}',
              },
              {
                symbolLatex: 'V_{\\mathrm{req,CSTR}}',
                description: 'CSTR liquid volume required for target conversion $X_{\\mathrm{target}}$',
                unitLatex: '\\mathrm{m^3}',
              },
            ],
          },
          {
            title: '03. Ideal PFR Design Equations',
            subtitle: 'Steady plug-flow differential mole balance $\\frac{dF_A}{dV} = r_A$:',
            equations: [
              {
                latex: 'q \\frac{dC_A}{dV} = -k C_A',
                equationNumber: '3.7',
              },
              {
                latex: 'C_A(V) = C_{A,0} e^{-kV/q}, \\qquad X = 1 - e^{-k\\tau}',
                equationNumber: '3.8',
                tone: 'teal',
              },
              {
                latex: 'V_{\\mathrm{req,PFR}} = -\\frac{q}{k}\\ln(1 - X_{\\mathrm{target}})',
                equationNumber: '3.9',
                tone: 'muted',
              },
            ],
            definitions: [
              {
                symbolLatex: 'q',
                description: 'Steady volumetric feed flow rate',
                unitLatex: '\\mathrm{m^3/s}',
              },
              {
                symbolLatex: 'V_{\\mathrm{req,PFR}}',
                description: 'PFR reactor volume required for target conversion $X_{\\mathrm{target}}$',
                unitLatex: '\\mathrm{m^3}',
              },
              {
                symbolLatex: 'V_{\\mathrm{CSTR}} / V_{\\mathrm{PFR}}',
                description: 'Volume penalty ratio $\\frac{X / (1-X)}{-\\ln(1-X)}$ due to backmixing',
                unitLatex: '\\text{dimensionless}',
              },
            ],
          },
        ]}
      />

      <LabGuidedInquiryCard<ReactionEngineeringInputs>
        questions={REACTION_GUIDED_EXPLORATION_QUESTIONS}
        onApplyInputs={handleApplyGuidedInputs}
        derivationHeading="Reaction Kinetics & Reactor Design Derivation"
      />
    </div>
  );

  return (
    <div data-testid="reaction-engineering-lab-workspace">
      <LabWorkbenchShell
        labId="reaction-engineering"
        labCode="03"
        labTitle="Chemical Reaction Engineering Virtual Laboratory"
        labShortTitle="Reaction Engineering"
        presets={presetsList}
        activePresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        onSaveRun={() => handleSaveCurrentScenario()}
        canSaveRun={results.isValid}
        onExportCsv={handleDownloadCsv}
        canExportCsv={results.isValid}
        onReset={handleReset}
        savedRunsCount={savedScenarios.length}
        toolbarExtra={toolbarExtra}
        parameterPanel={parameterPanel}
        alerts={
          <LabValidationAlerts
            issues={results.validationIssues}
            warningTitle="Kinetic & Reactor Design Scope Advisory"
          />
        }
        simulateContent={simulateContent}
        analyzeContent={analyzeContent}
        learnContent={learnContent}
      />
    </div>
  );
}
