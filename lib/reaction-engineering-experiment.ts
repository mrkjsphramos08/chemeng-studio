import {
  ReactionEngineeringInputs,
  ReactionEngineeringResults,
} from './reaction-engineering';

export interface ReactionDesignConstraints {
  maxReactorVolume_m3: number;
  maxBatchTime_s: number;
}

export const DEFAULT_REACTION_CONSTRAINTS: ReactionDesignConstraints = {
  maxReactorVolume_m3: 2.5,
  maxBatchTime_s: 120,
};

export type ReactionDesignStatus =
  | 'meets_all'
  | 'below_conversion_target'
  | 'exceeds_budget'
  | 'fails_both'
  | 'unachievable_target'
  | 'invalid_inputs';

export interface ReactionDesignEvaluation {
  status: ReactionDesignStatus;
  statusLabel: string;
  inputsAndConstraintsValid: boolean;
  conversionCheck: {
    pass: boolean | null;
    actual_pct: number | null;
    target_pct: number;
    margin_pct: number | null;
  };
  budgetCheck: {
    pass: boolean | null;
    metricLabel: string;
    actualValue: number | null;
    limitValue: number;
    unit: 'm³' | 's';
    margin: number | null;
    requiredForTarget: number | null;
    targetFitsBudget: boolean | null;
  };
  cstrToPfrVolumeRatio: number | null;
  pfrWouldFitBudget: boolean | null;
  interpretations: string[];
}

export function evaluateReactionDesign(
  inputs: ReactionEngineeringInputs,
  results: ReactionEngineeringResults,
  constraints: ReactionDesignConstraints
): ReactionDesignEvaluation {
  const isBatch = inputs.reactorType === 'batch';
  const constraintsValid =
    Number.isFinite(constraints.maxReactorVolume_m3) &&
    constraints.maxReactorVolume_m3 > 0 &&
    Number.isFinite(constraints.maxBatchTime_s) &&
    constraints.maxBatchTime_s > 0;

  if (!results.isValid || !constraintsValid) {
    return {
      status: 'invalid_inputs',
      statusLabel: 'Invalid Inputs',
      inputsAndConstraintsValid: false,
      conversionCheck: {
        pass: null,
        actual_pct: null,
        target_pct: inputs.targetConversion_pct,
        margin_pct: null,
      },
      budgetCheck: {
        pass: null,
        metricLabel: isBatch ? 'Batch Time t' : 'Reactor Volume V',
        actualValue: null,
        limitValue: isBatch ? constraints.maxBatchTime_s : constraints.maxReactorVolume_m3,
        unit: isBatch ? 's' : 'm³',
        margin: null,
        requiredForTarget: null,
        targetFitsBudget: null,
      },
      cstrToPfrVolumeRatio: null,
      pfrWouldFitBudget: null,
      interpretations: [
        'Resolve kinetic, operating, or design-limit validation errors to evaluate reactor feasibility.',
      ],
    };
  }

  const active = results.activeReactor;
  const targetDesign = results.targetDesign;
  const targetPct = inputs.targetConversion_pct;
  const actualPct = active.conversion_pct;
  const convMargin = actualPct - targetPct;
  const convPass = targetDesign.isTargetAchievable && actualPct >= targetPct - 1e-6;

  const actualBudgetVal = isBatch ? inputs.batchTime_s : inputs.reactorVolume_m3;
  const limitBudgetVal = isBatch ? constraints.maxBatchTime_s : constraints.maxReactorVolume_m3;
  const budgetMargin = limitBudgetVal - actualBudgetVal;
  const budgetPass = actualBudgetVal <= limitBudgetVal + 1e-9;

  const requiredForTarget = isBatch
    ? targetDesign.requiredBatchTime_s
    : inputs.reactorType === 'cstr'
      ? targetDesign.requiredVolumeCSTR_m3
      : targetDesign.requiredVolumePFR_m3;

  const targetFitsBudget =
    targetDesign.isTargetAchievable && requiredForTarget !== null
      ? requiredForTarget <= limitBudgetVal + 1e-9
      : false;

  const pfrWouldFitBudget =
    !isBatch && targetDesign.requiredVolumePFR_m3 !== null
      ? targetDesign.requiredVolumePFR_m3 <= constraints.maxReactorVolume_m3 + 1e-9
      : null;

  let status: ReactionDesignStatus;
  let statusLabel: string;
  if (!targetDesign.isTargetAchievable) {
    status = 'unachievable_target';
    statusLabel = 'Target Unachievable';
  } else if (convPass && budgetPass) {
    status = 'meets_all';
    statusLabel = 'Meets Design Spec';
  } else if (!convPass && !budgetPass) {
    status = 'fails_both';
    statusLabel = 'Fails Both Limits';
  } else if (!convPass) {
    status = 'below_conversion_target';
    statusLabel = 'Below Target X';
  } else {
    status = 'exceeds_budget';
    statusLabel = isBatch ? 'Exceeds Time Limit' : 'Exceeds Volume Limit';
  }

  const interpretations: string[] = [];

  if (!targetDesign.isTargetAchievable) {
    interpretations.push(
      targetDesign.unachievableReason ??
        'Target conversion cannot be reached in finite time or reactor volume under first-order kinetics.'
    );
  } else if (status === 'meets_all') {
    interpretations.push(
      `${active.label} achieves X = ${actualPct.toFixed(1)}% (target ≥ ${targetPct.toFixed(0)}%) within the ${isBatch ? `${limitBudgetVal.toFixed(0)} s batch time` : `${limitBudgetVal.toFixed(2)} m³ volume`} budget.`
    );
  } else if (!convPass && requiredForTarget !== null) {
    interpretations.push(
      `Current conversion (${actualPct.toFixed(1)}%) falls ${Math.abs(convMargin).toFixed(1)} percentage points short of ${targetPct.toFixed(0)}%; reaching target requires ${isBatch ? `t_req = ${requiredForTarget.toFixed(1)} s` : `V_req = ${requiredForTarget.toFixed(2)} m³`}.`
    );
  } else if (!budgetPass) {
    interpretations.push(
      `Conversion target is met, but ${isBatch ? `batch hold (${actualBudgetVal.toFixed(1)} s)` : `reactor volume (${actualBudgetVal.toFixed(2)} m³)`} exceeds the ${isBatch ? `${limitBudgetVal.toFixed(1)} s` : `${limitBudgetVal.toFixed(2)} m³`} ceiling by ${Math.abs(budgetMargin).toFixed(2)} ${isBatch ? 's' : 'm³'}.`
    );
  }

  if (
    !isBatch &&
    targetDesign.isTargetAchievable &&
    targetDesign.requiredVolumeCSTR_m3 !== null &&
    targetDesign.requiredVolumePFR_m3 !== null &&
    targetDesign.cstrToPfrVolumeRatio !== null
  ) {
    if (inputs.reactorType === 'cstr' && !targetFitsBudget && pfrWouldFitBudget) {
      interpretations.push(
        `Backmixing penalty: CSTR needs ${targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³ (${targetDesign.cstrToPfrVolumeRatio.toFixed(2)}× PFR), which exceeds ${constraints.maxReactorVolume_m3.toFixed(2)} m³ — switching to an Ideal PFR (${targetDesign.requiredVolumePFR_m3.toFixed(2)} m³) satisfies the volume budget.`
      );
    } else {
      interpretations.push(
        `At X_target = ${targetPct.toFixed(0)}%, an Ideal CSTR requires ${targetDesign.cstrToPfrVolumeRatio.toFixed(2)}× the volume of an Ideal PFR (${targetDesign.requiredVolumeCSTR_m3.toFixed(2)} m³ vs. ${targetDesign.requiredVolumePFR_m3.toFixed(2)} m³).`
      );
    }
  } else if (isBatch && targetDesign.isTargetAchievable && targetDesign.requiredBatchTime_s !== null) {
    interpretations.push(
      `Active batch hold t_req = ${targetDesign.requiredBatchTime_s.toFixed(1)} s ${targetFitsBudget ? 'fits within' : 'exceeds'} the ${constraints.maxBatchTime_s.toFixed(0)} s limit (excludes fill, empty, and cleaning turnaround).`
    );
  }

  return {
    status,
    statusLabel,
    inputsAndConstraintsValid: true,
    conversionCheck: {
      pass: convPass,
      actual_pct: actualPct,
      target_pct: targetPct,
      margin_pct: convMargin,
    },
    budgetCheck: {
      pass: budgetPass,
      metricLabel: isBatch ? 'Batch Time t' : 'Reactor Volume V',
      actualValue: actualBudgetVal,
      limitValue: limitBudgetVal,
      unit: isBatch ? 's' : 'm³',
      margin: budgetMargin,
      requiredForTarget,
      targetFitsBudget,
    },
    cstrToPfrVolumeRatio: targetDesign.cstrToPfrVolumeRatio,
    pfrWouldFitBudget,
    interpretations,
  };
}
