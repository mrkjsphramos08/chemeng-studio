'use client';

import { useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, RotateCcw } from 'lucide-react';
import type { Study, Reading } from '@/lib/study/model';
import { MathBlock } from '../math';
import { Plot } from './plot';
import './study.css';

export interface Chapters {
  reference: ReactNode;
  practice: ReactNode;
}

function Steps({ reading }: { reading: Reading }) {
  return (
    <ol className="study-steps">
      {reading.steps.map(([label, equation, values], k) => (
        <li key={label}>
          <div>
            <span className="study-index">{String(k + 1).padStart(2, '0')}</span>
            {label}
          </div>
          <div>
            <MathBlock latex={equation} align="left" />
            <p>{values}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Metrics({ reading }: { reading: Reading }) {
  return (
    <dl className="study-metrics" data-testid="study-metrics">
      {reading.metrics.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function jump(id: string) {
  const node = document.getElementById(id);
  if (node) {
    if (node instanceof HTMLDetailsElement) node.open = true;
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'start' });
  }
}

export function Analysis({ study, children }: { study: Study; children: ReactNode }) {
  const live = study.live();
  return (
    <>
      {live && (
        <nav className="study-nav" aria-label="Analysis sections">
          <button onClick={() => jump('study-calculation')}>Calculation</button>
          <button onClick={() => jump('study-design')}>Design checks</button>
          <button onClick={() => jump('study-plots')}>More plots</button>
          <button onClick={() => jump('saved-runs-section')}>Compare runs</button>
        </nav>
      )}
      {live ? (
        <section className="study-sheet">
          <div className="study-header">
            <h2>{live.model}</h2>
            <span>{live.conditions}</span>
          </div>
          <Metrics reading={live} />
          <div className="study-columns">
            <Plot key={study.key} data={study.analyze()} />
            <aside>
              <h3>What sets the result?</h3>
              <p>{live.meaning}</p>
              <h3>Model check</h3>
              <p>{live.check}</p>
              <details>
                <summary>
                  Assumptions <ChevronDown size={15} />
                </summary>
                <p>{study.scope}</p>
              </details>
            </aside>
          </div>
          <details id="study-calculation" className="study-calculation">
            <summary>
              Trace the calculation <ChevronDown size={17} />
            </summary>
            <Steps reading={live} />
          </details>
        </section>
      ) : (
        <p role="status">Correct the input errors to inspect this run.</p>
      )}
      <div id="study-design">{children}</div>
    </>
  );
}

function Explore({ study, openAnalysis }: { study: Study; openAnalysis: () => void }) {
  const c = study.control;
  const [value, setValue] = useState(c.value);
  const live = study.live();
  const trial = live ? study.preview(value) : null;
  return (
    <>
      <div className="study-intro">
        <h2>{study.question}</h2>
        <p>{study.intuition}</p>
      </div>
      {live && trial ? (
        <div className="study-columns">
          <Plot key={value} data={trial.figure} />
          <aside>
            <h3>Try a change</h3>
            <label className="study-control">
              {c.label}
              <output>{value}</output>
              <input
                data-testid="trial-input"
                type="range"
                min={c.min}
                max={c.max}
                step={c.step}
                value={value}
                onChange={(e) => setValue(+e.target.value)}
              />
            </label>
            <div className="study-comparison" data-testid="trial-comparison">
              <span>{live.model}</span>
              <b>Run</b>
              <b>Trial</b>
              {trial.reading.metrics.slice(0, 3).map(([label, v], j) => (
                <div key={label}>
                  <span>{label}</span>
                  <span>{live.metrics[j][1]}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <div className="study-actions">
              <button
                className="study-action"
                disabled={value === c.value}
                onClick={() => {
                  trial.apply();
                  openAnalysis();
                }}
              >
                Apply & analyze <ArrowRight size={15} />
              </button>
              <button onClick={() => setValue(c.value)}>
                <RotateCcw size={14} /> Revert
              </button>
            </div>
            <small>Trials leave the run unchanged until applied.</small>
          </aside>
        </div>
      ) : live ? (
        <div className="study-intro">
          <p role="alert">This trial falls outside the model limits for the current settings.</p>
          <button className="study-action" onClick={() => setValue(c.value)}>Revert</button>
        </div>
      ) : (
        <p className="study-intro">Correct the input errors to explore the model.</p>
      )}
      <div className="study-context">
        <div>
          <h3>In your experiment</h3>
          <p>{live?.meaning ?? study.scope}</p>
        </div>
        <div>
          <h3>In industry</h3>
          <p>{study.application}</p>
        </div>
      </div>
      {live && (
        <details className="study-calculation">
          <summary>
            Equations for this run <ChevronDown size={17} />
          </summary>
          <Steps reading={live} />
        </details>
      )}
    </>
  );
}

const pages = ['Explore', 'Equations', 'Worked example', 'Practice', 'Sources'];
export function Learn({
  initialPage = 0,
  study,
  chapters,
  openAnalysis,
}: {
  study: Study;
  chapters: Chapters;
  openAnalysis: () => void;
  initialPage?: number;
}) {
  const [page, setPage] = useState(initialPage);
  const example = page === 2 ? study.example() : null;
  const practice = page === 3 ? study.live() : null;
  return (
    <>
      <nav className="study-nav" aria-label="Theory sections">
        {pages.map((label, k) => (
          <button key={label} aria-pressed={page === k} onClick={() => setPage(k)}>
            {label}
          </button>
        ))}
      </nav>
      <section className="study-sheet" hidden={page !== 0}>
        <Explore study={study} key={study.key} openAnalysis={openAnalysis} />
      </section>
      <section className="study-reference space-y-4" hidden={page !== 1}>
        {page === 1 && (
          <>
            <div className="study-sheet study-intro">
              <h2>{study.extra[0]}</h2>
              <MathBlock latex={study.extra[1]} align="left" />
              <p>{study.extra[2]}</p>
            </div>
            {chapters.reference}
          </>
        )}
      </section>
      {example && (
        <section className="study-sheet">
          <div className="study-intro">
            <h2>{example.model}</h2>
            <p>{study.problem}</p>
            <p>{study.scope}</p>
            <button
              data-testid="load-worked"
              className="study-action"
              onClick={() => {
                study.loadExample();
                openAnalysis();
              }}
            >
              Load example & analyze <ArrowRight size={15} />
            </button>
          </div>
          <Steps reading={example} />
          <Metrics reading={example} />
          <div className="study-intro">
            <h3>Interpretation</h3>
            <p>{example.meaning}</p>
            <p>{example.check}</p>
          </div>
        </section>
      )}
      <section hidden={page !== 3} className="space-y-4">
        {practice && (
          <div className="study-sheet">
            <Metrics reading={practice} />
          </div>
        )}
        {chapters.practice}
      </section>
      {page === 4 && (
        <section className="study-sheet study-intro">
          <h2>Sources and model scope</h2>
          <p>{study.scope}</p>
          {study.sources.map(([title, href]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer">
              {title}
              <ArrowUpRight size={16} />
            </a>
          ))}
          <p>
            These references explain the methods. All plotted samples and worked results are calculated
            locally. Values are rounded for display.
          </p>
        </section>
      )}
    </>
  );
}
