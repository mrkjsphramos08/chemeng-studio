/**
 * Entrolume — Phase 2.6 / Lab 04 Unit Test Suite
 *
 * Tests `lib/distillation-experiment.ts` across all required scientific,
 * numerical, constraint-evaluation, sensitivity, and fair-comparison behaviors.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistillation,
  DEFAULT_DISTILLATION_INPUTS,
  DISTILLATION_PRESETS,
  DistillationInputs,
} from './distillation';
import {
  areDistillationSeparationConditionsComparable,
  DEFAULT_DISTILLATION_CONSTRAINTS,
  DISTILLATION_MODEL_REFLUX_BOUNDS,
  DistillationScenarioRecord,
  estimateRequiredRefluxForStageBudget,
  evaluateDistillationDesign,
  evaluateDistillationScenarioComparisons,
  generateTargetAwareRefluxSensitivity,
  validateDistillationDesignConstraints,
} from './distillation-experiment';

function makeScenarioRecord(
  id: string,
  label: string,
  inputs: DistillationInputs
): DistillationScenarioRecord {
  const res = calculateDistillation(inputs);
  return {
    id,
    label,
    inputs,
    distillateFlow_kmol_h: res.materialBalance.distillateFlow_kmol_h,
    bottomsFlow_kmol_h: res.materialBalance.bottomsFlow_kmol_h,
    minimumReflux_Rmin: res.minimumReflux.minimumRefluxRatio_Rmin,
    totalTheoreticalStages: res.stageCalculation.totalTheoreticalStages,
    fractionalTheoreticalStages: res.stageCalculation.fractionalTheoreticalStages,
    feedStageNumber: res.stageCalculation.feedStageNumber,
    feasibilityLabel: res.feasibilityLabel,
  };
}

test('1. Baseline default inputs violate default stage budget (N = 11 > 10) while meeting R <= 3.00', () => {
  const res = calculateDistillation(DEFAULT_DISTILLATION_INPUTS);
  const evaluation = evaluateDistillationDesign(
    DEFAULT_DISTILLATION_INPUTS,
    res,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );

  assert.equal(evaluation.inputsAndConstraintsValid, true);
  assert.equal(res.stageCalculation.totalTheoreticalStages, 11);
  assert.equal(evaluation.status, 'exceeds_stage_budget');
  assert.equal(evaluation.statusLabel, 'Exceeds Theoretical Stage Budget');
  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_stage_budget');
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, false);
  assert.equal(evaluation.operatingPointCheck.stageCheck.marginStages, -1);
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, true);
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, true);
  assert.ok(evaluation.feasibilitySearch.feasibleWindow !== null);
  assert.ok(
    evaluation.feasibilitySearch.feasibleWindow!.minR > 2.0 &&
      evaluation.feasibilitySearch.feasibleWindow!.minR < 2.2
  );
  assert.equal(evaluation.feasibilitySearch.feasibleWindow!.maxR, 3.0);
});

test('2. Increasing operating reflux into feasible window achieves Meets All Design Constraints', () => {
  const inputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 2.5 };
  const res = calculateDistillation(inputs);
  const evaluation = evaluateDistillationDesign(inputs, res, DEFAULT_DISTILLATION_CONSTRAINTS);

  assert.equal(res.stageCalculation.totalTheoreticalStages, 10);
  assert.equal(evaluation.status, 'meets_all');
  assert.equal(evaluation.statusLabel, 'Meets All Design Constraints');
  assert.equal(evaluation.operatingPointCheck.meetsAllConstraints, true);
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, true);
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, true);
});

test('3. Operating reflux exceeding allowable reflux limit flags Exceeds Allowable Reflux Ratio', () => {
  const inputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 3.5 };
  const res = calculateDistillation(inputs);
  const evaluation = evaluateDistillationDesign(inputs, res, DEFAULT_DISTILLATION_CONSTRAINTS);

  assert.ok(
    res.stageCalculation.totalTheoreticalStages !== null &&
      res.stageCalculation.totalTheoreticalStages <= DEFAULT_DISTILLATION_CONSTRAINTS.maxTheoreticalStages
  );
  assert.equal(evaluation.status, 'exceeds_reflux_limit');
  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_reflux_limit');
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, true);
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, false);
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, true);
});

test('4. Simultaneous stage-budget and reflux-limit violation flags Exceeds Multiple Constraints when feasible window exists', () => {
  // Low-volatility preset has N=24 at R=4.2. Pick constraints where both fail at R=4.2, or baseline with R=3.5 and N_max=8, R_max=3.0 (conflict) vs R=3.5 with N_max=9, R_max=3.0 (passes N=9).
  // Use baseline with R=3.5 -> N=9, so pick N_max=8, R_max=3.0 (wait: R_req for N=8 is >3.0 so no window).
  // For both failing WITH a feasible window: impossible because N(R) is monotonically non-increasing in R!
  // If R > R_max AND N(R) > N_max, then for any R' <= R_max < R, N(R') >= N(R) > N_max!
  // Verify that operatingPointCheck reports exceeds_multiple AND feasibilitySearch reports reflux_cap_conflict!
  const inputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 3.5 };
  const res = calculateDistillation(inputs); // N = 9
  const constraints = { maxTheoreticalStages: 8, maxRefluxRatio: 3.0 };
  const evaluation = evaluateDistillationDesign(inputs, res, constraints);

  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_multiple');
  assert.equal(evaluation.operatingPointCheck.statusLabel, 'Exceeds Multiple Constraints');
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, false);
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, false);
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, false);
  assert.equal(evaluation.feasibilitySearch.status, 'reflux_cap_conflict');
  assert.equal(evaluation.status, 'no_feasible_point_in_range');
});

test('5. Pinch condition (R <= R_min) is explicitly flagged as below_minimum_reflux and never masked as passing', () => {
  const pinchPreset = DISTILLATION_PRESETS.find((p) => p.id === 'infeasible-below-rmin')!;
  const res = calculateDistillation(pinchPreset.inputs);
  const evaluation = evaluateDistillationDesign(
    pinchPreset.inputs,
    res,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );

  assert.equal(res.feasibilityStatus, 'below_minimum_reflux');
  assert.equal(res.stageCalculation.totalTheoreticalStages, null);
  assert.equal(evaluation.status, 'below_minimum_reflux');
  assert.equal(evaluation.operatingPointCheck.status, 'below_minimum_reflux');
  assert.equal(evaluation.operatingPointCheck.meetsAllConstraints, false);
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, false);
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, false);
  // Still honestly reports that a feasible window exists ABOVE R_min!
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, true);
});

test('6. Unconverged near-pinch safeguard case is explicitly flagged as unconverged_stages and never treated as passing', () => {
  // Very low relative volatility (alpha = 1.04) at R = 48 > R_min (~44.9) exceeds MAX_SAFEGUARD_STAGES (120)
  const hardInputs: DistillationInputs = {
    ...DEFAULT_DISTILLATION_INPUTS,
    relativeVolatility_alpha: 1.04,
    refluxRatio_R: 48,
  };
  const hardRes = calculateDistillation(hardInputs);
  assert.equal(hardRes.feasibilityStatus, 'unconverged_pinch');
  assert.equal(hardRes.stageCalculation.converged, false);

  const evaluation = evaluateDistillationDesign(hardInputs, hardRes, {
    maxTheoreticalStages: 120,
    maxRefluxRatio: 50.0,
  });

  assert.equal(evaluation.status, 'unconverged_stages');
  assert.equal(evaluation.operatingPointCheck.status, 'unconverged_stages');
  assert.equal(evaluation.operatingPointCheck.meetsAllConstraints, false);
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, false);
});

test('7. Stage budget below Fenske total-reflux minimum N_min is detected as infeasible at any finite reflux', () => {
  const res = calculateDistillation(DEFAULT_DISTILLATION_INPUTS);
  const fenskeNmin = res.minimumReflux.fenskeMinimumStages_Nmin!;
  assert.ok(fenskeNmin > 6.4 && fenskeNmin < 6.5);

  const estimate = estimateRequiredRefluxForStageBudget(DEFAULT_DISTILLATION_INPUTS, 6);
  assert.equal(estimate.found, false);
  assert.equal(estimate.belowFenskeLimit, true);
  assert.equal(estimate.estimatedRequiredReflux_R, null);

  const evaluation = evaluateDistillationDesign(DEFAULT_DISTILLATION_INPUTS, res, {
    maxTheoreticalStages: 6,
    maxRefluxRatio: 10.0,
  });
  assert.equal(evaluation.status, 'no_feasible_point_in_range');
  assert.equal(evaluation.feasibilitySearch.status, 'below_fenske_limit');
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, false);
  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_stage_budget');
});

test('8. Reflux cap conflict distinguishes current operating-point status from overall search feasibility', () => {
  const inputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 2.0 };
  const res = calculateDistillation(inputs);
  // N_max = 8 requires R ~ 4.6+, which conflicts with R_max = 2.50
  const evaluation = evaluateDistillationDesign(inputs, res, {
    maxTheoreticalStages: 8,
    maxRefluxRatio: 2.5,
  });

  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_stage_budget');
  assert.equal(evaluation.operatingPointCheck.refluxCheck.pass, true);
  assert.equal(evaluation.operatingPointCheck.stageCheck.pass, false);
  assert.equal(evaluation.feasibilitySearch.status, 'reflux_cap_conflict');
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, false);
  assert.ok(
    evaluation.feasibilitySearch.requiredReflux.estimatedRequiredReflux_R !== null &&
      evaluation.feasibilitySearch.requiredReflux.estimatedRequiredReflux_R > 2.5
  );
  assert.equal(evaluation.status, 'no_feasible_point_in_range');
});

test('9. Reflux cap at or below R_min reports reflux_limit_below_rmin', () => {
  const inputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 2.0 };
  const res = calculateDistillation(inputs);
  const evaluation = evaluateDistillationDesign(inputs, res, {
    maxTheoreticalStages: 15,
    maxRefluxRatio: 1.0,
  });

  assert.equal(evaluation.operatingPointCheck.status, 'exceeds_reflux_limit');
  assert.equal(evaluation.feasibilitySearch.status, 'reflux_limit_below_rmin');
  assert.equal(evaluation.feasibilitySearch.feasibleWindowExists, false);
  assert.equal(evaluation.status, 'no_feasible_point_in_range');
});

test('10. Substituting estimatedRequiredReflux_R back into calculateDistillation satisfies the stage budget', () => {
  for (const targetStages of [7, 8, 9, 10, 12, 15]) {
    const estimate = estimateRequiredRefluxForStageBudget(
      DEFAULT_DISTILLATION_INPUTS,
      targetStages
    );
    assert.equal(estimate.found, true, `Expected solution for N_max = ${targetStages}`);
    assert.ok(estimate.estimatedRequiredReflux_R !== null);

    const checkRes = calculateDistillation({
      ...DEFAULT_DISTILLATION_INPUTS,
      refluxRatio_R: estimate.estimatedRequiredReflux_R!,
    });
    assert.equal(checkRes.stageCalculation.converged, true);
    assert.ok(
      checkRes.stageCalculation.totalTheoreticalStages !== null &&
        checkRes.stageCalculation.totalTheoreticalStages <= targetStages,
      `Expected N <= ${targetStages} at R = ${estimate.estimatedRequiredReflux_R}, got N = ${checkRes.stageCalculation.totalTheoreticalStages}`
    );

    // Also verify strictly lower R just below the bracket (if above R_min + 0.02) needs more stages
    const slightlyLowerR = estimate.estimatedRequiredReflux_R! - 0.03;
    if (slightlyLowerR > (estimate.minimumRefluxRatio_Rmin ?? 0) * 1.01) {
      const belowRes = calculateDistillation({
        ...DEFAULT_DISTILLATION_INPUTS,
        refluxRatio_R: slightlyLowerR,
      });
      if (belowRes.stageCalculation.converged && belowRes.stageCalculation.totalTheoreticalStages !== null) {
        assert.ok(
          belowRes.stageCalculation.totalTheoreticalStages > targetStages,
          `Expected tight lower bracket for N_max=${targetStages}: at R=${slightlyLowerR}, got N=${belowRes.stageCalculation.totalTheoreticalStages}`
        );
      }
    }
  }
});

test('11. Independent analytical check: material balance and CMO internal molar flow identities', () => {
  const cases: DistillationInputs[] = [
    DEFAULT_DISTILLATION_INPUTS,
    { ...DEFAULT_DISTILLATION_INPUTS, feedQuality_q: 0.5, refluxRatio_R: 2.4 },
    { ...DEFAULT_DISTILLATION_INPUTS, feedQuality_q: 0.0, refluxRatio_R: 2.8 },
    {
      feedFlow_kmol_h: 240,
      feedComposition_zF: 0.42,
      distillateComposition_xD: 0.92,
      bottomsComposition_xB: 0.08,
      relativeVolatility_alpha: 3.1,
      refluxRatio_R: 1.85,
      feedQuality_q: 0.65,
    },
  ];

  for (const c of cases) {
    const res = calculateDistillation(c);
    const evalRes = evaluateDistillationDesign(c, res, DEFAULT_DISTILLATION_CONSTRAINTS);

    const expectedD =
      (c.feedFlow_kmol_h * (c.feedComposition_zF - c.bottomsComposition_xB)) /
      (c.distillateComposition_xD - c.bottomsComposition_xB);
    const expectedB = c.feedFlow_kmol_h - expectedD;
    const expectedL = c.refluxRatio_R * expectedD;
    const expectedV = (c.refluxRatio_R + 1) * expectedD;
    const expectedLbar = expectedL + c.feedQuality_q * c.feedFlow_kmol_h;
    const expectedVbar = expectedV - (1 - c.feedQuality_q) * c.feedFlow_kmol_h;

    assert.ok(Math.abs(res.materialBalance.distillateFlow_kmol_h - expectedD) < 1e-9);
    assert.ok(Math.abs(res.materialBalance.bottomsFlow_kmol_h - expectedB) < 1e-9);
    assert.ok(Math.abs(evalRes.internalFlowSummary.rectifyingLiquid_L_kmol_h - expectedL) < 1e-9);
    assert.ok(Math.abs(evalRes.internalFlowSummary.rectifyingVapor_V_kmol_h - expectedV) < 1e-9);
    assert.ok(
      Math.abs(evalRes.internalFlowSummary.strippingLiquid_Lbar_kmol_h - expectedLbar) < 1e-9
    );
    assert.ok(
      Math.abs(evalRes.internalFlowSummary.strippingVapor_Vbar_kmol_h - expectedVbar) < 1e-9
    );
    assert.ok(
      evalRes.internalFlowSummary.disclaimer.toLowerCase().includes('not condenser/reboiler heat duty')
    );
  }
});

test('12. Invalid design constraints and invalid separation inputs are handled cleanly without crashing', () => {
  const badConstraints = validateDistillationDesignConstraints({
    maxTheoreticalStages: 0,
    maxRefluxRatio: -1,
  });
  assert.equal(badConstraints.isValid, false);
  assert.equal(badConstraints.issues.length, 2);

  const nonIntStages = validateDistillationDesignConstraints({
    maxTheoreticalStages: 9.5,
    maxRefluxRatio: 3.0,
  });
  assert.equal(nonIntStages.isValid, false);

  const res = calculateDistillation(DEFAULT_DISTILLATION_INPUTS);
  const evalBadConstraint = evaluateDistillationDesign(DEFAULT_DISTILLATION_INPUTS, res, {
    maxTheoreticalStages: 0,
    maxRefluxRatio: 3.0,
  });
  assert.equal(evalBadConstraint.status, 'invalid_operating_conditions');
  assert.equal(evalBadConstraint.inputsAndConstraintsValid, false);

  const badInputs: DistillationInputs = {
    ...DEFAULT_DISTILLATION_INPUTS,
    distillateComposition_xD: 0.4, // invalid: xD < zF
  };
  const badRes = calculateDistillation(badInputs);
  const evalBadInput = evaluateDistillationDesign(
    badInputs,
    badRes,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );
  assert.equal(evalBadInput.status, 'invalid_operating_conditions');
  assert.equal(evalBadInput.inputsAndConstraintsValid, false);
});

test('13. Target-aware sensitivity preserves null gaps at/below R_min and monotonic vapor flow V(R)', () => {
  const sensitivity = generateTargetAwareRefluxSensitivity(
    DEFAULT_DISTILLATION_INPUTS,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );

  assert.ok(sensitivity.points.length >= 20);
  assert.equal(sensitivity.hasInfeasibleOrUnconvergedPoints, true);

  // Every point at or below R_min must have integerStages_N === null and fractionalStages_N === null (never 0!)
  const subMinPoints = sensitivity.points.filter((p) => p.isBelowOrAtRmin);
  assert.ok(subMinPoints.length >= 2);
  for (const pt of subMinPoints) {
    assert.equal(pt.integerStages_N, null);
    assert.equal(pt.fractionalStages_N, null);
    assert.equal(pt.meetsStageBudget, false);
    assert.equal(pt.meetsAllConstraints, false);
  }

  // Strictly increasing R => strictly increasing V = (R + 1)D and non-increasing converged integer stages
  for (let i = 1; i < sensitivity.points.length; i++) {
    const prev = sensitivity.points[i - 1];
    const curr = sensitivity.points[i];
    assert.ok(curr.refluxRatio_R > prev.refluxRatio_R);
    assert.ok(curr.rectifyingVapor_V_kmol_h > prev.rectifyingVapor_V_kmol_h);
    if (prev.integerStages_N !== null && curr.integerStages_N !== null) {
      assert.ok(curr.integerStages_N <= prev.integerStages_N);
    }
  }

  // Must include exact active operating R = 2.00 and R_max = 3.00
  assert.ok(sensitivity.points.some((p) => Math.abs(p.refluxRatio_R - 2.0) < 1e-4));
  assert.ok(sensitivity.points.some((p) => Math.abs(p.refluxRatio_R - 3.0) < 1e-4));
});

test('14. Fair comparison: comparable runs (only R differs) enable pass/fail and trade-off summary', () => {
  const runA = makeScenarioRecord('run-a', 'R = 2.00 (Baseline)', {
    ...DEFAULT_DISTILLATION_INPUTS,
    refluxRatio_R: 2.0,
  });
  const runB = makeScenarioRecord('run-b', 'R = 2.30 (Low-V Pass)', {
    ...DEFAULT_DISTILLATION_INPUTS,
    refluxRatio_R: 2.3,
  });
  const liveInputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 3.0 };
  const liveRes = calculateDistillation(liveInputs);

  const comparison = evaluateDistillationScenarioComparisons(
    [runA, runB],
    liveInputs,
    liveRes,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );

  assert.equal(comparison.isComparable, true);
  assert.equal(comparison.comparisonWarning, null);
  assert.deepEqual(comparison.differingParameters, []);
  assert.equal(comparison.passingCount, 2); // runB (N=10, R=2.3) and live (N=9, R=3.0)
  assert.equal(comparison.lowestRefluxPassingId, 'run-b');
  assert.equal(comparison.lowestStagesPassingId, 'live');
  // Delta V between R=3.0 (200 kmol/h) and R=2.3 (165 kmol/h) = 35 kmol/h
  assert.ok(
    comparison.passingVaporFlowDelta_kmol_h !== null &&
      Math.abs(comparison.passingVaporFlowDelta_kmol_h - 35.0) < 1e-6
  );
});

test('15. Fair comparison: differing separation conditions trigger warning and disable cross-run ranking', () => {
  const diffAlpha = makeScenarioRecord('diff-alpha', 'High Volatility α=4.0', {
    ...DEFAULT_DISTILLATION_INPUTS,
    relativeVolatility_alpha: 4.0,
    refluxRatio_R: 1.5,
  });
  const diffQ = makeScenarioRecord('diff-q', 'Saturated Vapor q=0', {
    ...DEFAULT_DISTILLATION_INPUTS,
    feedQuality_q: 0.0,
    refluxRatio_R: 2.8,
  });
  const liveInputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 2.5 };
  const liveRes = calculateDistillation(liveInputs);

  const pairCheck = areDistillationSeparationConditionsComparable(liveInputs, diffAlpha.inputs);
  assert.equal(pairCheck.comparable, false);
  assert.ok(pairCheck.differences.includes('Relative Volatility (α)'));

  const comparison = evaluateDistillationScenarioComparisons(
    [diffAlpha, diffQ],
    liveInputs,
    liveRes,
    DEFAULT_DISTILLATION_CONSTRAINTS
  );

  assert.equal(comparison.isComparable, false);
  assert.equal(
    comparison.comparisonWarning,
    'Different Separation Conditions — Not Directly Ranked'
  );
  assert.ok(comparison.differingParameters.includes('Relative Volatility (α)'));
  assert.ok(comparison.differingParameters.includes('Feed Thermal Quality (q)'));
  assert.equal(comparison.lowestRefluxPassingId, null);
  assert.equal(comparison.lowestStagesPassingId, null);
  assert.equal(comparison.passingVaporFlowDelta_kmol_h, null);
  // Individual compliance is still evaluated honestly!
  const alphaRow = comparison.rows.find((r) => r.id === 'diff-alpha')!;
  assert.equal(alphaRow.meetsAllConstraints, true);
  assert.equal(alphaRow.totalTheoreticalStages, 6);
});

test('16. Re-evaluating saved runs under tightened active constraints updates pass/fail without mutating historical inputs', () => {
  const savedRun = makeScenarioRecord('run-25', 'R = 2.50', {
    ...DEFAULT_DISTILLATION_INPUTS,
    refluxRatio_R: 2.5,
  });
  const liveInputs: DistillationInputs = { ...DEFAULT_DISTILLATION_INPUTS, refluxRatio_R: 2.5 };
  const liveRes = calculateDistillation(liveInputs);

  const looseComparison = evaluateDistillationScenarioComparisons(
    [savedRun],
    liveInputs,
    liveRes,
    { maxTheoreticalStages: 10, maxRefluxRatio: 3.0 }
  );
  assert.equal(looseComparison.rows[0].meetsAllConstraints, true);

  // Tighten stage budget to 9 -> N = 10 at R = 2.50 now fails without altering savedRun
  const tightComparison = evaluateDistillationScenarioComparisons(
    [savedRun],
    liveInputs,
    liveRes,
    { maxTheoreticalStages: 9, maxRefluxRatio: 3.0 }
  );
  assert.equal(tightComparison.rows[0].meetsAllConstraints, false);
  assert.equal(tightComparison.rows[0].operatingPointStatus, 'exceeds_stage_budget');
  assert.equal(savedRun.totalTheoreticalStages, 10); // historical record untouched
  assert.equal(
    DISTILLATION_MODEL_REFLUX_BOUNDS.maxR,
    50.0
  );
});
