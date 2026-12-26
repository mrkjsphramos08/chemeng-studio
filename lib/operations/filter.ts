import { axis, fmt } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const slurry = { A: 0.01, mu: 1, alpha: 1, R: 1, C: 20, V: 1 };
const press = { ...slurry, P: 100 },
  pump = { ...slurry, Q: 20, limit: 100 };

function filtration(rate: boolean) {
  const base = rate ? pump : press;
  return experiment({
    id: rate ? 'constant-rate' : 'constant-pressure',
    name: rate ? 'Constant rate' : 'Constant pressure',
    title: 'F-901 · Pressure filtration cell',
    probe: 'Collection time',
    sampleLabels: {
      t: 'Time (s)',
      V: 'Volume (m³)',
      p: 'Pressure (Pa)',
      q: 'Rate (m³/s)',
      Rc: 'Cake resistance (1/m)',
      total: 'Total resistance (1/m)',
      m: 'Dry deposit (kg)',
    },
    start: 65,
    inspect: (s) =>
      val(s.t, 's') +
      ' · ' +
      val(s.V * 1000, 'L') +
      ' · ' +
      val(s.q * 1e6, 'mL/s') +
      ' · ' +
      val(s.p / 1000, 'kPa'),
    note: 'The receiver scale spans the requested volume. Cake thickness is illustrative. The display follows elapsed time. Summary values describe the end of collection.',
    fields: [
      ...(rate
        ? [
            field('Q', 'Filtrate rate', 'Q', 'mL/s', 1, 50, 1, 'Pump'),
            field('limit', 'Pressure ceiling', 'Pₘₐₓ', 'kPa', 10, 500, 5, 'Pump'),
          ]
        : [field('P', 'Driving pressure', 'ΔP', 'kPa', 10, 500, 5, 'Regulator')]),
      field('V', 'Target volume', 'Vₜ', 'L', 0.1, 3, 0.1, 'Collection'),
      field('A', 'Filter area', 'A', 'm²', 0.005, 0.05, 0.001, 'Collection'),
      field('mu', 'Viscosity', 'μ', 'mPa s', 0.5, 5, 0.1, 'Slurry and cloth'),
      field(
        'C',
        'Dry deposit',
        'c',
        'kg/m³',
        0,
        100,
        1,
        'Slurry and cloth',
        'Dry solids retained per m³ of filtrate.',
      ),
      field('alpha', 'Specific resistance', 'α', '10¹⁰ m/kg', 0.1, 10, 0.1, 'Slurry and cloth'),
      field('R', 'Medium resistance', 'Rₘ', '10¹⁰ m⁻¹', 0.1, 8, 0.1, 'Slurry and cloth'),
    ],
    trial: rate ? 'V' : 'P',
    presets: rate
      ? [
          ['Metered feed', pump],
          ['Pressure cutoff', { ...pump, limit: 40 }],
          ['Low flow', { ...pump, Q: 5 }],
        ]
      : [
          ['Standard slurry', press],
          ['Clean liquid', { ...press, C: 0 }],
          ['Fine cake', { ...press, alpha: 6 }],
          ['Double area', { ...press, A: 0.02 }],
        ],
    check: (i) =>
      rate &&
      (i.C
        ? (i.mu * i.Q * i.R * 10) / i.A >= i.limit * 1000 * (1 - 1e-12)
        : (i.mu * i.Q * i.R * 10) / i.A > i.limit * 1000 * (1 + 1e-12))
        ? 'No positive collection interval. Clean cloth requires ' +
          val((i.mu * i.Q * i.R * 0.01) / i.A, 'kPa') +
          '. Lower the rate or raise the model ceiling.'
        : undefined,
    question: rate
      ? 'When does the pump run out of pressure?'
      : 'Why does the second litre take longer?',
    intuition: rate
      ? 'At fixed filtrate rate each new layer needs an additional pressure drop. A uniform deposit adds the same resistance per litre, so the required pressure rises linearly.'
      : 'Liquid must pass through the cake and the cloth in sequence. Each carries the same flux. At fixed driving pressure, their growing total resistance reduces the instantaneous rate.',
    scope:
      'Darcy flow through uniform incompressible cake. Constant area, viscosity, specific resistance and dry deposit per filtrate volume. Cloth resistance stays fixed. Neglect startup, settling, blinding, bypass and washing. The user ceiling is a model constraint only.',
    application:
      'Pressure filters separate precipitates from mother liquor. Use several filtrate measurements to estimate cloth and cake terms. A compressible cake needs pressure-dependent resistance data.',
    sources: [
      [
        'University of South Carolina · Filter press balance',
        'https://cse.sc.edu/~gatzke/460/A-Filter%20Press.pdf#page=4',
      ],
      [
        'Michigan Tech · Cake and medium resistance',
        'https://pages.mtu.edu/~drshonna/cm4710f07/lectures/chapter11#page=10',
      ],
    ],
    extra: [
      'Resistance in series',
      '\\Delta P=\\Delta P_m+\\Delta P_c=\\mu (Q/A)(R_m+R_c)',
      'Both layers carry Q/A in m/s. For real compressible solids, increasing pressure may also increase α. The experiments hold α fixed.',
    ],
    definitions:
      'V is collected filtrate in m³, t is time in s and Q = dV/dt in m³/s. Use ΔP in Pa, μ in Pa s and R in m⁻¹. R꜀ is cake resistance. m is dry cake mass in kg. B and S denote intercept and slope in the stated SI coordinates.',
    example: base,
    problem:
      'Collect 1 L on 0.01 m² at μ = 1 mPa s, c = 20 kg/m³, α = 10¹⁰ m/kg and Rₘ = 10¹⁰ m⁻¹. ' +
      (rate
        ? 'At 20 mL/s, does a 100 kPa ceiling allow the target?'
        : 'At 100 kPa, calculate time and recover both resistances from the straight line.'),
    practice: rate
      ? [
          'Set the ceiling to 40 kPa with the metered feed preset. How much is collected?',
          'The initial demand is 20 kPa. At 0.8 kPa/s the next 20 kPa takes 25 s. The receiver contains 0.5 L.',
        ]
      : [
          'Double filter area with the standard slurry. Does collection time halve?',
          'The cloth time halves to 5 s and cake time falls to one quarter, 2.5 s. The combined time is 7.5 s.',
        ],
    compute: (i) => {
      const { A, C } = i,
        mu = i.mu * 0.001,
        R = i.R * 1e10,
        alpha = i.alpha * 1e10,
        k = (alpha * C) / A,
        Vt = i.V * 0.001;
      const Q = rate ? i.Q * 1e-6 : 0,
        P = rate ? 0 : i.P * 1000;
      const B = rate ? (mu * Q * R) / A : (mu * R) / (A * P),
        S = rate ? (mu * Q ** 2 * k) / A : (mu * k) / (2 * A * P);
      const requested = rate ? Vt / Q : Vt * (B + S * Vt),
        demand = rate ? B + S * requested : P;
      const limited = rate && demand > i.limit * 1000 * (1 + 1e-12);
      const time = limited ? Math.max(0, (i.limit * 1000 - B) / S) : requested;
      const at = (t: number) => {
        // Rationalized positive root remains valid when c = 0.
        const V = rate ? Q * t : (2 * t) / (B + Math.sqrt(B * B + 4 * S * t)),
          Rc = k * V,
          total = R + Rc;
        const p = rate ? B + S * t : P,
          q = rate ? Q : (A * P) / (mu * total);
        return { t, V, p, q, Rc, total, m: C * V };
      };
      const end = at(time),
        sample = (f: number) => at(f * time);
      const T = axis(0, time, time),
        points = axis(0, requested, time);
      const outcome = limited ? 'Pressure cutoff' : 'Target reached';
      const warning = limited
        ? 'Target requires ' +
          val(demand / 1000, 'kPa') +
          '. Collection stops at ' +
          val(end.V * 1000, 'L') +
          ' after ' +
          val(time, 's') +
          '.'
        : undefined;
      return {
        sample,
        outputs: { ...end, time, demand, B, S, requested },
        status: outcome,
        warning,
        figures: [
          rate
            ? plot(
                'Required pressure and pump ceiling',
                'Time (s)',
                'ΔP (kPa)',
                ['Demand', 'Ceiling'],
                points,
                (t) => [(B + S * t) / 1000, i.limit],
                time,
                'Stop',
                'Demand beyond cutoff is hypothetical. Collection curves stop at the ceiling.',
              )
            : plot(
                'Filtrate accumulation',
                'Time (s)',
                'Volume (L)',
                ['Filtrate'],
                T,
                (t) => [at(t).V * 1000],
                time,
                'Target',
                'Slope gives the instantaneous rate.',
              ),
          rate
            ? plot(
                'Delivered filtrate',
                'Time (s)',
                'Volume (L)',
                ['Filtrate'],
                T,
                (t) => [at(t).V * 1000],
                time,
                'Stop',
                'The slope equals the pump rate.',
              )
            : plot(
                'Linearized filtration',
                'Volume (m³)',
                't/V (s/m³)',
                ['Time per volume'],
                axis(0, Vt),
                (v) => [B + S * v],
                Vt,
                'Target',
                'The intercept is the clean-medium limit as volume approaches zero.',
              ),
          plot(
            'Instantaneous throughput',
            'Time (s)',
            'Q (mL/s)',
            ['Rate'],
            T,
            (t) => [at(t).q * 1e6],
            time,
            'Stop',
            'The last point is the rate just before shutoff.',
          ),
          plot(
            'Resistance in series',
            'Time (s)',
            'Resistance (10¹⁰ m⁻¹)',
            ['Cake', 'Cloth', 'Total'],
            T,
            (t) => [at(t).Rc / 1e10, i.R, at(t).total / 1e10],
            time,
            'Stop',
            'The cake term is proportional to the dry mass retained per area.',
          ),
          plot(
            'Area sensitivity',
            'Area (m²)',
            rate ? 'Target ΔP (kPa)' : 'Target time (s)',
            [rate ? 'Demand' : 'Duration'],
            axis(0.005, 0.05, A),
            (a) => [
              rate
                ? (mu * Q * (R + (alpha * C * Vt) / a)) / a / 1000
                : (mu * Vt * (R + (alpha * C * Vt) / (2 * a))) / (a * P),
            ],
            A,
            'Run',
            'Evaluated at the requested volume without applying cutoff.',
          ),
        ],
        reading: {
          model: rate ? 'Constant filtrate rate' : 'Constant pressure drop',
          conditions: val(i.V, 'L target') + ' · ' + outcome,
          metrics: [
            ['Elapsed', val(time, 's')],
            ['Collected', val(end.V * 1000, 'L')],
            rate
              ? ['Final pressure', val(end.p / 1000, 'kPa')]
              : ['Final rate', val(end.q * 1e6, 'mL/s')],
            ['Total resistance', val(end.total, 'm⁻¹')],
          ],
          meaning:
            warning ??
            'Cake supplies ' +
              val((end.Rc / end.total) * 100, '%') +
              ' of the final resistance. ' +
              (rate
                ? 'Required pressure increases by ' + val(S / 1000, 'kPa/s') + '.'
                : 'The initial flow is ' + val(1e6 / B, 'mL/s') + '.'),
          check:
            'Final Darcy pressure residual = ' +
            val(end.p - (mu * end.q * end.total) / A, 'Pa') +
            '. Dry deposit = ' +
            val(end.m, 'kg') +
            '.',
          steps: [
            [
              'Add the layers',
              'm=cV,\\quad R_c=\\alpha m/A,\\quad R=R_m+R_c',
              'At collection stop, ' +
                fmt(R) +
                ' + ' +
                fmt(end.Rc) +
                ' = ' +
                val(end.total, 'm⁻¹') +
                '.',
            ],
            [
              'Apply Darcy flow',
              'Q=A\\Delta P/(\\mu R)',
              'At ' + val(end.p, 'Pa') + ' the rate is ' + val(end.q, 'm³/s') + '.',
            ],
            rate
              ? [
                  'Solve the pressure ramp',
                  'V=Qt,\\quad \\Delta P=\\mu Q R_m/A+\\mu\\alpha c Q^2t/A^2',
                  fmt(B) +
                    ' Pa + ' +
                    val(S, 'Pa/s') +
                    ' × ' +
                    val(requested, 's') +
                    ' = ' +
                    val(demand, 'Pa') +
                    ' requested. ' +
                    (warning ?? 'Target within ceiling.'),
                ]
              : [
                  'Integrate at fixed pressure',
                  't/V=B+SV,\\quad B=\\mu R_m/(A\\Delta P),\\quad S=\\mu\\alpha c/(2A^2\\Delta P)',
                  fmt(B) +
                    ' × ' +
                    fmt(Vt) +
                    ' + ' +
                    fmt(S) +
                    ' × ' +
                    fmt(Vt) +
                    '² = ' +
                    val(time, 's') +
                    '.',
                ],
            rate
              ? [
                  'Check the ceiling',
                  't_{end}=\\min(V_t/Q,(P_{max}-B)/S)',
                  'B = ' +
                    val(B, 'Pa') +
                    ', S = ' +
                    val(S, 'Pa/s') +
                    '. A flat feasible ramp has no cutoff. End time = ' +
                    val(time, 's') +
                    '.',
                ]
              : [
                  'Recover resistance parameters',
                  'R_m=BA\\Delta P/\\mu,\\qquad \\alpha=2SA^2\\Delta P/(\\mu c)',
                  'Intercept ' +
                    val(B, 's/m³') +
                    ' gives ' +
                    val(R, 'm⁻¹') +
                    '. Slope ' +
                    val(S, 's/m⁶') +
                    (C
                      ? ' gives ' + val((2 * S * A * A * P) / (mu * C), 'm/kg') + '.'
                      : ' cannot identify α without solids.'),
                ],
          ],
        },
      };
    },
  });
}
export const pressure = filtration(false),
  rate = filtration(true);
