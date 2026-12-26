import { axis, fmt } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const water = { rho: 1000, mu: 1, rhos: 2500, d: 1, e: 0.4, H: 0.5 };
const fixed = { ...water, U: 10 },
  free = { ...water, ratio: 1 };
export function bed(i: Inputs) {
  const { rho, rhos, e, H } = i,
    mu = i.mu / 1000,
    d = i.d / 1000;
  const a = (150 * mu * (1 - e) ** 2) / (e ** 3 * d ** 2),
    b = (1.75 * rho * (1 - e)) / (e ** 3 * d);
  const w = (rhos - rho) * 9.80665 * (1 - e);
  const umf = (2 * w) / (a + Math.sqrt(a * a + 4 * b * w));
  return {
    a,
    b,
    w,
    umf,
    weight: H * w,
    viscous: (u: number) => H * a * u,
    inertial: (u: number) => H * b * u * u,
  };
}
function defineBed(loose: boolean) {
  const base = loose ? free : fixed;
  return experiment({
    id: loose ? 'onset' : 'packed',
    name: loose ? 'Minimum fluidization' : 'Packed bed',
    title: 'B-801 · Upflow test column',
    start: 100,
    probe: 'Flow ramp',
    sampleLabels: { U: 'Speed (m/s)', ratio: 'U/Umf', dp: 'Bed drop (Pa)' },
    inspect: (s) =>
      val(s.U * 1000, 'mm/s') + ' · bed ΔP ' + val(s.dp, 'Pa') + ' · ' + fmt(s.ratio) + ' × Uₘ𝒻',
    note: 'Ramp from zero to the selected flow. Taps show excess pressure above liquid head. Beads mark the reference inventory. No expansion or bubble motion is calculated.',
    fields: [
      loose
        ? field(
            'ratio',
            'Velocity ratio',
            'U/Uₘ𝒻',
            '–',
            0,
            1.5,
            0.01,
            'Upflow',
            'Velocity follows the calculated onset when properties change.',
          )
        : field('U', 'Superficial velocity', 'U', 'mm/s', 0, 50, 0.5, 'Upflow'),
      field('rho', 'Fluid density', 'ρ', 'kg/m³', 700, 1300, 10, 'Liquid'),
      field('mu', 'Viscosity', 'μ', 'mPa s', 0.5, 5, 0.1, 'Liquid'),
      field('rhos', 'Particle density', 'ρₛ', 'kg/m³', 1000, 5000, 50, 'Spherical particles'),
      field('d', 'Diameter', 'd', 'mm', 0.3, 3, 0.1, 'Spherical particles'),
      field(
        'e',
        loose ? 'Voidage at onset' : 'Voidage',
        'ε',
        '–',
        0.36,
        0.48,
        0.01,
        'Spherical particles',
      ),
      field('H', 'Reference height', 'H', 'm', 0.1, 1, 0.05, 'Spherical particles'),
    ],
    check: (i) =>
      i.rhos <= i.rho
        ? 'Particles must be denser than the liquid for this upward flow experiment.'
        : undefined,
    presets: loose
      ? [
          ['Incipient support', free],
          ['Below onset', { ...free, ratio: 0.6 }],
          ['Fluidized inventory', { ...free, ratio: 1.3 }],
          ['Dense beads', { ...free, rhos: 3800 }],
        ]
      : [
          ['Water and beads', fixed],
          ['Fine bed', { ...fixed, d: 0.5, U: 2 }],
          ['Fast retained bed', { ...fixed, d: 2.5, U: 48 }],
          ['No flow', { ...fixed, U: 0 }],
        ],
    trial: loose ? 'ratio' : 'U',
    question: loose
      ? 'When does the liquid support the solids?'
      : 'What makes a bed costly to pump through?',
    intuition: loose
      ? 'Upward drag relieves contact forces. When drag supports the immersed weight the particles can separate. With no loss of solids, the same total weight per area must still be supported above onset.'
      : 'Superficial velocity uses the whole empty tube. Liquid moves faster through the voids. Viscous drag grows with speed, while losses from deflection grow with speed squared. Smaller passages raise both terms.',
    application: loose
      ? 'Backwashing lifts granular filter media. Check carryover and available freeboard separately before selecting a real wash rate.'
      : 'Catalyst beds and adsorbers consume pumping head. Screens can restrain an upflow bed when drag exceeds immersed weight.',
    scope:
      'Steady incompressible liquid, monodisperse noncohesive spheres of sphericity one. Ergun’s empirical constants describe an unchannelled random bed with negligible wall effects. Head, piping and distributor losses are excluded. ' +
      (loose
        ? 'Voidage and height are specified at onset and used below it. Above onset only ideal inventory support is estimated. No entrainment test.'
        : 'A retaining screen prevents lift. The calculated onset is a reference for removing the screen at the same voidage.'),
    sources: [
      [
        'Carnegie Mellon · Ergun balance and minimum fluidization',
        'https://kitchingroup.cheme.cmu.edu/differentiable-flowsheets/docs/unit-operations-chemical.html#fluidization',
      ],
      [
        'Neutrium · Pressure drop through a packed bed',
        'https://neutrium.net/articles/fluid-flow/pressure-drop-through-a-packed-bed/',
      ],
    ],
    extra: [
      'Interstitial velocity · context',
      'U=Q/A,\\qquad \\bar u_{void}=U/\\varepsilon',
      'Q is liquid flow in m³/s and A the empty cross-section in m². The void average in m/s applies to the uniform bed. Use U in the Ergun equation.',
    ],
    definitions:
      'Convert d to m, μ to Pa s and U to m/s. Voidage is the fraction occupied by liquid. a and b are gradient coefficients in Pa s/m² and Pa s²/m³. w is immersed weight per bed volume in Pa/m, g = 9.80665 m/s². Reₚ uses superficial speed. Subscript mf means onset.',
    example: loose ? { ...free, ratio: 1.2 } : base,
    problem:
      'Use 1 mm spheres of density 2500 kg/m³ in water (1000 kg/m³, 1 mPa s). For a 0.5 m bed at ε = 0.40, ' +
      (loose ? 'locate onset and predict bed drag at 120% of onset.' : 'find both losses at 10 mm/s.'),
    practice: loose
      ? [
          'Double H without changing voidage. Does onset shift?',
          'Both weight per area and drag double. H cancels from the onset equation.',
        ]
      : [
          'Halve d at constant flow. Which contribution changes faster?',
          'Viscous loss quadruples while inertial loss doubles. Check the split on the second plot.',
        ],
    compute: (i) => {
      const { a, b, w, umf, weight, viscous, inertial } = bed(i),
        { H } = i;
      const U = loose ? i.ratio * umf : i.U / 1000,
        ratio = loose ? i.ratio : U / umf;
      const pv = viscous(U),
        pi = inertial(U),
        re = (i.rho * U * i.d) / i.mu;
      const pressure = (u: number) =>
        loose ? Math.min(weight, viscous(u) + inertial(u)) : viscous(u) + inertial(u);
      const dp = pressure(U),
        status = !loose
          ? 'Screen retained'
          : ratio < 1
            ? 'Fixed bed'
            : ratio === 1
              ? 'Incipient fluidization'
              : 'Fluidized · ideal support';
      const points = axis(0, 1000 * Math.max(U * 1.1, umf * 1.5), U * 1000, umf * 1000);
      const split = loose ? points.filter((x) => x <= 1000 * umf) : points;
      return {
        outputs: {
          U,
          ratio,
          dp,
          umf,
          weight,
          re,
          ...(loose && ratio > 1 ? {} : { pv, pi, gradient: dp / H }),
        },
        status,
        warning:
          loose && ratio > 1
            ? 'Above onset the pressure plateau assumes retained inventory. Expansion, elutriation and the actual voidage are unknown.'
            : !loose && ratio >= 1
              ? 'Without restraint the assumed bed reaches or exceeds the support threshold.'
              : '',
        sample: (f) => ({ U: U * f, ratio: ratio * f, dp: pressure(U * f) }),
        figures: [
          {
            ...plot(
              'Drag and immersed weight',
              'Superficial speed (mm/s)',
              'Bed differential (Pa)',
              ['Bed drag', 'Weight / area', 'Run'],
              points,
              (u) => [pressure(u / 1000), weight, u === U * 1000 ? dp : null],
              umf * 1000,
              'Onset',
              'Run at ' +
                val(U * 1000, 'mm/s') +
                '. ' +
                (loose
                  ? 'The ideal plateau starts where contacts unload.'
                  : 'The screen retains particles beyond the crossing.'),
            ),
            dots: [2],
          },
          plot(
            'Ergun contributions',
            'Speed (mm/s)',
            'ΔP (Pa)',
            ['Viscous', 'Inertial'],
            split,
            (u) => [viscous(u / 1000), inertial(u / 1000)],
            loose ? umf * 1000 : U * 1000,
            loose ? 'Onset' : 'Run',
            'The split applies only to the packed structure.',
          ),
          ...['d', 'mu'].map((key) =>
            plot(
              key === 'd' ? 'Particle size sensitivity' : 'Viscosity sensitivity',
              key === 'd' ? 'Sphere diameter (mm)' : 'Viscosity (mPa s)',
              'Onset speed (mm/s)',
              ['Uₘ𝒻'],
              axis(key === 'd' ? 0.3 : 0.5, key === 'd' ? 3 : 5, i[key]),
              (v) => [1000 * bed({ ...i, [key]: v }).umf],
              i[key],
              'Run',
              'Voidage and density difference stay fixed.',
            ),
          ),
        ],
        reading: {
          model: loose ? 'Incipient support' : 'Ergun pressure loss',
          conditions: val(U * 1000, 'mm/s') + ' · Reₚ ' + fmt(re),
          metrics: loose
            ? [
                ['Minimum speed', val(umf * 1000, 'mm/s')],
                ['Onset drop', val(weight, 'Pa')],
                ['U / Uₘ𝒻', fmt(ratio)],
                ['Bed drop', val(dp, 'Pa')],
              ]
            : [
                ['Bed drop', val(dp, 'Pa')],
                ['Gradient', val(dp / H, 'Pa/m')],
                ['Viscous', val(pv, 'Pa')],
                ['Inertial', val(pi, 'Pa')],
              ],
          meaning: loose
            ? status +
              '. The bed supports ' +
              val((100 * dp) / weight, '%') +
              ' of its immersed weight through drag at this flow.'
            : U === 0
              ? 'No flow, so both friction terms vanish.'
              : 'Viscosity accounts for ' +
                val((100 * pv) / dp, '%') +
                ' of the loss at Reₚ = ' +
                fmt(re) +
                '.',
          check:
            'At onset the Ergun gradient minus buoyant weight density is ' +
            val(a * umf + b * umf ** 2 - w, 'Pa/m') +
            '.',
          steps: [
            [
              'Resolve drag',
              'a=150\\frac{\\mu(1-\\varepsilon)^2}{\\varepsilon^3d^2},\\quad b=1.75\\frac{\\rho(1-\\varepsilon)}{\\varepsilon^3d}',
              'a = ' + fmt(a) + ' Pa s/m² and b = ' + fmt(b) + ' Pa s²/m³.',
            ],
            [
              'Balance at onset',
              'w=(\\rho_s-\\rho)g(1-\\varepsilon)=aU_{mf}+bU_{mf}^2',
              'w = ' + val(w, 'Pa/m') + ', giving ' + val(weight, 'Pa') + ' across ' + H + ' m.',
            ],
            [
              'Select the positive root',
              'U_{mf}=2w/(a+\\sqrt{a^2+4bw})',
              'Uₘ𝒻 = ' + val(umf, 'm/s') + '. U / Uₘ𝒻 = ' + fmt(ratio) + '.',
            ],
            [
              'Calculate drag',
              loose ? '\\Delta P=H\\min(aU+bU^2,w)' : '\\Delta P=H(aU+bU^2)',
              loose && ratio > 1
                ? 'Inventory sets ΔP = ' + val(weight, 'Pa') + '.'
                : val(pv, 'Pa') + ' + ' + val(pi, 'Pa') + ' = ' + val(dp, 'Pa') + '.',
            ],
            [
              'Check the flow scale',
              'Re_p=\\rho U d/\\mu',
              'At U = ' + val(U, 'm/s') + ', Reₚ = ' + fmt(re) + '.',
            ],
          ],
        },
      };
    },
  });
}
export const packed = defineBed(false),
  onset = defineBed(true);
