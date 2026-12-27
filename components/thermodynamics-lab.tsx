'use client';

import { bindStudy } from '@/lib/study/model';
import { gas, flash } from '@/lib/study/states';

import { phaseSplit } from '@/lib/thermodynamics-experiment';
import React, { useMemo, useRef, useState } from 'react';
import { bindPlan } from '@/lib/guided/notebook';
import {
  GAS_CONSTANT_R,
  ReferenceFluidId,
  RootSelectionPreference,
  THERMO_REFERENCE_FLUIDS,
  THERMO_PVT_PRESETS,
  THERMO_VLE_PRESETS,
  PureFluidPVTInputs,
  BinaryVLEInputs,
  calculatePureFluidPVT,
  generatePressureSweepSeries,
  generatePVIsothermSeries,
  calculateBinaryVLE,
  generateBinaryPxySeries,
} from '@/lib/thermodynamics';
import {
  DEFAULT_PVT_CONSTRAINTS,
  DEFAULT_VLE_CONSTRAINTS,
  PVTDesignConstraints,
  VLEDesignConstraints,
  evaluatePVTDesign,
  evaluateVLEDesign,
} from '@/lib/thermodynamics-experiment';
import {
  THERMO_PVT_GUIDED_QUESTIONS,
  THERMO_VLE_GUIDED_QUESTIONS,
} from '@/lib/labs-data';
import { downloadSimulationCsv } from '@/lib/lab-download';
import { getNextTabIndex } from '@/lib/numeric-input';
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
} from '@/components/lab-shared';
import {
  PureFluidPVTSchematic,
  BinaryVLESchematic,
} from './thermodynamics-schematic';
import {
  PureFluidPVTCharts,
  BinaryVLECharts,
  SavedPVTScenario,
  SavedVLEScenario,
} from './thermodynamics-charts';
import {
  PVTExperimentPanel,
  VLEExperimentPanel,
} from './thermodynamics-experiment-panel';
import { Gauge, Layers } from 'lucide-react';

type ThermoActiveModule = 'real-gas-pvt' | 'binary-vle';

interface PvtPanelValues {
  temperature_K: number;
  pressure_bar: number;
  moles_n: number;
}

const DEFAULT_PVT_INPUTS: PureFluidPVTInputs = {
  fluidId: 'CO2',
  temperature_K: 320.0,
  pressure_Pa: 60.0e5, // 60 bar
  moles_n: 1.0,
  rootPreference: 'vapor',
};

const DEFAULT_VLE_INPUTS: BinaryVLEInputs = {
  liquidMoleFraction_xA: 0.5,
  psatA_kPa: 125.0,
  psatB_kPa: 50.0,
  systemPressure_kPa: 80.0,
  systemTemperature_K: 350.0,
};

const PVT_CONTROL_GROUPS: LabControlGroup[] = [
  { id: 'state', title: 'Operating State Variables' },
];

const PVT_CONTROLS: LabSliderControlConfig<Extract<keyof PvtPanelValues, string>>[] = [
  {
    key: 'temperature_K',
    label: 'Temperature',
    symbol: 'T',
    symbolLatex: 'T',
    unit: 'K',
    unitLatex: '\\mathrm{K}',
    min: 120,
    max: 600,
    step: 1,
    inputMin: 80,
    inputMax: 1000,
    inputStep: 'any',
    group: 'state',
  },
  {
    key: 'pressure_bar',
    label: 'Pressure',
    symbol: 'P',
    symbolLatex: 'P',
    unit: 'bar',
    unitLatex: '\\mathrm{bar}',
    min: 1,
    max: 300,
    step: 0.5,
    inputMin: 0.5,
    inputMax: 500,
    inputStep: 'any',
    group: 'state',
  },
  {
    key: 'moles_n',
    label: 'Molar Amount',
    symbol: 'n',
    symbolLatex: 'n',
    unit: 'mol',
    unitLatex: '\\mathrm{mol}',
    min: 0.5,
    max: 10,
    step: 0.5,
    inputMin: 0.1,
    inputMax: 50,
    inputStep: 'any',
    group: 'state',
  },
];

const VLE_CONTROL_GROUPS: LabControlGroup[] = [
  { id: 'mixture', title: 'Composition & Pure Vapor Pressures' },
  { id: 'cell', title: 'Flash Cell Operating Pressure' },
];

const VLE_CONTROLS: LabSliderControlConfig<Extract<keyof BinaryVLEInputs, string>>[] = [
  {
    key: 'liquidMoleFraction_xA',
    label: 'Liquid Mole Fraction',
    symbol: 'xA',
    symbolLatex: 'x_A',
    unit: 'frac',
    min: 0,
    max: 1,
    step: 0.01,
    inputMin: 0,
    inputMax: 1,
    inputStep: 'any',
    group: 'mixture',
  },
  {
    key: 'psatA_kPa',
    label: 'Pure A Saturation',
    symbol: 'PsatA',
    symbolLatex: 'P_A^{\\mathrm{sat}}',
    unit: 'kPa',
    unitLatex: '\\mathrm{kPa}',
    min: 20,
    max: 250,
    step: 1,
    inputMin: 5,
    inputMax: 500,
    inputStep: 'any',
    group: 'mixture',
  },
  {
    key: 'psatB_kPa',
    label: 'Pure B Saturation',
    symbol: 'PsatB',
    symbolLatex: 'P_B^{\\mathrm{sat}}',
    unit: 'kPa',
    unitLatex: '\\mathrm{kPa}',
    min: 15,
    max: 200,
    step: 1,
    inputMin: 5,
    inputMax: 500,
    inputStep: 'any',
    group: 'mixture',
  },
  {
    key: 'systemPressure_kPa',
    label: 'Cell Pressure',
    symbol: 'Psys',
    symbolLatex: 'P_{\\mathrm{sys}}',
    unit: 'kPa',
    unitLatex: '\\mathrm{kPa}',
    min: 15,
    max: 250,
    step: 0.5,
    inputMin: 5,
    inputMax: 500,
    inputStep: 'any',
    group: 'cell',
  },
];

const PVT_MODEL_ASSUMPTIONS = [
  {
    label: 'Pure Equilibrium State',
    detail:
      'Pure-component fluid phase at uniform absolute temperature $T$ and pressure $P$ ($R = 8.31446\\,\\mathrm{J/(mol\\cdot K)}$).',
  },
  {
    label: 'Peng–Robinson (1976) EOS',
    detail:
      'Two-parameter cubic equation of state with critical constants $a = 0.45724\\frac{R^2 T_c^2}{P_c}$, $b = 0.07780\\frac{R T_c}{P_c}$, and Pitzer acentric factor correlation $\\kappa(\\omega)$.',
  },
  {
    label: 'NIST Reference Constants',
    detail:
      'Critical properties ($T_c, P_c, \\omega$) sourced from NIST Chemistry WebBook & Poling, Prausnitz & O’Connell.',
  },
  {
    label: 'Subcritical Root Scope',
    detail:
      'For $T < T_c$ with 3 real roots ($Z > B$), $Z_{\\max}$ approximates the vapor branch and $Z_{\\min}$ approximates the liquid branch.',
  },
];

const VLE_MODEL_ASSUMPTIONS = [
  {
    label: 'Hypothetical Binary Pair',
    detail:
      'Two chemically similar volatile components $A$ and $B$ at constant temperature with specified $P_A^{\\mathrm{sat}}$ and $P_B^{\\mathrm{sat}}$.',
  },
  {
    label: 'Ideal Liquid Solution',
    detail:
      'Activity coefficients $\\gamma_A = \\gamma_B = 1$ ($G^E = 0$, zero heat/volume of mixing) so Raoult’s Law $p_i = x_i P_i^{\\mathrm{sat}}$ holds across $0 \\le x_A \\le 1$.',
  },
  {
    label: 'Ideal Vapor Phase',
    detail:
      'Low-to-moderate pressure ideal gas behavior ($\\hat{\\phi}_i^V = 1$, Poynting factor $\\approx 1$) so Dalton’s Law $p_i = y_i P$ applies.',
  },
  {
    label: 'No Azeotropes (Model Scope)',
    detail:
      'Non-ideal excess Gibbs activity models (Margules, Wilson, NRTL, UNIQUAC) and azeotropic pinch points are outside this ideal-VLE scope.',
  },
];

export function ThermodynamicsLab() {
  const [activeModule, setActiveModule] = useState<ThermoActiveModule>('real-gas-pvt');
  const moduleTabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Module A State (Real-Gas PVT)
  const [pvtInputs, setPvtInputs] = useState<PureFluidPVTInputs>(DEFAULT_PVT_INPUTS);
  const [activePvtPresetId, setActivePvtPresetId] = useState<string>('moderate-pressure-real-gas');
  const [pvtConstraints, setPvtConstraints] = useState<PVTDesignConstraints>(DEFAULT_PVT_CONSTRAINTS);
  const [savedPvtScenarios, setSavedPvtScenarios] = useState<SavedPVTScenario[]>([]);

  // Module B State (Binary VLE)
  const [vleInputs, setVleInputs] = useState<BinaryVLEInputs>(DEFAULT_VLE_INPUTS);
  const [activeVlePresetId, setActiveVlePresetId] = useState<string>('equimolar-ideal-mixture');
  const [vleConstraints, setVleConstraints] = useState<VLEDesignConstraints>(DEFAULT_VLE_CONSTRAINTS);
  const [savedVleScenarios, setSavedVleScenarios] = useState<SavedVLEScenario[]>([]);

  // Module A Calculations
  const pvtResults = useMemo(() => calculatePureFluidPVT(pvtInputs), [pvtInputs]);
  const pvtEvaluation = useMemo(
    () => evaluatePVTDesign(pvtResults, pvtConstraints),
    [pvtResults, pvtConstraints]
  );

  const pressureSweepSeries = useMemo(
    () =>
      generatePressureSweepSeries(
        pvtInputs.fluidId,
        pvtResults.temperature_K,
        pvtResults.pressure_Pa,
        pvtInputs.rootPreference ?? 'vapor',
        60
      ),
    [
      pvtInputs.fluidId,
      pvtResults.temperature_K,
      pvtResults.pressure_Pa,
      pvtInputs.rootPreference,
    ]
  );

  const isothermData = useMemo(
    () => generatePVIsothermSeries(pvtInputs.fluidId, pvtResults.temperature_K, 65),
    [pvtInputs.fluidId, pvtResults.temperature_K]
  );

  // Module B Calculations
  const vleResults = useMemo(() => calculateBinaryVLE(vleInputs), [vleInputs]);
  const vleEvaluation = useMemo(
    () => evaluateVLEDesign(vleResults, vleConstraints),
    [vleResults, vleConstraints]
  );

  const pxySeries = useMemo(
    () => generateBinaryPxySeries(vleResults.psatA_kPa, vleResults.psatB_kPa, 51),
    [vleResults.psatA_kPa, vleResults.psatB_kPa]
  );

  const pvtPanelValues: PvtPanelValues = useMemo(
    () => ({
      temperature_K: pvtInputs.temperature_K,
      pressure_bar: Number((pvtInputs.pressure_Pa / 1e5).toFixed(2)),
      moles_n: pvtInputs.moles_n ?? 1.0,
    }),
    [pvtInputs.temperature_K, pvtInputs.pressure_Pa, pvtInputs.moles_n]
  );

  const handlePvtPanelChange = (
    key: Extract<keyof PvtPanelValues, string>,
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setActivePvtPresetId('custom');
    if (key === 'pressure_bar') {
      setPvtInputs((prev) => ({ ...prev, pressure_Pa: parsed * 1e5 }));
    } else if (key === 'temperature_K') {
      setPvtInputs((prev) => ({ ...prev, temperature_K: parsed }));
    } else if (key === 'moles_n') {
      setPvtInputs((prev) => ({ ...prev, moles_n: parsed }));
    }
  };

  const handleVlePanelChange = (
    key: Extract<keyof BinaryVLEInputs, string>,
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;
    setActiveVlePresetId('custom');
    setVleInputs((prev) => ({ ...prev, [key]: parsed }));
  };

  const handleSelectFluid = (fluidId: ReferenceFluidId) => {
    setPvtInputs((prev) => ({ ...prev, fluidId }));
    setActivePvtPresetId('custom');
  };

  const handleSelectRootPreference = (rootPreference: RootSelectionPreference) => {
    setPvtInputs((prev) => ({ ...prev, rootPreference }));
  };

  const handleApplyPvtPreset = (presetId: string) => {
    const preset = THERMO_PVT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPvtInputs({ ...preset.inputs });
    setActivePvtPresetId(preset.id);
  };

  const handleApplyVlePreset = (presetId: string) => {
    const preset = THERMO_VLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setVleInputs({ ...preset.inputs });
    setActiveVlePresetId(preset.id);
  };

  const handleSavePvtScenario = () => {
    if (!pvtResults.isValid) return;
    const newScenario: SavedPVTScenario = {
      id: `pvt-${Date.now()}`,
      label: `${pvtResults.fluid.formula} @ ${pvtResults.temperature_K.toFixed(0)} K, ${pvtResults.pressure_bar.toFixed(1)} bar`,
      inputs: { ...pvtInputs },
      fluidCode: pvtResults.fluid.formula,
      temperature_K: pvtResults.temperature_K,
      pressure_bar: pvtResults.pressure_bar,
      Z_PR: pvtResults.compressibilityFactor_Z,
      v_ideal_L_mol: pvtResults.idealMolarVolume_L_mol,
      v_PR_L_mol: pvtResults.prMolarVolume_L_mol,
      deviationPercent: pvtResults.volumeDeviationPercent,
      regime: pvtResults.regime,
    };
    setSavedPvtScenarios((prev) => [newScenario, ...prev.slice(0, 9)]);
  };

  const handleSaveVleScenario = () => {
    if (!vleResults.isValid) return;
    const newScenario: SavedVLEScenario = {
      id: `vle-${Date.now()}`,
      label: `x_A = ${vleResults.xA.toFixed(2)} (α = ${vleResults.relativeVolatility_alphaAB.toFixed(2)})`,
      inputs: { ...vleInputs },
      xA: vleResults.xA,
      psatA_kPa: vleResults.psatA_kPa,
      psatB_kPa: vleResults.psatB_kPa,
      alphaAB: vleResults.relativeVolatility_alphaAB,
      bubbleP_kPa: vleResults.bubblePressure_kPa,
      dewP_kPa: vleResults.dewPressureAtComposition_kPa,
      yA_eq: vleResults.equilibriumVapor_yA,
      phaseState: vleResults.phaseStateAtSystemPressure,
      split: phaseSplit(vleResults),
    };
    setSavedVleScenarios((prev) => [newScenario, ...prev.slice(0, 9)]);
  };

  const handleReset = () => {
    if (activeModule === 'real-gas-pvt') {
      setPvtInputs(DEFAULT_PVT_INPUTS);
      setPvtConstraints(DEFAULT_PVT_CONSTRAINTS);
      setActivePvtPresetId('moderate-pressure-real-gas');
    } else {
      setVleInputs(DEFAULT_VLE_INPUTS);
      setVleConstraints(DEFAULT_VLE_CONSTRAINTS);
      setActiveVlePresetId('equimolar-ideal-mixture');
    }
  };

  const handleExportCsv = () => {
    if (activeModule === 'real-gas-pvt') {
      downloadSimulationCsv(
        `entrolume-thermo-pvt-${pvtResults.fluid.id.toLowerCase()}`,
        [
          {
            title: 'Entrolume — Pure-Fluid PVT & Peng-Robinson EOS Operating State',
            headers: ['Parameter', 'Value', 'Units'],
            rows: [
              ['Fluid Name & Formula', `${pvtResults.fluid.name} (${pvtResults.fluid.id})`, '-'],
              ['Critical Temperature Tc', pvtResults.fluid.Tc_K.toFixed(3), 'K'],
              ['Critical Pressure Pc', pvtResults.fluid.Pc_bar.toFixed(3), 'bar'],
              ['Acentric Factor omega', pvtResults.fluid.omega.toFixed(5), '-'],
              ['Temperature T', pvtResults.temperature_K.toFixed(2), 'K'],
              ['Pressure P', pvtResults.pressure_bar.toFixed(3), 'bar'],
              ['Compressibility Factor Z_PR', pvtResults.compressibilityFactor_Z.toFixed(5), '-'],
              ['Ideal Molar Volume v_ideal', pvtResults.idealMolarVolume_L_mol.toFixed(5), 'L/mol'],
              ['Peng-Robinson Molar Volume v_PR', pvtResults.prMolarVolume_L_mol.toFixed(5), 'L/mol'],
              ['Relative Ideal-Gas Volume Deviation', pvtResults.volumeDeviationPercent.toFixed(3), '%'],
            ],
          },
          {
            title: 'Isothermal Z vs. P Curve Sample',
            headers: ['Pressure (bar)', 'Z_ideal (-)', 'Z_PR (-)', 'v_ideal (L/mol)', 'v_PR (L/mol)', 'Deviation (%)'],
            rows: pressureSweepSeries.map((pt) => [
              pt.pressure_bar,
              pt.Z_ideal,
              pt.Z_PR_selected,
              pt.v_ideal_L_mol,
              pt.v_PR_L_mol,
              pt.deviationPercent,
            ]),
          },
        ]
      );
    } else {
      downloadSimulationCsv('entrolume-thermo-binary-vle', [
        {
          title: 'Entrolume — Ideal Binary VLE (Raoult & Dalton) Operating State',
          headers: ['Parameter', 'Value', 'Units'],
          rows: [
            ['Liquid Mole Fraction x_A', vleResults.xA.toFixed(4), 'mol/mol'],
            ['Pure A Saturation Pressure P_A^sat', vleResults.psatA_kPa.toFixed(2), 'kPa'],
            ['Pure B Saturation Pressure P_B^sat', vleResults.psatB_kPa.toFixed(2), 'kPa'],
            ['Relative Volatility alpha_AB', vleResults.relativeVolatility_alphaAB.toFixed(4), '-'],
            ['Partial Pressure p_A', vleResults.partialPressureA_kPa.toFixed(3), 'kPa'],
            ['Partial Pressure p_B', vleResults.partialPressureB_kPa.toFixed(3), 'kPa'],
            ['Bubble-Point Pressure P_bubble(x_A)', vleResults.bubblePressure_kPa.toFixed(3), 'kPa'],
            ['Equilibrium Vapor Mole Fraction y_A', vleResults.equilibriumVapor_yA.toFixed(4), 'mol/mol'],
            ['Dew-Point Pressure P_dew(y_A = x_A)', vleResults.dewPressureAtComposition_kPa.toFixed(3), 'kPa'],
            ['Cell Operating Pressure P_sys', vleResults.systemPressure_kPa.toFixed(2), 'kPa'],
            ['Phase State at P_sys', vleResults.phaseStateAtSystemPressure, '-'],
          ],
        },
        {
          title: 'Isothermal P-x-y Curve Data',
          headers: ['Mole Fraction', 'P_bubble (kPa)', 'P_dew (kPa)', 'p_A (kPa)', 'p_B (kPa)', 'y_A* (eq)'],
          rows: pxySeries.map((pt) => [
            pt.moleFraction,
            pt.bubblePressure_kPa,
            pt.dewPressure_kPa,
            pt.partialPressureA_kPa,
            pt.partialPressureB_kPa,
            pt.equilibriumVapor_yA,
          ]),
        },
      ]);
    }
  };

  const presetsList = useMemo(
    () =>
      activeModule === 'real-gas-pvt'
        ? THERMO_PVT_PRESETS.map((p) => ({ id: p.id, label: p.name }))
        : THERMO_VLE_PRESETS.map((p) => ({ id: p.id, label: p.name })),
    [activeModule]
  );

  // Module A / B switcher in Studio Top Bar
  const toolbarExtra = (
    <div
      className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 p-0.5"
      role="tablist"
      aria-label="Thermodynamics Laboratory Modules"
    >
      <button
        ref={(el) => {
          moduleTabRefs.current[0] = el;
        }}
        type="button"
        role="tab"
        id="tab-real-gas-pvt"
        aria-selected={activeModule === 'real-gas-pvt'}
        aria-controls="panel-real-gas-pvt"
        tabIndex={activeModule === 'real-gas-pvt' ? 0 : -1}
        onClick={() => setActiveModule('real-gas-pvt')}
        onKeyDown={(e) => {
          const nextIdx = getNextTabIndex(0, 2, e.key);
          if (nextIdx === null) return;
          e.preventDefault();
          setActiveModule(nextIdx === 0 ? 'real-gas-pvt' : 'binary-vle');
          moduleTabRefs.current[nextIdx]?.focus();
        }}
        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
          activeModule === 'real-gas-pvt'
            ? 'bg-amber-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Gauge className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>PVT (EOS)</span>
      </button>
      <button
        ref={(el) => {
          moduleTabRefs.current[1] = el;
        }}
        type="button"
        role="tab"
        id="tab-binary-vle"
        aria-selected={activeModule === 'binary-vle'}
        aria-controls="panel-binary-vle"
        tabIndex={activeModule === 'binary-vle' ? 0 : -1}
        onClick={() => setActiveModule('binary-vle')}
        onKeyDown={(e) => {
          const nextIdx = getNextTabIndex(1, 2, e.key);
          if (nextIdx === null) return;
          e.preventDefault();
          setActiveModule(nextIdx === 0 ? 'real-gas-pvt' : 'binary-vle');
          moduleTabRefs.current[nextIdx]?.focus();
        }}
        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
          activeModule === 'binary-vle'
            ? 'bg-amber-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Binary VLE</span>
      </button>
    </div>
  );

  const parameterPanel =
    activeModule === 'real-gas-pvt' ? (
      <div className="divide-y divide-slate-200 dark:divide-slate-800" data-testid="thermo-pvt-left-col">
        {/* Reference Fluid Selector Rail Section */}
        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Reference Chemical Species (NIST)
            </h2>
            <span className="text-[10px] font-mono font-semibold text-amber-700 dark:text-amber-400">
              {pvtResults.fluid.formula}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(THERMO_REFERENCE_FLUIDS) as ReferenceFluidId[]).map((fid) => {
              const fl = THERMO_REFERENCE_FLUIDS[fid];
              const isSelected = pvtInputs.fluidId === fid;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => handleSelectFluid(fid)}
                  className={`rounded-md border p-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-amber-600 bg-amber-50/80 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                      <MathInline latex={fl.formulaLatex} />
                    </span>
                    <span className="text-[10px] font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                      ω={fl.omega.toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {fl.name}
                  </div>
                  <div className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                    {fl.Tc_K.toFixed(0)} K · {fl.Pc_bar.toFixed(1)} bar
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified LabParameterPanel for PVT State */}
        <LabParameterPanel<PvtPanelValues>
          subtitle="Peng–Robinson state controls (SI)"
          groups={PVT_CONTROL_GROUPS}
          controls={PVT_CONTROLS}
          values={pvtPanelValues}
          onChange={handlePvtPanelChange}
          onReset={handleReset}
          footerContent={
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Cubic Root Branch (<MathInline latex="Z > B" />)
                </span>
                <span className="font-mono text-[10px] tabular-nums text-slate-600 dark:text-slate-400">
                  {pvtResults.rootDiagnosis.hasMultipleValidRoots ? '3 Roots' : '1 Root'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectRootPreference('vapor')}
                  className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    pvtInputs.rootPreference !== 'liquid'
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Vapor (<MathInline latex="Z_{\max}" />)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectRootPreference('liquid')}
                  disabled={!pvtResults.rootDiagnosis.hasMultipleValidRoots}
                  className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    pvtInputs.rootPreference === 'liquid' &&
                    pvtResults.rootDiagnosis.hasMultipleValidRoots
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Liquid (<MathInline latex="Z_{\min}" />)
                </button>
              </div>
            </div>
          }
        />
      </div>
    ) : (
      <div data-testid="thermo-vle-left-col">
        <LabParameterPanel<BinaryVLEInputs>
          subtitle="Hypothetical ideal components A & B (Raoult's Law)"
          groups={VLE_CONTROL_GROUPS}
          controls={VLE_CONTROLS}
          values={vleInputs}
          onChange={handleVlePanelChange}
          onReset={handleReset}
          footerContent={
            <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-2">
              2-Phase Window: {vleResults.dewPressureAtComposition_kPa.toFixed(1)}–
              {vleResults.bubblePressure_kPa.toFixed(1)} kPa
            </div>
          }
        />
      </div>
    );

  const alerts =
    activeModule === 'real-gas-pvt' ? (
      <LabValidationAlerts
        issues={[
          ...pvtResults.validationErrors.map((message) => ({
            severity: 'error' as const,
            message,
          })),
          ...pvtResults.advisories.map((message) => ({
            severity: 'warning' as const,
            message,
          })),
        ]}
        warningTitle="Thermodynamic State & Cubic Root Advisory (Peng–Robinson EOS)"
      />
    ) : (
      <LabValidationAlerts
        issues={[
          ...vleResults.validationErrors.map((message) => ({
            severity: 'error' as const,
            message,
          })),
          ...vleResults.advisories.map((advisory) => ({
            message: phaseSplit(vleResults)===null && advisory.includes('V/F')
              ? 'Coincident equilibrium compositions leave the molar phase split undetermined.'
              : advisory.replace('enriched vapor', 'equilibrium vapor'),
            severity: 'warning' as const,
          })),
        ]}
        warningTitle="Phase Equilibrium & Tie-Line State Advisory (Raoult–Dalton VLE)"
      />
    );

  const simulateContent =
    activeModule === 'real-gas-pvt' ? (
      <div
        className="space-y-4"
        role="tabpanel"
        id="panel-real-gas-pvt"
        aria-labelledby="tab-real-gas-pvt"
        data-testid="thermo-pvt-right-col"
      >
        {/* 4-Column Primary PVT Telemetry Strip */}
        <LabTelemetryStrip columns={4}>
          <LabMetricCard
            label="Compressibility ($Z = Pv/RT$)"
            value={pvtResults.compressibilityFactor_Z.toFixed(4)}
            subtext={`Ideal Z = 1.000 (${pvtResults.regime})`}
            valueClassName="text-amber-700 dark:text-amber-400"
            testId="kpi-pvt-z"
          />
          <LabMetricCard
            label="PR Molar Volume ($v_{\mathrm{PR}}$)"
            value={`${pvtResults.prMolarVolume_L_mol.toFixed(4)} L/mol`}
            subtext={`Total V = ${pvtResults.totalVolumePR_L.toFixed(3)} L (${pvtResults.moles_n.toFixed(1)} mol)`}
            testId="kpi-pvt-vpr"
          />
          <LabMetricCard
            label="Ideal Volume ($v_{\mathrm{ideal}} = RT/P$)"
            value={`${pvtResults.idealMolarVolume_L_mol.toFixed(4)} L/mol`}
            subtext={`Total V_ideal = ${pvtResults.totalVolumeIdeal_L.toFixed(3)} L`}
            testId="kpi-pvt-videal"
          />
          <LabMetricCard
            label="Volume Deviation ($\Delta v / v_{\mathrm{ideal}}$)"
            value={`${pvtResults.volumeDeviationPercent >= 0 ? '+' : ''}${pvtResults.volumeDeviationPercent.toFixed(2)}%`}
            subtext={
              pvtResults.volumeDeviationPercent < 0
                ? 'Attraction-dominated (Z < 1)'
                : 'Repulsion-dominated (Z > 1)'
            }
            valueClassName={
              Math.abs(pvtResults.volumeDeviationPercent) > 15
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-100'
            }
            testId="kpi-pvt-deviation"
          />
        </LabTelemetryStrip>

        {/* Live PVT Cylinder Schematic */}
        <PureFluidPVTSchematic results={pvtResults} />

        {/* Primary PVT Operating Charts */}
        <PureFluidPVTCharts
          results={pvtResults}
          pressureSweepSeries={pressureSweepSeries}
          isothermData={isothermData}
          savedScenarios={savedPvtScenarios}
          onRemoveScenario={(id) =>
            setSavedPvtScenarios((prev) => prev.filter((s) => s.id !== id))
          }
          onClearScenarios={() => setSavedPvtScenarios([])}
          renderSection="charts"
        />
      </div>
    ) : (
      <div
        className="space-y-4"
        role="tabpanel"
        id="panel-binary-vle"
        aria-labelledby="tab-binary-vle"
        data-testid="thermo-vle-right-col"
      >
        {/* 4-Column Primary VLE Telemetry Strip */}
        <LabTelemetryStrip columns={4}>
          <LabMetricCard
            label="Bubble Pressure ($P_{\mathrm{bubble}}$)"
            value={`${vleResults.bubblePressure_kPa.toFixed(2)} kPa`}
            subtext={`First bubble at y_A = ${vleResults.equilibriumVapor_yA.toFixed(4)}`}
            valueClassName="text-amber-700 dark:text-amber-400"
            testId="kpi-vle-pbubble"
          />
          <LabMetricCard
            label="Bubble vapor ($y_A$)"
            value={vleResults.equilibriumVapor_yA.toFixed(4)}
            subtext={`y_B = ${vleResults.equilibriumVapor_yB.toFixed(4)} (x_A = ${vleResults.xA.toFixed(2)})`}
            valueClassName="text-amber-700 dark:text-amber-400"
            testId="kpi-vle-ya"
          />
          <LabMetricCard
            label="Dew Pressure ($P_{\mathrm{dew}}$)"
            value={`${vleResults.dewPressureAtComposition_kPa.toFixed(2)} kPa`}
            subtext={`First drop at x_A,dew = ${vleResults.equilibriumLiquidAtDew_xA.toFixed(4)}`}
            testId="kpi-vle-pdew"
          />
          <LabMetricCard
            label={`Cell State @ $P_{\\mathrm{sys}} = ${vleResults.systemPressure_kPa.toFixed(1)}\\,\\mathrm{kPa}$`}
            value={
              vleResults.phaseStateAtSystemPressure === 'Two-Phase Vapor–Liquid Equilibrium'
                ? phaseSplit(vleResults)===null ? 'Split indeterminate' : `2-Phase (V/F = ${(vleResults.vaporMoleFraction_betaV * 100).toFixed(0)}%)`
                : vleResults.phaseStateAtSystemPressure === 'Compressed (Subcooled) Liquid'
                  ? 'Subcooled Liquid'
                  : 'Superheated Vapor'
            }
            subtext={
              vleResults.tieLineLiquid_xA !== null && vleResults.tieLineVapor_yA !== null
                ? `Tie-line: x_A = ${vleResults.tieLineLiquid_xA.toFixed(3)}, y_A = ${vleResults.tieLineVapor_yA.toFixed(3)}`
                : 'Single-phase region'
            }
            valueClassName="text-amber-800 dark:text-amber-300"
            testId="kpi-vle-cell-state"
          />
        </LabTelemetryStrip>

        {/* Live Binary VLE Flash Cell Schematic */}
        <BinaryVLESchematic results={vleResults} />

        {/* Primary P-x-y & y-x Operating Charts */}
        <BinaryVLECharts
          results={vleResults}
          pxySeries={pxySeries}
          savedScenarios={savedVleScenarios}
          onRemoveScenario={(id) =>
            setSavedVleScenarios((prev) => prev.filter((s) => s.id !== id))
          }
          onClearScenarios={() => setSavedVleScenarios([])}
          renderSection="charts"
        />
      </div>
    );

  const analyzeContent =
    activeModule === 'real-gas-pvt' ? (
      <div className="space-y-5">
        <PVTExperimentPanel
          results={pvtResults}
          constraints={pvtConstraints}
          evaluation={pvtEvaluation}
          onUpdateConstraints={(patch) => setPvtConstraints((prev) => ({ ...prev, ...patch }))}
        />

        {/* Multi-Root Diagnostic Strip */}
        {pvtResults.rootDiagnosis.hasMultipleValidRoots && (
          <div
            className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/35 p-3.5 text-xs text-purple-950 dark:text-purple-100"
            data-testid="pvt-multi-root-diagnostic"
          >
            <div className="font-bold">
              Subcritical Three-Root Diagnostic (<MathInline latex="T < T_c" />):
            </div>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono">
              <div className="rounded bg-white/90 dark:bg-slate-900 px-2.5 py-1.5 border border-purple-200 dark:border-purple-800">
                <strong>Vapor (<MathInline latex="Z_{\max}" />):</strong>{' '}
                {pvtResults.rootDiagnosis.vaporLikeRoot_Z.toFixed(4)} (
                {pvtResults.vaporLikeMolarVolume_L_mol.toFixed(4)} L/mol)
              </div>
              <div className="rounded bg-white/90 dark:bg-slate-900 px-2.5 py-1.5 border border-purple-200 dark:border-purple-800">
                <strong>Liquid (<MathInline latex="Z_{\min}" />):</strong>{' '}
                {pvtResults.rootDiagnosis.liquidLikeRoot_Z?.toFixed(4) ?? '—'} (
                {pvtResults.liquidLikeMolarVolume_L_mol?.toFixed(4) ?? '—'} L/mol)
              </div>
              <div className="rounded bg-white/90 dark:bg-slate-900 px-2.5 py-1.5 border border-purple-200 dark:border-purple-800">
                <strong>Unstable (<MathInline latex="Z_{\mathrm{mid}}" />):</strong>{' '}
                {pvtResults.rootDiagnosis.unstableMiddleRoot_Z?.toFixed(4) ?? '—'}
              </div>
            </div>
          </div>
        )}

        {/* Secondary Metrics Disclosure */}
        <LabAdditionalMetricsDisclosure
          count={2}
          summary="Reduced coordinates ($T_r, P_r$) & dimensionless PR groups ($A, B$)"
          testId="thermo-pvt-additional-metrics"
        >
          <LabTelemetryStrip columns={2}>
            <LabMetricCard
              label="Reduced Coordinates ($T_r, P_r$)"
              value={`${pvtResults.reducedTemperature_Tr.toFixed(3)} / ${pvtResults.reducedPressure_Pr.toFixed(3)}`}
              subtext={`$\\alpha(T_r, \\omega)$ = ${pvtResults.alpha.toFixed(4)}, $\\kappa$ = ${pvtResults.kappa.toFixed(4)}`}
            />
            <LabMetricCard
              label="Dimensionless PR Groups ($A, B$)"
              value={`${pvtResults.dimensionless_A.toFixed(4)} / ${pvtResults.dimensionless_B.toFixed(4)}`}
              subtext={`Max cubic residual $|f(Z)|$ = ${pvtResults.rootDiagnosis.maxResidual.toExponential(1)}`}
            />
          </LabTelemetryStrip>
        </LabAdditionalMetricsDisclosure>

        <div id="study-plots" />

        <PureFluidPVTCharts
          results={pvtResults}
          pressureSweepSeries={pressureSweepSeries}
          isothermData={isothermData}
          savedScenarios={savedPvtScenarios}
          onLoadScenario={(loadedInputs) => {
            setPvtInputs({ ...loadedInputs });
            setActivePvtPresetId('custom');
          }}
          onRemoveScenario={(id) =>
            setSavedPvtScenarios((prev) => prev.filter((s) => s.id !== id))
          }
          onClearScenarios={() => setSavedPvtScenarios([])}
          renderSection="all"
        />
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2 text-xs text-slate-700 dark:text-slate-300">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            NIST Reference Context — {pvtResults.fluid.name} ({pvtResults.fluid.formula})
          </h3>
          <p className="leading-relaxed">{pvtResults.fluid.engineeringContext}</p>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Source: {pvtResults.fluid.referenceSource}
          </p>
        </div>
      </div>
    ) : (
      <div className="space-y-5">
        <VLEExperimentPanel
          results={vleResults}
          constraints={vleConstraints}
          evaluation={vleEvaluation}
          onUpdateConstraints={(patch) => setVleConstraints((prev) => ({ ...prev, ...patch }))}
        />

        <LabAdditionalMetricsDisclosure
          count={2}
          summary="Partial pressures ($p_A / p_B$) & relative volatility ($\alpha_{AB}$)"
          testId="thermo-vle-additional-metrics"
        >
          <LabTelemetryStrip columns={2}>
            <LabMetricCard
              label="Partial Pressures ($p_A / p_B$)"
              value={`${vleResults.partialPressureA_kPa.toFixed(1)} / ${vleResults.partialPressureB_kPa.toFixed(1)} kPa`}
              subtext={`Sum p_A + p_B = ${vleResults.bubblePressure_kPa.toFixed(2)} kPa`}
            />
            <LabMetricCard
              label="Relative Volatility ($\alpha_{AB} = P_A^{\mathrm{sat}}/P_B^{\mathrm{sat}}$)"
              value={vleResults.relativeVolatility_alphaAB.toFixed(3)}
              subtext={`More volatile: ${vleResults.moreVolatileComponent}`}
            />
          </LabTelemetryStrip>
        </LabAdditionalMetricsDisclosure>

        <div id="study-plots" />

        <BinaryVLECharts
          results={vleResults}
          pxySeries={pxySeries}
          savedScenarios={savedVleScenarios}
          onLoadScenario={(loadedInputs) => {
            setVleInputs({ ...loadedInputs });
            setActiveVlePresetId('custom');
          }}
          onRemoveScenario={(id) =>
            setSavedVleScenarios((prev) => prev.filter((s) => s.id !== id))
          }
          onClearScenarios={() => setSavedVleScenarios([])}
          renderSection="all"
        />
      </div>
    );

  const learnContent =
    activeModule === 'real-gas-pvt' ? (
      { reference: (<div className="space-y-6">
        <LabAssumptionsCard
          eyebrow="Model Scope & Limitations · Peng–Robinson EOS"
          title="Documented Engineering Assumptions"
          assumptions={PVT_MODEL_ASSUMPTIONS}
        />
        <LabTheoryDisclosureCard
          defaultExpanded
          eyebrow="Mathematical Formulation · Peng–Robinson Equation of State"
          title="Ideal Gas, Compressibility Factor $Z$, and Cubic Equations of State"
          subtitle="How Peng and Robinson (1976) modified the van der Waals attractive and repulsive terms to estimate real-fluid PVT behavior from critical constants $T_c, P_c, \omega$."
          expandLabel="Expand Peng–Robinson Equations & Nomenclature"
          collapseLabel="Hide Peng–Robinson Equations"
          concepts={[
            {
              title: 'Compressibility Factor Z',
              body: (
                <>
                  Defined as <MathInline latex="Z = \frac{Pv}{RT}" />. For an ideal gas,{' '}
                  <MathInline latex="Z = 1" /> at all states. For real fluids,{' '}
                  <MathInline latex="Z < 1" /> when cohesive attraction dominates and{' '}
                  <MathInline latex="Z > 1" /> when hard-sphere repulsion dominates.
                </>
              ),
            },
            {
              title: 'Peng–Robinson Pressure Form',
              body: (
                <>
                  Expresses pressure as{' '}
                  <MathInline latex="P = \frac{RT}{v - b} - \frac{a\alpha(T_r,\omega)}{v(v + b) + b(v - b)}" />,
                  requiring physical molar volume <MathInline latex="v > b" />.
                </>
              ),
            },
            {
              title: 'Critical Parameters & α(T_r, ω)',
              body: (
                <>
                  At the critical inflection point,{' '}
                  <MathInline latex="a = 0.45724\frac{R^2T_c^2}{P_c}" /> and{' '}
                  <MathInline latex="b = 0.07780\frac{RT_c}{P_c}" />, scaled by{' '}
                  <MathInline latex="\alpha = \left[1 + \kappa(1 - \sqrt{T_r})\right]^2" />.
                </>
              ),
            },
            {
              title: 'Dimensionless Cubic in Z',
              body: (
                <>
                  Substituting <MathInline latex="v = \frac{ZRT}{P}" /> gives{' '}
                  <MathInline latex="Z^3 - (1-B)Z^2 + (A - 3B^2 - 2B)Z - (AB - B^2 - B^3) = 0" />.
                </>
              ),
            },
          ]}
          detailedBlocks={[
            {
              title: '01. Ideal Gas Law & Compressibility Factor Definition',
              subtitle: 'Molar volume and dimensionless departure from ideal-gas behavior:',
              equations: [
                { latex: 'PV = nRT, \\qquad Pv_{\\mathrm{ideal}} = RT', equationNumber: '5.1' },
                {
                  latex: 'Z = \\frac{Pv}{RT} = \\frac{v_{\\mathrm{actual}}}{v_{\\mathrm{ideal}}}',
                  equationNumber: '5.2',
                  tone: 'teal',
                },
              ],
              definitions: [
                { symbolLatex: 'P,\\, T', description: 'Absolute pressure and absolute temperature', unitLatex: '\\mathrm{Pa,\\; K}' },
                { symbolLatex: 'v', description: 'Molar volume ($V / n$)', unitLatex: '\\mathrm{m^3/mol}' },
                { symbolLatex: 'R', description: `Universal gas constant (${GAS_CONSTANT_R.toFixed(5)})`, unitLatex: '\\mathrm{J/(mol\\cdot K)}' },
              ],
            },
            {
              title: '02. Peng–Robinson Equation of State & Critical Constants',
              subtitle: 'Explicit pressure equation and temperature-dependent attraction parameter:',
              equations: [
                { latex: 'P = \\frac{RT}{v - b} - \\frac{a\\alpha}{v(v + b) + b(v - b)}', equationNumber: '5.3', tone: 'teal' },
                { latex: 'a = 0.45724 \\frac{R^2 T_c^2}{P_c}, \\qquad b = 0.07780 \\frac{R T_c}{P_c}', equationNumber: '5.4' },
                { latex: '\\alpha(T_r, \\omega) = \\left[1 + \\kappa\\left(1 - \\sqrt{T_r}\\right)\\right]^2, \\quad \\kappa = 0.37464 + 1.54226\\omega - 0.26992\\omega^2', equationNumber: '5.5', tone: 'muted' },
              ],
              definitions: [
                { symbolLatex: 'T_c,\\, P_c,\\, \\omega', description: 'Critical temperature, critical pressure, and Pitzer acentric factor', unitLatex: '\\mathrm{K,\\; Pa,\\; -}' },
                { symbolLatex: 'a,\\, b', description: 'Peng–Robinson cohesive attraction and hard-sphere covolume parameters', unitLatex: '\\mathrm{Pa\\cdot m^6/mol^2,\\; m^3/mol}' },
              ],
            },
            {
              title: '03. Polynomial Cubic Form in Compressibility Factor Z',
              subtitle: 'Dimensionless polynomial solved analytically for real roots $Z > B$:',
              equations: [
                { latex: 'Z^3 - (1 - B)Z^2 + (A - 3B^2 - 2B)Z - (AB - B^2 - B^3) = 0', equationNumber: '5.6', tone: 'teal' },
                { latex: 'A = \\frac{a\\alpha P}{R^2 T^2}, \\qquad B = \\frac{bP}{RT}', equationNumber: '5.7' },
              ],
              definitions: [
                { symbolLatex: 'A,\\, B', description: 'Dimensionless Peng–Robinson attraction and covolume groups', unitLatex: '\\text{dimensionless}' },
              ],
            },
          ]}
        />
      </div>), practice: (
          <LabGuidedInquiryCard<PureFluidPVTInputs>
          questions={THERMO_PVT_GUIDED_QUESTIONS}
          onApplyInputs={(suggested) => {
            setPvtInputs({ ...suggested });
            setActivePvtPresetId('guided');
          }}
          derivationHeading="Peng–Robinson & Real-Gas PVT Explanation"
        />
        ) }
    ) : (
      { reference: (<div className="space-y-6">
        <LabAssumptionsCard
          eyebrow="Model Scope & Limitations · Ideal Binary VLE"
          title="Documented Engineering Assumptions"
          assumptions={VLE_MODEL_ASSUMPTIONS}
        />
        <LabTheoryDisclosureCard
          defaultExpanded
          eyebrow="Mathematical Formulation · Raoult's Law & Dalton's Law"
          title="Ideal Binary Vapor–Liquid Equilibrium & $P\text{–}x\text{–}y$ Phase Diagrams"
          subtitle="Deriving bubble-point pressure, dew-point pressure, equilibrium vapor enrichment, and constant relative volatility $\alpha_{AB}$ from fundamental phase equilibrium."
          expandLabel="Expand Binary VLE Equations & Nomenclature"
          collapseLabel="Hide Binary VLE Equations"
          concepts={[
            {
              title: "Raoult's Law (Liquid Phase)",
              body: (
                <>
                  In an ideal liquid mixture, <MathInline latex="p_i = x_i P_i^{\mathrm{sat}}(T)" />.
                </>
              ),
            },
            {
              title: "Dalton's Law (Vapor Phase)",
              body: (
                <>
                  In an ideal gas mixture at total pressure <MathInline latex="P" />,{' '}
                  <MathInline latex="p_i = y_i P" />, where <MathInline latex="y_A + y_B = 1" />.
                </>
              ),
            },
            {
              title: 'Bubble-Point & Dew-Point Curves',
              body: (
                <>
                  <MathInline latex="P_{\mathrm{bubble}}(x_A) = x_A P_A^{\mathrm{sat}} + (1 - x_A) P_B^{\mathrm{sat}}" />{' '}
                  and{' '}
                  <MathInline latex="\frac{1}{P_{\mathrm{dew}}(y_A)} = \frac{y_A}{P_A^{\mathrm{sat}}} + \frac{1 - y_A}{P_B^{\mathrm{sat}}}" />.
                </>
              ),
            },
            {
              title: 'Connection to Distillation',
              body: (
                <>
                  <MathInline latex="\alpha_{AB} = P_A^{\mathrm{sat}} / P_B^{\mathrm{sat}}" />{' '}
                  generates <MathInline latex="y_A = \frac{\alpha_{AB} x_A}{1 + (\alpha_{AB} - 1)x_A}" />.
                </>
              ),
            },
          ]}
          detailedBlocks={[
            {
              title: "01. Raoult's Law, Dalton's Law & Mole-Fraction Normalization",
              subtitle: 'Equating chemical potentials across an ideal liquid and ideal gas phase:',
              equations: [
                { latex: 'p_A = y_A P = x_A P_A^{\\mathrm{sat}}, \\qquad p_B = y_B P = (1 - x_A) P_B^{\\mathrm{sat}}', equationNumber: '5.8', tone: 'teal' },
                { latex: 'x_A + x_B = 1, \\qquad y_A + y_B = 1', equationNumber: '5.9' },
              ],
              definitions: [
                { symbolLatex: 'x_A,\\, x_B', description: 'Liquid-phase mole fractions of components A and B', unitLatex: '\\mathrm{mol/mol}' },
                { symbolLatex: 'y_A,\\, y_B', description: 'Vapor-phase mole fractions of components A and B', unitLatex: '\\mathrm{mol/mol}' },
                { symbolLatex: 'P_A^{\\mathrm{sat}},\\, P_B^{\\mathrm{sat}}', description: 'Pure-component saturation vapor pressures at system temperature $T$', unitLatex: '\\mathrm{kPa}' },
              ],
            },
            {
              title: '02. Bubble-Point Pressure, Dew-Point Pressure & Relative Volatility',
              subtitle: 'Phase boundaries enclosing the two-phase isothermal VLE lens:',
              equations: [
                { latex: 'P_{\\mathrm{bubble}}(x_A) = x_A P_A^{\\mathrm{sat}} + (1 - x_A) P_B^{\\mathrm{sat}}, \\qquad y_A = \\frac{x_A P_A^{\\mathrm{sat}}}{P_{\\mathrm{bubble}}}', equationNumber: '5.10', tone: 'teal' },
                { latex: '\\frac{1}{P_{\\mathrm{dew}}(y_A)} = \\frac{y_A}{P_A^{\\mathrm{sat}}} + \\frac{1 - y_A}{P_B^{\\mathrm{sat}}}', equationNumber: '5.11' },
                { latex: '\\alpha_{AB} = \\frac{P_A^{\\mathrm{sat}}}{P_B^{\\mathrm{sat}}}, \\qquad y_A = \\frac{\\alpha_{AB} x_A}{1 + (\\alpha_{AB} - 1)x_A}', equationNumber: '5.12', tone: 'muted' },
              ],
              definitions: [
                { symbolLatex: 'P_{\\mathrm{bubble}},\\, P_{\\mathrm{dew}}', description: 'Isothermal bubble-point and dew-point boundary pressures', unitLatex: '\\mathrm{kPa}' },
                { symbolLatex: '\\alpha_{AB}', description: 'Intrinsic relative volatility of component A with respect to B', unitLatex: '\\text{dimensionless}' },
              ],
            },
          ]}
        />
      </div>), practice: (
          <LabGuidedInquiryCard<BinaryVLEInputs>
          questions={THERMO_VLE_GUIDED_QUESTIONS}
          onApplyInputs={(suggested) => {
            setVleInputs({ ...suggested });
            setActiveVlePresetId('guided');
          }}
          derivationHeading="Raoult–Dalton Binary VLE Explanation"
        />
        ) }
    );

  return (
    <div data-testid="thermodynamics-lab-workspace">
      <LabWorkbenchShell
        switchMode={(id) => setActiveModule(id === 'flash' ? 'binary-vle' : 'real-gas-pvt')}
        guide={
          activeModule === 'real-gas-pvt'
            ? bindPlan(
                'gas',
                gas.example,
                pvtInputs,
                (next) => {
                  setPvtInputs(next);
                  setActivePvtPresetId('custom');
                },
                {
                  fluidId: 'Gas',
                  temperature_K: 'Temperature (K)',
                  pressure_Pa: 'Pressure (Pa)',
                  moles_n: 'Amount (mol)',
                  rootPreference: 'Root',
                },
              )
            : bindPlan(
                'flash',
                flash.example,
                vleInputs,
                (next) => {
                  setVleInputs(next);
                  setActiveVlePresetId('custom');
                },
                {
                  liquidMoleFraction_xA: 'Overall zₐ',
                  psatA_kPa: 'A saturation (kPa)',
                  psatB_kPa: 'B saturation (kPa)',
                  systemPressure_kPa: 'Pressure (kPa)',
                },
                [['Phase', vleResults.phaseStateAtSystemPressure]],
              )
        }
        study={activeModule === 'real-gas-pvt'
          ? bindStudy(gas, pvtInputs, pvtResults, next => { setPvtInputs(next); setActivePvtPresetId('custom'); })
          : bindStudy(flash, vleInputs, vleResults, next => { setVleInputs(next); setActiveVlePresetId('custom'); })}
        labId="thermodynamics"
        labCode="05"
        labTitle="Chemical Engineering Thermodynamics Virtual Laboratory"
        labShortTitle="Thermodynamics"
        presets={presetsList}
        activePresetId={activeModule === 'real-gas-pvt' ? activePvtPresetId : activeVlePresetId}
        onSelectPreset={(id) => {
          if (activeModule === 'real-gas-pvt') {
            handleApplyPvtPreset(id);
          } else {
            handleApplyVlePreset(id);
          }
        }}
        onSaveRun={
          activeModule === 'real-gas-pvt' ? handleSavePvtScenario : handleSaveVleScenario
        }
        canSaveRun={activeModule === 'real-gas-pvt' ? pvtResults.isValid : vleResults.isValid}
        onExportCsv={handleExportCsv}
        canExportCsv={activeModule === 'real-gas-pvt' ? pvtResults.isValid : vleResults.isValid}
        onReset={handleReset}
        savedRunsCount={
          activeModule === 'real-gas-pvt' ? savedPvtScenarios.length : savedVleScenarios.length
        }
        analyzeExperimentStatus={
          (activeModule === 'real-gas-pvt' ? pvtEvaluation.status : vleEvaluation.status) ===
          'meets_all'
            ? 'passed'
            : 'active'
        }
        toolbarExtra={toolbarExtra}
        parameterPanel={parameterPanel}
        alerts={alerts}
        simulateContent={simulateContent}
        analyzeContent={analyzeContent}
        learnContent={learnContent}
      />
    </div>
  );
}
