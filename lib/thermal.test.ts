import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saturated, singleEffect, forwardFeed } from './operations/evaporation';
import {
  airState,
  humidity,
  inletGrams,
  relativeHumidity,
  psat,
  psychrometry,
  coolingTower,
} from './operations/air';
import type { Experiment, Inputs } from './operations/model';

function run(e: Experiment, over: Inputs = {}) {
  const r = e.solve({ ...e.example, ...over });
  assert.ok(r.isValid, r.isValid ? '' : r.error);
  return r;
}
function close(x: number, y: number, tol = 1e-8) {
  assert.ok(Math.abs(x - y) <= tol, `${x} ≠ ${y}`);
}
function reject(e: Experiment, ...cases: Inputs[]) {
  for (const change of cases)
    assert.equal(e.solve({ ...e.example, ...change }).isValid, false, JSON.stringify(change));
}

test('Humidity input · round-trip g/kg dry air, altitude and saturated limit', () => {
  for (const T of [10, 30, 45])
    for (const p of [70, 101.325, 110])
      for (const RH of [50, 90, 100]) {
        const i = { T, p, RH };
        const w = inletGrams(i);
        close(relativeHumidity(i, w), RH);
        close(airState(T, w / 1000, p).RH, RH);
        assert.ok(relativeHumidity(i, w * 3) > 100);
      }
});
test('Steam table · absolute pressures, latent heat, interpolation and bounds', () => {
  close(saturated(100).p, 101.42);
  close(saturated(115).latent, 2215.85);
  close(saturated(25).h, 104.83);
  assert.throws(() => saturated(19.99));
  assert.throws(() => saturated(160.001));
});
test('Single effect · hand duty, external steam and independent rating', () => {
  const { outputs: o, warning } = run(singleEffect);
  const q = 1000 * 251.67 + 600 * 2256.4;
  close(o.P, 400);
  close(o.Q1, q);
  close(o.A1, 11.149375);
  close(o.D, q / 2202.1);
  close(o.economy, (600 * 2202.1) / q);
  assert.ok(warning);
  close(run(singleEffect, { F: o.feedCapacity }).outputs.A1, 10);
  close(o.capacity, 0.6 * o.feedCapacity);
  close(run(singleEffect, { A: 20 }).outputs.D, o.D);
  close(run(singleEffect, { t: 100 }).outputs.economy, 2202.1 / 2256.4);
});
test('Two effects · independent vapor search and both body enthalpy balances', () => {
  const o = run(forwardFeed).outputs;
  let lo = 0,
    hi = 600;
  for (let k = 0; k < 64; k++) {
    const v = (lo + hi) / 2;
    const input = (1000 - v) * 419.2 + v * 2256.4;
    const output = 400 * 293.1 + (600 - v) * 2626.1;
    if (input > output) hi = v;
    else lo = v;
  }
  close(o.V1, lo);
  close(o.V2, 600 - lo);
  close(o.x1 * o.L, 10000);
  close(o.D * 2202.1 + 167530, o.L * 419.2 + lo * 2675.6);
  close(o.economy, 1.475307225);
  close(o.A2 * 2 * 30 * 3600, o.Q2);
});
test('Evaporators · impossible targets, driving forces and flash limit', () => {
  for (const e of [singleEffect, forwardFeed])
    reject(e, { x: 25 }, { x: 30 }, { S: 100 }, { t: 110 });
  reject(forwardFeed, { B: 100 }, { B: 105 }, { z: 10.1 });
});
test('Water vapor · ASHRAE curve against independent NIST saturation table', () => {
  for (const [T, p] of [
    [20, 2.339],
    [30, 4.247],
    [40, 7.385],
    [60, 19.946],
  ])
    close(psat(T), p, 0.005);
  assert.throws(() => psat(0));
  assert.throws(() => psat(61));
});
test('Coil · hand balance using tabulated saturation pressures at 30 and 12 °C', () => {
  const o = run(psychrometry).outputs;
  const x = (0.621945 * 2.548) / (101.325 - 2.548),
    y = (0.621945 * 1.403) / (101.325 - 1.403);
  close(o.W, x, 0.000005);
  close(o.drain, x - y, 0.000005);
  close(o.q, -18 * (1.006 + 1.86 * x) - (x - y) * (2501 - 2.326 * 12), 0.02);
  close(o.volume, 0.881, 0.001);
  close(o.dew, 21.39, 0.01);
  close(o.wet, 23.81, 0.01);
  close(o.RH2, 100);
  close(o.dew2, 12);
});
test('Psychrometry · saturation, dew point and fixed moisture limits', () => {
  const a = airState(30, humidity(psat(30), 90), 90);
  close(a.dew, 30);
  close(a.wet, 30);
  for (const out of [25, 45]) {
    const o = run(psychrometry, { out }).outputs;
    close(o.W, o.W2);
    close(o.dew, o.dew2);
    close(o.drain, 0);
  }
  assert.throws(() => airState(30, 0.04, 101.325));
  reject(psychrometry, { RH: 101 }, { T: 10, RH: 10 }, { spray: 1 }, { spray: 1, out: 35 });
});
test('Spray · independent wet bulb energy identity and path points', () => {
  const r = run(psychrometry, { spray: 1, out: 25 }),
    o = r.outputs;
  const star = humidity(psat(o.wet), 101.325);
  close(1.006 * (30 - o.wet) + 1.86 * o.W * (30 - o.wet), (star - o.W) * (2501 - 2.326 * o.wet));
  close(o.H2 - o.H, o.added * 4.186 * o.wet);
  close(o.q, 0);
  assert.ok(o.added > 0);
  for (let k = 0; k <= 100; k++) {
    const s = r.sample(k / 100);
    close(s.H - o.H, (s.W - o.W) * 4.186 * o.wet);
    assert.ok(s.RH <= 100 + 1e-9);
  }
});
test('Chart · pressure shifts every RH curve and includes exact operating states', () => {
  const low = run(psychrometry, { p: 80 }),
    sea = run(psychrometry);
  for (const [r, p] of [
    [low, 80],
    [sea, 101.325],
  ] as const) {
    const rows = r.figures[0].rows;
    for (const [t, sat, , rh75, rh50, rh25] of rows) {
      for (const [w, f] of [
        [sat, 1],
        [rh75, 0.75],
        [rh50, 0.5],
        [rh25, 0.25],
      ] as const)
        close((p * w!) / (621.945 + w!), f * psat(t));
    }
    close(rows.find((row) => row[0] === 30)![7]!, 1000 * r.outputs.W);
    close(rows.find((row) => row[0] === 12)![8]!, 1000 * r.outputs.W2);
  }
  assert.ok(low.outputs.W > sea.outputs.W);
});
test('Tower · measured performance, evaporation and liquid outlet enthalpy', () => {
  const o = run(coolingTower).outputs;
  close(o.range, 11);
  close(o.approach, 6.995, 0.001);
  close(o.eff, 1100 / (40 - o.wet));
  close(o.sensible, 460.46);
  close(o.Q, 4.186 * (400 - o.remaining * 29));
  close(o.loss, 12 * (o.W2 - o.W));
  close(o.T2, 30.885, 0.001);
});
test('Tower · inverse case with chosen saturated discharge', () => {
  // Choose saturated inlet at 20 °C, exhaust at 30 °C. Solve for L from these end states.
  const w = (t: number) => humidity(psat(t), 101.325);
  const load =
    1.006 * 10 +
    w(30) * (2501 + 1.86 * 30) -
    w(20) * (2501 + 1.86 * 20) -
    (w(30) - w(20)) * 4.186 * 25;
  const o = run(coolingTower, {
    T: 20,
    RH: 100,
    cold: 25,
    G: 10,
    L: (10 * load) / (4.186 * 15),
  }).outputs;
  close(o.T2, 30);
  close(o.eff, 75);
  close(o.loss, 10 * (w(30) - w(20)));
});
test('Tower · reject wet bulb pinch and insufficient air', () => {
  reject(coolingTower, { cold: 40 }, { cold: 20 }, { G: 1 }, { T: 29, RH: 100 });
});
for (const e of [singleEffect, forwardFeed, psychrometry, coolingTower]) {
  test(e.name + ' · preset energy and mass residuals', () => {
    for (const [, values] of e.presets) {
      const o = run(e, values).outputs;
      close(o.energy, 0);
      close(o.mass, 0);
      if ('solute' in o) {
        close(o.solute, 0);
        close(o.second, 0);
      }
    }
  });
}
