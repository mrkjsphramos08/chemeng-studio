import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs, type Run } from './model';

const single = { F: 100, X: 10, S: 100, K: 2, Y: 0 };
const multi = { F: 100, X: 10, S: 100, K: 2, N: 2, bias: 0 };

// Solute-free carriers in kg. X and Y are g of solute per kg of the respective carrier.
function cascade(i: Inputs, n: number, bias: number) {
  const { F, X, S, K } = i;
  const inlet = n === 1 ? (i.Y ?? 0) : 0;
  let x = X,
    extracted = 0;
  const stages = Array.from({ length: n }, (_, k) => {
    const solvent = n === 1 ? S : (S / n) * (1 + (bias / 100) * (1 - (2 * k) / (n - 1)));
    const start = x,
      factor = (K * solvent) / F;
    x = K * start === inlet ? start : (F * start + solvent * inlet) / (F + K * solvent);
    const y = K * x,
      transfer = Math.max(0, solvent * (y - inlet));
    extracted += transfer;
    return {
      stage: k + 1,
      start,
      solvent,
      x,
      y,
      factor,
      transfer,
      recovery: (100 * extracted) / (F * X),
      residual: F * start + solvent * inlet - F * x - solvent * y,
    };
  });
  const recovery = stages[n - 1].recovery;
  return { stages, recovery, extracted, x };
}
const ratio = (x: number) => val(x, 'g/kg');
function extraction(many: boolean) {
  return experiment({
    id: many ? 'crosscurrent' : 'mixer-settler',
    name: many ? 'Crosscurrent stages' : 'Single stage',
    title: many ? 'MS-1402 · Fresh solvent train' : 'MS-1401 · Mixer–settler',
    fields: [
      field('F', 'Feed carrier', 'F', 'kg', 10, 500, 10, 'Carrier inventory'),
      field(
        'X',
        'Feed loading',
        'X₀',
        'g/kg',
        0.1,
        10,
        0.1,
        'Carrier inventory',
        'Grams of solute per kg of feed carrier.',
      ),
      field('S', 'Total solvent', 'S', 'kg', 1, 500, 5, 'Solvent'),
      field(
        'K',
        'Distribution ratio',
        'K',
        '–',
        0,
        5,
        0.1,
        'Solvent',
        'Equilibrium extract loading divided by raffinate loading.',
      ),
      ...(many
        ? [
            field('N', 'Stages', 'N', '–', 2, 5, 1, 'Allocation'),
            field(
              'bias',
              'Front loading',
              'b',
              '%',
              -90,
              90,
              5,
              'Allocation',
              'First portion is this percent above the mean. Last is equally below, with linear spacing.',
            ),
          ]
        : [
            field(
              'Y',
              'Solvent loading',
              'Yᵢ',
              'g/kg',
              0,
              30,
              0.5,
              'Solvent',
              'Inlet solute per kg of solvent. Use zero for fresh solvent.',
            ),
          ]),
    ],
    presets: many
      ? [
          ['Equal split', multi],
          ['Four contacts', { ...multi, N: 4 }],
          ['Front loaded', { ...multi, N: 3, bias: 75 }],
          ['Five contacts', { ...multi, N: 5, S: 200 }],
        ]
      : [
          ['Fresh solvent', single],
          ['Unity factor', { ...single, K: 1 }],
          ['Loaded solvent', { ...single, Y: 8 }],
          ['No affinity', { ...single, K: 0 }],
        ],
    check: (i) =>
      many && !Number.isInteger(i.N)
        ? 'Use a whole number of stages.'
        : !many && i.Y > i.K * i.X
          ? 'Solvent loading exceeds equilibrium with the feed. Lower it to avoid back extraction.'
          : undefined,
    trial: many ? 'bias' : 'S',
    start: 100,
    probe: many ? 'Inspect contact' : 'Solvent charge',
    sampleLabels: {
      stage: 'Stage',
      start: 'Feed (g/kg)',
      solvent: 'Portion (kg)',
      x: 'Raffinate (g/kg)',
      y: 'Extract (g/kg)',
      factor: 'Factor',
      transfer: 'Transferred (g)',
      recovery: 'Cumulative recovery (%)',
      residual: 'Residual (g)',
    },
    inspect: (s) =>
      `Stage ${s.stage} · ${val(s.solvent, 'kg')} solvent · X ${ratio(s.x)} · Y ${ratio(s.y)} · ${val(s.recovery, '%')} recovered`,
    note:
      (many
        ? 'Select successive contacts to inspect local outlets. Each receives fresh solvent. '
        : 'Sweep a fraction of the total solvent budget. At zero the extract loading is a limiting value only. ') +
      'Extract is drawn above raffinate for illustration. Density and settling rates are unspecified.',
    question: many
      ? 'How should a fixed solvent budget be divided?'
      : 'Does a high distribution ratio guarantee high recovery?',
    intuition: many
      ? 'Each fresh portion contacts the preceding raffinate. The fractions remaining multiply. Equal portions maximize their combined denominator at fixed total solvent. A large first portion strips more early but leaves less fresh solvent later.'
      : 'The settler separates a solvent-rich extract from the feed-carrier-rich raffinate. The ratio of outlet loadings measures affinity. The amount removed also depends on how many kilograms of each carrier are present.',
    scope:
      'One dilute solute, immiscible carriers, constant carrier quantities and a linear equilibrium through the origin. Supplied K uses solute-free mass ratios at fixed conditions. No mutual solubility, emulsification or stage inefficiency. ' +
      (many
        ? 'Fresh crosscurrent contacts only. A countercurrent cascade instead passes one solvent stream against the raffinate flow.'
        : 'Loaded solvent is allowed through equilibrium with the feed. Reverse transfer is outside this experiment.'),
    application:
      'Solvent recovery of organic acids and metal refining require selectivity over competing solutes, low carrier miscibility, manageable hazards and economical regeneration. Verify partition data, density order and phase disengagement with the actual mixture.',
    sources: [
      [
        'Harvey · Distribution and repeated extraction',
        'https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Analytical_Chemistry_2.1_by_David_Harvey/Analytical_Chemistry_2.1_%28Harvey%29/12%3A_Chromatographic_and_Electrophoretic_Methods/12.01%3A_Overview_of_Analytical_Separations',
      ],
      [
        'LearnChemE · Hunter–Nash and tie lines',
        'https://learncheme.com/quiz-yourself/interactive-self-study-modules/hunter-nash-method-for-liquid-liquid-extraction/hunter-nash-method-for-lle-summary/',
      ],
    ],
    extra: [
      'Reading a ternary diagram',
      tex`w_A+w_B+w_C=1,\qquad m_E/m_R=\overline{RM}/\overline{ME}`,
      'Each vertex is a pure component. The binodal bounds the two-phase region. Inside it, a measured tie line through mixing point M joins equilibrium endpoints R and E. The lever rule gives phase masses from opposite lengths. No binodal or tie lines are assumed here.',
    ],
    definitions:
      'F and S exclude solute. X and Y use g solute per kg of their own carrier. Divide X by 1000 + X to obtain raffinate solute mass fraction. E is the dimensionless extraction factor. Utilization is net grams transferred per kg of total solvent.',
    example: many ? multi : single,
    problem:
      'Contact 100 kg feed carrier at 10 g/kg with 100 kg fresh solvent. K = 2 on a carrier basis. ' +
      (many
        ? 'Use two equal portions and compare with one contact.'
        : 'Find both loadings, net transfer and recovery.'),
    practice: many
      ? [
          'Does reversing the allocation order change total recovery?',
          'The intermediate loadings change. The product of the factors 1 + E is independent of their order for fresh solvent and constant K.',
        ]
      : [
          'At K = 2, what solvent mass leaves half the feed solute?',
          'With fresh solvent S = F/2 makes KS/F = 1. Equal amounts of solute remain in the two phases.',
        ],
    compute: (i): Run => {
      const { F, X, S, K } = i,
        n = many ? i.N : 1,
        bias = many ? i.bias : 0,
        Y = many ? 0 : i.Y;
      const { stages, recovery, extracted, x } = cascade(i, n, bias);
      const one = cascade(i, 1, 0).recovery;
      const equal = cascade(i, n, 0).recovery;
      const inlet = F * X,
        remaining = F * x,
        utilization = extracted / S;
      const mass = inlet + S * Y - remaining - stages.reduce((sum, s) => sum + s.y * s.solvent, 0);
      const sample = (f: number) =>
        many ? stages[Math.round(f * (n - 1))] : cascade({ ...i, S: S * f }, 1, 0).stages[0];
      const comparison = plot(
        'Solvent budget',
        'S/F (kg/kg carrier)',
        'Recovery (%)',
        many
          ? ['Selected split', 'One stage', 'Equal split']
          : ['Selected solvent', 'Fresh solvent'],
        axis(1 / F, 500 / F, S / F),
        (q) => {
          const batch = { ...i, S: q * F };
          return many
            ? [
                cascade(batch, n, bias).recovery,
                cascade(batch, 1, 0).recovery,
                cascade(batch, n, 0).recovery,
              ]
            : [cascade(batch, 1, 0).recovery, cascade({ ...batch, Y: 0 }, 1, 0).recovery];
        },
        S / F,
        'Run',
        'Every curve at the same horizontal coordinate uses the same total mass of solvent.',
      );
      const profile = {
        ...plot(
          'Outlet loadings',
          'Contact number',
          'Solute (g/kg carrier)',
          ['Raffinate X', 'Extract Y'],
          stages.map((s) => s.stage),
          (k) => [stages[k - 1].x, stages[k - 1].y],
          n,
          'Final',
          'Each pair obeys Y = KX. Points are distinct equilibrium contacts.',
        ),
        discrete: true,
        dots: [0, 1],
      };
      // Keep the plotted balance on the same dilute scale as the equilibrium model.
      const minX = Math.max(0, X - ((50 - Y) * stages[0].solvent) / F);
      const equilibrium = plot(
        'First contact',
        'X (g/kg feed carrier)',
        'Y (g/kg solvent)',
        ['Equilibrium', 'Balance'],
        axis(minX, X, stages[0].x),
        (v) => [v * K, Y + (F * (X - v)) / stages[0].solvent],
        stages[0].x,
        'Split',
        'The intersection satisfies the solute balance and distribution law simultaneously.',
      );
      const figures = many
        ? [
            comparison,
            profile,
            plot(
              'Redistribute solvent',
              'Front loading (%)',
              'Recovery (%)',
              ['Selected stages', 'One stage'],
              axis(-90, 90, bias),
              (b) => [cascade(i, n, b).recovery, one],
              bias,
              'Split',
              'Zero bias gives equal masses in all contacts.',
            ),
            equilibrium,
          ]
        : [
            comparison,
            equilibrium,
            plot(
              'Carrier allocation',
              'Solvent (kg)',
              'Feed solute (g)',
              ['Transferred', 'Remaining'],
              axis(1, 500, S),
              (s) => {
                const m = cascade({ ...i, S: s }, 1, 0).extracted;
                return [m, inlet - m];
              },
              S,
              'Run',
              'Subtract solute already in the incoming solvent before reporting transfer.',
            ),
          ];
      return {
        outputs: {
          recovery,
          extracted,
          inlet,
          remaining,
          x,
          y: stages[n - 1].y,
          one,
          equal,
          mass,
          utilization,
          average: Y + utilization,
        },
        sample,
        figures,
        status: many ? n + ' stages' : extracted > 1e-10 ? 'Equilibrium split' : 'No transfer',
        reading: {
          model: many ? 'Crosscurrent balance' : 'Single equilibrium contact',
          conditions: `S/F = ${fmt(S / F)} · K = ${K} · ${val(S, 'kg')} total solvent`,
          metrics: [
            ['Recovery', val(recovery, '%')],
            ['Raffinate X', ratio(x)],
            ['Extract Y' + (many ? ' (pool)' : ''), ratio(Y + utilization)],
            ['Net transfer', val(extracted, 'g')],
          ],
          meaning: many
            ? `One contact recovers ${val(one, '%')}. This split gains ${fmt(recovery - one)} percentage points. Equal portions recover ${val(equal, '%')}.`
            : `The extraction factor is ${fmt((K * S) / F)}. Incoming solvent contains ${val(S * Y, 'g')}. Net pickup is ${ratio(utilization)} solvent.`,
          check: `Overall solute residual ${val(mass, 'g')}. Largest contact residual ${val(Math.max(...stages.map((s) => Math.abs(s.residual))), 'g')}. Carrier masses unchanged.`,
          steps: [
            [
              'Set the inventory',
              tex`m_0=FX_0,\qquad E_j=KS_j/F`,
              `${F} × ${X} = ${val(inlet, 'g')} fed. ${many ? 'Mean portion ' + val(S / n, 'kg') + ' with ' + bias + '% front loading.' : 'Solvent enters at ' + ratio(Y) + '.'}`,
            ],
            ...stages.map((s): [string, string, string] => [
              'Contact ' + s.stage,
              tex`X_j=\frac{FX_{j-1}+S_jY_i}{F+KS_j},\quad Y_j=KX_j`,
              `${ratio(s.start)} feed with ${val(s.solvent, 'kg')} solvent gives E = ${fmt(s.factor)}, X = ${ratio(s.x)}, Y = ${ratio(s.y)}. Net transfer ${val(s.transfer, 'g')}, cumulative recovery ${val(s.recovery, '%')}.`,
            ]),
            [
              'Check the raffinate',
              tex`\eta=100(1-X_N/X_0),\quad u=F(X_0-X_N)/S`,
              `${val(remaining, 'g')} remains. Recovery ${val(recovery, '%')}, utilization ${ratio(utilization)} solvent. Combined extract loading ${ratio(Y + utilization)}.`,
            ],
            ...(many
              ? [
                  [
                    'Compare fresh portions',
                    tex`X_N/X_0=\prod_{j=1}^N(1+E_j)^{-1}`,
                    `With all solvent at once, 1/(1 + ${fmt((K * S) / F)}) remains and ${val(one, '%')} transfers.`,
                  ] as [string, string, string],
                ]
              : []),
          ],
        },
      };
    },
  });
}
export const singleStage = extraction(false),
  crosscurrent = extraction(true);
