import test from 'node:test';
import assert from 'node:assert/strict';
import { absorption, diffusion, column } from './operations/mass';
import type { Experiment, Inputs } from './operations/model';

function close(a: number, b: number, t = 1e-10) {
  assert.ok(Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
}
function solve(e: Experiment, i: Inputs = e.example) {
  const r = e.solve(i);
  assert.ok(r.isValid, r.isValid ? '' : r.error);
  return r;
}
test('Diffusion · mm and 10⁻⁹ m²/s scale, signed gradient and zero', () => {
  const r = solve(diffusion);
  close(r.outputs.flux, 1e-4, 1e-14);
  close(r.sample(0.5).C, 35);
  close(solve(diffusion, { ...diffusion.example, left: 10, right: 60 }).outputs.flux, -1e-4, 1e-14);
  close(solve(diffusion, { ...diffusion.example, left: 10 }).outputs.flux, 0);
});
test('Absorption · constant driving force and close slopes', () => {
  for (const m of [2, 2 - 1e-13]) {
    const r = solve(absorption, { ...absorption.example, m });
    close(r.outputs.outY, 0.02 / 3);
    close(r.outputs.outX, 0.02 / 3);
    close(r.outputs.htu, 1);
    close(r.outputs.ntu, 2);
  }
});
test('Absorption · independent trapezoidal quadrature of NTU and volume source', () => {
  for (const [, i] of absorption.presets) {
    const { outputs: o, sample } = column(i);
    let n = 0,
      S = 0;
    for (let j = 0; j <= 4000; j++) {
      const y = o.outY + ((i.y - o.outY) * j) / 4000;
      const x = i.x + (i.G / i.L) * (y - o.outY),
        w = (j === 0 || j === 4000 ? 0.5 : 1) / 4000;
      n += (w * (i.y - o.outY)) / (y - i.m * x);
      S += w * i.H * i.K * sample(j / 4000).drive;
    }
    close(n, (i.K * i.H) / i.G, 1e-6);
    close(S, i.G * (i.y - o.outY), 1e-8);
    close(o.balance, 0);
    close(sample(1).Y, i.y);
    close(sample(0).X, i.x);
  }
});
test('Absorption · reject equilibrium or stripping feeds', () => {
  for (const x of [0.01, 0.009])
    assert.equal(absorption.solve({ ...absorption.example, y: 0.018, x }).isValid, false);
});

import { packed, onset } from './operations/bed';
test('Ergun · independently tabulated SI terms for water and 1 mm beads', () => {
  const o = solve(packed).outputs;
  close(o.pv, 4218.75);
  close(o.pi, 820.3125);
  close(o.gradient, 10078.125);
  close(o.re, 10);
  close(solve(packed, { ...packed.example, U: 0 }).outputs.dp, 0);
});
test('Onset · bisection and pressure plateau', () => {
  let l = 0,
    h = 0.1;
  for (let j = 0; j < 60; j++) {
    const u = (l + h) / 2;
    if (843750 * u + 16406250 * u * u < 8825.985) l = u;
    else h = u;
  }
  const o = solve(onset).outputs;
  close(o.umf, h);
  close(o.dp, 4412.9925);
  for (const ratio of [0.5, 1, 1.2]) {
    const r = solve(onset, { ...onset.example, ratio });
    close(r.outputs.dp, ratio < 1 ? 421875 * ratio * h + 8203125 * (ratio * h) ** 2 : o.weight);
    assert.equal(
      r.status,
      ratio < 1 ? 'Fixed bed' : ratio === 1 ? 'Incipient fluidization' : 'Fluidized · ideal support',
    );
  }
  assert.equal(onset.solve({ ...onset.example, rhos: 1000 }).isValid, false);
});

import { pressure, rate } from './operations/filter';
test('Constant pressure · cloth and cake each require 10 s, independent time integral', () => {
  const r = solve(pressure);
  close(r.outputs.time, 20);
  close(r.outputs.B, 10000);
  close(r.outputs.S, 1e7);
  close(r.outputs.q, 1 / 30000);
  for (const f of [0, 0.1, 0.5, 1]) {
    const s = r.sample(f);
    close(s.t, 1e4 * s.V + 1e7 * s.V * s.V);
    close(s.Rc, 2e13 * s.V);
  }
  close(solve(pressure, { ...pressure.example, C: 0 }).outputs.time, 10);
  close(solve(pressure, { ...pressure.example, A: 0.02 }).outputs.time, 7.5);
});
test('Constant rate · end point, limited batch, blocked pump and clean solvent', () => {
  const r = solve(rate);
  close(r.outputs.p, 60000);
  close(r.outputs.time, 50);
  const o = solve(rate, { ...rate.example, limit: 40 }).outputs;
  close(o.p, 40000);
  close(o.time, 25);
  close(o.V, 0.0005);
  close(o.m, 0.01);
  assert.equal(rate.solve({ ...rate.example, limit: 10 }).isValid, false);
  close(solve(rate, { ...rate.example, C: 0, limit: 20 }).outputs.p, 20000);
});

import { dryingRate, kinetics } from './operations/drying';
import { units } from './operations/catalog';
import { parseViewFromSearch, buildViewUrl } from './navigation';
import katex from 'katex';
test('Drying · independent period times and mass inventory', () => {
  const o = solve(dryingRate);
  close(o.outputs.time, 2 + 1.5 * Math.log(3));
  close(o.sample(2 / o.outputs.time).X, 0.4);
  close(o.sample(1).mass, 2.4);
  close(o.sample(1).wet, 100 / 6);
  close(o.sample(1).removed, 1.2);
  close(solve(dryingRate, { ...dryingRate.example, Xt: 0.6 }).outputs.time, 1);
  close(solve(dryingRate, { ...dryingRate.example, X0: 0.3 }).outputs.time, 1.5 * Math.log(2));
  const invalid: Inputs[] = [{ Xt: 0.1 }, { Xt: 0.05 }, { Xt: 0.9 }, { Xc: 0.1 }];
  for (const change of invalid)
    assert.equal(dryingRate.solve({ ...dryingRate.example, ...change }).isValid, false);
});
test('Thin layer · independent target inversion and Newton limit', () => {
  const r = solve(kinetics);
  close(r.outputs.time, 2 * Math.sqrt(Math.log(4)));
  close(r.outputs.newton, 2 * Math.log(4));
  close(r.sample(1).X, 0.3);
  const limit = solve(kinetics, { ...kinetics.example, n: 1 });
  close(limit.outputs.newton, limit.outputs.time);
  assert.equal(kinetics.solve({ ...kinetics.example, Xt: 0.1 }).isValid, false);
});
test('All expansion routes round trip', () => {
  for (const u of units) assert.equal(parseViewFromSearch(buildViewUrl(u.id).slice(1)), u.id);
});
for (const e of [diffusion, absorption, packed, onset, pressure, rate, dryingRate, kinetics]) {
  test(e.name + ' · reject missing, nonfinite and out-of-range controls', () => {
    for (const c of e.fields) {
      for (const v of [NaN, Infinity, c.min - 1, c.max + 1])
        assert.equal(e.solve({ ...e.example, [c.key]: v }).isValid, false);
      const incomplete = { ...e.example };
      delete incomplete[c.key];
      assert.equal(e.solve(incomplete).isValid, false);
    }
  });
  test(e.name + ' · preset coverage, finite probes and exact plot markers', () => {
    assert.equal(new Set(e.presets.map(([name]) => name)).size, e.presets.length);
    for (const [, i] of e.presets) {
      const r = solve(e, i);
      assert.deepEqual(Object.keys(i).sort(), e.fields.map((c) => c.key).sort());
      assert.deepEqual(Object.keys(e.sampleLabels).sort(), Object.keys(r.sample(0.5)).sort());
      for (const f of [0, 0.01, 0.5, 0.75, 1])
        assert.ok(Object.values(r.sample(f)).every(Number.isFinite));
      for (const fig of r.figures) {
        assert.ok(fig.rows.some((row) => row[0] === fig.marker));
        for (const [k, row] of fig.rows.entries()) {
          assert.equal(row.length, fig.series.length + 1);
          assert.ok(
            row.every((v, j) => Number.isFinite(v) || (v === null && fig.dots?.includes(j - 1))),
          );
          if (k) assert.ok(row[0] > fig.rows[k - 1][0]);
        }
      }
    }
  });
  test(e.name + ' · isolated explorer, loaded example and strict math rendering', () => {
    const i = e.presets[0][1];
    let loaded: Inputs | undefined;
    const study = e.study(i, e.solve(i), (v) => {
      loaded = v;
    });
    const c = study.control,
      trial = study.preview(c.value === c.max ? c.min : c.max);
    assert.ok(trial);
    assert.equal(loaded, undefined);
    trial.apply();
    assert.notEqual(loaded![e.trial], i[e.trial]);
    study.loadExample();
    assert.deepEqual(loaded, e.example);
    for (const latex of [e.extra[1], ...study.example().steps.map((s) => s[1])])
      katex.renderToString(latex, { strict: 'error', throwOnError: true });
  });
}
test('Pressure ceiling · distinguish initial stall, exact arrival and loss of permeability', () => {
  assert.equal(rate.solve({ ...rate.example, limit: 20 }).isValid, false);
  const r = solve(rate, { ...rate.example, limit: 60 });
  assert.equal(r.warning, undefined);
  close(r.outputs.V, 0.001);
  const low = solve(pressure, { ...pressure.example, alpha: 10, C: 100, V: 3, A: 0.005, P: 10, mu: 5 });
  close(low.outputs.V, 0.003);
  assert.ok(low.outputs.q < low.sample(0.5).q);
});
test('Drying · phase boundaries and flux continuity', () => {
  const r = solve(dryingRate);
  const p = r.outputs.constant / r.outputs.time;
  close(r.sample(p - 1e-9).rate, r.sample(p + 1e-9).rate, 1e-8);
  close(solve(dryingRate, { ...dryingRate.example, X0: 0.4 }).outputs.constant, 0);
  close(solve(dryingRate, { ...dryingRate.example, Xt: 0.4 }).outputs.falling, 0);
  close(solve(kinetics).sample(0).removed, 0);
});
test('Absorber · bounded concentrations across gas and liquid capacity limits', () => {
  for (const G of [1, 4])
    for (const L of [4, 12])
      for (const m of [0.5, 2])
        for (const K of [0.1, 4]) {
          const r = solve(absorption, { ...absorption.example, G, L, m, K, y: 0.03, H: 4 });
          assert.ok(r.outputs.eff >= 0 && r.outputs.eff <= 100);
          for (let j = 0; j <= 100; j++) {
            const s = r.sample(j / 100);
            assert.ok(s.Y >= s.star && s.X >= 0 && s.X < 0.04);
            close(s.Y - s.star, s.drive);
          }
        }
});
test('Ergun · run dot reflects the controlled flow rather than onset', () => {
  for (const e of [packed, onset])
    for (const [, i] of e.presets) {
      const r = solve(e, i);
      const dots = r.figures[0].rows.filter((row) => row[3] !== null);
      assert.equal(dots.length, 1);
      close(dots[0][0], r.outputs.U * 1000);
      close(dots[0][3]!, r.outputs.dp);
    }
});
