'use client';

import React from 'react';
import {
  ProcessControlResults,
  ProcessControlTimePoint,
} from '@/lib/process-control';
import { MathInline } from '@/components/lab-shared/math';
import { formatSignedZero } from '@/lib/navigation';
import {
  FlowStreamPath,
  InstrumentCanvasFrame,
  useStudioMotion,
} from '@/components/lab-shared';

interface ProcessControlSchematicProps {
  results: ProcessControlResults;
  activePoint?: ProcessControlTimePoint | null;
  isPlaying?: boolean;
}

export function ProcessControlSchematic({
  results,
  activePoint,
  isPlaying = false,
}: ProcessControlSchematicProps) {
  const { inputs, metrics, timeSeries } = results;
  const { effectiveMotionActive } = useStudioMotion();
  const effectivePaused = !effectiveMotionActive;
  const isOpenLoop = inputs.controllerMode === 'open-loop';
  const lastPt = timeSeries[timeSeries.length - 1];
  const currentPt = activePoint ?? lastPt;

  const controllerFormulaLabel =
    inputs.controllerMode === 'open-loop'
      ? `Manual: Δu = ${inputs.openLoopStep_du >= 0 ? '+' : ''}${inputs.openLoopStep_du.toFixed(1)}%`
      : inputs.controllerMode === 'P'
        ? `Kc = ${inputs.controllerGain_Kc.toFixed(2)}`
        : inputs.controllerMode === 'PI'
          ? `Kc = ${inputs.controllerGain_Kc.toFixed(2)}, τI = ${inputs.integralTime_Ti_s.toFixed(1)}s`
          : `Kc = ${inputs.controllerGain_Kc.toFixed(2)}, τI = ${inputs.integralTime_Ti_s.toFixed(0)}s, τD = ${inputs.derivativeTime_Td_s.toFixed(1)}s`;

  const statusTone: 'nominal' | 'warning' | 'critical' | 'neutral' =
    metrics.stabilityStatus === 'Sustained / Growing Oscillation (Unstable)'
      ? 'critical'
      : metrics.stabilityStatus === 'Underdamped Oscillatory' ||
          metrics.stabilityStatus === 'Actuator Saturated / Offset Limited'
        ? 'warning'
        : isOpenLoop
          ? 'neutral'
          : 'nominal';

  // Physics-derived valve opening fraction [0, 1] from live U_act(t)
  const actuatorSpan = Math.max(
    1e-6,
    inputs.actuatorMax_Umax - inputs.actuatorMin_Umin
  );
  const valveOpeningFrac = Math.max(
    0,
    Math.min(
      1,
      (currentPt.actuatorOutput_Uact - inputs.actuatorMin_Umin) / actuatorSpan
    )
  );
  // Valve disc rotates from -45 deg (closed) to +45 deg (full open)
  const valveDiscAngleDeg = -45 + valveOpeningFrac * 90;

  // Physics-derived process vessel fill level [0, 1] from live Y(t) and setpoint r(t)
  const pvLevelFrac = Math.max(0.02, Math.min(1, currentPt.processOutput_Y / 100));
  const spLevelFrac = Math.max(0.02, Math.min(1, currentPt.setpoint_r / 100));
  const vesselInnerH = 54;
  const spLineY = 14 + vesselInnerH * (1 - spLevelFrac);

  // Disturbance active at current playback instant
  const disturbanceActiveNow = Math.abs(currentPt.disturbance_d) > 1e-4;
  const disturbanceConfigured = Math.abs(inputs.disturbanceMagnitude_d) > 1e-4;

  // Loop flow speed proportional to normalized control activity + actuator opening
  const flowSpeedNorm = Math.max(
    0.22,
    Math.min(
      0.95,
      0.28 +
        0.42 * valveOpeningFrac +
        0.25 * Math.min(1, Math.abs(currentPt.error_e) / 20)
    )
  );
  const loopMotionPaused = effectivePaused;

  return (
    <InstrumentCanvasFrame
      title={
        isOpenLoop
          ? 'Open-Loop FOPDT Process Architecture (Feedback Disconnected)'
          : `Closed-Loop ${inputs.controllerMode} Feedback Control Architecture`
      }
      subtitle="Interactive SISO Block Diagram · Live Actuator Valve & Process Level Telemetry"
      statusLabel={metrics.stabilityStatus}
      statusTone={statusTone}
      exportFilename="entrolume-process-control-loop"
      showMotionToggle
      showExport
      testId="process-control-schematic-frame"
      controls={
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-800 dark:text-sky-300 tabular-nums">
            t = {currentPt.time_s.toFixed(1)} s{isPlaying ? ' ●' : ''}
          </span>
          <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <MathInline
              latex={`\\theta / \\tau = ${results.controllabilityRatio_theta_over_tau.toFixed(2)}`}
            />
          </span>
          {!isOpenLoop && (
            <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <MathInline latex={`K_p K_c = ${results.loopGain_KpKc.toFixed(2)}`} />
            </span>
          )}
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span>
            Live State @ t = {currentPt.time_s.toFixed(1)} s: Y ={' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {currentPt.processOutput_Y.toFixed(2)}%
            </strong>{' '}
            · U<sub>act</sub> ={' '}
            <strong className="text-sky-700 dark:text-sky-400">
              {currentPt.actuatorOutput_Uact.toFixed(1)}%
            </strong>{' '}
            · e = {formatSignedZero(currentPt.error_e, 2)}%
          </span>
          <span>
            {currentPt.isSaturated ? (
              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                VALVE CLAMPED (u_cmd = {currentPt.unconstrainedCommand_Ucmd.toFixed(1)}%)
              </span>
            ) : (
              <span>
                Peak Y = {metrics.peakOutput_Y.toFixed(2)}% · IAE = {metrics.iae.toFixed(1)} %·s
              </span>
            )}
          </span>
        </div>
      }
    >
      {/* Mobile Signal-Flow Architecture (< 640px) — 100% Visible Without Horizontal Clipping */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100 space-y-2"
        data-testid="process-control-mobile-schematic"
        role="region"
        aria-label={`Process control mobile signal-flow schematic in ${inputs.controllerMode} mode: process gain Kp = ${inputs.processGain_Kp.toFixed(2)}, time constant tau = ${inputs.timeConstant_tau_s.toFixed(1)} s, dead time theta = ${inputs.deadTime_theta_s.toFixed(1)} s, output Y = ${currentPt.processOutput_Y.toFixed(2)}%, status ${metrics.stabilityStatus}.`}
      >
        {/* Step 1: Setpoint & Comparator */}
        <div className="rounded-lg border border-sky-300/70 dark:border-sky-500/40 bg-white dark:bg-slate-900/90 p-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
              1. {isOpenLoop ? 'Baseline Reference' : 'Setpoint & Comparator'}
            </div>
            <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200 mt-0.5 tabular-nums">
              {isOpenLoop
                ? `Y0 = ${inputs.initialOutput_Y0.toFixed(1)}% (Open Loop)`
                : `r(t) = ${currentPt.setpoint_r.toFixed(1)}% (${inputs.initialOutput_Y0.toFixed(0)}% → ${inputs.setpointTarget_Ysp.toFixed(0)}%)`}
            </div>
          </div>
          <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
            <div className="text-sky-700 dark:text-sky-300 font-semibold">e(t) = r − Y</div>
            <div className="text-slate-700 dark:text-slate-300">
              {isOpenLoop ? 'Open' : `${formatSignedZero(currentPt.error_e, 2)}%`}
            </div>
          </div>
        </div>

        {/* Step 2: Controller Block Gc(s) */}
        <div className="rounded-lg border border-teal-300/70 dark:border-teal-500/50 bg-white dark:bg-slate-900/90 p-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
              2. {isOpenLoop ? 'Manual Step Generator' : `Controller Gc(s) (${inputs.controllerMode})`}
            </div>
            <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white mt-0.5">
              {controllerFormulaLabel}
            </div>
          </div>
          <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
            <div className="text-slate-500 dark:text-slate-400">
              <MathInline latex="u_{\mathrm{cmd}}" />
            </div>
            <div className="text-sky-700 dark:text-sky-300 font-semibold">
              {currentPt.unconstrainedCommand_Ucmd.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Step 3: Actuator Valve + Load Disturbance */}
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`rounded-lg border p-2.5 ${
              currentPt.isSaturated
                ? 'border-amber-400 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/40'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90'
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              3A. Valve U_act
            </div>
            <div className="font-mono text-xs font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {currentPt.actuatorOutput_Uact.toFixed(1)}% MV
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full origin-left ${currentPt.isSaturated ? 'bg-amber-500' : 'bg-sky-500'}`}
                style={{ transform: `scaleX(${valveOpeningFrac})` }}
              />
            </div>
            <div
              className={`font-mono text-[10px] mt-1 font-semibold ${
                currentPt.isSaturated
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {currentPt.isSaturated
                ? 'SATURATED'
                : `[${inputs.actuatorMin_Umin.toFixed(0)}%, ${inputs.actuatorMax_Umax.toFixed(0)}%]`}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              3B. Load d(t)
            </div>
            <div className="font-mono text-xs font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {disturbanceActiveNow
                ? `${currentPt.disturbance_d >= 0 ? '+' : ''}${currentPt.disturbance_d.toFixed(1)}%`
                : disturbanceConfigured
                  ? `0.0% (at ${inputs.disturbanceTime_s.toFixed(0)}s)`
                  : '0.0% (None)'}
            </div>
            <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-1">
              Dead time θ = {inputs.deadTime_theta_s.toFixed(1)} s
            </div>
          </div>
        </div>

        {/* Step 4: FOPDT Process Plant Gp(s) & Controlled Output Y(t) */}
        <div className="rounded-lg border border-sky-300/80 dark:border-sky-500/50 bg-white dark:bg-slate-900/90 p-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              4. FOPDT Process Gp(s) = Kp·exp(−θs)/(τs+1)
            </div>
            <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              Kp={inputs.processGain_Kp.toFixed(2)}, τ={inputs.timeConstant_tau_s.toFixed(1)}s, θ=
              {inputs.deadTime_theta_s.toFixed(1)}s
            </div>
          </div>
          <div className="text-right font-mono shrink-0 tabular-nums">
            <div className="text-[10px] text-sky-700 dark:text-sky-300 font-bold">Output Y(t)</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {currentPt.processOutput_Y.toFixed(2)}%
            </div>
          </div>
        </div>

        {/* Step 5: Feedback Loop Return Path */}
        <div className="rounded-lg border border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-slate-900/60 px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]">
          <span className="text-sky-800 dark:text-sky-300 font-semibold">
            {isOpenLoop ? 'Feedback Switch: OPEN' : '↺ Unity Feedback: Ym(t) = Y(t)'}
          </span>
          <span className="text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
            t = {currentPt.time_s.toFixed(1)} s
          </span>
        </div>
      </div>

      {/* Tablet & Desktop Full Interactive SVG Block Diagram (>= 640px) */}
      <div className="hidden sm:block overflow-x-auto">
        <svg
          viewBox="0 0 860 272"
          className="h-auto w-full min-w-[660px]"
          role="img"
          aria-label={`Process control block diagram showing ${inputs.controllerMode} mode, process gain Kp = ${inputs.processGain_Kp}, time constant tau = ${inputs.timeConstant_tau_s} s, dead time theta = ${inputs.deadTime_theta_s} s, live actuator output ${currentPt.actuatorOutput_Uact.toFixed(1)}%, and live output Y = ${currentPt.processOutput_Y.toFixed(2)}% at t = ${currentPt.time_s.toFixed(1)} s.`}
        >
          <defs>
            <marker
              id="pcArrowSky"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0ea5e9" />
            </marker>
            <marker
              id="pcArrowTeal"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#14b8a6" />
            </marker>
            <marker
              id="pcArrowAmber"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
            </marker>
            <marker
              id="pcArrowMuted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke)" />
            </marker>
            <linearGradient id="pcVesselFluid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Subtle Blueprint Background Panel */}
          <rect
            x="4"
            y="4"
            width="852"
            height="264"
            rx="10"
            fill="var(--svg-surface)"
            stroke="var(--svg-stroke)"
            strokeWidth="1"
          />

          {/* Top Disturbance Input Path d(t) */}
          <g>
            <rect
              x="472"
              y="14"
              width="136"
              height="40"
              rx="6"
              fill="var(--svg-surface-alt)"
              stroke={
                disturbanceActiveNow
                  ? '#f59e0b'
                  : disturbanceConfigured
                    ? '#d97706'
                    : 'var(--svg-stroke)'
              }
              strokeWidth={disturbanceActiveNow ? 2 : 1.3}
            />
            <text
              x="540"
              y="30"
              textAnchor="middle"
              fill={disturbanceConfigured ? '#d97706' : 'var(--svg-text-muted)'}
              fontSize="9.5"
              fontWeight="700"
            >
              LOAD DISTURBANCE d(t)
            </text>
            <text
              x="540"
              y="45"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9.5"
              fontFamily="var(--font-mono), monospace"
            >
              {disturbanceActiveNow
                ? `ACTIVE: ${currentPt.disturbance_d >= 0 ? '+' : ''}${currentPt.disturbance_d.toFixed(1)}% MV`
                : disturbanceConfigured
                  ? `Δd=${inputs.disturbanceMagnitude_d >= 0 ? '+' : ''}${inputs.disturbanceMagnitude_d.toFixed(0)}% @ ${inputs.disturbanceTime_s.toFixed(0)}s`
                  : 'd(t) = 0.0% (None)'}
            </text>
            <line
              x1="540"
              y1="54"
              x2="540"
              y2="104"
              stroke={disturbanceActiveNow ? '#f59e0b' : 'var(--svg-stroke)'}
              strokeWidth="1.8"
              markerEnd={disturbanceActiveNow ? 'url(#pcArrowAmber)' : 'url(#pcArrowMuted)'}
            />
            {disturbanceActiveNow && (
              <FlowStreamPath
                d="M 540 54 L 540 100"
                stroke="#f59e0b"
                strokeWidth={2.2}
                flowSpeedNorm={0.75}
                dashArray="4 6"
                paused={loopMotionPaused}
              />
            )}
          </g>

          {/* 1. Setpoint Input r(t) */}
          <g>
            <text
              x="18"
              y="96"
              fill="#0284c7"
              fontSize="10"
              fontWeight="700"
            >
              {isOpenLoop ? 'Baseline Ref' : 'Setpoint r(t)'}
            </text>
            <text
              x="18"
              y="110"
              fill="var(--svg-text)"
              fontSize="10"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              {isOpenLoop
                ? `Y₀ = ${inputs.initialOutput_Y0.toFixed(1)}%`
                : `r = ${currentPt.setpoint_r.toFixed(1)}%`}
            </text>
            <line
              x1="18"
              y1="122"
              x2="102"
              y2="122"
              stroke="#0ea5e9"
              strokeWidth="2"
              markerEnd="url(#pcArrowSky)"
            />
            {!isOpenLoop && (
              <FlowStreamPath
                d="M 18 122 L 96 122"
                stroke="#38bdf8"
                strokeWidth={2}
                flowSpeedNorm={0.45}
                dashArray="5 7"
                paused={loopMotionPaused}
              />
            )}
          </g>

          {/* 2. Comparator Summing Junction */}
          <g>
            <circle
              cx="120"
              cy="122"
              r="16"
              fill="var(--svg-surface-alt)"
              stroke={isOpenLoop ? 'var(--svg-stroke)' : '#0ea5e9'}
              strokeWidth="2"
            />
            <text x="112" y="121" fill="#0284c7" fontSize="11" fontWeight="700">
              +
            </text>
            <text
              x="120"
              y="134"
              textAnchor="middle"
              fill={isOpenLoop ? 'var(--svg-text-muted)' : '#e11d48'}
              fontSize="12"
              fontWeight="700"
            >
              −
            </text>
            <text
              x="120"
              y="98"
              textAnchor="middle"
              fill="var(--svg-text-muted)"
              fontSize="9"
              fontWeight="600"
            >
              Comparator
            </text>
          </g>

          {/* Error Signal e(t) */}
          <g>
            <line
              x1="136"
              y1="122"
              x2="194"
              y2="122"
              stroke={isOpenLoop ? 'var(--svg-stroke)' : '#14b8a6'}
              strokeWidth="2"
              strokeDasharray={isOpenLoop ? '4 3' : 'none'}
              markerEnd={isOpenLoop ? 'url(#pcArrowMuted)' : 'url(#pcArrowTeal)'}
            />
            {!isOpenLoop && (
              <FlowStreamPath
                d="M 136 122 L 188 122"
                stroke="#2dd4bf"
                strokeWidth={2}
                flowSpeedNorm={flowSpeedNorm}
                dashArray="4 7"
                paused={loopMotionPaused}
              />
            )}
            <text
              x="165"
              y="112"
              textAnchor="middle"
              fill="#0d9488"
              fontSize="9.5"
              fontWeight="700"
            >
              e(t)
            </text>
            <text
              x="165"
              y="138"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="var(--font-mono), monospace"
            >
              {isOpenLoop ? 'Open' : `${formatSignedZero(currentPt.error_e, 1)}%`}
            </text>
          </g>

          {/* 3. Controller Block Gc(s) */}
          <g transform="translate(198, 84)">
            <rect
              x="0"
              y="0"
              width="148"
              height="76"
              rx="8"
              fill="var(--svg-surface-alt)"
              stroke="#0ea5e9"
              strokeWidth="1.8"
            />
            <text
              x="74"
              y="18"
              textAnchor="middle"
              fill="#0284c7"
              fontSize="9.8"
              fontWeight="700"
            >
              {isOpenLoop ? 'MANUAL STEP GEN.' : `CONTROLLER (${inputs.controllerMode})`}
            </text>
            <text
              x="74"
              y="36"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9.2"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              {controllerFormulaLabel}
            </text>
            <text
              x="74"
              y="52"
              textAnchor="middle"
              fill="var(--svg-text-muted)"
              fontSize="8.8"
              fontFamily="var(--font-mono), monospace"
            >
              {isOpenLoop
                ? `Step @ t = ${inputs.setpointStepTime_s.toFixed(1)} s`
                : `P:${currentPt.proportionalTerm_P.toFixed(1)} I:${currentPt.integralTerm_I.toFixed(1)} D:${currentPt.derivativeTerm_D.toFixed(1)}`}
            </text>
            <text
              x="74"
              y="66"
              textAnchor="middle"
              fill={inputs.antiWindupEnabled ? '#059669' : '#d97706'}
              fontSize="8.5"
              fontWeight="700"
            >
              {isOpenLoop
                ? 'Open-Loop Forcing'
                : inputs.antiWindupEnabled
                  ? 'Anti-Windup: ACTIVE'
                  : 'Anti-Windup: OFF'}
            </text>
          </g>

          {/* Command Signal u(cmd) */}
          <g>
            <line
              x1="346"
              y1="122"
              x2="394"
              y2="122"
              stroke="#0ea5e9"
              strokeWidth="2"
              markerEnd="url(#pcArrowSky)"
            />
            <FlowStreamPath
              d="M 346 122 L 388 122"
              stroke="#38bdf8"
              strokeWidth={2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="4 6"
              paused={loopMotionPaused}
            />
            <text
              x="370"
              y="112"
              textAnchor="middle"
              fill="var(--svg-text-muted)"
              fontSize="9"
              fontWeight="600"
            >
              u_cmd
            </text>
            <text
              x="370"
              y="138"
              textAnchor="middle"
              fill={currentPt.isSaturated ? '#d97706' : '#0284c7'}
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              {currentPt.unconstrainedCommand_Ucmd.toFixed(1)}%
            </text>
          </g>

          {/* 4. Dynamic Control Valve Actuator Block */}
          <g transform="translate(396, 76)">
            <rect
              x="0"
              y="0"
              width="96"
              height="92"
              rx="8"
              fill="var(--svg-surface-alt)"
              stroke={currentPt.isSaturated ? '#f59e0b' : '#0ea5e9'}
              strokeWidth={currentPt.isSaturated ? 2.2 : 1.6}
            />
            <text
              x="48"
              y="15"
              textAnchor="middle"
              fill={currentPt.isSaturated ? '#d97706' : '#0284c7'}
              fontSize="9"
              fontWeight="700"
            >
              CONTROL VALVE
            </text>

            {/* Control Valve Bowtie Symbol + Rotating Aperture Disc */}
            <g transform="translate(48, 42)">
              {/* Valve body bowtie */}
              <path
                d="M -22 -10 L 0 0 L -22 10 Z M 22 -10 L 0 0 L 22 10 Z"
                fill="var(--svg-surface)"
                stroke={currentPt.isSaturated ? '#f59e0b' : '#0ea5e9'}
                strokeWidth="1.6"
              />
              {/* Rotating disc driven strictly by live valveOpeningFrac */}
              <g
                style={{
                  transform: `rotate(${valveDiscAngleDeg.toFixed(1)}deg)`,
                  transformOrigin: '0px 0px',
                }}
              >
                <line
                  x1="-12"
                  y1="0"
                  x2="12"
                  y2="0"
                  stroke={currentPt.isSaturated ? '#f59e0b' : '#0284c7'}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="3.2"
                  fill={currentPt.isSaturated ? '#f59e0b' : '#0284c7'}
                />
              </g>
            </g>

            {/* Live Valve Opening Progress Bar */}
            <rect
              x="12"
              y="59"
              width="72"
              height="6"
              rx="3"
              fill="var(--svg-stroke)"
              opacity="0.35"
            />
            <g
              style={{
                transform: `scaleX(${Math.max(0.03, valveOpeningFrac).toFixed(3)})`,
                transformOrigin: '12px 62px',
              }}
            >
              <rect
                x="12"
                y="59"
                width="72"
                height="6"
                rx="3"
                fill={currentPt.isSaturated ? '#f59e0b' : '#0ea5e9'}
              />
            </g>

            <text
              x="48"
              y="76"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              U={currentPt.actuatorOutput_Uact.toFixed(1)}%
            </text>
            <text
              x="48"
              y="87"
              textAnchor="middle"
              fill={currentPt.isSaturated ? '#dc2626' : '#059669'}
              fontSize="8.2"
              fontWeight="700"
            >
              {currentPt.isSaturated
                ? 'SATURATED!'
                : `[${inputs.actuatorMin_Umin.toFixed(0)}–${inputs.actuatorMax_Umax.toFixed(0)}%]`}
            </text>
          </g>

          {/* Manipulated Variable U(act) to Disturbance Summing Junction */}
          <g>
            <line
              x1="492"
              y1="122"
              x2="524"
              y2="122"
              stroke="#0ea5e9"
              strokeWidth="2"
              markerEnd="url(#pcArrowSky)"
            />
            <FlowStreamPath
              d="M 492 122 L 519 122"
              stroke="#38bdf8"
              strokeWidth={2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="4 6"
              paused={loopMotionPaused}
            />
            <text
              x="508"
              y="112"
              textAnchor="middle"
              fill="#0284c7"
              fontSize="8.5"
              fontWeight="700"
            >
              U_act
            </text>
          </g>

          {/* Process Input Disturbance Junction */}
          <g>
            <circle
              cx="540"
              cy="122"
              r="14"
              fill="var(--svg-surface-alt)"
              stroke={disturbanceActiveNow ? '#f59e0b' : 'var(--svg-stroke)'}
              strokeWidth="1.8"
            />
            <text
              x="540"
              y="126"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="11"
              fontWeight="700"
            >
              +
            </text>
            <line
              x1="554"
              y1="122"
              x2="584"
              y2="122"
              stroke="#0ea5e9"
              strokeWidth="2"
              markerEnd="url(#pcArrowSky)"
            />
            <FlowStreamPath
              d="M 554 122 L 579 122"
              stroke="#38bdf8"
              strokeWidth={2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="4 6"
              paused={loopMotionPaused}
            />
          </g>

          {/* 5. FOPDT Process Plant Gp(s) with Live Vessel PV Gauge & Setpoint Line */}
          <g transform="translate(586, 74)">
            <rect
              x="0"
              y="0"
              width="192"
              height="96"
              rx="8"
              fill="var(--svg-surface-alt)"
              stroke="#0284c7"
              strokeWidth="2"
            />

            {/* Left text block: FOPDT transfer function & parameters */}
            <text x="68" y="18" textAnchor="middle" fill="#0284c7" fontSize="9.5" fontWeight="700">
              FOPDT PLANT Gp(s)
            </text>
            <text
              x="68"
              y="36"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              Kp·e^(−θs)/(τs+1)
            </text>
            <text
              x="68"
              y="54"
              textAnchor="middle"
              fill="var(--svg-text-muted)"
              fontSize="8.8"
              fontFamily="var(--font-mono), monospace"
            >
              Kp={inputs.processGain_Kp.toFixed(2)} · τ={inputs.timeConstant_tau_s.toFixed(0)}s
            </text>
            <text
              x="68"
              y="69"
              textAnchor="middle"
              fill="#0d9488"
              fontSize="8.8"
              fontWeight="600"
              fontFamily="var(--font-mono), monospace"
            >
              Dead Time θ = {inputs.deadTime_theta_s.toFixed(1)}s
            </text>
            <text
              x="68"
              y="85"
              textAnchor="middle"
              fill="var(--svg-text-muted)"
              fontSize="8.2"
              fontFamily="var(--font-mono), monospace"
            >
              U(t−θ) = {currentPt.delayedActuator_Udel.toFixed(1)}%
            </text>

            {/* Right Live Process Vessel Level Gauge (PV vs Setpoint) */}
            <g transform="translate(136, 10)">
              <rect
                x="0"
                y="14"
                width="44"
                height={vesselInnerH}
                rx="6"
                fill="var(--svg-surface)"
                stroke="var(--svg-stroke)"
                strokeWidth="1.5"
              />
              {/* Animated PV Fill driven strictly by currentPt.processOutput_Y */}
              <g
                style={{
                  transform: `scaleY(${pvLevelFrac.toFixed(3)})`,
                  transformOrigin: `22px ${14 + vesselInnerH}px`,
                }}
              >
                <rect
                  x="2"
                  y="16"
                  width="40"
                  height={vesselInnerH - 4}
                  rx="4"
                  fill="url(#pcVesselFluid)"
                />
              </g>
              {/* Dashed Setpoint Target Marker Line */}
              {!isOpenLoop && (
                <g>
                  <line
                    x1="-3"
                    y1={spLineY}
                    x2="47"
                    y2={spLineY}
                    stroke="#e11d48"
                    strokeWidth="1.8"
                    strokeDasharray="3 2"
                  />
                  <polygon
                    points={`47,${spLineY} 52,${spLineY - 3} 52,${spLineY + 3}`}
                    fill="#e11d48"
                  />
                </g>
              )}
              <text
                x="22"
                y="9"
                textAnchor="middle"
                fill="var(--svg-text-muted)"
                fontSize="8"
                fontWeight="700"
              >
                PV / SP
              </text>
              <text
                x="22"
                y="80"
                textAnchor="middle"
                fill="var(--svg-text)"
                fontSize="9"
                fontWeight="700"
                fontFamily="var(--font-mono), monospace"
              >
                {currentPt.processOutput_Y.toFixed(1)}%
              </text>
            </g>
          </g>

          {/* 6. Controlled Output Y(t) */}
          <g>
            <line
              x1="778"
              y1="122"
              x2="844"
              y2="122"
              stroke="#0ea5e9"
              strokeWidth="2.2"
              markerEnd="url(#pcArrowSky)"
            />
            <FlowStreamPath
              d="M 778 122 L 838 122"
              stroke="#38bdf8"
              strokeWidth={2.2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="5 6"
              paused={loopMotionPaused}
            />
            <text
              x="814"
              y="102"
              textAnchor="middle"
              fill="#0284c7"
              fontSize="10"
              fontWeight="700"
            >
              Y(t)
            </text>
            <text
              x="814"
              y="115"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="10"
              fontWeight="700"
              fontFamily="var(--font-mono), monospace"
            >
              {currentPt.processOutput_Y.toFixed(1)}%
            </text>
          </g>

          {/* 7. Feedback Measurement Path */}
          <g>
            <circle cx="806" cy="122" r="3.8" fill="#0ea5e9" />
            <path
              d="M 806 122 L 806 226 L 120 226 L 120 140"
              fill="none"
              stroke={isOpenLoop ? 'var(--svg-stroke)' : '#14b8a6'}
              strokeWidth="1.9"
              strokeDasharray={isOpenLoop ? '6 5' : 'none'}
              markerEnd={isOpenLoop ? 'url(#pcArrowMuted)' : 'url(#pcArrowTeal)'}
            />
            {!isOpenLoop && (
              <FlowStreamPath
                d="M 806 122 L 806 226 L 120 226 L 120 144"
                stroke="#2dd4bf"
                strokeWidth={2.2}
                flowSpeedNorm={flowSpeedNorm}
                dashArray="6 9"
                paused={loopMotionPaused}
              />
            )}

            {/* Sensor / Transmitter Badge on Feedback Loop */}
            <rect
              x="358"
              y="207"
              width="214"
              height="36"
              rx="6"
              fill="var(--svg-surface-alt)"
              stroke={isOpenLoop ? 'var(--svg-stroke)' : '#14b8a6'}
              strokeWidth="1.5"
            />
            <text
              x="465"
              y="222"
              textAnchor="middle"
              fill={isOpenLoop ? 'var(--svg-text-muted)' : '#0d9488'}
              fontSize="9.5"
              fontWeight="700"
            >
              {isOpenLoop
                ? 'FEEDBACK SWITCH: OPEN (MANUAL)'
                : 'UNITY FEEDBACK SENSOR Ym(t) = Y(t)'}
            </text>
            <text
              x="465"
              y="236"
              textAnchor="middle"
              fill="var(--svg-text)"
              fontSize="9"
              fontFamily="var(--font-mono), monospace"
            >
              {isOpenLoop
                ? 'Controller disconnected from process'
                : `Ym(${currentPt.time_s.toFixed(1)}s) = ${currentPt.processOutput_Y.toFixed(2)}% · e = ${formatSignedZero(currentPt.error_e, 2)}%`}
            </text>
          </g>
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}
