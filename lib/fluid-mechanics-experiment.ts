/**
 * Entrolume — Fluid Mechanics Engineering Experimentation Module (Lab 02)
 *
 * Pure scientific evaluation helpers built on top of the authoritative
 * `calculateFluidMechanics` engine in `lib/fluid-mechanics.ts`.
 *
 * Core Engineering Problem:
 *   "Design a pipe system that delivers the required volumetric flow rate
 *    while satisfying maximum allowable frictional pressure loss and fluid
 *    velocity limits."
 *
 * Scope & Scientific Honesty:
 * - Reuses `calculateFluidMechanics` directly without duplicating hydraulic equations.
 * - Strictly separates frictional pressure loss ΔP_f = ρ g (h_f + h_m) from static
 *   elevation pressure ρ g Δz.
 * - Reports only the "Minimum Feasible Diameter Within the Modeled Range" — never
 *   claims economic optimality, standard nominal pipe sizes (NPS), pump H–Q curve
 *   intersections, or cavitation/NPSH margins.
 * - Explicitly treats zero-flow (Q = 0) and invalid inputs as inapplicable rather
 *   than falsely passing a flowing pipe-sizing specification.
 */

import {
  calculateFluidMechanics,
  FluidMechanicsInputs,
  FluidMechanicsResults,
  FlowRegime,
  LAMINAR_RE_LIMIT,
  TURBULENT_RE_THRESHOLD,
} from './fluid-mechanics';

export interface FluidDesignConstraints {
  /** Maximum allowable frictional pressure loss ΔP_f,max (kPa); excludes static elevation ρgΔz */
  maxFrictionalPressureLoss_kPa: number;
  /** Maximum allowable average fluid velocity v_max (m/s) */
  maxVelocity_m_s: number;
}

export const DEFAULT_FLUID_DESIGN_CONSTRAINTS: FluidDesignConstraints = {
  maxFrictionalPressureLoss_kPa: 30.0,
  maxVelocity_m_s: 1.5,
};

/** Nominal pipe diameter slider bounds matching Lab 02 UI (15 mm to 300 mm) */
export const NOMINAL_MIN_DIAMETER_M = 0.015;
export const NOMINAL_MAX_DIAMETER_M = 0.3;
export const ABSOLUTE_MAX_SEARCH_DIAMETER_M = 2.0;

export interface DiameterSearchBounds {
  minDiameter_m: number;
  maxDiameter_m: number;
}

export type FluidDesignStatus =
  | 'meets_all'
  | 'exceeds_pressure'
  | 'exceeds_velocity'
  | 'exceeds_multiple'
  | 'no_feasible_diameter'
  | 'invalid_or_inapplicable';

export type GoverningConstraint = 'pressure_loss' | 'velocity' | 'both' | null;

export interface FluidCandidateCheck {
  isApplicable: boolean;
  inapplicableReason: 'invalid_inputs' | 'invalid_constraints' | 'zero_flow' | null;
  pressureLossPass: boolean;
  velocityPass: boolean;
  meetsAllConstraints: boolean;
  /** Positive = margin below limit; negative = exceedance above limit */
  pressureMargin_kPa: number;
  /** Positive = margin below limit; negative = exceedance above limit */
  velocityMargin_m_s: number;
}

export interface MinimumFeasibleDiameterResult {
  minFeasibleDiameter_m: number | null;
  minFeasibleResults: FluidMechanicsResults | null;
  governingConstraintAtMinimum: GoverningConstraint;
  searchBounds: DiameterSearchBounds;
  /** Results evaluated at searchBounds.maxDiameter_m (useful when infeasible) */
  maxDiameterResults: FluidMechanicsResults | null;
  /** Analytical minimum diameter from velocity limit alone: D_v = sqrt(4Q / (pi * v_max)) */
  velocityThresholdDiameter_m: number | null;
}

export interface FluidDesignEvaluation {
  status: FluidDesignStatus;
  statusLabel: string;
  candidate: FluidCandidateCheck;
  minimumFeasible: MinimumFeasibleDiameterResult;
  /** Difference between minimum feasible diameter and current active diameter (D_min - D_active) */
  diameterDelta_m: number | null;
  /** Concise solver-derived engineering interpretation lines */
  interpretations: string[];
}

export interface DiameterSensitivityPoint {
  diameter_m: number;
  diameter_mm: number;
  velocity_m_s: number;
  reynoldsNumber: number;
  darcyFrictionFactor: number;
  majorHeadLoss_m: number;
  minorHeadLoss_m: number;
  frictionalPressureLoss_kPa: number;
  requiredPumpHead_m: number;
  shaftPower_kW: number;
  regime: FlowRegime;
}

export interface DiameterSensitivitySeriesResult {
  points: DiameterSensitivityPoint[];
  domainMin_m: number;
  domainMax_m: number;
  hasTransitionalPoints: boolean;
}

export interface FluidScenarioInputSummary {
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

export type ScenarioConstraintBadgeStatus =
  | 'meets_all'
  | 'exceeds_pressure'
  | 'exceeds_velocity'
  | 'exceeds_multiple'
  | 'inapplicable';

export interface EvaluatedFluidScenarioRow {
  id: string;
  label: string;
  isLive: boolean;
  inputs: FluidMechanicsInputs;
  velocity_m_s: number;
  reynoldsNumber: number;
  flowRegime: string;
  darcyFrictionFactor: number;
  frictionalPressureLoss_kPa: number;
  requiredPumpHead_m: number;
  shaftPower_kW: number;
  status: ScenarioConstraintBadgeStatus;
  statusLabel: string;
  meetsAllConstraints: boolean;
}

export interface FluidScenarioComparisonSummary {
  rows: EvaluatedFluidScenarioRow[];
  totalCompared: number;
  passingCount: number;
  smallestPassingDiameterRow: EvaluatedFluidScenarioRow | null;
  lowestPowerPassingRow: EvaluatedFluidScenarioRow | null;
  lowestPowerOverallRow: EvaluatedFluidScenarioRow | null;
}

export function areConstraintsValid(constraints: FluidDesignConstraints): boolean {
  return (
    Number.isFinite(constraints.maxFrictionalPressureLoss_kPa) &&
    constraints.maxFrictionalPressureLoss_kPa > 0 &&
    Number.isFinite(constraints.maxVelocity_m_s) &&
    constraints.maxVelocity_m_s > 0
  );
}

/**
 * Determine the physically valid diameter search bounds for the current fluid & roughness.
 * Defaults to Lab 02's validated slider range [0.015 m, 0.300 m], expanding smoothly if the
 * user explicitly enters a valid custom diameter outside that range, while strictly respecting
 * the Moody/Colebrook-White validity limit (ε/D < 0.5).
 */
export function getDiameterSearchBounds(
  inputs: FluidMechanicsInputs,
  customBounds?: Partial<DiameterSearchBounds>
): DiameterSearchBounds {
  const roughness_m = Math.max(0, Number.isFinite(inputs.roughness_mm) ? inputs.roughness_mm / 1000 : 0);
  // Strictly satisfy roughness_m < 0.5 * D => D > 2 * roughness_m
  const roughnessSafeMin_m = roughness_m > 0 ? roughness_m * 2.02 + 1e-4 : 0.002;

  const baseMin = customBounds?.minDiameter_m ?? NOMINAL_MIN_DIAMETER_M;
  const baseMax = customBounds?.maxDiameter_m ?? NOMINAL_MAX_DIAMETER_M;

  const activeD = Number.isFinite(inputs.diameter_m) && inputs.diameter_m > 0 ? inputs.diameter_m : NOMINAL_MIN_DIAMETER_M;

  const minDiameter_m = Math.max(
    roughnessSafeMin_m,
    customBounds?.minDiameter_m !== undefined ? baseMin : Math.min(baseMin, activeD)
  );

  const maxDiameter_m = Math.min(
    ABSOLUTE_MAX_SEARCH_DIAMETER_M,
    customBounds?.maxDiameter_m !== undefined ? baseMax : Math.max(baseMax, activeD)
  );

  return {
    minDiameter_m: Number(minDiameter_m.toFixed(6)),
    maxDiameter_m: Number(Math.max(minDiameter_m, maxDiameter_m).toFixed(6)),
  };
}

/**
 * Evaluate a single operating state against the active frictional pressure loss
 * and fluid velocity design limits.
 */
export function evaluateFluidDesignCandidate(
  inputs: FluidMechanicsInputs,
  results: FluidMechanicsResults,
  constraints: FluidDesignConstraints
): FluidCandidateCheck {
  if (!results.isValid) {
    return {
      isApplicable: false,
      inapplicableReason: 'invalid_inputs',
      pressureLossPass: false,
      velocityPass: false,
      meetsAllConstraints: false,
      pressureMargin_kPa: 0,
      velocityMargin_m_s: 0,
    };
  }

  if (!areConstraintsValid(constraints)) {
    return {
      isApplicable: false,
      inapplicableReason: 'invalid_constraints',
      pressureLossPass: false,
      velocityPass: false,
      meetsAllConstraints: false,
      pressureMargin_kPa: 0,
      velocityMargin_m_s: 0,
    };
  }

  if (inputs.flowRate_L_s <= 0 || results.flowRegime === 'Zero Flow') {
    return {
      isApplicable: false,
      inapplicableReason: 'zero_flow',
      pressureLossPass: false,
      velocityPass: false,
      meetsAllConstraints: false,
      pressureMargin_kPa: 0,
      velocityMargin_m_s: 0,
    };
  }

  const pressureMargin_kPa =
    constraints.maxFrictionalPressureLoss_kPa - results.frictionalPressureLoss_kPa;
  const velocityMargin_m_s = constraints.maxVelocity_m_s - results.velocity_m_s;

  const pressureLossPass =
    results.frictionalPressureLoss_kPa <= constraints.maxFrictionalPressureLoss_kPa;
  const velocityPass = results.velocity_m_s <= constraints.maxVelocity_m_s;

  return {
    isApplicable: true,
    inapplicableReason: null,
    pressureLossPass,
    velocityPass,
    meetsAllConstraints: pressureLossPass && velocityPass,
    pressureMargin_kPa,
    velocityMargin_m_s,
  };
}

/**
 * Search the modeled pipe diameter range for the smallest diameter D that satisfies
 * both ΔP_f <= ΔP_f,max and v <= v_max using the authoritative `calculateFluidMechanics`
 * solver at every trial point.
 *
 * Uses a dense bounded grid scan (including analytical velocity and Reynolds regime
 * transition diameters) followed by exact bisection on the fail->pass bracket so the
 * piecewise laminar/transitional/turbulent friction factor boundary is handled safely.
 */
export function findMinimumFeasibleDiameter(
  inputs: FluidMechanicsInputs,
  constraints: FluidDesignConstraints,
  customBounds?: Partial<DiameterSearchBounds>
): MinimumFeasibleDiameterResult {
  const searchBounds = getDiameterSearchBounds(inputs, customBounds);

  if (
    !areConstraintsValid(constraints) ||
    !Number.isFinite(inputs.flowRate_L_s) ||
    inputs.flowRate_L_s <= 0 ||
    searchBounds.minDiameter_m > ABSOLUTE_MAX_SEARCH_DIAMETER_M
  ) {
    return {
      minFeasibleDiameter_m: null,
      minFeasibleResults: null,
      governingConstraintAtMinimum: null,
      searchBounds,
      maxDiameterResults: null,
      velocityThresholdDiameter_m: null,
    };
  }

  const maxRes = calculateFluidMechanics({
    ...inputs,
    diameter_m: searchBounds.maxDiameter_m,
  });

  if (!maxRes.isValid) {
    return {
      minFeasibleDiameter_m: null,
      minFeasibleResults: null,
      governingConstraintAtMinimum: null,
      searchBounds,
      maxDiameterResults: maxRes,
      velocityThresholdDiameter_m: null,
    };
  }

  const Q_m3_s = inputs.flowRate_L_s / 1000;
  const velocityThresholdDiameter_m = Math.sqrt(
    (4 * Q_m3_s) / (Math.PI * constraints.maxVelocity_m_s)
  );

  // Analytical Reynolds boundary diameters where Re = 4*rho*Q / (pi*mu*D) crosses 2100 and 4000
  const reDenominator = Math.PI * inputs.viscosity_Pa_s;
  const dRe2100 =
    reDenominator > 0
      ? (4 * inputs.density_kg_m3 * Q_m3_s) / (reDenominator * LAMINAR_RE_LIMIT)
      : null;
  const dRe4000 =
    reDenominator > 0
      ? (4 * inputs.density_kg_m3 * Q_m3_s) / (reDenominator * TURBULENT_RE_THRESHOLD)
      : null;

  const isFeasibleAt = (
    d: number
  ): { feasible: boolean; res: FluidMechanicsResults; dpPass: boolean; vPass: boolean } => {
    const res = calculateFluidMechanics({ ...inputs, diameter_m: d });
    if (!res.isValid || res.flowRegime === 'Zero Flow') {
      return { feasible: false, res, dpPass: false, vPass: false };
    }
    const dpPass = res.frictionalPressureLoss_kPa <= constraints.maxFrictionalPressureLoss_kPa;
    const vPass = res.velocity_m_s <= constraints.maxVelocity_m_s;
    return { feasible: dpPass && vPass, res, dpPass, vPass };
  };

  // Build dense grid combining log-spaced and linear-spaced diameters plus exact critical diameters
  const gridSet = new Set<number>([searchBounds.minDiameter_m, searchBounds.maxDiameter_m]);
  const logMin = Math.log(searchBounds.minDiameter_m);
  const logMax = Math.log(searchBounds.maxDiameter_m);
  const logSteps = 100;
  const linSteps = 60;

  for (let i = 1; i < logSteps; i++) {
    const d = Math.exp(logMin + ((logMax - logMin) * i) / logSteps);
    gridSet.add(d);
  }
  for (let i = 1; i < linSteps; i++) {
    const d =
      searchBounds.minDiameter_m +
      ((searchBounds.maxDiameter_m - searchBounds.minDiameter_m) * i) / linSteps;
    gridSet.add(d);
  }

  for (const critical of [
    velocityThresholdDiameter_m,
    velocityThresholdDiameter_m * (1 + 1e-6),
    dRe2100,
    dRe2100 ? dRe2100 * (1 + 1e-5) : null,
    dRe4000,
    inputs.diameter_m,
  ]) {
    if (
      critical !== null &&
      Number.isFinite(critical) &&
      critical >= searchBounds.minDiameter_m &&
      critical <= searchBounds.maxDiameter_m
    ) {
      gridSet.add(critical);
    }
  }

  const sortedGrid = Array.from(gridSet).sort((a, b) => a - b);

  // Scan grid to locate the first feasible diameter
  let firstFeasibleIdx = -1;
  for (let i = 0; i < sortedGrid.length; i++) {
    if (isFeasibleAt(sortedGrid[i]).feasible) {
      firstFeasibleIdx = i;
      break;
    }
  }

  if (firstFeasibleIdx === -1) {
    return {
      minFeasibleDiameter_m: null,
      minFeasibleResults: null,
      governingConstraintAtMinimum: null,
      searchBounds,
      maxDiameterResults: maxRes,
      velocityThresholdDiameter_m,
    };
  }

  // Already feasible at the lower bound of the modeled range
  if (firstFeasibleIdx === 0) {
    const minEval = isFeasibleAt(sortedGrid[0]);
    const dpRatio =
      minEval.res.frictionalPressureLoss_kPa / constraints.maxFrictionalPressureLoss_kPa;
    const vRatio = minEval.res.velocity_m_s / constraints.maxVelocity_m_s;
    const governing: GoverningConstraint =
      Math.abs(dpRatio - vRatio) < 0.02
        ? 'both'
        : dpRatio > vRatio
          ? 'pressure_loss'
          : 'velocity';
    return {
      minFeasibleDiameter_m: sortedGrid[0],
      minFeasibleResults: minEval.res,
      governingConstraintAtMinimum: governing,
      searchBounds,
      maxDiameterResults: maxRes,
      velocityThresholdDiameter_m,
    };
  }

  // Refine exact fail -> pass transition [lo, hi] via bisection using the solver
  let lo = sortedGrid[firstFeasibleIdx - 1];
  let hi = sortedGrid[firstFeasibleIdx];

  for (let iter = 0; iter < 34; iter++) {
    const mid = 0.5 * (lo + hi);
    if (isFeasibleAt(mid).feasible) {
      hi = mid;
    } else {
      lo = mid;
    }
    if (hi - lo < 1e-7) break;
  }

  const finalPass = isFeasibleAt(hi);
  const justBelow = isFeasibleAt(lo);

  let governingConstraintAtMinimum: GoverningConstraint = null;
  if (!justBelow.dpPass && !justBelow.vPass) {
    governingConstraintAtMinimum = 'both';
  } else if (!justBelow.dpPass) {
    governingConstraintAtMinimum = 'pressure_loss';
  } else if (!justBelow.vPass) {
    governingConstraintAtMinimum = 'velocity';
  } else {
    const dpRatio =
      finalPass.res.frictionalPressureLoss_kPa / constraints.maxFrictionalPressureLoss_kPa;
    const vRatio = finalPass.res.velocity_m_s / constraints.maxVelocity_m_s;
    governingConstraintAtMinimum = dpRatio >= vRatio ? 'pressure_loss' : 'velocity';
  }

  return {
    minFeasibleDiameter_m: hi,
    minFeasibleResults: finalPass.res,
    governingConstraintAtMinimum,
    searchBounds,
    maxDiameterResults: maxRes,
    velocityThresholdDiameter_m,
  };
}

/**
 * Perform the complete Lab 02 pipe-sizing & hydraulic constraint evaluation.
 */
export function evaluateFluidDesignExperiment(
  inputs: FluidMechanicsInputs,
  results: FluidMechanicsResults,
  constraints: FluidDesignConstraints,
  customBounds?: Partial<DiameterSearchBounds>
): FluidDesignEvaluation {
  const candidate = evaluateFluidDesignCandidate(inputs, results, constraints);
  const minimumFeasible = findMinimumFeasibleDiameter(inputs, constraints, customBounds);

  let status: FluidDesignStatus;
  let statusLabel: string;

  if (!candidate.isApplicable) {
    status = 'invalid_or_inapplicable';
    statusLabel =
      candidate.inapplicableReason === 'zero_flow'
        ? 'Invalid or Inapplicable (Zero Flow)'
        : 'Invalid or Inapplicable Operating Conditions';
  } else if (candidate.meetsAllConstraints) {
    status = 'meets_all';
    statusLabel = 'Meets All Design Constraints';
  } else if (minimumFeasible.minFeasibleDiameter_m === null) {
    status = 'no_feasible_diameter';
    statusLabel = 'No Feasible Diameter Within Explored Range';
  } else if (!candidate.pressureLossPass && !candidate.velocityPass) {
    status = 'exceeds_multiple';
    statusLabel = 'Exceeds Multiple Constraints';
  } else if (!candidate.pressureLossPass) {
    status = 'exceeds_pressure';
    statusLabel = 'Exceeds Allowable Pressure Loss';
  } else {
    status = 'exceeds_velocity';
    statusLabel = 'Exceeds Velocity Limit';
  }

  const diameterDelta_m =
    minimumFeasible.minFeasibleDiameter_m !== null && results.isValid
      ? minimumFeasible.minFeasibleDiameter_m - inputs.diameter_m
      : null;

  const interpretations: string[] = [];

  if (!candidate.isApplicable) {
    if (candidate.inapplicableReason === 'zero_flow') {
      interpretations.push(
        `Volumetric flow rate is Q = 0.0 L/s, so fluid velocity and frictional pressure loss are identically zero. A flowing pipe-sizing objective cannot be verified under static zero-flow conditions—set Q > 0 L/s to evaluate pipe sizing.`
      );
      if (inputs.elevationDiff_m > 0) {
        interpretations.push(
          `Static elevation rise Δz = ${inputs.elevationDiff_m.toFixed(1)} m still requires a hydrostatic column head of ${results.requiredPumpHead_m.toFixed(2)} m (${results.elevationPressure_kPa.toFixed(2)} kPa), independent of pipe diameter.`
        );
      }
    } else if (candidate.inapplicableReason === 'invalid_constraints') {
      interpretations.push(
        `Enter positive, finite design limits for maximum frictional pressure loss (ΔP_f,max > 0 kPa) and maximum velocity (v_max > 0 m/s) to evaluate pipe sizing.`
      );
    } else {
      interpretations.push(
        `Resolve the physical input validation errors above before evaluating pipe-sizing constraints and minimum feasible diameter.`
      );
    }
  } else {
    const dpStr = `${results.frictionalPressureLoss_kPa.toFixed(2)} kPa`;
    const dpMaxStr = `${
      constraints.maxFrictionalPressureLoss_kPa < 1
        ? constraints.maxFrictionalPressureLoss_kPa.toFixed(2)
        : constraints.maxFrictionalPressureLoss_kPa.toFixed(1)
    } kPa`;
    const vStr = `${results.velocity_m_s.toFixed(2)} m/s`;
    const vMaxStr = `${constraints.maxVelocity_m_s.toFixed(2)} m/s`;
    const dMin = minimumFeasible.minFeasibleDiameter_m;
    const rangeLabel = `${(minimumFeasible.searchBounds.minDiameter_m * 1000).toFixed(0)}–${(
      minimumFeasible.searchBounds.maxDiameter_m * 1000
    ).toFixed(0)} mm`;

    if (status === 'meets_all') {
      interpretations.push(
        `Current pipe D = ${(inputs.diameter_m * 1000).toFixed(1)} mm delivers Q = ${inputs.flowRate_L_s.toFixed(1)} L/s within both limits: ΔP_f = ${dpStr} (≤ ${dpMaxStr}) and v = ${vStr} (≤ ${vMaxStr}).`
      );
      if (dMin !== null) {
        const governingText =
          minimumFeasible.governingConstraintAtMinimum === 'pressure_loss'
            ? 'frictional pressure loss governs the lower size bound'
            : minimumFeasible.governingConstraintAtMinimum === 'velocity'
              ? 'fluid velocity governs the lower size bound'
              : 'both pressure loss and velocity bind near the lower size bound';
        interpretations.push(
          `Minimum feasible diameter within the modeled ${rangeLabel} range is D = ${dMin.toFixed(4)} m (${(
            dMin * 1000
          ).toFixed(1)} mm), where ${governingText}. Larger pipes further reduce frictional head loss and shaft power (${results.shaftPower_kW.toFixed(2)} kW active vs. ${minimumFeasible.minFeasibleResults?.shaftPower_kW.toFixed(2) ?? '—'} kW at D_min), though piping capital cost is outside this model.`
        );
      }
    } else if (status === 'no_feasible_diameter') {
      const maxD = minimumFeasible.searchBounds.maxDiameter_m;
      const maxRes = minimumFeasible.maxDiameterResults;
      const maxDetail = maxRes
        ? `Even at the upper modeled bound D = ${maxD.toFixed(3)} m (${(maxD * 1000).toFixed(0)} mm), ΔP_f = ${maxRes.frictionalPressureLoss_kPa.toFixed(2)} kPa and v = ${maxRes.velocity_m_s.toFixed(2)} m/s.`
        : `No diameter within ${rangeLabel} satisfies the active limits.`;
      interpretations.push(
        `No feasible diameter exists within the modeled ${rangeLabel} range for Q = ${inputs.flowRate_L_s.toFixed(1)} L/s with ΔP_f,max = ${dpMaxStr} and v_max = ${vMaxStr}. ${maxDetail}`
      );
      interpretations.push(
        `To reach a feasible design, increase the pipe diameter above ${(maxD * 1000).toFixed(0)} mm (via custom numeric entry), reduce flow rate Q or straight length L, reduce minor losses ΣK / roughness ε, or relax the active constraint limits.`
      );
    } else {
      const violations: string[] = [];
      if (!candidate.pressureLossPass) {
        violations.push(
          `frictional ΔP_f = ${dpStr} exceeds ${dpMaxStr} by ${Math.abs(candidate.pressureMargin_kPa).toFixed(2)} kPa`
        );
      }
      if (!candidate.velocityPass) {
        violations.push(
          `velocity v = ${vStr} exceeds ${vMaxStr} by ${Math.abs(candidate.velocityMargin_m_s).toFixed(2)} m/s`
        );
      }
      const dMinNote =
        dMin !== null
          ? ` Increasing diameter to at least D = ${dMin.toFixed(4)} m (${(dMin * 1000).toFixed(1)} mm, +${((dMin - inputs.diameter_m) * 1000).toFixed(1)} mm) satisfies both limits within the modeled ${rangeLabel} range.`
          : '';
      interpretations.push(
        `At D = ${(inputs.diameter_m * 1000).toFixed(1)} mm and Q = ${inputs.flowRate_L_s.toFixed(1)} L/s, ${violations.join(' and ')}.${dMinNote}`
      );

      if (dMin !== null && minimumFeasible.minFeasibleResults) {
        const powerSaving_kW =
          results.shaftPower_kW - minimumFeasible.minFeasibleResults.shaftPower_kW;
        const governingLabel =
          minimumFeasible.governingConstraintAtMinimum === 'pressure_loss'
            ? 'frictional pressure loss (ΔP_f)'
            : minimumFeasible.governingConstraintAtMinimum === 'velocity'
              ? 'fluid velocity (v)'
              : 'both ΔP_f and v simultaneously';
        interpretations.push(
          `At the minimum feasible diameter (${(dMin * 1000).toFixed(1)} mm), ${governingLabel} is the governing constraint, and required shaft power drops from ${results.shaftPower_kW.toFixed(2)} kW to ${minimumFeasible.minFeasibleResults.shaftPower_kW.toFixed(2)} kW (−${Math.max(0, powerSaving_kW).toFixed(2)} kW) due to strong D⁻⁵ frictional head reduction.`
        );
      }
    }

    // Explicit elevation separation insight whenever Δz > 0
    if (inputs.elevationDiff_m > 0) {
      interpretations.push(
        `Static elevation lift (Δz = ${inputs.elevationDiff_m.toFixed(1)} m, ρgΔz = ${results.elevationPressure_kPa.toFixed(2)} kPa) is excluded from the frictional ΔP_f limit and remains part of required pump head H = ${results.requiredPumpHead_m.toFixed(2)} m; widening pipe diameter cuts friction (${results.totalFrictionHeadLoss_m.toFixed(2)} m) but cannot eliminate static lift.`
      );
    } else if (results.flowRegime === 'Laminar') {
      interpretations.push(
        `Active flow is Laminar (Re = ${Math.round(results.reynoldsNumber).toLocaleString()} < 2,100), where exact Hagen–Poiseuille friction f_D = 64/Re is independent of wall roughness ε and ΔP_f scales as D⁻⁴.`
      );
    } else if (results.flowRegime === 'Transitional') {
      interpretations.push(
        `Active flow lies in the Transitional band (Re = ${Math.round(results.reynoldsNumber).toLocaleString()} in 2,100–4,000); Colebrook–White is used as a conservative turbulent reference, so pressure-loss margins carry physical uncertainty.`
      );
    } else if (minimumFeasible.minFeasibleResults?.flowRegime === 'Transitional') {
      interpretations.push(
        `Note: At the estimated minimum feasible diameter (${(minimumFeasible.minFeasibleDiameter_m! * 1000).toFixed(1)} mm), Re = ${Math.round(minimumFeasible.minFeasibleResults.reynoldsNumber).toLocaleString()} enters the Transitional band (2,100–4,000), where Colebrook–White serves only as a conservative reference.`
      );
    }
  }

  return {
    status,
    statusLabel,
    candidate,
    minimumFeasible,
    diameterDelta_m,
    interpretations,
  };
}

/**
 * Generate a solver-backed pipe diameter sensitivity sweep across a focused,
 * readable sub-window of the modeled diameter range so the operating point,
 * allowable constraint reference line, and minimum feasible diameter are
 * clearly resolved without extreme small-bore D⁻⁵ vertical squashing.
 */
export function generateDiameterSensitivitySeries(
  inputs: FluidMechanicsInputs,
  constraints: FluidDesignConstraints,
  evaluation?: FluidDesignEvaluation,
  pointCount = 34
): DiameterSensitivitySeriesResult {
  const evalObj =
    evaluation ??
    evaluateFluidDesignExperiment(inputs, calculateFluidMechanics(inputs), constraints);

  const bounds = evalObj.minimumFeasible.searchBounds;
  const activeRes = calculateFluidMechanics(inputs);

  if (!activeRes.isValid || inputs.flowRate_L_s <= 0) {
    return {
      points: [],
      domainMin_m: bounds.minDiameter_m,
      domainMax_m: bounds.maxDiameter_m,
      hasTransitionalPoints: false,
    };
  }

  const dMinFeasible = evalObj.minimumFeasible.minFeasibleDiameter_m;
  const activeD = inputs.diameter_m;

  // Choose an informative chart lower bound that always includes activeD and dMinFeasible
  // while avoiding extreme 10,000+ kPa small-bore spikes that flatten the limit line to zero.
  const targetMaxPlotDp = Math.max(
    constraints.maxFrictionalPressureLoss_kPa * 4.2,
    activeRes.frictionalPressureLoss_kPa * 1.45,
    10
  );

  const smallestAnchorD = Math.min(activeD, dMinFeasible ?? activeD);
  let domainMin_m = Math.max(bounds.minDiameter_m, smallestAnchorD * 0.65);

  // Pull domainMin_m upward only if it stays below smallestAnchorD * 0.92 and extreme D^-5 pressure dominates
  if (domainMin_m < smallestAnchorD * 0.92) {
    let probe = domainMin_m;
    for (let step = 0; step < 20; step++) {
      const probeRes = calculateFluidMechanics({ ...inputs, diameter_m: probe });
      if (probeRes.isValid && probeRes.frictionalPressureLoss_kPa <= targetMaxPlotDp) {
        break;
      }
      probe = probe + (smallestAnchorD * 0.92 - probe) * 0.35;
    }
    domainMin_m = Math.min(probe, smallestAnchorD * 0.92);
  }
  domainMin_m = Math.max(bounds.minDiameter_m, Math.min(domainMin_m, smallestAnchorD));

  // Choose upper bound: if infeasible, extend all the way to bounds.maxDiameter_m so user sees
  // the curve never crosses the allowable threshold within the modeled range.
  const largestAnchorD = Math.max(activeD, dMinFeasible ?? activeD);
  const domainMax_m =
    dMinFeasible === null
      ? bounds.maxDiameter_m
      : Math.min(bounds.maxDiameter_m, Math.max(largestAnchorD * 1.85, 0.18));

  const safeDomainMax = Math.max(domainMax_m, domainMin_m + 0.01);

  const gridSet = new Set<number>();
  for (let i = 0; i < pointCount; i++) {
    const frac = i / (pointCount - 1);
    const d = domainMin_m + (safeDomainMax - domainMin_m) * frac;
    gridSet.add(Number(d.toFixed(5)));
  }

  // Always inject exact activeD and exact dMinFeasible so chart markers sit directly on the curve
  if (activeD >= domainMin_m && activeD <= safeDomainMax) {
    gridSet.add(Number(activeD.toFixed(5)));
  }
  if (dMinFeasible !== null && dMinFeasible >= domainMin_m && dMinFeasible <= safeDomainMax) {
    gridSet.add(Number(dMinFeasible.toFixed(5)));
  }

  const sortedD = Array.from(gridSet).sort((a, b) => a - b);

  let hasTransitionalPoints = false;
  const points: DiameterSensitivityPoint[] = [];

  for (const d of sortedD) {
    const res = calculateFluidMechanics({ ...inputs, diameter_m: d });
    if (!res.isValid) continue;
    if (res.flowRegime === 'Transitional') {
      hasTransitionalPoints = true;
    }
    points.push({
      diameter_m: d,
      diameter_mm: Number((d * 1000).toFixed(1)),
      velocity_m_s: Number(res.velocity_m_s.toFixed(4)),
      reynoldsNumber: Number(res.reynoldsNumber.toFixed(1)),
      darcyFrictionFactor: Number(res.darcyFrictionFactor.toFixed(5)),
      majorHeadLoss_m: Number(res.majorHeadLoss_m.toFixed(4)),
      minorHeadLoss_m: Number(res.minorHeadLoss_m.toFixed(4)),
      frictionalPressureLoss_kPa: Number(res.frictionalPressureLoss_kPa.toFixed(3)),
      requiredPumpHead_m: Number(res.requiredPumpHead_m.toFixed(3)),
      shaftPower_kW: Number(res.shaftPower_kW.toFixed(4)),
      regime: res.flowRegime,
    });
  }

  return {
    points,
    domainMin_m: Number(domainMin_m.toFixed(4)),
    domainMax_m: Number(safeDomainMax.toFixed(4)),
    hasTransitionalPoints,
  };
}

function classifyScenarioRow(
  inputs: FluidMechanicsInputs,
  results: FluidMechanicsResults,
  constraints: FluidDesignConstraints
): { status: ScenarioConstraintBadgeStatus; statusLabel: string; meetsAll: boolean } {
  const check = evaluateFluidDesignCandidate(inputs, results, constraints);
  if (!check.isApplicable) {
    return {
      status: 'inapplicable',
      statusLabel: check.inapplicableReason === 'zero_flow' ? 'Zero Flow' : 'Inapplicable',
      meetsAll: false,
    };
  }
  if (check.meetsAllConstraints) {
    return { status: 'meets_all', statusLabel: 'Meets Limits', meetsAll: true };
  }
  if (!check.pressureLossPass && !check.velocityPass) {
    return { status: 'exceeds_multiple', statusLabel: 'Exceeds ΔP & v', meetsAll: false };
  }
  if (!check.pressureLossPass) {
    return { status: 'exceeds_pressure', statusLabel: 'Exceeds ΔP', meetsAll: false };
  }
  return { status: 'exceeds_velocity', statusLabel: 'Exceeds v', meetsAll: false };
}

/**
 * Evaluate all saved scenarios plus the Current Live Run against the CURRENTLY ACTIVE
 * design constraints, returning per-row statuses and compact trade-off comparisons.
 */
export function evaluateFluidScenarioComparisons(
  savedScenarios: FluidScenarioInputSummary[],
  liveInputs: FluidMechanicsInputs,
  liveResults: FluidMechanicsResults,
  constraints: FluidDesignConstraints
): FluidScenarioComparisonSummary {
  const rows: EvaluatedFluidScenarioRow[] = savedScenarios.map((scenario) => {
    const solved = calculateFluidMechanics(scenario.inputs);
    const badge = classifyScenarioRow(scenario.inputs, solved, constraints);
    return {
      id: scenario.id,
      label: scenario.label,
      isLive: false,
      inputs: scenario.inputs,
      velocity_m_s: solved.isValid ? solved.velocity_m_s : scenario.velocity_m_s,
      reynoldsNumber: solved.isValid ? solved.reynoldsNumber : scenario.reynoldsNumber,
      flowRegime: solved.isValid ? solved.flowRegime : scenario.flowRegime,
      darcyFrictionFactor: solved.isValid
        ? solved.darcyFrictionFactor
        : scenario.darcyFrictionFactor,
      frictionalPressureLoss_kPa: solved.isValid
        ? solved.frictionalPressureLoss_kPa
        : scenario.frictionalPressureLoss_kPa,
      requiredPumpHead_m: solved.isValid
        ? solved.requiredPumpHead_m
        : scenario.requiredPumpHead_m,
      shaftPower_kW: solved.isValid ? solved.shaftPower_kW : scenario.shaftPower_kW,
      status: badge.status,
      statusLabel: badge.statusLabel,
      meetsAllConstraints: badge.meetsAll,
    };
  });

  if (liveResults.isValid) {
    const liveBadge = classifyScenarioRow(liveInputs, liveResults, constraints);
    rows.push({
      id: 'current-live-run',
      label: 'Current Live Run',
      isLive: true,
      inputs: liveInputs,
      velocity_m_s: liveResults.velocity_m_s,
      reynoldsNumber: liveResults.reynoldsNumber,
      flowRegime: liveResults.flowRegime,
      darcyFrictionFactor: liveResults.darcyFrictionFactor,
      frictionalPressureLoss_kPa: liveResults.frictionalPressureLoss_kPa,
      requiredPumpHead_m: liveResults.requiredPumpHead_m,
      shaftPower_kW: liveResults.shaftPower_kW,
      status: liveBadge.status,
      statusLabel: liveBadge.statusLabel,
      meetsAllConstraints: liveBadge.meetsAll,
    });
  }

  const passingRows = rows.filter((r) => r.meetsAllConstraints);
  const flowingRows = rows.filter((r) => r.status !== 'inapplicable');

  const smallestPassingDiameterRow =
    passingRows.length > 0
      ? passingRows.reduce((best, cur) =>
          cur.inputs.diameter_m < best.inputs.diameter_m ? cur : best
        )
      : null;

  const lowestPowerPassingRow =
    passingRows.length > 0
      ? passingRows.reduce((best, cur) =>
          cur.shaftPower_kW < best.shaftPower_kW ? cur : best
        )
      : null;

  const lowestPowerOverallRow =
    flowingRows.length > 0
      ? flowingRows.reduce((best, cur) =>
          cur.shaftPower_kW < best.shaftPower_kW ? cur : best
        )
      : null;

  return {
    rows,
    totalCompared: rows.length,
    passingCount: passingRows.length,
    smallestPassingDiameterRow,
    lowestPowerPassingRow,
    lowestPowerOverallRow,
  };
}
