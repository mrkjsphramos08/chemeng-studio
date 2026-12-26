import { axis, fmt } from '../study/model';
import { experiment, field, plot, val, type Inputs } from './model';

const film = { left: 60, right: 10, D: 1.5, length: 2 };
export const diffusion = experiment({
  id: 'diffusion',
  name: 'Molecular diffusion',
  title: 'D-701 · Planar diffusion cell',
  start: 50,
  probe: 'Film position',
  sampleLabels: { z: 'Distance (mm)', C: 'Concentration (mol/m³)', flux: 'Flux (mol/(m² s))' },
  note: 'The tint tracks concentration between fixed faces. Arrows show the sign of flux. The cell has no bulk flow.',
  fields: [
    field('left', 'Left face', 'C₀', 'mol/m³', 0, 200, 1, 'Boundary concentrations'),
    field('right', 'Right face', 'C₁', 'mol/m³', 0, 200, 1, 'Boundary concentrations'),
    field('D', 'Diffusivity', 'D', '10⁻⁹ m²/s', 0.1, 5, 0.1, 'Film'),
    field('length', 'Path length', 'δ', 'mm', 0.1, 10, 0.1, 'Film'),
  ],
  presets: [
    ['Liquid film', film],
    ['Reverse gradient', { ...film, left: 10, right: 90 }],
    ['Balanced faces', { ...film, left: 40, right: 40 }],
  ],
  inspect: (s) =>
    val(s.z, 'mm') + ' · C ' + val(s.C, 'mol/m³') + ' · J ' + val(s.flux * 1e6, 'µmol/(m² s)'),
  trial: 'right',
  question: 'Which way will the solute cross the film?',
  intuition:
    'Read distance from left to right. A falling concentration gives a positive flux. At steady state every slice passes the same amount per unit area and time. A finite flux can persist without accumulation.',
  scope:
    'One-dimensional planar film, fixed face concentrations, constant diffusivity and temperature, no convection, reaction or storage. Flux is relative to the molar average.',
  application:
    'A membrane test can isolate diffusive resistance if the concentrations at the membrane faces are known. External films would add resistance.',
  sources: [
    [
      'MIT OpenCourseWare · Steady-state diffusion',
      'https://ocw.mit.edu/courses/3-091-introduction-to-solid-state-chemistry-fall-2018/aa1e1cabaa1d4904209040f98b4436a3_MIT3_091F18_REC26.pdf',
    ],
  ],
  extra: [
    'Beyond the steady experiment · Fick’s second law',
    '\\partial C/\\partial t=D\\,\\partial^2 C/\\partial z^2',
    'Storage equals the negative divergence of flux. For constant D this gives the equation above with time t in seconds. The cell solves only the zero-storage limit.',
  ],
  definitions:
    'z is distance from the left face in m. C is local concentration in mol/m³, g its gradient in mol/m⁴ and J the signed molar flux in mol/(m² s). Multiply J by 10⁶ for µmol/(m² s).',
  problem:
    'A 1 mm film separates 60 and 10 mol/m³. For D = 2 × 10⁻⁹ m²/s find the flux and midpoint concentration.',
  example: { ...film, D: 2, length: 1 },
  practice: [
    'Double the thickness at fixed face values. Does the midpoint change?',
    'The midpoint remains the arithmetic mean. The gradient and flux both halve. Compare two saved thicknesses.',
  ],
  compute: ({ left, right, D, length }) => {
    const gradient = (right - left) / (length * 0.001),
      flux = -D * 1e-9 * gradient,
      mid = (left + right) / 2;
    const sample = (f: number) => ({ z: f * length, C: (1 - f) * left + f * right, flux });
    return {
      sample,
      outputs: { gradient, flux, mid },
      status: flux === 0 ? 'No net flux' : flux > 0 ? 'Left to right' : 'Right to left',
      figures: [
        plot(
          'Concentration across the film',
          'Distance (mm)',
          'C (mol/m³)',
          ['Solute'],
          axis(0, length, length / 2),
          (x) => [sample(x / length).C],
          length / 2,
          'Midplane',
          'The slope in SI units is 1,000 times the slope per millimetre.',
        ),
        plot(
          'Flux sensitivity to path length',
          'Thickness (mm)',
          'J (µmol/(m² s))',
          ['Flux'],
          axis(0.1, 10, length),
          (x) => [(D * (left - right)) / x],
          length,
          'Run',
          'Each point uses the same two face concentrations and D.',
        ),
        plot(
          'Reverse the driving force',
          'Right face (mol/m³)',
          'J (µmol/(m² s))',
          ['Flux'],
          axis(0, 200, right, left),
          (x) => [(D * (left - x)) / length],
          right,
          'Run',
          'At equal face concentrations the signed flux vanishes.',
        ),
      ],
      reading: {
        model: 'Fick’s first law',
        conditions: val(length, 'mm') + ' · ' + left + ' → ' + right + ' mol/m³',
        metrics: [
          ['Flux', val(flux * 1e6, 'µmol/(m² s)')],
          ['Midpoint', val(mid, 'mol/m³')],
          ['Gradient', val(gradient, 'mol/m⁴')],
          ['Diffusivity', val(D * 1e-9, 'm²/s')],
        ],
        meaning:
          flux === 0
            ? 'Both reservoirs impose the same concentration. There is no net diffusion.'
            : 'The higher concentration is at the ' +
              (flux > 0 ? 'left' : 'right') +
              ' face. Solute moves down the gradient at a uniform flux.',
        check:
          'Reconstructing the right face from the flux gives ' +
          val(left - (flux * length * 0.001) / (D * 1e-9), 'mol/m³') +
          '.',
        steps: [
          [
            'Convert the path',
            'g=(C_1-C_0)/\\delta',
            '(' + right + ' − ' + left + ') / ' + fmt(length * 0.001) + ' = ' + val(gradient, 'mol/m⁴'),
          ],
          [
            'Apply the sign convention',
            'J=-Dg',
            '−' + fmt(D * 1e-9) + ' × (' + fmt(gradient) + ') = ' + val(flux, 'mol/(m² s)'),
          ],
          [
            'Interpolate the midpoint',
            'C(z)=C_0+gz',
            'At ' + fmt(length / 2) + ' mm, C = ' + val(mid, 'mol/m³') + '.',
          ],
        ],
      },
    };
  },
});

const wash = { G: 2, L: 6, y: 0.02, x: 0.001, m: 1.5, K: 2, H: 2 };
export function column({ G, L, y, x, m, K, H }: Inputs) {
  const htu = G / K,
    ntu = H / htu,
    q = 1 - (m * G) / L;
  // Measured down from the top. expm1 retains accuracy for nearly parallel lines.
  const integral = (u: number) => (q === 0 ? u : Math.expm1(q * u) / q);
  const top = (y - m * x) / (1 + integral(ntu)),
    outY = m * x + top;
  const sample = (f: number) => {
    const change = top * integral(f * ntu),
      X = x + (G / L) * change;
    return { z: f * H, X, Y: outY + change, star: m * X, drive: top * Math.exp(q * f * ntu) };
  };
  const outX = sample(1).X,
    removed = G * top * integral(ntu);
  const balance = G * (y - outY) - L * (outX - x);
  return {
    sample,
    outputs: {
      htu,
      ntu,
      q,
      outY,
      outX,
      removed,
      eff: (100 * removed) / (G * y),
      balance,
      top,
      bottom: sample(1).drive,
    },
  };
}
export const absorption = experiment({
  id: 'absorption',
  name: 'Packed absorption',
  title: 'T-702 · Countercurrent absorber',
  probe: 'Depth from top',
  sampleLabels: { z: 'Depth (m)', X: 'Liquid x', Y: 'Gas y', star: 'Equilibrium y*', drive: 'y - y*' },
  start: 50,
  note: 'Gas rises through wetted rings. Liquid drains to the receiver. Dashes indicate direction only. The probe reads the calculated bulk profiles.',
  fields: [
    field('G', 'Gas flux', 'G', 'mol/(m² s)', 1, 4, 0.1, 'Molar flows per tower area'),
    field('L', 'Liquid flux', 'L', 'mol/(m² s)', 4, 12, 0.1, 'Molar flows per tower area'),
    field('y', 'Feed gas', 'yᵢ', 'mol/mol', 0.001, 0.03, 0.001, 'Inlet mole fractions'),
    field('x', 'Lean liquid', 'xᵢ', 'mol/mol', 0, 0.01, 0.0005, 'Inlet mole fractions'),
    field('m', 'Equilibrium slope', 'm', '–', 0.5, 2, 0.05, 'Packing and equilibrium'),
    field(
      'K',
      'Overall capacity',
      'Kᵧa',
      'mol/(m³ s)',
      0.1,
      4,
      0.1,
      'Packing and equilibrium',
      'Per unit gas mole-fraction difference.',
    ),
    field('H', 'Packed height', 'H', 'm', 0.1, 4, 0.1, 'Packing and equilibrium'),
  ],
  presets: [
    ['Lean wash', wash],
    ['Parallel lines', { ...wash, m: 2, L: 4 }],
    ['Solvent limited', { ...wash, G: 4, L: 4, m: 2 }],
    ['Short packing', { ...wash, H: 0.5 }],
  ],
  inspect: (s) => val(s.z, 'm') + ' · y ' + fmt(s.Y) + ' · x ' + fmt(s.X) + ' · Δ ' + fmt(s.drive),
  trial: 'H',
  check: ({ y, m, x }) =>
    y - m * x <= 1e-14
      ? 'Absorption needs a positive inlet gap above 10⁻¹⁴. Increase yᵢ or reduce m xᵢ.'
      : undefined,
  question: 'How much removal does another metre buy?',
  intuition:
    'Gas and liquid films both resist transfer. Expressing both resistances on the gas basis gives one overall coefficient. Multiplying by wetted area per packed volume gives Kᵧa. Where the bulk gas approaches equilibrium with the liquid, the local rate falls.',
  scope:
    'Steady countercurrent plug flow at fixed temperature and pressure. Dilute mole fractions, constant phase fluxes, linear equilibrium, uniform Kᵧa and no reaction. No hydraulic or flooding prediction. The controls bound feed gas at 3% and liquid outlet below 4%.',
  application:
    'Use a measured coefficient for a given packing and loading to estimate scrubber height. Changing the flows here holds that coefficient fixed to isolate the material balance.',
  sources: [
    [
      'LearnChemE · Absorber balance and operating line',
      'https://learncheme.com/quiz-yourself/interactive-self-study-modules/absorption-columns/absorption-columns-screencasts/',
    ],
    [
      'Perry’s Chemical Engineers’ Handbook · Mass transfer and HTU',
      'https://schneider.cheme.cmu.edu/Files/Perry%27s%20Chemical%20Engineers%27%20Handbook%207th%20Edition/5.%20Heat%20and%20Mass%20Transfer.pdf#page=57',
    ],
  ],
  extra: [
    'Two films in series · background',
    '1/K_y=1/k_y+m/k_x',
    'Film coefficients kₓ and kᵧ use mole-fraction differences and common interfacial area. Kᵧ has units mol/(m² s) per unit difference. The experiment takes Kᵧa directly with a in m²/m³.',
  ],
  definitions:
    'z is depth in m, x and y are liquid and gas mole fractions, i and o denote inlet and outlet, y* is equilibrium gas. Δ is y − y*. HTU is a length, N and q are dimensionless. S is the transferred molar flow per area in mol/(m² s).',
  problem:
    'Use fresh solvent, G = 2, L = 4 mol/(m² s), yᵢ = 0.02, m = 2 and Kᵧa = 2 mol/(m³ s). Find both outlets for 2 m of packing.',
  example: { ...wash, L: 4, x: 0, m: 2 },
  practice: [
    'Set the slopes equal. Is the driving force zero?',
    'Load Parallel lines and inspect both ends. Equal slopes give a constant gap. Its value depends on the feeds and the available transfer units.',
  ],
  compute: (i) => {
    const { sample, outputs } = column(i),
      { G, L, H, m, x, y, K } = i;
    const { htu, ntu, q, outY, outX, eff, balance, top, bottom, removed } = outputs;
    const depth = axis(0, H, H / 2);
    return {
      sample,
      outputs,
      status: 'Absorption',
      figures: [
        plot(
          'Bulk compositions along the packing',
          'Depth from top (m)',
          'Mole fraction (mol/mol)',
          ['Gas y', 'Liquid x', 'Equilibrium y*'],
          depth,
          (z) => {
            const p = sample(z / H);
            return [p.Y, p.X, p.star];
          },
          H / 2,
          'Mid-bed',
          'Read downwards with the liquid. Gas enters at the bottom. The gap between y and y* drives transfer.',
        ),
        plot(
          'Operating and equilibrium lines',
          'Liquid x (mol/mol)',
          'Gas y (mol/mol)',
          ['Operating', 'Equilibrium'],
          axis(x, outX),
          (v) => [outY + (L / G) * (v - x), m * v],
          outX,
          'Bottom',
          'A smaller vertical separation means less driving force.',
        ),
        plot(
          'Local driving force',
          'Depth (m)',
          'y − y* (mol/mol)',
          ['Gap'],
          depth,
          (z) => [sample(z / H).drive],
          H / 2,
          'Mid-bed',
          'Multiply by Kᵧa for the local rate per packed volume.',
        ),
        plot(
          'Height sensitivity',
          'Packing (m)',
          'Removal (%)',
          ['Removal'],
          axis(0, 4, H),
          (h) => [column({ ...i, H: h }).outputs.eff],
          H,
          'Run',
          'Zero height is the no-contact limit. Both feed fluxes stay constant.',
        ),
      ],
      reading: {
        model: 'Overall gas transfer units',
        conditions: val(H, 'm') + ' packing · L/G = ' + fmt(L / G),
        metrics: [
          ['Removal', val(eff, '%')],
          ['Gas outlet yₒ', fmt(outY)],
          ['Liquid outlet xₒ', fmt(outX)],
          ['Transfer units', fmt(ntu)],
        ],
        meaning:
          (Math.abs(q) < 1e-10
            ? 'Parallel lines give a uniform gap.'
            : q > 0
              ? 'The lean end has the smaller driving force.'
              : 'The rich end has the smaller driving force. More solvent can relieve this constraint.') +
          ' The top and bottom gaps are ' +
          fmt(top) +
          ' and ' +
          fmt(bottom) +
          '.',
        check:
          'Gas loss − liquid gain = ' +
          val(balance, 'mol/(m² s)') +
          '. Available height = ' +
          fmt(ntu) +
          ' × ' +
          val(htu, 'm') +
          '.',
        steps: [
          [
            'Set transfer length',
            'HTU=G/(K_y a),\\quad N=H/HTU',
            G +
              ' / ' +
              K +
              ' = ' +
              val(htu, 'm') +
              '. ' +
              H +
              ' / ' +
              fmt(htu) +
              ' = ' +
              fmt(ntu) +
              ' transfer units.',
          ],
          [
            'Couple the streams',
            'y^*=mx,\\quad x=x_i+(G/L)(y-y_o),\\quad q=1-mG/L',
            'Operating slope = ' +
              fmt(L / G) +
              ', equilibrium slope = ' +
              m +
              ' and q = ' +
              fmt(q) +
              '.',
          ],
          [
            'Integrate from the top',
            '\\frac{dy}{dz}=\\frac{y-mx}{HTU},\\quad F=\\frac{e^{qN}-1}{q},\\quad \\Delta_0=\\frac{y_i-mx_i}{1+F}',
            'For q = 0 use F = N. Here F = ' +
              fmt(q === 0 ? ntu : Math.expm1(q * ntu) / q) +
              ' and Δ₀ = ' +
              fmt(top) +
              '.',
          ],
          [
            'Close the balance',
            'y_o=mx_i+\\Delta_0,\\quad S=G(y_i-y_o)=L(x_o-x_i)',
            'yₒ = ' +
              fmt(outY) +
              ', S = ' +
              val(removed, 'mol/(m² s)') +
              ' and xₒ = ' +
              fmt(outX) +
              '. Gas removal = 100 S/(G yᵢ) = ' +
              val(eff, '%') +
              '.',
          ],
        ],
      },
    };
  },
});
