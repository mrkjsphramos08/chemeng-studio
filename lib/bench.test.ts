import test from 'node:test';
import assert from 'node:assert/strict';
import { phaseSplit, evaluateVLEDesign } from './thermodynamics-experiment';
import { columnLayout, pistonHeights, temperatureColor, tubePoint, tubeFraction } from './bench';
import { calculateBinaryVLE } from './thermodynamics';
import { calculateDistillation, DISTILLATION_PRESETS } from './distillation';

test('Cylinder scale preserves dense and expanded volume ratios without clipping', () => {
  for (const z of [0.007, 0.3, 1, 2, 6]) {
    const [a, b] = pistonHeights(2, 2 * z, 155);
    assert.ok(Math.abs(b / a - z) < 1e-12);
    assert.equal(Math.max(a, b), 155);
  }
});

test('Flash split uses the tie line and suppresses underdetermined phase amounts', () => {
  const mix = { liquidMoleFraction_xA: 0.4, psatA_kPa: 150, psatB_kPa: 50, systemPressure_kPa: 80 };
  const r = calculateBinaryVLE(mix);
  const v = phaseSplit(r);
  assert.ok(v !== null && v > 0 && v < 1);
  assert.ok(Math.abs((1 - v) * r.tieLineLiquid_xA! + v * r.tieLineVapor_yA! - 0.4) < 1e-8);
  assert.equal(phaseSplit(calculateBinaryVLE({ ...mix, systemPressure_kPa: 120 })), 0);
  assert.equal(phaseSplit(calculateBinaryVLE({ ...mix, systemPressure_kPa: 40 })), 1);
  const collapsed = calculateBinaryVLE({ ...mix, psatA_kPa: 80, psatB_kPa: 80 });
  assert.equal(phaseSplit(collapsed), null);
  const evaluation = evaluateVLEDesign(collapsed, {
    targetVaporPurity_yA: 0.3,
    minFlashVaporFraction_betaV: 0.2,
  });
  assert.equal(evaluation.flashCheck.pass, null);
  assert.notEqual(evaluation.status, 'meets_all');
});

test('Each converged tray maps to one step and the reboiler is excluded', () => {
  for (const preset of DISTILLATION_PRESETS) {
    const calc = calculateDistillation(preset.inputs).stageCalculation;
    const trays = columnLayout(calc);
    if (!calc.converged) {
      assert.equal(trays.length, 0);
      continue;
    }
    assert.equal(trays.length, calc.columnTheoreticalTrays);
    trays.forEach((t, j) => {
      assert.equal(t.stageNumber, j + 1);
      assert.equal(t.x_eq, calc.stages[j].x_eq);
      assert.ok(t.y > 92 && t.y < 298);
      if (j > 0) assert.ok(t.y > trays[j - 1].y);
    });
  }
});

test('Bulk temperature scale is common to the two streams and bounded at inlet extremes', () => {
  assert.equal(temperatureColor(25, 25, 120), 'rgb(17,112,185)');
  assert.equal(temperatureColor(120, 25, 120), 'rgb(198,55,31)');
  assert.equal(temperatureColor(72.5, 25, 120), temperatureColor(50, 0, 100));
  assert.ok(!temperatureColor(30, 30, 30).includes('NaN'));
});

test('Every tube probe station maps back to its volume fraction through both returns', () => {
  assert.deepEqual(tubePoint(0), { x: 177, y: 93 });
  assert.deepEqual(tubePoint(0.5), { x: 400, y: 157 });
  assert.deepEqual(tubePoint(1), { x: 623, y: 221 });
  for (let k = 0; k <= 1000; k++) {
    const { x, y } = tubePoint(k / 1000);
    assert.ok(Math.abs(tubeFraction(x, y) - k / 1000) < 1e-10);
  }
});
