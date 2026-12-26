import {
  calculateHeatExchanger,
  computeCountercurrentEffectiveness,
  type HeatExchangerInputs,
  type HeatExchangerResults,
} from '../heat-exchanger';
import {
  calculateFluidMechanics,
  type FluidMechanicsInputs,
  type FluidMechanicsResults,
} from '../fluid-mechanics';
import { axis, fmt as f, tex, type Lesson } from './model';

// Supplementary parallel-flow limit only. The laboratory always uses counterflow.
export function parallelEffectiveness(ntu: number, cr: number) {
  return -Math.expm1(-ntu * (1 + cr)) / (1 + cr);
}

export const heat: Lesson<HeatExchangerInputs, HeatExchangerResults> = {
  question: 'Why does more area give smaller gains?',
  intuition:
    'Heat crosses the wall wherever the hot stream is warmer. As one stream approaches the other in temperature, each extra square metre transfers less heat. The smaller heat capacity rate sets the ceiling on duty.',
  scope:
    'Steady, insulated counterflow with constant specific heats and no phase change. U combines the two films and wall resistance into one conductance per area. The lab takes U as an input.',
  application:
    'In a feed preheater, compare the extra heat recovered with the extra surface required. Check the closest approach before specifying an outlet temperature.',
  sources: [
    [
      'LearnChemE · Parallel and counterflow profiles',
      'https://learncheme.com/simulations/heat-transfer/heat-exchanger/',
    ],
    [
      'ht · Effectiveness and NTU relations',
      'https://ht.readthedocs.io/en/latest/ht.hx.html#ht.hx.effectiveness_from_NTU',
    ],
  ],
  extra: [
    'Parallel flow · supplementary curve',
    tex`\varepsilon_{\parallel}=\frac{1-e^{-\mathrm{NTU}(1+C_r)}}{1+C_r}`,
    'Both streams enter at the same end and approach a common temperature. The dashed reference uses the same UA and stream capacity rates. Only counterflow determines the simulated outlets.',
  ],
  problem:
    'How much heat can a 10 m² preheater recover? Both streams flow at 1 kg/s with cₚ = 4 kJ/(kg·K). They enter at 90 and 30 °C. Take U = 400 W/(m²·K).',
  example: { Th_in: 90, Tc_in: 30, mh: 1, mc: 1, Cph_kJ: 4, Cpc_kJ: 4, U: 400, A: 10 },
  solve: calculateHeatExchanger,
  control: (i) => ({
    label: 'Cold flow (kg/s)',
    value: i.mc,
    min: 0.2,
    max: 8,
    step: 0.05,
    change: (mc) => ({ ...i, mc }),
  }),
  read(i, r) {
    const d1 = r.approachTempHotEnd,
      d2 = r.approachTempColdEnd;
    const end = d1 < d2 ? 'hot inlet' : 'cold inlet';
    return {
      model: 'Counterflow · ε–NTU',
      conditions: `${i.Th_in} / ${i.Tc_in} °C in · ${i.mh} / ${i.mc} kg/s · ${i.A} m²`,
      metrics: [
        ['Heat duty', f(r.Q_kW) + ' kW'],
        ['Effectiveness', f(r.effectiveness_pct) + '%'],
        ['Closest approach', f(Math.min(d1, d2)) + ' K'],
        ['Log mean ΔT', f(r.LMTD) + ' K'],
      ],
      meaning: `${r.Cr === 1 ? 'The common heat capacity rate' : 'The ' + r.limitingStream.toLowerCase()} sets the duty limit of ${f(r.Qmax_kW)} kW. ${Math.abs(d1 - d2) < 1e-8 ? 'Equal capacity rates keep the temperature gap uniform.' : `The smallest driving force is at the ${end}.`}${r.Tc_out > r.Th_out ? ' The outlets cross in temperature at opposite ends. Compare local temperatures to determine heat direction.' : ''}`,
      check: `Absolute difference between hot and cold duties = ${f(r.energyBalanceResidual_W)} W. ${Math.min(d1, d2) <= 0 ? 'A terminal gap has reached numerical zero. For positive duty the solver uses Q/UA for the log mean.' : 'Both terminal gaps are positive.'}`,
      steps: [
        [
          'Capacity rates in kW/K',
          tex`C=\dot m c_p,\quad C_r=C_{\min}/C_{\max}`,
          `Hot ${i.mh} × ${i.Cph_kJ} = ${f(r.Ch_kW_K)}. Cold ${i.mc} × ${i.Cpc_kJ} = ${f(r.Cc_kW_K)}. Ratio = ${f(r.Cr)}.`,
        ],
        [
          'Thermal size',
          tex`N=\mathrm{NTU}=\frac{UA}{C_{\min}}`,
          `${i.U} × ${i.A} W/K ÷ (1,000 × ${f(r.Cmin_kW_K)} W/K) ≈ ${f(r.NTU)}.`,
        ],
        [
          'Fraction transferred',
          r.Cr === 1
            ? tex`\varepsilon=\frac{N}{1+N}`
            : tex`\varepsilon=\frac{1-e^{-N(1-C_r)}}{1-C_r e^{-N(1-C_r)}}`,
          `At N = ${f(r.NTU)} and Cᵣ = ${f(r.Cr)}, ε ≈ ${f(r.effectiveness, 6)}.`,
        ],
        [
          'Duty and outlets',
          tex`Q=\varepsilon C_{\min}(T_{h,i}-T_{c,i})`,
          `${f(r.effectiveness)} × ${f(r.Cmin_kW_K)} × (${i.Th_in} − ${i.Tc_in}) ≈ ${f(r.Q_kW)} kW. Subtract duty divided by hot capacity rate from the hot inlet and add duty divided by cold capacity rate to the cold inlet to obtain ${f(r.Th_out)} and ${f(r.Tc_out)} °C.`,
        ],
        [
          'Terminal differences',
          tex`\Delta T_1=T_{h,i}-T_{c,o},\quad\Delta T_2=T_{h,o}-T_{c,i}`,
          `${f(d1)} and ${f(d2)} K give a log mean of ${f(r.LMTD)} K. Equal differences give their common value.`,
        ],
      ],
    };
  },
  figure(i, r, learn) {
    if (!learn)
      return {
        title: 'Local driving force',
        x: 'Distance from hot inlet · x/L',
        y: 'Temperature gap (K)',
        series: ['Hot − cold', 'Log mean'],
        marker: r.approachTempHotEnd <= r.approachTempColdEnd ? 0 : 1,
        markerLabel: 'Minimum',
        rows: r.axialProfile.map((p) => [p.normalizedPosition, p.deltaT, r.LMTD]),
        note: 'The cold stream flows right to left. The area average of the gap equals the log mean for constant U and uniform area per length.',
      };
    return {
      title: 'Flow arrangement at equal thermal size',
      x: 'Transfer units · NTU',
      y: 'Effectiveness (%)',
      series: ['Counterflow', 'Parallel theory'],
      marker: r.NTU,
      markerLabel: 'Trial NTU',
      rows: axis(0, Math.max(4, 1.4 * r.NTU), r.NTU).map((n) => [
        n,
        100 * computeCountercurrentEffectiveness(n, r.Cr),
        100 * parallelEffectiveness(n, r.Cr),
      ]),
      note: `Cᵣ = ${f(r.Cr)}. Changing cold flow changes the capacity ratio and can move the NTU marker when the smaller capacity changes.`,
    };
  },
};

export const pipe: Lesson<FluidMechanicsInputs, FluidMechanicsResults> = {
  question: 'Where does the pump head go?',
  intuition:
    'A narrower pipe carries the same flow at higher speed. Wall shear and fittings dissipate mechanical energy. Lifting the liquid costs additional head even when friction is small.',
  scope:
    'Steady incompressible Newtonian flow in a full circular pipe. The end pressures and velocity heads cancel. The pump efficiency is fixed and the required head does not predict a pump operating point.',
  application:
    'For a transfer line, separate elevation from friction before comparing bores. A larger pipe can reduce wall loss but cannot reduce the elevation difference.',
  sources: [
    [
      'LearnChemE · Pipe flow, energy balance and Colebrook equation',
      'https://learncheme.com/quiz-yourself/interactive-self-study-modules/calculating-velocity-in-pipe-flow/calculating-velocity-in-pipe-flow-screencasts/',
    ],
  ],
  extra: [
    'Extended Bernoulli balance · general form',
    tex`H=\Delta z+\frac{\Delta p}{\rho g}+\frac{\Delta(v^2)}{2g}+h_f+h_m`,
    'All terms are in metres of fluid. Δ means outlet minus inlet. The lab sets the pressure and speed changes to zero. Removing losses and pump work gives ideal Bernoulli flow.',
  ],
  problem:
    'Find the head and shaft power to move 0.5 L/s up 2 m through 20 m of smooth 50 mm pipe. Use ρ = 1,000 kg/m³, μ = 0.02 Pa·s, ΣK = 3 and 80% efficiency.',
  example: {
    flowRate_L_s: 0.5,
    diameter_m: 0.05,
    length_m: 20,
    density_kg_m3: 1000,
    viscosity_Pa_s: 0.02,
    roughness_mm: 0,
    minorLossK: 3,
    elevationDiff_m: 2,
    pumpEfficiency_pct: 80,
  },
  solve: calculateFluidMechanics,
  control: (i) => ({
    label: 'Flow (L/s)',
    min: 0,
    max: Math.min(500, Math.max(1, 2 * i.flowRate_L_s)),
    value: i.flowRate_L_s,
    step: 0.001,
    change: (flowRate_L_s) => ({ ...i, flowRate_L_s }),
  }),
  read(i, r) {
    const { flowRegime: reg, majorHeadLoss_m: major, minorHeadLoss_m: minor } = r;
    const lift = i.elevationDiff_m;
    const largest = Math.max(major, minor, lift);
    const lead = [
      ['Pipe friction', major],
      ['Fittings', minor],
      ['Elevation', lift],
    ]
      .filter(([, v]) => v === largest)
      .map(([k]) => k)
      .join(' and ');
    return {
      model: `${reg} · Darcy–Weisbach`,
      conditions: `${i.flowRate_L_s} L/s · ${i.diameter_m} m bore · ${i.length_m} m pipe`,
      metrics: [
        ['Pump head', f(r.requiredPumpHead_m) + ' m'],
        ['Reynolds number', f(r.reynoldsNumber, 6)],
        ['Darcy factor', r.reynoldsNumber ? f(r.darcyFrictionFactor) : '—'],
        ['Shaft power', f(r.shaftPower_kW) + ' kW'],
      ],
      meaning: !r.reynoldsNumber
        ? 'Without flow, only elevation head remains. The model gives zero hydraulic power and omits idle pump losses.'
        : `${largest ? lead + ' contributes the most head.' : 'All head terms vanish.'} Wall and fitting losses account for ${f(r.frictionalPressureLoss_kPa)} kPa. Increasing bore at fixed flow lowers the velocity head.`,
      check: `${r.frictionCorrelationUsed}. ${reg === 'Transitional' ? 'Between Re = 2,100 and 4,000 the reference is uncertain. ' : ''}Relative roughness ε/D = ${f(r.relativeRoughness)}.${r.relativeRoughness > 0.05 ? ' Beyond the lab’s 0.05 roughness advisory.' : ''}`,
      steps: [
        [
          'Continuity',
          tex`v=Q/A,\qquad A=\pi D^2/4`,
          `${i.flowRate_L_s} L/s ÷ 1,000 = ${f(r.flowRate_m3_s)} m³/s. Divide by ${f(r.area_m2)} m² to obtain ${f(r.velocity_m_s)} m/s.`,
        ],
        [
          'Inertia vs viscosity',
          tex`\mathrm{Re}=\rho vD/\mu`,
          `${i.density_kg_m3} × ${f(r.velocity_m_s)} × ${i.diameter_m} ÷ ${i.viscosity_Pa_s} ≈ ${f(r.reynoldsNumber, 6)}. ${r.frictionCorrelationUsed}.`,
        ],
        [
          'Wall and fitting losses',
          tex`h_f=f_D\frac{L}{D}\frac{v^2}{2g},\quad h_m=\sum K\frac{v^2}{2g}`,
          `Velocity head = ${f(r.velocityHead_m)} m at g = 9.80665 m/s². Multiply by fᴅ L/D and ΣK = ${i.minorLossK} to get ${f(major)} and ${f(minor)} m.`,
        ],
        [
          'Head and shaft power',
          tex`H=\Delta z+h_f+h_m,\quad P_s=\rho g QH/\eta`,
          `${lift} + ${f(major)} + ${f(minor)} ≈ ${f(r.requiredPumpHead_m)} m. Hydraulic power ${f(r.hydraulicPower_W)} W ÷ ${f(i.pumpEfficiency_pct / 100)} ≈ ${f(r.shaftPower_W)} W.`,
        ],
      ],
    };
  },
  figure(i, r, learn, baseline) {
    const q = i.flowRate_L_s;
    const end = learn ? pipe.control(baseline).max : Math.max(1, q * 1.5);
    const border = (2100 * Math.PI * i.diameter_m * i.viscosity_Pa_s * 1000) / (4 * i.density_kg_m3);
    const transitions = [border, (4000 * border) / 2100].filter((x) => x < end);
    return {
      title: learn ? 'Flow regime at fixed bore' : 'Contributions to required head',
      x: 'Volume flow (L/s)',
      y: learn ? 'Reynolds number (–)' : 'Head (m)',
      series: learn ? ['Re', 'Laminar limit', 'Turbulent threshold'] : ['Wall', 'Fittings', 'Lift'],
      marker: q,
      markerLabel: learn ? 'Trial flow' : 'Run flow',
      rows: axis(0, end, q, ...transitions).map((x) => {
        const p = calculateFluidMechanics({ ...i, flowRate_L_s: x });
        return learn
          ? [x, p.reynoldsNumber, 2100, 4000]
          : [x, p.majorHeadLoss_m, p.minorHeadLoss_m, i.elevationDiff_m];
      }),
      dots: !learn && border <= end ? [0] : [],
      note: learn
        ? `Mean speed ${f(r.velocity_m_s)} m/s. ${r.flowRegime} at Re = ${f(r.reynoldsNumber, 6)}. Transition spans Re = 2,100 to 4,000.`
        : 'Add the three contributions at the same flow. Wall samples are unconnected when the sweep crosses the change of correlation.',
    };
  },
};
