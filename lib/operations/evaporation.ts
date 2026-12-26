import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs, type Run } from './model';

// NIST Steam Tables, Table 1, saturated liquid and vapor. MPa converted to kPa.
// T (°C), p (absolute kPa), h_f and h_fg (kJ/kg).
const water = [
  [20, 2.339, 83.91, 2453.5],
  [25, 3.17, 104.83, 2441.7],
  [30, 4.247, 125.73, 2429.8],
  [35, 5.629, 146.63, 2417.9],
  [40, 7.385, 167.53, 2406],
  [45, 9.595, 188.43, 2394],
  [50, 12.352, 209.3, 2381.9],
  [60, 19.946, 251.2, 2357.7],
  [70, 31.201, 293.1, 2333],
  [80, 47.414, 335, 2308],
  [90, 70.182, 377, 2282.5],
  [100, 101.42, 419.2, 2256.4],
  [110, 143.38, 461.4, 2229.6],
  [120, 198.67, 503.8, 2202.1],
  [130, 270.28, 546.4, 2173.7],
  [140, 361.54, 589.2, 2144.3],
  [150, 476.16, 632.2, 2113.7],
  [160, 618.23, 675.5, 2082],
];
export function saturated(t: number) {
  if (!(t >= 20 && t <= 160)) throw RangeError('Water table covers 20–160 °C.');
  const k = Math.max(
    1,
    water.findIndex((row) => row[0] >= t),
  );
  const a = water[k - 1],
    b = water[k],
    f = (t - a[0]) / (b[0] - a[0]);
  const at = (j: number) => a[j] + f * (b[j] - a[j]);
  return { p: at(1), h: at(2), latent: at(3) };
}
const single = { F: 1000, x: 10, z: 25, t: 40, T: 100, S: 120, U: 2, A: 10 };
const pair = { F: 1000, x: 10, z: 25, t: 40, T: 100, S: 120, U: 2, B: 70 };

function design(i: Inputs, two: boolean) {
  const { F, x, z, t, T, S, U } = i,
    a = saturated(T),
    b = two ? saturated(i.B) : a,
    steam = saturated(S);
  const P = (F * x) / z,
    V = F - P,
    heat = F * (a.h - saturated(t).h),
    drop = a.h - b.h;
  // L1 enters effect 2 at h1. Its sensible release contributes to V2.
  const V1 = (V * b.latent - F * drop) / (a.latent + b.latent - drop),
    Vfirst = two ? V1 : V;
  const L = F - Vfirst,
    V2 = V - Vfirst,
    Q1 = heat + Vfirst * a.latent,
    Q2 = two ? Vfirst * a.latent : 0;
  const A1 = Q1 / (3600 * U * (S - T)),
    A2 = two ? Q2 / (3600 * U * (T - i.B)) : 0;
  const D = Q1 / steam.latent,
    economy = V / D;
  const energy =
    F * saturated(t).h +
    D * steam.latent -
    P * b.h -
    Vfirst * (a.h + a.latent) -
    V2 * (b.h + b.latent) +
    Q2;
  return {
    P,
    V,
    V1: Vfirst,
    V2,
    L,
    x1: (F * x) / L,
    Q1,
    Q2,
    A1,
    A2,
    D,
    economy,
    heat,
    flash: L * drop,
    p1: a.p,
    p2: b.p,
    capacity: two ? V : (V * i.A) / A1,
    feedCapacity: two ? F : (F * i.A) / A1,
    simple: (V * steam.latent) / (heat + V * a.latent),
    energy,
    mass: F - P - Vfirst - V2,
    solute: (F * x - P * z) / 100,
    second: Q2 + L * drop - V2 * b.latent,
  };
}
const flow = (n: number) => val(n, 'kg/h');
function evaporation(two: boolean) {
  return experiment({
    id: two ? 'forward-feed' : 'single-effect',
    name: two ? 'Two effects' : 'Single effect',
    title: two ? 'EV-1102 · Forward feed' : 'EV-1101 · Steam chest',
    fields: [
      field('F', 'Feed rate', 'F', 'kg/h', 100, 5000, 50, 'Solution'),
      field('x', 'Feed solute', 'x', 'wt %', 1, 35, 1, 'Solution'),
      field('z', 'Target solute', 'z', 'wt %', 2, 50, 1, 'Solution'),
      field('t', 'Feed temperature', 'Tᶠ', '°C', 20, 120, 1, 'Solution'),
      field('S', 'Saturated steam', 'Tₛ', '°C', 90, 160, 1, 'Heat transfer'),
      field('T', two ? 'First boil' : 'Boiling point', 'T₁', '°C', 60, 120, 1, 'Heat transfer'),
      ...(two ? [field('B', 'Second boil', 'T₂', '°C', 50, 110, 1, 'Heat transfer')] : []),
      field('U', 'Overall coefficient', 'U', 'kW/(m² K)', 0.2, 4, 0.1, 'Heat transfer'),
      ...(!two
        ? [
            field(
              'A',
              'Installed area',
              'A',
              'm²',
              0.5,
              100,
              0.5,
              'Capacity check',
              'Independent rating at the target composition.',
            ),
          ]
        : []),
    ],
    presets: two
      ? [
          ['Forward feed', pair],
          ['Preheated feed', { ...pair, t: 100 }],
          ['Narrow second gap', { ...pair, B: 95 }],
          ['Deep vacuum', { ...pair, B: 50, z: 40 }],
        ]
      : [
          ['Cold feed', single],
          ['Boiling feed', { ...single, t: 100 }],
          ['Limited area', { ...single, A: 4 }],
          ['Vacuum operation', { ...single, T: 70, S: 105 }],
        ],
    check: (i) =>
      i.z <= i.x
        ? 'Target concentration must exceed feed concentration.'
        : i.S <= i.T || (two && i.T <= i.B)
          ? 'Steam and successive boiling temperatures must decrease strictly.'
          : i.t > i.T
            ? 'Feed must enter at or below the first boiling point.'
            : design(i, two).V1 <= 0
              ? 'Flashing alone meets or exceeds this removal. Increase the target or reduce the boiling point drop.'
              : undefined,
    trial: 't',
    probe: 'Feed loading',
    start: 100,
    sampleLabels: {
      F: 'Feed (kg/h)',
      V: 'Vapor (kg/h)',
      D: 'Steam (kg/h)',
      area: 'Total area (m²)',
    },
    inspect: (s) => `${flow(s.F)} feed · ${flow(s.D)} steam · ${val(s.area, 'm²')} required`,
    note: 'The loading probe scales flow and required surface from zero to the design point. Temperatures and compositions stay fixed. Pipe motion indicates direction only.',
    question: two
      ? 'How much fresh steam does the second effect save?'
      : 'Will the installed surface handle the target concentration?',
    intuition: two
      ? 'A lower pressure lets the next body boil below the condensation temperature of the first vapor. The hot liquor also flashes as pressure falls. A smaller temperature gap requires more surface for the same duty.'
      : 'Only water leaves overhead. First heat the whole feed, then supply latent heat for the water removed. Increasing installed surface raises the throughput possible at the target. It does not change the design duty.',
    scope:
      'Steady, well mixed bodies with a nonvolatile solute, water-like liquid enthalpy and zero boiling-point elevation. Saturated heating vapor drains as saturated liquid. No losses, pressure drop or heat of mixing. Specified boiling temperatures fix pressures. ' +
      (two
        ? 'Common U, independently sized surfaces and full first-vapor reuse.'
        : 'Capacity adjusts feed at fixed target, U and temperatures.'),
    application:
      'Juice and liquor concentrators often use falling films to shorten exposure or forced circulation to handle fouling. Real viscosity changes U. Boiling-point elevation consumes available temperature difference and requires solution-specific data.',
    sources: [
      [
        'NIST · Steam tables, Table 1',
        'https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=906704#page=5',
      ],
      [
        'NPTEL · Multiple-effect balances',
        'https://archive.nptel.ac.in/content/storage2/courses/103107096/module4/lecture4/lecture4.pdf',
      ],
    ],
    extra: [
      'Temperature budget',
      tex`\Delta T_{\rm useful}=T_{\rm steam}-T_{\rm sat}-\Delta T_{\rm BPE}`,
      'A measured elevation raises the liquid temperature at fixed pressure. Here the elevation is zero. Concentrated examples illustrate balances only.',
    ],
    definitions:
      'P is product, V vapor, L intermediate liquid and D fresh steam in kg/h. h is liquid enthalpy and λ latent heat in kJ/kg. Q is in kJ/h before conversion to kW. Percentages use total solution mass.',
    example: two ? pair : single,
    problem:
      'Concentrate 1,000 kg/h from 10 to 25 wt % starting at 40 °C with 120 °C steam and U = 2 kW/(m² K). ' +
      (two
        ? 'Boil at 100 then 70 °C. Size both effects and compare steam use.'
        : 'Boil at 100 °C. Find steam demand and check a 10 m² chest.'),
    practice: two
      ? [
          'What happens as the second boil approaches the first?',
          'Flash assistance vanishes and the required second area diverges. Equal temperatures cannot transfer a positive duty.',
        ]
      : [
          'Does doubling U halve steam use?',
          'It halves the surface required. Steam use follows enthalpy demand at fixed throughput.',
        ],
    compute: (i): Run => {
      const o = design(i, two),
        { F, x, z, t, S, T, U, B } = i;
      const { P, V, V1, V2, L, heat, D, Q1, Q2, A1, A2, economy } = o;
      const limited = !two && A1 > i.A + 1e-10;
      const range = axis(20, T, t);
      const duty = (q: number) => val(q / 3600, 'kW');
      return {
        outputs: o,
        status: two ? 'Two effects' : limited ? 'Area limited' : 'Area sufficient',
        warning: limited
          ? `The requested design needs ${val(A1, 'm²')}. Reduce feed to ${flow(o.feedCapacity)} or add area.`
          : undefined,
        sample: (f) => ({ F: f * F, D: f * D, V: f * V, area: f * (A1 + A2) }),
        figures: [
          plot(
            'Feed preheat and steam economy',
            'Feed temperature (°C)',
            'Water / steam (kg/kg)',
            two ? ['Two effects', 'Single at T₁'] : ['Single effect'],
            range,
            (n) => {
              const d = design({ ...i, t: n }, two);
              return two ? [d.economy, d.simple] : [d.economy];
            },
            t,
            'Feed',
            'Preheating shifts part of the heat load outside this boundary.',
          ),
          plot(
            'Concentration balance',
            'Product solute (wt %)',
            'Flow (kg/h)',
            ['Product', 'Water removed'],
            axis(x, 50, z),
            (n) => [(F * x) / n, F - (F * x) / n],
            z,
            'Target',
            'Material balance only. The thermal split can become infeasible near zero removal.',
          ),
          plot(
            'Surface requirement',
            'U (kW/(m² K))',
            'Area (m²)',
            two ? ['First', 'Second'] : ['Required', 'Installed'],
            axis(0.2, 4, U),
            (n) => [(A1 * U) / n, two ? (A2 * U) / n : i.A],
            U,
            'Run',
            'Heat duties and temperature differences stay fixed.',
          ),
          plot(
            'Heat supplied',
            'Feed temperature (°C)',
            'Duty (kW)',
            two ? ['Fresh steam', 'Reused'] : ['Sensible', 'Latent'],
            range,
            (n) => {
              const d = design({ ...i, t: n }, two);
              return two ? [d.Q1 / 3600, Q2 / 3600] : [d.heat / 3600, (Q1 - heat) / 3600];
            },
            t,
            'Feed',
            'Reused heat is internal to the two-body boundary.',
          ),
        ],
        reading: {
          model: two ? 'Forward-feed design' : 'Single-effect design and rating',
          conditions: `${flow(F)} · ${x} → ${z} wt % · ${duty(Q1)} external`,
          metrics: [
            ['Evaporated', flow(V)],
            ['Fresh steam', flow(D)],
            ['Economy', val(economy, 'kg/kg')],
            ['Area needed', val(A1 + A2, 'm²')],
          ],
          meaning: two
            ? `Compared with a single body at ${T} °C, reuse saves ${val(100 * (1 - o.simple / economy), '%')} of fresh steam. The second body uses ${val((100 * A2) / (A1 + A2), '%')} of the surface.`
            : `At ${i.A} m², the full-load capacity is ${flow(o.capacity)} evaporated at ${z} wt % product. ${limited ? 'The feed exceeds this rating.' : 'The design fits this rating.'}`,
          check: `Residuals · mass ${flow(o.mass)}, solute ${flow(o.solute)}, net energy ${val(o.energy, 'kJ/h')}${two ? ', second effect ' + val(o.second, 'kJ/h') : ''}.`,
          steps: [
            [
              'Conserve solute',
              tex`P=Fx/z,\quad V=F-P`,
              `${F} × ${x}/${z} = ${flow(P)} product. Remove ${flow(V)} of water.`,
            ],
            [
              'Warm the feed',
              tex`Q_f=F(h_1-h_f)`,
              `${F} × (${fmt(saturated(T).h)} − ${fmt(saturated(t).h)}) kJ/h = ${duty(heat)}. First pressure ${val(o.p1, 'kPa absolute')}.`,
            ],
            ...(two
              ? ([
                  [
                    'Split the evaporation',
                    tex`V_1\lambda_1+(F-V_1)(h_1-h_2)=(V-V_1)\lambda_2`,
                    `λ₁ = ${saturated(T).latent}, λ₂ = ${saturated(B).latent} kJ/kg. V₁ = ${flow(V1)}, V₂ = ${flow(V2)}. The ${flow(L)} liquor reaches ${val(o.x1, 'wt %')}.`,
                  ],
                  [
                    'Reuse and flash',
                    tex`Q_2=V_1\lambda_1,\quad Q_{flash}=L(h_1-h_2)`,
                    `At ${val(o.p2, 'kPa absolute')}, ${duty(Q2)} reused plus ${duty(o.flash)} from cooling the liquor supplies vaporization.`,
                  ],
                ] as [string, string, string][])
              : []),
            [
              'Supply external heat',
              tex`Q_1=Q_f+V_1\lambda_1,\quad D=Q_1/\lambda_s,\quad E=V/D`,
              `${duty(heat)} + ${duty(Q1 - heat)} = ${duty(Q1)}. Divide ${val(Q1, 'kJ/h')} by ${saturated(S).latent} kJ/kg to obtain ${flow(D)} steam and economy ${fmt(economy)}.`,
            ],
            [
              'Size the surfaces',
              tex`A_j=Q_j/(3600 U\Delta T_j)`,
              `First gap ${S - T} K gives ${val(A1, 'm²')}. ${two ? 'Second gap ' + fmt(T - B) + ' K gives ' + val(A2, 'm²') + '.' : 'Installed area supports ' + flow(o.feedCapacity) + ' feed by scaling F by installed/required area.'}`,
            ],
          ],
        },
      };
    },
  });
}
export const singleEffect = evaporation(false),
  forwardFeed = evaporation(true);
