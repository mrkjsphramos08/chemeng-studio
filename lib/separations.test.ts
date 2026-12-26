import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import type { Experiment, Inputs } from './operations/model';
import { singleEffect, forwardFeed } from './operations/evaporation';
import { psychrometry, coolingTower } from './operations/air';
import { coolingCrystals, evaporativeCrystals, solubility } from './operations/crystallization';
import { singleStage, crosscurrent } from './operations/extraction';

function solve(e: Experiment, over: Inputs = {}) {
  const r = e.solve({ ...e.example, ...over });
  assert.ok(r.isValid, r.isValid ? '' : r.error);
  return r;
}
function close(a: number, b: number, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
}
function reject(e: Experiment, ...cases: Inputs[]) {
  for (const over of cases)
    assert.equal(e.solve({ ...e.example, ...over }).isValid, false, JSON.stringify(over));
}
test('KCl · independent table anchors, interpolation, no extrapolation', () => {
  for (const [t, c] of [
    [0, 27.6],
    [20, 34],
    [35, 38.5],
    [40, 40],
    [60, 45.5],
    [100, 56.7],
  ])
    close(solubility(t), c);
  for (const t of [-1, 101, NaN]) assert.throws(() => solubility(t));
});
test('Cooling · 400 g charge with 1 kg water yields 60 g crystals', () => {
  const o = solve(coolingCrystals).outputs;
  close(o.W, 1000);
  close(o.S, 400);
  close(o.dissolved, 340);
  close(o.solid, 60);
  close(o.liquor, 1340);
  close(o.wt, 34000 / 1340);
  close(o.recovery, 15);
});
test('Cooling · saturated feed, no cooling, undersaturation, inconsistent temperatures', () => {
  close(solve(coolingCrystals, { T: 40, end: 40 }).outputs.solid, 0);
  close(solve(coolingCrystals, { R: 20, end: 0 }).outputs.solid, 0);
  close(solve(coolingCrystals, { T: 40, end: 39 }).outputs.solid, 3);
  reject(coolingCrystals, { T: 39 }, { end: 80 });
});
test('Evaporation · fixed-temperature saturation threshold and crystal yield', () => {
  const o = solve(evaporativeCrystals).outputs;
  close(o.threshold, 25);
  close(o.solid, 100);
  close(o.water, 500);
  close(o.recovery, 100 / 3);
  close(o.dissolved, 200);
  close(o.wt, 200 / 7);
  for (const E of [0, 20, 25]) close(solve(evaporativeCrystals, { E }).outputs.solid, 0);
  close(solve(evaporativeCrystals, { E: 26 }).outputs.solid, 4);
  close(solve(evaporativeCrystals, { E: 99.9 }).outputs.solid, 299.6);
  reject(evaporativeCrystals, { E: 100 }, { E: 101 }, { R: 41 });
});
test('Crystal profiles · conservation and equilibrium at all probe positions', () => {
  for (const e of [coolingCrystals, evaporativeCrystals])
    for (const [, i] of e.presets) {
      const r = solve(e, i),
        o = r.outputs;
      for (let k = 0; k <= 100; k++) {
        const s = r.sample(k / 100);
        close(s.water + s.removed, o.W);
        close(s.dissolved + s.solid, o.S);
        close(s.liquor + s.solid + s.removed, i.M);
        assert.ok(s.ratio <= s.sat + 1e-10);
        if (s.solid) close(s.ratio, s.sat);
      }
      const row = r.figures[0].rows.find((row) => row[0] === r.figures[0].marker)!;
      close(row[3] ?? row[2]!, e === coolingCrystals ? o.ratio : o.solid);
    }
});
test('Single stage · mass ratios and loaded solvent', () => {
  const o = solve(singleStage).outputs;
  close(o.x, 10 / 3);
  close(o.y, 20 / 3);
  close(o.extracted, 2000 / 3);
  close(o.recovery, 200 / 3);
  close(o.utilization, 20 / 3);
  const loaded = solve(singleStage, { Y: 8 }).outputs;
  close(loaded.x, 6);
  close(loaded.y, 12);
  close(loaded.extracted, 400);
  close(loaded.recovery, 40);
  close(loaded.utilization, 4);
  close(loaded.mass, 0);
});
test('Extraction · no affinity, unity, equilibrium and back extraction', () => {
  close(solve(singleStage, { K: 0 }).outputs.recovery, 0);
  close(solve(singleStage, { Y: 20 }).outputs.recovery, 0);
  for (const K of [1, 1 + 1e-12, 1 - 1e-12]) close(solve(singleStage, { K }).outputs.recovery, 50);
  reject(singleStage, { Y: 21 }, { S: 0 });
  reject(crosscurrent, { N: 2.1 }, { N: 1 }, { bias: 100 });
});
test('Crosscurrent · unity per portion, two independent halvings', () => {
  const r = solve(crosscurrent);
  close(r.sample(0).x, 5);
  close(r.sample(1).x, 2.5);
  close(r.outputs.recovery, 75);
  close(r.outputs.one, 200 / 3);
  close(r.outputs.extracted, 750);
  close(r.outputs.average, 7.5);
});
test('Crosscurrent · product identity, equal allocation bound, balances and plots', () => {
  for (const N of [2, 3, 4, 5])
    for (const bias of [-90, -10, 0, 25, 90])
      for (const K of [0, 0.5, 2, 5]) {
        const r = solve(crosscurrent, { N, bias, K });
        let total = 0,
          denominator = 1,
          solute = 0;
        for (let j = 0; j < N; j++) {
          const s = r.sample(j / (N - 1));
          total += s.solvent;
          solute += s.solvent * s.y;
          denominator *= 1 + (K * s.solvent) / 100;
          close(s.y, K * s.x);
          close(s.residual, 0);
          close(s.x, r.figures[1].rows[j][1]!);
        }
        close(total, 100);
        close(solute + 100 * r.outputs.x, 1000);
        close(r.outputs.recovery, 100 * (1 - 1 / denominator));
        close(r.outputs.equal, 100 * (1 - (1 + K / N) ** -N));
        assert.ok(
          r.outputs.recovery + 1e-9 >= r.outputs.one &&
            r.outputs.recovery <= r.outputs.equal + 1e-9,
        );
        close(solve(crosscurrent, { N, bias: -bias, K }).outputs.recovery, r.outputs.recovery);
      }
});
const experiments = [
  singleEffect,
  forwardFeed,
  psychrometry,
  coolingTower,
  coolingCrystals,
  evaporativeCrystals,
  singleStage,
  crosscurrent,
];
for (const e of experiments) {
  test(e.name + ' · field domains and incomplete settings', () => {
    for (const c of e.fields) {
      for (const v of [NaN, Infinity, c.min - 1, c.max + 1]) reject(e, { [c.key]: v });
      const partial = { ...e.example };
      delete partial[c.key];
      assert.equal(e.solve(partial).isValid, false);
    }
  });
  test(e.name + ' · deterministic scenarios, apparatus and figure samples', () => {
    for (const [, i] of e.presets) {
      const r = solve(e, i);
      assert.deepEqual(Object.keys(i).sort(), e.fields.map((c) => c.key).sort());
      assert.deepEqual(r.outputs, solve(e, i).outputs);
      assert.deepEqual(Object.keys(e.sampleLabels).sort(), Object.keys(r.sample(1)).sort());
      for (let j = 0; j <= 100; j++)
        assert.ok(Object.values(r.sample(j / 100)).every(Number.isFinite));
      assert.doesNotMatch(JSON.stringify(r.reading), /NaN|undefined|Infinity/);
      for (const f of r.figures) {
        assert.ok(
          f.rows.some((row) => row[0] === f.marker),
          f.title,
        );
        assert.ok(f.rows.length > 1);
        f.rows.forEach((row, k) => {
          if (k) assert.ok(row[0] > f.rows[k - 1][0]);
          assert.equal(row.length, f.series.length + 1);
          assert.ok(row.every((v) => v === null || Number.isFinite(v)));
        });
      }
    }
  });
  test(e.name + ' · isolated trial, worked example reload and equations', () => {
    let applied: Inputs | undefined;
    const study = e.study(e.example, e.solve(e.example), (v) => {
      applied = v;
    });
    const trial = study.preview(study.control.value + study.control.step);
    assert.ok(trial);
    assert.equal(applied, undefined);
    trial.apply();
    assert.notDeepEqual(applied, e.example);
    study.loadExample();
    assert.deepEqual(applied, e.example);
    assert.deepEqual(study.example(), solve(e).reading);
    for (const latex of [e.extra[1], ...study.example().steps.map((s) => s[1])])
      katex.renderToString(latex, { strict: 'error', throwOnError: true });
  });
}
test('Expansion II · eight unique experiments and 33 unique scenarios', () => {
  assert.equal(new Set(experiments.map((e) => e.id)).size, 8);
  assert.equal(
    new Set(experiments.flatMap((e) => e.presets.map(([name]) => e.id + name))).size,
    33,
  );
});
