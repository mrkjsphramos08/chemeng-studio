'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  FluidMechanicsInputs,
  FluidMechanicsResults,
} from '@/lib/fluid-mechanics';
import { formatFluidMechanicsMobileLabels } from '@/lib/schematic-formatting';
import {
  FlowStreamPath,
  InstrumentCanvasFrame,
  LabModelScopeDisclosure,
  MathInline,
  ProcessCalloutTag,
  useStudioMotion,
} from '@/components/lab-shared';

interface SchematicProps {
  inputs: FluidMechanicsInputs;
  results: FluidMechanicsResults;
}

type LossSegment = 'major' | 'minor' | 'elevation' | null;

export function FluidMechanicsSchematic({ inputs, results }: SchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const [hoveredSegment, setHoveredSegment] = useState<LossSegment>(null);
  const { effectiveMotionActive } = useStudioMotion();

  const labels = formatFluidMechanicsMobileLabels(inputs, results);
  const hasElevation = labels.hasElevation;
  const isZeroFlow = labels.isZeroFlow;

  // Physics-derived normalized flow speed (0..1) from mean velocity v (m/s)
  const flowSpeedNorm =
    !results.isValid || isZeroFlow
      ? 0
      : Math.max(0.12, Math.min(1, results.velocity_m_s / 5.5));

  // Pump impeller spin period (s) derived strictly from volumetric flow rate Q
  const pumpActive = effectiveMotionActive && results.isValid && !isZeroFlow;
  const impellerDurationSec = Math.max(
    0.45,
    Math.min(3.2, 2.8 - Math.min(1, inputs.flowRate_L_s / 35) * 2.35)
  );

  // Valve throttling indicator derived from minorLossK (0..35+)
  const valveRestrictionNorm = Math.max(0, Math.min(1, inputs.minorLossK / 30));

  const regimeStatusTone =
    !results.isValid
      ? 'critical'
      : results.flowRegime === 'Transitional'
      ? 'warning'
      : results.flowRegime === 'Zero Flow'
      ? 'neutral'
      : 'nominal';

  const regimeBadgeColor =
    results.flowRegime === 'Turbulent'
      ? 'text-blue-700 dark:text-blue-400'
      : results.flowRegime === 'Laminar'
      ? 'text-sky-700 dark:text-sky-400'
      : results.flowRegime === 'Transitional'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-slate-600 dark:text-slate-400';

  const isLaminar = results.flowRegime === 'Laminar';
  const isTransitional = results.flowRegime === 'Transitional';
  const isTurbulent = results.flowRegime === 'Turbulent';

  // Head-loss breakdown percentages for interactive strip
  const totalHead = Math.max(1e-6, results.requiredPumpHead_m);
  const majorPct = results.isValid ? (results.majorHeadLoss_m / totalHead) * 100 : 0;
  const minorPct = results.isValid ? (results.minorHeadLoss_m / totalHead) * 100 : 0;
  const elevPct = results.isValid ? (inputs.elevationDiff_m / totalHead) * 100 : 0;

  return (
    <InstrumentCanvasFrame
      title="Incompressible Pipe Flow & Pumping Hydraulics Schematic"
      subtitle="Source reservoir → centrifugal pump head addition → fittings (minor loss $h_m$) & straight pipe ($h_f$) → discharge"
      statusLabel={
        results.isValid
          ? `${labels.regimeLabel} · Re = ${labels.reynoldsLabel}`
          : 'Invalid Input'
      }
      statusTone={regimeStatusTone}
      exportFilename="entrolume-fluid-mechanics-schematic"
      footer={
        <>
          <span>
            v = {labels.velocityLabel} · f_D = {labels.frictionFactorLabel}
          </span>
          <span>
            ΔP_f = {labels.pressureLossLabel} · Total H = {labels.pumpHeadLabel}
          </span>
        </>
      }
    >
      {/* Scope Clarification (Progressive Disclosure) */}
      <LabModelScopeDisclosure
        badge="Idealized Pipe Model"
        summary="Steady, incompressible single-phase flow ($P_1 = P_2$, $\Delta z \ge 0$)."
        id="fm-model-scope"
      >
        <strong className="text-slate-800 dark:text-slate-100">Hydraulic Model Scope:</strong>{' '}
        Assumes steady, incompressible, isothermal single-phase flow with equal inlet and outlet
        gauge pressures <span className="whitespace-nowrap">(<MathInline latex="P_1 = P_2" />)</span>{' '}
        and elevation change <MathInline latex="\Delta z \ge 0\;\mathrm{m}" />. Centrifugal pump{' '}
        <MathInline latex="H\text{–}Q" /> performance curves and NPSH cavitation margins are
        outside current scope.
      </LabModelScopeDisclosure>

      {/* Mobile Piping & Pumping Schematic (< 640px) — Zero Horizontal Scrolling */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/70 p-3 space-y-3"
        data-testid="fluid-mechanics-mobile-schematic"
        role="region"
        aria-label={`Fluid mechanics piping schematic: flow rate ${inputs.flowRate_L_s.toFixed(1)} L/s, regime ${labels.regimeLabel}, required pump head ${labels.pumpHeadLabel}, frictional pressure loss ${labels.pressureLossLabel}, elevation rise ${labels.elevationLabel}.`}
      >
        {/* Compact Responsive Hydraulic Vector Diagram */}
        <svg
          viewBox="0 0 320 132"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Piping and pumping schematic showing source tank, centrifugal pump, valve fittings, pipe run, optional elevation rise, and discharge"
        >
          <defs>
            <linearGradient id="pipeFluidGradMobile" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
          </defs>

          <rect
            x="0"
            y="0"
            width="320"
            height="132"
            rx="8"
            fill="var(--svg-surface)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1"
          />

          {/* Datum Line z1 = 0 */}
          <line
            x1="10"
            y1="104"
            x2="310"
            y2="104"
            stroke="var(--svg-callout-border)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text
            x="12"
            y="120"
            fontSize="8.5"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text-muted)"
          >
            Datum z₁ = 0 m · P₁ = P₂ (gauge)
          </text>

          {/* Source Tank */}
          <rect
            x="12"
            y="56"
            width="42"
            height="48"
            rx="3"
            fill="#0284C7"
            fillOpacity="0.14"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <rect x="14" y="68" width="38" height="34" fill="#38BDF8" opacity="0.35" />
          <text
            x="33"
            y="49"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill="var(--svg-text-muted)"
          >
            SOURCE
          </text>
          <text
            x="33"
            y="88"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="var(--svg-text)"
          >
            {inputs.flowRate_L_s.toFixed(1)} L/s
          </text>

          {/* Suction Pipe */}
          <rect
            x="54"
            y="83"
            width="24"
            height="12"
            fill="url(#pipeFluidGradMobile)"
            stroke="var(--svg-stroke)"
            strokeWidth="1.1"
          />

          {/* Centrifugal Pump */}
          <circle cx="94" cy="89" r="16" fill="#0F172A" stroke="#14B8A6" strokeWidth="2.2" />
          <g
            className={pumpActive ? 'viz-spin' : undefined}
            style={{
              transformOrigin: '94px 89px',
              ...(pumpActive
                ? ({ '--viz-duration': `${impellerDurationSec.toFixed(2)}s` } as React.CSSProperties)
                : {}),
            }}
          >
            <line x1="84" y1="89" x2="104" y2="89" stroke="#2DD4BF" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="94" y1="79" x2="94" y2="99" stroke="#2DD4BF" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="94" cy="89" r="3.2" fill="#F8FAFC" />
          </g>
          <text
            x="94"
            y="67"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill="var(--svg-text)"
          >
            PUMP
          </text>

          {/* Main Horizontal Pipe */}
          <rect
            x="110"
            y="82"
            width={hasElevation ? 132 : 176}
            height="14"
            fill="url(#pipeFluidGradMobile)"
            stroke="var(--svg-stroke)"
            strokeWidth="1.1"
          />

          {/* Animated Flow Stream inside Mobile Pipe */}
          {!isZeroFlow && (
            <FlowStreamPath
              d={hasElevation ? 'M 114 89 L 237 89 L 237 41 L 282 41' : 'M 114 89 L 282 89'}
              stroke="#FFFFFF"
              strokeWidth={2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="8 10"
              opacity={0.9}
            />
          )}

          {/* Gate / Control Valve Fitting */}
          <g transform="translate(166, 77)">
            <polygon points="0,0 11,12 0,24" fill="var(--svg-surface)" stroke="var(--svg-stroke)" strokeWidth="1.4" />
            <polygon points="22,0 11,12 22,24" fill="var(--svg-surface)" stroke="var(--svg-stroke)" strokeWidth="1.4" />
            <line x1="11" y1="12" x2="11" y2="-7" stroke="var(--svg-stroke)" strokeWidth="1.6" />
            <line x1="4" y1="-7" x2="18" y2="-7" stroke="var(--svg-stroke)" strokeWidth="2" />
            <text
              x="11"
              y="-12"
              textAnchor="middle"
              fontSize="8"
              fontWeight="600"
              fill="var(--svg-text-muted)"
            >
              ΣK={inputs.minorLossK.toFixed(1)}
            </text>
          </g>

          {/* Elevation Riser OR Horizontal Discharge */}
          {hasElevation ? (
            <>
              <rect
                x="230"
                y="34"
                width="14"
                height="62"
                fill="url(#pipeFluidGradMobile)"
                stroke="var(--svg-stroke)"
                strokeWidth="1.1"
              />
              <rect
                x="230"
                y="34"
                width="56"
                height="14"
                fill="url(#pipeFluidGradMobile)"
                stroke="var(--svg-stroke)"
                strokeWidth="1.1"
              />
              <rect x="231" y="83" width="12" height="12" fill="#0D9488" />
              <rect x="231" y="35" width="12" height="12" fill="#0D9488" />
              {!isZeroFlow && (
                <FlowStreamPath
                  d="M 237 86 L 237 41 L 282 41"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  flowSpeedNorm={flowSpeedNorm}
                  dashArray="6 8"
                  opacity={0.95}
                />
              )}
              <line x1="280" y1="48" x2="280" y2="104" stroke="var(--svg-stroke)" strokeWidth="1" strokeDasharray="3 2" />
              <rect x="250" y="66" width="60" height="16" rx="3" fill="var(--svg-callout-bg)" stroke="var(--svg-callout-border)" />
              <text
                x="280"
                y="77"
                textAnchor="middle"
                fontSize="8.2"
                fontFamily="var(--font-mono), monospace"
                fontWeight="700"
                fill="var(--svg-text)"
              >
                Δz={labels.elevationLabel}
              </text>
              <text x="286" y="27" textAnchor="middle" fontSize="8" fontWeight="700" fill="#14B8A6">
                DISCHARGE
              </text>
            </>
          ) : (
            <>
              <text x="286" y="74" textAnchor="middle" fontSize="8" fontWeight="700" fill="#14B8A6">
                DISCHARGE
              </text>
              <text
                x="286"
                y="120"
                textAnchor="end"
                fontSize="8.5"
                fontFamily="var(--font-mono), monospace"
                fill="var(--svg-text-muted)"
              >
                Δz = 0.0 m
              </text>
            </>
          )}

          {/* Pipe Geometry Header */}
          <rect x="64" y="8" width="192" height="18" rx="4" fill="var(--svg-callout-bg)" stroke="var(--svg-callout-border)" />
          <text
            x="160"
            y="20"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="var(--font-mono), monospace"
            fontWeight="600"
            fill="var(--svg-text)"
          >
            D={inputs.diameter_m.toFixed(3)}m · L={inputs.length_m.toFixed(0)}m · ε={inputs.roughness_mm.toFixed(3)}mm
          </text>
        </svg>

        {/* Structured Hydraulic Readouts */}
        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              1. Required Pump Head (H)
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {labels.pumpHeadLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-teal-800 dark:text-teal-400 tabular-nums">
              Ps = {labels.shaftPowerLabel} (η = {inputs.pumpEfficiency_pct}%)
            </div>
          </div>

          <div className="rounded-lg border border-rose-200/80 dark:border-rose-800/70 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              2. Hydraulic Losses
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-rose-700 dark:text-rose-400 tabular-nums">
              ΔP = {labels.pressureLossLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
              hf = {labels.majorLossLabel} · hm = {labels.minorLossLabel}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              3. Pipe-Flow Conditions
            </div>
            <div className={`mt-0.5 text-sm font-bold ${regimeBadgeColor}`}>
              {labels.regimeLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
              v = {labels.velocityLabel} · f_D = {labels.frictionFactorLabel}
            </div>
            <div className="font-mono text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">
              Re = {labels.reynoldsLabel} · ΣK = {inputs.minorLossK.toFixed(1)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              4. Fluid &amp; Elevation
            </div>
            <div className="mt-0.5 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              Δz = {labels.elevationLabel}
            </div>
            <div className="mt-1 font-mono text-[10px] text-slate-700 dark:text-slate-300 tabular-nums">
              Static ΔP_z = {labels.elevationPressureLabel}
            </div>
            <div className="font-mono text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">
              ρ = {inputs.density_kg_m3.toFixed(0)} kg/m³ · μ = {inputs.viscosity_Pa_s.toFixed(4)} Pa·s
            </div>
          </div>
        </div>

        {/* Optional Toggle for Detailed Desktop Schematic */}
        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="fluid-mechanics-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Blueprint'
              : 'Inspect Detailed Desktop Blueprint (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full SVG Piping Schematic (>= 640px, or expanded on mobile) */}
      <div
        id="fluid-mechanics-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 w-full overflow-x-auto'
            : 'hidden sm:block w-full overflow-x-auto'
        }
        data-testid="fluid-mechanics-schematic"
      >
        <svg
          viewBox="0 0 880 338"
          className="w-full h-auto min-w-[660px] select-none"
          role="img"
          aria-label="Fluid flow piping schematic showing supply tank, centrifugal pump with live rotating impeller, velocity profile cutaway by Reynolds regime, fittings, straight pipe with optional elevation rise, and pressure-loss summary"
        >
          <defs>
            <linearGradient id="pipeFluidGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
            <linearGradient id="pipeMajorHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#0891B2" />
            </linearGradient>
            <marker
              id="dimArrow"
              viewBox="0 0 10 10"
              refX="5"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-text-muted)" />
            </marker>
          </defs>

          {/* Subtle rounded instrument frame backdrop */}
          <rect
            x="2"
            y="2"
            width="876"
            height="334"
            rx="10"
            fill="var(--svg-surface)"
            fillOpacity="0.65"
            stroke="var(--svg-callout-border)"
            strokeWidth="1"
          />

          {/* === VELOCITY PROFILE CUTAWAY INSET (Top-Left, Driven by Reynolds Regime) === */}
          <g transform="translate(24, 16)" data-testid="velocity-profile-cutaway">
            <rect
              x="0"
              y="0"
              width="216"
              height="92"
              rx="8"
              fill="var(--svg-callout-bg)"
              stroke={
                isTransitional
                  ? '#F59E0B'
                  : isLaminar
                  ? '#0284C7'
                  : isTurbulent
                  ? '#0D9488'
                  : 'var(--svg-callout-border)'
              }
              strokeWidth="1.25"
            />
            <text
              x="12"
              y="17"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--svg-text)"
              fontFamily="var(--font-sans), sans-serif"
            >
              VELOCITY PROFILE ({results.flowRegime.toUpperCase()})
            </text>
            <text
              x="204"
              y="17"
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill="var(--svg-text-muted)"
              fontFamily="var(--font-mono), monospace"
            >
              Re={labels.reynoldsLabel}
            </text>

            {/* Pipe cutaway top & bottom walls */}
            <rect x="14" y="26" width="188" height="48" fill="#0284C7" fillOpacity="0.09" />
            <line x1="14" y1="26" x2="202" y2="26" stroke="var(--svg-stroke)" strokeWidth="2" />
            <line x1="14" y1="74" x2="202" y2="74" stroke="var(--svg-stroke)" strokeWidth="2" />
            {/* Centerline */}
            <line
              x1="14"
              y1="50"
              x2="202"
              y2="50"
              stroke="var(--svg-callout-border)"
              strokeWidth="0.9"
              strokeDasharray="3 3"
            />
            {/* Profile baseline */}
            <line x1="32" y1="26" x2="32" y2="74" stroke="var(--svg-text-muted)" strokeWidth="1" />

            {isZeroFlow ? (
              <text
                x="108"
                y="54"
                textAnchor="middle"
                fontSize="10"
                fontFamily="var(--font-mono), monospace"
                fill="var(--svg-text-muted)"
              >
                Static Fluid (v = 0.00 m/s)
              </text>
            ) : isLaminar ? (
              <>
                {/* Parabolic Laminar Profile: u(r) = 2*v*(1 - (r/R)^2) */}
                <path
                  d="M 32 26 Q 178 50 32 74 Z"
                  fill="#0284C7"
                  fillOpacity="0.22"
                  stroke="#0284C7"
                  strokeWidth="2"
                />
                {/* Smooth parallel laminar streamlines */}
                <FlowStreamPath d="M 36 34 L 194 34" stroke="#0284C7" strokeWidth={1.4} flowSpeedNorm={flowSpeedNorm * 0.55} dashArray="7 9" opacity={0.75} />
                <FlowStreamPath d="M 36 50 L 194 50" stroke="#0284C7" strokeWidth={2.2} flowSpeedNorm={flowSpeedNorm} dashArray="10 8" opacity={0.95} />
                <FlowStreamPath d="M 36 66 L 194 66" stroke="#0284C7" strokeWidth={1.4} flowSpeedNorm={flowSpeedNorm * 0.55} dashArray="7 9" opacity={0.75} />
                <text x="198" y="86" textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono), monospace" fill="#0284C7">
                  Parabolic · u_max = 2v
                </text>
              </>
            ) : isTransitional ? (
              <>
                {/* Transitional blunted parabola + wave perturbation */}
                <path
                  d="M 32 26 C 85 29, 134 38, 136 50 C 134 62, 85 71, 32 74 Z"
                  fill="#F59E0B"
                  fillOpacity="0.22"
                  stroke="#D97706"
                  strokeWidth="2"
                />
                <FlowStreamPath
                  d="M 36 38 Q 66 32, 96 38 T 156 38 T 194 38"
                  stroke="#D97706"
                  strokeWidth={1.6}
                  flowSpeedNorm={flowSpeedNorm * 0.8}
                  dashArray="6 8"
                />
                <FlowStreamPath
                  d="M 36 62 Q 66 68, 96 62 T 156 62 T 194 62"
                  stroke="#D97706"
                  strokeWidth={1.6}
                  flowSpeedNorm={flowSpeedNorm * 0.8}
                  dashArray="6 8"
                />
                <text x="198" y="86" textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono), monospace" fill="#D97706">
                  Intermittent Transition (2.1k–4k)
                </text>
              </>
            ) : (
              <>
                {/* Flattened Turbulent 1/7th-Power Plug Profile */}
                <path
                  d="M 32 26 C 95 27, 128 31, 132 50 C 128 69, 95 73, 32 74 Z"
                  fill="#0D9488"
                  fillOpacity="0.22"
                  stroke="#0D9488"
                  strokeWidth="2"
                />
                {/* Fast plug core flow */}
                <FlowStreamPath d="M 38 41 L 194 41" stroke="#0D9488" strokeWidth={1.8} flowSpeedNorm={flowSpeedNorm} dashArray="8 8" opacity={0.9} />
                <FlowStreamPath d="M 38 50 L 194 50" stroke="#0D9488" strokeWidth={2.0} flowSpeedNorm={flowSpeedNorm} dashArray="9 7" opacity={0.95} />
                <FlowStreamPath d="M 38 59 L 194 59" stroke="#0D9488" strokeWidth={1.8} flowSpeedNorm={flowSpeedNorm} dashArray="8 8" opacity={0.9} />
                {/* Subtle GPU-composited turbulent eddies near boundary layers */}
                <g
                  className={effectiveMotionActive ? 'viz-eddy' : undefined}
                  style={{
                    transformOrigin: '152px 34px',
                    '--viz-duration': `${Math.max(0.8, 2.2 - flowSpeedNorm * 1.2).toFixed(2)}s`,
                  } as React.CSSProperties}
                >
                  <path d="M 146 34 a 5 5 0 1 1 8 3" fill="none" stroke="#14B8A6" strokeWidth="1.3" strokeLinecap="round" />
                </g>
                <g
                  className={effectiveMotionActive ? 'viz-eddy' : undefined}
                  style={{
                    transformOrigin: '176px 65px',
                    '--viz-duration': `${Math.max(0.7, 2.0 - flowSpeedNorm * 1.1).toFixed(2)}s`,
                  } as React.CSSProperties}
                >
                  <path d="M 171 65 a 5 5 0 1 0 8 -3" fill="none" stroke="#14B8A6" strokeWidth="1.3" strokeLinecap="round" />
                </g>
                <text x="198" y="86" textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono), monospace" fill="#0D9488">
                  Flattened Turbulent Plug · Eddies
                </text>
              </>
            )}
          </g>

          {/* Datum Line z1 = 0 m */}
          <line
            x1="28"
            y1="238"
            x2="852"
            y2="238"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
          <text
            x="32"
            y="252"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text-muted)"
          >
            Reference Datum z₁ = 0.0 m (P₁ = P₂ gauge)
          </text>

          {/* Source Fluid Reservoir (Left) */}
          <rect
            x="32"
            y="154"
            width="92"
            height="84"
            rx="4"
            fill="#0284C7"
            fillOpacity="0.12"
            stroke="#0284C7"
            strokeWidth="2"
          />
          <rect x="34" y="172" width="88" height="64" fill="#38BDF8" fillOpacity="0.28" />
          <line x1="34" y1="172" x2="122" y2="172" stroke="#0284C7" strokeWidth="1.6" />
          <text
            x="78"
            y="144"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="var(--svg-text-muted)"
          >
            FLUID SOURCE
          </text>
          <text
            x="78"
            y="198"
            textAnchor="middle"
            fontSize="11"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="var(--svg-text)"
          >
            Q = {inputs.flowRate_L_s.toFixed(1)} L/s
          </text>
          <text
            x="78"
            y="214"
            textAnchor="middle"
            fontSize="9"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text-muted)"
          >
            ρ = {inputs.density_kg_m3.toFixed(0)} kg/m³
          </text>
          <text
            x="78"
            y="227"
            textAnchor="middle"
            fontSize="9"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text-muted)"
          >
            μ = {inputs.viscosity_Pa_s.toFixed(4)} Pa·s
          </text>

          {/* Suction Pipe to Pump */}
          <rect
            x="124"
            y="206"
            width="66"
            height="18"
            fill="url(#pipeFluidGrad)"
            stroke="var(--svg-stroke)"
            strokeWidth="1.5"
          />
          {!isZeroFlow && (
            <FlowStreamPath
              d="M 128 215 L 186 215"
              stroke="#FFFFFF"
              strokeWidth={2.2}
              flowSpeedNorm={flowSpeedNorm}
              dashArray="7 9"
              opacity={0.9}
            />
          )}

          {/* Centrifugal Pump Symbol with Physics-Scaled Rotating Impeller */}
          <g data-testid="centrifugal-pump-unit">
            <circle
              cx="212"
              cy="212"
              r="26"
              fill="#0F172A"
              stroke="#14B8A6"
              strokeWidth="3"
            />
            <circle
              cx="212"
              cy="212"
              r="18"
              fill="none"
              stroke="#0D9488"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.65"
            />
            <g
              className={pumpActive ? 'viz-spin' : undefined}
              style={{
                transformOrigin: '212px 212px',
                ...(pumpActive
                  ? ({ '--viz-duration': `${impellerDurationSec.toFixed(2)}s` } as React.CSSProperties)
                  : {}),
              }}
            >
              <path d="M 212 197 Q 221 204 212 212" fill="none" stroke="#2DD4BF" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M 227 212 Q 220 221 212 212" fill="none" stroke="#2DD4BF" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M 212 227 Q 203 220 212 212" fill="none" stroke="#2DD4BF" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M 197 212 Q 204 203 212 212" fill="none" stroke="#2DD4BF" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="212" cy="212" r="4.5" fill="#F8FAFC" />
            </g>
            <text
              x="212"
              y="176"
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill="var(--svg-text)"
            >
              PUMP
            </text>
          </g>

          {/* Pump Power & Head Callout */}
          <rect
            x="148"
            y="262"
            width="136"
            height="60"
            rx="7"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.4"
          />
          <rect x="148" y="270" width="3.5" height="44" rx="1.75" fill="#14B8A6" />
          <text
            x="218"
            y="279"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="var(--svg-text-muted)"
          >
            REQUIRED HEAD (H)
          </text>
          <text
            x="218"
            y="297"
            textAnchor="middle"
            fontSize="13"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="var(--svg-text)"
          >
            {results.isValid ? `${results.requiredPumpHead_m.toFixed(2)} m` : '—'}
          </text>
          <text
            x="218"
            y="313"
            textAnchor="middle"
            fontSize="9"
            fontFamily="var(--font-mono), monospace"
            fill="#0D9488"
          >
            Ps = {results.isValid ? `${results.shaftPower_kW.toFixed(2)} kW` : '—'} (η=
            {inputs.pumpEfficiency_pct}%)
          </text>

          {/* Main Horizontal Pipe Run (Major Loss Highlightable) */}
          <g
            onMouseEnter={() => setHoveredSegment('major')}
            onMouseLeave={() => setHoveredSegment(null)}
            className="cursor-pointer"
          >
            {hoveredSegment === 'major' && (
              <rect
                x="236"
                y="198"
                width={hasElevation ? 352 : 486}
                height="28"
                rx="4"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.5"
                strokeDasharray="6 3"
              />
            )}
            <rect
              x="238"
              y="202"
              width={hasElevation ? 348 : 482}
              height="20"
              fill={hoveredSegment === 'major' ? 'url(#pipeMajorHighlight)' : 'url(#pipeFluidGrad)'}
              stroke="var(--svg-stroke)"
              strokeWidth="1.5"
            />
            {!isZeroFlow && (
              <FlowStreamPath
                d={hasElevation ? 'M 246 212 L 578 212' : 'M 246 212 L 712 212'}
                stroke="#FFFFFF"
                strokeWidth={2.5}
                flowSpeedNorm={flowSpeedNorm}
                dashArray="10 12"
                opacity={0.92}
              />
            )}
          </g>

          {/* Representative Fitting: Gate / Control Valve (Minor Loss Highlightable) */}
          <g
            transform="translate(366, 194)"
            onMouseEnter={() => setHoveredSegment('minor')}
            onMouseLeave={() => setHoveredSegment(null)}
            className="cursor-pointer"
          >
            {hoveredSegment === 'minor' && (
              <rect
                x="-8"
                y="-16"
                width="52"
                height="58"
                rx="6"
                fill="#F59E0B"
                fillOpacity="0.14"
                stroke="#F59E0B"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
            )}
            <polygon
              points="0,0 18,18 0,36"
              fill="var(--svg-callout-bg)"
              stroke="var(--svg-stroke)"
              strokeWidth="1.8"
            />
            <polygon
              points="36,0 18,18 36,36"
              fill="var(--svg-callout-bg)"
              stroke="var(--svg-stroke)"
              strokeWidth="1.8"
            />
            {/* Throttling disc position proportional to minorLossK */}
            <rect
              x="16"
              y={3 + (1 - valveRestrictionNorm) * 10}
              width="4"
              height={4 + valveRestrictionNorm * 14}
              rx="1.5"
              fill="#F59E0B"
            />
            <line x1="18" y1="18" x2="18" y2="-10" stroke="var(--svg-stroke)" strokeWidth="2" />
            <line x1="8" y1="-10" x2="28" y2="-10" stroke="var(--svg-stroke)" strokeWidth="2.5" />
            <text
              x="18"
              y="-18"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill="var(--svg-text-muted)"
            >
              Fittings &amp; Valves (ΣK = {inputs.minorLossK.toFixed(1)})
            </text>
          </g>

          {/* Optional Elevation Rise Segment (Elevation Highlightable) */}
          {hasElevation ? (
            <g
              onMouseEnter={() => setHoveredSegment('elevation')}
              onMouseLeave={() => setHoveredSegment(null)}
              className="cursor-pointer"
            >
              {hoveredSegment === 'elevation' && (
                <rect
                  x="564"
                  y="98"
                  width="28"
                  height="128"
                  rx="4"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  strokeDasharray="5 3"
                />
              )}
              <rect
                x="568"
                y="102"
                width="20"
                height="120"
                fill="url(#pipeFluidGrad)"
                stroke="var(--svg-stroke)"
                strokeWidth="1.5"
              />
              <rect
                x="568"
                y="102"
                width="152"
                height="20"
                fill="url(#pipeFluidGrad)"
                stroke="var(--svg-stroke)"
                strokeWidth="1.5"
              />
              <rect x="569" y="203" width="18" height="18" fill="#0D9488" />
              <rect x="569" y="103" width="18" height="18" fill="#0D9488" />
              {!isZeroFlow && (
                <FlowStreamPath
                  d="M 578 212 L 578 112 L 712 112"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                  flowSpeedNorm={flowSpeedNorm}
                  dashArray="10 12"
                  opacity={0.92}
                />
              )}
              {/* Elevation Δz dimension line */}
              <line
                x1="700"
                y1="112"
                x2="700"
                y2="238"
                stroke="var(--svg-stroke)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <ProcessCalloutTag
                x={682}
                y={152}
                width={100}
                height={38}
                label="STATIC LIFT"
                value={`Δz = +${inputs.elevationDiff_m.toFixed(1)} m`}
                accentColor="#10B981"
              />
            </g>
          ) : null}

          {/* Pipe Geometry & Velocity Dimension Callout */}
          <line
            x1="258"
            y1="138"
            x2="548"
            y2="138"
            stroke="var(--svg-text-muted)"
            strokeWidth="1.2"
            markerStart="url(#dimArrow)"
            markerEnd="url(#dimArrow)"
          />
          <rect
            x="286"
            y="106"
            width="234"
            height="40"
            rx="6"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
          />
          <text
            x="403"
            y="122"
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fontWeight="600"
            fill="var(--svg-text)"
          >
            D = {inputs.diameter_m.toFixed(3)} m · L = {inputs.length_m.toFixed(0)} m · ε ={' '}
            {inputs.roughness_mm.toFixed(3)} mm
          </text>
          <text
            x="403"
            y="138"
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="var(--lab-accent)"
          >
            v = {results.isValid ? `${results.velocity_m_s.toFixed(2)} m/s` : '—'} · f_D ={' '}
            {results.isValid && !isZeroFlow ? results.darcyFrictionFactor.toFixed(4) : '—'}
          </text>

          {/* Discharge Receiver & Pressure-Loss Summary (Right) */}
          <rect
            x="720"
            y={hasElevation ? 64 : 148}
            width="144"
            height="124"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.5"
          />
          <rect
            x="720"
            y={(hasElevation ? 64 : 148) + 10}
            width="3.5"
            height="104"
            rx="1.75"
            fill="#E11D48"
          />
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 21}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="var(--svg-text-muted)"
          >
            HYDRAULIC LOSSES
          </text>
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 42}
            textAnchor="middle"
            fontSize="13"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="#E11D48"
          >
            ΔP = {results.isValid ? `${results.frictionalPressureLoss_kPa.toFixed(2)} kPa` : '—'}
          </text>
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 61}
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text)"
          >
            Major hf = {results.isValid ? `${results.majorHeadLoss_m.toFixed(2)} m` : '—'}
          </text>
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 78}
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text)"
          >
            Minor hm = {results.isValid ? `${results.minorHeadLoss_m.toFixed(2)} m` : '—'}
          </text>
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 96}
            textAnchor="middle"
            fontSize="9"
            fontFamily="var(--font-mono), monospace"
            fill="var(--svg-text-muted)"
          >
            Elev Δz = {inputs.elevationDiff_m.toFixed(1)} m (
            {results.isValid ? `${results.elevationPressure_kPa.toFixed(1)} kPa` : '—'})
          </text>
          <text
            x="794"
            y={(hasElevation ? 64 : 148) + 114}
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="#0D9488"
          >
            Total H = {results.isValid ? `${results.requiredPumpHead_m.toFixed(2)} m` : '—'}
          </text>
        </svg>

        {/* Interactive Total Head Composition Strip (Hover highlights segment on schematic) */}
        {results.isValid && results.requiredPumpHead_m > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 px-3 py-2 text-[11px] font-mono tabular-nums">
            <span className="font-sans font-semibold text-slate-600 dark:text-slate-300">
              Head Breakdown (hover to highlight):
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onMouseEnter={() => setHoveredSegment('major')}
                onMouseLeave={() => setHoveredSegment(null)}
                onFocus={() => setHoveredSegment('major')}
                onBlur={() => setHoveredSegment(null)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                  hoveredSegment === 'major'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-blue-600" aria-hidden="true" />
                Major h_f: {majorPct.toFixed(0)}%
              </button>
              <button
                type="button"
                onMouseEnter={() => setHoveredSegment('minor')}
                onMouseLeave={() => setHoveredSegment(null)}
                onFocus={() => setHoveredSegment('minor')}
                onBlur={() => setHoveredSegment(null)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                  hoveredSegment === 'minor'
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                Minor h_m: {minorPct.toFixed(0)}%
              </button>
              <button
                type="button"
                onMouseEnter={() => setHoveredSegment('elevation')}
                onMouseLeave={() => setHoveredSegment(null)}
                onFocus={() => setHoveredSegment('elevation')}
                onBlur={() => setHoveredSegment(null)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                  hoveredSegment === 'elevation'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Static Δz: {elevPct.toFixed(0)}%
              </button>
            </div>
          </div>
        )}
      </div>
    </InstrumentCanvasFrame>
  );
}
