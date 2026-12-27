import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const quantities = { C: 80, V: 2, m: 4, q: 50, b: 0.05, K: 4, a: 0.5, model: 0 };
const sources: [string, string][] = [
  [
    'Equilibrium equations · example of isotherm fitting',
    'https://www.mdpi.com/1420-3049/29/24/6001',
  ],
  [
    'AIChE · adsorption basics and the ideal front',
    'https://www.aiche.org/sites/default/files/docs/pages/adsorption_basics_part_1.pdf#page=4',
  ],
];
function loading(i: Inputs, c: number, model = i.model) {
  return model ? i.K * c ** i.a : i.q * ((i.b * c) / (1 + i.b * c));
}
// Monotone liquid plus solid inventory. Reject a stalled bracket if it fails closure.
export function equilibrium(i: Inputs, m = i.m, model = i.model) {
  const initial = i.V * i.C;
  let lo = 0,
    hi = i.C;
  if (m && initial && loading(i, i.C, model) > 0) {
    for (let n = 0; n < 400; n++) {
      const c = (lo + hi) / 2;
      if (c === lo || c === hi) break;
      if (c * i.V + m * loading(i, c, model) > initial) hi = c;
      else lo = c;
    }
  }
  // Use the lower endpoint to keep the solid inventory within the charge.
  const c = lo > 0 ? lo : hi,
    q = m ? loading(i, c, model) : 0,
    ads = m * q,
    left = i.V * c,
    residual = left + ads - initial;
  return { c, q, ads, left, residual, initial };
}
export const batch = experiment({
  id: 'batch',
  name: 'Batch equilibrium',
  title: 'Stirred contactor · equilibrium sample',
  fields: [
    field('C', 'Initial concentration', 'C₀', 'mg/L', 0, 1000, 1, 'Charge'),
    field('V', 'Liquid volume', 'V', 'L', 0.1, 100, 0.1, 'Charge'),
    field('m', 'Fresh adsorbent', 'm', 'g', 0, 500, 0.5, 'Charge'),
    field('model', 'Equilibrium model', 'Law', 'index', 0, 1, 1, 'Charge'),
    field('q', 'Maximum loading', 'qₘ', 'mg/g', 0.1, 500, 0.1, 'Langmuir'),
    field('b', 'Affinity', 'b', 'L/mg', 0, 10, 0.01, 'Langmuir'),
    field('K', 'Freundlich factor', 'K', '(mg/g)(L/mg)ᵃ', 0, 100, 0.1, 'Freundlich'),
    field('a', 'Exponent', 'a', '1/n', 0.2, 1, 0.01, 'Freundlich'),
  ],
  choices: { model: ['Langmuir', 'Freundlich'] },
  presets: [
    ['Monolayer', quantities],
    ['Heterogeneous sites', { ...quantities, model: 1 }],
    ['High dosage', { ...quantities, m: 16 }],
    ['No adsorbent', { ...quantities, m: 0 }],
  ],
  example: { ...quantities, C: 50, V: 1, m: 1, q: 50, b: 0.04 },
  trial: 'm',
  start: 100,
  probe: 'Fraction of dry dose (%)',
  sampleLabels: { m: 'Dose (g)', c: 'Liquid (mg/L)', ads: 'Adsorbed (mg)' },
  inspect: (s) => val(s.m, 'g') + ' · ' + val(s.c, 'mg/L') + ' · ' + val(s.ads, 'mg retained'),
  note: 'Each dose is a separate equilibrated batch. The liquid tint indicates relative concentration. Particle positions and size are illustrative.',
  question: 'Can a larger dose remove more solute while loading each gram less?',
  intuition:
    'Adsorption concentrates solute on interfaces. Physical adsorption relies on intermolecular forces, chemisorption involves chemical bonding. Accessible area, pore size and surface chemistry influence capacity. A fresh charge shares a finite solute inventory.',
  scope:
    'Single solute, initially clean dry solid, fixed liquid volume and temperature, equilibrium only. Both parameter sets are independent teaching inputs. Langmuir assumes equivalent sites and monolayer saturation. The empirical Freundlich law has no saturation ceiling.',
  application:
    'Water treatment jar tests measure residuals across doses. Validate fitted parameters over the intended concentration range before sizing treatment.',
  definitions:
    'Cₑ is the final dissolved concentration. q is mass on each dry gram. K units change with a = 1/n. The alternate law gets its own balance root. A dash means there is no denominator or no defined maximum.',
  sources,
  problem:
    'Contact one litre at 50 mg/L with 1 g of fresh solid. For qₘ = 50 mg/g and b = 0.04 L/mg, find Cₑ and removal.',
  practice: [
    'Does 90% removal mean 90% site use?',
    'Removal divides by solute fed. Utilization divides by the available monolayer capacity, which grows with dose.',
  ],
  extra: [
    'Kinetics beyond equilibrium',
    tex`dq/dt=k_L(q^*-q)`,
    'A lumped uptake model needs an independently measured rate constant. The dose slider has no time scale.',
  ],
  check: (i) =>
    [0, 1].some((model) => Math.abs(equilibrium(i, i.m, model).residual) > 1e-10 * i.C * i.V)
      ? 'Equilibrium failed the solute balance. Check the concentration scale.'
      : undefined,
  compute(i) {
    const o = equilibrium(i),
      { initial, c, q, ads, left, residual } = o;
    const law = i.model ? 'Freundlich' : 'Langmuir';
    const dose = axis(0, Math.min(500, Math.max(5, 1.5 * i.m)));
    const compare = [0, 1].map((model) => equilibrium(i, i.m, model));
    return {
      outputs: {
        ...o,
        ...(initial ? { removal: (100 * ads) / initial } : {}),
        ...(i.m && !i.model ? { utilization: (100 * q) / i.q } : {}),
      },
      comparison: [
        ['Adsorbed', val(ads, 'mg')],
        ['Dissolved', val(left, 'mg')],
      ],
      status: law,
      warning: !i.m
        ? 'No solid present. Actual loading is unavailable.'
        : !i.C
          ? 'Solute-free charge. Percentage removal is unavailable.'
          : undefined,
      sample: (x) => {
        const m = x * i.m,
          { c, ads } = equilibrium(i, m);
        return { m, c, ads };
      },
      partition: [
        'Solute charge',
        'mg',
        'Adsorbed',
        ads,
        'Dissolved',
        left,
        'The areas represent mass, independent of liquid and solid volumes.',
      ],
      tables: [
        {
          title: 'Same charge · independent equilibria',
          headers: ['Isotherm', 'Cₑ (mg/L)', 'q (mg/g)', 'On solid (mg)', 'Residual (mg)'],
          rows: compare.map((v, k) => [
            k ? 'Freundlich' : 'Langmuir',
            v.c,
            i.m ? v.q : '—',
            v.ads,
            v.residual,
          ]),
        },
      ],
      figures: [
        plot(
          'Equilibrium loading',
          'Liquid (mg/L)',
          'q (mg/g)',
          ['Langmuir', 'Freundlich'],
          axis(0, Math.max(i.C, 1), ...compare.map((v) => v.c)),
          (x) => [loading(i, x, 0), loading(i, x, 1)],
          c,
          law,
          'The marker uses the selected balance root. Curves give potential loading even without solid.',
        ),
        plot(
          'Dose response',
          'Dry dose (g)',
          'Residual (mg/L)',
          ['Langmuir', 'Freundlich'],
          dose,
          (m) => [0, 1].map((k) => equilibrium(i, m, k).c),
          i.m,
          'Dose',
          'Each point solves the liquid and solid inventory again.',
        ),
        plot(
          'Partition at equilibrium',
          'Dry dose (g)',
          'Solute (mg)',
          ['Adsorbed', 'Dissolved'],
          dose,
          (m) => {
            const z = equilibrium(i, m);
            return [z.ads, z.left];
          },
          i.m,
          'Dose',
          'The two masses sum to the initial charge.',
        ),
      ],
      reading: {
        model: law + ' batch contact',
        conditions: val(i.C, 'mg/L') + ' × ' + val(i.V, 'L') + ' with ' + val(i.m, 'g'),
        metrics: [
          ['Equilibrium', val(c, 'mg/L')],
          ['Loading', i.m ? val(q, 'mg/g') : '—'],
          ['Removal', initial ? val((100 * ads) / initial, '%') : '—'],
          ['Site use', i.m && !i.model ? val((100 * q) / i.q, '%') : '—'],
        ],
        meaning:
          val(ads, 'mg') +
          ' on solid and ' +
          val(left, 'mg') +
          ' in solution. ' +
          (i.model ? 'Freundlich has no maximum loading.' : 'Site use divides loading by qₘ.'),
        check: 'Liquid + solid − charge = ' + val(residual, 'mg'),
        steps: [
          ['Available mass', tex`M_0=C_0V`, i.C + ' × ' + i.V + ' = ' + val(initial, 'mg')],
          [
            'Equilibrium law',
            i.model ? tex`q=K C_e^a` : tex`q=q_m b C_e/(1+bC_e)`,
            i.model ? 'K = ' + i.K + ', a = ' + i.a : 'qₘ = ' + i.q + ', b = ' + i.b,
          ],
          [
            'Bracket the root',
            tex`VC_e+m q(C_e)=M_0,\quad C_e\in[0,C_0]`,
            'Bisect the increasing inventory on [0, ' + i.C + '] to get ' + val(c, 'mg/L') + '.',
          ],
          [
            'Check removal',
            tex`M_s=mq,\quad X=M_s/M_0`,
            fmt(ads) + ' + ' + fmt(left) + ' = ' + val(initial, 'mg') + '.',
          ],
        ],
      },
    };
  },
});
const column = { C: 50, Q: 2, m: 200, q: 40, t: 60, b: 5 };
export const front = experiment({
  id: 'front',
  name: 'Fixed bed',
  title: 'Downflow column · sharp front',
  probe: 'Elapsed run (%)',
  start: 100,
  trial: 'Q',
  fields: [
    field('C', 'Feed concentration', 'C₀', 'mg/L', 1, 500, 1, 'Feed'),
    field('Q', 'Flow rate', 'Q', 'L/min', 0.1, 20, 0.1, 'Feed'),
    field('m', 'Dry inventory', 'm', 'g', 1, 1000, 1, 'Bed'),
    field('q', 'Working capacity', 'q*', 'mg/g', 0.1, 200, 0.1, 'Bed'),
    field('t', 'Run time', 't', 'min', 0, 1440, 1, 'Sampling'),
    field('b', 'Breakthrough ratio', 'β', '%', 1, 90, 1, 'Sampling'),
  ],
  presets: [
    ['Advancing front', column],
    ['Just exhausted', { ...column, t: 80 }],
    ['Long service', { ...column, t: 140 }],
    ['Double flow', { ...column, Q: 4 }],
  ],
  example: { ...column, C: 20, m: 100, q: 30, t: 90 },
  sources,
  sampleLabels: {
    time: 'Time (min)',
    out: 'Effluent (mg/L)',
    held: 'Retained (mg)',
    used: 'Spent fraction',
  },
  inspect: (s) =>
    val(s.time, 'min') + ' · ' + val(s.out, 'mg/L out') + ' · ' + val(100 * s.used, '% spent'),
  note: 'Dark packing marks the spent fraction of a uniform bed under the sharp-front assumption. Sampling ports show inlet and outlet only.',
  question: 'Why do breakthrough and exhaustion occur together here?',
  intuition:
    'An ideal front advances as incoming solute fills successive increments of a uniform bed. Real films and pore diffusion spread the transition into a mass-transfer zone. A finite zone gives early leakage.',
  application:
    'Water polishers and gas purification beds need switching schedules based on measured breakthrough. The ideal inventory time alone cannot guarantee effluent quality.',
  scope:
    'Fresh uniform packing, constant feed and working capacity, plug flow with negligible fluid inventory, instantaneous uptake and no dispersion. No fitted S-curve, heat release or kinetic prediction.',
  definitions:
    'q* is a supplied working inventory per gram for this feed. β is the first Cₒ/C₀ threshold, exhaustion uses 95%. The step takes the feed value at equality.',
  problem:
    'At 2 L/min and 20 mg/L, how long will 100 g with 30 mg/g hold the feed? Account for 90 minutes of operation.',
  practice: [
    'What if flow doubles?',
    'The inventory is unchanged and arrival time halves. Real capacity may also change with contact time.',
  ],
  extra: [
    'Measured breakthrough area',
    tex`M=Q\int_0^t(C_0-C_{out})\,dt`,
    'For measured data, check liquid holdup and other sinks before attributing the deficit to solid loading.',
  ],
  compute({ C, Q, m, q, t, b }) {
    const cap = m * q,
      feed = Q * C,
      limit = cap / feed;
    function at(time: number) {
      const held = time >= limit ? cap : Math.min(feed * time, cap);
      return { time, out: time >= limit ? C : 0, held, used: held / cap };
    }
    const o = at(t),
      exit = feed * Math.max(0, t - limit),
      times = axis(0, Math.max(limit * 1.3, t * 1.1), limit);
    return {
      outputs: { ...o, cap, feed, limit, exit, exhaustion: limit, dynamic: o.held / m },
      comparison: [
        ['Exhaustion (95%)', val(limit, 'min')],
        ['Passed', val(exit, 'mg')],
      ],
      status: t >= limit ? 'Exhausted' : 'Pre-breakthrough',
      sample: (p) => at(t * p),
      partition: [
        'Solute supplied',
        'mg',
        'Retained',
        o.held,
        'Passed',
        exit,
        'Integrated uptake cannot exceed the dry working inventory.',
      ],
      figures: [
        {
          ...plot(
            'Breakthrough',
            'Time (min)',
            'C out (mg/L)',
            ['Outlet', b + '%', '95%'],
            times,
            (x) => [at(x).out, (C * b) / 100, 0.95 * C],
            t,
            'Stop',
            'Every positive threshold up to unity is crossed at the same jump.',
          ),
          steps: [0],
        },
        plot(
          'Cumulative capture',
          'Time (min)',
          'Mass (mg)',
          ['Retained', 'Capacity'],
          times,
          (x) => [at(x).held, cap],
          t,
          'Stop',
          'Area under flow times concentration deficit.',
        ),
        plot(
          'Service sensitivity',
          'Flow (L/min)',
          'Breakthrough (min)',
          ['Ideal'],
          axis(0.1, 20),
          (x) => [cap / (x * C)],
          Q,
          'Feed',
          'Working capacity held fixed.',
        ),
      ],
      reading: {
        model: 'Ideal inventory wave',
        conditions: val(feed, 'mg/min') + ' into ' + val(m, 'g') + ' for ' + val(t, 'min'),
        metrics: [
          ['Breakthrough', val(limit, 'min')],
          ['Outlet', val(o.out, 'mg/L')],
          ['Captured', val(o.held, 'mg')],
          ['Bed average', val(o.held / m, 'mg/g')],
        ],
        meaning:
          b +
          '% breakthrough and 95% exhaustion coincide at ' +
          val(limit, 'min') +
          '. ' +
          val(100 * o.used, '%') +
          ' of inventory used.',
        check: 'Fed − retained − passed = ' + val(feed * t - o.held - exit, 'mg'),
        steps: [
          ['Capacity', tex`M_*=mq^*`, m + ' × ' + q + ' = ' + val(cap, 'mg')],
          [
            'Front arrival',
            tex`t_b=t_{95}=M_*/(QC_0)`,
            fmt(cap) + ' / ' + fmt(feed) + ' = ' + val(limit, 'min'),
          ],
          ['Outlet', tex`C_{out}=C_0\,\mathbf{1}_{t\ge t_b}`, val(o.out, 'mg/L')],
          [
            'Integrated capture',
            tex`M_s=QC_0\min(t,t_b)`,
            fmt(feed) +
              ' × ' +
              fmt(Math.min(t, limit)) +
              ' = ' +
              val(o.held, 'mg') +
              '. Passed ' +
              val(exit, 'mg') +
              '.',
          ],
        ],
      },
    };
  },
});
