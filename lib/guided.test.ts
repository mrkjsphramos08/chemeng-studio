import test from 'node:test';
import assert from 'node:assert/strict';
import { heat } from './study/transport';
import { bindStudy, type Lesson } from './study/model';
import { bindPlan, blank, capture, exportTrials, progress, restore } from './guided/notebook';

test('Heat notebook binds exact committed inputs, blocks stale data and resumes separately', () => {
  const i = { ...heat.example, mc: 0.5 };
  const plan = bindPlan('heat', heat.example, i, () => {}, {});
  const study = bindStudy(heat, i, heat.solve(i), () => {});
  const t = capture(plan, 0, study)!;
  assert.equal(t.metrics[0][0], 'Heat duty');
  assert.equal(capture(plan, 1, study), null);
  assert.equal(capture(plan, 0, { ...study, key: JSON.stringify({ ...i, A: 11 }) }), null);
  assert.equal(capture(plan, 0, { ...study, live: () => null }), null);
  i.mc = 1;
  assert.equal(t.inputs.mc, 0.5);
  const n = blank(plan);
  n.trials[0] = t;
  n.stage = 4;
  n.prediction = 'test';
  t.observation = '=1+2';
  assert.deepEqual(restore(plan, JSON.stringify(n)), n);
  assert.equal(exportTrials(plan, n)[0].rows.at(-2)?.[2], "'=1+2");
  assert.equal(progress(n).some(Boolean), false);
  n.trials[0].inputs.A = 19;
  assert.throws(() => restore(plan, JSON.stringify(n)));
  assert.throws(() => restore(plan, '{'));
  assert.throws(() => restore(plan, JSON.stringify({ ...blank(plan), version: 0 })));
});
import { absorption, diffusion } from './operations/mass';
import { packed, onset } from './operations/bed';
import { pressure, rate } from './operations/filter';
import { dryingRate, kinetics } from './operations/drying';
import { singleEffect, forwardFeed } from './operations/evaporation';
import { psychrometry, coolingTower } from './operations/air';
import { coolingCrystals, evaporativeCrystals } from './operations/crystallization';
import { singleStage, crosscurrent } from './operations/extraction';
import { electrolysis, polarization } from './operations/electrochemistry';
import { surface, pellet } from './operations/catalysis';
import { batch, front } from './operations/adsorption';
import { recycle, energy } from './operations/balances';
const ops = [
  diffusion,
  absorption,
  packed,
  onset,
  pressure,
  rate,
  dryingRate,
  kinetics,
  singleEffect,
  forwardFeed,
  psychrometry,
  coolingTower,
  coolingCrystals,
  evaporativeCrystals,
  singleStage,
  crosscurrent,
  electrolysis,
  polarization,
  surface,
  pellet,
  batch,
  front,
  recycle,
  energy,
];
import { activities } from './guided/catalog';
import { supplement } from './guided/columns';
import type { Inputs } from './operations/model';
import { control } from './study/control';
import { PROCESS_CONTROL_PRESETS } from './process-control';
import { gas, flash } from './study/states';
import { pipe } from './study/transport';
import { reactor, column } from './study/conversion';

function near(x: number, y: number, tol = 1e-7) {
  assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), x + ' ≠ ' + y);
}

test('31 distinct mode investigations in 18 laboratories', () => {
  assert.equal(activities.length, 31);
  assert.equal(new Set(activities.map((a) => a.id)).size, 31);
  assert.equal(new Set(activities.map((a) => a.lab)).size, 18);
  assert.equal(activities.reduce((total, a) => total + a.trials.length, 0), 98);
  for (const a of activities) {
    assert.ok(a.trials.length >= 3);
    assert.ok(
      [
        a.prior,
        a.apparatus,
        a.principle,
        a.objective,
        a.analyze,
        a.predict,
        a.calculate,
        a.discuss,
        a.inspect,
      ].every((s) => s.length > 15),
    );
  }
});

const checks: Record<string, (i: Inputs, o: Inputs) => void> = {
  diffusion: (i, o) => near(o.flux * 1e6, (i.D * (i.left - i.right)) / i.length),
  absorption: (i, o) => {
    near(o.ntu, (i.H * i.K) / i.G);
    near(i.G * (i.y - o.outY), i.L * (o.outX - i.x));
  },
  packed: (i, o) => {
    near(o.dp, o.pv + o.pi);
    near(o.pv / i.U, 421.875);
  },
  onset: (i, o) =>
    near(o.dp, i.ratio < 1 ? o.pv + o.pi : (i.rhos - i.rho) * 9.80665 * i.H * (1 - i.e)),
  'constant-pressure': (i, o) => {
    near(o.total - o.Rc, i.R * 1e10);
    near(o.time, 10 * i.V + 10 * i.V ** 2);
  },
  'constant-rate': (i, o) => {
    near(o.V, (o.time * i.Q) / 1e6);
    near(o.time, Math.min(50, (i.limit - 20) / 0.8));
  },
  'drying-rate': (i, o) => {
    near(o.time, o.constant + o.falling);
    near(o.wet, (100 * i.Xt) / (1 + i.Xt));
  },
  kinetics: (i, o) => near(Math.exp(-((o.time / i.tau) ** i.n)), (i.Xt - i.Xe) / (i.X0 - i.Xe)),
  'single-effect': (i, o) => {
    near(o.P, (i.F * i.x) / i.z);
    near(o.Q1, o.A1 * i.U * (i.S - i.T) * 3600);
    near(o.energy, 0);
  },
  'forward-feed': (i, o) => {
    near(o.V1 + o.V2, i.F * (1 - i.x / i.z));
    near(o.A2 * i.U * (i.T - i.B) * 3600, o.Q2);
    near(o.second, 0);
  },
  psychrometry: (i, o) => {
    near(o.W, (0.621945 * o.pv) / (i.p - o.pv));
    near(o.H2, 1.006 * i.out + o.W2 * (2501 + 1.86 * i.out));
  },
  'cooling-tower': (i, o) => {
    near(o.range + o.approach, i.hot - o.wet);
    near(o.Q, i.G * (o.H2 - o.H));
  },
  'cooling-crystals': (i, o) => {
    near(o.liquor + o.solid, i.M);
    near(o.solid, Math.max(0, 400 - 10 * o.sat));
  },
  'solvent-removal': (i, o) => {
    near(o.solid + o.liquor + o.removed, i.M);
    near(o.solid, Math.max(0, 300 - 400 * (1 - i.E / 100)));
  },
  'mixer-settler': (i, o) => {
    near(o.y, i.K * o.x);
    near(o.x * i.F + o.y * i.S, i.X * i.F);
  },
  crosscurrent: (i, o) => {
    near(o.one, 200 / 3);
    near(o.x, i.X / (i.N === 3 ? (1 + 2 / 3) ** 3 : 4 - (i.bias / 100) ** 2));
  },
  electrolysis: (i, o) => {
    near(o.H, (i.j * i.A * i.N * i.f * 36) / (2 * 96485.33212));
    near(o.energy, (i.V * i.N * i.j * i.A * i.t) / 1000);
  },
  polarization: (i, o) => {
    near(o.ohm, i.j * i.R);
    near(o.V - o.ohm - o.a - o.c, 237130 / (2 * 96485.33212));
  },
  surface: (i, o) => {
    near(o.rate, o.k * o.theta);
    near(o.theta / o.free, i.p * o.K);
  },
  pellet: (i, o) => {
    near(o.phi, 2 * i.radius);
    near(o.effective, o.eta * i.k * i.C);
  },
  batch: (i, o) => {
    near(o.q * i.m, i.V * (i.C - o.c));
    near(o.q, i.model ? i.K * o.c ** i.a : (i.q * i.b * o.c) / (1 + i.b * o.c));
  },
  front: (i, o) => {
    near(o.limit, (i.m * i.q) / (i.Q * i.C));
    near(o.held, Math.min(i.t * i.Q * i.C, i.m * i.q));
  },
  recycle: (i, o) => {
    near(o.product + o.purge, i.F);
    near(o.ratio, (o.purge * (100 - i.p)) / i.p / i.F);
    near(o.Ares, 0);
    near(o.Bres, 0);
  },
  energy: (i, o) => {
    near(o.mixed, 32);
    near(o.Q, 10 * i.T - 320);
  },
};
for (const exp of ops)
  test('Guided trials and independent check · ' + exp.id, () => {
    const base = exp.presets[0][1];
    const { targets } = bindPlan(exp.id, base, base, () => {}, exp.fields);
    assert.equal(new Set(targets.map((i) => JSON.stringify(i))).size, targets.length);
    targets.forEach((input, j) => {
      const i: Inputs = input as Inputs;
      assert.deepEqual(Object.keys(i).sort(), exp.fields.map((f) => f.key).sort());
      const r = exp.solve(i);
      if (!r.isValid) assert.fail(r.error);
      const extra = supplement(exp.id, r);
      const plan = bindPlan(exp.id, base, i, () => {}, exp.fields, extra, exp.choices);
      const study = exp.study(i, r, () => {});
      const trial = capture(plan, j, study)!;
      assert.deepEqual(trial.metrics, [...r.reading.metrics, ...extra]);
      assert.ok(study.analyze().rows.length);
      assert.ok(extra.every(([, v]) => !v.includes('—')));
      checks[exp.id](i, r.outputs);
    });
  });
function checkLesson<I extends object, R extends { isValid: boolean }>(
  id: string,
  lesson: Lesson<I, R>,
  check: (i: I, r: R) => void,
  base = lesson.example,
) {
  test('Guided trials and independent check · ' + id, () => {
    const { targets } = bindPlan(id, base, base, () => {}, {});
    targets.forEach((i, j) => {
      assert.deepEqual(Object.keys(i), Object.keys(base));
      const r = lesson.solve(i);
      assert.ok(r.isValid);
      const study = bindStudy(lesson, i, r, () => {});
      assert.ok(study.analyze().rows.length);
      assert.deepEqual(
        capture(
          bindPlan(id, base, i, () => {}, {}),
          j,
          study,
        )?.metrics,
        lesson.read(i, r).metrics,
      );
      check(i, r);
    });
  });
}
checkLesson('heat', heat, (i, r) => {
  near(r.Q_kW, i.mc * i.Cpc_kJ * (r.Tc_out - i.Tc_in));
  near(r.Q_kW, i.mh * i.Cph_kJ * (i.Th_in - r.Th_out));
  near(r.effectiveness, r.Q_kW / (Math.min(i.mc, i.mh) * 4 * 60));
});
checkLesson('pipe', pipe, (i, r) => {
  near(
    r.reynoldsNumber,
    (4 * i.flowRate_L_s * i.density_kg_m3) / (1000 * Math.PI * i.diameter_m * i.viscosity_Pa_s),
  );
  near(r.requiredPumpHead_m, r.majorHeadLoss_m + r.minorHeadLoss_m + i.elevationDiff_m);
});
checkLesson('reactor', reactor, (i, r) => {
  const d = 50 * i.rateConstant_per_s;
  near(r.activeReactor.conversion, i.reactorType === 'cstr' ? d / (1 + d) : 1 - Math.exp(-d));
});
checkLesson('column', column, (i, r) => {
  const minimum = r.minimumReflux.minimumRefluxRatio_Rmin;
  assert.ok(minimum !== null);
  near(minimum, 0.875);
  assert.ok(r.stageCalculation.converged);
  near(r.materialBalance.distillateFlow_kmol_h, 45);
});
checkLesson('gas', gas, (i, r) =>
  near(r.totalVolumePR_L / r.totalVolumeIdeal_L, r.compressibilityFactor_Z),
);
checkLesson('flash', flash, (i, r) => {
  near(r.bubblePressure_kPa, 90);
  near(r.dewPressureAtComposition_kPa, 1 / (0.4 / 150 + 0.6 / 50));
  if (i.systemPressure_kPa === 80) near(r.vaporMoleFraction_betaV!, 0.1 / 0.2625);
});
checkLesson(
  'control',
  control,
  (i, r) => {
    assert.equal(i.disturbanceMagnitude_d, -8);
    near(
      r.metrics.steadyStateError_ess,
      i.setpointTarget_Ysp - r.timeSeries.at(-1)!.processOutput_Y,
    );
    near(r.loopGain_KpKc, i.processGain_Kp * i.controllerGain_Kc);
  },
  PROCESS_CONTROL_PRESETS[2].inputs,
);
