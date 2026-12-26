import { axis, fmt, tex } from '../study/model';
import { experiment, field, plot, val, type Inputs, type Run } from './model';

// ASHRAE Fundamentals, Psychrometrics. Liquid water only, SI, pressure in kPa.
export function psat(t: number) {
  if (!(t >= 0.01 && t <= 60)) throw RangeError('Liquid water chart covers 0.01–60 °C.');
  const T = t + 273.15;
  return (
    Math.exp(
      -5800.2206 / T +
        1.3914993 -
        0.048640239 * T +
        0.000041764768 * T * T -
        1.4452093e-8 * T ** 3 +
        6.5459673 * Math.log(T),
    ) / 1000
  );
}
export const humidity = (pv: number, p: number) => (0.621945 * pv) / (p - pv);
export function inletGrams({ T, p, RH }: Inputs) {
  const pv = (psat(T) * RH) / 100;
  return pv >= 0 && pv < p ? 1000 * humidity(pv, p) : NaN;
}
export function relativeHumidity({ T, p }: Inputs, grams: number) {
  if (grams <= 0) return 0;
  const rh = (100 * p * (grams / (621.945 + grams))) / psat(T);
  return Math.abs(rh - 100) < 1e-10 ? 100 : rh;
}
const ws = (t: number, p: number) => humidity(psat(t), p);
const h = (t: number, w: number) => 1.006 * t + w * (2501 + 1.86 * t);
const cp = 4.186;
function root(lo: number, hi: number, residual: (n: number) => number) {
  for (let k = 0; k < 55; k++) {
    const mid = (lo + hi) / 2;
    if (residual(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
export function airState(T: number, W: number, p: number) {
  const pv = (p * W) / (0.621945 + W),
    H = h(T, W);
  if (!(p >= 70 && p <= 110 && pv >= psat(0.01) - 1e-12 && pv <= psat(T) + 1e-12))
    throw RangeError('Outside liquid-water air domain.');
  const dew = root(0.01, T, (t) => psat(t) - pv);
  const wet = root(dew, T, (t) => h(t, ws(t, p)) - H - (ws(t, p) - W) * cp * t);
  return {
    T,
    W,
    pv,
    H,
    dew,
    wet,
    RH: Math.min(100, (100 * pv) / psat(T)),
    volume: (0.287042 * (T + 273.15) * (1 + 1.607858 * W)) / p,
  };
}
type State = ReturnType<typeof airState>;
const coil = { T: 30, RH: 60, p: 101.325, out: 12, spray: 0 };
const tower = { T: 30, RH: 50, p: 101.325, hot: 40, cold: 29, L: 10, G: 12 };
const inlet = (i: Inputs) => airState(i.T, inletGrams(i) / 1000, i.p);
function ductW(a: State, t: number, p: number, spray: number) {
  if (t === a.T) return a.W;
  if (!spray) return Math.min(a.W, ws(t, p));
  return Math.min(ws(t, p), (a.H - a.W * cp * a.wet - 1.006 * t) / (2501 + 1.86 * t - cp * a.wet));
}
// The prescribed water temperatures and a saturated exhaust close two balances.
function exhaust(i: Inputs, a: State) {
  const { cold, hot, L, G, p } = i;
  const gap = (t: number) =>
    G * (h(t, ws(t, p)) - a.H - (ws(t, p) - a.W) * cp * cold) - L * cp * (hot - cold);
  if (gap(hot) <= 0) return null;
  const t = root(a.wet, hot, gap);
  const W = ws(t, p);
  if (G * (W - a.W) >= L || W < a.W) return null;
  return airState(t, W, p);
}
const temp = (t: number) => val(t, '°C');
const grams = (w: number) => val(1000 * w, 'g/kg');
function chart(i: Inputs, a: State, b: State, isTower: boolean) {
  const lo = Math.min(a.T, b.T),
    hi = Math.max(a.T, b.T);
  const data = plot(
    'Moist air at ' + val(i.p, 'kPa'),
    'Dry bulb (°C)',
    'Water (g/kg dry air)',
    [
      'Saturation',
      isTower ? 'Exhaust' : 'Process',
      '75% RH',
      '50% RH',
      '25% RH',
      'Inlet h',
      'Inlet',
      ...(isTower ? [] : ['Outlet']),
    ],
    axis(1, Math.min(60, hi + 4), a.T, b.T, ...(a.dew >= 1 ? [a.dew] : [])),
    (t) => {
      const sat = psat(t),
        w = ws(t, i.p),
        wh = (a.H - 1.006 * t) / (2501 + 1.86 * t);
      return [
        1000 * w,
        isTower
          ? t === b.T
            ? 1000 * b.W
            : null
          : t >= lo && t <= hi
            ? 1000 * ductW(a, t, i.p, i.spray)
            : null,
        ...[0.75, 0.5, 0.25].map((r) => 1000 * humidity(r * sat, i.p)),
        wh >= 0 && wh <= w + 1e-12 ? 1000 * wh : null,
        t === a.T ? 1000 * a.W : null,
        ...(isTower ? [] : [t === b.T ? 1000 * b.W : null]),
      ];
    },
    b.T,
    'Outlet',
    `Inlet ${temp(a.T)}, ${grams(a.W)} → ${temp(b.T)}, ${grams(b.W)}. Dashed inlet h holds enthalpy constant. ` +
      (isTower ? 'Only end states are known.' : 'Follow the process toward the outlet marker.'),
  );
  return { ...data, dots: isTower ? [1, 6] : [6, 7] };
}
const describe = (a: State) =>
  `${temp(a.T)} · RH ${val(a.RH, '%')} · ${val(a.pv, 'kPa')} vapor · ${grams(a.W)} · ${val(a.H, 'kJ/kg')} · ${val(a.volume, 'm³/kg')} · dew ${temp(a.dew)} · wet bulb ${temp(a.wet)}.`;
function air(isTower: boolean) {
  return experiment({
    id: isTower ? 'cooling-tower' : 'psychrometry',
    name: isTower ? 'Cooling tower' : 'Psychrometric processes',
    title: isTower ? 'CT-1202 · Counterflow tower' : 'AH-1201 · Conditioning duct',
    fields: [
      field('T', 'Dry bulb', 'T', '°C', 10, 45, 1, 'Inlet air'),
      field('RH', 'Relative humidity', 'φ', '%', 5, 100, 1, 'Inlet air'),
      field('p', 'Pressure', 'p', 'kPa', 70, 110, 0.5, 'Inlet air'),
      ...(isTower
        ? [
            field('hot', 'Water in', 'Tₕ', '°C', 15, 55, 1, 'Measured water'),
            field(
              'cold',
              'Water out',
              'T꜀',
              '°C',
              5,
              50,
              1,
              'Measured water',
              'Specified outlet, used to evaluate performance.',
            ),
            field('L', 'Water in', 'L', 'kg/s', 0.5, 40, 0.5, 'Flows'),
            field('G', 'Dry air', 'G', 'kg/s', 1, 60, 1, 'Flows'),
          ]
        : [
            field('spray', 'Process', 'm', 'mode', 0, 1, 1, 'Conditioning'),
            field(
              'out',
              'Outlet dry bulb',
              'T₂',
              '°C',
              2,
              50,
              0.5,
              'Conditioning',
              'Spray outlet must lie between inlet wet and dry bulbs.',
            ),
          ]),
    ],
    choices: isTower ? undefined : { spray: ['Heating or cooling coil', 'Adiabatic water spray'] },
    presets: isTower
      ? [
          ['Summer duty', tower],
          ['Dry air', { ...tower, RH: 25 }],
          ['Higher air flow', { ...tower, G: 20 }],
          ['High altitude', { ...tower, p: 80 }],
        ]
      : [
          ['Cooling and drying', coil],
          ['Sensible heating', { ...coil, out: 42 }],
          ['Sensible cooling', { ...coil, out: 25 }],
          ['Evaporative cooling', { ...coil, RH: 35, spray: 1, out: 21 }],
          ['Near saturation', { ...coil, RH: 95, out: 30 }],
        ],
    check: (i) => {
      if ((psat(i.T) * i.RH) / 100 < psat(0.01))
        return 'Dew point must be at least 0.01 °C. Raise dry bulb or humidity to avoid ice.';
      const a = inlet(i);
      if (isTower) {
        if (i.hot <= i.cold || i.cold <= a.wet)
          return `Hot water must exceed cold water, which must exceed inlet wet bulb (${temp(a.wet)}).`;
        if (!exhaust(i, a))
          return 'Saturated exhaust would reach the hot water temperature or violate the water balance. Increase air flow or reduce duty.';
      } else if (i.spray && (i.spray !== 1 || i.out < a.wet - 1e-10 || i.out > i.T))
        return `Spray outlet must lie between ${temp(a.wet)} and ${temp(i.T)}.`;
    },
    trial: isTower ? 'G' : 'RH',
    start: 100,
    probe: isTower ? 'Share of total flow' : 'Process progress',
    sampleLabels: isTower
      ? { L: 'Water in (kg/s)', G: 'Dry air (kg/s)', loss: 'Evaporated (kg/s)', Q: 'Air gain (kW)' }
      : { T: 'Dry bulb (°C)', W: 'Water (kg/kg dry)', H: 'Enthalpy (kJ/kg dry)', RH: 'RH (%)' },
    inspect: (s) =>
      isTower
        ? `${val(s.G, 'kg/s')} dry air · ${val(s.loss, 'kg/s')} evaporated · ${val(s.Q, 'kW')} to air`
        : `${temp(s.T)} · ${grams(s.W)} · ${val(s.RH, '% RH')} · ${val(s.H, 'kJ/kg')}`,
    note: isTower
      ? 'Inspect a share of both streams at fixed measured temperatures. Arrows and drops show counterflow, without predicting local conditions.'
      : 'Scrub the prescribed temperature path. The display follows the selected state. Water and energy use a kilogram of dry air.',
    question: isTower
      ? 'Can the air carry the measured water load?'
      : 'Where does cooling start to remove water?',
    intuition: isTower
      ? 'Range is the measured drop in water temperature. Approach measures how far the cold water remains above inlet wet bulb. More air shares the same cooling load, so each kilogram needs less enthalpy gain.'
      : 'Relative humidity compares vapor pressure with saturation at the same temperature. Heating lowers relative humidity at fixed humidity ratio. Cooling reaches the dew point, then further cooling drains liquid. A spray instead exchanges sensible heat for water vapor.',
    scope:
      'Ideal gas mixture, absolute pressure, liquid water only, dew point ≥ 0.01 °C. W, h and specific volume use dry air. ' +
      (isTower
        ? 'Measured water temperatures with saturated exit air assumed for an overall balance. No drift, blowdown, fan work, internal pinch or Merkel calculation. Endpoint checks cannot certify equipment capability.'
        : 'Ideal coil with condensate leaving at outlet temperature, or adiabatic evaporation of makeup water supplied at inlet thermodynamic wet bulb. No bypass or pressure loss.'),
    application: isTower
      ? 'Compare cooling loop measurements at different weather conditions. Actual makeup also replaces drift and purge. Real exhaust humidity and transfer data are needed for sizing.'
      : 'A ventilation coil drains water on humid days. Direct evaporative pads work best where the dry and wet bulb temperatures differ appreciably.',
    sources: [
      [
        'ASHRAE Fundamentals · Psychrometrics',
        'https://handbook.ashrae.org/Handbooks/F21/SI/f21_ch01/F21_Ch01_si.aspx',
      ],
      ['PsychroLib · SI relationships', 'https://github.com/psychrometrics/psychrolib'],
      [
        'ASHRAE · Cooling towers',
        'https://handbook.ashrae.org/Handbooks/S20/SI/S20_Ch40/S20_ch40_si.aspx',
      ],
    ],
    extra: [
      'Thermodynamic wet bulb',
      tex`h_s(T_w)=h+(W_s(T_w)-W)4.186T_w`,
      'Bisect between dew point and dry bulb to find the saturated state reached by adiabatic contact with liquid at that temperature. The added water carries sensible enthalpy.',
    ],
    definitions:
      'W is kg vapor/kg dry air, h is kJ/kg dry air, v is m³/kg dry air and pᵥ is vapor pressure in kPa. The s subscript denotes saturation. Temperatures in °C, liquid heat capacity 4.186 kJ/(kg K). ' +
      (isTower
        ? 'L is inlet water, G dry air and E water evaporated in kg/s. Q is air enthalpy gain in kW.'
        : 'Positive q adds heat to air. Negative q removes heat.'),
    example: isTower ? tower : coil,
    problem: isTower
      ? 'At 30 °C, 50% RH and 101.325 kPa, 12 kg/s dry air cools 10 kg/s water from 40 to 29 °C. Check approach and estimate water loss for saturated exhaust.'
      : 'Cool 30 °C air at 60% RH and 101.325 kPa to 12 °C. Locate first condensation, find the drain mass and include drain enthalpy in coil duty.',
    practice: isTower
      ? [
          'Does a larger range establish a better tower?',
          'Compare approach and inlet weather too. The load and water flow set the range.',
        ]
      : [
          'Will heating alone change the dew point?',
          'At constant pressure and humidity ratio, vapor pressure stays fixed. Its saturation temperature stays fixed too.',
        ],
    compute: (i): Run => {
      const a = inlet(i),
        { p, T, out, spray, L, G, hot, cold } = i;
      const b = isTower ? exhaust(i, a)! : airState(out, ductW(a, out, p, spray), p);
      const common = {
        W: a.W,
        H: a.H,
        wet: a.wet,
        dew: a.dew,
        volume: a.volume,
        pv: a.pv,
        T2: b.T,
        W2: b.W,
        H2: b.H,
        RH2: b.RH,
        dew2: b.dew,
        wet2: b.wet,
        volume2: b.volume,
        pv2: b.pv,
      };
      const steps: Run['reading']['steps'] = [
        [
          'Resolve inlet moisture',
          tex`p_v=\phi p_s(T),\quad W=0.621945p_v/(p-p_v)`,
          `Saturation ${val(psat(T), 'kPa')} × ${fmt(i.RH / 100)} gives ${val(a.pv, 'kPa')}. Solve pₛ(Tdew) = pᵥ for ${temp(a.dew)}.`,
        ],
        [
          'Use the dry air basis',
          tex`h=1.006T+W(2501+1.86T),\quad v=0.287042(T+273.15)(1+1.607858W)/p`,
          describe(a),
        ],
      ];
      const graph = chart(i, a, b, isTower);
      if (isTower) {
        const range = hot - cold,
          approach = cold - a.wet,
          eff = (100 * range) / (hot - a.wet);
        const loss = G * (b.W - a.W),
          remaining = L - loss,
          Q = G * (b.H - a.H),
          sensible = L * cp * range;
        const energy = cp * (L * hot - remaining * cold) - Q,
          mass = L + G * a.W - remaining - G * b.W;
        const flows = axis(1, 60, G);
        return {
          outputs: { ...common, range, approach, eff, loss, remaining, Q, sensible, energy, mass },
          status: 'Measured outlet',
          sample: (f) => ({ G: f * G, L: f * L, loss: f * loss, Q: f * Q }),
          figures: [
            graph,
            plot(
              'Exhaust assumption',
              'Dry air (kg/s)',
              'Exhaust (°C)',
              ['Saturated outlet', 'Hot water'],
              flows,
              (g) => [exhaust({ ...i, G: g }, a)?.T ?? null, hot],
              G,
              'Run',
              'Blank where saturated air cannot carry this load below the hot inlet temperature.',
            ),
            plot(
              'Water consumption',
              'Dry air (kg/s)',
              'Evaporation (kg/s)',
              ['Balance estimate'],
              flows,
              (g) => {
                const e = exhaust({ ...i, G: g }, a);
                return [e ? g * (e.W - a.W) : null];
              },
              G,
              'Run',
              'Fixed measured temperatures. No allowance for drift or purge.',
            ),
          ],
          reading: {
            model: 'Cooling tower audit',
            conditions: `${hot} → ${cold} °C measured · ${val(eff, '%')} effective`,
            metrics: [
              ['Range', val(range, 'K')],
              ['Approach', val(approach, 'K')],
              ['Heat to air', val(Q, 'kW')],
              ['Evaporation', val(loss, 'kg/s')],
            ],
            meaning: `Inlet wet bulb is ${temp(a.wet)}. The assumed saturated air leaves at ${temp(b.T)}, ${val(hot - b.T, 'K')} below hot water. This checks endpoints only.`,
            check: `Water residual ${val(mass, 'kg/s')} · energy residual ${val(energy, 'kW')}.`,
            steps: [
              ...steps,
              [
                'Rate the measured drop',
                tex`R=T_h-T_c,\quad A=T_c-T_w,\quad \epsilon=R/(R+A)`,
                `${range} K range with ${val(approach, 'K')} approach gives ${val(eff, '%')}.`,
              ],
              [
                'Close the exhaust balance',
                tex`E=G(W_s(T_2)-W_1),\quad G(h_s(T_2)-h_1)=4.186[LT_h-(L-E)T_c]`,
                `Bisect from wet bulb to hot water temperature. ${describe(b)}`,
              ],
              [
                'Separate heat and water',
                tex`Q=4.186LR+4.186ET_c`,
                `${val(sensible, 'kW')} circulating load plus ${val(loss * cp * cold, 'kW')} liquid reference term. ${val(loss, 'kg/s')} evaporates and ${val(remaining, 'kg/s')} reaches the basin.`,
              ],
            ],
          },
        };
      }
      const delta = b.W - a.W,
        drain = Math.max(0, -delta),
        added = Math.max(0, delta),
        q = spray ? 0 : b.H - a.H + drain * cp * out;
      const energy = a.H + q + added * cp * a.wet - b.H - drain * cp * out,
        mass = a.W + added - b.W - drain;
      const status =
        out === T
          ? 'Unchanged'
          : spray
            ? 'Water spray'
            : drain > 0
              ? 'Condensing'
              : out < T
                ? 'Sensible cooling'
                : 'Sensible heating';
      const path = (f: number) => {
        const t = T + (out - T) * f,
          w = ductW(a, t, p, spray);
        return { T: t, W: w, H: h(t, w), RH: (100 * p * w) / (0.621945 + w) / psat(t) };
      };
      return {
        outputs: { ...common, delta, drain, added, q, energy, mass },
        status,
        sample: path,
        figures: [
          graph,
          plot(
            'Coil condensation threshold',
            'Coil outlet (°C)',
            'Drain (g/kg dry air)',
            ['Condensate'],
            axis(2, 50, Math.max(2, a.dew), out),
            (t) => [1000 * Math.max(0, a.W - ws(t, p))],
            out,
            'Outlet',
            'Coil alternative only. Cooling below dew point produces condensate.',
          ),
          plot(
            'Energy along the process',
            'Temperature change completed (%)',
            'h (kJ/kg dry air)',
            ['Moist air'],
            axis(0, 100),
            (f) => [path(f / 100).H],
            100,
            'End',
            'Water entering a spray carries enthalpy. The process is adiabatic even when h changes.',
          ),
        ],
        reading: {
          model: status,
          conditions: `${temp(T)} → ${temp(out)} · ${val(p, 'kPa')} · per kg dry air`,
          metrics: [
            ['Inlet dew', temp(a.dew)],
            ['Inlet wet bulb', temp(a.wet)],
            ['Outlet W', grams(b.W)],
            ['Heat input', val(q, 'kJ/kg')],
          ],
          meaning: `${grams(drain)} drains and ${grams(added)} evaporates. Outlet relative humidity is ${val(b.RH, '%')}.`,
          check: `Water residual ${val(mass, 'kg/kg')} · energy residual ${val(energy, 'kJ/kg')}.`,
          steps: [
            ...steps,
            [
              spray ? 'Evaporate at fixed wet bulb' : 'Limit vapor to saturation',
              spray ? tex`h_2-h_1=4.186T_w(W_2-W_1)` : tex`W_2=\min(W_1,W_s(T_2))`,
              describe(b),
            ],
            [
              'Close the energy balance',
              tex`q=h_2-h_1+4.186(m_d T_2-m_a T_w)`,
              `Drain ${grams(drain)}, spray added ${grams(added)}. Heat = ${val(b.H - a.H, 'kJ/kg')} plus liquid correction ${val(cp * (drain * out - added * a.wet), 'kJ/kg')} = ${val(q, 'kJ/kg')}.`,
            ],
          ],
        },
      };
    },
  });
}
export const psychrometry = air(false),
  coolingTower = air(true);
