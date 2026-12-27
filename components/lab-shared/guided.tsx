'use client';
import { useEffect, useState, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  Download,
  NotebookPen,
} from 'lucide-react';
import { forLab } from '@/lib/guided/catalog';
import {
  blank,
  capture,
  exportTrials,
  progress,
  restore,
  same,
  stages,
  storageKey,
  type Plan,
  type Notebook,
} from '@/lib/guided/notebook';
import { downloadSimulationCsv } from '@/lib/lab-download';
import type { Study } from '@/lib/study/model';
import './guided.css';

type Props = {
  plan: Plan;
  study: Study;
  switchMode?: (id: string) => void;
  open: (tab: 'simulate' | 'analyze' | 'learn', section?: number) => void;
};
function pointTo(id?: string) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('guide', id);
  else url.searchParams.delete('guide');
  window.history.replaceState(window.history.state, '', url);
}
export function Guide(props: Props) {
  const { activity: a } = props.plan;
  const list = forLab(a.lab);
  const [active, setActive] = useState(false);
  const [recent, setRecent] = useState('');
  const marker = 'entrolume:last-guide:' + a.lab;
  const initial = useRef(props.switchMode);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('guide');
    const frame = requestAnimationFrame(() => {
      try {
        setRecent(localStorage.getItem(marker) ?? '');
      } catch {}
      if (id && forLab(a.lab).some((item) => item.id === id)) {
        initial.current?.(id);
        setActive(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [a.lab, marker]);
  useEffect(() => {
    if (active) {
      pointTo(a.id);
      try {
        localStorage.setItem(marker, a.id);
      } catch {}
    }
  }, [active, a.id, marker]);
  function start(id: string) {
    props.switchMode?.(id);
    setActive(true);
    setRecent(id);
  }
  const last = list.find((x) => x.id === recent);
  return (
    <section className="guide" aria-label="Laboratory activity" data-testid="guide">
      <div className="g-row">
        <div className="g-switch" role="group" aria-label="Laboratory mode">
          <button
            aria-pressed={!active}
            onClick={() => {
              setActive(false);
              setRecent(a.id);
              pointTo();
            }}
          >
            Explore
          </button>
          <button aria-pressed={active} onClick={() => !active && start(a.id)}>
            <NotebookPen size={15} /> Guided experiment
          </button>
        </div>
        {active && list.length > 1 && (
          <select aria-label="Guided activity" value={a.id} onChange={(e) => start(e.target.value)}>
            {list.map((x) => (
              <option key={x.id} value={x.id}>
                {x.mode}
              </option>
            ))}
          </select>
        )}
        {!active &&
          (last ? (
            <button className="g-link" onClick={() => start(last.id)}>
              Resume · {last.mode} <ArrowRight size={14} />
            </button>
          ) : (
            <span className="g-sub hidden md:inline">
              {a.title} · {a.minutes} min
            </span>
          ))}
      </div>
      {active && <Journal key={a.id} {...props} />}
    </section>
  );
}

function readNotebook(plan: Plan) {
  try {
    return {
      book: restore(plan, localStorage.getItem(storageKey(plan.activity.id))),
      blocked: false,
    };
  } catch {
    return { book: blank(plan), blocked: true };
  }
}
function Journal({ plan, study, open }: Props) {
  const { activity: a, targets, varied, held, describe } = plan;
  const [{ book: n, blocked }, setState] = useState(() => readNotebook(plan));
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  const [fold, setFold] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const key = storageKey(a.id);
  const { stage: s, selected: j, trials } = n;
  const done = progress(n);
  const count = trials.filter(Boolean).length;
  const current = capture(plan, j, study);
  const liveTrial = trials.findIndex((t) => t && same(plan.current, t.inputs));
  const names = (k: number) =>
    describe(targets[k], varied)
      .map((p) => p.join(' '))
      .join(' · ');
  function update(patch: Partial<Notebook>, notice = '', force = false) {
    const book = { ...n, ...patch };
    if (!blocked || force) {
      try {
        localStorage.setItem(key, JSON.stringify(book));
        setFailed(false);
      } catch {
        setFailed(true);
      }
    }
    setState({ book, blocked: blocked && !force });
    setMessage(notice);
  }
  function go(stage: number) {
    update({ stage });
    setFold(false);
    if (stage === 5) open('analyze');
    if (stage === 2 || stage === 3) open('simulate');
    requestAnimationFrame(() => {
      root.current?.focus({ preventScroll: true });
      root.current?.scrollIntoView({ block: 'start' });
    });
  }
  function view(tab: 'learn' | 'analyze' | 'simulate', section?: number) {
    open(tab, section);
    setFold(true);
    requestAnimationFrame(() =>
      document.getElementById('stage-panel-' + tab)?.scrollIntoView({ block: 'start' }),
    );
  }
  function load(k: number, tab: 'simulate' | 'analyze' = 'simulate') {
    if (
      !same(plan.current, targets[k]) &&
      !window.confirm(
        'Replace the current controls with trial ' +
          (k + 1) +
          '? Unrecorded settings will be lost. Saved runs and notebook entries stay intact.',
      )
    )
      return;
    plan.load(k);
    open(tab);
    update(
      { selected: k, configured: n.configured || k === 0 },
      'Trial ' + (k + 1) + ' loaded. Check the live readings below.',
    );
  }
  function record() {
    const snapshot = capture(plan, j, study);
    if (!snapshot) return;
    const old = trials[j];
    if (
      old &&
      !confirm(
        'Replace trial ' +
          (j + 1) +
          ' with the current simulation? Your notes and calculation will be retained.',
      )
    )
      return;
    const next = [...trials];
    next[j] = {
      ...snapshot,
      observation: old?.observation ?? '',
      calculation: old?.calculation ?? '',
    };
    update(
      { trials: next, configured: n.configured || j === 0 },
      'Trial ' + (j + 1) + (old ? ' replaced.' : ' recorded.') + ' Review it in Record.',
    );
  }
  function field(label: string, value: string, change: (v: string) => void) {
    return (
      <label className="g-field">
        {label}
        <textarea rows={2} value={value} onChange={(e) => change(e.target.value)} />
      </label>
    );
  }
  const notebook = (
    <>
      <div className="g-row">
        <b>
          Trial data · {count}/{targets.length} recorded
        </b>
        <button
          disabled={!count}
          onClick={() =>
            downloadSimulationCsv('entrolume-' + a.id + '-trials', exportTrials(plan, n))
          }
        >
          <Download size={14} /> Trial CSV
        </button>
      </div>
      {!count ? (
        <p>No trials yet. Load a condition in Experiment and record its live result.</p>
      ) : (
        <>
          <span className="g-sub">
            Scroll across for all simulated readings and student entries.
          </span>
          <div className="g-table" tabIndex={0} role="region" aria-label="Compare recorded trials">
            <table>
              <thead>
                <tr>
                  <th>Trial</th>
                  {varied.map((k) => (
                    <th key={k}>Input · {describe(targets[0], [k])[0][0]}</th>
                  ))}
                  {trials
                    .find((t) => t)
                    ?.metrics.map(([m]) => (
                      <th key={m}>Simulated · {m}</th>
                    ))}
                  <th>Student observation</th>
                  <th>Student calculation</th>
                </tr>
              </thead>
              <tbody>
                {trials.map(
                  (t, k) =>
                    t && (
                      <tr key={k}>
                        <th>{k + 1}</th>
                        {describe(t.inputs, varied).map(([label, v]) => (
                          <td key={label}>{v}</td>
                        ))}
                        {t.metrics.map(([label, v]) => (
                          <td key={label}>{v}</td>
                        ))}
                        <td>{t.observation || '—'}</td>
                        <td>{t.calculation || '—'}</td>
                      </tr>
                    ),
                )}
              </tbody>
            </table>
          </div>
          {trials.map(
            (t, k) =>
              t && (
                <details key={k} className="g-details">
                  <summary>
                    Trial {k + 1} · {names(k)} ·{' '}
                    {t.observation.trim() && t.calculation.trim() ? 'Notes entered' : 'Add notes'}
                  </summary>
                  <p>
                    {t.model} ·{' '}
                    {describe(t.inputs)
                      .map((p) => p.join(' '))
                      .join(' · ')}
                  </p>
                  <p>Model check · {t.check}</p>
                  <p>Simulated · {t.metrics.map((p) => p.join(' ')).join(' · ')}</p>
                  {field('Observation · ' + a.inspect, t.observation, (v) =>
                    update({
                      trials: trials.map((r, i) => (i === k ? { ...t, observation: v } : r)),
                    }),
                  )}
                  {field('Your calculation · ' + a.calculate, t.calculation, (v) =>
                    update({
                      trials: trials.map((r, i) => (i === k ? { ...t, calculation: v } : r)),
                    }),
                  )}
                  <div className="g-actions">
                    <button onClick={() => load(k, 'analyze')}>Load in Analyze</button>
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            'Remove trial ' +
                              (k + 1) +
                              ' including its observation and calculation?',
                          )
                        )
                          update(
                            { trials: trials.map((r, i) => (i === k ? null : r)) },
                            'Trial removed.',
                          );
                      }}
                    >
                      Remove trial
                    </button>
                  </div>
                </details>
              ),
          )}
        </>
      )}
    </>
  );
  return (
    <div ref={root} tabIndex={-1} className="g-book" data-testid={'guide-' + a.id}>
      <div className="g-row">
        <div>
          <span className="g-sub">
            {a.level} · {a.minutes} min · {count}/{targets.length} trials
          </span>
          <h2>{a.title}</h2>
        </div>
        <button aria-expanded={!fold} onClick={() => setFold(!fold)}>
          {fold ? 'Show ' + stages[s] : 'Collapse'} <ChevronDown size={15} />
        </button>
      </div>
      <nav aria-label="Experiment stages">
        {stages.map((title, k) => (
          <button key={title} aria-current={s === k ? 'step' : undefined} onClick={() => go(k)}>
            {done[k] ? (
              <>
                <Check size={13} />
                <span className="sr-only">Complete </span>
              </>
            ) : (
              k + 1
            )}{' '}
            {title}
          </button>
        ))}
      </nav>
      {(blocked || failed) && (
        <p role="alert">
          {blocked
            ? 'Could not read the local notebook. Saving is paused to protect existing data. Reset only to discard it.'
            : 'Storage unavailable or full. Changes are in memory only. Export before leaving.'}
        </p>
      )}
      {!fold && (
        <div className="g-body">
          {s === 0 && (
            <>
              <p>
                <strong>Objective</strong> · {a.objective}
              </p>
              <p>
                <strong>Before you begin</strong> · {a.prior}
              </p>
              <p>{a.apparatus}</p>
              <p className="g-equation">{a.principle}</p>
              <p className="g-sub">
                Complete all eight sections in any order. Record {targets.length} trials and add an
                observation and calculation for each. Only the numerical prediction is optional.
              </p>
              <details>
                <summary>Assumptions, references &amp; scope</summary>
                <p>{study.scope}</p>
                <p>
                  Virtual readings only. Physical equipment requires separate laboratory training,
                  hazard controls and supervision.
                </p>
                {study.sources.map(([title, url]) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    {title} ↗
                  </a>
                ))}
              </details>
              <div className="g-actions">
                <button onClick={() => view('learn', 1)}>
                  <BookOpenCheck size={15} /> Learn &amp; Theory · Equations
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={n.prepared}
                    onChange={(e) => update({ prepared: e.target.checked })}
                  />{' '}
                  Preparation reviewed
                </label>
              </div>
            </>
          )}
          {s === 1 && (
            <>
              {field(a.predict, n.prediction, (prediction) => update({ prediction }))}
              {field('Numerical estimate with units (optional)', n.estimate, (estimate) =>
                update({ estimate }),
              )}
              {field('What principle supports your prediction?', n.reason, (reason) =>
                update({ reason }),
              )}
            </>
          )}
          {s === 2 && (
            <>
              <p>
                <strong>{a.mode}</strong> · Use trial 1 as your starting point. Change only the
                listed inputs between trials.
              </p>
              <ol>
                {targets.map((_, k) => (
                  <li key={k}>{names(k)}</li>
                ))}
              </ol>
              <p>
                <strong>Hold constant</strong> ·{' '}
                {describe(targets[0], held)
                  .map((p) => p.join(' '))
                  .join(' · ')}
              </p>
              <p>
                <strong>Observe</strong> · {a.inspect}
              </p>
              <button onClick={() => load(0)}>Load initial conditions</button>
            </>
          )}
          {s === 3 && (
            <>
              <p>
                {a.inspect} Record the calculated operating point, independent of the illustration
                or probe position.
              </p>
              <div className="g-actions">
                {targets.map((_, k) => (
                  <button key={k} aria-pressed={j === k} onClick={() => update({ selected: k })}>
                    {trials[k] && <Check size={14} />}Trial {k + 1}
                  </button>
                ))}
              </div>
              <p>
                <b>{names(j)}</b>
              </p>
              <div className="g-actions">
                <button onClick={() => load(j)}>Load trial {j + 1}</button>
                <button className="g-primary" disabled={!current} onClick={record}>
                  {trials[j] ? 'Replace' : 'Record'} trial {j + 1}
                </button>
                <button onClick={() => view('simulate')}>Inspect apparatus ↓</button>
              </div>
              {!current ? (
                <p role="status">
                  {!study.live()
                    ? 'Invalid operating point. Check the warnings or reload this trial.'
                    : 'Match all inputs before recording. Change ' +
                      describe(
                        targets[j],
                        Object.keys(targets[j]).filter((k) => targets[j][k] !== plan.current[k]),
                      )
                        .map((p) => p.join(' to '))
                        .join(' · ')}
                </p>
              ) : (
                <p className="g-sub">
                  Simulated · {current.metrics.map((p) => p.join(' ')).join(' · ')}
                </p>
              )}
            </>
          )}
          {s === 4 && (
            <>
              <p>Open each trial and enter both fields. Use units in your calculations.</p>
              {notebook}
            </>
          )}
          {s === 5 && (
            <>
              <p>{a.calculate}</p>
              <p>
                {liveTrial < 0
                  ? 'The live controls differ from your recorded trials. Load a trial to inspect its plots.'
                  : 'Live controls match recorded trial ' + (liveTrial + 1) + '.'}
              </p>
              <div className="g-actions">
                {trials.map(
                  (t, k) =>
                    t && (
                      <button
                        key={k}
                        aria-pressed={liveTrial === k}
                        onClick={() => load(k, 'analyze')}
                      >
                        Load trial {k + 1}
                      </button>
                    ),
                )}
              </div>
              <button onClick={() => view('analyze')}>Inspect live analysis ↓</button>
              {field(a.analyze, n.analysis, (analysis) => update({ analysis }))}
            </>
          )}
          {s >= 6 && (
            <blockquote>
              <b>Your prediction</b> · {n.prediction || 'No prediction entered.'} {n.estimate}{' '}
              {n.reason}
            </blockquote>
          )}
          {s === 6 && (
            <>
              {field(
                a.discuss + ' Compare the evidence with your prediction.',
                n.discussion,
                (discussion) => update({ discussion }),
              )}
            </>
          )}
          {s === 7 && (
            <>
              <p>{a.objective}</p>
              {field(
                'Summarize your quantitative findings, prediction, model limits and one engineering application.',
                n.conclusion,
                (conclusion) => update({ conclusion }),
              )}
              <p>
                <strong>
                  {done.every(Boolean)
                    ? 'Notebook complete'
                    : done.filter(Boolean).length + ' of 8 sections complete'}
                </strong>{' '}
                · Participation only. No grade or mastery assessment.
              </p>
              <p>Completed · {stages.filter((_, i) => done[i]).join(', ') || 'None yet'}</p>
              <p>Remaining · {stages.filter((_, i) => !done[i]).join(', ') || 'None'}</p>
              {trials.map((t, i) => (
                <p key={i}>
                  Trial {i + 1} ·{' '}
                  {!t
                    ? 'Record results'
                    : [
                        !t.observation.trim() && 'Add observation',
                        !t.calculation.trim() && 'Add calculation',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Recorded with notes'}
                </p>
              ))}
            </>
          )}
          {s >= 5 && (
            <details>
              <summary>Review trial data &amp; notes ({count})</summary>
              {notebook}
            </details>
          )}
          {s === 7 && (
            <details>
              <summary>Review analysis &amp; discussion</summary>
              <p>{n.analysis}</p>
              <p>{n.discussion}</p>
            </details>
          )}
          <div role="status">{message}</div>
          <div className="g-row g-footer">
            <div className="g-actions">
              <button disabled={!s} onClick={() => go(s - 1)}>
                <ArrowLeft size={14} /> Back
              </button>
              {s < 7 && (
                <button className="g-primary" onClick={() => go(s + 1)}>
                  Next · {stages[s + 1]} <ArrowRight size={14} />
                </button>
              )}
            </div>
            <div className="g-actions">
              <span className="g-sub">
                {blocked || failed ? 'Unsaved' : 'Autosave · this browser'}
              </span>
              <button
                className="g-link"
                onClick={() => {
                  if (
                    confirm(
                      'Erase this activity’s trials and all written responses? This cannot be undone.',
                    )
                  )
                    update(blank(plan), 'Notebook reset.', true);
                }}
              >
                Reset activity
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
