import { axis, fmt } from '../study/model';
import { experiment, field, plot, val, type Inputs, type Run } from './model';

const tray = { M: 2, A: 0.5, X0: 0.8, Xc: 0.4, Xe: 0.1, Xt: 0.2, N: 0.8 };
const thin = { M: 2, X0: 0.8, Xe: 0.1, Xt: 0.2, tau: 2, n: 1.4 };
export function waterInventory(M: number, X0: number, X: number) {
  return { X, wet: (100 * X) / (1 + X), mass: M * (1 + X), removed: M * (X0 - X) };
}
export function thinLayer(t: number, tau: number, n: number) {
  return Math.exp(-((t / tau) ** n));
}
function drying(empirical: boolean) {
  return experiment({
    id: empirical ? 'kinetics' : 'drying-rate',
    name: empirical ? 'Drying kinetics' : 'Drying-rate curve',
    title: 'D-1001 · Tray dryer',
    probe: 'Elapsed time',
    sampleLabels: {
      t: 'Time (h)',
      X: 'Dry basis (kg/kg)',
      wet: 'Wet basis (%)',
      mass: 'Tray contents (kg)',
      removed: 'Water removed (kg)',
      ...(!empirical ? { rate: 'Drying flux (kg/(m² h))' } : {}),
    } as Record<string, string>,
    start: 55,
    inspect: (s) =>
      val(s.t, 'h') +
      ' · X ' +
      fmt(s.X) +
      ' · ' +
      val(s.wet, '% wet basis') +
      ' · ' +
      val(s.removed, 'kg removed'),
    note:
      (empirical
        ? 'The balance follows Page to its target. '
        : 'The balance follows the batch to its target. ') +
      'The bar shows the fraction of requested water removal. Air arrows, heater and sensor are illustrative. Temperature is unspecified.',
    fields: [
      field('M', 'Dry solids', 'M', 'kg', 0.1, 10, 0.1, 'Tray inventory'),
      ...(!empirical ? [field('A', 'Exposed area', 'A', 'm²', 0.05, 2, 0.05, 'Tray inventory')] : []),
      field('X0', 'Initial', 'X₀', 'kg/kg', 0.05, 2, 0.01, 'Dry basis · water per dry solid'),
      field('Xt', 'Target', 'Xₜ', 'kg/kg', 0.01, 1.95, 0.01, 'Dry basis · water per dry solid'),
      field('Xe', 'Equilibrium', 'Xₑ', 'kg/kg', 0, 0.5, 0.01, 'Dry basis · water per dry solid'),
      ...(empirical
        ? [
            field(
              'tau',
              'Common time',
              'τ',
              'h',
              0.1,
              8,
              0.1,
              'Empirical curves',
              'Time to MR = 1/e for each curve.',
            ),
            field('n', 'Page exponent', 'n', '–', 1, 2, 0.05, 'Empirical curves'),
          ]
        : [
            field('Xc', 'Critical', 'X꜀', 'kg/kg', 0.02, 1.5, 0.01, 'Dry basis · water per dry solid'),
            field('N', 'Constant flux', 'N꜀', 'kg/(m² h)', 0.1, 4, 0.1, 'Rate law'),
          ]),
    ],
    presets: empirical
      ? [
          ['Matched time scale', thin],
          ['Newton limit', { ...thin, n: 1 }],
          ['Stronger curvature', { ...thin, n: 1.9 }],
          ['Early target', { ...thin, Xt: 0.55 }],
        ]
      : [
          ['Both periods', tray],
          ['Constant only', { ...tray, Xt: 0.55 }],
          ['Falling only', { ...tray, X0: 0.35 }],
          ['Near equilibrium', { ...tray, Xt: 0.11 }],
        ],
    trial: empirical ? 'n' : 'N',
    check: (i) =>
      i.Xt >= i.X0
        ? 'Set the target below the initial moisture.'
        : i.Xt <= i.Xe
          ? 'The target must exceed equilibrium. Reaching equilibrium would take infinite time.'
          : !empirical && i.Xc <= i.Xe
            ? 'Critical moisture must exceed equilibrium.'
            : undefined,
    question: empirical
      ? 'Can two drying curves agree at one time and disagree later?'
      : 'Why are the last grams slow to leave?',
    intuition: empirical
      ? 'Moisture ratio measures the fraction of initial free water remaining. Match both curves at one e-fold time τ. A larger Page exponent delays early loss and steepens the later decline. A curve shape alone cannot identify a mechanism.'
      : 'A wet surface can sustain an approximately constant flux. As internal supply becomes limiting the flux falls. Here it decreases in proportion to moisture above equilibrium. Below the critical point, halving free moisture takes the same time at every step.',
    scope:
      'Uniform mean moisture, constant dry mass and fixed surroundings. All X inputs are kg water per kg dry solid. ' +
      (empirical
        ? 'Prescribed thin-layer curves with common e-fold time. The exponent range 1–2 is a teaching interval with finite initial slopes. No regression, air dependence or mechanistic inference.'
        : 'Constant exposed area, no warmup or shrinkage, one linear falling period. Critical and equilibrium moisture and constant flux are supplied for these conditions. No energy or air balance.'),
    application: empirical
      ? 'Food processors compare thin-layer tests under matched conditions. Transfer to another material or dryer needs new measurements.'
      : 'Tray drying of granules often spends much of the batch below critical moisture. Validate the assumed rate curve by weighing samples before choosing a cycle time.',
    sources: empirical
      ? [
          ['Processes · Reassessment of thin-layer models', 'https://www.mdpi.com/2227-9717/10/1/118'],
          ['Foods · Experimental thin-layer equations', 'https://www.mdpi.com/2304-8158/8/5/147'],
        ]
      : [
          [
            'NPTEL · Critical moisture and drying periods',
            'https://archive.nptel.ac.in/content/storage2/courses/103103027/pdf/mod4.pdf#page=4',
          ],
          [
            'Perry’s Chemical Engineers’ Handbook · Solids drying fundamentals',
            'https://schneider.cheme.cmu.edu/Files/Perry%27s%20Chemical%20Engineers%27%20Handbook%207th%20Edition/12.%20Psychrometry%2C%20Evaporative%20Cooling%2C%20and%20Solids%20Drying.pdf#page=27',
          ],
        ],
    extra: [
      'Moisture bases',
      'X=m_w/M,\\quad w=m_w/(M+m_w)=X/(1+X),\\quad X=w/(1-w)',
      'Water mass (kg) changes while M stays fixed. Wet-basis fraction w must be below one. Multiply it by 100 for the percentage displayed on the dryer.',
    ],
    definitions:
      't is in hours. X − Xₑ is free moisture. The tray weighs M(1 + X) kg excluding tare. ' +
      (empirical
        ? 'MR is dimensionless, k for Newton is 1/τ in h⁻¹ and k for Page is τ⁻ⁿ in h⁻ⁿ. Both τ and n are illustrative inputs.'
        : 'N is the evaporation flux per exposed area in kg/(m² h). t₁ and t₂ are the constant and falling durations. Xₛ is the smaller of X₀ and X꜀.'),
    example: empirical ? { ...thin, n: 2, X0: 0.9, Xt: 0.3 } : tray,
    problem: empirical
      ? 'For 2 kg dry solids, X₀ = 0.9, Xₑ = 0.1 and Xₜ = 0.3, compare Newton and Page at τ = 2 h and n = 2.'
      : 'Dry 2 kg dry solids from X = 0.8 to 0.2. Use 0.5 m², N꜀ = 0.8 kg/(m² h), X꜀ = 0.4 and Xₑ = 0.1. Split the time by period.',
    practice: empirical
      ? [
          'What happens to the time ranking if the target MR exceeds 1/e?',
          'For n > 1, Page takes longer before the crossing. After it, Page reaches a given MR sooner. Set n = 1 for identical histories.',
        ]
      : [
          'Double the exposed area at constant N꜀. Which duration changes?',
          'Both durations halve because both scale with dry loading M/A. The total water removed is unchanged.',
        ],
    compute: (i): Run => {
      const { M, X0, Xe, Xt } = i;
      const removed = M * (X0 - Xt),
        wet = (100 * Xt) / (1 + Xt);
      const balance =
        'Tray mass loss − water removed = ' + val(M * (1 + X0) - M * (1 + Xt) - removed, 'kg') + '.';
      const inventoryStep: [string, string, string] = [
        'Check the inventory',
        'm_{lost}=M(X_0-X_t),\\qquad w_t=X_t/(1+X_t)',
        M +
          ' × (' +
          X0 +
          ' − ' +
          Xt +
          ') = ' +
          val(removed, 'kg') +
          '. Target = ' +
          val(wet, '% wet basis') +
          '.',
      ];
      if (empirical) {
        const { n, tau } = i,
          mr = (Xt - Xe) / (X0 - Xe),
          log = -Math.log(mr),
          newton = tau * log,
          time = tau * log ** (1 / n);
        const at = (t: number, p = n) => (t === 0 ? X0 : Xe + (X0 - Xe) * thinLayer(t, tau, p));
        const T = axis(0, Math.max(time, newton, tau), time, newton, tau);
        return {
          outputs: { time, removed, wet, newton, mr },
          sample: (f) => ({ t: f * time, ...waterInventory(M, X0, at(f * time)) }),
          status: 'Empirical · Page',
          figures: [
            plot(
              'Matched thin-layer histories',
              'Time (h)',
              'Moisture ratio',
              ['Page', 'Newton', 'Target'],
              T,
              (t) => [thinLayer(t, tau, n), thinLayer(t, tau, 1), mr],
              tau,
              '1/e',
              'The curves continue past collection for comparison. At τ both have lost 63.2% of their initial free water.',
            ),
            plot(
              'Dry-basis moisture',
              'Time (h)',
              'X (kg/kg)',
              ['Page', 'Newton'],
              T,
              (t) => [at(t), at(t, 1)],
              time,
              'Page target',
              'The balance on the apparatus uses Page.',
            ),
            plot(
              'Exponent sensitivity',
              'Page exponent',
              'Target time (h)',
              ['Page', 'Newton'],
              axis(1, 2, n),
              (p) => [tau * log ** (1 / p), newton],
              n,
              'Run',
              'The common time scale stays fixed while the Page coefficient changes units.',
            ),
          ],
          reading: {
            model: 'Newton and Page',
            conditions: 'τ = ' + val(tau, 'h') + ' · n = ' + n,
            metrics: [
              ['Page time', val(time, 'h')],
              ['Newton time', val(newton, 'h')],
              ['Difference', val(time - newton, 'h')],
              ['Water removed', val(removed, 'kg')],
            ],
            meaning:
              Math.abs(time - newton) < 1e-10
                ? 'The two times agree at this target.'
                : (time > newton ? 'Newton' : 'Page') +
                  ' reaches this target first under the chosen normalization. Neither curve is fitted to a measured batch.',
            check: balance + ' Page returns X = ' + fmt(at(time)) + ' at the computed time.',
            steps: [
              ['Remove equilibrium moisture', 'MR=(X-X_e)/(X_0-X_e)', 'Target MR = ' + fmt(mr) + '.'],
              [
                'Invert Newton',
                'MR_N=e^{-t/\\tau},\\quad t_N=-\\tau\\ln MR',
                '−' + tau + ' ln(' + fmt(mr) + ') = ' + val(newton, 'h') + '.',
              ],
              [
                'Invert Page',
                'MR_P=e^{-(t/\\tau)^n},\\quad t_P=\\tau(-\\ln MR)^{1/n}',
                tau + ' × ' + fmt(log) + '^(1/' + n + ') = ' + val(time, 'h') + '.',
              ],
              inventoryStep,
            ],
          },
        };
      }
      const { A, N, Xc } = i,
        k = (A * N) / M,
        span = Xc - Xe,
        start = Math.min(X0, Xc);
      const constant = Math.max(0, X0 - Math.max(Xt, Xc)) / k;
      const falling = Xt < Xc ? (span / k) * Math.log((start - Xe) / (Xt - Xe)) : 0;
      const time = constant + falling,
        both = !!(constant && falling);
      const rate = (X: number) => N * Math.min(1, (X - Xe) / span);
      const at = (t: number) => {
        const X =
          t <= constant ? X0 - k * t : Xe + (start - Xe) * Math.exp((-k * (t - constant)) / span);
        return { t, ...waterInventory(M, X0, X), rate: rate(X) };
      };
      const T = axis(0, time, constant, time);
      const status = both ? 'Two periods' : constant ? 'Constant only' : 'Falling only';
      return {
        outputs: { time, constant, falling, removed, wet },
        sample: (f) => at(f * time),
        status,
        figures: [
          plot(
            'Moisture through the batch',
            'Elapsed time (h)',
            'X (kg/kg dry)',
            ['Bulk', 'Critical', 'Equilibrium'],
            T,
            (t) => [at(t).X, Xc, Xe],
            both ? constant : time,
            both ? 'Transition' : 'Target',
            both
              ? 'The straight segment ends at critical moisture. The declining slope then reflects reduced flux.'
              : 'The target interval occupies a single period.',
          ),
          plot(
            'Drying-rate curve',
            'X (kg/kg dry)',
            'Flux (kg/(m² h))',
            ['Rate law'],
            axis(Xe, Math.max(X0, Xc), Xc, Xt, X0),
            (x) => [rate(x)],
            Xc,
            'Critical',
            'Read right to left as drying proceeds. The full law extends beyond the batch interval.',
          ),
          plot(
            'Water inventory',
            'Time (h)',
            'Water (kg)',
            ['Removed', 'Remaining'],
            T,
            (t) => [at(t).removed, M * at(t).X],
            time,
            'Target',
            'Their sum must equal the initial water mass.',
          ),
          plot(
            'Area sensitivity',
            'Exposed area (m²)',
            'Time (h)',
            ['Constant', 'Falling'],
            axis(0.05, 2, A),
            (a) => [(constant * A) / a, (falling * A) / a],
            A,
            'Run',
            'Flux and dry mass are fixed.',
          ),
        ],
        reading: {
          model: 'Piecewise drying rate',
          conditions: status + ' · ' + val(M / A, 'kg dry/m²'),
          metrics: [
            ['Target time', val(time, 'h')],
            ['Constant', val(constant, 'h')],
            ['Falling', val(falling, 'h')],
            ['Water removed', val(removed, 'kg')],
          ],
          meaning:
            'The falling period takes ' +
            val((100 * falling) / time, '%') +
            ' of this cycle. The final rate is ' +
            val(rate(Xt), 'kg/(m² h)') +
            '.',
          check: balance + ' Final X = ' + fmt(at(time).X) + '.',
          steps: [
            [
              'Relate flux to moisture',
              '-dX/dt=AN/M,\\quad N=N_c\\min(1,(X-X_e)/(X_c-X_e))',
              'Above critical moisture the decline is ' + val(k, 'kg/(kg h)') + '.',
            ],
            [
              'Wet surface',
              't_1=\\frac{M}{AN_c}\\max(0,X_0-\\max(X_t,X_c))',
              'Constant interval = ' + val(constant, 'h') + '.',
            ],
            [
              'Falling rate',
              't_2=\\frac{M(X_c-X_e)}{AN_c}\\ln\\frac{X_s-X_e}{X_t-X_e}\\quad(X_t<X_c)',
              falling
                ? fmt(span / k) +
                  ' ln(' +
                  fmt((start - Xe) / (Xt - Xe)) +
                  ') = ' +
                  val(falling, 'h') +
                  '.'
                : 'Target at or above critical moisture gives zero falling time.',
            ],
            [
              'Sum periods',
              't=t_1+t_2',
              fmt(constant) + ' + ' + fmt(falling) + ' = ' + val(time, 'h') + '.',
            ],
            inventoryStep,
          ],
        },
      };
    },
  });
}
export const dryingRate = drying(false),
  kinetics = drying(true);
