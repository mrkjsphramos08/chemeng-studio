'use client';
import { useMemo, useState } from 'react';
import { units, type UnitId } from '@/lib/operations/catalog';
import { bindPlan } from '@/lib/guided/notebook';
import { supplement } from '@/lib/guided/columns';
import { absorption, diffusion } from '@/lib/operations/mass';
import type { Experiment, Inputs, Run } from '@/lib/operations/model';
import { downloadSimulationCsv, type CsvExportSection } from '@/lib/lab-download';
import { LabWorkbenchShell } from '../lab-shared/lab-workbench-shell';
import { LabParameterPanel } from '../lab-shared/lab-parameter-panel';
import { LabMetricCard, LabTelemetryStrip } from '../lab-shared/lab-results-grid';
import { Balance } from './balance';
import { Plot } from '../lab-shared/study/plot';
import { MathBlock } from '../lab-shared/math';
import { InstrumentCanvasFrame } from '../lab-shared/viz/instrument-canvas-frame';
import { Inspect, Notes } from '../lab-shared/viz/bench';
import { BedRig } from './bed-rig';
import { packed, onset } from '@/lib/operations/bed';
import { FilterRig } from './filter-rig';
import { pressure, rate } from '@/lib/operations/filter';
import { DryerRig } from './dryer-rig';
import { dryingRate, kinetics } from '@/lib/operations/drying';
import { MassRig } from './mass-rig';
import type { RigProps } from './hardware';
import { singleEffect, forwardFeed } from '@/lib/operations/evaporation';
import { psychrometry, coolingTower, inletGrams, relativeHumidity } from '@/lib/operations/air';
import { coolingCrystals, evaporativeCrystals } from '@/lib/operations/crystallization';
import { singleStage, crosscurrent } from '@/lib/operations/extraction';
import { EvaporatorRig } from './evaporator-rig';
import { AirRig } from './air-rig';
import { CrystalRig } from './crystal-rig';
import { ExtractionRig, MixingDiagram } from './extraction-rig';
import { NumericDraftInput } from '../lab-shared/numeric-draft-input';

import { electrolysis, polarization } from '@/lib/operations/electrochemistry';
import { surface, pellet } from '@/lib/operations/catalysis';
import { batch, front } from '@/lib/operations/adsorption';
import { recycle, energy } from '@/lib/operations/balances';
import { ElectroRig } from './electro-rig';
import { CatalystRig } from './catalyst-rig';
import { AdsorptionRig } from './adsorption-rig';
import { Flowsheet } from './flowsheet';

const registry: Record<UnitId, [Experiment[], React.ComponentType<RigProps>]> = {
  'fluid-solid': [[packed, onset], BedRig],
  filtration: [[pressure, rate], FilterRig],
  drying: [[dryingRate, kinetics], DryerRig],
  evaporation: [[singleEffect, forwardFeed], EvaporatorRig],
  humidification: [[psychrometry, coolingTower], AirRig],
  crystallization: [[coolingCrystals, evaporativeCrystals], CrystalRig],
  electrochemistry: [[electrolysis, polarization], ElectroRig],
  catalysis: [[surface, pellet], CatalystRig],
  adsorption: [[batch, front], AdsorptionRig],
  balances: [[recycle, energy], Flowsheet],
  extraction: [[singleStage, crosscurrent], ExtractionRig],
  'mass-transfer': [[diffusion, absorption], MassRig],
};
type Snapshot = { inputs: Inputs; run: Run };
function comparison({ run }: Snapshot) {
  return [...run.reading.metrics, ...(run.comparison ?? [])];
}
function csv(exp: Experiment, live: Snapshot, saved: Snapshot[]): CsvExportSection[] {
  const snapshots = [live, ...saved];
  const columns = ['Current', ...saved.map((_, k) => 'Run ' + (k + 1))];
  return [
    {
      title: exp.name + ' · ' + live.run.status,
      headers: ['Input', 'Unit', ...columns],
      rows: exp.fields.map((c) => [
        c.label,
        exp.choices?.[c.key] ? '' : c.unit,
        ...snapshots.map((s) => exp.choices?.[c.key]?.[s.inputs[c.key]] ?? s.inputs[c.key]),
      ]),
    },
    {
      title: 'Operating state',
      headers: ['Status', ...columns],
      rows: [['Condition', ...snapshots.map((s) => s.run.status)]],
    },
    {
      title: 'Run comparison',
      headers: ['Metric', ...columns],
      rows: comparison(live).map(([label], k) => [
        label,
        ...snapshots.map((s) => comparison(s)[k][1]),
      ]),
    },
    {
      title: 'Calculation',
      headers: ['Step', 'Result'],
      rows: [
        ...live.run.reading.steps.map(([label, , result]) => [label, result]),
        ['Balance check', live.run.reading.check],
        ['Assumptions', exp.scope],
      ],
    },
    {
      title: 'Apparatus samples · ' + exp.probe,
      headers: ['Position (%)', ...Object.values(exp.sampleLabels)],
      rows: Array.from({ length: 101 }, (_, k) => {
        const sample = live.run.sample(k / 100);
        return [k, ...Object.keys(exp.sampleLabels).map((key) => sample[key])];
      }),
    },
    ...(live.run.tables ?? []),
    ...live.run.figures.map((f) => ({
      title: f.title,
      headers: [f.x, ...f.series.map((s) => s + ' · ' + f.y)],
      rows: f.rows,
    })),
  ];
}
function Comparison({
  saved,
  live,
  exp,
  load,
  clear,
}: {
  saved: Snapshot[];
  live: Snapshot | null;
  exp: Experiment;
  load: (i: Inputs) => void;
  clear: () => void;
}) {
  const rows = live ? [live, ...saved] : saved;
  return (
    <section className="study-sheet study-intro mt-4" id="saved-runs-section">
      <h3>Compare runs · {exp.name}</h3>
      <p>
        Saved runs stay in this laboratory until you leave or refresh. Export this experiment to
        keep a copy.
      </p>
      {saved.length > 0 && (
        <>
          <div className="overflow-x-auto my-3" tabIndex={0}>
            <table className="text-xs text-right whitespace-nowrap w-full [&_td]:p-2 [&_th]:p-2 [&_tr]:border-b [&_tr]:border-slate-500/20">
              <caption className="sr-only">Operating conditions and results</caption>
              <thead>
                <tr>
                  <th className="text-left">Conditions</th>
                  {live && <th>Current</th>}
                  {saved.map((s, k) => (
                    <th key={k}>
                      <button onClick={() => load(s.inputs)}>Load #{k + 1}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {exp.fields.map((c) => (
                  <tr key={c.key}>
                    <th className="text-left">
                      {c.label} {exp.choices?.[c.key] ? null : '(' + c.unit + ')'}
                    </th>
                    {rows.map((s, j) => (
                      <td key={j}>{exp.choices?.[c.key]?.[s.inputs[c.key]] ?? s.inputs[c.key]}</td>
                    ))}
                  </tr>
                ))}
                {comparison(rows[0]).map(([label], k) => (
                  <tr key={label} className="font-semibold">
                    <th className="text-left">{label}</th>
                    {rows.map((s, j) => (
                      <td key={j}>{comparison(s)[k][1]}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th className="text-left">Condition</th>
                  {rows.map((s, j) => (
                    <td key={j}>{s.run.status}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <button onClick={clear}>Clear {exp.name.toLowerCase()} runs</button>
        </>
      )}
    </section>
  );
}
export default function OperationsLab({ id }: { id: UnitId }) {
  const unit = units.find((u) => u.id === id)!;
  const [modes, Rig] = registry[id];
  const [mode, setMode] = useState(0);
  const exp = modes[mode];
  const [states, setStates] = useState<Record<string, Inputs>>({});
  const [history, setHistory] = useState<Record<string, Snapshot[]>>({});
  const saved = history[exp.id] ?? [];
  const [cursor, setCursor] = useState<number | null>(null);
  const position = cursor ?? exp.start;
  const inputs = states[exp.id] ?? exp.presets[0][1];
  const result = useMemo(() => exp.solve(inputs), [inputs, exp]);
  const live = result.isValid ? { inputs, run: result } : null;
  function update(i: Inputs) {
    setStates({ ...states, [exp.id]: i });
  }
  function load(i: Inputs) {
    update(i);
    setCursor(null);
  }
  function save(s: Snapshot[]) {
    setHistory({ ...history, [exp.id]: s });
  }
  const study = exp.study(inputs, result, load);
  const active = exp.presets.find(([, p]) => exp.fields.every((c) => p[c.key] === inputs[c.key]));
  const ref = live?.run.reading ?? study.example();
  const sample = live?.run.sample(position / 100);
  return (
    <LabWorkbenchShell
      labId={id}
      labTitle={unit.shortTitle}
      labShortTitle={unit.shortTitle}
      labCode={unit.code}
      presets={exp.presets.map(([label]) => ({ id: label, label }))}
      activePresetId={active?.[0] ?? ''}
      onSelectPreset={(label) => load(exp.presets.find(([k]) => label === k)![1])}
      savedRunsCount={saved.length}
      canSaveRun={!!live}
      onSaveRun={() => live && save([...saved, live])}
      canExportCsv={!!live}
      onExportCsv={() =>
        live && downloadSimulationCsv('entrolume-' + exp.id, csv(exp, live, saved))
      }
      onReset={() => load(exp.presets[0][1])}
      parameterPanel={
        <LabParameterPanel
          key={exp.id}
          title={exp.name}
          subtitle="Adjust a slider or type a value in the indicated unit."
          controls={exp.fields.filter((c) => !exp.choices?.[c.key])}
          topSlot={
            (id === 'humidification' || exp.choices) && (
              <div className="grid gap-3 text-xs">
                {exp.choices &&
                  Object.entries(exp.choices).map(([key, options]) => (
                    <label key={key} className="grid gap-1">
                      {exp.fields.find((c) => c.key === key)?.label}
                      <select
                        value={inputs[key]}
                        onChange={(e) => update({ ...inputs, [key]: +e.target.value })}
                        className="rounded p-2 bg-white dark:bg-slate-950 border border-slate-500/40"
                      >
                        {options.map((name, k) => (
                          <option key={name} value={k}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                {inputs.T >= 10 && inputs.T <= 45 && inputs.p >= 70 && inputs.p <= 110 && (
                  <label className="flex items-center justify-between gap-2">
                    Inlet W (g/kg dry air)
                    <NumericDraftInput
                      value={inletGrams(inputs)}
                      formatValue={(n) => (Number.isFinite(n) ? String(+n.toPrecision(8)) : '')}
                      step="any"
                      className="w-24 p-1 text-right rounded bg-white dark:bg-slate-950 border border-slate-500/40"
                      onCommit={(w) =>
                        update({
                          ...inputs,
                          RH: relativeHumidity(inputs, w),
                        })
                      }
                    />
                  </label>
                )}
                {id === 'humidification' && (
                  <span>
                    Entering W sets relative humidity at the current pressure and temperature.
                    Further changes hold RH fixed.
                  </span>
                )}
              </div>
            )
          }
          groups={Array.from(new Set(exp.fields.map((c) => c.group)), (id) => ({
            id,
            title: id.replaceAll('-', ' '),
          }))}
          values={inputs}
          onChange={(key, raw) => update({ ...inputs, [key]: Number(raw) })}
        />
      }
      alerts={
        <div className="space-y-2">
          <div className="study-nav !m-0" role="group" aria-label="Experiment">
            {modes.map((m, k) => (
              <button
                key={m.id}
                aria-pressed={mode === k}
                onClick={() => {
                  setMode(k);
                  setCursor(null);
                }}
              >
                {k ? 'B' : 'A'} · {m.name}
              </button>
            ))}
          </div>
          {(!result.isValid || result.warning) && (
            <p role="alert" className="text-sm border-l-4 border-amber-500 pl-3">
              {result.isValid ? result.warning : result.error}
            </p>
          )}
        </div>
      }
      study={study}
      switchMode={(id) => {
        const index = modes.findIndex((m) => m.id === id);
        if (index >= 0 && index !== mode) {
          setMode(index);
          setCursor(null);
        }
      }}
      guide={bindPlan(
        exp.id,
        exp.presets[0][1],
        inputs,
        load,
        exp.fields,
        live ? supplement(exp.id, live.run) : [],
        exp.choices,
      )}
      simulateContent={
        live &&
        sample && (
          <>
            <LabTelemetryStrip>
              {live.run.reading.metrics.map(([label, value]) => (
                <LabMetricCard key={label} label={label} value={value} subtext="" />
              ))}
            </LabTelemetryStrip>
            <InstrumentCanvasFrame
              title={exp.title}
              statusLabel={live.run.status}
              statusTone={live.run.warning ? 'warning' : 'neutral'}
              exportFilename={'entrolume-' + exp.id}
              showMotionToggle={exp.id !== 'diffusion' && exp.id !== 'batch'}
            >
              <Rig
                key={exp.id}
                exp={exp}
                i={inputs}
                r={live.run}
                s={sample}
                fraction={position / 100}
                move={setCursor}
              />
              <Inspect
                label={exp.probe}
                min={exp === crosscurrent ? 1 : 0}
                max={exp === crosscurrent ? inputs.N : 100}
                value={exp === crosscurrent ? sample.stage : position}
                onChange={
                  exp === crosscurrent
                    ? (n) => setCursor((100 * (n - 1)) / (inputs.N - 1))
                    : setCursor
                }
              >
                {exp.inspect(sample)}
              </Inspect>
              <Notes>{exp.note}</Notes>
            </InstrumentCanvasFrame>
            <div className="study-sheet">
              <Plot key={study.key} data={live.run.figures[0]} />
            </div>
          </>
        )
      }
      analyzeContent={
        <>
          {live && (
            <>
              {live.run.tables?.map((table) => (
                <section key={table.title} className="study-sheet study-intro mt-4 min-w-0">
                  <h3>{table.title}</h3>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label={table.title}
                    className="overflow-x-auto mt-3"
                  >
                    <table className="text-xs text-right whitespace-nowrap w-full [&_td]:p-2 [&_th]:p-2 [&_tr]:border-b [&_tr]:border-slate-500/20">
                      <thead>
                        <tr>
                          {table.headers.map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map(([name, ...cells]) => (
                          <tr key={name}>
                            <th scope="row">{name}</th>
                            {cells.map((v, k) => (
                              <td key={k}>
                                {typeof v === 'number' ? Number(v.toPrecision(6)) : v}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
              <Balance id={exp.id} inputs={inputs} run={live.run} />
              <div className="grid xl:grid-cols-2 gap-4 mt-4" id="study-plots">
                {live.run.figures.slice(1).map((f) => (
                  <div className="study-sheet min-w-0" key={f.title}>
                    <Plot key={study.key} data={f} />
                  </div>
                ))}
              </div>
            </>
          )}
          <Comparison saved={saved} exp={exp} live={live} load={load} clear={() => save([])} />
        </>
      }
      learnContent={{
        reference: (
          <section className="study-sheet study-intro">
            <h2>
              {ref.model} · {live ? 'Current run' : 'Example'}
            </h2>
            <p>{exp.scope}</p>
            {id === 'extraction' && live && <MixingDiagram i={inputs} />}
            {live && <Balance id={exp.id} inputs={inputs} run={live.run} />}
            {ref.steps.map(([title, eq, value]) => (
              <div className="mt-5" key={title}>
                <h3>{title}</h3>
                <MathBlock latex={eq} align="left" />
                <p>{value}</p>
              </div>
            ))}
            <h3 className="mt-6">Symbols and units</h3>
            <p>{exp.definitions}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 mt-4">
              {exp.fields.map((c) => (
                <div key={c.key} className="contents">
                  <dt>{c.symbol}</dt>
                  <dd>
                    {c.label} · {c.unit}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ),
        practice: (
          <div className="study-sheet study-intro">
            <h3>{unit.objective}</h3>
            <p>{exp.practice[0]}</p>
            <details>
              <summary>Check your reasoning</summary>
              <p>{exp.practice[1]}</p>
            </details>
          </div>
        ),
      }}
    />
  );
}
