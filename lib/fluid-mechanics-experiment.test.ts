import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FLUID_MECHANICS_INPUTS,
  FLUID_MECHANICS_PRESETS,
  STANDARD_GRAVITY_M_S2,
  calculateFluidMechanics,
} from './fluid-mechanics';
import {
  DEFAULT_FLUID_DESIGN_CONSTRAINTS,
  NOMINAL_MAX_DIAMETER_M,
  NOMINAL_MIN_DIAMETER_M,
  evaluateFluidDesignCandidate,
  evaluateFluidDesignExperiment,
  evaluateFluidScenarioComparisons,
  findMinimumFeasibleDiameter,
  generateDiameterSensitivitySeries,
} from './fluid-mechanics-experiment';

test('1. Baseline operating point violates both pressure loss and velocity limits and resolves exact minimum feasible diameter', () => {
  const inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS };
  const results = calculateFluidMechanics(inputs);
  const evaluation = evaluateFluidDesignExperiment(
    inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(evaluation.status, 'exceeds_multiple');
  assert.equal(evaluation.statusLabel, 'Exceeds Multiple Constraints');
  assert.equal(evaluation.candidate.pressureLossPass, false);
  assert.equal(evaluation.candidate.velocityPass, false);
  assert.ok(evaluation.candidate.pressureMargin_kPa < 0);
  assert.ok(evaluation.candidate.velocityMargin_m_s < 0);

  const dMin = evaluation.minimumFeasible.minFeasibleDiameter_m;
  assert.ok(dMin !== null, 'Expected a feasible diameter within [0.015, 0.300] m');
  assert.ok(dMin > inputs.diameter_m && dMin <= NOMINAL_MAX_DIAMETER_M);

  // Verify the reported minimum feasible diameter strictly satisfies both limits in the engine
  const atDMin = calculateFluidMechanics({ ...inputs, diameter_m: dMin });
  assert.equal(atDMin.isValid, true);
  assert.ok(
    atDMin.frictionalPressureLoss_kPa <=
      DEFAULT_FLUID_DESIGN_CONSTRAINTS.maxFrictionalPressureLoss_kPa + 1e-6
  );
  assert.ok(atDMin.velocity_m_s <= DEFAULT_FLUID_DESIGN_CONSTRAINTS.maxVelocity_m_s + 1e-6);

  // Verify a diameter 0.5 mm smaller fails at least one constraint
  const justBelow = calculateFluidMechanics({ ...inputs, diameter_m: dMin - 0.0005 });
  const belowPassesBoth =
    justBelow.frictionalPressureLoss_kPa <=
      DEFAULT_FLUID_DESIGN_CONSTRAINTS.maxFrictionalPressureLoss_kPa &&
    justBelow.velocity_m_s <= DEFAULT_FLUID_DESIGN_CONSTRAINTS.maxVelocity_m_s;
  assert.equal(belowPassesBoth, false);
});

test('2. Valid pipe sizing (D = 0.100 m) satisfies both constraints cleanly', () => {
  const inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, diameter_m: 0.1 };
  const results = calculateFluidMechanics(inputs);
  const evaluation = evaluateFluidDesignExperiment(
    inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(evaluation.status, 'meets_all');
  assert.equal(evaluation.statusLabel, 'Meets All Design Constraints');
  assert.equal(evaluation.candidate.meetsAllConstraints, true);
  assert.ok(evaluation.candidate.pressureMargin_kPa > 0);
  assert.ok(evaluation.candidate.velocityMargin_m_s > 0);
  assert.ok(
    evaluation.minimumFeasible.minFeasibleDiameter_m !== null &&
      evaluation.minimumFeasible.minFeasibleDiameter_m < inputs.diameter_m
  );
  assert.ok(evaluation.diameterDelta_m !== null && evaluation.diameterDelta_m < 0);
});

test('3. Pressure-loss-only violation classifies accurately and identifies pressure loss as governing constraint', () => {
  // Long pipe at D = 0.100 m keeps v = 1.273 m/s <= 1.5 m/s, while ΔP_f > 30 kPa
  const inputs = {
    ...DEFAULT_FLUID_MECHANICS_INPUTS,
    diameter_m: 0.1,
    length_m: 300,
  };
  const results = calculateFluidMechanics(inputs);
  const evaluation = evaluateFluidDesignExperiment(
    inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(evaluation.status, 'exceeds_pressure');
  assert.equal(evaluation.statusLabel, 'Exceeds Allowable Pressure Loss');
  assert.equal(evaluation.candidate.pressureLossPass, false);
  assert.equal(evaluation.candidate.velocityPass, true);
  assert.equal(evaluation.minimumFeasible.governingConstraintAtMinimum, 'pressure_loss');

  const dMin = evaluation.minimumFeasible.minFeasibleDiameter_m;
  assert.ok(dMin !== null && dMin > 0.1);
  const atDMin = calculateFluidMechanics({ ...inputs, diameter_m: dMin });
  assert.ok(
    Math.abs(
      atDMin.frictionalPressureLoss_kPa -
        DEFAULT_FLUID_DESIGN_CONSTRAINTS.maxFrictionalPressureLoss_kPa
    ) < 0.05
  );
});

test('4. Velocity-only violation classifies accurately and identifies velocity as governing constraint', () => {
  // Short low-K pipe at D = 0.080 m has ΔP_f < 30 kPa, while v ≈ 1.989 m/s > 1.5 m/s
  const inputs = {
    ...DEFAULT_FLUID_MECHANICS_INPUTS,
    diameter_m: 0.08,
    length_m: 15,
    minorLossK: 1.0,
  };
  const results = calculateFluidMechanics(inputs);
  const evaluation = evaluateFluidDesignExperiment(
    inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(evaluation.status, 'exceeds_velocity');
  assert.equal(evaluation.statusLabel, 'Exceeds Velocity Limit');
  assert.equal(evaluation.candidate.pressureLossPass, true);
  assert.equal(evaluation.candidate.velocityPass, false);
  assert.equal(evaluation.minimumFeasible.governingConstraintAtMinimum, 'velocity');

  // Velocity threshold diameter D_v = sqrt(4*Q / (pi * v_max))
  const expectedDv = Math.sqrt((4 * 0.01) / (Math.PI * 1.5));
  assert.ok(evaluation.minimumFeasible.minFeasibleDiameter_m !== null);
  assert.ok(Math.abs(evaluation.minimumFeasible.minFeasibleDiameter_m - expectedDv) < 1e-4);
});

test('5. Multiple-constraint violation on small-bore high-loss preset', () => {
  const highLoss = FLUID_MECHANICS_PRESETS.find((p) => p.id === 'high-pressure-loss');
  assert.ok(highLoss);
  const results = calculateFluidMechanics(highLoss.inputs);
  const evaluation = evaluateFluidDesignExperiment(
    highLoss.inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(evaluation.status, 'exceeds_multiple');
  assert.equal(evaluation.candidate.pressureLossPass, false);
  assert.equal(evaluation.candidate.velocityPass, false);
  assert.ok(evaluation.minimumFeasible.minFeasibleDiameter_m !== null);
  assert.ok(evaluation.minimumFeasible.minFeasibleDiameter_m > highLoss.inputs.diameter_m);
});

test('6. Infeasible constraints within modeled range return explicit no_feasible_diameter without NaN', () => {
  const inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS };
  const results = calculateFluidMechanics(inputs);

  // Extremely tight pressure limit (0.05 kPa) cannot be met even at D = 0.300 m
  const tightPressureEval = evaluateFluidDesignExperiment(inputs, results, {
    maxFrictionalPressureLoss_kPa: 0.05,
    maxVelocity_m_s: 1.5,
  });
  assert.equal(tightPressureEval.status, 'no_feasible_diameter');
  assert.equal(tightPressureEval.statusLabel, 'No Feasible Diameter Within Explored Range');
  assert.equal(tightPressureEval.minimumFeasible.minFeasibleDiameter_m, null);
  assert.ok(tightPressureEval.minimumFeasible.maxDiameterResults !== null);
  assert.ok(
    Number.isFinite(
      tightPressureEval.minimumFeasible.maxDiameterResults.frictionalPressureLoss_kPa
    )
  );
  assert.ok(
    tightPressureEval.minimumFeasible.maxDiameterResults.frictionalPressureLoss_kPa > 0.05
  );

  // Extremely tight velocity limit (0.05 m/s) also infeasible at D = 0.300 m (where v ≈ 0.141 m/s)
  const tightVelocityEval = evaluateFluidDesignExperiment(inputs, results, {
    maxFrictionalPressureLoss_kPa: 30.0,
    maxVelocity_m_s: 0.05,
  });
  assert.equal(tightVelocityEval.status, 'no_feasible_diameter');
  assert.equal(tightVelocityEval.minimumFeasible.minFeasibleDiameter_m, null);
  assert.ok(
    (tightVelocityEval.minimumFeasible.maxDiameterResults?.velocity_m_s ?? 0) > 0.05
  );
});

test('7. Diameter sensitivity series matches calculateFluidMechanics directly at every point', () => {
  const inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS };
  const results = calculateFluidMechanics(inputs);
  const evaluation = evaluateFluidDesignExperiment(
    inputs,
    results,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  const series = generateDiameterSensitivitySeries(
    inputs,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS,
    evaluation,
    30
  );

  assert.ok(series.points.length >= 25);
  assert.ok(series.domainMin_m >= NOMINAL_MIN_DIAMETER_M - 1e-6);
  assert.ok(series.domainMax_m <= NOMINAL_MAX_DIAMETER_M + 1e-6);

  for (let i = 0; i < series.points.length; i++) {
    const pt = series.points[i];
    if (i > 0) {
      assert.ok(pt.diameter_m > series.points[i - 1].diameter_m, 'Points must be strictly ascending');
    }
    const direct = calculateFluidMechanics({ ...inputs, diameter_m: pt.diameter_m });
    assert.equal(direct.isValid, true);
    assert.ok(Math.abs(pt.frictionalPressureLoss_kPa - direct.frictionalPressureLoss_kPa) < 0.002);
    assert.ok(Math.abs(pt.velocity_m_s - direct.velocity_m_s) < 0.0005);
    assert.ok(Math.abs(pt.requiredPumpHead_m - direct.requiredPumpHead_m) < 0.002);
    assert.ok(Math.abs(pt.shaftPower_kW - direct.shaftPower_kW) < 0.0005);
  }

  // Active diameter and minimum feasible diameter must be represented in the curve
  assert.ok(series.points.some((p) => Math.abs(p.diameter_m - inputs.diameter_m) < 1e-4));
  assert.ok(
    evaluation.minimumFeasible.minFeasibleDiameter_m !== null &&
      series.points.some(
        (p) =>
          Math.abs(p.diameter_m - evaluation.minimumFeasible.minFeasibleDiameter_m!) < 1e-4
      )
  );
});

test('8. Unit consistency and strict separation of frictional ΔP_f from static elevation ρgΔz', () => {
  const flatInputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, diameter_m: 0.1, elevationDiff_m: 0 };
  const elevatedInputs = {
    ...DEFAULT_FLUID_MECHANICS_INPUTS,
    diameter_m: 0.1,
    elevationDiff_m: 25.0,
  };

  const flatRes = calculateFluidMechanics(flatInputs);
  const elevRes = calculateFluidMechanics(elevatedInputs);

  const flatEval = evaluateFluidDesignExperiment(
    flatInputs,
    flatRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  const elevEval = evaluateFluidDesignExperiment(
    elevatedInputs,
    elevRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  // Frictional ΔP_f, pass/fail status, and minimum feasible diameter MUST NOT include static elevation head
  assert.equal(flatRes.frictionalPressureLoss_kPa, elevRes.frictionalPressureLoss_kPa);
  assert.equal(flatEval.status, 'meets_all');
  assert.equal(elevEval.status, 'meets_all');
  assert.equal(
    flatEval.minimumFeasible.minFeasibleDiameter_m,
    elevEval.minimumFeasible.minFeasibleDiameter_m
  );

  // Pump head H and shaft power Ps MUST increase by exact Δz and ρ g Q Δz / η
  assert.ok(Math.abs(elevRes.requiredPumpHead_m - (flatRes.requiredPumpHead_m + 25.0)) < 1e-9);
  const expectedElevationPower_kW =
    (elevatedInputs.density_kg_m3 *
      STANDARD_GRAVITY_M_S2 *
      (elevatedInputs.flowRate_L_s / 1000) *
      25.0) /
    (elevatedInputs.pumpEfficiency_pct / 100) /
    1000;
  assert.ok(
    Math.abs(elevRes.shaftPower_kW - (flatRes.shaftPower_kW + expectedElevationPower_kW)) < 1e-6
  );

  // Elevated interpretation must explicitly distinguish static lift from frictional loss
  assert.ok(
    elevEval.interpretations.some(
      (line) => line.includes('Static elevation lift') && line.includes('excluded from the frictional')
    )
  );
});

test('9. Laminar, transitional, and turbulent regimes are evaluated accurately with piecewise regime safety', () => {
  // Laminar preset (viscous glycerin)
  const laminarPreset = FLUID_MECHANICS_PRESETS.find((p) => p.id === 'laminar-viscous');
  assert.ok(laminarPreset);
  const lamRes = calculateFluidMechanics(laminarPreset.inputs);
  assert.equal(lamRes.flowRegime, 'Laminar');
  const lamEval = evaluateFluidDesignExperiment(
    laminarPreset.inputs,
    lamRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  assert.equal(lamEval.status, 'meets_all');
  assert.ok(lamEval.interpretations.some((l) => l.includes('Laminar') && l.includes('64/Re')));

  // Transitional active state (2100 <= Re <= 4000)
  // For rho=1000, mu=0.01, D=0.05, Q=1.2 L/s => v=0.611 m/s => Re = 1000*0.611*0.05/0.01 = 3056
  const transInputs = {
    ...DEFAULT_FLUID_MECHANICS_INPUTS,
    flowRate_L_s: 1.2,
    diameter_m: 0.05,
    density_kg_m3: 1000,
    viscosity_Pa_s: 0.01,
    length_m: 50,
  };
  const transRes = calculateFluidMechanics(transInputs);
  assert.equal(transRes.flowRegime, 'Transitional');
  const transEval = evaluateFluidDesignExperiment(
    transInputs,
    transRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  assert.ok(
    transEval.interpretations.some((l) => l.includes('Transitional') && l.includes('conservative'))
  );

  // Verify minimum diameter search remains accurate across laminar/transitional jump
  const minSearch = findMinimumFeasibleDiameter(transInputs, {
    maxFrictionalPressureLoss_kPa: 5.0,
    maxVelocity_m_s: 2.0,
  });
  assert.ok(minSearch.minFeasibleDiameter_m !== null);
  const verified = calculateFluidMechanics({
    ...transInputs,
    diameter_m: minSearch.minFeasibleDiameter_m,
  });
  assert.ok(verified.frictionalPressureLoss_kPa <= 5.0 + 1e-5);
  assert.ok(verified.velocity_m_s <= 2.0 + 1e-5);
});

test('10. Zero-flow and invalid inputs/limits never falsely report Meets All Design Constraints', () => {
  // Zero flow
  const zeroInputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, flowRate_L_s: 0 };
  const zeroRes = calculateFluidMechanics(zeroInputs);
  assert.equal(zeroRes.isValid, true);
  assert.equal(zeroRes.flowRegime, 'Zero Flow');

  const zeroEval = evaluateFluidDesignExperiment(
    zeroInputs,
    zeroRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  assert.equal(zeroEval.status, 'invalid_or_inapplicable');
  assert.equal(zeroEval.candidate.meetsAllConstraints, false);
  assert.equal(zeroEval.candidate.inapplicableReason, 'zero_flow');
  assert.equal(zeroEval.minimumFeasible.minFeasibleDiameter_m, null);

  // Invalid pipe input (roughness >= 0.5 * D)
  const badInputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, diameter_m: 0.01, roughness_mm: 6 };
  const badRes = calculateFluidMechanics(badInputs);
  assert.equal(badRes.isValid, false);
  const badEval = evaluateFluidDesignExperiment(
    badInputs,
    badRes,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );
  assert.equal(badEval.status, 'invalid_or_inapplicable');
  assert.equal(badEval.candidate.inapplicableReason, 'invalid_inputs');

  // Invalid non-positive constraints
  const baseRes = calculateFluidMechanics(DEFAULT_FLUID_MECHANICS_INPUTS);
  const badConstraintCheck = evaluateFluidDesignCandidate(
    DEFAULT_FLUID_MECHANICS_INPUTS,
    baseRes,
    { maxFrictionalPressureLoss_kPa: 0, maxVelocity_m_s: 1.5 }
  );
  assert.equal(badConstraintCheck.isApplicable, false);
  assert.equal(badConstraintCheck.inapplicableReason, 'invalid_constraints');
});

test('11. Saved scenario comparison evaluates all scenarios against active limits and computes valid trade-off metrics', () => {
  const baselineInputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS };
  const d100Inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, diameter_m: 0.1 };
  const d125Inputs = { ...DEFAULT_FLUID_MECHANICS_INPUTS, diameter_m: 0.125 };

  const baseRes = calculateFluidMechanics(baselineInputs);
  const d100Res = calculateFluidMechanics(d100Inputs);
  const d125Res = calculateFluidMechanics(d125Inputs);

  const saved = [
    {
      id: 's-base',
      label: 'Baseline D=80mm',
      inputs: baselineInputs,
      velocity_m_s: baseRes.velocity_m_s,
      reynoldsNumber: baseRes.reynoldsNumber,
      flowRegime: baseRes.flowRegime,
      darcyFrictionFactor: baseRes.darcyFrictionFactor,
      frictionalPressureLoss_kPa: baseRes.frictionalPressureLoss_kPa,
      requiredPumpHead_m: baseRes.requiredPumpHead_m,
      shaftPower_kW: baseRes.shaftPower_kW,
    },
    {
      id: 's-100',
      label: 'Design D=100mm',
      inputs: d100Inputs,
      velocity_m_s: d100Res.velocity_m_s,
      reynoldsNumber: d100Res.reynoldsNumber,
      flowRegime: d100Res.flowRegime,
      darcyFrictionFactor: d100Res.darcyFrictionFactor,
      frictionalPressureLoss_kPa: d100Res.frictionalPressureLoss_kPa,
      requiredPumpHead_m: d100Res.requiredPumpHead_m,
      shaftPower_kW: d100Res.shaftPower_kW,
    },
  ];

  // Live run at D = 125 mm
  const summary = evaluateFluidScenarioComparisons(
    saved,
    d125Inputs,
    d125Res,
    DEFAULT_FLUID_DESIGN_CONSTRAINTS
  );

  assert.equal(summary.totalCompared, 3);
  assert.equal(summary.passingCount, 2); // D=100mm and Live D=125mm pass; Baseline D=80mm fails
  assert.equal(summary.rows[0].status, 'exceeds_multiple');
  assert.equal(summary.rows[1].status, 'meets_all');
  assert.equal(summary.rows[2].status, 'meets_all');

  // Smallest passing pipe is D=100mm; lowest power among passing is D=125mm
  assert.equal(summary.smallestPassingDiameterRow?.id, 's-100');
  assert.equal(summary.lowestPowerPassingRow?.id, 'current-live-run');

  // Tightening active ΔP_max to 10 kPa dynamically re-evaluates D=100mm (≈18.88 kPa) as failing!
  const tightened = evaluateFluidScenarioComparisons(saved, d125Inputs, d125Res, {
    maxFrictionalPressureLoss_kPa: 10.0,
    maxVelocity_m_s: 1.5,
  });
  assert.equal(tightened.passingCount, 1);
  assert.equal(tightened.rows[1].status, 'exceeds_pressure');
  assert.equal(tightened.smallestPassingDiameterRow?.id, 'current-live-run');
});

test('12. Preserves exact authoritative calculateFluidMechanics baseline outputs', () => {
  const res = calculateFluidMechanics(DEFAULT_FLUID_MECHANICS_INPUTS);
  assert.equal(res.isValid, true);
  assert.equal(res.flowRegime, 'Turbulent');
  assert.ok(Math.abs(res.velocity_m_s - 1.9894367886) < 1e-6);
  assert.ok(Math.abs(res.reynoldsNumber - 158551.49) < 1.0);
  assert.ok(Math.abs(res.frictionalPressureLoss_kPa - 57.15) < 0.25);
  assert.ok(Math.abs(res.requiredPumpHead_m - 5.84) < 0.05);
});
