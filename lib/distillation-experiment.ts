/**
 * Entrolume — Phase 2.6 / Lab 04: Column Design Evaluation, Reflux–Stage Trade-Off
 * & Fair Scenario Comparison Engine
 *
 * Pure TypeScript scientific evaluation layer built on top of `lib/distillation.ts`.
 * Reuses `calculateDistillation` directly without duplicating the McCabe–Thiele
 * stage-stepping algorithm.
 *
 * Scientific Conventions & Scope:
 * 1. Stage-count convention: integer `totalTheoreticalStages` includes the partial
 *    reboiler (1 equilibrium stage) and excludes the total condenser (0 stages).
 * 2. Theoretical stages assume 100% ideal Murphree stage efficiency under constant
 *    relative volatility (α) and Constant Molar Overflow (CMO); they are NOT physical
 *    installed trays.
 * 3. Internal molar vapor circulation V = (R + 1)D and V_bar = V - (1 - q)F (kmol/h)
 *    are qualitative internal-circulation indicators under CMO — NOT condenser/reboiler
 *    heat duties (kW), steam consumption, or capital/operating cost estimates.
 */

import {
  calculateDistillation,
  DistillationInputs,
  DistillationResults,
  FeasibilityStatus,
  MAX_SAFEGUARD_STAGES,
} from './distillation';

export const DISTILLATION_MODEL_REFLUX_BOUNDS = {
  minR: 0.05,
  maxR: 50.0,
} as const;

export interface DistillationDesignConstraints {
  /** Maximum allowable integer theoretical equilibrium stages (including partial reboiler, excluding total condenser) */
  maxTheoreticalStages: number;
  /** Maximum allowable operating external reflux ratio R = L / D (dimensionless) */
  maxRefluxRatio: number;
}

/**
 * Default Lab 04 column design constraints.
 * At `DEFAULT_DISTILLATION_INPUTS` (F = 100, zF = 0.50, xD = 0.95, xB = 0.05, α = 2.50, q = 1.00, R = 2.00):
 * - Baseline requires N = 11 integer stages (10.39 fractional), exceeding N_max = 10 while R = 2.00 <= 3.00.
 * - Raising R into [~2.13, 3.00] achieves N <= 10 within R <= 3.00, demonstrating the reflux–stage trade-off.
 */
export const DEFAULT_DISTILLATION_CONSTRAINTS: DistillationDesignConstraints = {
  maxTheoreticalStages: 10,
  maxRefluxRatio: 3.0,
};

export type DistillationDesignStatus =
  | 'meets_all'
  | 'exceeds_stage_budget'
  | 'exceeds_reflux_limit'
  | 'exceeds_multiple'
  | 'below_minimum_reflux'
  | 'unconverged_stages'
  | 'no_feasible_point_in_range'
  | 'invalid_operating_conditions';

export type DistillationOperatingPointStatus =
  | 'meets_all'
  | 'exceeds_stage_budget'
  | 'exceeds_reflux_limit'
  | 'exceeds_multiple'
  | 'below_minimum_reflux'
  | 'unconverged_stages'
  | 'invalid_operating_conditions';

export type DistillationOverallFeasibilityStatus =
  | 'feasible_window_exists'
  | 'below_fenske_limit'
  | 'reflux_limit_below_rmin'
  | 'reflux_cap_conflict'
  | 'no_feasible_point_in_range'
  | 'not_evaluated';

export interface ConstraintValidationResult {
  isValid: boolean;
  issues: string[];
}

export interface RequiredRefluxEstimate {
  found: boolean;
  /** Verified minimum operating reflux within explored range achieving integer N <= maxTheoreticalStages */
  estimatedRequiredReflux_R: number | null;
  /** Verified integer theoretical stages at estimatedRequiredReflux_R */
  stagesAtRequiredReflux: number | null;
  /** Verified fractional theoretical stages at estimatedRequiredReflux_R */
  fractionalStagesAtRequiredReflux: number | null;
  /** Modeled rectifying vapor flow V = (R + 1)D at estimatedRequiredReflux_R (kmol/h) */
  vaporFlowAtRequiredReflux_kmol_h: number | null;
  /** True when maxTheoreticalStages is at or below the Fenske total-reflux limit N_min */
  belowFenskeLimit: boolean;
  fenskeMinimumStages_Nmin: number | null;
  minimumRefluxRatio_Rmin: number | null;
  exploredMinR: number;
  exploredMaxR: number;
  note: string;
}

export interface StageBudgetCheck {
  pass: boolean | null;
  actualIntegerStages: number | null;
  actualFractionalStages: number | null;
  maxAllowedStages: number;
  /** Positive means spare stage margin (maxAllowedStages - actualIntegerStages); negative means excess stages */
  marginStages: number | null;
  summary: string;
}

export interface RefluxLimitCheck {
  pass: boolean | null;
  actualReflux_R: number;
  maxAllowedReflux_R: number;
  minimumReflux_Rmin: number | null;
  /** Positive means spare reflux margin (maxAllowedReflux_R - actualReflux_R); negative means excess reflux */
  marginReflux: number | null;
  summary: string;
}

export interface InternalFlowSummary {
  rectifyingLiquid_L_kmol_h: number;
  rectifyingVapor_V_kmol_h: number;
  strippingLiquid_Lbar_kmol_h: number;
  strippingVapor_Vbar_kmol_h: number;
  boilupRatio_Vb: number;
  disclaimer: string;
}

export interface DistillationDesignEvaluation {
  /** Top-level headline status combining current operating point & overall feasibility search */
  status: DistillationDesignStatus;
  statusLabel: string;

  /** Question 1: Are inputs and design constraints scientifically valid? */
  inputsAndConstraintsValid: boolean;
  constraintValidationIssues: string[];

  /** Question 2: Does the CURRENT operating point satisfy active constraints? */
  operatingPointCheck: {
    status: DistillationOperatingPointStatus;
    statusLabel: string;
    meetsAllConstraints: boolean;
    stageCheck: StageBudgetCheck;
    refluxCheck: RefluxLimitCheck;
  };

  /** Question 3: Does ANY operating point within [R_min, R_max] satisfy both constraints? */
  feasibilitySearch: {
    status: DistillationOverallFeasibilityStatus;
    statusLabel: string;
    feasibleWindowExists: boolean;
    feasibleWindow: { minR: number; maxR: number } | null;
    requiredReflux: RequiredRefluxEstimate;
  };

  /** Modeled CMO internal molar flows (kmol/h) — qualitative circulation indicator, NOT kW heat duty */
  internalFlowSummary: InternalFlowSummary;

  /** Solver-derived engineering interpretation bullets */
  interpretations: string[];
}

export interface TargetAwareRefluxPoint {
  refluxRatio_R: number;
  integerStages_N: number | null;
  fractionalStages_N: number | null;
  feedStageNumber: number | null;
  rectifyingLiquid_L_kmol_h: number;
  rectifyingVapor_V_kmol_h: number;
  strippingLiquid_Lbar_kmol_h: number;
  strippingVapor_Vbar_kmol_h: number;
  feasibilityStatus: FeasibilityStatus;
  isBelowOrAtRmin: boolean;
  isConverged: boolean;
  meetsStageBudget: boolean;
  meetsRefluxLimit: boolean;
  meetsAllConstraints: boolean;
}

export interface TargetAwareRefluxSensitivityResult {
  points: TargetAwareRefluxPoint[];
  plotMinR: number;
  plotMaxR: number;
  minimumReflux_Rmin: number | null;
  fenskeMinimumStages_Nmin: number | null;
  estimatedRequiredReflux_R: number | null;
  feasibleWindow: { minR: number; maxR: number } | null;
  hasInfeasibleOrUnconvergedPoints: boolean;
  yAxisMaxStages: number;
}

export interface DistillationScenarioRecord {
  id: string;
  label: string;
  inputs: DistillationInputs;
  distillateFlow_kmol_h: number;
  bottomsFlow_kmol_h: number;
  minimumReflux_Rmin: number | null;
  totalTheoreticalStages: number | null;
  fractionalTheoreticalStages: number | null;
  feedStageNumber: number | null;
  feasibilityLabel: string;
}

export interface EvaluatedDistillationScenario {
  id: string;
  label: string;
  isLive: boolean;
  inputs: DistillationInputs;
  distillateFlow_kmol_h: number;
  bottomsFlow_kmol_h: number;
  minimumReflux_Rmin: number | null;
  totalTheoreticalStages: number | null;
  fractionalTheoreticalStages: number | null;
  feedStageNumber: number | null;
  rectifyingLiquid_L_kmol_h: number;
  rectifyingVapor_V_kmol_h: number;
  strippingVapor_Vbar_kmol_h: number;
  feasibilityStatus: FeasibilityStatus;
  operatingPointStatus: DistillationOperatingPointStatus;
  statusLabel: string;
  meetsStageBudget: boolean | null;
  meetsRefluxLimit: boolean | null;
  meetsAllConstraints: boolean;
}

export interface DistillationScenarioComparisonSummary {
  /** Evaluated rows (all saved scenarios + current live operating point) */
  rows: EvaluatedDistillationScenario[];
  /** True when all evaluated runs share identical F, zF, xD, xB, α, and q (only R varies) */
  isComparable: boolean;
  /** Exact separation parameters that differ across runs */
  differingParameters: string[];
  /** Explicit warning banner when separation conditions differ; null when comparable */
  comparisonWarning: string | null;
  /** Count of evaluated runs meeting both active constraints */
  passingCount: number;
  /** Lowest operating R among passing runs (only populated when comparable) */
  lowestRefluxPassingId: string | null;
  /** Lowest integer N among passing runs (only populated when comparable) */
  lowestStagesPassingId: string | null;
  /** Spread in rectifying vapor flow V (kmol/h) between highest-R and lowest-R passing runs (comparable only) */
  passingVaporFlowDelta_kmol_h: number | null;
  /** Concise factual summary without declaring a globally optimal design */
  tradeoffSummary: string;
}

const SEPARATION_TOLERANCE = 1e-6;

export const INTERNAL_FLOW_DISCLAIMER =
  'Modeled internal vapor flow V = (R + 1)D (kmol/h) under Constant Molar Overflow is a qualitative circulation load indicator only — not condenser/reboiler heat duty (kW) or operating cost.';

export function getDesignStatusLabel(status: DistillationDesignStatus): string {
  switch (status) {
    case 'meets_all':
      return 'Meets All Design Constraints';
    case 'exceeds_stage_budget':
      return 'Exceeds Theoretical Stage Budget';
    case 'exceeds_reflux_limit':
      return 'Exceeds Allowable Reflux Ratio';
    case 'exceeds_multiple':
      return 'Exceeds Multiple Constraints';
    case 'below_minimum_reflux':
      return 'Infeasible Separation — At or Below Minimum Reflux';
    case 'unconverged_stages':
      return 'Stage Calculation Not Converged';
    case 'no_feasible_point_in_range':
      return 'No Feasible Operating Point Within Explored Range';
    case 'invalid_operating_conditions':
      return 'Invalid Operating Conditions';
  }
}

export function getOperatingPointStatusLabel(status: DistillationOperatingPointStatus): string {
  return getDesignStatusLabel(status);
}

/**
 * Validates editable column design constraints.
 */
export function validateDistillationDesignConstraints(
  constraints: DistillationDesignConstraints
): ConstraintValidationResult {
  const issues: string[] = [];

  if (
    !Number.isFinite(constraints.maxTheoreticalStages) ||
    !Number.isInteger(constraints.maxTheoreticalStages) ||
    constraints.maxTheoreticalStages < 1
  ) {
    issues.push(
      'Maximum theoretical stages (N_max) must be a positive integer (at least 1 equilibrium stage).'
    );
  } else if (constraints.maxTheoreticalStages > MAX_SAFEGUARD_STAGES) {
    issues.push(
      `Maximum theoretical stages (N_max) cannot exceed the solver safeguard limit of ${MAX_SAFEGUARD_STAGES} stages.`
    );
  }

  if (
    !Number.isFinite(constraints.maxRefluxRatio) ||
    constraints.maxRefluxRatio <= 0
  ) {
    issues.push('Maximum allowable reflux ratio (R_max) must be a finite positive number.');
  } else if (constraints.maxRefluxRatio > DISTILLATION_MODEL_REFLUX_BOUNDS.maxR) {
    issues.push(
      `Maximum allowable reflux ratio (R_max) cannot exceed the validated model upper bound (${DISTILLATION_MODEL_REFLUX_BOUNDS.maxR}).`
    );
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Estimates the minimum operating reflux ratio R within the validated model domain
 * that achieves integer `totalTheoreticalStages <= maxTheoreticalStages` by calling
 * `calculateDistillation` directly (adaptive sweep + local bisection + final verification).
 */
export function estimateRequiredRefluxForStageBudget(
  inputs: DistillationInputs,
  maxTheoreticalStages: number,
  options?: { maxSearchR?: number }
): RequiredRefluxEstimate {
  const baseline = calculateDistillation(inputs);
  const rMin = baseline.minimumReflux.minimumRefluxRatio_Rmin;
  const fenskeNmin = baseline.minimumReflux.fenskeMinimumStages_Nmin;

  const upperBoundR = Math.min(
    DISTILLATION_MODEL_REFLUX_BOUNDS.maxR,
    Math.max(
      DISTILLATION_MODEL_REFLUX_BOUNDS.minR,
      options?.maxSearchR ?? DISTILLATION_MODEL_REFLUX_BOUNDS.maxR
    )
  );

  const lowerBoundR =
    rMin !== null && Number.isFinite(rMin)
      ? Math.min(upperBoundR, Math.max(DISTILLATION_MODEL_REFLUX_BOUNDS.minR, rMin * 1.005 + 1e-4))
      : DISTILLATION_MODEL_REFLUX_BOUNDS.minR;

  if (
    !baseline.isValid ||
    rMin === null ||
    fenskeNmin === null ||
    !Number.isInteger(maxTheoreticalStages) ||
    maxTheoreticalStages < 1
  ) {
    return {
      found: false,
      estimatedRequiredReflux_R: null,
      stagesAtRequiredReflux: null,
      fractionalStagesAtRequiredReflux: null,
      vaporFlowAtRequiredReflux_kmol_h: null,
      belowFenskeLimit: false,
      fenskeMinimumStages_Nmin: fenskeNmin,
      minimumRefluxRatio_Rmin: rMin,
      exploredMinR: lowerBoundR,
      exploredMaxR: upperBoundR,
      note: 'Cannot estimate required reflux because separation inputs or stage budget are invalid.',
    };
  }

  // At finite reflux (R < infinity), fractional stages strictly exceed Fenske N_min,
  // so integer stages satisfy N >= floor(N_min) + 1.
  const minPossibleIntegerStagesAtFiniteReflux = Math.floor(fenskeNmin + 1e-9) + 1;
  if (maxTheoreticalStages < minPossibleIntegerStagesAtFiniteReflux) {
    return {
      found: false,
      estimatedRequiredReflux_R: null,
      stagesAtRequiredReflux: null,
      fractionalStagesAtRequiredReflux: null,
      vaporFlowAtRequiredReflux_kmol_h: null,
      belowFenskeLimit: true,
      fenskeMinimumStages_Nmin: fenskeNmin,
      minimumRefluxRatio_Rmin: rMin,
      exploredMinR: lowerBoundR,
      exploredMaxR: upperBoundR,
      note: `Stage budget (${maxTheoreticalStages}) is at or below the Fenske total-reflux minimum (N_min = ${fenskeNmin.toFixed(2)}); no finite reflux ratio can achieve this separation.`,
    };
  }

  if (lowerBoundR >= upperBoundR) {
    const atUpper = calculateDistillation({ ...inputs, refluxRatio_R: upperBoundR });
    const stages = atUpper.stageCalculation.totalTheoreticalStages;
    if (atUpper.stageCalculation.converged && stages !== null && stages <= maxTheoreticalStages) {
      return {
        found: true,
        estimatedRequiredReflux_R: upperBoundR,
        stagesAtRequiredReflux: stages,
        fractionalStagesAtRequiredReflux: atUpper.stageCalculation.fractionalTheoreticalStages,
        vaporFlowAtRequiredReflux_kmol_h: atUpper.internalFlows.rectifyingVapor_V_kmol_h,
        belowFenskeLimit: false,
        fenskeMinimumStages_Nmin: fenskeNmin,
        minimumRefluxRatio_Rmin: rMin,
        exploredMinR: lowerBoundR,
        exploredMaxR: upperBoundR,
        note: `Estimated minimum operating reflux for N <= ${maxTheoreticalStages} is R ≈ ${upperBoundR.toFixed(2)} (at upper search bound).`,
      };
    }
    return {
      found: false,
      estimatedRequiredReflux_R: null,
      stagesAtRequiredReflux: null,
      fractionalStagesAtRequiredReflux: null,
      vaporFlowAtRequiredReflux_kmol_h: null,
      belowFenskeLimit: false,
      fenskeMinimumStages_Nmin: fenskeNmin,
      minimumRefluxRatio_Rmin: rMin,
      exploredMinR: lowerBoundR,
      exploredMaxR: upperBoundR,
      note: `Minimum reflux R_min = ${rMin.toFixed(3)} exceeds or matches the explored upper bound (${upperBoundR.toFixed(2)}).`,
    };
  }

  // Build an adaptive geometric grid denser near R_min, reaching all the way to upperBoundR.
  const gridCandidates = new Set<number>();
  const numIntervals = 38;
  const span = upperBoundR - lowerBoundR;
  const minDelta = Math.max(1e-3, Math.min(0.02, span * 1e-3));
  const ratio = Math.pow(span / minDelta, 1 / numIntervals);

  gridCandidates.add(lowerBoundR);
  for (let i = 1; i < numIntervals; i++) {
    const r = lowerBoundR + minDelta * Math.pow(ratio, i);
    if (r > lowerBoundR && r < upperBoundR) {
      gridCandidates.add(r);
    }
  }
  gridCandidates.add(upperBoundR);

  if (inputs.refluxRatio_R > lowerBoundR && inputs.refluxRatio_R < upperBoundR) {
    gridCandidates.add(inputs.refluxRatio_R);
  }

  const sortedGrid = Array.from(gridCandidates).sort((a, b) => a - b);

  const satisfiesStageBudget = (rVal: number): { pass: boolean; res: DistillationResults } => {
    const res = calculateDistillation({ ...inputs, refluxRatio_R: rVal });
    const stages = res.stageCalculation.totalTheoreticalStages;
    const pass =
      res.isValid &&
      res.stageCalculation.converged &&
      stages !== null &&
      stages <= maxTheoreticalStages;
    return { pass, res };
  };

  let bracketFailR: number | null = null;
  let bracketPassR: number | null = null;

  for (const rCandidate of sortedGrid) {
    const { pass } = satisfiesStageBudget(rCandidate);
    if (pass) {
      bracketPassR = rCandidate;
      break;
    }
    bracketFailR = rCandidate;
  }

  if (bracketPassR === null) {
    return {
      found: false,
      estimatedRequiredReflux_R: null,
      stagesAtRequiredReflux: null,
      fractionalStagesAtRequiredReflux: null,
      vaporFlowAtRequiredReflux_kmol_h: null,
      belowFenskeLimit: false,
      fenskeMinimumStages_Nmin: fenskeNmin,
      minimumRefluxRatio_Rmin: rMin,
      exploredMinR: lowerBoundR,
      exploredMaxR: upperBoundR,
      note: `No operating reflux within the explored validated range [${lowerBoundR.toFixed(2)}, ${upperBoundR.toFixed(2)}] achieved N <= ${maxTheoreticalStages} theoretical stages.`,
    };
  }

  // Refine bracket [bracketFailR, bracketPassR] via local bisection while preserving feasibility at bracketPassR.
  let lowR = bracketFailR ?? lowerBoundR;
  let highR = bracketPassR;

  if (bracketFailR !== null) {
    for (let iter = 0; iter < 18; iter++) {
      if (highR - lowR <= 2e-4) break;
      const midR = 0.5 * (lowR + highR);
      const { pass } = satisfiesStageBudget(midR);
      if (pass) {
        highR = midR;
      } else {
        lowR = midR;
      }
    }
  }

  // Round conservatively upward to 3 decimals and re-verify directly through the solver
  // so substituting the reported R back into calculateDistillation always satisfies N <= maxTheoreticalStages.
  let verifiedR = Math.min(upperBoundR, Math.ceil(highR * 1000) / 1000);
  let verifiedCheck = satisfiesStageBudget(verifiedR);
  if (!verifiedCheck.pass) {
    verifiedR = Math.min(upperBoundR, highR);
    verifiedCheck = satisfiesStageBudget(verifiedR);
  }

  const verifiedStages = verifiedCheck.res.stageCalculation.totalTheoreticalStages;
  const verifiedFractional = verifiedCheck.res.stageCalculation.fractionalTheoreticalStages;
  const verifiedV = verifiedCheck.res.internalFlows.rectifyingVapor_V_kmol_h;

  return {
    found: true,
    estimatedRequiredReflux_R: verifiedR,
    stagesAtRequiredReflux: verifiedStages,
    fractionalStagesAtRequiredReflux: verifiedFractional,
    vaporFlowAtRequiredReflux_kmol_h: verifiedV,
    belowFenskeLimit: false,
    fenskeMinimumStages_Nmin: fenskeNmin,
    minimumRefluxRatio_Rmin: rMin,
    exploredMinR: lowerBoundR,
    exploredMaxR: upperBoundR,
    note: `Estimated minimum operating reflux for N <= ${maxTheoreticalStages} stages is R ≈ ${verifiedR.toFixed(2)} (giving N = ${verifiedStages} stages, V = ${verifiedV.toFixed(1)} kmol/h; distinct from infinite-stage R_min = ${rMin.toFixed(3)}).`,
  };
}

/**
 * Evaluates a binary distillation operating point against editable column design constraints,
 * separating:
 *   (1) Input & constraint validity
 *   (2) Current operating-point compliance
 *   (3) Existence of a feasible operating window within [R_min, R_max]
 */
export function evaluateDistillationDesign(
  inputs: DistillationInputs,
  results: DistillationResults,
  constraints: DistillationDesignConstraints
): DistillationDesignEvaluation {
  const constraintValidation = validateDistillationDesignConstraints(constraints);
  const inputsAndConstraintsValid = results.isValid && constraintValidation.isValid;

  const rMin = results.minimumReflux.minimumRefluxRatio_Rmin;
  const fenskeNmin = results.minimumReflux.fenskeMinimumStages_Nmin;
  const actualN = results.stageCalculation.totalTheoreticalStages;
  const actualNfrac = results.stageCalculation.fractionalTheoreticalStages;

  const internalFlowSummary: InternalFlowSummary = {
    rectifyingLiquid_L_kmol_h: results.internalFlows.rectifyingLiquid_L_kmol_h,
    rectifyingVapor_V_kmol_h: results.internalFlows.rectifyingVapor_V_kmol_h,
    strippingLiquid_Lbar_kmol_h: results.internalFlows.strippingLiquid_Lbar_kmol_h,
    strippingVapor_Vbar_kmol_h: results.internalFlows.strippingVapor_Vbar_kmol_h,
    boilupRatio_Vb: results.internalFlows.boilupRatio_Vb,
    disclaimer: INTERNAL_FLOW_DISCLAIMER,
  };

  if (!inputsAndConstraintsValid) {
    const issues = [
      ...results.validationIssues.filter((v) => v.severity === 'error').map((v) => v.message),
      ...constraintValidation.issues,
    ];
    return {
      status: 'invalid_operating_conditions',
      statusLabel: getDesignStatusLabel('invalid_operating_conditions'),
      inputsAndConstraintsValid: false,
      constraintValidationIssues: constraintValidation.issues,
      operatingPointCheck: {
        status: 'invalid_operating_conditions',
        statusLabel: getOperatingPointStatusLabel('invalid_operating_conditions'),
        meetsAllConstraints: false,
        stageCheck: {
          pass: null,
          actualIntegerStages: null,
          actualFractionalStages: null,
          maxAllowedStages: constraints.maxTheoreticalStages,
          marginStages: null,
          summary: 'Invalid operating or constraint specifications.',
        },
        refluxCheck: {
          pass: null,
          actualReflux_R: inputs.refluxRatio_R,
          maxAllowedReflux_R: constraints.maxRefluxRatio,
          minimumReflux_Rmin: rMin,
          marginReflux: null,
          summary: 'Invalid operating or constraint specifications.',
        },
      },
      feasibilitySearch: {
        status: 'not_evaluated',
        statusLabel: 'Not Evaluated (Invalid Inputs)',
        feasibleWindowExists: false,
        feasibleWindow: null,
        requiredReflux: {
          found: false,
          estimatedRequiredReflux_R: null,
          stagesAtRequiredReflux: null,
          fractionalStagesAtRequiredReflux: null,
          vaporFlowAtRequiredReflux_kmol_h: null,
          belowFenskeLimit: false,
          fenskeMinimumStages_Nmin: fenskeNmin,
          minimumRefluxRatio_Rmin: rMin,
          exploredMinR: DISTILLATION_MODEL_REFLUX_BOUNDS.minR,
          exploredMaxR: DISTILLATION_MODEL_REFLUX_BOUNDS.maxR,
          note: 'Fix invalid specifications before evaluating feasibility.',
        },
      },
      internalFlowSummary,
      interpretations:
        issues.length > 0
          ? issues
          : ['Correct the invalid column inputs or design limits to run the evaluation.'],
    };
  }

  // --- Question 3: Feasibility Search across validated reflux domain ---
  const requiredReflux = estimateRequiredRefluxForStageBudget(
    inputs,
    constraints.maxTheoreticalStages
  );

  let overallFeasibilityStatus: DistillationOverallFeasibilityStatus;
  let overallFeasibilityLabel: string;
  let feasibleWindow: { minR: number; maxR: number } | null = null;

  if (requiredReflux.belowFenskeLimit) {
    overallFeasibilityStatus = 'below_fenske_limit';
    overallFeasibilityLabel = 'Infeasible Stage Budget (Below Fenske N_min)';
  } else if (rMin !== null && constraints.maxRefluxRatio <= rMin + 1e-9) {
    overallFeasibilityStatus = 'reflux_limit_below_rmin';
    overallFeasibilityLabel = 'Reflux Cap At or Below Minimum Reflux (R_max <= R_min)';
  } else if (
    requiredReflux.found &&
    requiredReflux.estimatedRequiredReflux_R !== null &&
    requiredReflux.estimatedRequiredReflux_R <= constraints.maxRefluxRatio + 1e-9
  ) {
    overallFeasibilityStatus = 'feasible_window_exists';
    overallFeasibilityLabel = 'Feasible Operating Window Exists';
    feasibleWindow = {
      minR: requiredReflux.estimatedRequiredReflux_R,
      maxR: constraints.maxRefluxRatio,
    };
  } else if (
    requiredReflux.found &&
    requiredReflux.estimatedRequiredReflux_R !== null &&
    requiredReflux.estimatedRequiredReflux_R > constraints.maxRefluxRatio
  ) {
    overallFeasibilityStatus = 'reflux_cap_conflict';
    overallFeasibilityLabel = 'Reflux Cap Conflict (Required R Exceeds R_max)';
  } else {
    overallFeasibilityStatus = 'no_feasible_point_in_range';
    overallFeasibilityLabel = 'No Feasible Operating Point Within Explored Range';
  }

  const feasibleWindowExists = feasibleWindow !== null;

  // --- Question 2: Current Operating-Point Compliance ---
  const refluxMargin = constraints.maxRefluxRatio - inputs.refluxRatio_R;
  const refluxWithinLimit = inputs.refluxRatio_R <= constraints.maxRefluxRatio + 1e-9;

  const isBelowRmin = results.feasibilityStatus === 'below_minimum_reflux';
  const isUnconverged =
    results.feasibilityStatus === 'unconverged_pinch' ||
    (!isBelowRmin && (!results.stageCalculation.converged || actualN === null));

  let stageCheck: StageBudgetCheck;
  let refluxCheck: RefluxLimitCheck;
  let operatingPointStatus: DistillationOperatingPointStatus;

  if (isBelowRmin) {
    stageCheck = {
      pass: false,
      actualIntegerStages: null,
      actualFractionalStages: null,
      maxAllowedStages: constraints.maxTheoreticalStages,
      marginStages: null,
      summary: `Pinched at R = ${inputs.refluxRatio_R.toFixed(2)} <= R_min = ${rMin?.toFixed(3) ?? '—'}; separation requires infinite stages.`,
    };
    refluxCheck = {
      pass: false,
      actualReflux_R: inputs.refluxRatio_R,
      maxAllowedReflux_R: constraints.maxRefluxRatio,
      minimumReflux_Rmin: rMin,
      marginReflux: refluxMargin,
      summary: `Operating R = ${inputs.refluxRatio_R.toFixed(2)} is at or below minimum reflux R_min = ${rMin?.toFixed(3) ?? '—'}.`,
    };
    operatingPointStatus = 'below_minimum_reflux';
  } else if (isUnconverged) {
    stageCheck = {
      pass: false,
      actualIntegerStages: null,
      actualFractionalStages: null,
      maxAllowedStages: constraints.maxTheoreticalStages,
      marginStages: null,
      summary: `Stage stepping exceeded the ${MAX_SAFEGUARD_STAGES}-stage safeguard without reaching xB.`,
    };
    refluxCheck = {
      pass: refluxWithinLimit,
      actualReflux_R: inputs.refluxRatio_R,
      maxAllowedReflux_R: constraints.maxRefluxRatio,
      minimumReflux_Rmin: rMin,
      marginReflux: refluxMargin,
      summary: refluxWithinLimit
        ? `R = ${inputs.refluxRatio_R.toFixed(2)} <= ${constraints.maxRefluxRatio.toFixed(2)}, but near-pinch operation did not converge.`
        : `R = ${inputs.refluxRatio_R.toFixed(2)} exceeds limit ${constraints.maxRefluxRatio.toFixed(2)} and did not converge.`,
    };
    operatingPointStatus = 'unconverged_stages';
  } else {
    const resolvedN = actualN as number;
    const stageMargin = constraints.maxTheoreticalStages - resolvedN;
    const stagesWithinBudget = resolvedN <= constraints.maxTheoreticalStages;

    stageCheck = {
      pass: stagesWithinBudget,
      actualIntegerStages: resolvedN,
      actualFractionalStages: actualNfrac,
      maxAllowedStages: constraints.maxTheoreticalStages,
      marginStages: stageMargin,
      summary: stagesWithinBudget
        ? `${resolvedN} integer stages (${actualNfrac?.toFixed(2) ?? '—'} frac) meets N <= ${constraints.maxTheoreticalStages} (${stageMargin === 0 ? 'at budget' : `${stageMargin} spare`}).`
        : `${resolvedN} integer stages (${actualNfrac?.toFixed(2) ?? '—'} frac) exceeds N <= ${constraints.maxTheoreticalStages} by ${Math.abs(stageMargin)}.`,
    };

    refluxCheck = {
      pass: refluxWithinLimit,
      actualReflux_R: inputs.refluxRatio_R,
      maxAllowedReflux_R: constraints.maxRefluxRatio,
      minimumReflux_Rmin: rMin,
      marginReflux: refluxMargin,
      summary: refluxWithinLimit
        ? `R = ${inputs.refluxRatio_R.toFixed(2)} meets R <= ${constraints.maxRefluxRatio.toFixed(2)} (${refluxMargin.toFixed(2)} margin; ${results.minimumReflux.operatingToMinRefluxRatio?.toFixed(2) ?? '—'}× R_min).`
        : `R = ${inputs.refluxRatio_R.toFixed(2)} exceeds R <= ${constraints.maxRefluxRatio.toFixed(2)} by ${Math.abs(refluxMargin).toFixed(2)}.`,
    };

    if (stagesWithinBudget && refluxWithinLimit) {
      operatingPointStatus = 'meets_all';
    } else if (!stagesWithinBudget && !refluxWithinLimit) {
      operatingPointStatus = 'exceeds_multiple';
    } else if (!stagesWithinBudget) {
      operatingPointStatus = 'exceeds_stage_budget';
    } else {
      operatingPointStatus = 'exceeds_reflux_limit';
    }
  }

  // --- Headline Design Status ---
  let status: DistillationDesignStatus;
  if (operatingPointStatus === 'below_minimum_reflux') {
    status = 'below_minimum_reflux';
  } else if (operatingPointStatus === 'unconverged_stages') {
    status = 'unconverged_stages';
  } else if (operatingPointStatus === 'meets_all') {
    status = 'meets_all';
  } else if (!feasibleWindowExists) {
    status = 'no_feasible_point_in_range';
  } else {
    status = operatingPointStatus;
  }

  // --- Solver-Derived Engineering Interpretations ---
  const interpretations: string[] = [];

  if (operatingPointStatus === 'below_minimum_reflux') {
    interpretations.push(
      `Pinch condition: operating reflux R = ${inputs.refluxRatio_R.toFixed(2)} is at or below minimum reflux R_min = ${rMin?.toFixed(3) ?? '—'}, so the operating lines intersect on or above the VLE curve and the separation is physically infeasible.`
    );
    if (feasibleWindow) {
      interpretations.push(
        `A feasible operating window exists above pinch: raising R into [${feasibleWindow.minR.toFixed(2)}, ${feasibleWindow.maxR.toFixed(2)}] satisfies both N <= ${constraints.maxTheoreticalStages} and R <= ${constraints.maxRefluxRatio.toFixed(2)}.`
      );
    } else {
      interpretations.push(
        `Even above R_min, ${requiredReflux.note.charAt(0).toLowerCase()}${requiredReflux.note.slice(1)}`
      );
    }
  } else if (operatingPointStatus === 'unconverged_stages') {
    interpretations.push(
      `Near-pinch operation: R = ${inputs.refluxRatio_R.toFixed(2)} is slightly above R_min = ${rMin?.toFixed(3) ?? '—'}, but stage stepping exceeded the ${MAX_SAFEGUARD_STAGES}-stage safeguard without reaching xB = ${inputs.bottomsComposition_xB.toFixed(2)}.`
    );
    if (feasibleWindow) {
      interpretations.push(
        `Increase reflux into [${feasibleWindow.minR.toFixed(2)}, ${feasibleWindow.maxR.toFixed(2)}] to converge within the ${constraints.maxTheoreticalStages}-stage budget.`
      );
    }
  } else if (operatingPointStatus === 'meets_all') {
    interpretations.push(
      `Feasible column design: R = ${inputs.refluxRatio_R.toFixed(2)} achieves ${actualN} integer theoretical stages (${actualNfrac?.toFixed(2)} fractional; ${results.stageCalculation.columnTheoreticalTrays} trays + 1 partial reboiler) within N <= ${constraints.maxTheoreticalStages} and R <= ${constraints.maxRefluxRatio.toFixed(2)}.`
    );
    if (feasibleWindow) {
      const vaporAtMinFeasible = requiredReflux.vaporFlowAtRequiredReflux_kmol_h;
      const vaporDelta =
        vaporAtMinFeasible !== null
          ? results.internalFlows.rectifyingVapor_V_kmol_h - vaporAtMinFeasible
          : null;
      interpretations.push(
        `Feasible reflux window is R ∈ [${feasibleWindow.minR.toFixed(2)}, ${feasibleWindow.maxR.toFixed(2)}]. Current internal vapor circulation is V = ${results.internalFlows.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h${
          vaporDelta !== null && vaporDelta > 0.2
            ? ` (+${vaporDelta.toFixed(1)} kmol/h above the lower window edge R ≈ ${feasibleWindow.minR.toFixed(2)})`
            : ''
        }; lowering R reduces V toward the stage-budget limit, while raising R reduces stages toward Fenske N_min = ${fenskeNmin?.toFixed(2) ?? '—'}.`
      );
    }
  } else {
    // Current operating point violates stage budget, reflux limit, or both
    if (operatingPointStatus === 'exceeds_stage_budget') {
      interpretations.push(
        `Current operating point fails stage budget: R = ${inputs.refluxRatio_R.toFixed(2)} requires ${actualN} integer theoretical stages (${actualNfrac?.toFixed(2)} fractional), exceeding N_max = ${constraints.maxTheoreticalStages} by ${(actualN as number) - constraints.maxTheoreticalStages} stage${(actualN as number) - constraints.maxTheoreticalStages === 1 ? '' : 's'} while remaining within R_max = ${constraints.maxRefluxRatio.toFixed(2)}.`
      );
    } else if (operatingPointStatus === 'exceeds_reflux_limit') {
      interpretations.push(
        `Current operating point fails reflux cap: R = ${inputs.refluxRatio_R.toFixed(2)} satisfies N = ${actualN} <= ${constraints.maxTheoreticalStages}, but exceeds R_max = ${constraints.maxRefluxRatio.toFixed(2)} and elevates internal vapor circulation to V = ${results.internalFlows.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h.`
      );
    } else {
      interpretations.push(
        `Current operating point fails both constraints: R = ${inputs.refluxRatio_R.toFixed(2)} exceeds R_max = ${constraints.maxRefluxRatio.toFixed(2)} and still requires N = ${actualN} > ${constraints.maxTheoreticalStages} stages.`
      );
    }

    if (feasibleWindow) {
      interpretations.push(
        `Feasible operating window exists: adjusting reflux into R ∈ [${feasibleWindow.minR.toFixed(2)}, ${feasibleWindow.maxR.toFixed(2)}] achieves N <= ${constraints.maxTheoreticalStages} (requiring V >= ${requiredReflux.vaporFlowAtRequiredReflux_kmol_h?.toFixed(1) ?? '—'} kmol/h) without exceeding R_max.`
      );
    } else if (overallFeasibilityStatus === 'below_fenske_limit') {
      interpretations.push(
        `No feasible operating point exists at any finite reflux: the stage budget N_max = ${constraints.maxTheoreticalStages} is at or below the Fenske total-reflux limit N_min = ${fenskeNmin?.toFixed(2) ?? '—'} (minimum possible finite-reflux integer count is ${fenskeNmin !== null ? Math.floor(fenskeNmin + 1e-9) + 1 : '—'} stages).`
      );
    } else if (overallFeasibilityStatus === 'reflux_limit_below_rmin') {
      interpretations.push(
        `No feasible operating point exists under R_max = ${constraints.maxRefluxRatio.toFixed(2)} because the allowable reflux limit is at or below minimum reflux R_min = ${rMin?.toFixed(3) ?? '—'}.`
      );
    } else if (overallFeasibilityStatus === 'reflux_cap_conflict') {
      interpretations.push(
        `Reflux cap conflict: achieving N <= ${constraints.maxTheoreticalStages} requires R >= ${requiredReflux.estimatedRequiredReflux_R?.toFixed(2) ?? '—'} (V = ${requiredReflux.vaporFlowAtRequiredReflux_kmol_h?.toFixed(1) ?? '—'} kmol/h), which exceeds the allowable limit R_max = ${constraints.maxRefluxRatio.toFixed(2)}. Relax N_max or raise R_max to open a feasible window.`
      );
    } else {
      interpretations.push(
        `No feasible operating point was found within the explored validated range R ∈ [${requiredReflux.exploredMinR.toFixed(2)}, ${requiredReflux.exploredMaxR.toFixed(2)}]. Increase the stage budget or relax the separation specifications.`
      );
    }
  }

  return {
    status,
    statusLabel: getDesignStatusLabel(status),
    inputsAndConstraintsValid: true,
    constraintValidationIssues: [],
    operatingPointCheck: {
      status: operatingPointStatus,
      statusLabel: getOperatingPointStatusLabel(operatingPointStatus),
      meetsAllConstraints: operatingPointStatus === 'meets_all',
      stageCheck,
      refluxCheck,
    },
    feasibilitySearch: {
      status: overallFeasibilityStatus,
      statusLabel: overallFeasibilityLabel,
      feasibleWindowExists,
      feasibleWindow,
      requiredReflux,
    },
    internalFlowSummary,
    interpretations,
  };
}

/**
 * Generates target-aware reflux sensitivity data for both:
 *  - Mode A: Integer & Fractional Theoretical Stages vs. Reflux Ratio R
 *  - Mode B: Modeled Internal Vapor Flow V & V_bar (kmol/h) vs. Reflux Ratio R
 *
 * Preserves `null` stage counts at or below R_min and at unconverged points (honest gaps, never 0).
 */
export function generateTargetAwareRefluxSensitivity(
  inputs: DistillationInputs,
  constraints: DistillationDesignConstraints,
  evaluation?: DistillationDesignEvaluation,
  numPoints = 32
): TargetAwareRefluxSensitivityResult {
  const baseResults = calculateDistillation(inputs);
  const evalResult =
    evaluation ?? evaluateDistillationDesign(inputs, baseResults, constraints);

  const rMin = baseResults.minimumReflux.minimumRefluxRatio_Rmin;
  const fenskeNmin = baseResults.minimumReflux.fenskeMinimumStages_Nmin;
  const requiredR = evalResult.feasibilitySearch.requiredReflux.estimatedRequiredReflux_R;

  if (!baseResults.isValid || rMin === null) {
    return {
      points: [],
      plotMinR: DISTILLATION_MODEL_REFLUX_BOUNDS.minR,
      plotMaxR: Math.max(4, constraints.maxRefluxRatio),
      minimumReflux_Rmin: rMin,
      fenskeMinimumStages_Nmin: fenskeNmin,
      estimatedRequiredReflux_R: null,
      feasibleWindow: null,
      hasInfeasibleOrUnconvergedPoints: false,
      yAxisMaxStages: Math.max(15, constraints.maxTheoreticalStages + 5),
    };
  }

  const plotMinR = Math.max(
    DISTILLATION_MODEL_REFLUX_BOUNDS.minR,
    Math.min(inputs.refluxRatio_R * 0.85, rMin * 0.78)
  );

  const moderateRequiredR =
    requiredR !== null && requiredR <= Math.max(12, constraints.maxRefluxRatio * 2.5)
      ? requiredR * 1.15
      : 0;

  const plotMaxR = Math.min(
    DISTILLATION_MODEL_REFLUX_BOUNDS.maxR,
    Math.max(
      rMin * 3.2,
      inputs.refluxRatio_R * 1.25,
      constraints.maxRefluxRatio * 1.25,
      moderateRequiredR,
      3.5
    )
  );

  const rValues = new Set<number>();

  // Include 2 points strictly below R_min and R_min itself so the pinch region has honest gaps.
  if (plotMinR < rMin) {
    rValues.add(Number(plotMinR.toFixed(4)));
    rValues.add(Number((0.5 * (plotMinR + rMin)).toFixed(4)));
  }
  rValues.add(Number(rMin.toFixed(4)));

  // Dense adaptive sampling strictly above R_min up to plotMaxR.
  const firstAboveRmin = Math.min(plotMaxR, rMin * 1.08);
  const spanAbove = Math.max(0.01, plotMaxR - firstAboveRmin);
  const curveSamples = Math.max(16, numPoints);

  for (let i = 0; i <= curveSamples; i++) {
    const frac = i / curveSamples;
    // Slight quadratic clustering near R_min where N(R) changes steeply
    const r = firstAboveRmin + spanAbove * Math.pow(frac, 1.35);
    if (r <= plotMaxR) {
      rValues.add(Number(r.toFixed(4)));
    }
  }

  // Always inject exact key engineering landmarks when inside [plotMinR, plotMaxR]
  const landmarks = [inputs.refluxRatio_R, constraints.maxRefluxRatio, requiredR];
  for (const lm of landmarks) {
    if (lm !== null && Number.isFinite(lm) && lm >= plotMinR && lm <= plotMaxR) {
      rValues.add(Number(lm.toFixed(4)));
    }
  }

  const sortedR = Array.from(rValues).sort((a, b) => a - b);

  const points: TargetAwareRefluxPoint[] = sortedR.map((rVal) => {
    const res = calculateDistillation({ ...inputs, refluxRatio_R: rVal });
    const isBelowOrAtRmin = res.feasibilityStatus === 'below_minimum_reflux' || rVal <= rMin + 1e-9;
    const isConverged =
      !isBelowOrAtRmin &&
      res.stageCalculation.converged &&
      res.stageCalculation.totalTheoreticalStages !== null;

    const integerN = isConverged ? res.stageCalculation.totalTheoreticalStages : null;
    const fractionalN = isConverged ? res.stageCalculation.fractionalTheoreticalStages : null;
    const meetsStageBudget =
      isConverged && integerN !== null && integerN <= constraints.maxTheoreticalStages;
    const meetsRefluxLimit = !isBelowOrAtRmin && rVal <= constraints.maxRefluxRatio + 1e-9;

    return {
      refluxRatio_R: rVal,
      integerStages_N: integerN,
      fractionalStages_N: fractionalN,
      feedStageNumber: isConverged ? res.stageCalculation.feedStageNumber : null,
      rectifyingLiquid_L_kmol_h: res.internalFlows.rectifyingLiquid_L_kmol_h,
      rectifyingVapor_V_kmol_h: res.internalFlows.rectifyingVapor_V_kmol_h,
      strippingLiquid_Lbar_kmol_h: res.internalFlows.strippingLiquid_Lbar_kmol_h,
      strippingVapor_Vbar_kmol_h: res.internalFlows.strippingVapor_Vbar_kmol_h,
      feasibilityStatus: res.feasibilityStatus,
      isBelowOrAtRmin,
      isConverged,
      meetsStageBudget,
      meetsRefluxLimit,
      meetsAllConstraints: meetsStageBudget && meetsRefluxLimit,
    };
  });

  const validStages = points
    .map((p) => p.integerStages_N)
    .filter((n): n is number => n !== null && Number.isFinite(n));
  const maxStageVal = validStages.length > 0 ? Math.max(...validStages) : constraints.maxTheoreticalStages;
  const yAxisMaxStages = Math.ceil(
    Math.max(maxStageVal + 2, constraints.maxTheoreticalStages + 3, (fenskeNmin ?? 0) + 4)
  );

  return {
    points,
    plotMinR,
    plotMaxR,
    minimumReflux_Rmin: rMin,
    fenskeMinimumStages_Nmin: fenskeNmin,
    estimatedRequiredReflux_R: requiredR,
    feasibleWindow: evalResult.feasibilitySearch.feasibleWindow,
    hasInfeasibleOrUnconvergedPoints: points.some((p) => !p.isConverged),
    yAxisMaxStages,
  };
}

/**
 * Checks whether two distillation runs share identical fixed separation conditions
 * (F, zF, xD, xB, α, q), allowing reflux ratio R to vary as the design parameter.
 */
export function areDistillationSeparationConditionsComparable(
  a: DistillationInputs,
  b: DistillationInputs
): { comparable: boolean; differences: string[] } {
  const differences: string[] = [];

  if (Math.abs(a.feedFlow_kmol_h - b.feedFlow_kmol_h) > SEPARATION_TOLERANCE) {
    differences.push('Feed Flow (F)');
  }
  if (Math.abs(a.feedComposition_zF - b.feedComposition_zF) > SEPARATION_TOLERANCE) {
    differences.push('Feed Composition (zF)');
  }
  if (Math.abs(a.distillateComposition_xD - b.distillateComposition_xD) > SEPARATION_TOLERANCE) {
    differences.push('Distillate Purity (xD)');
  }
  if (Math.abs(a.bottomsComposition_xB - b.bottomsComposition_xB) > SEPARATION_TOLERANCE) {
    differences.push('Bottoms Composition (xB)');
  }
  if (Math.abs(a.relativeVolatility_alpha - b.relativeVolatility_alpha) > SEPARATION_TOLERANCE) {
    differences.push('Relative Volatility (α)');
  }
  if (Math.abs(a.feedQuality_q - b.feedQuality_q) > SEPARATION_TOLERANCE) {
    differences.push('Feed Thermal Quality (q)');
  }

  return {
    comparable: differences.length === 0,
    differences,
  };
}

function evaluateSingleScenarioRow(
  id: string,
  label: string,
  isLive: boolean,
  inputs: DistillationInputs,
  results: DistillationResults,
  constraints: DistillationDesignConstraints
): EvaluatedDistillationScenario {
  const evalResult = evaluateDistillationDesign(inputs, results, constraints);

  return {
    id,
    label,
    isLive,
    inputs,
    distillateFlow_kmol_h: results.materialBalance.distillateFlow_kmol_h,
    bottomsFlow_kmol_h: results.materialBalance.bottomsFlow_kmol_h,
    minimumReflux_Rmin: results.minimumReflux.minimumRefluxRatio_Rmin,
    totalTheoreticalStages: results.stageCalculation.totalTheoreticalStages,
    fractionalTheoreticalStages: results.stageCalculation.fractionalTheoreticalStages,
    feedStageNumber: results.stageCalculation.feedStageNumber,
    rectifyingLiquid_L_kmol_h: results.internalFlows.rectifyingLiquid_L_kmol_h,
    rectifyingVapor_V_kmol_h: results.internalFlows.rectifyingVapor_V_kmol_h,
    strippingVapor_Vbar_kmol_h: results.internalFlows.strippingVapor_Vbar_kmol_h,
    feasibilityStatus: results.feasibilityStatus,
    operatingPointStatus: evalResult.operatingPointCheck.status,
    statusLabel: evalResult.operatingPointCheck.statusLabel,
    meetsStageBudget: evalResult.operatingPointCheck.stageCheck.pass,
    meetsRefluxLimit: evalResult.operatingPointCheck.refluxCheck.pass,
    meetsAllConstraints: evalResult.operatingPointCheck.meetsAllConstraints,
  };
}

/**
 * Evaluates all saved scenarios plus the current live operating point against the
 * currently active column design constraints without mutating historical run records.
 *
 * Enforces fair comparison: when any fixed separation condition (F, zF, xD, xB, α, q)
 * differs across runs, cross-run ranking is disabled and an explicit warning is returned.
 */
export function evaluateDistillationScenarioComparisons(
  savedScenarios: DistillationScenarioRecord[],
  liveInputs: DistillationInputs,
  liveResults: DistillationResults,
  constraints: DistillationDesignConstraints
): DistillationScenarioComparisonSummary {
  const savedRows = savedScenarios.map((scenario) => {
    const res = calculateDistillation(scenario.inputs);
    return evaluateSingleScenarioRow(
      scenario.id,
      scenario.label,
      false,
      scenario.inputs,
      res,
      constraints
    );
  });

  const liveRow = evaluateSingleScenarioRow(
    'live',
    'Current Live Run',
    true,
    liveInputs,
    liveResults,
    constraints
  );

  const rows: EvaluatedDistillationScenario[] = [...savedRows, liveRow];

  // Check pairwise comparability against the live run (transitive by equality tolerance)
  const differingSet = new Set<string>();
  for (const row of savedRows) {
    const check = areDistillationSeparationConditionsComparable(liveInputs, row.inputs);
    if (!check.comparable) {
      check.differences.forEach((d) => differingSet.add(d));
    }
  }

  const differingParameters = Array.from(differingSet);
  const isComparable = differingParameters.length === 0;
  const passingRows = rows.filter((r) => r.meetsAllConstraints);
  const passingCount = passingRows.length;

  if (!isComparable) {
    return {
      rows,
      isComparable: false,
      differingParameters,
      comparisonWarning: 'Different Separation Conditions — Not Directly Ranked',
      passingCount,
      lowestRefluxPassingId: null,
      lowestStagesPassingId: null,
      passingVaporFlowDelta_kmol_h: null,
      tradeoffSummary: `Saved runs differ in ${differingParameters.join(', ')}. Individual constraint compliance is evaluated against N <= ${constraints.maxTheoreticalStages} and R <= ${constraints.maxRefluxRatio.toFixed(2)}, but cross-run ranking is disabled.`,
    };
  }

  let lowestRefluxPassingId: string | null = null;
  let lowestStagesPassingId: string | null = null;
  let passingVaporFlowDelta_kmol_h: number | null = null;

  if (passingRows.length > 0) {
    const sortedByR = [...passingRows].sort(
      (a, b) => a.inputs.refluxRatio_R - b.inputs.refluxRatio_R
    );
    lowestRefluxPassingId = sortedByR[0].id;

    const sortedByN = [...passingRows].sort((a, b) => {
      const nDiff = (a.totalTheoreticalStages ?? Infinity) - (b.totalTheoreticalStages ?? Infinity);
      if (nDiff !== 0) return nDiff;
      return a.inputs.refluxRatio_R - b.inputs.refluxRatio_R;
    });
    lowestStagesPassingId = sortedByN[0].id;

    if (passingRows.length >= 2) {
      const vValues = passingRows.map((r) => r.rectifyingVapor_V_kmol_h);
      passingVaporFlowDelta_kmol_h = Math.max(...vValues) - Math.min(...vValues);
    }
  }

  let tradeoffSummary: string;
  if (savedRows.length === 0) {
    tradeoffSummary =
      'Save runs at different reflux ratios under the same feed, volatility, and purity specifications to compare stages (N) against internal vapor circulation (V, kmol/h).';
  } else if (passingCount === 0) {
    tradeoffSummary = `Comparable separation conditions across ${rows.length} runs, but none currently meet both N <= ${constraints.maxTheoreticalStages} and R <= ${constraints.maxRefluxRatio.toFixed(2)}.`;
  } else if (passingCount === 1) {
    const onlyPass = passingRows[0];
    tradeoffSummary = `1 of ${rows.length} comparable runs meets both constraints: "${onlyPass.label}" (R = ${onlyPass.inputs.refluxRatio_R.toFixed(2)}, N = ${onlyPass.totalTheoreticalStages}, V = ${onlyPass.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h).`;
  } else {
    const lowR = passingRows.find((r) => r.id === lowestRefluxPassingId)!;
    const lowN = passingRows.find((r) => r.id === lowestStagesPassingId)!;
    tradeoffSummary = `${passingCount} of ${rows.length} comparable runs meet both constraints. Lowest reflux / vapor load: "${lowR.label}" (R = ${lowR.inputs.refluxRatio_R.toFixed(2)}, N = ${lowR.totalTheoreticalStages}, V = ${lowR.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h); fewest stages: "${lowN.label}" (N = ${lowN.totalTheoreticalStages}, R = ${lowN.inputs.refluxRatio_R.toFixed(2)}, V = ${lowN.rectifyingVapor_V_kmol_h.toFixed(1)} kmol/h${
      passingVaporFlowDelta_kmol_h !== null
        ? `, ΔV = ${passingVaporFlowDelta_kmol_h.toFixed(1)} kmol/h`
        : ''
    }). Neither is declared globally optimal without hydraulic and economic modeling.`;
  }

  return {
    rows,
    isComparable: true,
    differingParameters: [],
    comparisonWarning: null,
    passingCount,
    lowestRefluxPassingId,
    lowestStagesPassingId,
    passingVaporFlowDelta_kmol_h,
    tradeoffSummary,
  };
}
