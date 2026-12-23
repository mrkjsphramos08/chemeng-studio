'use client';

import React, { useMemo } from 'react';
import type { DistillationInputs, DistillationResults } from '@/lib/distillation';
import {
  DEFAULT_DISTILLATION_CONSTRAINTS,
  DistillationDesignConstraints,
  DistillationDesignEvaluation,
  DistillationScenarioComparisonSummary,
  TargetAwareRefluxSensitivityResult,
  evaluateDistillationDesign,
  evaluateDistillationScenarioComparisons,
  generateTargetAwareRefluxSensitivity,
} from '@/lib/distillation-experiment';
import {
  McCabeThieleChart,
  RefluxSensitivityChart,
  ScenarioComparisonPanel,
  VleAndBalanceCharts,
} from './distillation';
import type { SavedDistillationScenario } from './distillation';

export type { SavedDistillationScenario };
export {
  McCabeThieleChart,
  RefluxSensitivityChart,
  VleAndBalanceCharts,
  ScenarioComparisonPanel,
};

interface DistillationChartsProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  savedScenarios: SavedDistillationScenario[];
  onSaveCurrentScenario: (customLabel?: string) => void;
  onRemoveScenario: (id: string) => void;
  onLoadScenario: (inputs: DistillationInputs) => void;
  onClearScenarios: () => void;
  renderSection?: 'all' | 'diagram' | 'secondary';
  designConstraints?: DistillationDesignConstraints;
  designEvaluation?: DistillationDesignEvaluation;
  refluxSensitivity?: TargetAwareRefluxSensitivityResult;
  scenarioComparison?: DistillationScenarioComparisonSummary;
  activeStageNumber?: number | null;
  onHoverStage?: (stageNum: number | null) => void;
}

export function DistillationCharts({
  inputs,
  results,
  savedScenarios,
  onSaveCurrentScenario,
  onRemoveScenario,
  onLoadScenario,
  onClearScenarios,
  renderSection = 'all',
  designConstraints,
  designEvaluation,
  refluxSensitivity,
  scenarioComparison,
  activeStageNumber = null,
  onHoverStage,
}: DistillationChartsProps) {
  const effectiveConstraints = designConstraints ?? DEFAULT_DISTILLATION_CONSTRAINTS;

  const effectiveEvaluation = useMemo(
    () =>
      designEvaluation ??
      evaluateDistillationDesign(inputs, results, effectiveConstraints),
    [designEvaluation, inputs, results, effectiveConstraints]
  );

  const effectiveSensitivity = useMemo(
    () =>
      refluxSensitivity ??
      generateTargetAwareRefluxSensitivity(
        inputs,
        effectiveConstraints,
        effectiveEvaluation
      ),
    [refluxSensitivity, inputs, effectiveConstraints, effectiveEvaluation]
  );

  const effectiveComparison = useMemo(
    () =>
      scenarioComparison ??
      evaluateDistillationScenarioComparisons(
        savedScenarios,
        inputs,
        results,
        effectiveConstraints
      ),
    [scenarioComparison, savedScenarios, inputs, results, effectiveConstraints]
  );

  if (!results.isValid) {
    if (renderSection === 'secondary') return null;
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Resolve composition or operating parameter validation errors above to render the
          McCabe–Thiele diagram and engineering charts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {renderSection !== 'secondary' && (
        <McCabeThieleChart
          inputs={inputs}
          results={results}
          activeStageNumber={activeStageNumber}
          onHoverStage={onHoverStage}
        />
      )}

      {renderSection !== 'diagram' && (
        <>
          <RefluxSensitivityChart
            inputs={inputs}
            results={results}
            constraints={effectiveConstraints}
            sensitivity={effectiveSensitivity}
          />

          <VleAndBalanceCharts inputs={inputs} results={results} />

          <ScenarioComparisonPanel
            inputs={inputs}
            results={results}
            constraints={effectiveConstraints}
            savedScenarios={savedScenarios}
            comparison={effectiveComparison}
            onSaveCurrentScenario={onSaveCurrentScenario}
            onRemoveScenario={onRemoveScenario}
            onLoadScenario={onLoadScenario}
            onClearScenarios={onClearScenarios}
          />
        </>
      )}
    </div>
  );
}
