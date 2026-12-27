import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const bed = { p: 2, T: 520, k: 2, K: 1, E: 60, H: -35 };
const rateUnit = 'mol/(kg s)';
function sites(i: Inputs, p = i.p, T = i.T) {
  const d = (1000 * (1 / 500 - 1 / T)) / 8.314462618;
  const k = i.k * Math.exp(i.E * d),
    K = i.K * Math.exp(i.H * d),
    free = 1 / (1 + K * p),
    theta = K * p * free;
  return { k, K, free, theta, rate: k * theta, apparent: i.E + i.H * free };
}
export const surface = experiment({
  id: 'surface',
  name: 'Surface kinetics',
  title: 'Differential bed · surface detail',
  fields: [
    field('p', 'A partial pressure', 'p', 'bar', 0, 10, 0.05, 'Feed'),
    field('T', 'Temperature', 'T', 'K', 400, 650, 1, 'Feed'),
    field('k', 'Saturated rate at 500 K', 'k₅₀₀', rateUnit, 0.001, 10, 0.001, 'Reference state'),
    field('K', 'Affinity at 500 K', 'K₅₀₀', 'bar⁻¹', 0.001, 10, 0.001, 'Reference state'),
    field('E', 'Activation energy', 'E', 'kJ/mol', 0, 120, 1, 'Temperature'),
    field('H', 'Heat of adsorption', 'ΔH', 'kJ/mol', -100, 0, 1, 'Temperature'),
  ],
  presets: [
    ['Differential bed', bed],
    ['Dilute feed', { ...bed, p: 0.02 }],
    ['Site saturation', { ...bed, p: 8, K: 6 }],
    ['Strong adsorption', { ...bed, H: -85, E: 25 }],
  ],
  example: { ...bed, T: 500, p: 1 },
  trial: 'p',
  probe: 'Fraction of feed pressure (%)',
  start: 100,
  sampleLabels: { p: 'Pressure (bar)', theta: 'Coverage', rate: 'Rate ' + rateUnit },
  inspect: (s) =>
    val(s.p, 'bar') + ' · ' + val(s.theta * 100, '% occupied') + ' · ' + val(s.rate, rateUnit),
  note: 'Pressure sweep at fixed temperature. The site strip shows mean occupancy. Reactor hardware is context only. No conversion or axial gradients are calculated.',
  question: 'How does a first-order response turn into a rate plateau?',
  intuition:
    'A + * ⇌ A* equilibrates rapidly. Slow A* → B + * frees a site. At low pressure a second increment of A finds many vacancies. At high pressure turnover limits the rate. This is a single-reactant Langmuir–Hinshelwood scheme.',
  scope:
    'Uniform equivalent sites, molecular adsorption, ideal gas, negligible product adsorption and no transport resistance. User inputs describe a hypothetical differential experiment. A fit cannot establish a unique mechanism.',
  application:
    'Differential fixed beds limit conversion so feed conditions approximate catalyst conditions. Check flow and particle size effects before fitting intrinsic rates.',
  sources: [
    [
      'LibreTexts · site balances and catalytic rates',
      'https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Physical_Chemistry_%28LibreTexts%29/31%3A_Solids_and_Surface_Chemistry/31.08%3A_Using_Langmuir_Isotherms_to_Derive_Rate_Laws_for_Surface-Catalyzed_Gas-Phase_Reactions',
    ],
    [
      'LibreTexts · van ’t Hoff relation',
      'https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Physical_Chemistry_%28LibreTexts%29/26%253A_Chemical_Equilibrium/26.07%253A_The_van_%27t_Hoff_Equation',
    ],
  ],
  definitions:
    '* denotes one vacant site. θ is fractional occupancy. Kp is dimensionless. Use R = 8.31446 J/(mol K) and 1000 J/kJ. Rate uses total catalyst mass.',
  problem:
    'At 500 K with K = 1 bar⁻¹, p = 1 bar and saturated rate 2 mol/(kg s), find both site fractions and the intrinsic rate.',
  practice: [
    'Why could warming reduce activity?',
    'When adsorption is strongly exothermic, loss of coverage can outweigh faster turnover.',
  ],
  extra: [
    'Local pressure order',
    tex`\partial\ln r/\partial\ln p=1-\theta`,
    'For positive pressure this falls continuously from the dilute limit of one toward zero.',
  ],
  compute(i) {
    const o = sites(i),
      { k, K, rate, free, theta, apparent } = o;
    const ps = axis(0, 10, ...axis(0, Math.min(10, 0.1 / K))),
      ts = axis(400, 650),
      pressure = 'Partial pressure (bar)';
    return {
      outputs: o,
      comparison: [
        ['Saturated rate', val(k, rateUnit)],
        ['Affinity', val(K, 'bar⁻¹')],
      ],
      status: val(theta * 100, '% occupied'),
      sample: (x) => {
        const p = x * i.p,
          { theta, rate } = sites(i, p);
        return { p, theta, rate };
      },
      partition: [
        'Sites',
        'fraction',
        'Occupied',
        theta,
        'Vacant',
        free,
        'Each adsorbed molecule occupies one site.',
      ],
      figures: [
        plot(
          'Surface response',
          pressure,
          rateUnit,
          ['Langmuir', 'Dilute law'],
          ps,
          (p) => [sites(i, p).rate, K * p <= 0.1 ? k * K * p : null],
          i.p,
          'Feed',
          'The first-order tangent kKp is shown only for Kp ≤ 0.1 (at most 10% relative excess).',
        ),
        plot(
          'Site balance',
          pressure,
          'Fraction',
          ['Occupied', 'Vacant'],
          ps,
          (p) => {
            const v = sites(i, p);
            return [v.theta, v.free];
          },
          i.p,
          'Feed',
          'Equal fractions occur at Kp = 1.',
        ),
        plot(
          'Temperature sensitivity',
          'Temperature (K)',
          rateUnit,
          ['Intrinsic'],
          ts,
          (T) => [sites(i, i.p, T).rate],
          i.T,
          'Bed',
          'Both adsorption and turnover change.',
        ),
        plot(
          'Arrhenius coordinates',
          '1000 K / T',
          'ln(rate / reference)',
          ['Saturated', 'At feed'],
          ts.map((T) => 1000 / T).reverse(),
          (x) => {
            const v = sites(i, i.p, 1000 / x);
            return [Math.log(v.k / i.k), v.rate ? Math.log(v.rate / i.k) : null];
          },
          1000 / i.T,
          'Bed',
          'Both rates use saturated k at 500 K as the divisor. Zero rate has no logarithm.',
        ),
      ],
      reading: {
        model: 'Unimolecular surface turnover',
        conditions: val(i.T, 'K') + ' · ' + val(i.p, 'bar') + ' of A',
        metrics: [
          ['Intrinsic rate', val(rate, rateUnit)],
          ['Occupied', val(100 * theta, '%')],
          ['Vacant', val(100 * free, '%')],
          ['Apparent E', rate ? val(apparent, 'kJ/mol') : '—'],
        ],
        meaning:
          'Kp = ' +
          fmt(K * i.p) +
          '. The saturation ceiling at this temperature is ' +
          val(k, rateUnit) +
          '.',
        check: 'Site residual θ + θ* − 1 = ' + fmt(theta + free - 1),
        steps: [
          [
            'Arrhenius turnover',
            tex`k=k_{500}\exp[(1000E/R)(1/500-1/T)]`,
            i.k + ' → ' + val(k, rateUnit),
          ],
          [
            'Adsorption and desorption',
            tex`K=K_{500}\exp[(1000\Delta H/R)(1/500-1/T)]`,
            i.K + ' → ' + val(K, 'bar⁻¹'),
          ],
          [
            'Site closure',
            tex`\theta=Kp/(1+Kp),\quad\theta_*=1/(1+Kp)`,
            fmt(K * i.p) + ' / ' + fmt(1 + K * i.p) + ' = ' + fmt(theta),
          ],
          ['Turnover', tex`r=k\theta`, fmt(k) + ' × ' + fmt(theta) + ' = ' + val(rate, rateUnit)],
          [
            'Local slope at fixed positive pressure',
            tex`E_{app}=-R\,d\ln r/d(1/T)=E+\Delta H\theta_*`,
            rate ? val(apparent, 'kJ/mol') : 'Rate is zero.',
          ],
        ],
      },
    };
  },
});
export function effectiveness(phi: number) {
  const q = phi * phi;
  return phi < 0.05
    ? 1 - q / 15 + (2 * q * q) / 315 - (q * q * q) / 1575
    : (3 / phi) * (1 / Math.tanh(phi) - 1 / phi);
}
export function profile(phi: number, x: number) {
  if (phi === 0 || x === 1) return 1;
  // Near unity avoid a few ulps of overshoot from dividing almost equal sines.
  if (phi < 1e-4) return 1 - ((1 - x * x) * phi * phi) / 6;
  // Scale both hyperbolic sines by exp(-phi) and take the centre limit explicitly.
  return (
    (Math.exp(phi * (x - 1)) * (x ? -Math.expm1(-2 * phi * x) / x : 2 * phi)) /
    -Math.expm1(-2 * phi)
  );
}
const sphere = { radius: 2, D: 1, k: 4, C: 5 };
const vol = 'mol/(m³ s)';
export const pellet = experiment({
  id: 'pellet',
  name: 'Internal diffusion',
  title: 'Pellet section · radial probe',
  probe: 'Radius from centre (%)',
  start: 70,
  trial: 'radius',
  fields: [
    field('radius', 'Sphere radius', 'R', 'mm', 0.001, 10, 0.001, 'Particle'),
    field('D', 'Effective diffusivity', 'Dₑ', 'mm²/s', 0.001, 100, 0.001, 'Particle'),
    field('k', 'Volumetric constant', 'k', 's⁻¹', 0, 100, 0.1, 'Reaction'),
    field('C', 'Surface concentration', 'Cₛ', 'mol/m³', 0.01, 100, 0.01, 'Reaction'),
  ],
  presets: [
    ['Porous sphere', sphere],
    ['Fine particles', { ...sphere, radius: 0.05 }],
    ['Thin reactive shell', { ...sphere, D: 0.05 }],
    ['No reaction', { ...sphere, k: 0 }],
  ],
  example: { ...sphere, k: 1 },
  sampleLabels: { x: 'r/R', relative: 'C/Cs', C: 'C (mol/m³)' },
  inspect: (s) => 'r/R ' + fmt(s.x) + ' · C/Cₛ ' + fmt(s.relative) + ' · ' + val(s.C, 'mol/m³'),
  note: 'Section color follows calculated C/Cₛ from depleted core to teal surface. Pores and bed are conceptual. Probe follows one radius.',
  question: 'How much of a porous sphere contributes to reaction?',
  intuition:
    'Diffusion feeds the interior while reaction consumes A. Effective diffusivity represents restriction by pore space and tortuous paths. The Thiele modulus compares diffusion time R²/Dₑ with reaction time 1/k through their square root ratio. Increasing radius lengthens the path.',
  scope:
    'Steady isothermal sphere, uniform effective diffusivity, irreversible first order, symmetry at the centre and fixed positive surface concentration. Separate volumetric law from experiment A. No film, heat effects or bed conversion.',
  application:
    'Smaller pellets improve internal utilization in packed reactors but can increase bed pressure drop. Film resistance would lower the surface concentration below the bulk value.',
  sources: [
    [
      'Fogler · diffusion and reaction in spheres',
      'https://public.websites.umich.edu/~essen/html/byconcept/cdchap/12chap/ECRE_CD-CH12.pdf',
    ],
  ],
  definitions:
    'x = r/R. Dₑ includes pore restrictions. mm²/s and mm cancel in φ. Both rates use external pellet volume, including voids. η is the volume average of C/Cₛ.',
  problem:
    'For R = 2 mm, Dₑ = 1 mm²/s, k = 1 s⁻¹ and Cₛ = 5 mol/m³, find the mean rate and centre concentration.',
  practice: [
    'Does doubling surface concentration change η?',
    'The entire profile scales linearly with Cₛ, so both rates double and their ratio stays fixed.',
  ],
  extra: [
    'External resistance',
    tex`J=k_f(C_b-C_s)`,
    'A film coefficient and bulk concentration are needed to couple external transfer to surface demand.',
  ],
  compute({ radius, D, k, C }) {
    const phi = radius * Math.sqrt(k / D),
      eta = effectiveness(phi),
      intrinsic = k * C,
      effective = intrinsic * eta,
      center = profile(phi, 0);
    const sample = (x: number) => ({ x, relative: profile(phi, x), C: C * profile(phi, x) });
    const high = Math.max(10, 1.2 * phi);
    return {
      outputs: { phi, eta, intrinsic, effective, center },
      comparison: [['Centre', val(center * C, 'mol/m³')]],
      status: k ? 'φ = ' + fmt(phi) : 'Zero sink · limiting η',
      sample,
      partition: [
        'Uniform surface-rate limit',
        vol,
        'Effective',
        effective,
        'Internal penalty',
        intrinsic - effective,
        'The penalty measures the loss relative to uniform Cₛ.',
      ],
      figures: [
        plot(
          'Sphere utilization',
          'Thiele modulus',
          'Effectiveness',
          ['Sphere'],
          axis(0, 1).map((x) => high * x * x),
          (x) => [effectiveness(x)],
          phi,
          'Pellet',
          'At large φ, η approaches 3/φ.',
        ),
        plot(
          'Radial penetration',
          'r / R',
          'C / Cₛ',
          ['Relative'],
          axis(0, 1).map((x) => 1 - (1 - x) ** 3),
          (x) => [profile(phi, x)],
          1,
          'Surface',
          'A flat centre gradient satisfies symmetry.',
        ),
        plot(
          'Particle size',
          'Radius (mm)',
          vol,
          ['Intrinsic', 'Effective'],
          axis(0, 10),
          (x) => [intrinsic, intrinsic * effectiveness(x * Math.sqrt(k / D))],
          radius,
          'Radius',
          'The zero-radius endpoint is the small-particle limit.',
        ),
      ],
      reading: {
        model: 'First-order porous sphere',
        conditions: val(radius, 'mm radius') + ' · ' + val(D, 'mm²/s') + ' · ' + val(k, 's⁻¹'),
        metrics: [
          ['Thiele modulus', fmt(phi)],
          ['Effectiveness', fmt(eta)],
          ['Intrinsic', val(intrinsic, vol)],
          ['Effective', val(effective, vol)],
        ],
        meaning:
          'Centre concentration is ' +
          val(C * center, 'mol/m³') +
          '. ' +
          (k
            ? val(100 * (1 - eta), '%') + ' of uniform activity is lost.'
            : 'η is reported by continuity.'),
        check: 'Surface C/Cₛ = ' + fmt(profile(phi, 1)) + '. Centre slope = 0 by symmetry.',
        steps: [
          [
            'Time scales',
            tex`\phi=R\sqrt{k/D_e}`,
            radius + ' × √(' + k + '/' + D + ') = ' + fmt(phi),
          ],
          [
            'Steady diffusion',
            tex`D_e\nabla^2 C=kC,\quad C/C_s=\frac{\sinh(\phi x)}{x\sinh\phi}`,
            'At x = 0 use φ/sinh φ = ' + fmt(center) + '.',
          ],
          [
            'Volume average',
            tex`\eta=3\int_0^1x^2 C/C_s\,dx=\frac{3}{\phi^2}(\phi\coth\phi-1)`,
            'η = ' + fmt(eta) + '. At φ = 0 use unity.',
          ],
          [
            'Observed rate',
            tex`r_{eff}=\eta k C_s`,
            fmt(eta) + ' × ' + k + ' × ' + C + ' = ' + val(effective, vol),
          ],
        ],
      },
    };
  },
});
