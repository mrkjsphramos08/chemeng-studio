import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PROCESS_CONTROL_PRESETS,
  ProcessControlInputs,
  simulateProcessControl,
} from './process-control';
import {
  ControlScenarioRecord,
  ControllerPerformanceSpec,
  DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
  DEFAULT_PROCESS_CONTROL_BASELINE_INPUTS,
  areControlTestConditionsComparable,
  evaluateAntiWindupComparison,
  evaluateControlScenarioComparisons,
  evaluateControllerPerformance,
  generateGainTuningSensitivity,
} from './process-control-experiment';

const DEFAULT_CONTROL_INPUTS = DEFAULT_PROCESS_CONTROL_BASELINE_INPUTS;

function getPresetInputs(id: string): ProcessControlInputs {
  const preset = PROCESS_CONTROL_PRESETS.find((p) => p.id === id);
  assert.ok(preset, `Preset "${id}" must exist`);
  return { ...preset.inputs };
}

test('1. Balanced PI baseline meets default performance specifications', () => {
  const inputs = { ...DEFAULT_CONTROL_INPUTS };
  const results = simulateProcessControl(inputs);
  const evaluation = evaluateControllerPerformance(
    inputs,
    results,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(results.isValid, true);
  assert.equal(evaluation.isEvaluated, true);
  assert.equal(evaluation.meetsAll, true);
  assert.equal(evaluation.status, 'meets_all');
  assert.equal(evaluation.checks.overshoot.pass, true);
  assert.equal(evaluation.checks.settling.pass, true);
  assert.equal(evaluation.checks.finalError.pass, true);
  assert.equal(evaluation.violatedChecks.length, 0);
  assert.ok((evaluation.checks.overshoot.actualValue ?? 99) < 10);
  assert.ok((evaluation.checks.settling.actualValue ?? 999) < 40);
});

test('2. Overshoot-only violation classifies accurately', () => {
  const inputs = { ...DEFAULT_CONTROL_INPUTS };
  const results = simulateProcessControl(inputs);
  // Default PI has OS ≈ 2.76%, ts ≈ 26.2 s, |e_final| ≈ 0.0015%
  const tightOvershootSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxOvershootPercent: 1.5,
  };
  const evaluation = evaluateControllerPerformance(inputs, results, tightOvershootSpec);

  assert.equal(evaluation.meetsAll, false);
  assert.equal(evaluation.status, 'excessive_overshoot');
  assert.deepEqual(evaluation.violatedChecks, ['overshoot']);
  assert.equal(evaluation.checks.overshoot.pass, false);
  assert.equal(evaluation.checks.settling.pass, true);
  assert.equal(evaluation.checks.finalError.pass, true);
});

test('3. Settling-time-only violation classifies accurately', () => {
  const inputs = { ...DEFAULT_CONTROL_INPUTS };
  const results = simulateProcessControl(inputs);
  // Default PI has ts ≈ 26.2 s
  const tightSettlingSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxSettlingTime_s: 20.0,
  };
  const evaluation = evaluateControllerPerformance(inputs, results, tightSettlingSpec);

  assert.equal(evaluation.meetsAll, false);
  assert.equal(evaluation.status, 'settling_exceeded');
  assert.deepEqual(evaluation.violatedChecks, ['settling']);
  assert.equal(evaluation.checks.overshoot.pass, true);
  assert.equal(evaluation.checks.settling.pass, false);
  assert.equal(evaluation.checks.finalError.pass, true);
});

test('4. Final tracking error violation (P-only offset and standalone error check)', () => {
  const pOnlyInputs = getPresetInputs('conservative-proportional');
  const pOnlyResults = simulateProcessControl(pOnlyInputs);
  const pEval = evaluateControllerPerformance(
    pOnlyInputs,
    pOnlyResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  // P-only offset (~4.41%) prevents ±2% settling AND violates |e_final| <= 0.5%
  assert.equal(pEval.meetsAll, false);
  assert.equal(pEval.checks.finalError.pass, false);
  assert.equal(pEval.checks.settling.pass, false);
  assert.equal(pEval.status, 'multiple_violated');
  assert.ok(pEval.interpretations.some((line) => line.toLowerCase().includes('offset')));

  // Standalone final tracking error violation on a settled run with tight |e_final| limit
  const baseInputs = { ...DEFAULT_CONTROL_INPUTS };
  const baseResults = simulateProcessControl(baseInputs);
  const tightErrSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxFinalError_pct: 0.0005, // smaller than ~0.0015% finite-horizon error
  };
  const errEval = evaluateControllerPerformance(baseInputs, baseResults, tightErrSpec);
  assert.equal(errEval.status, 'tracking_error_exceeded');
  assert.deepEqual(errEval.violatedChecks, ['final_error']);
});

test('5. Multiple simultaneous violations on poorly-tuned-oscillatory preset', () => {
  const inputs = getPresetInputs('poorly-tuned-oscillatory');
  const results = simulateProcessControl(inputs);
  const evaluation = evaluateControllerPerformance(
    inputs,
    results,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(evaluation.isEvaluated, true);
  assert.equal(evaluation.meetsAll, false);
  assert.equal(evaluation.status, 'multiple_violated');
  assert.ok(evaluation.violatedChecks.includes('overshoot'));
  assert.ok(evaluation.violatedChecks.includes('settling'));
  assert.ok(evaluation.violatedChecks.includes('final_error'));
  assert.equal(evaluation.checks.settling.actualValue, null);
});

test('6. Unsettled response and insufficient simulation horizon never pass or treat null as 0', () => {
  const shortHorizonInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    simulationDuration_s: 20.0,
    controllerGain_Kc: 0.8,
    integralTime_Ti_s: 30.0,
  };
  const results = simulateProcessControl(shortHorizonInputs);
  const evaluation = evaluateControllerPerformance(
    shortHorizonInputs,
    results,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(results.metrics.isSettledWithinWindow, false);
  assert.equal(results.metrics.settlingTime_2pct_s, null);
  assert.equal(evaluation.meetsAll, false);
  assert.equal(evaluation.checks.settling.pass, false);
  assert.equal(evaluation.checks.settling.actualValue, null);
  assert.equal(evaluation.isInsufficientHorizon, true);
  assert.equal(evaluation.status, 'insufficient_horizon');
});

test('7. Invalid simulation inputs and invalid performance specification limits fail safely', () => {
  const invalidInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    processGain_Kp: -1.5,
  };
  const invalidSim = simulateProcessControl(invalidInputs);
  const evalInvalidSim = evaluateControllerPerformance(
    invalidInputs,
    invalidSim,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(invalidSim.isValid, false);
  assert.equal(evalInvalidSim.isEvaluated, false);
  assert.equal(evalInvalidSim.meetsAll, false);
  assert.equal(evalInvalidSim.status, 'invalid_operating_conditions');

  const validSim = simulateProcessControl(DEFAULT_CONTROL_INPUTS);
  const badSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxSettlingTime_s: -5,
  };
  const evalBadSpec = evaluateControllerPerformance(DEFAULT_CONTROL_INPUTS, validSim, badSpec);
  assert.equal(evalBadSpec.isEvaluated, false);
  assert.equal(evalBadSpec.meetsAll, false);
  assert.equal(evalBadSpec.status, 'invalid_operating_conditions');
  assert.equal(evalBadSpec.inapplicableReason, 'invalid_spec');
});

test('8. Open-loop, zero setpoint step, and pure disturbance runs are not falsely marked servo-compliant', () => {
  const openLoopInputs = getPresetInputs('first-order-open-loop');
  const openLoopResults = simulateProcessControl(openLoopInputs);
  const openLoopEval = evaluateControllerPerformance(
    openLoopInputs,
    openLoopResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );
  assert.equal(openLoopEval.isEvaluated, false);
  assert.equal(openLoopEval.meetsAll, false);
  assert.equal(openLoopEval.status, 'not_evaluated_inapplicable');
  assert.equal(openLoopEval.inapplicableReason, 'open_loop');

  const zeroStepInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    setpointTarget_Ysp: DEFAULT_CONTROL_INPUTS.initialOutput_Y0,
    disturbanceMagnitude_d: 0,
  };
  const zeroStepResults = simulateProcessControl(zeroStepInputs);
  const zeroStepEval = evaluateControllerPerformance(
    zeroStepInputs,
    zeroStepResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );
  assert.equal(zeroStepEval.isEvaluated, false);
  assert.equal(zeroStepEval.meetsAll, false);
  assert.equal(zeroStepEval.inapplicableReason, 'zero_setpoint_step');

  const pureDistInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    setpointTarget_Ysp: DEFAULT_CONTROL_INPUTS.initialOutput_Y0,
    disturbanceMagnitude_d: -8.0,
    disturbanceTime_s: 30.0,
  };
  const pureDistResults = simulateProcessControl(pureDistInputs);
  const pureDistEval = evaluateControllerPerformance(
    pureDistInputs,
    pureDistResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );
  assert.equal(pureDistEval.isEvaluated, false);
  assert.equal(pureDistEval.meetsAll, false);
  assert.equal(pureDistEval.inapplicableReason, 'pure_disturbance');
  assert.equal(pureDistEval.hasActiveDisturbance, true);
});

test('9. Gain tuning sensitivity matches direct simulateProcessControl calls and preserves null unsettled points', () => {
  const inputs = { ...DEFAULT_CONTROL_INPUTS };
  const sensitivity = generateGainTuningSensitivity(
    inputs,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    19
  );

  assert.equal(sensitivity.applicable, true);
  assert.ok(sensitivity.points.length >= 15 && sensitivity.points.length <= 25);
  assert.ok(sensitivity.points.some((p) => p.isActive));

  for (const pt of sensitivity.points) {
    const direct = simulateProcessControl({ ...inputs, controllerGain_Kc: pt.kc });
    assert.equal(pt.overshootPercent, direct.metrics.overshootPercent);
    if (direct.metrics.isSettledWithinWindow) {
      assert.equal(pt.settlingTime_2pct_s, direct.metrics.settlingTime_2pct_s);
    } else {
      assert.equal(pt.settlingTime_2pct_s, null);
    }
    assert.equal(pt.iae, direct.metrics.iae);
  }

  // Open-loop returns inapplicable
  const openLoopSens = generateGainTuningSensitivity(
    getPresetInputs('first-order-open-loop'),
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );
  assert.equal(openLoopSens.applicable, false);
  assert.equal(openLoopSens.points.length, 0);
});

test('10. Actuator saturation clamps U_act inside [Umin, Umax] while preserving u_cmd excess and optional saturation constraint', () => {
  const windupInputs = getPresetInputs('saturation-windup');
  const windupResults = simulateProcessControl(windupInputs);

  for (const pt of windupResults.timeSeries) {
    assert.ok(pt.actuatorOutput_Uact >= windupInputs.actuatorMin_Umin - 1e-9);
    assert.ok(pt.actuatorOutput_Uact <= windupInputs.actuatorMax_Umax + 1e-9);
  }

  const satSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxOvershootPercent: 40,
    maxSettlingTime_s: 200,
    enableSaturationConstraint: true,
    maxSaturationDuration_s: 25,
  };
  const evalWindup = evaluateControllerPerformance(windupInputs, windupResults, satSpec);
  assert.equal(evalWindup.actuatorSummary.isSaturated, true);
  assert.ok(evalWindup.actuatorSummary.maxCommand_Ucmd > windupInputs.actuatorMax_Umax + 50);
  assert.ok(evalWindup.actuatorSummary.maxActual_Uact <= windupInputs.actuatorMax_Umax + 1e-9);
  assert.equal(evalWindup.checks.saturation.pass, false);
  assert.equal(evalWindup.status, 'saturation_exceeded');
});

test('11. Anti-windup ON vs. OFF comparison reproduces real solver improvements without hardcoded assumptions', () => {
  const offInputs = getPresetInputs('saturation-windup');
  const onInputs = getPresetInputs('anti-windup-protected');

  // Verify presets share identical test conditions except antiWindupEnabled
  const cmp = areControlTestConditionsComparable(offInputs, onInputs);
  assert.equal(cmp.comparable, true);

  const offResults = simulateProcessControl(offInputs);
  const specWithSat: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    enableSaturationConstraint: true,
    maxSaturationDuration_s: 25,
  };

  const awCompare = evaluateAntiWindupComparison(offInputs, offResults, specWithSat);
  assert.equal(awCompare.applicable, true);
  assert.equal(awCompare.isSaturationActiveInPair, true);
  assert.equal(awCompare.offEvaluation.meetsAll, false);
  assert.equal(awCompare.onEvaluation.meetsAll, true);
  assert.ok((awCompare.overshootDelta_pct ?? 0) > 15);
  assert.ok((awCompare.settlingDelta_s ?? 0) > 50);
  assert.ok(awCompare.iaeDelta > 300);
  assert.ok(awCompare.saturationDelta_s > 50);
  assert.ok(awCompare.maxCommandDelta_pct > 40);
});

test('12. Fair comparison marks identical test conditions with different tuning/modes as comparable', () => {
  const piInputs = { ...DEFAULT_CONTROL_INPUTS };
  const pidInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    controllerMode: 'PID',
    controllerGain_Kc: 2.3,
    integralTime_Ti_s: 16.0,
    derivativeTime_Td_s: 2.0,
  };

  const cmp = areControlTestConditionsComparable(piInputs, pidInputs);
  assert.equal(cmp.comparable, true);
  assert.equal(cmp.differences.length, 0);

  const saved: ControlScenarioRecord[] = [
    {
      id: 'sc-1',
      label: 'Baseline PI',
      inputs: piInputs,
      results: simulateProcessControl(piInputs),
    },
  ];
  const liveResults = simulateProcessControl(pidInputs);
  const summary = evaluateControlScenarioComparisons(
    saved,
    pidInputs,
    liveResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(summary.allComparable, true);
  assert.equal(summary.comparisonWarning, null);
  assert.equal(summary.rows.length, 2);
  assert.ok(summary.lowestIaeRowId !== null);
  assert.ok(summary.lowestEffortRowId !== null);
});

test('13. Non-comparable test conditions trigger "Different Test Conditions — Not Directly Ranked"', () => {
  const baseInputs = { ...DEFAULT_CONTROL_INPUTS };
  const differentStepInputs: ProcessControlInputs = {
    ...DEFAULT_CONTROL_INPUTS,
    setpointTarget_Ysp: 80.0,
    actuatorMax_Umax: 75.0,
  };

  const cmp = areControlTestConditionsComparable(baseInputs, differentStepInputs);
  assert.equal(cmp.comparable, false);
  assert.ok(cmp.differences.some((d) => d.includes('Ysp')));
  assert.ok(cmp.differences.some((d) => d.includes('Umin, Umax')));

  const saved: ControlScenarioRecord[] = [
    {
      id: 'sc-diff',
      label: 'Large Step Run',
      inputs: differentStepInputs,
      results: simulateProcessControl(differentStepInputs),
    },
  ];
  const summary = evaluateControlScenarioComparisons(
    saved,
    baseInputs,
    simulateProcessControl(baseInputs),
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );

  assert.equal(summary.allComparable, false);
  assert.equal(summary.comparisonWarning, 'Different Test Conditions — Not Directly Ranked');
  assert.equal(summary.lowestIaeRowId, null);
  assert.equal(summary.lowestEffortRowId, null);
  assert.equal(summary.fastestSettlingRowId, null);
});

test('14. Changing active specifications re-evaluates saved scenarios without altering historical trajectories', () => {
  const piInputs = { ...DEFAULT_CONTROL_INPUTS };
  const piResults = simulateProcessControl(piInputs);
  const originalIae = piResults.metrics.iae;
  const originalFinalY =
    piResults.timeSeries[piResults.timeSeries.length - 1].processOutput_Y;

  const saved: ControlScenarioRecord[] = [
    { id: 'sc-pi', label: 'Balanced PI', inputs: piInputs, results: piResults },
  ];

  const relaxedSummary = evaluateControlScenarioComparisons(
    saved,
    piInputs,
    piResults,
    DEFAULT_CONTROLLER_PERFORMANCE_SPEC
  );
  const strictSpec: ControllerPerformanceSpec = {
    ...DEFAULT_CONTROLLER_PERFORMANCE_SPEC,
    maxOvershootPercent: 1.0,
  };
  const strictSummary = evaluateControlScenarioComparisons(saved, piInputs, piResults, strictSpec);

  assert.equal(relaxedSummary.rows[1].evaluation.meetsAll, true);
  assert.equal(strictSummary.rows[1].evaluation.meetsAll, false);
  assert.equal(strictSummary.rows[1].evaluation.status, 'excessive_overshoot');
  // Historical results remain completely unchanged
  assert.equal(saved[0].results.metrics.iae, originalIae);
  assert.equal(
    saved[0].results.timeSeries[saved[0].results.timeSeries.length - 1].processOutput_Y,
    originalFinalY
  );
});

test('15. Default specification and baseline reset constants are finite and well-posed', () => {
  assert.equal(DEFAULT_CONTROLLER_PERFORMANCE_SPEC.maxOvershootPercent, 10.0);
  assert.equal(DEFAULT_CONTROLLER_PERFORMANCE_SPEC.maxSettlingTime_s, 40.0);
  assert.equal(DEFAULT_CONTROLLER_PERFORMANCE_SPEC.maxFinalError_pct, 0.5);
  assert.equal(DEFAULT_CONTROLLER_PERFORMANCE_SPEC.enableSaturationConstraint, false);
  assert.equal(DEFAULT_CONTROL_INPUTS.controllerMode, 'PI');
});

test('16. Original simulateProcessControl outputs remain valid across all 10 existing presets', () => {
  assert.equal(PROCESS_CONTROL_PRESETS.length, 10);
  for (const preset of PROCESS_CONTROL_PRESETS) {
    const res = simulateProcessControl(preset.inputs);
    assert.equal(res.isValid, true, `Preset ${preset.id} must remain valid`);
    assert.ok(res.timeSeries.length > 100);
    const evalRes = evaluateControllerPerformance(
      preset.inputs,
      res,
      DEFAULT_CONTROLLER_PERFORMANCE_SPEC
    );
    assert.ok(evalRes.statusLabel.length > 0);
    assert.ok(evalRes.interpretations.length > 0);
  }
});
