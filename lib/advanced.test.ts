import { test } from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import type { Experiment, Inputs } from './operations/model';
import { electrolysis, polarization } from './operations/electrochemistry';
import { surface, pellet, profile, effectiveness } from './operations/catalysis';
import { batch, front } from './operations/adsorption';
import { recycle, energy } from './operations/balances';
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
const experiments = [electrolysis, polarization, surface, pellet, batch, front, recycle, energy];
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
      const sample = r.sample(1),
        o = r.outputs;
      const marker = (figure = 0, series = 1) => {
        const f = r.figures[figure];
        return f.rows.find((row) => row[0] === f.marker)![series]!;
      };
      const labels = (over: Inputs) => solve(e, over).comparison?.map(([name]) => name);
      assert.deepEqual(labels(i), labels(e.example));
      if (e === electrolysis || e === polarization) {
        close(sample.V, o.V);
        close(sample.H, o.H);
        close(marker(), e === polarization ? sample.V : sample.H);
      } else if (e === surface) close(marker(), sample.rate);
      else if (e === pellet) {
        close(marker(), o.eta);
        for (const [x, y] of r.figures[1].rows) close(y!, r.sample(x).relative);
      } else if (e === batch) {
        close(marker(1, 1 + i.model), sample.c);
        if (i.m) close(marker(0, 1 + i.model), sample.ads / i.m);
      } else if (e === front) {
        close(marker(), sample.out);
        close(marker(1), sample.held);
      } else if (e === recycle) {
        close(marker(), o.recovery);
        close(sample.product, Number(r.tables![0].rows[8][1]));
      } else {
        close(marker(), sample.Q);
        close(sample.T, i.T);
      }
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
    for(const [label,url] of e.sources){
      assert.equal(new URL(url).protocol,'https:',label)
      assert.doesNotMatch(url,/[\s\x60]/,label)
    }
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
test('Expansion III · eight unique experiments and 33 unique scenarios', () => {
  assert.equal(new Set(experiments.map((e) => e.id)).size, 8);
  assert.equal(
    new Set(experiments.flatMap((e) => e.presets.map(([name]) => e.id + name))).size,
    33,
  );
});

test('Five cells pass 3.6 MC in total and draw 2 kWh', () => {
  const { H, O, perCell, grams, water, energy, P, litres, specific, hhv, lhv, gibbs } =
    solve(electrolysis).outputs;
  close(H, 9.32784269, 1e-8);
  close(O * 4 * 96485.33212, 1800000);
  close(perCell * 5, H);
  close(grams / 2.01588, water / 18.0153);
  close(litres, 313.611, 0.001);
  close(energy, 2);
  close(P, 1);
  close(specific, 1000 / grams);
  close(hhv, (285.83 * H) / 36);
  close(lhv, (241.826 * H) / 36);
  close(gibbs, (237.13 * H) / 36);
  const loss = solve(electrolysis, { f: 50 }).outputs;
  close(loss.H, H / 2);
  close(loss.P, P);
  close(loss.hhv, hhv / 2);
  close(loss.specific, specific * 2);
});
test('Idle, zero yield, thermodynamic and integer constraints', () => {
  reject(electrolysis, { V: 1.2 }, { N: 1.2 });
  reject(polarization, { T: 350 }, { an: 0 }, { cat: -1 });
  close(solve(electrolysis, { t: 0 }).outputs.energy, 0);
  const idle = solve(polarization, { j: 0 }).outputs;
  close(idle.V, 1.22883963, 1e-8);
  close(idle.H, 0);
  assert.ok(!('lhv' in idle));
  const waste = solve(electrolysis, { f: 0 }).outputs;
  assert.ok(!('specific' in waste));
  close(waste.hhv, 0);
  assert.ok(solve(electrolysis, { V: 1.3 }).warning);
});
test('Forward Butler–Volmer recovers current from both electrode losses', () => {
  close(solve(polarization).outputs.V, 2.0608561, 1e-7);
  for (const j of [1e-10, 0.0001, 0.5, 2]) {
    const { V, reversible, a, c, ohm } = solve(polarization, { j }).outputs;
    for (const [eta, j0] of [
      [a, 1e-5],
      [c, 0.01],
    ]) {
      const y = eta / ((2 * 8.314462618 * 298.15) / 96485.33212);
      close(j0 * (Math.exp(y) - Math.exp(-y)), j, 1e-13);
    }
    close(ohm, j * 0.15);
    close(V - reversible, a + c + ohm);
  }
});
test('Single-site limits and independent apparent activation slope', () => {
  const { theta, free, rate, apparent } = solve(surface).outputs;
  close(theta, 0.5);
  close(free, 0.5);
  close(rate, 1);
  close(apparent, 42.5);
  close(solve(surface, { p: 0 }).outputs.rate, 0);
  for (const T of [410, 500, 600]) {
    const o = solve(surface, { T }).outputs;
    close(o.theta + o.free, 1);
    close(Math.log(o.k / 2), (60000 * (1 / 500 - 1 / T)) / 8.314462618);
    close(Math.log(o.K), (-35000 * (1 / 500 - 1 / T)) / 8.314462618);
    const slope =
      (Math.log(solve(surface, { T: T + 0.01 }).outputs.rate) -
        Math.log(solve(surface, { T: T - 0.01 }).outputs.rate)) /
      (1 / (T + 0.01) - 1 / (T - 0.01));
    close(-0.008314462618 * slope, o.apparent, 1e-6);
  }
});
test('Volume quadrature of the bounded sphere solution recovers effectiveness', () => {
  const o = solve(pellet).outputs;
  close(o.phi, 2);
  close(o.center, 0.55144113, 1e-8);
  close(o.effective, 4.0298604, 1e-7);
  let previous = 1;
  for (const phi of [0, 1e-10, 0.049, 0.05, 1, 2, 15, 150, 3163]) {
    const eta = effectiveness(phi);
    assert.ok(eta > 0 && eta <= previous);
    previous = eta;
    close(profile(phi, 1), 1);
    const n = 20000;
    let integral = 0;
    for (let j = 0; j <= n; j++) {
      const x = j / n,
        y = profile(phi, x);
      assert.ok(y >= 0 && y <= 1);
      integral += ((j === 0 || j === n ? 1 : j % 2 ? 4 : 2) * x * x * y) / n;
    }
    close(eta, integral, 1e-8);
  }
  close(effectiveness(1e-8), 1);
  close(solve(pellet, { k: 0 }).outputs.effective, 0);
});
test('Equal liquid and adsorbed masses at the Langmuir half point', () => {
  const o = solve(batch).outputs;
  close(o.c, 25);
  close(o.ads, 25);
  close(o.q, 25);
  for (const v of [{ m: 0 }, { b: 0 }, { model: 1, K: 0 }] as Inputs[])
    close(solve(batch, v).outputs.c, 50);
  close(solve(batch, { C: 0 }).outputs.ads, 0);
  reject(
    batch,
    { C: 1e-100, model: 1, a: 0.2, K: 100, m: 500 },
    { a: 0 },
    { q: 0 },
    { model: 0.5 },
    { K: -1 },
    { V: 0 },
  );
});
test('Freundlich square-root balance and extreme inventory bounds', () => {
  // u = sqrt(C), u² + 4u - 50 = 0
  close(solve(batch, { model: 1 }).outputs.c, (Math.sqrt(54) - 2) ** 2);
  for (const model of [0, 1])
    for (const a of [0.2, 1])
      for (const C of [0.00001, 1000]) {
        const o = solve(batch, { model, C, a, V: 0.1, m: 500, K: 100, b: 10, q: 500 }).outputs;
        assert.ok(o.c >= 0 && o.c <= C);
        close(o.residual, 0, 1e-10);
      }
});
test('Ideal front binds exactly 3000 mg and has a right-continuous jump', () => {
  const r = solve(front),
    o = r.outputs;
  close(o.limit, 75);
  close(o.exit, 600);
  close(o.held, 3000);
  for (const b of [1, 5, 90]) {
    close(solve(front, { b, t: 74.9999 }).outputs.out, 0);
    close(solve(front, { b, t: 75 }).outputs.out, 20);
  }
  let held = 0;
  for (let k = 0; k < 900; k++) held += (20 - r.sample((k + 0.5) / 900).out) * 0.2;
  close(held, o.held);
  close(solve(front, { Q: 4 }).outputs.limit, 37.5);
  reject(front, { Q: 0 }, { C: 0 }, { b: 95 });
});
test('Recycle inert inventory and singular constraints', () => {
  const o = solve(recycle).outputs;
  close(o.mixedB, 100);
  close(o.inert, 20);
  close(o.product, 200 / 3);
  close(o.ratio, 4 / 3);
  reject(recycle, { p: 0 }, { p: 0, b: 1, a: 0 }, { p: 1e-9 });
  close(solve(recycle, { d: 100, p: 0 }).outputs.purge, 0);
  close(solve(recycle, { p: 100 }).outputs.recycle, 0);
});
test('Independent recycle iteration and component closure at every unit', () => {
  for (const [, i] of recycle.presets) {
    const r = solve(recycle, i),
      [streams, units] = r.tables!;
    for (const [f, s, col] of [
      [(i.F * i.z) / 100, i.a, 2],
      [(i.F * (100 - i.z)) / 100, i.b, 3],
    ]) {
      let ret = 0;
      for (let n = 0; n < 1000; n++)
        ret = (f + ret) * (1 - i.d / 100) * (1 - s / 100) * (1 - i.p / 100);
      close(Number(streams.rows[7][col]), ret);
    }
    for (const [, total, a, b, x, y] of streams.rows) {
      close(Number(total), Number(a) + Number(b));
      if (total) close(Number(x) + Number(y), 100);
      else assert.ok(x === '—' && y === '—');
    }
    for (const row of units.rows) for (const delta of row.slice(3)) close(Number(delta), 0);
  }
});
test('Independent inlet-to-outlet enthalpy differences close signed duty', () => {
  const o = solve(energy).outputs;
  close(o.mixed, 40);
  close(o.Q, 240);
  close(o.out, 720);
  for (const [, i] of energy.presets) {
    const v = solve(energy, i).outputs;
    close(v.Q, i.a * i.ca * (i.T - i.Ta) + i.b * i.cb * (i.T - i.Tb));
    close(v.residual, 0);
    assert.ok(v.mixed >= Math.min(i.Ta, i.Tb) && v.mixed <= Math.max(i.Ta, i.Tb));
  }
});
