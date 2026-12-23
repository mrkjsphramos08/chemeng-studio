import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBinaryVLE,
  calculatePureFluidPVT,
} from './thermodynamics';
import {
  DEFAULT_PVT_CONSTRAINTS,
  DEFAULT_VLE_CONSTRAINTS,
  evaluatePVTDesign,
  evaluateVLEDesign,
} from './thermodynamics-experiment';

describe('Thermodynamics Design Experiment Evaluators', () => {
  it('flags moderate-pressure CO2 (60 bar, Z ≈ 0.695) as requiring Real-Gas EOS beyond 5% ideal tolerance', () => {
    const res = calculatePureFluidPVT({
      fluidId: 'CO2',
      temperature_K: 320,
      pressure_Pa: 60e5,
      moles_n: 1,
      rootPreference: 'vapor',
    });
    const ev = evaluatePVTDesign(res, DEFAULT_PVT_CONSTRAINTS);

    assert.equal(ev.inputsAndConstraintsValid, true);
    assert.equal(ev.status, 'eos_required');
    assert.equal(ev.idealGasCheck.pass, false);
    assert.equal(ev.pressureCheck.pass, true);
    assert.ok((ev.idealGasCheck.absDeviation_pct ?? 0) > 25);
  });

  it('approves low-pressure CO2 (1 bar, 350 K) as ideal-gas valid within 5% tolerance', () => {
    const res = calculatePureFluidPVT({
      fluidId: 'CO2',
      temperature_K: 350,
      pressure_Pa: 1e5,
      moles_n: 1,
      rootPreference: 'vapor',
    });
    const ev = evaluatePVTDesign(res, DEFAULT_PVT_CONSTRAINTS);

    assert.equal(ev.status, 'meets_all');
    assert.equal(ev.idealGasCheck.pass, true);
    assert.equal(ev.pressureCheck.pass, true);
  });

  it('flags high-pressure N2 (250 bar) as failing both ideal-gas and 100 bar rating', () => {
    const res = calculatePureFluidPVT({
      fluidId: 'N2',
      temperature_K: 300,
      pressure_Pa: 250e5,
      moles_n: 1,
      rootPreference: 'vapor',
    });
    const ev = evaluatePVTDesign(res, DEFAULT_PVT_CONSTRAINTS);

    assert.equal(ev.status, 'fails_both');
    assert.equal(ev.idealGasCheck.pass, false);
    assert.equal(ev.pressureCheck.pass, false);
  });

  it('evaluates equimolar two-phase VLE flash (xA=0.5, PsatA=125, PsatB=50, Psys=80) cleanly', () => {
    const res = calculateBinaryVLE({
      liquidMoleFraction_xA: 0.5,
      psatA_kPa: 125,
      psatB_kPa: 50,
      systemPressure_kPa: 80,
    });
    const ev = evaluateVLEDesign(res, DEFAULT_VLE_CONSTRAINTS);

    assert.equal(ev.inputsAndConstraintsValid, true);
    assert.equal(ev.flashCheck.isTwoPhase, true);
    assert.equal(ev.flashCheck.pass, true);
    assert.ok((ev.purityCheck.actual_yA ?? 0) > 0.6);
  });

  it('detects compressed liquid single-phase VLE state as outside flash window', () => {
    const res = calculateBinaryVLE({
      liquidMoleFraction_xA: 0.85,
      psatA_kPa: 140,
      psatB_kPa: 45,
      systemPressure_kPa: 135,
    });
    const ev = evaluateVLEDesign(res, DEFAULT_VLE_CONSTRAINTS);

    assert.equal(ev.flashCheck.isTwoPhase, false);
    assert.equal(ev.flashCheck.pass, false);
    assert.equal(ev.status, 'outside_flash_window');
  });
});
