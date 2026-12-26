export interface Figure {
  title: string;
  x: string;
  y: string;
  series: string[];
  rows: [number, ...(number | null)[]][];
  marker: number;
  markerLabel: string;
  note: string;
  steps?: number[];
  dots?: number[];
  discrete?: boolean;
}

export interface Reading {
  model: string;
  conditions: string;
  metrics: [string, string][];
  meaning: string;
  check: string;
  steps: [string, string, string][]; // physical step, equation, numerical substitution
}

export interface Lesson<I, R extends { isValid: boolean }> {
  question: string;
  intuition: string;
  scope: string;
  application: string;
  sources: [string, string][];
  extra: [string, string, string]; // supplementary concept, equation and limits
  problem: string;
  example: I;
  solve: (inputs: I) => R;
  read: (i: I, r: R) => Reading;
  figure: (i: I, r: R, learning: boolean, baseline: I) => Figure;
  control: (i: I) => {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    change: (value: number) => I;
  };
}

// Keep solver work out of Simulate. A trial is local until explicitly applied.
export function bindStudy<I, R extends { isValid: boolean }>(
  lesson: Lesson<I, R>,
  inputs: I,
  result: R,
  load: (inputs: I) => void,
) {
  const { question, intuition, scope, application, sources, extra, problem } = lesson;
  const { change, ...control } = lesson.control(inputs);
  return {
    question,
    intuition,
    scope,
    application,
    sources,
    extra,
    problem,
    control,
    key: JSON.stringify(inputs),
    live: () => (result.isValid ? lesson.read(inputs, result) : null),
    analyze: () => lesson.figure(inputs, result, false, inputs),
    preview: (value: number) => {
      const trial = value === control.value ? inputs : change(value);
      const r = trial === inputs ? result : lesson.solve(trial);
      return r.isValid
        ? {
            reading: lesson.read(trial, r),
            figure: lesson.figure(trial, r, true, inputs),
            apply: () => load(trial),
          }
        : null;
    },
    example: () => lesson.read(lesson.example, lesson.solve(lesson.example)),
    loadExample: () => load({ ...lesson.example }),
  };
}
export type Study = ReturnType<typeof bindStudy>;

export function fmt(n: number | null, digits = 4) {
  if (n === null || !Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  return Math.abs(n) < 0.001 || Math.abs(n) >= 1e6 ? n.toExponential(2) : String(+n.toPrecision(digits));
}

// Always include the exact operating point, even between regular samples.
export function axis(low: number, high: number, ...anchors: number[]) {
  const points = Array.from({ length: 81 }, (_, k) => low + ((high - low) * k) / 80);
  return [...new Set([...points, ...anchors])].sort((a, b) => a - b);
}
export const tex = String.raw;
