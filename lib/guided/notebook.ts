import { activities, type Conditions } from './catalog';
import type { Reading } from '../study/model';
import type { CsvExportSection } from '../lab-download';

export const stages = [
  'Prepare',
  'Predict',
  'Configure',
  'Experiment',
  'Record',
  'Analyze',
  'Discuss',
  'Conclude',
];
export const version = 1;
type Pairs = [string, string][];
type Field = { key: string; label: string; unit: string };
export function same(a: Conditions, b: Conditions) {
  return (
    Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k])
  );
}
export function bindPlan<I extends object>(
  id: string,
  baseline: I,
  current: I,
  load: (i: I) => void,
  labels: Record<string, string> | Field[],
  extra: Pairs = [],
  choices?: Record<string, string[]>,
) {
  const activity = activities.find((a) => a.id === id)!;
  const targets = activity.trials.map((changes) => ({ ...baseline, ...changes }));
  const varied = Object.keys(baseline).filter((k) => targets.some((i) => i[k] !== targets[0][k]));
  const held = Object.keys(baseline).filter((k) => !varied.includes(k));
  function describe(i: Conditions, keys = Object.keys(i)): Pairs {
    return keys.map((k) => {
      const f = Array.isArray(labels) ? labels.find((f) => f.key === k) : null;
      const label = Array.isArray(labels) ? f?.label : labels[k];
      const choice = choices?.[k]?.[Number(i[k])];
      return [label ?? k, choice ?? [i[k], f?.unit].filter((v) => v !== undefined).join(' ')];
    });
  }
  return {
    activity,
    targets,
    varied,
    held,
    describe,
    extra,
    current: { ...current } as Conditions,
    load: (index: number) => load({ ...targets[index] }),
  };
}
export type Plan = ReturnType<typeof bindPlan>;
export type Trial = {
  inputs: Conditions;
  metrics: Pairs;
  check: string;
  model: string;
  observation: string;
  calculation: string;
};
export function capture(
  plan: Plan,
  index: number,
  study: { key: string; live: () => Reading | null },
): Trial | null {
  if (
    !plan.targets[index] ||
    !same(plan.current, plan.targets[index]) ||
    JSON.stringify(plan.current) !== study.key
  )
    return null;
  const live = study.live();
  if (!live) return null;
  return {
    inputs: { ...plan.current },
    metrics: [...live.metrics, ...plan.extra],
    check: live.check,
    model: live.model,
    observation: '',
    calculation: '',
  };
}
export const blank = (plan: Plan) => ({
  version,
  stage: 0,
  selected: 0,
  prepared: false,
  configured: false,
  prediction: '',
  estimate: '',
  reason: '',
  analysis: '',
  discussion: '',
  conclusion: '',
  trials: plan.targets.map((): Trial | null => null),
});
export type Notebook = ReturnType<typeof blank>;
export const storageKey = (id: string) => 'entrolume:guided:v' + version + ':' + id;
export function restore(plan: Plan, raw: string | null): Notebook {
  if (raw === null) return blank(plan);
  const n: Notebook = JSON.parse(raw);
  const validIndex = (v: number, max: number) => Number.isInteger(v) && v >= 0 && v < max;
  if (
    !n ||
    n.version !== version ||
    !validIndex(n.stage, stages.length) ||
    !validIndex(n.selected, plan.targets.length) ||
    typeof n.prepared !== 'boolean' ||
    typeof n.configured !== 'boolean' ||
    ![n.prediction, n.estimate, n.reason, n.analysis, n.discussion, n.conclusion].every(
      (v) => typeof v === 'string',
    ) ||
    !Array.isArray(n.trials) ||
    n.trials.length !== plan.targets.length ||
    !n.trials.every(
      (t, i) =>
        t === null ||
        (t &&
          t.inputs &&
          same(t.inputs, plan.targets[i]) &&
          [t.model, t.check, t.observation, t.calculation].every((v) => typeof v === 'string') &&
          Array.isArray(t.metrics) &&
          t.metrics.length > 0 &&
          t.metrics.every(
            (p) => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'string'),
          )),
    )
  )
    throw Error('Unrecognized notebook');
  return n;
}
export function progress(n: Notebook) {
  return [
    n.prepared,
    !!(n.prediction.trim() && n.reason.trim()),
    n.configured,
    n.trials.every(Boolean),
    n.trials.every((t) => !!(t?.observation.trim() && t.calculation.trim())),
    !!n.analysis.trim(),
    !!n.discussion.trim(),
    !!n.conclusion.trim(),
  ];
}
function student(text: string) {
  return /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
}
export function exportTrials(plan: Plan, n: Notebook): CsvExportSection[] {
  return n.trials.flatMap((t, i) =>
    t
      ? [
          {
            title: plan.activity.title + ' · Trial ' + (i + 1) + ' · ' + t.model,
            headers: ['Source', 'Quantity', 'Value'],
            rows: [
              ...plan.describe(t.inputs).map((p) => ['Configured', ...p]),
              ...t.metrics.map((p) => ['Simulated', ...p]),
              ['Simulated', 'Model check', t.check],
              ['Student', 'Observation', student(t.observation)],
              ['Student', 'Calculation', student(t.calculation)],
            ],
          },
        ]
      : [],
  );
}
