import type { DistillationResults } from './distillation';

// Equal bore and amount. Use a common linear scale even for the dense root.
export function pistonHeights(ideal: number, actual: number, span: number) {
  const max = Math.max(ideal, actual);
  return [(span * ideal) / max, (span * actual) / max];
}

export function columnLayout(calc: DistillationResults['stageCalculation']) {
  if (!calc.converged || !calc.totalTheoreticalStages) return [];
  // Index corresponds to a real equilibrium step. The last step is in the kettle.
  return calc.stages.slice(0, -1).map((stage, index, all) => ({
    ...stage,
    y: 92 + ((index + 0.5) * 206) / all.length,
  }));
}

export function temperatureColor(t: number, low: number, high: number) {
  const x = Math.max(0, Math.min(1, (t - low) / (high - low || 1)));
  const palette = [
    [17, 112, 185],
    [27, 171, 190],
    [228, 191, 95],
    [240, 125, 49],
    [198, 55, 31],
  ];
  const i = Math.min(3, Math.floor(x * 4));
  return (
    'rgb(' +
    palette[i].map((v, j) => Math.round(v + (palette[i + 1][j] - v) * (4 * x - i))).join(',') +
    ')'
  );
}
