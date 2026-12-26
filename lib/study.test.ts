import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLatexExpression } from './katex-render';
import { heat, pipe, parallelEffectiveness } from './study/transport';
import { reactor, column } from './study/conversion';
import { gas, flash } from './study/states';
import { control } from './study/control';
import { bindStudy, type Lesson } from './study/model';
import { OPERATING_PRESETS } from './heat-exchanger';
import { FLUID_MECHANICS_PRESETS } from './fluid-mechanics';
import { REACTION_ENGINEERING_PRESETS } from './reaction-engineering';
import { DISTILLATION_PRESETS } from './distillation';
import { THERMO_PVT_PRESETS, THERMO_VLE_PRESETS } from './thermodynamics';
import { PROCESS_CONTROL_PRESETS } from './process-control';

function near(a: number, b: number, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
}

test('Balanced preheater via uniform temperature difference and both enthalpy changes', () => {
  const r = heat.solve(heat.example);
  near(r.Th_out, 60);
  near(r.Tc_out, 60);
  near(r.Q_kW, 4 * 30);
  near(r.LMTD, 30);
  near(r.energyBalanceResidual_W, 0);
  assert.equal(heat.read(heat.example, r).metrics[0][1], '120 kW');
});

test('Parallel reference follows co-current terminal-gap decay and limiting cases', () => {
  for (const ratio of [0, 0.25, 0.5, 1]) {
    for (const n of [0, 1e-10, 1, 5, 100]) {
      const e = parallelEffectiveness(n, ratio);
      near(1 - e - ratio * e, Math.exp(-n * (1 + ratio)));
      assert.ok(e >= 0 && e <= 1 / (1 + ratio));
    }
    near(parallelEffectiveness(100, ratio), 1 / (1 + ratio));
  }
});

test('Pipe example by Hagen–Poiseuille pressure instead of friction factor', () => {
  const r = pipe.solve(pipe.example);
  const v = 0.0005 / (Math.PI * 0.025 ** 2);
  const dp = (32 * 0.02 * 20 * v) / 0.05 ** 2 + (3 * 1000 * v * v) / 2;
  near(r.requiredPumpHead_m, 2 + dp / 9806.65);
  near(r.shaftPower_W, ((2 * 9806.65 + dp) * 0.0005) / 0.8);
  near(r.reynoldsNumber, (1000 * v * 0.05) / 0.02);
  assert.equal(pipe.read(pipe.example, r).metrics[0][1], '2.143 m');
});

test('Stirred reactor exit rate satisfies the mole balance and plug flow gives one e-fold', () => {
  const r = reactor.solve(reactor.example);
  near(r.activeReactor.conversion, 0.5);
  near(r.activeReactor.reactionRate_mol_m3_s * 2, 0.04 * (800 - 400));
  near(r.pfrAtBatchTime.outletConcentration_mol_m3, 800 / Math.E);
  assert.equal(reactor.read(reactor.example, r).metrics[0][1], '50%');
});

test('Column example from product balances and independently stepping section flows', () => {
  const r = column.solve(column.example);
  near(r.materialBalance.distillateFlow_kmol_h, 45);
  near(r.materialBalance.bottomsFlow_kmol_h, 75);
  near(r.materialBalance.lightComponentInFeed_kmol_h, 45 * 0.9 + 75 * 0.1);
  near(r.minimumReflux.minimumRefluxRatio_Rmin!, 0.875);
  let y = 0.9;
  const xs = [];
  for (let n = 0; n < 10; n++) {
    const x = y / (3 - 2 * y);
    xs.push(x);
    if (x <= 0.1) break;
    y = x > 0.4 ? (90 * x + 45 * 0.9) / 135 : (210 * x - 75 * 0.1) / 135;
  }
  assert.equal(xs.length, 7);
  assert.equal(r.stageCalculation.totalTheoreticalStages, 7);
  xs.forEach((x, j) => near(x, r.stageCalculation.stages[j].x_eq));
  assert.equal(column.read(column.example, r).metrics[0][1], '7');
});

test('CO2 worked volume by bisection of the pressure form, independent of the cubic solver', () => {
  const r = gas.solve(gas.example);
  const R = 8.314462618,
    Tc = 304.13,
    Pc = 7377300,
    w = 0.22394;
  const b = (0.0778 * R * Tc) / Pc;
  const k = 0.37464 + 1.54226 * w - 0.26992 * w * w;
  const a = ((0.45724 * (R * Tc) ** 2) / Pc) * (1 + k * (1 - Math.sqrt(320 / Tc))) ** 2;
  let low = 0.0003,
    high = 0.0008;
  for (let n = 0; n < 70; n++) {
    const v = (low + high) / 2;
    if ((R * 320) / (v - b) - a / (v * v + 2 * b * v - b * b) > 4e6) low = v;
    else high = v;
  }
  near(r.totalVolumePR_L, 2000 * low);
  near(r.totalVolumeIdeal_L, (2000 * R * 320) / 4e6);
  assert.equal(gas.read(gas.example, r).metrics[0][1], '1.076 L');
});

test('Binary example satisfies both component equilibria and total feed composition', () => {
  const r = flash.solve(flash.example);
  near(r.tieLineLiquid_xA!, 0.3);
  near(r.tieLineVapor_yA!, 0.5625);
  near(r.vaporMoleFraction_betaV, 8 / 21);
  near(r.bubblePressure_kPa, 90);
  near(r.dewPressureAtComposition_kPa, 750 / 11);
  assert.equal(flash.read(flash.example, r).metrics[0][1], '38.1%');
});

test('Manual step response agrees with analytical delay and one-lag time', () => {
  const r = control.solve(control.example);
  near(r.timeSeries.find((p) => p.time_s === 8)!.processOutput_Y, 40);
  near(r.timeSeries.find((p) => p.time_s === 18)!.processOutput_Y, 56 - 16 / Math.E, 0.00001);
  near(r.metrics.finalTarget_Y, 56);
  near(r.metrics.riseTime_10_90_s!, 10 * Math.log(9), 0.002);
  assert.match(control.read(control.example, r).steps[2][2], /50\.1139/);
});

function verify<I, R extends { isValid: boolean }>(lesson: Lesson<I, R>, presets: { inputs: I }[]) {
  test(lesson.question + ' · plots, trial isolation and equations across presets', () => {
    for (const i of [lesson.example, ...presets.map((p) => p.inputs)]) {
      let applied: I | undefined;
      const snapshot = JSON.stringify(i);
      const result = lesson.solve(i);
      const study = bindStudy(lesson, i, result, (next) => {
        applied = next;
      });
      if (!result.isValid) {
        assert.equal(study.live(), null);
        continue;
      }
      const live = study.live()!;
      assert.doesNotMatch(JSON.stringify(live), /NaN|undefined|Infinity/);
      for (const eq of [study.extra[1], ...live.steps.map((s) => s[1])]) {
        assert.ok(validateLatexExpression(eq, true).valid, eq);
      }
      const { min, value, max } = study.control;
      assert.deepEqual(study.preview(value)?.reading, live);
      for (const x of [min, value, max]) {
        const trial = study.preview(x)!;
        assert.ok(trial);
        for (const fig of [trial.figure, study.analyze()]) {
          assert.ok(fig.rows.some((row) => row[0] === fig.marker));
          fig.rows.forEach((row, j) => {
            assert.equal(row.length, fig.series.length + 1);
            assert.ok(row.every((v) => v === null || Number.isFinite(v)));
            if (j) assert.ok(row[0] > fig.rows[j - 1][0]);
          });
        }
      }
      assert.equal(applied, undefined);
      assert.equal(JSON.stringify(i), snapshot);
      study.preview(max)!.apply();
      assert.deepEqual(applied, lesson.control(i).change(max));
    }
  });
}
verify(heat, OPERATING_PRESETS);
verify(pipe, FLUID_MECHANICS_PRESETS);
verify(reactor, REACTION_ENGINEERING_PRESETS);
verify(column, DISTILLATION_PRESETS);
verify(gas, THERMO_PVT_PRESETS);
verify(flash, THERMO_VLE_PRESETS);
verify(control, PROCESS_CONTROL_PRESETS);

test('Collapsed flash and infeasible column withhold numerical verdicts', () => {
  const i = { ...flash.example, psatA_kPa: 80, psatB_kPa: 80 };
  assert.equal(flash.read(i, flash.solve(i)).metrics[0][1], 'Indeterminate');
  const c = { ...column.example, refluxRatio_R: 0.2 };
  assert.equal(column.read(c, column.solve(c)).metrics[0][1], 'Unresolved');
});
