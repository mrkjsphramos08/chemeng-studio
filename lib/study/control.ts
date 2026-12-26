import {
  simulateProcessControl,
  PROCESS_CONTROL_PRESETS,
  type ProcessControlInputs,
  type ProcessControlResults,
} from '../process-control';
import { fmt as f, tex, type Lesson } from './model';

export const control: Lesson<ProcessControlInputs, ProcessControlResults> = {
  question: 'Can the loop correct an error before the process responds?',
  intuition:
    'In manual mode a command changes the process after a delay. Feedback compares the measurement with a target. Proportional action responds to error, integral action accumulates it and filtered derivative action opposes rapid measurement changes.',
  scope:
    'PV is measured output and MV is actuator position in percent of span. The first-order process delays the actuator signal. The load enters directly in equivalent actuator units. Larger gain may speed tracking or increase oscillation. Compare runs with identical forcing, limits and time grids.',
  application:
    'For a heat exchanger outlet temperature loop, first estimate gain, lag and delay from a step test. Compare tuning using both tracking error and valve travel. A large command may exceed the actuator span.',
  sources: [
    [
      'Control Guru · Heat exchanger PI control',
      'https://controlguru.com/pi-control-of-the-heat-exchanger/',
    ],
    [
      'Control Guru · Discrete first-order model',
      'https://controlguru.com/a-discrete-time-linear-model-of-the-heat-exchanger/',
    ],
  ],
  extra: [
    'Discrete process update · engine',
    tex`y_{k+1}=a y_k+(1-a)K_p(u_{\rm delayed}+d_k),\quad a=e^{-\Delta t/\tau}`,
    'Lowercase y and u are deviations from baseline in percentage points. Each step holds the delayed input and load constant. Fractional delay uses interpolated history. Conditional integration, when enabled, blocks updates pushing further into saturation.',
  ],
  problem:
    'A manual test starts at 40% PV and 50% MV. At 5 s, raise MV by 8 points. Take gain 2, lag 10 s, delay 3 s and no load. Find PV at 18 s and its eventual limit. Use a 0.2 s step over 100 s and a 0–100% actuator.',
  example: {
    ...PROCESS_CONTROL_PRESETS[0].inputs,
    controllerMode: 'open-loop',
    processGain_Kp: 2,
    timeConstant_tau_s: 10,
    deadTime_theta_s: 3,
    initialOutput_Y0: 40,
    baselineActuator_U0: 50,
    simulationDuration_s: 100,
    timeStep_dt_s: 0.2,
    openLoopStep_du: 8,
    disturbanceMagnitude_d: 0,
    setpointStepTime_s: 5,
    actuatorMin_Umin: 0,
    actuatorMax_Umax: 100,
  },
  solve: simulateProcessControl,
  control: (i) =>
    i.controllerMode === 'open-loop'
      ? {
          label: 'Manual step (MV points)',
          min: -50,
          max: 50,
          step: 1,
          value: i.openLoopStep_du,
          change: (openLoopStep_du) => ({ ...i, openLoopStep_du }),
        }
      : {
          label: 'Controller gain Kc (MV/PV)',
          min: 0.05,
          max: Math.min(20, Math.max(4, 2 * i.controllerGain_Kc)),
          step: 0.05,
          value: i.controllerGain_Kc,
          change: (controllerGain_Kc) => ({ ...i, controllerGain_Kc }),
        },
  read(i, r) {
    const m = r.metrics,
      manual = i.controllerMode === 'open-loop',
      s = r.timeSeries,
      last = s[s.length - 1];

    const target = manual ? m.finalTarget_Y : last.setpoint_r;
    const oneLag = i.setpointStepTime_s + i.deadTime_theta_s + i.timeConstant_tau_s;
    const point = s.find((t) => Math.abs(t.time_s - oneLag) < 1e-6);
    const onGrid = (t: number) => Math.abs(t / i.timeStep_dt_s - Math.round(t / i.timeStep_dt_s)) < 1e-8;
    const clean =
      manual &&
      !m.saturationDuration_s &&
      !i.disturbanceMagnitude_d &&
      onGrid(i.setpointStepTime_s) &&
      onGrid(i.deadTime_theta_s) &&
      point;
    const event =
      manual || i.initialOutput_Y0 !== i.setpointTarget_Ysp ? i.setpointStepTime_s : i.disturbanceTime_s;
    const sample = s.find((t) => t.time_s >= event) ?? last;
    const step = manual
      ? i.processGain_Kp * i.openLoopStep_du
      : i.setpointTarget_Ysp - i.initialOutput_Y0;
    const observed =
      event < last.time_s && (Math.abs(step) > 1e-4 || Math.abs(i.disturbanceMagnitude_d) > 1e-4);
    return {
      model: `${i.controllerMode} · first order plus delay`,
      conditions: `τ = ${i.timeConstant_tau_s} s · θ = ${i.deadTime_theta_s} s · Δt = ${i.timeStep_dt_s} s · ${last.time_s} s window`,
      metrics: [
        ['Final PV', f(last.processOutput_Y, 6) + '%'],
        ['10–90% rise', m.riseTime_10_90_s === null ? '—' : f(m.riseTime_10_90_s) + ' s'],
        [
          'Overshoot',
          i.setpointStepTime_s >= last.time_s || m.overshootPercent === null
            ? '—'
            : f(m.overshootPercent) + '%',
        ],
        [
          'Settling',
          !observed
            ? '—'
            : m.settlingTime_2pct_s === null
              ? 'Unconfirmed'
              : f(m.settlingTime_2pct_s) + ' s',
        ],
      ],
      meaning: `${manual ? 'Manual operation has no feedback. The ideal final reference assumes the requested step and load are fully delivered.' : `Terminal tracking error is ${f(m.steadyStateError_ess)} PV points. ${i.controllerMode === 'P' ? 'Proportional action alone can leave an offset.' : 'Integral action can remove persistent error if the loop settles and the target is attainable.'}`} ${m.saturationDuration_s ? `Clipping lasted ${f(m.saturationDuration_s)} s. Inspect command versus actuator.` : observed ? m.settlingStatus + '.' : 'There is no response interval for the specified event.'}`,
      check: `Terminal slope ${f(m.terminalSlope_dYdt)} PV points/s · ${s.length} samples. ${manual ? '' : `${m.errorZeroCrossings} error crossings. `}A finite record cannot establish asymptotic stability.`,
      steps: [
        [
          'Delay relative to lag',
          tex`\theta/\tau`,
          `${i.deadTime_theta_s} ÷ ${i.timeConstant_tau_s} ≈ ${f(r.controllabilityRatio_theta_over_tau)}. The load bypasses this delay.`,
        ],
        [
          `Command at ${sample.time_s} s`,
          manual ? tex`u_{\rm cmd}=U_0+\Delta u` : tex`u_{\rm cmd}=U_0+P+I+D`,
          `${r.baselineActuator_U0} + (${sample.proportionalTerm_P})${manual ? '' : ` + (${sample.integralTerm_I}) + (${sample.derivativeTerm_D})`} ≈ ${sample.unconstrainedCommand_Ucmd}% MV. After limits, ${sample.actuatorOutput_Uact}%.`,
        ],
        ...(clean
          ? [
              [
                'One time constant after delay',
                tex`Y=Y_0+K_p\Delta u(1-e^{-1})`,
                `At ${oneLag} s, ${i.initialOutput_Y0} + ${i.processGain_Kp} × (${i.openLoopStep_du}) × 0.63212 ≈ ${f(point.processOutput_Y, 6)}% PV.`,
              ] as [string, string, string],
            ]
          : []),
        [
          manual ? 'Unclipped long-time reference' : 'Tracking integral',
          manual ? tex`Y_\infty=Y_0+K_p(\Delta u+d)` : tex`\mathrm{IAE}=\int_0^T|r-Y|\,dt`,
          manual
            ? `${i.initialOutput_Y0} + ${i.processGain_Kp} × (${i.openLoopStep_du} + ${i.disturbanceMagnitude_d}) = ${f(target)}% PV.`
            : `Trapezoids of width ${i.timeStep_dt_s} s give ${f(m.iae)} PV points·s over the sampled record.`,
        ],
        [
          'Terminal difference',
          tex`e_T=Y_{\rm ref}-Y(T)`,
          `${f(target, 7)} − ${last.processOutput_Y} ≈ ${f(m.steadyStateError_ess)} PV points at ${last.time_s} s. The reference is ${manual ? 'the ideal final output' : 'the last setpoint'}.`,
        ],
      ],
    };
  },
  figure(i, r, learn) {
    const manual = i.controllerMode === 'open-loop',
      s = r.timeSeries,
      last = s[s.length - 1];
    const loadOnly =
      !manual && i.setpointTarget_Ysp === i.initialOutput_Y0 && i.disturbanceMagnitude_d !== 0;
    const event = loadOnly ? i.disturbanceTime_s : i.setpointStepTime_s;
    const observed =
      event < last.time_s &&
      (manual ? i.openLoopStep_du !== 0 : loadOnly || i.setpointTarget_Ysp !== i.initialOutput_Y0);
    const t = s.find((p) => p.time_s >= event) ?? last;
    return {
      title: learn ? 'Process response' : 'Command, clipping and transport delay',
      x: 'Time (s)',
      y: learn ? 'Process output (% PV)' : 'Signal (% MV)',
      series: learn
        ? ['Output', manual ? 'Unclipped theory' : 'Setpoint']
        : ['Command', 'Actuator', 'Delayed'],
      marker: observed ? t.time_s : last.time_s,
      markerLabel: !observed ? 'End' : loadOnly ? 'Load sample' : 'Step sample',
      steps: learn ? (manual ? [] : [1]) : [0, 1, 2],
      rows: s.map((p) =>
        learn
          ? [p.time_s, p.processOutput_Y, manual ? p.analyticalOpenLoop_Y : p.setpoint_r]
          : [p.time_s, p.unconstrainedCommand_Ucmd, p.actuatorOutput_Uact, p.delayedActuator_Udel],
      ),
      note: learn
        ? `Final PV ${f(last.processOutput_Y)}%. ${r.metrics.riseTimeStatus}. ${observed ? r.metrics.settlingStatus : 'No response interval for this event'}.`
        : `Limits ${i.actuatorMin_Umin}–${i.actuatorMax_Umax}% MV. Coincident command and actuator traces indicate no clipping at that sample.`,
    };
  },
};
