import { bindStudy, fmt, type Figure, type Lesson, type Reading } from '../study/model';

export type Inputs = Record<string, number>;
export function field(
  key: string,
  label: string,
  symbol: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  group: string,
  helpText?: string,
) {
  return {
    key,
    label,
    symbol,
    unit,
    min,
    max,
    step,
    group: group.replaceAll(' ', '-'),
    helpText,
    inputStep: 'any' as const,
  };
}
export type Run = {
  reading: Reading;
  status: string;
  warning?: string;
  figures: Figure[];
  sample: (fraction: number) => Inputs;
  outputs: Inputs;
  comparison?: [string, string][];
  partition?: [string, string, string, number, string, number, string];
  tables?: { title: string; headers: string[]; rows: (string | number)[][] }[];
};
type Result = ({ isValid: true } & Run) | { isValid: false; error: string };
type Spec = Pick<
  Lesson<Inputs, Result>,
  'question' | 'intuition' | 'application' | 'scope' | 'sources' | 'problem' | 'extra'
> & {
  id: string;
  name: string;
  title: string;
  note: string;
  probe: string;
  start: number;
  fields: ReturnType<typeof field>[];
  choices?: Record<string, string[]>;
  presets: [string, Inputs][];
  example: Inputs;
  trial: string;
  sampleLabels: Record<string, string>;
  inspect: (s: Inputs) => string;
  definitions: string;
  practice: [string, string];
  check?: (i: Inputs) => string | undefined;
  compute: (i: Inputs) => Run;
};
export function experiment(spec: Spec) {
  const solve = (i: Inputs): Result => {
    for (const c of spec.fields) {
      if (!Number.isFinite(i[c.key]) || i[c.key] < c.min || i[c.key] > c.max)
        return {
          isValid: false,
          error: c.label + ' must be between ' + c.min + ' and ' + c.max + ' ' + c.unit + '.',
        };
      if (spec.choices?.[c.key] && !Number.isInteger(i[c.key]))
        return { isValid: false, error: 'Select a valid ' + c.label.toLowerCase() + '.' };
    }
    const error = spec.check?.(i);
    if (error) return { isValid: false, error };
    const run = spec.compute(i);
    if (!Object.values(run.outputs).every(Number.isFinite))
      return { isValid: false, error: 'Calculation outside numerical range.' };
    return { isValid: true, ...run };
  };
  const control = spec.fields.find((c) => c.key === spec.trial)!;
  return {
    ...spec,
    solve,
    study: (i: Inputs, result: Result, load: (v: Inputs) => void) =>
      bindStudy<Inputs, Result>(
        {
          ...spec,
          solve,
          read: (_, r) => {
            if (!r.isValid) throw Error(r.error);
            return r.reading;
          },
          figure: (_, r) => {
            if (!r.isValid) throw Error(r.error);
            return r.figures[0];
          },
          control: (v) => ({
            ...control,
            label: control.label + ' (' + control.unit + ')',
            value: v[spec.trial],
            change: (n) => ({ ...v, [spec.trial]: n }),
          }),
        },
        i,
        result,
        load,
      ),
  };
}
export type Experiment = ReturnType<typeof experiment>;
export const val = (n: number, unit = '') => fmt(n) + (unit ? ' ' + unit : '');
export function plot(
  title: string,
  x: string,
  y: string,
  series: string[],
  points: number[],
  sample: (x: number) => (number | null)[],
  marker: number,
  markerLabel: string,
  note: string,
): Figure {
  const coordinates = points.includes(marker) ? points : [...points, marker].sort((a, b) => a - b);
  return {
    title,
    x,
    y,
    series,
    rows: coordinates.map((p) => [p, ...sample(p)]),
    marker,
    markerLabel,
    note,
  };
}
