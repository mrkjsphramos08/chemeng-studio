import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const sources: [string, string][] = [
  [
    'UBC · unit operations and balances',
    'https://pressbooks.bccampus.ca/chbe220/chapter/unit-operations-and-material-balances/',
  ],
  [
    'LearnChemE · purging impurities',
    'https://learncheme.com/quiz-yourself/interactive-self-study-modules/purge-stream-in-a-system-with-recycle/purge-stream-in-a-system-with-recycle-summary/',
  ],
  [
    'LearnChemE · open system first law',
    'https://learncheme.com/quiz-yourself/interactive-self-study-modules/first-law-open-systems/first-law-open-systems-summary/',
  ],
];
const basis = { F: 100, z: 80, a: 75, b: 5, p: 20, d: 0 };
const ids = [
  'S1 Fresh',
  'S2 Mixed',
  'S3 Treated feed',
  'S4 Bypass',
  'S5 Extract',
  'S6 Reject',
  'S7 Purge',
  'S8 Recycle',
  'S9 Product',
];
function loop(i: Inputs, p = i.p) {
  const purge = p / 100,
    bypass = i.d / 100;
  function solve(feed: number, recovery: number) {
    const pass = recovery / 100;
    const escape = bypass + (1 - bypass) * (pass + (1 - pass) * purge);
    if (escape < 1e-8) return null;
    const mix = feed / escape,
      treated = mix * (1 - bypass),
      skip = mix * bypass,
      take = treated * pass,
      reject = treated * (1 - pass);
    return [
      feed,
      mix,
      treated,
      skip,
      take,
      reject,
      reject * purge,
      reject * (1 - purge),
      skip + take,
    ];
  }
  const A = solve((i.F * i.z) / 100, i.a),
    B = solve((i.F * (100 - i.z)) / 100, i.b);
  if (!A || !B) return null;
  const total = A.map((x, k) => x + B[k]);
  return { A, B, total, recovery: (100 * A[8]) / A[0], ratio: total[7] / i.F };
}
const flow = 'kg/h';
export const recycle = experiment({
  id: 'recycle',
  name: 'Material balances',
  title: 'Separation loop · mass basis',
  fields: [
    field('F', 'Fresh feed', 'F', flow, 1, 1000, 1, 'Feed'),
    field('z', 'A mass fraction', 'z', '%', 1, 99, 1, 'Feed'),
    field('a', 'A to extract', 'sA', '%', 0, 100, 1, 'Separator'),
    field('b', 'B to extract', 'sB', '%', 0, 100, 1, 'Separator'),
    field('d', 'Bypass of mixture', 'd', '%', 0, 100, 1, 'Splitters'),
    field('p', 'Purge of reject', 'p', '%', 0, 100, 1, 'Splitters'),
  ],
  presets: [
    ['Selective recovery', { ...basis, d: 5 }],
    ['Once through', { ...basis, p: 100 }],
    ['Retained inert', { ...basis, b: 0, p: 10 }],
    ['Product blending', { ...basis, d: 25 }],
    ['Full recycle', { ...basis, p: 0 }],
  ],
  example: { ...basis, b: 0, a: 50 },
  sources,
  trial: 'p',
  probe: 'Fresh feed scale (%)',
  start: 100,
  sampleLabels: {
    feed: 'Fresh (kg/h)',
    product: 'Product (kg/h)',
    purge: 'Purge (kg/h)',
    recycle: 'Recycle (kg/h)',
  },
  inspect: (s) =>
    val(s.feed, 'kg/h feed') +
    ' · ' +
    val(s.product, 'kg/h product') +
    ' · ' +
    val(s.purge, 'kg/h purge'),
  note: 'Select a stream or equipment tag to inspect the specified run. The probe scales all flows together. Each point represents a separate steady state.',
  question: 'Where can an inert component leave the recycle loop?',
  intuition:
    'Draw the boundary around the plant. Only product and purge cross outward. A splitter preserves composition, while the separator sends different fractions of each component to extract. Recycle changes internal loads without creating material.',
  application:
    'Solvent recovery trains use recycle to reduce losses. A purge controls contaminants but also sacrifices valuable A. Bypass can increase A recovery while diluting product.',
  scope:
    'Binary nonreacting steady mass flows. Fixed recoveries and split fractions. Both components enter in fresh feed. Prescribed recoveries and splits close every unit. Removing a split specification leaves one free variable. No capacities, thermodynamics or transient inventory. With no exit, continuous input causes accumulation. Escape fractions below 10⁻⁸ are excluded for conditioning.',
  definitions:
    'Subscripts i denote A or B. Fᵢ and Mᵢ are fresh and mixed mass rates. d, p and sᵢ enter as fractions. The A yield here is recovered A / fresh A. A zero stream has no composition. For mole fractions divide each mass rate by its molar mass and normalize.',
  problem:
    'Feed 80 kg/h A and 20 kg/h inert B. Recover half the A per pass, retain all B in reject and purge 20% without bypass. Find recycle and the required inert discharge.',
  practice: [
    'What minimum purge fraction prevents accumulation of fully rejected B without bypass?',
    'Any positive fraction permits finite flow in the ideal model. A finite circulation limit is needed to set a numerical minimum. All fresh B must leave in the purge.',
  ],
  extra: [
    'Transient inventory',
    tex`\frac{dm_B}{dt}=F_B-P_B-U_B`,
    'If B has no outlet the inventory rises at F_B. A steady solver cannot assign a finite circulation.',
  ],
  check: (i) =>
    loop(i)
      ? undefined
      : i.p === 0 && i.d === 0 && (!i.a || !i.b)
        ? 'No finite steady state. A fed component has no exit. Introduce purge, separation or bypass.'
        : 'Ill-conditioned recycle. Increase the escape fraction.',
  compute(i) {
    const { A, B, total, recovery, ratio } = loop(i)!;
    const residual = (v: number[]) => v[0] - v[8] - v[6];
    const units: [string, number[], number[]][] = [
      ['M1 Mixer', [0, 7], [1]],
      ['D1 Splitter', [1], [2, 3]],
      ['V1 Separator', [2], [4, 5]],
      ['D2 Splitter', [5], [6, 7]],
      ['M2 Blender', [3, 4], [8]],
      ['Plant', [0], [6, 8]],
    ];
    const sum = (v: number[], ns: number[]) => ns.reduce((a, j) => a + v[j], 0);
    const axisP = axis(0, 100),
      P = 'Reject purge (%)';
    return {
      outputs: {
        recovery,
        ratio,
        product: total[8],
        purge: total[6],
        recycle: total[7],
        Ares: residual(A),
        Bres: residual(B),
        inert: B[6],
        mixedB: B[1],
      },
      comparison: [
        ['B in purge', val(B[6], flow)],
        ['Product A', total[8] ? val((100 * A[8]) / total[8], 'wt%') : '—'],
      ],
      status: '0 DOF · closed',
      warning: !total[8]
        ? 'No product flow. Product purity is unavailable.'
        : !i.d && !i.b
          ? 'B has no product outlet. All incoming B must leave with the purge.'
          : undefined,
      sample: (x) => ({
        feed: i.F * x,
        product: total[8] * x,
        purge: total[6] * x,
        recycle: total[7] * x,
      }),
      partition: [
        'Fresh feed',
        flow,
        'Product',
        total[8],
        'Purge',
        total[6],
        'Recycle is internal to the plant boundary.',
      ],
      tables: [
        {
          title: 'Stream register · specified feed',
          headers: ['Stream', 'Total kg/h', 'A kg/h', 'B kg/h', 'A wt%', 'B wt%'],
          rows: ids.map((id, k) => [
            id,
            total[k],
            A[k],
            B[k],
            total[k] ? (100 * A[k]) / total[k] : '—',
            total[k] ? (100 * B[k]) / total[k] : '—',
          ]),
        },
        {
          title: 'Boundary checks · kg/h',
          headers: ['Equipment', 'In', 'Out', 'ΔA', 'ΔB', 'Δ total'],
          rows: units.map(([name, left, right]) => [
            name,
            sum(total, left),
            sum(total, right),
            ...[A, B, total].map((v) => sum(v, left) - sum(v, right)),
          ]),
        },
      ],
      figures: [
        plot(
          'Recovery versus bleed',
          P,
          'A recovery (%)',
          ['Product'],
          axisP,
          (p) => [loop(i, p)?.recovery ?? null],
          i.p,
          'Purge',
          'A missing point indicates no supported steady solution.',
        ),
        plot(
          'Internal circulation',
          P,
          'Recycle / fresh',
          ['Ratio'],
          axisP,
          (p) => [loop(i, p)?.ratio ?? null],
          i.p,
          'Purge',
          'The singular endpoint is excluded when any species lacks an exit.',
        ),
        plot(
          'Impurity outlets',
          P,
          'B (kg/h)',
          ['Product', 'Purge'],
          axisP,
          (p) => {
            const x = loop(i, p);
            return [x?.B[8] ?? null, x?.B[6] ?? null];
          },
          i.p,
          'Purge',
          'The sum must equal fresh B.',
        ),
      ],
      reading: {
        model: 'Two-component direct solution',
        conditions:
          val(i.F, flow) + ' · ' + i.z + ' wt% A · ' + i.d + '% bypass · ' + i.p + '% purge',
        metrics: [
          ['Product', val(total[8], flow)],
          ['A recovery', val(recovery, '%')],
          ['Recycle / fresh', fmt(ratio)],
          ['Purge', val(total[6], flow)],
        ],
        meaning:
          'Product A content ' +
          (total[8] ? val((100 * A[8]) / total[8], 'wt%') : '—') +
          '. Purge must carry ' +
          val(B[6], 'kg B/h') +
          ' after product removal.',
        check:
          'Fresh − product − purge in kg/h. A ' +
          fmt(residual(A)) +
          ' · B ' +
          fmt(residual(B)) +
          ' · total ' +
          fmt(residual(total)),
        steps: [
          [
            'Degrees of freedom',
            tex`2(8-2-3-3)=0`,
            'Per component, eight unknown stream rates S2–S9, two mixer balances and three two-outlet units with a split specification and balance each. Additional product targets require releasing a specification.',
          ],
          [
            'Close recycle',
            tex`M_i=F_i/[1-(1-d)(1-s_i)(1-p)]`,
            'Mixed A ' + val(A[1], flow) + ' and B ' + val(B[1], flow) + '.',
          ],
          [
            'Separator reject',
            tex`J_i=M_i(1-d)(1-s_i)`,
            'Reject = ' + fmt(A[5]) + ' + ' + fmt(B[5]) + ' = ' + val(total[5], flow) + '.',
          ],
          [
            'Purge and recycle',
            tex`U_i=pJ_i,\quad R_i=(1-p)J_i`,
            i.p + '% of ' + fmt(total[5]) + ' leaves ' + val(total[7], flow) + ' to return.',
          ],
          [
            'Final blend',
            tex`P_i=dM_i+(1-d)M_i s_i`,
            fmt(total[3]) + ' + ' + fmt(total[4]) + ' = ' + val(total[8], flow) + '.',
          ],
        ],
      },
    };
  },
});
const mix = { a: 2, b: 1, Ta: 20, Tb: 80, ca: 4, cb: 2, T: 60 };
export const energy = experiment({
  id: 'energy',
  name: 'Energy balances',
  title: 'Adiabatic mixer · trim exchanger',
  fields: [
    field('a', 'Feed A', 'ṁA', 'kg/s', 0.1, 20, 0.1, 'Stream A'),
    field('Ta', 'A temperature', 'TA', '°C', 0, 100, 1, 'Stream A'),
    field('ca', 'A heat capacity', 'cpA', 'kJ/(kg K)', 0.1, 10, 0.1, 'Stream A'),
    field('b', 'Feed B', 'ṁB', 'kg/s', 0, 20, 0.1, 'Stream B'),
    field('Tb', 'B temperature', 'TB', '°C', 0, 100, 1, 'Stream B'),
    field('cb', 'B heat capacity', 'cpB', 'kJ/(kg K)', 0.1, 10, 0.1, 'Stream B'),
    field('T', 'Outlet target', 'T', '°C', 0, 100, 1, 'Exchanger'),
  ],
  presets: [
    ['Heat trim', mix],
    ['Cooling duty', { ...mix, T: 10 }],
    ['Adiabatic outlet', { ...mix, T: 32 }],
    ['Single stream', { ...mix, b: 0 }],
  ],
  example: { ...mix, cb: 4 },
  trial: 'T',
  probe: 'Fraction of duty (%)',
  start: 100,
  sources,
  sampleLabels: { Q: 'Duty (kW)', T: 'Outlet (°C)', H: 'Outlet H (kW)' },
  inspect: (s) =>
    val(s.Q, 'kW') + ' · ' + val(s.T, '°C outlet') + ' · ' + val(s.H, 'kW enthalpy flow'),
  note: 'The probe applies a fraction of the specified duty. Select any tag for properties at full duty. Heat enters the boundary for positive Q.',
  question: 'Why does the higher heat-capacity stream dominate the mixed temperature?',
  intuition:
    'Each degree carries a heat rate equal to mass flow times heat capacity. An insulated mixer conserves total enthalpy flow. The exchanger supplies the difference to the specified outlet.',
  application:
    'Use the signed duty to screen a utility load. Actual exchanger sizing also needs utility temperatures, a feasible approach and an overall transfer coefficient.',
  scope:
    'Steady streams of A and B, constant user-supplied heat capacities, one phase, no mixing heat, work, ambient losses, kinetic or potential changes. No utility or heat recovery model. Temperatures assume the selected phase persists.',
  definitions:
    'G is heat-capacity flow in kW/K. H denotes enthalpy flow in kW relative to 0 °C for each component. Temperature differences in °C and K are numerically equal.',
  problem:
    'Mix 2 kg/s at 20 °C and 1 kg/s at 80 °C, both with cₚ = 4 kJ/(kg K). Find the duty to reach 60 °C.',
  practice: [
    'Does changing the enthalpy datum change duty?',
    'Each conserved component carries the same reference offset in and out. It cancels in the difference.',
  ],
  extra: [
    'Beyond constant heat capacity',
    tex`\Delta h=\int_{T_1}^{T_2}c_p(T)\,dT`,
    'Variable properties require phase-specific data. A phase change also requires latent heat.',
  ],
  compute({ a, b, Ta, Tb, ca, cb, T }) {
    const A = a * ca,
      B = b * cb,
      G = A + B,
      Ha = A * Ta,
      Hb = B * Tb,
      H = Ha + Hb,
      mixed = H / G,
      Q = G * (T - mixed),
      out = G * T,
      residual = H + Q - out;
    const temp = (x: number) => (Ha + x * cb * Tb) / (A + x * cb);
    const rows = [
      [a, 0, Ta, A, Ha],
      [0, b, Tb, B, Hb],
      [a, b, mixed, G, G * mixed],
      [a, b, T, G, out],
    ];
    return {
      outputs: { mixed, Q, out, residual, G, H },
      sample: (x) => ({ Q: Q * x, T: mixed + (Q * x) / G, H: H + Q * x }),
      comparison: [
        ['Inlet H', val(H, 'kW')],
        ['Outlet H', val(out, 'kW')],
      ],
      status: Q > 0 ? 'Heating' : Q < 0 ? 'Cooling' : 'No trim',
      partition: [
        'Heat capacity flow',
        'kW/K',
        'A',
        A,
        'B',
        B,
        'These are the weights in the adiabatic mixing temperature.',
      ],
      tables: [
        {
          title: 'Stream enthalpies · 0 °C reference',
          headers: ['Stream', 'kg/s', 'A wt%', 'B wt%', '°C', 'kW/K', 'H (kW)'],
          rows: rows.map(([x, y, t, g, h], k) => [
            ['S1 Feed A', 'S2 Feed B', 'S3 Mixed', 'S4 Outlet'][k],
            x + y,
            x + y ? (100 * x) / (x + y) : '—',
            x + y ? (100 * y) / (x + y) : '—',
            x + y ? t : '—',
            g,
            h,
          ]),
        },
        {
          title: 'First law · kW',
          headers: ['Equipment', 'H in', 'Q', 'H out', 'Residual'],
          rows: [
            ['M1 Mixer', H, 0, G * mixed, H - G * mixed],
            ['E1 Trim', G * mixed, Q, out, G * mixed + Q - out],
            ['Plant', H, Q, out, residual],
          ],
        },
      ],
      figures: [
        plot(
          'Target sensitivity',
          'Outlet (°C)',
          'Duty (kW)',
          ['Q'],
          axis(0, 100, mixed),
          (x) => [G * (x - mixed)],
          T,
          'Target',
          'Crossing the mixed temperature reverses heat flow.',
        ),
        plot(
          'Blend sensitivity',
          'B flow (kg/s)',
          'Mixed (°C)',
          ['Adiabatic'],
          axis(0, 20),
          (x) => [temp(x)],
          b,
          'Blend',
          'Positive weights bound the mixture between inlet temperatures.',
        ),
      ],
      reading: {
        model: 'Steady open-system first law',
        conditions:
          val(a, 'kg/s') + ' at ' + val(Ta, '°C') + ' + ' + val(b, 'kg/s') + ' at ' + val(Tb, '°C'),
        metrics: [
          ['Mixed', val(mixed, '°C')],
          ['Duty', val(Q, 'kW')],
          ['Outlet', val(T, '°C')],
          ['Product', val(a + b, 'kg/s')],
        ],
        meaning:
          (Q < 0 ? 'Remove ' : 'Supply ') +
          val(Math.abs(Q), 'kW') +
          ' to reach the target. A contributes ' +
          val((100 * A) / G, '%') +
          ' of thermal capacity flow.',
        check:
          'H in + Q − H out = ' + val(residual, 'kW') + '. Both component rates pass unchanged.',
        steps: [
          [
            'Degrees of freedom',
            tex`N_F=2-2=0`,
            'After mass closure, two energy balances determine mixed temperature and duty. Leaving both target and duty free adds one degree of freedom.',
          ],
          [
            'Capacity flow',
            tex`G=\dot m_A c_A+\dot m_B c_B`,
            fmt(A) + ' + ' + fmt(B) + ' = ' + val(G, 'kW/K'),
          ],
          [
            'Reference enthalpy',
            tex`H_i=G_i(T_i-T_{ref})`,
            fmt(Ha) + ' + ' + fmt(Hb) + ' = ' + val(H, 'kW'),
          ],
          [
            'Adiabatic mix',
            tex`T_m=T_{ref}+(H_A+H_B)/G`,
            fmt(H) + ' / ' + fmt(G) + ' = ' + val(mixed, '°C'),
          ],
          [
            'Heat transfer',
            tex`Q=G(T_o-T_m)`,
            fmt(G) + ' × (' + T + ' − ' + fmt(mixed) + ') = ' + val(Q, 'kW') + '.',
          ],
        ],
      },
    };
  },
});
