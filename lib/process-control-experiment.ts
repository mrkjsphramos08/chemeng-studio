/**
 * Lab 06 — Engineering-First Process Dynamics & Control Experiment Module
 *
 * Pure scientific evaluation, controller gain sensitivity analysis, actuator
 * saturation / anti-windup comparison, and fair scenario comparison logic.
 *
 * Reuses `simulateProcessControl` directly from `./process-control` without
 * duplicating the FOPDT / PID numerical engine or modifying engine outputs.
 */

import {
  PROCESS_CONTROL_PRESETS,
  ProcessControlInputs,
  ProcessControlResults,
  simulateProcessControl,
} from './process-control';

export interface ControlScenarioRecord {
  id: string;
  label: string;
  inputs: ProcessControlInputs;
  results: ProcessControlResults;
}

export const DEFAULT_PROCESS_CONTROL_BASELINE_INPUTS: ProcessControlInputs = {
  ...(PROCESS_CONTROL_PRESETS.find((p) => p.id === 'pi-integral-action') ??
    PROCESS_CONTROL_PRESETS[0]).inputs,
};

export interface ControllerPerformanceSpec {
  /** Maximum allowable percent overshoot relative to setpoint step amplitude |Δr| (%) */
  maxOvershootPercent: number;
  /** Maximum allowable ±2% settling time measured from step event (s) */
  maxSettlingTime_s: number;
  /** Maximum allowable magnitude of finite-horizon final tracking error |r(t_end) - Y(t_end)| (% PV) */
  maxFinalError_pct: number;
  /** Optional actuator saturation duration limit toggle */
  enableSaturationConstraint: boolean;
  /** Maximum allowable cumulative actuator saturation duration (s) when enabled */
  maxSaturationDuration_s: number;
}

export const DEFAULT_CONTROLLER_PERFORMANCE_SPEC: ControllerPerformanceSpec = {
  maxOvershootPercent: 10.0,
  maxSettlingTime_s: 40.0,
  maxFinalError_pct: 0.5,
  enableSaturationConstraint: false,
  maxSaturationDuration_s: 25.0,
};

export type ControllerEvaluationStatus =
  | 'meets_all'
  | 'excessive_overshoot'
  | 'settling_exceeded'
  | 'tracking_error_exceeded'
  | 'saturation_exceeded'
  | 'multiple_violated'
  | 'insufficient_horizon'
  | 'not_evaluated_inapplicable'
  | 'invalid_operating_conditions';

export type ControllerInapplicableReason =
  | 'none'
  | 'open_loop'
  | 'zero_setpoint_step'
  | 'pure_disturbance'
  | 'invalid_inputs'
  | 'invalid_spec';

export type SpecCheckId = 'overshoot' | 'settling' | 'final_error' | 'saturation';

export interface SpecCheckResult {
  id: SpecCheckId;
  label: string;
  enabled: boolean;
  applicable: boolean;
  actualValue: number | null;
  limitValue: number;
  unit: string;
  pass: boolean | null;
  /** Positive or zero indicates headroom inside limit; negative indicates violation magnitude */
  margin: number | null;
  summary: string;
}

export interface ActuatorBehaviorSummary {
  maxCommand_Ucmd: number;
  minCommand_Ucmd: number;
  maxActual_Uact: number;
  minActual_Uact: number;
  saturationDuration_s: number;
  saturationPercent: number;
  isSaturated: boolean;
  /** True when unconstrained command u_cmd exceeds physical bounds [U_min, U_max] by > 0.5% MV */
  hasCommandExcess: boolean;
  commandExcessPeak_pct: number;
}

export interface ControllerPerformanceEvaluation {
  status: ControllerEvaluationStatus;
  statusLabel: string;
  isEvaluated: boolean;
  meetsAll: boolean;
  inapplicableReason: ControllerInapplicableReason;
  hasActiveDisturbance: boolean;
  setpointStepDelta_pct: number;
  isInsufficientHorizon: boolean;
  checks: {
    overshoot: SpecCheckResult;
    settling: SpecCheckResult;
    finalError: SpecCheckResult;
    saturation: SpecCheckResult;
  };
  violatedChecks: SpecCheckId[];
  actuatorSummary: ActuatorBehaviorSummary;
  interpretations: string[];
}

export interface GainSensitivityPoint {
  kc: number;
  overshootPercent: number | null;
  settlingTime_2pct_s: number | null;
  finalAbsError_pct: number;
  iae: number;
  saturationDuration_s: number;
  isSettled: boolean;
  meetsAll: boolean;
  status: ControllerEvaluationStatus;
  isActive: boolean;
}

export interface GainSensitivityResult {
  applicable: boolean;
  inapplicableMessage: string | null;
  minKc: number;
  maxKc: number;
  activeKc: number;
  points: GainSensitivityPoint[];
  unsettledCount: number;
  compliantCount: number;
  summaryNote: string;
}

export interface TestConditionComparison {
  comparable: boolean;
  differences: string[];
}

export interface EvaluatedScenarioRow {
  id: string;
  label: string;
  isLive: boolean;
  inputs: ProcessControlInputs;
  results: ProcessControlResults;
  evaluation: ControllerPerformanceEvaluation;
  isComparableToReference: boolean;
  conditionDifferences: string[];
}

export interface ControlScenarioComparisonSummary {
  rows: EvaluatedScenarioRow[];
  allComparable: boolean;
  comparisonWarning: string | null;
  differingParameters: string[];
  evaluatedCount: number;
  passingCount: number;
  passingLabels: string[];
  lowestIaeRowId: string | null;
  lowestEffortRowId: string | null;
  fastestSettlingRowId: string | null;
  tradeoffNote: string;
}

export interface AntiWindupComparisonSummary {
  applicable: boolean;
  offResults: ProcessControlResults;
  onResults: ProcessControlResults;
  offEvaluation: ControllerPerformanceEvaluation;
  onEvaluation: ControllerPerformanceEvaluation;
  overshootDelta_pct: number | null;
  settlingDelta_s: number | null;
  iaeDelta: number;
  saturationDelta_s: number;
  maxCommandDelta_pct: number;
  isSaturationActiveInPair: boolean;
}

const EPS = 1e-9;
const STEP_EPS = 1e-4;

function isFinitePositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function isFiniteNonNegative(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

export function validatePerformanceSpec(spec: ControllerPerformanceSpec): string[] {
  const errors: string[] = [];
  if (!isFiniteNonNegative(spec.maxOvershootPercent) || spec.maxOvershootPercent > 200) {
    errors.push('Maximum allowable overshoot must be between 0% and 200%.');
  }
  if (!isFinitePositive(spec.maxSettlingTime_s) || spec.maxSettlingTime_s > 5000) {
    errors.push('Maximum allowable settling time must be greater than 0 s (up to 5000 s).');
  }
  if (!isFiniteNonNegative(spec.maxFinalError_pct) || spec.maxFinalError_pct > 50) {
    errors.push('Maximum allowable final tracking error must be between 0% and 50% PV.');
  }
  if (
    spec.enableSaturationConstraint &&
    (!isFiniteNonNegative(spec.maxSaturationDuration_s) || spec.maxSaturationDuration_s > 5000)
  ) {
    errors.push('Maximum allowable saturation duration must be 0 s or greater.');
  }
  return errors;
}

function computeActuatorSummary(
  inputs: ProcessControlInputs,
  results: ProcessControlResults
): ActuatorBehaviorSummary {
  let maxActual = -Infinity;
  let minActual = Infinity;
  for (let i = 0; i < results.timeSeries.length; i++) {
    const u = results.timeSeries[i].actuatorOutput_Uact;
    if (u > maxActual) maxActual = u;
    if (u < minActual) minActual = u;
  }
  if (!Number.isFinite(maxActual) || !Number.isFinite(minActual)) {
    maxActual = inputs.baselineActuator_U0 ?? 50.0;
    minActual = inputs.baselineActuator_U0 ?? 50.0;
  }

  const maxCmd = results.metrics.maxCommand_Ucmd;
  const minCmd = results.metrics.minCommand_Ucmd;
  const upperExcess = Math.max(0, maxCmd - inputs.actuatorMax_Umax);
  const lowerExcess = Math.max(0, inputs.actuatorMin_Umin - minCmd);
  const commandExcessPeak_pct = Math.max(upperExcess, lowerExcess);

  return {
    maxCommand_Ucmd: maxCmd,
    minCommand_Ucmd: minCmd,
    maxActual_Uact: maxActual,
    minActual_Uact: minActual,
    saturationDuration_s: results.metrics.saturationDuration_s,
    saturationPercent: results.metrics.saturationPercent,
    isSaturated: results.metrics.saturationDuration_s > EPS,
    hasCommandExcess: commandExcessPeak_pct > 0.5,
    commandExcessPeak_pct,
  };
}

function makeInapplicableChecks(spec: ControllerPerformanceSpec, reasonText: string): {
  overshoot: SpecCheckResult;
  settling: SpecCheckResult;
  finalError: SpecCheckResult;
  saturation: SpecCheckResult;
} {
  return {
    overshoot: {
      id: 'overshoot',
      label: 'Percent Overshoot',
      enabled: true,
      applicable: false,
      actualValue: null,
      limitValue: spec.maxOvershootPercent,
      unit: '%',
      pass: null,
      margin: null,
      summary: reasonText,
    },
    settling: {
      id: 'settling',
      label: '±2% Settling Time',
      enabled: true,
      applicable: false,
      actualValue: null,
      limitValue: spec.maxSettlingTime_s,
      unit: 's',
      pass: null,
      margin: null,
      summary: reasonText,
    },
    finalError: {
      id: 'final_error',
      label: 'Final Tracking Error |e_final|',
      enabled: true,
      applicable: false,
      actualValue: null,
      limitValue: spec.maxFinalError_pct,
      unit: '% PV',
      pass: null,
      margin: null,
      summary: reasonText,
    },
    saturation: {
      id: 'saturation',
      label: 'Actuator Saturation Duration',
      enabled: spec.enableSaturationConstraint,
      applicable: false,
      actualValue: null,
      limitValue: spec.maxSaturationDuration_s,
      unit: 's',
      pass: null,
      margin: null,
      summary: spec.enableSaturationConstraint ? reasonText : 'Optional limit disabled',
    },
  };
}

/**
 * Evaluate a simulated control run against active quantitative dynamic performance limits.
 * Uses only exact solver-computed metrics from `results` (never fabricates metrics or turns
 * undefined/null settling time into 0).
 */
export function evaluateControllerPerformance(
  inputs: ProcessControlInputs,
  results: ProcessControlResults,
  spec: ControllerPerformanceSpec
): ControllerPerformanceEvaluation {
  const stepDelta = inputs.setpointTarget_Ysp - inputs.initialOutput_Y0;
  const absStepDelta = Math.abs(stepDelta);
  const hasActiveDisturbance = Math.abs(inputs.disturbanceMagnitude_d) > STEP_EPS;
  const actuatorSummary = computeActuatorSummary(inputs, results);
  const specErrors = validatePerformanceSpec(spec);

  // 1. Invalid simulation inputs or invalid performance limits
  if (!results.isValid || results.timeSeries.length === 0) {
    return {
      status: 'invalid_operating_conditions',
      statusLabel: 'Invalid Operating Conditions',
      isEvaluated: false,
      meetsAll: false,
      inapplicableReason: 'invalid_inputs',
      hasActiveDisturbance,
      setpointStepDelta_pct: stepDelta,
      isInsufficientHorizon: false,
      checks: makeInapplicableChecks(spec, 'Resolve invalid simulation inputs'),
      violatedChecks: [],
      actuatorSummary,
      interpretations: [
        results.validationErrors[0] ??
          'Current process or controller parameters are invalid. Correct the highlighted inputs to evaluate performance.',
      ],
    };
  }

  if (specErrors.length > 0) {
    return {
      status: 'invalid_operating_conditions',
      statusLabel: 'Invalid Specification Limits',
      isEvaluated: false,
      meetsAll: false,
      inapplicableReason: 'invalid_spec',
      hasActiveDisturbance,
      setpointStepDelta_pct: stepDelta,
      isInsufficientHorizon: false,
      checks: makeInapplicableChecks(spec, 'Enter valid performance limits'),
      violatedChecks: [],
      actuatorSummary,
      interpretations: specErrors,
    };
  }

  // 2. Open-loop mode (no feedback controller)
  if (inputs.controllerMode === 'open-loop') {
    const absOpenLoopStep = Math.abs(inputs.openLoopStep_du);
    const interps: string[] = [
      'Open-loop manual step response has no feedback controller; closed-loop setpoint-tracking specifications are not evaluated.',
      absOpenLoopStep > STEP_EPS
        ? `Manual actuator step Δu = ${inputs.openLoopStep_du > 0 ? '+' : ''}${inputs.openLoopStep_du.toFixed(1)}% MV drives steady process change Kp·Δu = ${(inputs.processGain_Kp * inputs.openLoopStep_du).toFixed(2)}% PV with time constant τ = ${inputs.timeConstant_tau_s.toFixed(1)} s and dead time θ = ${inputs.deadTime_theta_s.toFixed(1)} s.`
        : 'Manual actuator step Δu = 0% MV produces no open-loop process change. Switch to P, PI, or PID mode to evaluate closed-loop tracking.',
    ];
    return {
      status: 'not_evaluated_inapplicable',
      statusLabel: 'Open-Loop (Not Evaluated)',
      isEvaluated: false,
      meetsAll: false,
      inapplicableReason: 'open_loop',
      hasActiveDisturbance,
      setpointStepDelta_pct: stepDelta,
      isInsufficientHorizon: false,
      checks: makeInapplicableChecks(spec, 'Switch to P, PI, or PID mode'),
      violatedChecks: [],
      actuatorSummary,
      interpretations: interps,
    };
  }

  // 3. Zero setpoint step amplitude (either pure regulatory disturbance test or completely idle)
  if (absStepDelta <= STEP_EPS) {
    if (hasActiveDisturbance) {
      const peakDev = results.metrics.peakDisturbanceDeviation;
      const finalAbsErr = Math.abs(results.metrics.steadyStateError_ess);
      return {
        status: 'not_evaluated_inapplicable',
        statusLabel: 'Pure Disturbance Test (Not Servo-Evaluated)',
        isEvaluated: false,
        meetsAll: false,
        inapplicableReason: 'pure_disturbance',
        hasActiveDisturbance: true,
        setpointStepDelta_pct: 0,
        isInsufficientHorizon: false,
        checks: makeInapplicableChecks(spec, 'Requires nonzero setpoint step (Δr ≠ 0)'),
        violatedChecks: [],
        actuatorSummary,
        interpretations: [
          `Setpoint step amplitude Δr = 0% PV with active load disturbance d = ${inputs.disturbanceMagnitude_d > 0 ? '+' : ''}${inputs.disturbanceMagnitude_d.toFixed(1)}% MV. Percent overshoot and setpoint-step settling limits are not defined for a zero-amplitude setpoint step.`,
          `Regulatory rejection results within t_sim = ${inputs.simulationDuration_s.toFixed(0)} s: peak deviation = ${peakDev !== null ? `${peakDev.toFixed(2)}% PV` : 'N/A'}, final tracking error |e_final| = ${finalAbsErr.toFixed(3)}% PV, IAE = ${results.metrics.iae.toFixed(1)} %·s.`,
        ],
      };
    }

    return {
      status: 'not_evaluated_inapplicable',
      statusLabel: 'Zero Setpoint Step (Not Evaluated)',
      isEvaluated: false,
      meetsAll: false,
      inapplicableReason: 'zero_setpoint_step',
      hasActiveDisturbance: false,
      setpointStepDelta_pct: 0,
      isInsufficientHorizon: false,
      checks: makeInapplicableChecks(spec, 'Set Y_sp ≠ Y_0 to run step test'),
      violatedChecks: [],
      actuatorSummary,
      interpretations: [
        `Setpoint target Y_sp (${inputs.setpointTarget_Ysp.toFixed(1)}%) equals initial output Y_0 (${inputs.initialOutput_Y0.toFixed(1)}%) with no load disturbance. Apply a nonzero setpoint step to evaluate overshoot and settling time.`,
      ],
    };
  }

  // 4. Active Closed-Loop Setpoint Step Evaluation
  const m = results.metrics;
  const overshootActual = m.overshootPercent;
  const settlingActual = m.settlingTime_2pct_s;
  const finalAbsError = Math.abs(m.steadyStateError_ess);
  const satDuration = m.saturationDuration_s;

  // Determine whether an unsettled response is caused by an insufficient simulation horizon
  // (rather than P-only steady-state offset or sustained/growing oscillation).
  const isUnstableOscillation =
    m.stabilityStatus === 'Sustained / Growing Oscillation (Unstable)';
  const settlingBand = Math.max(0.02 * absStepDelta, 0.05);
  const isPOnlyOffsetBlocked =
    inputs.controllerMode === 'P' &&
    m.theoreticalProportionalOffset_ess !== null &&
    Math.abs(m.theoreticalProportionalOffset_ess) > settlingBand;

  const isInsufficientHorizon =
    !m.isSettledWithinWindow &&
    !isUnstableOscillation &&
    !isPOnlyOffsetBlocked &&
    (m.settlingStatus.toLowerCase().includes('unverified hold') ||
      inputs.simulationDuration_s - inputs.setpointStepTime_s <
        Math.max(spec.maxSettlingTime_s + 5, inputs.timeConstant_tau_s * 2.5) ||
      Math.abs(m.terminalSlope_dYdt) > 1e-3);

  // Check 1: Percent Overshoot
  const overshootPass =
    overshootActual !== null ? overshootActual <= spec.maxOvershootPercent + EPS : false;
  const overshootMargin =
    overshootActual !== null ? spec.maxOvershootPercent - overshootActual : null;
  const overshootCheck: SpecCheckResult = {
    id: 'overshoot',
    label: 'Percent Overshoot',
    enabled: true,
    applicable: true,
    actualValue: overshootActual,
    limitValue: spec.maxOvershootPercent,
    unit: '%',
    pass: overshootPass,
    margin: overshootMargin,
    summary:
      overshootActual === null
        ? 'Overshoot undefined'
        : overshootPass
          ? `Within limit by ${(overshootMargin ?? 0).toFixed(2)}%`
          : `Exceeds limit by ${Math.abs(overshootMargin ?? 0).toFixed(2)}%`,
  };

  // Check 2: ±2% Settling Time (never treat null as 0 or compliant!)
  const settlingPass =
    m.isSettledWithinWindow &&
    settlingActual !== null &&
    settlingActual <= spec.maxSettlingTime_s + EPS;
  const settlingMargin =
    m.isSettledWithinWindow && settlingActual !== null
      ? spec.maxSettlingTime_s - settlingActual
      : null;
  const settlingCheck: SpecCheckResult = {
    id: 'settling',
    label: '±2% Settling Time',
    enabled: true,
    applicable: true,
    actualValue: m.isSettledWithinWindow ? settlingActual : null,
    limitValue: spec.maxSettlingTime_s,
    unit: 's',
    pass: settlingPass,
    margin: settlingMargin,
    summary: !m.isSettledWithinWindow
      ? isPOnlyOffsetBlocked
        ? `Unsettled (P-only offset ${finalAbsError.toFixed(2)}% > ±${settlingBand.toFixed(2)}% band)`
        : isUnstableOscillation
          ? 'Unsettled (sustained/growing oscillation)'
          : isInsufficientHorizon
            ? `Unsettled within ${inputs.simulationDuration_s.toFixed(0)} s horizon`
            : `Not settled within ${inputs.simulationDuration_s.toFixed(0)} s window`
      : settlingPass
        ? `Under limit by ${(settlingMargin ?? 0).toFixed(1)} s`
        : `Exceeds limit by ${Math.abs(settlingMargin ?? 0).toFixed(1)} s`,
  };

  // Check 3: Finite-Horizon Final Tracking Error |e_final| at t = t_sim
  const finalErrorPass = finalAbsError <= spec.maxFinalError_pct + EPS;
  const finalErrorMargin = spec.maxFinalError_pct - finalAbsError;
  const finalErrorCheck: SpecCheckResult = {
    id: 'final_error',
    label: 'Final Tracking Error |e_final|',
    enabled: true,
    applicable: true,
    actualValue: finalAbsError,
    limitValue: spec.maxFinalError_pct,
    unit: '% PV',
    pass: finalErrorPass,
    margin: finalErrorMargin,
    summary: finalErrorPass
      ? `Within limit at t = ${inputs.simulationDuration_s.toFixed(0)} s`
      : `Exceeds limit by ${Math.abs(finalErrorMargin).toFixed(2)}% PV`,
  };

  // Check 4: Optional Actuator Saturation Duration
  const saturationPass = spec.enableSaturationConstraint
    ? satDuration <= spec.maxSaturationDuration_s + EPS
    : null;
  const saturationMargin = spec.enableSaturationConstraint
    ? spec.maxSaturationDuration_s - satDuration
    : null;
  const saturationCheck: SpecCheckResult = {
    id: 'saturation',
    label: 'Actuator Saturation Duration',
    enabled: spec.enableSaturationConstraint,
    applicable: spec.enableSaturationConstraint,
    actualValue: satDuration,
    limitValue: spec.maxSaturationDuration_s,
    unit: 's',
    pass: saturationPass,
    margin: saturationMargin,
    summary: !spec.enableSaturationConstraint
      ? satDuration > EPS
        ? `Informational: saturated ${satDuration.toFixed(1)} s (${m.saturationPercent.toFixed(0)}%)`
        : 'Optional limit off · unsaturated'
      : saturationPass
        ? `Under limit by ${(saturationMargin ?? 0).toFixed(1)} s`
        : `Exceeds limit by ${Math.abs(saturationMargin ?? 0).toFixed(1)} s`,
  };

  const violatedChecks: SpecCheckId[] = [];
  if (!overshootPass) violatedChecks.push('overshoot');
  if (!settlingPass) violatedChecks.push('settling');
  if (!finalErrorPass) violatedChecks.push('final_error');
  if (spec.enableSaturationConstraint && saturationPass === false) {
    violatedChecks.push('saturation');
  }

  // Classify overall status unambiguously
  let status: ControllerEvaluationStatus;
  let statusLabel: string;

  if (violatedChecks.length === 0) {
    status = 'meets_all';
    statusLabel = 'Meets All Specifications';
  } else if (
    isInsufficientHorizon &&
    overshootPass &&
    (!spec.enableSaturationConstraint || saturationPass === true)
  ) {
    // Response has not had enough simulation horizon to finish settling (and did not violate OS/sat)
    status = 'insufficient_horizon';
    statusLabel = 'Insufficient Simulation Horizon';
  } else if (violatedChecks.length > 1) {
    status = 'multiple_violated';
    statusLabel = 'Multiple Specifications Violated';
  } else {
    switch (violatedChecks[0]) {
      case 'overshoot':
        status = 'excessive_overshoot';
        statusLabel = 'Excessive Overshoot';
        break;
      case 'settling':
        status = 'settling_exceeded';
        statusLabel = 'Settling Time Exceeded';
        break;
      case 'final_error':
        status = 'tracking_error_exceeded';
        statusLabel = 'Final Tracking Error Exceeded';
        break;
      case 'saturation':
        status = 'saturation_exceeded';
        statusLabel = 'Saturation Limit Exceeded';
        break;
    }
  }

  // Build concise, solver-derived, scientifically honest engineering interpretations
  const interpretations: string[] = [];

  if (status === 'meets_all') {
    interpretations.push(
      `${inputs.controllerMode} tuning (Kc = ${inputs.controllerGain_Kc.toFixed(2)}${inputs.controllerMode !== 'P' ? `, τI = ${inputs.integralTime_Ti_s.toFixed(1)} s` : ''}${inputs.controllerMode === 'PID' ? `, τD = ${inputs.derivativeTime_Td_s.toFixed(1)} s` : ''}) meets all active finite-horizon limits: OS = ${(overshootActual ?? 0).toFixed(2)}%, ts = ${(settlingActual ?? 0).toFixed(1)} s, |e_final| = ${finalAbsError.toFixed(3)}% PV (IAE = ${m.iae.toFixed(1)} %·s, TVu = ${m.controlEffort_TV.toFixed(1)}% MV).`
    );
  } else if (status === 'insufficient_horizon') {
    interpretations.push(
      `Response has not confirmed ±2% settling before t_sim = ${inputs.simulationDuration_s.toFixed(0)} s (final tracking error |e_final| = ${finalAbsError.toFixed(2)}% PV, terminal slope dY/dt = ${m.terminalSlope_dYdt.toFixed(4)} %/s). Extend simulation duration t_sim to verify convergence before declaring the tuning compliant.`
    );
  } else {
    if (isPOnlyOffsetBlocked) {
      interpretations.push(
        `Proportional-only control leaves permanent steady-state offset e_ss = ${(m.theoreticalProportionalOffset_ess ?? m.steadyStateError_ess).toFixed(2)}% PV (Δr / (1 + Kp·Kc)), preventing entry into the ±${settlingBand.toFixed(2)}% settling band. Add integral action (PI or PID) to eliminate offset.`
      );
    } else if (isUnstableOscillation) {
      interpretations.push(
        `Loop gain Kp·Kc = ${results.loopGain_KpKc.toFixed(2)} with dead-time ratio θ/τ = ${results.controllabilityRatio_theta_over_tau.toFixed(2)} produces sustained or growing oscillations (OS = ${(overshootActual ?? 0).toFixed(1)}%, unsettled at t = ${inputs.simulationDuration_s.toFixed(0)} s). Reduce Kc and/or increase integral time τI to restore damping.`
      );
    } else {
      const reasons: string[] = [];
      if (!overshootPass && overshootActual !== null) {
        reasons.push(
          `overshoot (${overshootActual.toFixed(1)}% > ${spec.maxOvershootPercent.toFixed(1)}%)`
        );
      }
      if (!settlingPass) {
        reasons.push(
          settlingActual !== null
            ? `settling time (${settlingActual.toFixed(1)} s > ${spec.maxSettlingTime_s.toFixed(1)} s)`
            : `unsettled response within ${inputs.simulationDuration_s.toFixed(0)} s`
        );
      }
      if (!finalErrorPass) {
        reasons.push(
          `final tracking error (${finalAbsError.toFixed(2)}% > ${spec.maxFinalError_pct.toFixed(2)}% PV)`
        );
      }
      if (spec.enableSaturationConstraint && saturationPass === false) {
        reasons.push(
          `saturation duration (${satDuration.toFixed(1)} s > ${spec.maxSaturationDuration_s.toFixed(1)} s)`
        );
      }
      interpretations.push(
        `Violates ${reasons.join(', ')}. ${
          !overshootPass
            ? 'Lower Kc, increase τI, or add filtered derivative damping (PID) to reduce overshoot.'
            : !settlingPass
              ? 'Increase Kc moderately or tighten τI (while monitoring overshoot and dead-time lag θ/τ) to speed settling.'
              : 'Adjust tuning or extend simulation horizon to close residual tracking error.'
        }`
      );
    }
  }

  if (actuatorSummary.isSaturated) {
    const awText = inputs.antiWindupEnabled
      ? 'Anti-windup is ON (conditional integration freezes integral growth while clamped).'
      : 'Anti-windup is OFF — integral windup drives unconstrained command far beyond physical valve bounds and prolongs recovery. Enable anti-windup to compare.';
    interpretations.push(
      `Actuator clamped at [${inputs.actuatorMin_Umin.toFixed(0)}%, ${inputs.actuatorMax_Umax.toFixed(0)}%] MV for ${satDuration.toFixed(1)} s (${m.saturationPercent.toFixed(0)}% of horizon): commanded peak u_cmd = ${actuatorSummary.maxCommand_Ucmd.toFixed(1)}% vs. physical U_act max = ${actuatorSummary.maxActual_Uact.toFixed(1)}% MV. ${awText}`
    );
  }

  if (hasActiveDisturbance) {
    interpretations.push(
      `Combined servo + regulatory run: a load disturbance d = ${inputs.disturbanceMagnitude_d > 0 ? '+' : ''}${inputs.disturbanceMagnitude_d.toFixed(1)}% MV enters at t = ${inputs.disturbanceTime_s.toFixed(0)} s, so settling time and IAE reflect both setpoint tracking and disturbance recovery.`
    );
  }

  return {
    status,
    statusLabel,
    isEvaluated: true,
    meetsAll: status === 'meets_all',
    inapplicableReason: 'none',
    hasActiveDisturbance,
    setpointStepDelta_pct: stepDelta,
    isInsufficientHorizon,
    checks: {
      overshoot: overshootCheck,
      settling: settlingCheck,
      finalError: finalErrorCheck,
      saturation: saturationCheck,
    },
    violatedChecks,
    actuatorSummary,
    interpretations,
  };
}

/**
 * Generates a bounded controller-gain (Kc) tuning sensitivity sweep directly via
 * `simulateProcessControl`, holding plant dynamics, forcing, actuator bounds, horizon,
 * τI, τD, αD, and anti-windup state constant.
 *
 * Strictly preserves `null` for unsettled settling times or undefined overshoot so plots
 * display honest gaps rather than misleading zeroes or interpolated lines.
 */
export function generateGainTuningSensitivity(
  inputs: ProcessControlInputs,
  spec: ControllerPerformanceSpec,
  sampleCount = 21
): GainSensitivityResult {
  const clampedCount = Math.max(15, Math.min(25, Math.round(sampleCount)));
  const activeKc = inputs.controllerGain_Kc;

  if (inputs.controllerMode === 'open-loop') {
    return {
      applicable: false,
      inapplicableMessage:
        'Controller gain Kc sensitivity applies only to closed-loop feedback modes (P, PI, or PID).',
      minKc: 0,
      maxKc: 0,
      activeKc,
      points: [],
      unsettledCount: 0,
      compliantCount: 0,
      summaryNote: 'Switch from Open-Loop to P, PI, or PID mode to inspect Kc tuning sensitivity.',
    };
  }

  if (Math.abs(inputs.setpointTarget_Ysp - inputs.initialOutput_Y0) <= STEP_EPS) {
    return {
      applicable: false,
      inapplicableMessage:
        'Gain sensitivity for overshoot and ±2% settling time requires a nonzero setpoint step (Y_sp ≠ Y_0).',
      minKc: 0,
      maxKc: 0,
      activeKc,
      points: [],
      unsettledCount: 0,
      compliantCount: 0,
      summaryNote: 'Apply a nonzero setpoint step to compute overshoot and settling time vs. Kc.',
    };
  }

  // Construct bounded valid Kc range centered around active Kc
  const minKc = Math.max(0.1, Number(Math.min(activeKc * 0.25, 0.4).toFixed(2)));
  const maxKc = Math.min(10.0, Number(Math.max(activeKc * 2.4, 4.5).toFixed(2)));
  const safeMaxKc = maxKc > minKc + 0.2 ? maxKc : Math.min(10.0, minKc + 2.0);

  const kcValues: number[] = [];
  const baseSteps = clampedCount - 1;
  for (let i = 0; i < clampedCount; i++) {
    const val = Number((minKc + ((safeMaxKc - minKc) * i) / baseSteps).toFixed(3));
    kcValues.push(val);
  }

  // Ensure exact active Kc is present
  const hasExactActive = kcValues.some((v) => Math.abs(v - activeKc) < 1e-4);
  if (!hasExactActive && Number.isFinite(activeKc) && activeKc > 0) {
    kcValues.push(Number(activeKc.toFixed(4)));
  }
  kcValues.sort((a, b) => a - b);

  // Deduplicate closely spaced samples while preserving activeKc
  const uniqueKc: number[] = [];
  for (const v of kcValues) {
    const prev = uniqueKc[uniqueKc.length - 1];
    if (prev === undefined || Math.abs(v - prev) > 1e-3) {
      uniqueKc.push(v);
    } else if (Math.abs(v - activeKc) < Math.abs(prev - activeKc)) {
      uniqueKc[uniqueKc.length - 1] = v;
    }
  }

  const points: GainSensitivityPoint[] = [];
  let unsettledCount = 0;
  let compliantCount = 0;

  for (const kc of uniqueKc) {
    const candidateInputs: ProcessControlInputs = {
      ...inputs,
      controllerGain_Kc: kc,
    };
    const sim = simulateProcessControl(candidateInputs);
    if (!sim.isValid) continue;

    const evalRes = evaluateControllerPerformance(candidateInputs, sim, spec);
    const isSettled = sim.metrics.isSettledWithinWindow && sim.metrics.settlingTime_2pct_s !== null;
    if (!isSettled) unsettledCount += 1;
    if (evalRes.meetsAll) compliantCount += 1;

    points.push({
      kc,
      overshootPercent: sim.metrics.overshootPercent,
      settlingTime_2pct_s: isSettled ? sim.metrics.settlingTime_2pct_s : null,
      finalAbsError_pct: Math.abs(sim.metrics.steadyStateError_ess),
      iae: sim.metrics.iae,
      saturationDuration_s: sim.metrics.saturationDuration_s,
      isSettled,
      meetsAll: evalRes.meetsAll,
      status: evalRes.status,
      isActive: Math.abs(kc - activeKc) < 1e-3,
    });
  }

  if (points.length === 0) {
    return {
      applicable: false,
      inapplicableMessage: 'Resolve invalid simulation parameters to generate Kc sensitivity curves.',
      minKc,
      maxKc: safeMaxKc,
      activeKc,
      points: [],
      unsettledCount: 0,
      compliantCount: 0,
      summaryNote: 'Invalid simulation parameters.',
    };
  }

  // Generate factual sweep interpretation from computed points
  const settledPts = points.filter((p) => p.settlingTime_2pct_s !== null);
  let summaryNote: string;
  if (inputs.controllerMode === 'P' && settledPts.length === 0) {
    summaryNote = `All ${points.length} sampled P-only gains fail to settle within the ±2% band because proportional control leaves steady-state offset; switch to PI or PID to eliminate offset.`;
  } else if (compliantCount > 0) {
    const compliantKcs = points.filter((p) => p.meetsAll).map((p) => p.kc);
    const lowCompliant = compliantKcs[0];
    const highCompliant = compliantKcs[compliantKcs.length - 1];
    const fastest =
      settledPts.length > 0
        ? settledPts.reduce((best, p) =>
            (p.settlingTime_2pct_s ?? Infinity) < (best.settlingTime_2pct_s ?? Infinity) ? p : best
          )
        : null;
    summaryNote = `${compliantCount} of ${points.length} sampled gains meet all active specifications (Kc ≈ ${lowCompliant.toFixed(2)}–${highCompliant.toFixed(2)}).${
      fastest && fastest.settlingTime_2pct_s !== null
        ? ` Fastest settled response in this sweep occurs near Kc = ${fastest.kc.toFixed(2)} (ts = ${fastest.settlingTime_2pct_s.toFixed(1)} s, OS = ${(fastest.overshootPercent ?? 0).toFixed(1)}%).`
        : ''
    }${unsettledCount > 0 ? ` ${unsettledCount} sample(s) are unsettled within t_sim and omitted from the settling-time curve.` : ''}`;
  } else {
    summaryNote = `None of the ${points.length} sampled gains in [${minKc.toFixed(2)}, ${safeMaxKc.toFixed(2)}] satisfy all active limits with current τI/τD and horizon.${
      unsettledCount > 0
        ? ` ${unsettledCount} sample(s) are unsettled within t_sim = ${inputs.simulationDuration_s.toFixed(0)} s (shown as gaps on the settling-time plot).`
        : ''
    }`;
  }

  return {
    applicable: true,
    inapplicableMessage: null,
    minKc,
    maxKc: safeMaxKc,
    activeKc,
    points,
    unsettledCount,
    compliantCount,
    summaryNote,
  };
}

/**
 * Checks whether two control simulation runs share equivalent process, forcing,
 * simulation horizon, time step, and actuator-limit test conditions.
 *
 * Controller design variables (controllerMode, Kc, Ti, Td, alpha_D, antiWindupEnabled)
 * are intentionally allowed to differ so alternative controllers can be compared fairly.
 */
export function areControlTestConditionsComparable(
  a: ProcessControlInputs,
  b: ProcessControlInputs
): TestConditionComparison {
  const differences: string[] = [];
  const tol = 1e-6;

  if (Math.abs(a.processGain_Kp - b.processGain_Kp) > tol) {
    differences.push('Process gain (Kp)');
  }
  if (Math.abs(a.timeConstant_tau_s - b.timeConstant_tau_s) > tol) {
    differences.push('Time constant (τ)');
  }
  if (Math.abs(a.deadTime_theta_s - b.deadTime_theta_s) > tol) {
    differences.push('Dead time (θ)');
  }
  if (Math.abs(a.initialOutput_Y0 - b.initialOutput_Y0) > tol) {
    differences.push('Initial output (Y0)');
  }
  const u0A = a.baselineActuator_U0 ?? 50.0;
  const u0B = b.baselineActuator_U0 ?? 50.0;
  if (Math.abs(u0A - u0B) > tol) {
    differences.push('Baseline actuator (U0)');
  }
  if (Math.abs(a.simulationDuration_s - b.simulationDuration_s) > tol) {
    differences.push('Simulation duration (t_sim)');
  }
  if (Math.abs(a.timeStep_dt_s - b.timeStep_dt_s) > tol) {
    differences.push('Time step (Δt)');
  }
  if (
    Math.abs(a.actuatorMin_Umin - b.actuatorMin_Umin) > tol ||
    Math.abs(a.actuatorMax_Umax - b.actuatorMax_Umax) > tol
  ) {
    differences.push('Actuator bounds [Umin, Umax]');
  }

  const anyOpenLoop = a.controllerMode === 'open-loop' || b.controllerMode === 'open-loop';
  if (anyOpenLoop && a.controllerMode !== b.controllerMode) {
    differences.push('Open-loop vs. closed-loop test mode');
  } else if (a.controllerMode === 'open-loop' && b.controllerMode === 'open-loop') {
    if (Math.abs(a.openLoopStep_du - b.openLoopStep_du) > tol) {
      differences.push('Open-loop step (Δu)');
    }
    if (Math.abs(a.setpointStepTime_s - b.setpointStepTime_s) > tol) {
      differences.push('Step time (t_step)');
    }
  } else {
    if (Math.abs(a.setpointTarget_Ysp - b.setpointTarget_Ysp) > tol) {
      differences.push('Setpoint target (Ysp)');
    }
    if (Math.abs(a.setpointStepTime_s - b.setpointStepTime_s) > tol) {
      differences.push('Setpoint step time (t_step)');
    }
  }

  if (Math.abs(a.disturbanceMagnitude_d - b.disturbanceMagnitude_d) > tol) {
    differences.push('Load disturbance (d)');
  } else if (
    Math.abs(a.disturbanceMagnitude_d) > STEP_EPS &&
    Math.abs(a.disturbanceTime_s - b.disturbanceTime_s) > tol
  ) {
    differences.push('Disturbance time (t_dist)');
  }

  return {
    comparable: differences.length === 0,
    differences,
  };
}

/**
 * Evaluates all saved scenarios plus the live operating state against the CURRENTLY ACTIVE
 * performance specifications, preserving historical simulation trajectories and enforcing
 * fair test-condition comparability before surfacing comparative highlights.
 */
export function evaluateControlScenarioComparisons(
  savedScenarios: ControlScenarioRecord[],
  liveInputs: ProcessControlInputs,
  liveResults: ProcessControlResults,
  spec: ControllerPerformanceSpec
): ControlScenarioComparisonSummary {
  const referenceInputs = liveInputs;
  const rows: EvaluatedScenarioRow[] = [];

  // Row 0: Current Live Configuration
  const liveEval = evaluateControllerPerformance(liveInputs, liveResults, spec);
  rows.push({
    id: '__live__',
    label: 'Current Live Run',
    isLive: true,
    inputs: liveInputs,
    results: liveResults,
    evaluation: liveEval,
    isComparableToReference: true,
    conditionDifferences: [],
  });

  const differingSet = new Set<string>();
  let allComparable = true;

  for (const sc of savedScenarios) {
    const cmp = areControlTestConditionsComparable(referenceInputs, sc.inputs);
    if (!cmp.comparable) {
      allComparable = false;
      for (const d of cmp.differences) differingSet.add(d);
    }
    const evalRes = evaluateControllerPerformance(sc.inputs, sc.results, spec);
    rows.push({
      id: sc.id,
      label: sc.label,
      isLive: false,
      inputs: sc.inputs,
      results: sc.results,
      evaluation: evalRes,
      isComparableToReference: cmp.comparable,
      conditionDifferences: cmp.differences,
    });
  }

  // Also check pairwise comparability among saved runs themselves
  if (allComparable && savedScenarios.length > 1) {
    for (let i = 0; i < savedScenarios.length; i++) {
      for (let j = i + 1; j < savedScenarios.length; j++) {
        const pair = areControlTestConditionsComparable(
          savedScenarios[i].inputs,
          savedScenarios[j].inputs
        );
        if (!pair.comparable) {
          allComparable = false;
          for (const d of pair.differences) differingSet.add(d);
        }
      }
    }
  }

  const differingParameters = Array.from(differingSet);
  const evaluatedRows = rows.filter((r) => r.evaluation.isEvaluated);
  const passingRows = evaluatedRows.filter((r) => r.evaluation.meetsAll);

  // Only surface direct comparative highlights when ALL rows share equivalent test conditions
  let lowestIaeRowId: string | null = null;
  let lowestEffortRowId: string | null = null;
  let fastestSettlingRowId: string | null = null;
  let comparisonWarning: string | null = null;
  let tradeoffNote: string;

  if (!allComparable) {
    comparisonWarning = 'Different Test Conditions — Not Directly Ranked';
    tradeoffNote = `Saved runs differ in ${differingParameters.join(', ')}. Each row is evaluated individually against the active specifications, but direct cross-run ranking is disabled because test conditions are not equivalent.`;
  } else if (savedScenarios.length === 0) {
    tradeoffNote =
      'Save two or more tuning runs under the same plant, step, horizon, and actuator limits to compare overshoot, settling time, IAE, and actuator effort side by side.';
  } else if (evaluatedRows.length < 2) {
    tradeoffNote =
      'At least two evaluated closed-loop setpoint runs under identical test conditions are required for comparative tuning trade-offs.';
  } else {
    const lowestIae = evaluatedRows.reduce((best, r) =>
      r.results.metrics.iae < best.results.metrics.iae ? r : best
    );
    const lowestEffort = evaluatedRows.reduce((best, r) =>
      r.results.metrics.controlEffort_TV < best.results.metrics.controlEffort_TV ? r : best
    );
    const settledRows = evaluatedRows.filter(
      (r) => r.results.metrics.isSettledWithinWindow && r.results.metrics.settlingTime_2pct_s !== null
    );
    const fastestSettling =
      settledRows.length > 0
        ? settledRows.reduce((best, r) =>
            (r.results.metrics.settlingTime_2pct_s ?? Infinity) <
            (best.results.metrics.settlingTime_2pct_s ?? Infinity)
              ? r
              : best
          )
        : null;

    lowestIaeRowId = lowestIae.id;
    lowestEffortRowId = lowestEffort.id;
    fastestSettlingRowId = fastestSettling ? fastestSettling.id : null;

    tradeoffNote = `${passingRows.length} of ${evaluatedRows.length} comparable runs meet all active specifications. Lowest IAE: ${lowestIae.label} (${lowestIae.results.metrics.iae.toFixed(1)} %·s); lowest actuator travel TVu: ${lowestEffort.label} (${lowestEffort.results.metrics.controlEffort_TV.toFixed(1)}% MV). Note: lowest IAE alone does not guarantee lowest overshoot, gentlest valve wear, or optimal robustness.`;
  }

  return {
    rows,
    allComparable,
    comparisonWarning,
    differingParameters,
    evaluatedCount: evaluatedRows.length,
    passingCount: passingRows.length,
    passingLabels: passingRows.map((r) => r.label),
    lowestIaeRowId,
    lowestEffortRowId,
    fastestSettlingRowId,
    tradeoffNote,
  };
}

/**
 * Evaluates identical plant, forcing, actuator bounds, and tuning parameters with
 * anti-windup OFF vs. ON directly through `simulateProcessControl`.
 */
export function evaluateAntiWindupComparison(
  inputs: ProcessControlInputs,
  liveResults: ProcessControlResults,
  spec: ControllerPerformanceSpec
): AntiWindupComparisonSummary {
  const hasIntegral = inputs.controllerMode === 'PI' || inputs.controllerMode === 'PID';
  const offInputs: ProcessControlInputs = { ...inputs, antiWindupEnabled: false };
  const onInputs: ProcessControlInputs = { ...inputs, antiWindupEnabled: true };

  const offResults =
    !inputs.antiWindupEnabled && liveResults.isValid
      ? liveResults
      : simulateProcessControl(offInputs);
  const onResults =
    inputs.antiWindupEnabled && liveResults.isValid
      ? liveResults
      : simulateProcessControl(onInputs);

  const offEvaluation = evaluateControllerPerformance(offInputs, offResults, spec);
  const onEvaluation = evaluateControllerPerformance(onInputs, onResults, spec);

  const overshootDelta_pct =
    offResults.metrics.overshootPercent !== null && onResults.metrics.overshootPercent !== null
      ? offResults.metrics.overshootPercent - onResults.metrics.overshootPercent
      : null;

  const settlingDelta_s =
    offResults.metrics.settlingTime_2pct_s !== null &&
    onResults.metrics.settlingTime_2pct_s !== null
      ? offResults.metrics.settlingTime_2pct_s - onResults.metrics.settlingTime_2pct_s
      : null;

  const iaeDelta = offResults.metrics.iae - onResults.metrics.iae;
  const saturationDelta_s =
    offResults.metrics.saturationDuration_s - onResults.metrics.saturationDuration_s;
  const maxCommandDelta_pct =
    offResults.metrics.maxCommand_Ucmd - onResults.metrics.maxCommand_Ucmd;

  const isSaturationActiveInPair =
    offResults.metrics.saturationDuration_s > EPS || onResults.metrics.saturationDuration_s > EPS;

  return {
    applicable: hasIntegral && offResults.isValid && onResults.isValid,
    offResults,
    onResults,
    offEvaluation,
    onEvaluation,
    overshootDelta_pct,
    settlingDelta_s,
    iaeDelta,
    saturationDelta_s,
    maxCommandDelta_pct,
    isSaturationActiveInPair,
  };
}
