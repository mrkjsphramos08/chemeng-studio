import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REACTION_ENGINEERING_INPUTS,
  calculateReactionEngineering,
} from './reaction-engineering';
import {
  DEFAULT_REACTION_CONSTRAINTS,
  evaluateReactionDesign,
} from './reaction-engineering-experiment';

describe('Reaction Engineering Design Experiment Evaluator', () => {
  it('flags baseline PFR (Da = 1.5, X = 77.69%) as below 80% conversion target while within 2.5 m³ budget', () => {
    const inputs = { ...DEFAULT_REACTION_ENGINEERING_INPUTS };
    const results = calculateReactionEngineering(inputs);
    const evaluation = evaluateReactionDesign(inputs, results, DEFAULT_REACTION_CONSTRAINTS);

    assert.equal(evaluation.inputsAndConstraintsValid, true);
    assert.equal(evaluation.status, 'below_conversion_target');
    assert.equal(evaluation.conversionCheck.pass, false);
    assert.equal(evaluation.budgetCheck.pass, true);
    assert.equal(evaluation.budgetCheck.targetFitsBudget, true);
    assert.ok((evaluation.budgetCheck.requiredForTarget ?? 0) > 1.5);
    assert.ok((evaluation.budgetCheck.requiredForTarget ?? 0) < 2.5);
  });

  it('passes all specs when PFR volume is increased to meet 80% target within 2.5 m³', () => {
    const inputs = {
      ...DEFAULT_REACTION_ENGINEERING_INPUTS,
      reactorVolume_m3: 1.7,
    };
    const results = calculateReactionEngineering(inputs);
    const evaluation = evaluateReactionDesign(inputs, results, DEFAULT_REACTION_CONSTRAINTS);

    assert.equal(evaluation.status, 'meets_all');
    assert.equal(evaluation.conversionCheck.pass, true);
    assert.equal(evaluation.budgetCheck.pass, true);
  });

  it('detects when CSTR cannot fit volume budget for 80% target while PFR would fit', () => {
    const inputs = {
      ...DEFAULT_REACTION_ENGINEERING_INPUTS,
      reactorType: 'cstr' as const,
      reactorVolume_m3: 2.0,
      targetConversion_pct: 80,
    };
    const results = calculateReactionEngineering(inputs);
    const evaluation = evaluateReactionDesign(inputs, results, DEFAULT_REACTION_CONSTRAINTS);

    assert.equal(evaluation.status, 'below_conversion_target');
    assert.equal(evaluation.budgetCheck.targetFitsBudget, false);
    assert.equal(evaluation.pfrWouldFitBudget, true);
    assert.ok(evaluation.interpretations.some((line) => line.includes('Ideal PFR')));
  });

  it('evaluates batch mode against maxBatchTime_s instead of reactor volume', () => {
    const inputs = {
      ...DEFAULT_REACTION_ENGINEERING_INPUTS,
      reactorType: 'batch' as const,
      batchTime_s: 150,
      targetConversion_pct: 80,
    };
    const results = calculateReactionEngineering(inputs);
    const evaluation = evaluateReactionDesign(inputs, results, DEFAULT_REACTION_CONSTRAINTS);

    assert.equal(evaluation.status, 'exceeds_budget');
    assert.equal(evaluation.conversionCheck.pass, true);
    assert.equal(evaluation.budgetCheck.pass, false);
    assert.equal(evaluation.budgetCheck.unit, 's');
  });

  it('flags 100% conversion target as unachievable', () => {
    const inputs = {
      ...DEFAULT_REACTION_ENGINEERING_INPUTS,
      targetConversion_pct: 100,
    };
    const results = calculateReactionEngineering(inputs);
    const evaluation = evaluateReactionDesign(inputs, results, DEFAULT_REACTION_CONSTRAINTS);

    assert.equal(evaluation.status, 'unachievable_target');
    assert.equal(evaluation.conversionCheck.pass, false);
  });
});
