import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Run } from './model';

// Chalmers, Table 11. Anhydrous KCl in g / 100 g H2O, every 10 °C from 0.
const knots = [27.6, 31, 34, 37, 40, 42.6, 45.5, 48.3, 51.1, 54, 56.7];
export function solubility(t: number) {
  if (!(t >= 0 && t <= 100)) throw RangeError('KCl data cover 0–100 °C.');
  const j = Math.min(9, Math.floor(t / 10));
  return knots[j] + (t / 10 - j) * (knots[j + 1] - knots[j]);
}
const cool = { M: 1400, R: 40, T: 70, end: 20 };
const boil = { M: 1300, R: 30, T: 40, E: 50 };
const mass = (m: number) => val(m, 'g');
function crystals(evap: boolean) {
  return experiment({
    id: evap ? 'solvent-removal' : 'cooling-crystals',
    name: evap ? 'Evaporative crystallization' : 'Cooling crystallization',
    title: evap ? 'CR-1302 · Isothermal batch' : 'CR-1301 · Jacketed batch',
    fields: [
      field('M', 'Solution charge', 'M', 'g', 100, 3000, 50, 'KCl in water'),
      field(
        'R',
        'Dissolved KCl',
        'R',
        'g/100 g',
        1,
        56.7,
        0.5,
        'KCl in water',
        'Grams of KCl per 100 g water, excluding the solute from the denominator.',
      ),
      field(
        'T',
        evap ? 'Operating temperature' : 'Initial temperature',
        'T₀',
        '°C',
        evap ? 10 : 1,
        100,
        1,
        'Conditions',
      ),
      evap
        ? field(
            'E',
            'Water removed',
            'e',
            '%',
            0,
            100,
            1,
            'Conditions',
            'Percentage of the initial water. Leave liquid for equilibrium.',
          )
        : field('end', 'Final temperature', 'T', '°C', 0, 99, 1, 'Conditions'),
    ],
    presets: evap
      ? [
          ['Half the water', boil],
          ['Before saturation', { ...boil, E: 15 }],
          ['First saturation', { ...boil, E: 25 }],
          ['High recovery', { ...boil, E: 75 }],
        ]
      : [
          ['Cool a hot solution', cool],
          ['No precipitation', { ...cool, R: 25 }],
          ['Saturated charge', { ...cool, T: 40 }],
          ['Ice bath', { ...cool, end: 0 }],
        ],
    check: (i) =>
      i.R > solubility(i.T) + 1e-12
        ? 'The initial charge must be fully dissolved. Raise its temperature or lower the KCl ratio.'
        : evap && i.E >= 100
          ? 'Complete evaporation leaves dry salt. Some liquid must remain to define mother liquor.'
          : !evap && i.end > i.T
            ? 'The final temperature must not exceed the charge temperature.'
            : undefined,
    trial: evap ? 'E' : 'end',
    start: 100,
    probe: evap ? 'Evaporation progress' : 'Cooling progress',
    sampleLabels: {
      t: 'Temperature (°C)',
      water: 'Water (g)',
      removed: 'Vapor (g)',
      solid: 'Crystals (g)',
      dissolved: 'Dissolved KCl (g)',
      liquor: 'Liquor (g)',
      wt: 'KCl (wt %)',
      recovery: 'Recovery (%)',
      sat: 'Solubility (g/100 g water)',
      ratio: 'Liquid (g/100 g water)',
      drive: 'Potential saturation ratio',
    },
    inspect: (s) =>
      `${val(s.t, '°C')} · ${mass(s.solid)} crystals · ${mass(s.liquor)} liquor · ${val(s.wt, 'wt %')} KCl`,
    note: 'The probe shows successive equilibrium states. Crystal symbols indicate solid inventory qualitatively. Shape, size, settling and elapsed time are unspecified.',
    question: evap
      ? 'How much water can leave before the first crystals appear?'
      : 'Does every temperature drop produce crystals?',
    intuition: evap
      ? 'Removing water increases the amount of salt per gram of solvent. Once the solution saturates, each additional gram of vapor removes a fixed amount of dissolving capacity. Salt stays in the vessel.'
      : 'The capacity of water for KCl falls on cooling. An initially undersaturated charge must reach the solubility curve before cooling yields solids. Only salt in excess of the final capacity crystallizes.',
    scope:
      'Pure KCl and water, fully dissolved feed, anhydrous crystals and equilibrium mother liquor without entrainment. Linear interpolation every 10 °C from 0 to 100 °C. ' +
      (evap
        ? 'Water removal and temperature are prescribed. Pressure and heating duty are unspecified.'
        : 'No solvent loss. Cooling duty and residence time are unspecified.'),
    application:
      'Potash recovery exploits temperature-dependent solubility. Chemical and pharmaceutical purification also depends on impurity rejection, seeding and solid form. This KCl balance cannot establish purity, polymorph or morphology.',
    sources: [
      [
        'Chalmers · KCl–water solubility, Table 11',
        'https://publications.lib.chalmers.se/records/fulltext/165476.pdf#page=50',
      ],
      [
        'Atılım University · Solubilities, Table 1',
        'https://www.atilim.edu.tr/shares/chem/files/CEAC%20103%20%28EXP%201%2C2%2C3%29.pdf#page=3',
      ],
    ],
    extra: [
      'Supersaturation before precipitation',
      tex`\sigma=C/C^*-1`,
      'C compares dissolved salt with solvent on the same basis as saturation C*. Positive supersaturation can drive nucleation of new particles and growth of existing surfaces. Seeding, mixing and time affect the particle size distribution. The equilibrium calculation removes any excess immediately.',
    ],
    definitions:
      'W is water, S total KCl, D dissolved KCl, X crystals and L mother liquor, all in grams. C* is grams of salt per 100 g water. The liquor mass percent includes dissolved salt in its denominator.',
    example: evap ? boil : cool,
    problem: evap
      ? 'A 1,300 g batch has 30 g KCl per 100 g water at 40 °C. Evaporate half of its water isothermally. When does saturation begin and how much salt crystallizes?'
      : 'Cool 1,400 g of solution containing 40 g KCl per 100 g water from 70 to 20 °C. Determine the crystal yield and liquor composition.',
    practice: evap
      ? [
          'If the solubility is 40 g/100 g, how much salt precipitates per 10 g water lost after saturation?',
          'Four grams at constant temperature. Before saturation the same evaporation may yield no solid.',
        ]
      : [
          'Is 34 g KCl per 100 g water a 34 wt % liquor?',
          'No. The solution weighs 134 g, so the dissolved mass fraction is 34/134 or 25.37%.',
        ],
    compute: ({ M, R, T, end, E }): Run => {
      const W = (100 * M) / (100 + R),
        S = (W * R) / 100;
      const final = evap ? T : end,
        e = evap ? E : 0;
      function state(t: number, percent: number) {
        const water = W * ((100 - percent) / 100),
          removed = W - water,
          sat = solubility(t),
          capacity = (water * sat) / 100;
        const solid = S - capacity > 1e-12 ? S - capacity : 0,
          dissolved = solid ? capacity : S;
        const liquor = water + dissolved;
        return {
          t,
          water,
          removed,
          solid,
          dissolved,
          liquor,
          wt: (100 * dissolved) / liquor,
          recovery: (100 * solid) / S,
          sat,
          ratio: (100 * dissolved) / water,
          drive: S / capacity,
        };
      }
      const sample = (f: number) => state(T + (final - T) * f, e * f);
      const o = sample(1),
        threshold = Math.max(0, 100 * (1 - R / solubility(T)));
      const status = o.solid
        ? 'Solid + liquor'
        : o.drive >= 1 - 1e-12
          ? 'Saturated'
          : 'Unsaturated';
      const total = M - o.liquor - o.solid - o.removed,
        solute = S - o.dissolved - o.solid,
        solvent = W - o.water - o.removed;
      // Include the exact cooling threshold and all interpolation knots in the paths.
      const j = knots.findIndex((c) => c >= R);
      const onset = j > 0 ? 10 * (j - 1 + (R - knots[j - 1]) / (knots[j] - knots[j - 1])) : 0;
      const anchors = knots.map((_, k) => 10 * k);
      const temperatures = axis(0, 100, T, final, onset, ...anchors);
      const curve = {
        ...plot(
          'KCl in water',
          'Temperature (°C)',
          'KCl (g/100 g water)',
          ['Saturation', 'Charge', 'Final liquor', ...(evap ? [] : ['Cooling path'])],
          temperatures,
          (t) => [
            solubility(t),
            t === T ? R : null,
            t === final ? o.ratio : null,
            ...(evap ? [] : [t >= final && t <= T ? Math.min(R, solubility(t)) : null]),
          ],
          final,
          'End',
          'Above the curve the excess must precipitate at equilibrium. Both markers use solvent mass.',
        ),
        dots: [1, 2],
      };
      const sweep = axis(0, Math.max(99, e, threshold), threshold, e);
      const path = plot(
        'Isothermal evaporation',
        'Initial water removed (%)',
        'KCl (g)',
        ['Dissolved', 'Crystals'],
        sweep,
        (n) => {
          const p = state(T, n);
          return [p.dissolved, p.solid];
        },
        e,
        'Run',
        'At ' +
          val(T, '°C') +
          ' precipitation begins after ' +
          val(threshold, '%') +
          ' of the initial water leaves.',
      );
      const cooling = plot(
        'Closed cooling path',
        'Temperature (°C)',
        'Crystals (g)',
        ['Equilibrium yield'],
        axis(0, T, final, Math.min(T, onset), ...anchors.filter((t) => t <= T)),
        (t) => [state(t, 0).solid],
        final,
        'End',
        'Read right to left from the charge temperature, with all initial water retained.',
      );
      const recovery = plot(
        'Recovery by evaporation',
        'Initial water removed (%)',
        'Recovery (%)',
        ['Isothermal'],
        sweep,
        (n) => [state(T, n).recovery],
        e,
        'Run',
        'Alternative at the charge temperature. Complete dryness is outside the mother liquor model.',
      );
      return {
        outputs: { ...o, W, S, threshold, total, solute, solvent },
        status,
        sample,
        figures: evap ? [path, curve, recovery] : [curve, cooling, recovery],
        reading: {
          model: 'KCl equilibrium yield',
          conditions: `${val(final, '°C')} · ${status} · ${mass(o.removed)} evaporated`,
          metrics: [
            ['Crystal mass', mass(o.solid)],
            ['Recovery', val(o.recovery, '%')],
            ['Mother liquor', mass(o.liquor)],
            ['Liquor KCl', val(o.wt, 'wt %')],
          ],
          meaning:
            `Without precipitation the final salt loading would be ${fmt(o.drive)} times saturation. ` +
            (o.solid
              ? 'Crystallization returns the liquid to saturation.'
              : 'The water can still hold all the salt.'),
          check: `Residuals · total ${mass(total)}, KCl ${mass(solute)}, water ${mass(solvent)}.`,
          steps: [
            [
              'Separate salt and water',
              tex`W_0=100M/(100+R),\quad S=W_0R/100`,
              `${M} g solution contains ${mass(W)} water and ${mass(S)} KCl. Initial capacity ${val(solubility(T), 'g/100 g water')}.`,
            ],
            [
              'Set the final capacity',
              tex`W=W_0(1-e/100),\quad D^*=WC^*(T)/100`,
              `${mass(o.water)} water × ${fmt(o.sat)}/100 gives ${mass((o.water * o.sat) / 100)} KCl capacity. ${evap ? 'First saturation at ' + val(threshold, '%') + ' water removed.' : 'No water evaporates.'}`,
            ],
            [
              'Apply the phase limit',
              tex`D=\min(S,D^*),\quad X=S-D,\quad Y=100X/S`,
              `${mass(S)} − ${mass(o.dissolved)} = ${mass(o.solid)} crystals or ${val(o.recovery, '%')} recovery.`,
            ],
            [
              'Convert the liquor basis',
              tex`L=W+D,\quad w=100D/L`,
              `${mass(o.dissolved)} KCl in ${mass(o.liquor)} liquor gives ${val(o.wt, 'wt %')}.`,
            ],
          ],
        },
      };
    },
  });
}
export const coolingCrystals = crystals(false),
  evaporativeCrystals = crystals(true);
