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

// Constant bore makes cumulative volume proportional to centreline distance.
// Three straight runs and two semicircular returns in drawing units.
export const train = { left: 177, right: 623, radius: 32, top: 93 };
const { left, right, radius, top } = train;
const run = right - left;
const bend = Math.PI * radius;
const length = 3 * run + 2 * bend;

export function tubePoint(fraction: number) {
  const s = Math.max(0, Math.min(1, fraction)) * length;
  const row = Math.min(2, Math.floor(s / (run + bend)));
  const u = s - row * (run + bend);
  const sign = row === 1 ? -1 : 1;
  const y = top + row * radius * 2;
  if (u <= run) return { x: (row === 1 ? right : left) + sign * u, y };
  const angle = (u - run) / radius;
  return {
    x: (row === 1 ? left : right) + sign * radius * Math.sin(angle),
    y: y + radius * (1 - Math.cos(angle)),
  };
}

export function tubeFraction(x: number, y: number) {
  if ((x < left && y > top + radius) || (x > right && y < top + 3 * radius)) {
    const row = x < left ? 1 : 0;
    const angle = Math.atan2(Math.abs(x - (row ? left : right)), top + (2 * row + 1) * radius - y);
    return (row * (run + bend) + run + angle * radius) / length;
  }
  const row = Math.max(0, Math.min(2, Math.round((y - top) / (2 * radius))));
  const offset = Math.max(0, Math.min(run, x - left));
  return (row * (run + bend) + (row === 1 ? run - offset : offset)) / length;
}
