import {
  BinaryVLEResults,
  PureFluidPVTResults,
} from './thermodynamics';

export interface PVTDesignConstraints {
  maxIdealDeviation_pct: number;
  maxOperatingPressure_bar: number;
}

export const DEFAULT_PVT_CONSTRAINTS: PVTDesignConstraints = {
  maxIdealDeviation_pct: 5.0,
  maxOperatingPressure_bar: 100.0,
};

export type PVTDesignStatus =
  | 'meets_all'
  | 'eos_required'
  | 'exceeds_pressure'
  | 'fails_both'
  | 'invalid_inputs';

export interface PVTDesignEvaluation {
  status: PVTDesignStatus;
  statusLabel: string;
  inputsAndConstraintsValid: boolean;
  idealGasCheck: {
    pass: boolean | null;
    absDeviation_pct: number | null;
    limit_pct: number;
  };
  pressureCheck: {
    pass: boolean | null;
    actual_bar: number | null;
    limit_bar: number;
  };
  interpretations: string[];
}

export function evaluatePVTDesign(
  results: PureFluidPVTResults,
  constraints: PVTDesignConstraints
): PVTDesignEvaluation {
  const constraintsValid =
    Number.isFinite(constraints.maxIdealDeviation_pct) &&
    constraints.maxIdealDeviation_pct > 0 &&
    Number.isFinite(constraints.maxOperatingPressure_bar) &&
    constraints.maxOperatingPressure_bar > 0;

  if (!results.isValid || !constraintsValid) {
    return {
      status: 'invalid_inputs',
      statusLabel: 'Invalid Inputs',
      inputsAndConstraintsValid: false,
      idealGasCheck: {
        pass: null,
        absDeviation_pct: null,
        limit_pct: constraints.maxIdealDeviation_pct,
      },
      pressureCheck: {
        pass: null,
        actual_bar: null,
        limit_bar: constraints.maxOperatingPressure_bar,
      },
      interpretations: [
        'Resolve thermodynamic state or design-limit validation errors to evaluate ideal-gas validity.',
      ],
    };
  }

  const absDev = Math.abs(results.volumeDeviationPercent);
  const idealPass = absDev <= constraints.maxIdealDeviation_pct + 1e-6;
  const pressurePass = results.pressure_bar <= constraints.maxOperatingPressure_bar + 1e-6;

  let status: PVTDesignStatus;
  let statusLabel: string;
  if (idealPass && pressurePass) {
    status = 'meets_all';
    statusLabel = 'Ideal Gas Valid';
  } else if (!idealPass && !pressurePass) {
    status = 'fails_both';
    statusLabel = 'EOS & Rating Alert';
  } else if (!idealPass) {
    status = 'eos_required';
    statusLabel = 'Real-Gas EOS Req.';
  } else {
    status = 'exceeds_pressure';
    statusLabel = 'Exceeds P Rating';
  }

  const interpretations: string[] = [];

  if (idealPass) {
    interpretations.push(
      `Ideal-gas volumetric error is ${absDev.toFixed(2)}% (≤ ${constraints.maxIdealDeviation_pct.toFixed(1)}% tolerance) at Z = ${results.compressibilityFactor_Z.toFixed(4)}; PV = nRT is adequate for preliminary sizing.`
    );
  } else {
    const signNote =
      results.volumeDeviationPercent < 0
        ? 'attractive cohesion (Z < 1) compresses the fluid below ideal volume'
        : 'molecular covolume repulsion (Z > 1) expands the fluid above ideal volume';
    interpretations.push(
      `Ideal-gas law introduces a ${results.volumeDeviationPercent >= 0 ? '+' : ''}${results.volumeDeviationPercent.toFixed(2)}% volume error (exceeds ±${constraints.maxIdealDeviation_pct.toFixed(1)}%): ${signNote}, so Peng–Robinson EOS is required.`
    );
  }

  if (!pressurePass) {
    interpretations.push(
      `Operating pressure (${results.pressure_bar.toFixed(1)} bar) exceeds the ${constraints.maxOperatingPressure_bar.toFixed(1)} bar vessel rating by ${(results.pressure_bar - constraints.maxOperatingPressure_bar).toFixed(1)} bar.`
    );
  } else if (results.rootDiagnosis.hasMultipleValidRoots) {
    interpretations.push(
      `Subcritical 3-root state (T_r = ${results.reducedTemperature_Tr.toFixed(3)} < 1): vapor-like Z = ${results.rootDiagnosis.vaporLikeRoot_Z.toFixed(4)} and liquid-like Z = ${results.rootDiagnosis.liquidLikeRoot_Z?.toFixed(4) ?? '—'} coexist.`
    );
  } else {
    interpretations.push(
      `Operating pressure (${results.pressure_bar.toFixed(1)} bar, P_r = ${results.reducedPressure_Pr.toFixed(2)}) sits within the ${constraints.maxOperatingPressure_bar.toFixed(0)} bar rating in the ${results.regime} regime.`
    );
  }

  return {
    status,
    statusLabel,
    inputsAndConstraintsValid: true,
    idealGasCheck: {
      pass: idealPass,
      absDeviation_pct: absDev,
      limit_pct: constraints.maxIdealDeviation_pct,
    },
    pressureCheck: {
      pass: pressurePass,
      actual_bar: results.pressure_bar,
      limit_bar: constraints.maxOperatingPressure_bar,
    },
    interpretations,
  };
}

export interface VLEDesignConstraints {
  targetVaporPurity_yA: number;
  minFlashVaporFraction_betaV: number;
}

export const DEFAULT_VLE_CONSTRAINTS: VLEDesignConstraints = {
  targetVaporPurity_yA: 0.7,
  minFlashVaporFraction_betaV: 0.2,
};

export type VLEDesignStatus =
  | 'meets_all'
  | 'below_purity_target'
  | 'outside_flash_window'
  | 'fails_both'
  | 'invalid_inputs';

export interface VLEDesignEvaluation {
  status: VLEDesignStatus;
  statusLabel: string;
  inputsAndConstraintsValid: boolean;
  purityCheck: {
    pass: boolean | null;
    actual_yA: number | null;
    target_yA: number;
  };
  flashCheck: {
    pass: boolean | null;
    isTwoPhase: boolean;
    actual_betaV: number | null;
    min_betaV: number;
  };
  interpretations: string[];
}

// Coincident endpoints make the lever rule 0/0. The solver's numeric
// placeholder is not a phase amount and cannot certify a recovery target.
export function phaseSplit(r:BinaryVLEResults) {
  const x=r.tieLineLiquid_xA, y=r.tieLineVapor_yA;
  if(x!==null && y!==null && Math.abs(y-x)<=1e-9) return null;
  return r.vaporMoleFraction_betaV;
}

export function evaluateVLEDesign(
  results: BinaryVLEResults,
  constraints: VLEDesignConstraints
): VLEDesignEvaluation {
  const constraintsValid =
    Number.isFinite(constraints.targetVaporPurity_yA) &&
    constraints.targetVaporPurity_yA >= 0 &&
    constraints.targetVaporPurity_yA <= 1 &&
    Number.isFinite(constraints.minFlashVaporFraction_betaV) &&
    constraints.minFlashVaporFraction_betaV >= 0 &&
    constraints.minFlashVaporFraction_betaV <= 1;

  if (!results.isValid || !constraintsValid) {
    return {
      status: 'invalid_inputs',
      statusLabel: 'Invalid Inputs',
      inputsAndConstraintsValid: false,
      purityCheck: {
        pass: null,
        actual_yA: null,
        target_yA: constraints.targetVaporPurity_yA,
      },
      flashCheck: {
        pass: null,
        isTwoPhase: false,
        actual_betaV: null,
        min_betaV: constraints.minFlashVaporFraction_betaV,
      },
      interpretations: [
        'Resolve binary VLE input or design-limit validation errors to evaluate flash separation.',
      ],
    };
  }

  const isTwoPhase =
    results.phaseStateAtSystemPressure === 'Two-Phase Vapor–Liquid Equilibrium';
  const activeVaporYA =
    isTwoPhase && results.tieLineVapor_yA !== null
      ? results.tieLineVapor_yA
      : results.equilibriumVapor_yA;

  if (phaseSplit(results) === null) {
    return {
      status: 'outside_flash_window',
      statusLabel: 'Split indeterminate',
      inputsAndConstraintsValid: true,
      purityCheck: {pass:null, actual_yA:activeVaporYA, target_yA:constraints.targetVaporPurity_yA},
      flashCheck: {pass:null, isTwoPhase, actual_betaV:null, min_betaV:constraints.minFlashVaporFraction_betaV},
      interpretations:['Coincident equilibrium compositions leave the vapor fraction undetermined. The flash recovery target cannot be assessed.'],
    };
  }

  const purityPass = activeVaporYA >= constraints.targetVaporPurity_yA - 1e-6;
  const flashPass =
    isTwoPhase && results.vaporMoleFraction_betaV >= constraints.minFlashVaporFraction_betaV - 1e-6;

  let status: VLEDesignStatus;
  let statusLabel: string;
  if (purityPass && flashPass) {
    status = 'meets_all';
    statusLabel = 'Meets Flash Spec';
  } else if (!purityPass && !flashPass) {
    status = 'fails_both';
    statusLabel = 'Fails Both Specs';
  } else if (!purityPass) {
    status = 'below_purity_target';
    statusLabel = 'Below y_A Target';
  } else {
    status = 'outside_flash_window';
    statusLabel = isTwoPhase ? 'Low Vapor Split' : 'Single-Phase State';
  }

  const interpretations: string[] = [];

  if (isTwoPhase && results.tieLineLiquid_xA !== null && results.tieLineVapor_yA !== null) {
    interpretations.push(
      `Two-phase flash at P_sys = ${results.systemPressure_kPa.toFixed(1)} kPa yields V/F = ${(results.vaporMoleFraction_betaV * 100).toFixed(1)}% vapor at y_A = ${results.tieLineVapor_yA.toFixed(3)} in equilibrium with liquid x_A = ${results.tieLineLiquid_xA.toFixed(3)}.`
    );
  } else {
    interpretations.push(
      `Cell is currently ${results.phaseStateAtSystemPressure}; adjust P_sys into the two-phase envelope [${results.dewPressureAtComposition_kPa.toFixed(1)}, ${results.bubblePressure_kPa.toFixed(1)}] kPa to establish a flash tie-line.`
    );
  }

  if (!purityPass) {
    interpretations.push(
      `Vapor purity y_A = ${activeVaporYA.toFixed(3)} is below target ${constraints.targetVaporPurity_yA.toFixed(2)} (α_AB = ${results.relativeVolatility_alphaAB.toFixed(2)}); raise volatility contrast α_AB, enrich feed x_A, or increase P_sys closer to P_bubble.`
    );
  } else if (status === 'meets_all') {
    interpretations.push(
      `Single-stage equilibrium satisfies both vapor purity (y_A = ${activeVaporYA.toFixed(3)} ≥ ${constraints.targetVaporPurity_yA.toFixed(2)}) and minimum flash recovery (V/F = ${(results.vaporMoleFraction_betaV * 100).toFixed(1)}% ≥ ${(constraints.minFlashVaporFraction_betaV * 100).toFixed(0)}%).`
    );
  } else {
    interpretations.push(
      `Vapor purity meets target (y_A = ${activeVaporYA.toFixed(3)}), but vapor recovery V/F = ${(results.vaporMoleFraction_betaV * 100).toFixed(1)}% is below the ${(constraints.minFlashVaporFraction_betaV * 100).toFixed(0)}% flash minimum.`
    );
  }

  return {
    status,
    statusLabel,
    inputsAndConstraintsValid: true,
    purityCheck: {
      pass: purityPass,
      actual_yA: activeVaporYA,
      target_yA: constraints.targetVaporPurity_yA,
    },
    flashCheck: {
      pass: flashPass,
      isTwoPhase,
      actual_betaV: results.vaporMoleFraction_betaV,
      min_betaV: constraints.minFlashVaporFraction_betaV,
    },
    interpretations,
  };
}
