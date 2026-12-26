import {
  calculatePureFluidPVT,
  calculateBinaryVLE,
  GAS_CONSTANT_R,
  type PureFluidPVTInputs,
  type PureFluidPVTResults,
  type BinaryVLEInputs,
  type BinaryVLEResults,
} from '../thermodynamics';
import { phaseSplit } from '../thermodynamics-experiment';
import { axis, fmt as f, tex, type Lesson } from './model';

export const gas: Lesson<PureFluidPVTInputs, PureFluidPVTResults> = {
  question: 'How much space does a real fluid occupy?',
  intuition:
    'At fixed temperature, compression brings molecules closer together. Attractions and finite molecular size shift the volume away from the ideal gas prediction. The ratio of the two volumes is the compressibility factor Z.',
  scope:
    'Pure-fluid Peng–Robinson (PR) equation of state. Isothermal samples show candidate states. The root preference selects an algebraic branch without testing fugacity or phase stability.',
  application:
    'At a compressor inlet, molar volume converts a molar feed rate into volumetric throughput. A shaft duty estimate would also need enthalpy changes and a process model.',
  sources: [
    [
      'IDAES · Cubic equations of state',
      'https://idaes-pse.readthedocs.io/en/2.1.0/explanations/components/property_package/general/eos/cubic.html',
    ],
    [
      'MIT OpenCourseWare · First and second laws',
      'https://ocw.mit.edu/courses/10-40-chemical-engineering-thermodynamics-fall-2003/aea59133e5a4de8675700ec04eef57fc_suppnotes_ch04.pdf',
    ],
  ],
  extra: [
    'Heat, work and entropy · supplementary theory',
    tex`\Delta U=Q-W,\quad \Delta S=\int\frac{\delta Q}{T_b}+S_{\rm gen}`,
    'For a closed system with negligible kinetic and potential changes, heat enters and work leaves (J). For boundary work alone, expansion against positive pressure does positive work and compression does negative work. Boundary temperature is in K and entropy generation is nonnegative (J/K). PVT alone does not determine heat or work.',
  ],
  problem:
    'Find the volume of 2 mol of CO₂ at 320 K and 40 bar. Compare the ideal gas result with the largest admissible Peng–Robinson root.',
  example: { fluidId: 'CO2', temperature_K: 320, pressure_Pa: 4e6, moles_n: 2, rootPreference: 'vapor' },
  solve: calculatePureFluidPVT,
  control: (i) => ({
    label: 'Pressure (bar)',
    min: 0.5,
    max: Math.min(500, Math.max(10, (2 * i.pressure_Pa) / 1e5)),
    value: i.pressure_Pa / 1e5,
    step: 0.5,
    change: (p) => ({ ...i, pressure_Pa: p * 1e5 }),
  }),
  read(i, r) {
    const d = r.rootDiagnosis,
      z = r.compressibilityFactor_Z;
    const v = f(r.idealMolarVolume_L_mol, 6);
    return {
      model: `${i.fluidId} · Peng–Robinson`,
      conditions: `${i.temperature_K} K · ${f(r.pressure_bar)} bar · ${r.moles_n} mol`,
      metrics: [
        ['PR volume', f(r.totalVolumePR_L) + ' L'],
        ['Ideal volume', f(r.totalVolumeIdeal_L) + ' L'],
        ['Z factor', f(z, 6)],
        ['Volume departure', f(r.volumeDeviationPercent) + '%'],
      ],
      meaning: `The selected volume is ${f(z, 6)} times the ideal estimate at this temperature and pressure. ${d.hasMultipleValidRoots ? 'Multiple roots pass the volume test. The ' + r.activeRootPreference + '-like root is selected. Stability remains undetermined.' : z < 1 ? 'Attractions reduce the predicted volume relative to ideal.' : z > 1 ? 'Excluded volume outweighs attraction relative to ideal.' : 'Both predictions coincide.'}`,
      check: `${d.validPhysicalRoots_Z.length} admissible cubic roots · max |f(Z)| = ${f(d.maxResidual)} · relative pressure reconstruction error = ${f(r.pressureReconstructionRelativeError)}. These check numerical consistency only.`,
      steps: [
        [
          'Ideal molar volume',
          tex`v_{\rm id}=RT/P`,
          `${f(r.pressure_bar)} bar × 10⁵ = ${f(i.pressure_Pa, 7)} Pa. ${GAS_CONSTANT_R} × ${i.temperature_K} ÷ P gives m³/mol. Multiply by 1,000 for ${v} L/mol.`,
        ],
        [
          'Dimensionless parameters',
          tex`A=\frac{a\alpha P}{R^2T^2},\quad B=\frac{bP}{RT}`,
          `At T/Tc = ${f(r.reducedTemperature_Tr)}, α = ${f(r.alpha)}. Using the fluid constants gives A = ${f(r.dimensionless_A, 7)} and B = ${f(r.dimensionless_B, 7)}.`,
        ],
        [
          'Solve the PR cubic',
          tex`Z^3+(B-1)Z^2+(A-3B^2-2B)Z=AB-B^2-B^3`,
          `Keep Z > B. Candidate roots in ascending order are ${d.validPhysicalRoots_Z.map((x) => f(x, 7)).join(', ')}. Use Z ≈ ${f(z, 7)}.`,
        ],
        [
          'Predicted total volume',
          tex`V_{\rm PR}=nZv_{\rm id}`,
          `${r.moles_n} × ${f(z, 7)} × ${v} ≈ ${f(r.totalVolumePR_L, 6)} L.`,
        ],
      ],
    };
  },
  figure(i, r, learn, baseline) {
    const p = r.pressure_bar;
    const run = baseline.pressure_Pa / 1e5;
    return {
      title: learn ? 'Compression along an isotherm' : 'Departure from ideal volume',
      x: 'Pressure (bar)',
      y: learn ? 'Molar volume (L/mol)' : 'Volume departure (%)',
      series: learn ? ['PR branch', 'Ideal gas'] : ['PR vs ideal', 'Ideal baseline'],
      marker: p,
      markerLabel: learn ? 'Trial pressure' : 'Run pressure',
      dots: [0],
      rows: axis(Math.min(run * 0.45, p), Math.max(run * 1.6, p), p, run).map((x) => {
        const v = x === p ? r : calculatePureFluidPVT({ ...i, pressure_Pa: x * 1e5 });
        return learn
          ? [x, v.prMolarVolume_L_mol, v.idealMolarVolume_L_mol]
          : [x, v.volumeDeviationPercent, 0];
      }),
      note: `Temperature fixed at ${i.temperature_K} K. Discrete PR samples avoid drawing a continuous path across branch changes.`,
    };
  },
};

export const flash: Lesson<BinaryVLEInputs, BinaryVLEResults> = {
  question: 'What fraction of the feed becomes vapor?',
  intuition:
    'Lower the pressure on an isothermal liquid and the first bubble appears. Inside the phase envelope, liquid and vapor have different compositions. Their amounts must combine to reproduce the feed composition.',
  scope:
    'Ideal liquid and ideal vapor at fixed temperature. Saturation pressures are inputs. Treat the composition setting as overall z for the flash and as a trial liquid x or vapor y for the boundary pressures.',
  application:
    'A flash drum separates a feed into vapor and liquid. Use the split to estimate outlet molar rates. Real mixtures may require activity coefficients and an energy balance.',
  sources: [
    [
      'LearnChemE · Raoult’s law and VLE',
      'https://learncheme.com/quiz-yourself/interactive-self-study-modules/raoults-law-and-vle/raoults-law-and-vle-summary/',
    ],
    [
      'LearnChemE · Lever rule',
      'https://learncheme.com/quiz-yourself/interactive-self-study-modules/lever-rule/lever-rule-introduction/',
    ],
  ],
  extra: [
    'Lever rule · engine balance',
    tex`z_A=(1-\beta)x_A+\beta y_A,\quad \beta=V/F`,
    'All compositions and the vapor fraction are molar. The endpoints x and y belong to the same operating pressure. Identical endpoints leave the amount split undetermined.',
  ],
  problem:
    'A feed contains 40 mol% A at 80 kPa. At the cell temperature the pure saturation pressures are 150 and 50 kPa for A and B. Find the phase compositions and the fraction vaporized.',
  example: { liquidMoleFraction_xA: 0.4, psatA_kPa: 150, psatB_kPa: 50, systemPressure_kPa: 80 },
  solve: calculateBinaryVLE,
  control: (i) => ({
    label: 'Cell pressure (kPa)',
    min: 5,
    max: Math.min(500, Math.max(i.psatA_kPa, i.psatB_kPa, i.systemPressure_kPa) * 1.2),
    value: i.systemPressure_kPa,
    step: 0.1,
    change: (systemPressure_kPa) => ({ ...i, systemPressure_kPa }),
  }),
  read(i, r) {
    const z = r.xA,
      x = r.tieLineLiquid_xA,
      y = r.tieLineVapor_yA,
      b = phaseSplit(r),
      p = r.systemPressure_kPa;
    const tie = x !== null && y !== null;
    const split = b === null ? 'Indeterminate' : f(b * 100) + '%';
    return {
      model: 'Isothermal flash · Raoult',
      conditions: `zₐ = ${z} · ${p} kPa · α = ${f(r.relativeVolatility_alphaAB)}`,
      metrics: [
        ['Vapor fraction', split],
        ['Liquid xₐ', f(tie ? x : b === 0 ? z : null)],
        ['Vapor yₐ', f(tie ? y : b === 1 ? z : null)],
        ['Bubble pressure', f(r.bubblePressure_kPa) + ' kPa'],
      ],
      meaning:
        b === null
          ? 'The tie line has collapsed. A component balance cannot determine the vapor fraction here.'
          : tie
            ? `${b === 0 || b === 1 ? 'At a boundary, the absent phase composition is a limiting value.' : `The vapor contains ${y > x ? 'more' : 'less'} A than the liquid.`} Use the tie line at ${p} kPa, distinct from the first bubble at the feed composition.`
            : `${r.phaseStateAtSystemPressure}. ${b === 0 ? 'Pressure exceeds the bubble pressure. Lower it to start vaporization.' : 'Pressure is below the dew pressure. Raise it to start condensation.'}`,
      check:
        tie && b !== null
          ? `Component closure |z − (1 − β)x − βy| = ${f(Math.abs(z - (1 - b) * x - b * y))} mol/mol.`
          : `Dew pressure ${f(r.dewPressureAtComposition_kPa)} kPa. ${b === null ? 'No unique lever-rule result.' : 'Only one phase is present.'}`,
      steps: [
        [
          'Bubble pressure',
          tex`P_b=zP_A^{sat}+(1-z)P_B^{sat}`,
          `${z} × ${i.psatA_kPa} + ${f(1 - z)} × ${i.psatB_kPa} ≈ ${f(r.bubblePressure_kPa)} kPa.`,
        ],
        [
          'Dew pressure',
          tex`P_d^{-1}=z/P_A^{sat}+(1-z)/P_B^{sat}`,
          `Invert ${z}/${i.psatA_kPa} + ${f(1 - z)}/${i.psatB_kPa} to obtain ${f(r.dewPressureAtComposition_kPa)} kPa. Compare with ${p} kPa.`,
        ],
        ...(tie && b !== null
          ? ([
              [
                'Equilibrium endpoints',
                tex`x=\frac{P-P_B^{sat}}{P_A^{sat}-P_B^{sat}},\quad y=xP_A^{sat}/P`,
                `At ${p} kPa, x ≈ ${f(x, 6)} and y ≈ ${f(y, 6)} mol/mol.`,
              ],
              [
                'Molar vapor fraction',
                tex`\beta=\frac{z-x}{y-x}`,
                `(${z} − ${f(x, 6)}) ÷ (${f(y, 6)} − ${f(x, 6)}) ≈ ${split}.`,
              ],
            ] as ReadingSteps)
          : [
              [
                'Phase amount',
                tex`z=(1-\beta)x+\beta y`,
                b === null
                  ? 'Coincident endpoints prevent division.'
                  : `Single phase at this pressure. Vapor fraction = ${split}.`,
              ] as ReadingSteps[number],
            ]),
      ],
    };
  },
  figure(i, r, learn) {
    const p = r.systemPressure_kPa,
      dew = r.dewPressureAtComposition_kPa,
      bubble = r.bubblePressure_kPa;
    if (learn || bubble - dew <= 1e-7)
      return {
        title: 'Phase boundaries at fixed temperature',
        x: 'A mole fraction · x, y or z',
        y: 'Pressure (kPa)',
        series: ['Bubble', 'Dew', 'Cell'],
        marker: r.xA,
        markerLabel: 'Feed z',
        rows: axis(0, 1, r.xA).map((x) => {
          const v = calculateBinaryVLE({ ...i, liquidMoleFraction_xA: x });
          return [x, v.bubblePressure_kPa, v.dewPressureAtComposition_kPa, p];
        }),
        note: 'At the feed marker, liquid lies above the bubble curve and vapor below the dew curve. The horizontal line gives cell pressure.',
      };
    return {
      title: 'Isothermal vaporization at fixed feed',
      x: 'Pressure (kPa)',
      y: 'Vapor fraction (%)',
      series: ['Vaporized'],
      marker: p,
      markerLabel: 'Cell',
      rows: axis(Math.min(dew, p) * 0.92, Math.max(bubble, p) * 1.08, p, ...axis(dew, bubble)).map(
        (x) => {
          const b = phaseSplit(calculateBinaryVLE({ ...i, systemPressure_kPa: x }));
          return [x, b === null ? null : b * 100];
        },
      ),
      note: `At z = ${r.xA}, reducing pressure from ${f(bubble)} to ${f(dew)} kPa takes the mixture from the first bubble to the last drop.`,
    };
  },
};
type ReadingSteps = import('./model').Reading['steps'];
