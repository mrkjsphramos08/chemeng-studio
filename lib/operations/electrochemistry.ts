import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const F = 96485.33212,
  RT = 8.314462618 * 298.15,
  reversible = 237130 / (2 * F);
const base = { j: 1, A: 100, N: 10, t: 4, f: 98 };
const fixed = { ...base, V: 1.9 },
  kinetic = { ...base, f: 100, an: 0.01, cat: 10, R: 0.15 };
function cell(polar: boolean) {
  const example = polar
    ? { ...kinetic, j: 0.5, A: 200, N: 1 }
    : { ...fixed, N: 5, f: 100, V: 2, t: 2 };
  return experiment({
    id: polar ? 'polarization' : 'electrolysis',
    name: polar ? 'Polarization' : 'Water electrolysis',
    title: 'Proton exchange cell · DC supply',
    note: 'One repeat unit with stack totals at the headers. I marks conventional current, e⁻ moves oppositely. Proton paths and bubbles are schematic. Dry volumes use 0 °C and 1 atm.',
    probe: 'Applied load (%)',
    start: 100,
    trial: 'j',
    fields: [
      field('j', 'Current density', 'j', 'A/cm²', 0, 2, 0.01, 'Operating point'),
      field('A', 'Active area per cell', 'A', 'cm²', 1, 1000, 1, 'Operating point'),
      field('N', 'Cells in series', 'N', 'cells', 1, 100, 1, 'Operating point'),
      field('t', 'Duration', 't', 'h', 0, 48, 0.25, 'Operating point'),
      field(
        'f',
        'Faradaic efficiency',
        'ηF',
        '%',
        0,
        100,
        1,
        'Operating point',
        'Fraction of charge recovered as net water splitting.',
      ),
      ...(polar
        ? [
            field(
              'an',
              'Anode exchange density',
              'j₀,a',
              'mA/cm²',
              0.0001,
              100,
              0.0001,
              'Kinetic inputs',
            ),
            field(
              'cat',
              'Cathode exchange density',
              'j₀,c',
              'mA/cm²',
              0.0001,
              100,
              0.0001,
              'Kinetic inputs',
            ),
            field('R', 'Area resistance', 'ASR', 'Ω cm²', 0, 1, 0.01, 'Kinetic inputs'),
          ]
        : [field('V', 'Specified cell voltage', 'V', 'V', 1.23, 3, 0.01, 'Operating point')]),
    ],
    presets: polar
      ? [
          ['Symmetric transfer', kinetic],
          ['Near equilibrium', { ...kinetic, j: 0.00001 }],
          ['Resistive cell', { ...kinetic, R: 0.5, j: 1.8 }],
          ['Open circuit', { ...kinetic, j: 0 }],
        ]
      : [
          ['Series stack', fixed],
          ['One cell', { ...fixed, N: 1 }],
          ['Charge loss', { ...fixed, f: 75 }],
          ['Long run', { ...fixed, t: 24, A: 300 }],
        ],
    example,
    check: (i) =>
      !Number.isInteger(i.N)
        ? 'Cell count must be an integer.'
        : i.T !== undefined && i.T !== 298.15
          ? 'Only 298.15 K is supported.'
          : undefined,
    question: polar
      ? 'Why does voltage rise as a cell works harder?'
      : 'How much hydrogen can a given charge produce?',
    intuition: polar
      ? 'Exchange current measures opposing rates at equilibrium. A small exchange density requires more polarization to drive the same net current. The ohmic contribution grows in proportion to j. At large currents slower supply or gas coverage can cause extra transport losses outside this model.'
      : 'At the positive anode, oxidation releases electrons and protons. At the negative cathode, reduction pairs two protons with two electrons to form H₂. Every series cell receives the same charge.',
    application: polar
      ? 'Compare kinetic and resistive penalties before selecting an operating point. Real electrode studies use polarization data, impedance and active-area measurements to separate mechanisms. A curve alone cannot identify a catalyst.'
      : 'Industrial hydrogen plants connect stacks to rectifiers, water treatment and gas conditioning. PEM carries H⁺ toward the cathode. Alkaline cells carry OH⁻ toward the anode and many solid oxide cells conduct oxide ions.',
    scope:
      '298.15 K, liquid water and unit gas activities. Identical series cells, constant DC, no auxiliary power. A common net yield discounts both gases equally, as for recombination. ' +
      (polar
        ? 'Effective one-electron symmetric Butler–Volmer branches with α = ½ and adjustable inputs. No concentration losses or technology fit. High loads may exceed real transport limits.'
        : 'Voltage is an independent energy accounting input above the reversible minimum. Current feasibility requires a separate polarization curve.'),
    sources: [
      [
        'US DOE · electrolysis and half reactions',
        'https://www.energy.gov/cmei/fuels/hydrogen-production-electrolysis',
      ],
      [
        'PEM review · series production',
        'https://www.sciencedirect.com/science/article/pii/S2589299124000168',
      ],
      [
        'Innsbruck · Butler–Volmer kinetics',
        'https://www.uibk.ac.at/media/filer_public/97/54/975485ae-b976-4196-82ce-4be74f0128a1/electrochemistry_fundamentals_noemi_aguilo-aguayo.pdf#page=12',
      ],
      [
        'Strathclyde · standard water splitting energies',
        'https://stax.strath.ac.uk/downloads/5m60qs23q?locale=en#page=80',
      ],
      ['NIST · water thermochemistry', 'https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=F'],
    ],
    problem: polar
      ? 'Resolve the voltage contributions at 0.5 A/cm² on 200 cm². Use 0.01 and 10 mA/cm² for anode and cathode exchange densities and 0.15 Ω cm² area resistance.'
      : 'Find gas output and electricity use for five cells at 100 A and 2 V each for two hours at full yield.',
    definitions:
      'F = 96485.33212 C/mol of electrons. R = 8.314462618 J/(mol K). Standard splitting requires ΔG° = 237.13 kJ/mol. Hydrogen LHV uses water vapor (241.826 kJ/mol), HHV liquid (285.83). Divide chemical power by DC input. A dash marks a missing denominator.',
    practice: [
      'Does doubling series count reduce kWh/kg?',
      'At fixed cell conditions both production and power double, so specific consumption stays constant.',
    ],
    extra: polar
      ? [
          'Tafel limit',
          tex`|\eta|\sim(2RT/F)\ln(j/j_0)`,
          'Only when j greatly exceeds j₀ can the reverse branch be neglected. Full inversion remains finite at zero.',
        ]
      : [
          'Nernst correction',
          tex`E=E^\circ+\frac{RT}{2F}\ln\frac{a_{H_2}\sqrt{a_{O_2}}}{a_{H_2O}}`,
          'Activities must be positive and dimensionless. Pressure shifts equilibrium voltage without changing electron counts.',
        ],
    sampleLabels: {
      I: 'Current (A)',
      V: 'Cell (V)',
      H: 'Stack H₂ (mol/h)',
      O: 'Stack O₂ (mol/h)',
      P: 'Stack (kW)',
      water: 'Water (g/h)',
    },
    inspect: (s) => val(s.I, 'A') + ' · ' + val(s.V, 'V/cell') + ' · ' + val(s.H, 'mol H₂/h'),
    compute(i: Inputs) {
      const { j, A, N, t, f } = i;
      const activation = (x: number, k: number) => ((2 * RT) / F) * Math.asinh((500 * x) / k);
      function at(x: number) {
        const a = polar ? activation(x, i.an) : 0,
          c = polar ? activation(x, i.cat) : 0,
          ohm = polar ? x * i.R : 0;
        const V = polar ? reversible + a + c + ohm : i.V,
          I = x * A,
          P = (N * V * I) / 1000,
          H = (3600 * N * I * (f / 100)) / (2 * F);
        return { a, c, ohm, V, I, P, H, O: H / 2, water: H * 18.0153, grams: H * 2.01588 };
      }
      const o = at(j),
        { I, V, H, O, P, a, c, ohm, grams, water } = o;
      const dryLitres = ((H + O) * 8.314462618 * 273.15) / 101.325;
      const eff = (v: number, k: number) => (f * k * 1000) / (2 * F * v);
      const specific = (v: number) => (2 * F * v) / (3600 * 2.01588 * (f / 100));
      const grid = axis(0, 2, ...Array.from({ length: 18 }, (_, k) => 10 ** (-10 + k / 2))),
        density = 'Current density (A/cm²)';
      const gas = plot(
        'Faraday production',
        'Current (A)',
        'H₂ (mol/h)',
        ['Stack', 'One cell'],
        grid.map((x) => x * A),
        (x) => {
          const h = at(x / A).H;
          return [h, h / N];
        },
        I,
        'Applied',
        'Every cell passes the same current.',
      );
      const losses = plot(
        'Cell polarization',
        density,
        'Voltage (V)',
        ['Total', 'Reversible'],
        grid,
        (x) => [at(x).V, reversible],
        j,
        'Load',
        'At zero current both activation terms and the IR drop vanish.',
      );
      return {
        comparison: [
          ['Stack power', val(P, 'kW')],
          ['DC · LHV', I ? val(eff(V, 241.826), '%') : '—'],
          ['DC · HHV', I ? val(eff(V, 285.83), '%') : '—'],
          ['DC · Gibbs work', I ? val(eff(V, 237.13), '%') : '—'],
        ],
        tables: [
          {
            title: 'Steady production · net splitting',
            headers: ['Quantity', 'Per cell', 'Series stack', 'Run total'],
            rows: [
              ['H₂ (mol/h → mol)', H / N, H, H * t],
              ['O₂ (mol/h → mol)', O / N, O, O * t],
              ['Dry gas (L/h → L)', dryLitres / N, dryLitres, dryLitres * t],
              ['Water (g/h → g)', water / N, water, water * t],
              ['DC (kW → kWh)', P / N, P, P * t],
            ],
          },
          {
            title: 'Electrical efficiency · DC only',
            headers: ['Basis', 'kJ/mol H₂', 'Efficiency (%)'],
            rows: [
              ['LHV', 241.826],
              ['HHV', 285.83],
              ['Gibbs', 237.13],
            ].map(([name, k]) => [name, k, I ? eff(V, Number(k)) : '—']),
          },
        ],
        outputs: {
          ...o,
          perCell: H / N,
          gas: H + O,
          litres: dryLitres,
          energy: P * t,
          reversible,
          ...(I ? { hhv: eff(V, 285.83), lhv: eff(V, 241.826), gibbs: eff(V, 237.13) } : {}),
          ...(grams ? { specific: specific(V) } : {}),
        },
        status: !I ? 'No current' : N + ' cells · ' + val(N * V, 'V'),
        warning: !I
          ? 'No power or gas. Efficiency ratios are unavailable.'
          : !H
            ? 'No net gas. Specific electricity is unavailable.'
            : eff(V, 285.83) > 100
              ? 'HHV exceeds DC input. Isothermal operation requires heat from outside the electrical boundary.'
              : undefined,
        sample: (p) => {
          const { I, V, P, H, O, water } = at(j * p);
          return { I, V, P, H, O, water };
        },
        partition: [
          'Charge per cell',
          'C',
          'Net splitting',
          I * t * 36 * f,
          'Unrecovered',
          I * t * 36 * (100 - f),
          'Faradaic efficiency partitions charge. Voltage determines the electrical cost.',
        ],
        figures: [
          ...(polar
            ? [
                losses,
                plot(
                  'Loss budget',
                  density,
                  'Loss (V)',
                  ['Anode', 'Cathode', 'Ohmic'],
                  grid,
                  (x) => {
                    const v = at(x);
                    return [v.a, v.c, v.ohm];
                  },
                  j,
                  'Load',
                  'Positive magnitudes add to the reversible voltage.',
                ),
              ]
            : []),
          gas,
          plot(
            'DC power',
            density,
            'Power (kW)',
            ['Stack'],
            grid,
            (x) => [at(x).P],
            j,
            'Load',
            'Multiply by the specified hours for kWh.',
          ),
          plot(
            'Run electricity',
            'Duration (h)',
            'Energy (kWh)',
            ['DC'],
            axis(0, Math.max(Math.min(48, t * 1.25), 1)),
            (x) => [P * x],
            t,
            'Stop',
            'Steady load throughout.',
          ),
          plot(
            'Energy bases',
            density,
            'DC efficiency (%)',
            ['LHV', 'HHV', 'Gibbs'],
            grid,
            (x) => [241.826, 285.83, 237.13].map((k) => (x ? eff(at(x).V, k) : null)),
            j,
            'Load',
            'Ratios exclude external heat. Zero current has no defined efficiency.',
          ),
          ...(f
            ? [
                plot(
                  'Electricity intensity',
                  density,
                  'kWh/kg H₂',
                  ['DC'],
                  grid,
                  (x) => [x ? specific(at(x).V) : null],
                  j,
                  'Load',
                  'Net hydrogen mass basis. Zero production is excluded.',
                ),
              ]
            : []),
        ],
        reading: {
          model: polar ? 'Symmetric Butler–Volmer' : 'Faraday stack balance',
          conditions:
            val(j, 'A/cm²') +
            ' × ' +
            val(A, 'cm²') +
            ' · ' +
            N +
            ' in series · ' +
            val(t, 'h') +
            ' · ' +
            f +
            '% yield',
          metrics: [
            ['Stack H₂', val(H, 'mol/h')],
            ['Cell voltage', val(V, 'V')],
            ['DC energy', val(P * t, 'kWh')],
            ['Electricity', grams ? val(specific(V), 'kWh/kg') : '—'],
          ],
          meaning:
            val(grams * t, 'g H₂') +
            ' recovered. ' +
            (I
              ? 'LHV ' +
                val(eff(V, 241.826), '%') +
                ' · HHV ' +
                val(eff(V, 285.83), '%') +
                ' · Gibbs ' +
                val(eff(V, 237.13), '%') +
                '.'
              : 'No electrical work.'),
          check:
            'H₂ − 2 O₂ = ' + fmt(H - 2 * O) + ' mol/h. Net water demand ' + val(water, 'g/h') + '.',
          steps: [
            [
              'Electron balance',
              tex`2H_2O\rightarrow O_2+4H^++4e^-,\quad 2H^++2e^-\rightarrow H_2`,
              val(I, 'A') +
                ' = ' +
                j +
                ' × ' +
                A +
                '. Each cell passes ' +
                val(3600 * I * t, 'C') +
                '.',
            ],
            [
              'Net production',
              tex`\dot n_{H_2}=\frac{3600 N I\eta_F}{2F}=2\dot n_{O_2}`,
              val(H / N, 'mol H₂/h per cell') +
                ' × ' +
                N +
                ' = ' +
                val(H, 'mol/h') +
                '. Stack O₂ ' +
                val(O, 'mol/h') +
                '.',
            ],
            [
              'Dry outlets and water',
              tex`V_g=(n_{H_2}+n_{O_2})RT_s/P_s`,
              val((H + O) * t, 'mol total') +
                ' · ' +
                val(dryLitres * t, 'L summed') +
                ' · ' +
                val(water * t, 'g water consumed') +
                '.',
            ],
            [
              'Reversible work',
              tex`E^\circ=\Delta G^\circ/(2F)`,
              '237130 / (2F) = ' + val(reversible, 'V') + '.',
            ],
            ...(polar
              ? ([
                  [
                    'Activation magnitudes',
                    tex`|\eta_k|=\frac{2RT}{F}\operatorname{asinh}\frac{j}{2j_{0,k}}`,
                    'Convert mA to A first. Anode ' +
                      val(a, 'V') +
                      ', cathode ' +
                      val(c, 'V') +
                      '.',
                  ],
                  [
                    'Series losses',
                    tex`V=E^\circ+\eta_a+|\eta_c|+j\,ASR`,
                    'Resistance adds ' + val(ohm, 'V') + ' for ' + val(V, 'V per cell') + '.',
                  ],
                ] as [string, string, string][])
              : []),
            [
              'DC supply',
              tex`P=NVI/1000,\quad W=Pt`,
              val(N * V, 'V') +
                ' × ' +
                val(I, 'A') +
                ' = ' +
                val(P, 'kW') +
                ' over ' +
                val(t, 'h') +
                ' gives ' +
                val(P * t, 'kWh') +
                '.',
            ],
            [
              'Product basis',
              tex`SEC=P/\dot m_{H_2},\quad \eta_B=\dot n_{H_2} B/(3600P)`,
              val(grams / 1000, 'kg/h') +
                ' · ' +
                (grams ? val(specific(V), 'kWh/kg') : 'No net production') +
                '. B is the chosen kJ/mol basis.',
            ],
          ],
        },
      };
    },
  });
}
export const electrolysis = cell(false),
  polarization = cell(true);
