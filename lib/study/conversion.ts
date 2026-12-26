import {
  calculateReactionEngineering,
  type ReactionEngineeringInputs,
  type ReactionEngineeringResults,
} from '../reaction-engineering';
import {
  calculateDistillation,
  equilibriumVaporY,
  type DistillationInputs,
  type DistillationResults,
} from '../distillation';
import { axis, fmt as f, tex, type Lesson } from './model';

export const reactor: Lesson<ReactionEngineeringInputs, ReactionEngineeringResults> = {
  question: 'Why does mixing change conversion?',
  intuition:
    'A plug of feed reacts as it moves, just as a closed batch reacts over time. In a well-mixed tank the feed immediately reaches the outlet concentration. That reduces the rate throughout the vessel for a positive first-order reaction.',
  scope:
    'Irreversible A → B, isothermal, constant density and first order in A. Doubling concentration doubles the local rate at fixed k. Other orders or temperature changes can alter the comparison.',
  application:
    'When screening a stirred vessel against a tubular reactor, match residence times first. Then compare required volumes at the same feed rate and target conversion. Batch scheduling also needs charging and cleaning time.',
  sources: [
    [
      'University of Michigan · Mole balances and stoichiometry',
      'https://public.websites.umich.edu/~elements/6e/344/notes2013/Lec6_PDF.pdf',
    ],
    [
      'LearnChemE · Reactor design and rate laws',
      'https://learncheme.com/simulations/kinetics-reactor-design/minimized-volume-for-reactors-in-series/',
    ],
  ],
  extra: [
    'Mole balance · basis of the model',
    tex`\frac{dN_A}{dt}=F_{A0}-F_A+\int_V r_A\,dV`,
    'N is inventory in mol, F is flow in mol/s and r is signed production per m³ per second. Batch drops the flow terms. Steady continuous operation drops accumulation. Only the ideal stirred tank uses the exit rate everywhere.',
  ],
  problem:
    'A stirred reactor holds 2 m³ and receives 0.04 m³/s at 800 mol/m³. With k = 0.02 s⁻¹, find conversion and compare it with plug flow at the same residence time.',
  example: {
    reactorType: 'cstr',
    initialConcentration_mol_m3: 800,
    rateConstant_per_s: 0.02,
    reactorVolume_m3: 2,
    volumetricFlowRate_m3_s: 0.04,
    batchTime_s: 50,
    targetConversion_pct: 60,
  },
  solve: calculateReactionEngineering,
  control: (i) => ({
    label: 'Rate constant k (s⁻¹)',
    min: 0,
    max: Math.min(10, Math.max(0.1, 2 * i.rateConstant_per_s)),
    value: i.rateConstant_per_s,
    step: 0.001,
    change: (rateConstant_per_s) => ({ ...i, rateConstant_per_s }),
  }),
  read(i, r) {
    const a = r.activeReactor,
      batch = i.reactorType === 'batch',
      tank = i.reactorType === 'cstr';
    const t = f(a.characteristicTime_s),
      k = i.rateConstant_per_s,
      c = i.initialConcentration_mol_m3;
    const p = r.pfrAtBatchTime.conversion_pct,
      m = r.cstrAtBatchTime.conversion_pct;
    return {
      model: `${a.label} · first order`,
      conditions: `${batch ? 'Hold' : 'Residence'} ${t} s · k = ${k} s⁻¹ · ${c} mol/m³ in`,
      metrics: [
        ['Conversion', f(a.conversion_pct, 5) + '%'],
        ['Damköhler number', f(a.damkohlerNumber)],
        ['Remaining A', f(a.outletConcentration_mol_m3) + ' mol/m³'],
        ['Consumption rate', f(a.reactionRate_mol_m3_s) + ' mol/(m³·s)'],
      ],
      meaning: `At ${t} s, batch and plug flow give ${f(p)}% conversion versus ${f(m)}% in a stirred tank. ${!a.damkohlerNumber ? 'Zero rate constant or zero contact time leaves the feed unchanged.' : 'Backmixing lowers the driving concentration. The gap is ' + f(p - m) + ' percentage points.'}`,
      check: `Concentration identity |C₀(1 − X) − C| = ${f(Math.abs(c * (1 - a.conversion) - a.outletConcentration_mol_m3))} mol/m³. ${r.targetDesign.unachievableReason ?? 'These values describe the configured endpoint.'}`,
      steps: [
        [
          batch ? 'Hold time' : 'Space time',
          batch ? tex`t_c=t_{\rm hold}` : tex`t_c=\tau=V/q`,
          batch
            ? `React for ${t} s with no feed or withdrawal.`
            : `${i.reactorVolume_m3} m³ ÷ ${i.volumetricFlowRate_m3_s} m³/s ≈ ${t} s.`,
        ],
        [
          'Reaction exposure',
          tex`\mathrm{Da}=kt_c`,
          `${k} s⁻¹ × ${t} s ≈ ${f(a.damkohlerNumber)} (dimensionless).`,
        ],
        [
          'Fraction consumed',
          tank ? tex`X=\frac{\mathrm{Da}}{1+\mathrm{Da}}` : tex`X=1-e^{-\mathrm{Da}}`,
          `For ${a.label} at Da = ${f(a.damkohlerNumber)}, X ≈ ${f(a.conversion, 6)} or ${f(a.conversion_pct, 5)}%.`,
        ],
        [
          'Endpoint rate',
          tex`C_A=C_{A0}(1-X),\quad -r_A=kC_A`,
          `${c} × (1 − ${f(a.conversion, 6)}) gives ${f(a.outletConcentration_mol_m3)} mol/m³ before display rounding. Rate ≈ ${f(a.reactionRate_mol_m3_s)} mol/(m³·s).`,
        ],
      ],
    };
  },
  figure(i, r, learn) {
    const time = r.activeReactor.characteristicTime_s;
    return {
      title: learn ? 'Conversion at equal contact time' : 'Reactant remaining at equal contact time',
      x: 'Hold or residence time (s)',
      y: learn ? 'Conversion (%)' : 'Concentration (mol/m³)',
      series: ['Batch / PFR', 'CSTR'],
      marker: time,
      markerLabel: 'Run time',
      rows: axis(0, Math.max(1, time * 1.6), time).map((t) => {
        const p = calculateReactionEngineering({ ...i, reactorType: 'batch', batchTime_s: t });
        const key = learn ? 'conversion_pct' : 'outletConcentration_mol_m3';
        return [t, p.pfrAtBatchTime[key], p.cstrAtBatchTime[key]];
      }),
      note: 'Each point represents a separate design at the stated time. A stirred tank has uniform concentration at steady state.',
    };
  },
};

export const column: Lesson<DistillationInputs, DistillationResults> = {
  question: 'How does reflux change the stage count?',
  intuition:
    'Vapor in equilibrium carries more of the light component than the liquid. Returning condensate creates repeated contact. More reflux usually opens a larger gap between the upper operating line and equilibrium, so fewer steps span the separation.',
  scope:
    'Binary mixture with constant relative volatility α > 1, constant molar overflow and ideal stages. The partial reboiler counts once and the total condenser is excluded. No tray hydraulics or heat duties.',
  application:
    'In solvent recovery, compare the number of ideal contacts with the internal vapor flow as reflux rises. The latter indicates circulation load. Actual energy use needs enthalpies.',
  sources: [
    [
      'LearnChemE · Operating lines and feed quality',
      'https://learncheme.com/quiz-yourself/interactive-self-study-modules/mccabe-thiele-diagrams/mccabe-thiele-diagrams-screencasts/',
    ],
    [
      'LearnChemE · Methanol–water separation',
      'https://learncheme.com/simulations/separations/mccabe-thiele-method-for-methanol-water-separation/',
    ],
  ],
  extra: [
    'Feed intersection · engine geometry',
    tex`x_i=\frac{(R+1)z_F-(1-q)x_D}{R+q}`,
    'The feed liquid fraction q sets the line through (zF, zF). Saturated liquid gives a vertical line at x = zF and saturated vapor a horizontal line at y = zF. Step horizontally to equilibrium and vertically to the applicable operating line, switching sections at the feed.',
  ],
  problem:
    'Split 120 kmol/h of saturated liquid containing 40 mol% light component. Specify 90 mol% overhead and 10 mol% bottoms. Find the product rates and check the stage requirement at α = 3 and R = 2.',
  example: {
    feedFlow_kmol_h: 120,
    feedComposition_zF: 0.4,
    distillateComposition_xD: 0.9,
    bottomsComposition_xB: 0.1,
    feedQuality_q: 1,
    relativeVolatility_alpha: 3,
    refluxRatio_R: 2,
  },
  solve: calculateDistillation,
  control: (i) => ({
    label: 'Reflux ratio R (–)',
    min: 0.05,
    max: Math.min(50, Math.max(5, 2 * i.refluxRatio_R)),
    step: 0.05,
    value: i.refluxRatio_R,
    change: (refluxRatio_R) => ({ ...i, refluxRatio_R }),
  }),
  read(i, r) {
    const { materialBalance: b, stageCalculation: s, operatingLines: l, minimumReflux: m } = r;
    const R = i.refluxRatio_R,
      D = b.distillateFlow_kmol_h,
      B = b.bottomsFlow_kmol_h;
    return {
      model: 'McCabe–Thiele · binary',
      conditions: `${i.feedFlow_kmol_h} kmol/h · α = ${i.relativeVolatility_alpha} · q = ${i.feedQuality_q} · R = ${R}`,
      metrics: [
        ['Ideal stages', s.converged ? f(s.totalTheoreticalStages) : 'Unresolved'],
        ['Minimum reflux', f(m.minimumRefluxRatio_Rmin)],
        ['Distillate', f(D) + ' kmol/h'],
        ['Light recovery', f(b.lightRecoveryInDistillate_pct) + '%'],
      ],
      meaning: s.converged
        ? `${s.columnTheoreticalTrays} ideal trays plus a reboiler meet the specifications. Feed stage ${s.feedStageNumber ?? 'unassigned'} from the top. ${m.operatingToMinRefluxRatio !== null ? 'Reflux is ' + f(m.operatingToMinRefluxRatio) + ' times the minimum. ' : ''}Product rates follow the balances even as reflux changes.`
        : `${s.terminationReason} The product rates are balance targets only.`,
      check: `Absolute balance residuals in kmol/h · total ${f(b.totalBalanceResidual_kmol_h)} · light component ${f(b.componentBalanceResidual_kmol_h)}. ${s.converged ? 'Stepping converged.' : r.feasibilityLabel}`,
      steps: [
        [
          'Overall and light balances',
          tex`D=F\frac{z_F-x_B}{x_D-x_B},\quad B=F-D`,
          `${i.feedFlow_kmol_h} × (${i.feedComposition_zF} − ${i.bottomsComposition_xB}) ÷ (${i.distillateComposition_xD} − ${i.bottomsComposition_xB}) ≈ ${f(D)} kmol/h overhead and ${f(B)} kmol/h bottoms.`,
        ],
        [
          'Internal circulation',
          tex`L=RD,\quad V=(R+1)D`,
          `At R = ${R}, liquid = ${f(r.internalFlows.rectifyingLiquid_L_kmol_h)} and vapor = ${f(r.internalFlows.rectifyingVapor_V_kmol_h)} kmol/h above the feed.`,
        ],
        [
          'Rectifying line',
          tex`y=\frac{R}{R+1}x+\frac{x_D}{R+1}`,
          `Slope ${f(l.rectifyingSlope)}, intercept ${f(l.rectifyingIntercept)}. Feed intersection (${f(l.intersection_x)}, ${f(l.intersection_y)}) in mole fractions.`,
        ],
        [
          'Stage stepping',
          tex`x^*(y)=\frac{y}{\alpha-(\alpha-1)y}`,
          s.converged
            ? `From y = ${i.distillateComposition_xD}, first x ≈ ${f(s.stages[0].x_eq)}. Repeat to x ≤ ${i.bottomsComposition_xB}. Interpolating the last step gives ${f(s.fractionalTheoreticalStages)} stages, rounded up to ${s.totalTheoreticalStages}.`
            : s.terminationReason,
        ],
      ],
    };
  },
  figure(i, r, learn) {
    const s = r.stageCalculation,
      l = r.operatingLines;
    if (!learn && s.converged && s.stages.length > 1)
      return {
        title: 'Equilibrium composition by stage',
        x: 'Stage from top (–)',
        y: 'Light component (mol/mol)',
        series: ['Liquid x*', 'Vapor y'],
        rows: s.stages.map((p) => [p.stageNumber, p.x_eq, p.y_in]),
        dots: [0, 1],
        discrete: true,
        marker: s.feedStageNumber ?? 1,
        markerLabel: s.feedStageNumber ? 'Feed' : 'Top',
        note: 'Each pair is a full equilibrium step, including the final reboiler step. The last liquid composition may pass the bottoms target.',
      };
    return {
      title: 'Rectifying line and equilibrium',
      x: 'Liquid x (mol/mol)',
      y: 'Vapor y (mol/mol)',
      series: ['Equilibrium', 'Upper line', 'y = x'],
      marker: i.distillateComposition_xD,
      markerLabel: 'Distillate',
      rows: axis(0, 1, i.distillateComposition_xD).map((x) => [
        x,
        equilibriumVaporY(x, i.relativeVolatility_alpha),
        l.rectifyingSlope * x + l.rectifyingIntercept,
        x,
      ]),
      note: `Upper line extended to show its pivot at xᴅ. Slope ${f(l.rectifyingSlope)}. ${s.converged ? s.totalTheoreticalStages + ' stages at this reflux.' : s.terminationReason}`,
    };
  },
};
