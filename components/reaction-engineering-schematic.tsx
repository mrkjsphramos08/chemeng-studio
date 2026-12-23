'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import {
  ReactionEngineeringInputs,
  ReactionEngineeringResults,
} from '@/lib/reaction-engineering';
import { formatReactionMobileLabels } from '@/lib/schematic-formatting';
import { LabModelScopeDisclosure, MathInline } from '@/components/lab-shared';
import {
  FlowStreamPath,
  InstrumentCanvasFrame,
} from '@/components/lab-shared/viz';

interface ReactionSchematicProps {
  inputs: ReactionEngineeringInputs;
  results: ReactionEngineeringResults;
  /** Linked axial position fraction (0..1) along PFR tube */
  activeAxialFrac?: number | null;
  onAxialProbeChange?: (frac: number | null) => void;
  /** Interactive Batch kinetics scrubber props */
  batchCursorTime_s?: number;
  batchMaxTime_s?: number;
  isBatchPlaying?: boolean;
  batchSpeed?: 1 | 2 | 4;
  onToggleBatchPlay?: () => void;
  onReplayBatch?: () => void;
  onScrubBatchTime?: (time_s: number) => void;
  onBatchSpeedChange?: (speed: 1 | 2 | 4) => void;
}

/**
 * Deterministic RGB interpolation from Reactant A (sky blue #0284C7)
 * to Product B (emerald #10B981) strictly bound to conversion X in [0, 1].
 */
function interpolateConversionHex(conversion: number): string {
  const x = Math.min(1, Math.max(0, conversion));
  const r = Math.round(2 + (16 - 2) * x);
  const g = Math.round(132 + (185 - 132) * x);
  const b = Math.round(199 + (129 - 199) * x);
  return `rgb(${r}, ${g}, ${b})`;
}

function interpolateConversionSoftFill(conversion: number): string {
  const x = Math.min(1, Math.max(0, conversion));
  // Soft translucent tint readable on both Light and Dark SVG canvases
  const r = Math.round(2 + (16 - 2) * x);
  const g = Math.round(132 + (185 - 132) * x);
  const b = Math.round(199 + (129 - 199) * x);
  return `rgba(${r}, ${g}, ${b}, 0.24)`;
}

export function ReactionEngineeringSchematic({
  inputs,
  results,
  activeAxialFrac = null,
  onAxialProbeChange,
  batchCursorTime_s,
  batchMaxTime_s = 120,
  isBatchPlaying = false,
  batchSpeed = 1,
  onToggleBatchPlay,
  onReplayBatch,
  onScrubBatchTime,
  onBatchSpeedChange,
}: ReactionSchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const active = results.activeReactor;
  const isValid = results.isValid;
  const reactorType = inputs.reactorType;
  const labels = formatReactionMobileLabels(inputs, results);

  // Batch cursor state (defaults to configured batchTime_s)
  const displayBatchTime =
    reactorType === 'batch' && batchCursorTime_s !== undefined
      ? batchCursorTime_s
      : inputs.batchTime_s;
  const batchDa = inputs.rateConstant_per_s * displayBatchTime;
  const displayBatchConversion = isValid
    ? Math.min(1, Math.max(0, 1 - Math.exp(-batchDa)))
    : 0;
  const displayBatchCA = isValid
    ? inputs.initialConcentration_mol_m3 * Math.exp(-batchDa)
    : 0;
  const displayBatchRate = isValid ? inputs.rateConstant_per_s * displayBatchCA : 0;

  const conversionFraction =
    reactorType === 'batch'
      ? displayBatchConversion
      : isValid
        ? Math.min(1, Math.max(0, active.conversion))
        : 0;

  const vesselFill = interpolateConversionSoftFill(conversionFraction);
  const vesselStroke = interpolateConversionHex(conversionFraction);

  // Physics-derived flow speed normalization from q (0.002 .. 0.1 m³/s)
  const flowSpeedNorm = isValid
    ? Math.min(1, Math.max(0.12, (inputs.volumetricFlowRate_m3_s - 0.002) / 0.098))
    : 0;

  // Agitator rotation period (GPU transform rotate) — CSTR scaled gently to flow intensity; Batch steady mixing
  const agitatorDurationSec =
    reactorType === 'cstr'
      ? Number((3.4 - flowSpeedNorm * 1.9).toFixed(2))
      : 2.6;

  // Multi-stop PFR axial gradient strictly computed from solver's exponential profile X(f*V) = 1 - exp(-Da*f)
  const pfrGradientStops = useMemo(() => {
    const da = isValid ? active.damkohlerNumber : 0;
    const fractions = [0, 0.2, 0.4, 0.6, 0.8, 1];
    return fractions.map((f) => {
      const xLocal = 1 - Math.exp(-da * f);
      return {
        offset: `${Math.round(f * 100)}%`,
        color: interpolateConversionHex(xLocal),
      };
    });
  }, [isValid, active.damkohlerNumber]);

  // Live PFR probe computation
  const probedPfrState = useMemo(() => {
    if (reactorType !== 'pfr' || !isValid || activeAxialFrac === null) return null;
    const f = Math.min(1, Math.max(0, activeAxialFrac));
    const vPos = inputs.reactorVolume_m3 * f;
    const daLocal =
      inputs.volumetricFlowRate_m3_s > 0
        ? inputs.rateConstant_per_s * (vPos / inputs.volumetricFlowRate_m3_s)
        : 0;
    const xLocal = 1 - Math.exp(-daLocal);
    const caLocal = inputs.initialConcentration_mol_m3 * Math.exp(-daLocal);
    return {
      frac: f,
      volume_m3: vPos,
      conversion_pct: xLocal * 100,
      ca: caLocal,
      xSvg: 208 + f * 362,
    };
  }, [
    reactorType,
    isValid,
    activeAxialFrac,
    inputs.reactorVolume_m3,
    inputs.volumetricFlowRate_m3_s,
    inputs.rateConstant_per_s,
    inputs.initialConcentration_mol_m3,
  ]);

  const titleByReactor =
    reactorType === 'batch'
      ? 'Closed Isothermal Batch Reactor Schematic'
      : reactorType === 'cstr'
        ? 'Ideal Continuous Stirred-Tank Reactor (CSTR) Schematic'
        : 'Ideal Plug Flow Reactor (PFR) Schematic';

  const subtitleByReactor =
    reactorType === 'batch'
      ? 'Closed agitated vessel · Scrub time t to watch uniform CA(t) decay into product B'
      : reactorType === 'cstr'
        ? 'Steady continuous feed & effluent · Instantaneous backmixing · Uniform interior CA = CA,out'
        : 'Steady tubular flow · Hover along tube to probe axial CA(V) & X(V) synced with plot';

  const statusTone = !isValid
    ? 'critical'
    : active.conversion_pct >= inputs.targetConversion_pct - 1e-6
      ? 'nominal'
      : 'warning';

  const statusLabel = !isValid
    ? 'Check Inputs'
    : `X = ${reactorType === 'batch' ? `${(displayBatchConversion * 100).toFixed(1)}%` : labels.conversionLabel} · Da = ${labels.damkohlerLabel}`;

  const handlePfrPointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!onAxialProbeChange || !isValid) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onAxialProbeChange(frac);
  };

  // Batch interactive playback transport bar
  const batchControls =
    reactorType === 'batch' && isValid && onScrubBatchTime ? (
      <div
        className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-md px-2 py-1"
        data-testid="batch-time-transport"
      >
        <button
          type="button"
          onClick={onToggleBatchPlay}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded transition-colors cursor-pointer"
          aria-label={isBatchPlaying ? 'Pause batch kinetics playback' : 'Play batch kinetics playback'}
          data-testid="batch-play-toggle"
        >
          {isBatchPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isBatchPlaying ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          onClick={onReplayBatch}
          className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded transition-colors cursor-pointer"
          title="Replay from t = 0 s"
          aria-label="Replay batch reaction from t = 0"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
        {onBatchSpeedChange && (
          <div className="inline-flex items-center rounded border border-slate-300 dark:border-slate-600 overflow-hidden text-[10px] font-mono">
            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onBatchSpeedChange(spd)}
                className={`px-1.5 py-0.5 cursor-pointer transition-colors ${
                  batchSpeed === spd
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white font-semibold'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        )}
        <input
          type="range"
          min={0}
          max={Math.max(batchMaxTime_s, 1)}
          step={0.5}
          value={Math.min(displayBatchTime, Math.max(batchMaxTime_s, 1))}
          onChange={(e) => onScrubBatchTime(parseFloat(e.target.value))}
          aria-label="Scrub batch reaction time"
          data-testid="batch-time-scrubber"
          className="w-24 sm:w-28 h-1.5 accent-emerald-600 cursor-pointer"
        />
        <span className="text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums min-w-[54px] text-right">
          t={displayBatchTime.toFixed(1)}s
        </span>
      </div>
    ) : undefined;

  return (
    <InstrumentCanvasFrame
      title={titleByReactor}
      subtitle={subtitleByReactor}
      statusLabel={statusLabel}
      statusTone={statusTone}
      controls={batchControls}
      exportFilename={`entrolume-reaction-${reactorType}-schematic`}
      testId="reaction-engineering-schematic-frame"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0284C7]" aria-hidden="true" />
              Reactant A (X = 0%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" aria-hidden="true" />
              Product B (X = 100%)
            </span>
          </div>
          <span>
            {labels.characteristicTimeLabel} · k = {inputs.rateConstant_per_s.toFixed(4)} s⁻¹
          </span>
        </div>
      }
    >
      {/* Scope Clarification (Progressive Disclosure) */}
      <div className="mb-3">
        <LabModelScopeDisclosure
          badge="Ideal Isothermal Model"
          summary="Constant-density first-order $A \to B$ ($-r_A = k C_A$)."
          id="rxn-model-scope"
        >
          <strong className="text-slate-800 dark:text-slate-200">Reaction Model Scope:</strong> Isothermal,
          constant-density, single-phase irreversible first-order reaction{' '}
          <MathInline latex="A \to B" /> with{' '}
          <MathInline latex="-r_A = k C_A" />.{' '}
          {reactorType === 'batch' ? (
            <>
              Reported batch time <MathInline latex="t" /> represents active reaction duration only
              (excluding filling, emptying, cleaning, and turnaround).
            </>
          ) : reactorType === 'cstr' ? (
            <>
              Perfect mixing assumes vessel interior concentration everywhere equals outlet{' '}
              <MathInline latex="C_A" /> (no axial concentration profile).
            </>
          ) : (
            <>
              Ideal plug flow assumes flat radial velocity and zero axial dispersion across volume{' '}
              <MathInline latex="V" />.
            </>
          )}
        </LabModelScopeDisclosure>
      </div>

      {/* Mobile Reactor-Specific Schematic (< 640px) */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-3"
        data-testid="reaction-engineering-mobile-schematic"
        data-reactor-type={reactorType}
        role="region"
        aria-label={`${titleByReactor}: ${labels.modeTag}, conversion X = ${labels.conversionLabel}, ${labels.characteristicTimeLabel}, Damkohler number Da = ${labels.damkohlerLabel}.`}
      >
        <svg
          viewBox="0 0 320 134"
          className="w-full h-auto select-none"
          role="img"
          aria-label={titleByReactor}
        >
          <defs>
            <linearGradient id="pfrAxialGradMobile" x1="0%" y1="0%" x2="100%" y2="0%">
              {pfrGradientStops.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} stopOpacity="0.92" />
              ))}
            </linearGradient>
            <marker
              id="rxnFlowArrowMobile"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-pipe-stroke)" />
            </marker>
          </defs>

          <rect x="0" y="0" width="320" height="134" rx="8" fill="var(--svg-bg)" stroke="var(--svg-card-border)" strokeWidth="1" />

          {reactorType === 'batch' && (
            <>
              <rect x="108" y="24" width="104" height="88" rx="12" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2" />
              <rect
                x="111"
                y="48"
                width="98"
                height="61"
                rx="9"
                fill={vesselFill}
                stroke={vesselStroke}
                strokeWidth="1.4"
              />
              <rect x="142" y="15" width="36" height="9" rx="3" fill="var(--svg-pipe-stroke)" />
              <line x1="160" y1="15" x2="160" y2="92" stroke="var(--svg-text-muted)" strokeWidth="2.2" />
              <rect x="138" y="86" width="44" height="6" rx="2.5" fill="var(--svg-pipe-stroke)" />
              <rect x="144" y="68" width="32" height="5" rx="2" fill="var(--svg-text-muted)" />
              <text x="160" y="39" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--svg-text-primary)">
                CLOSED BATCH
              </text>
              <text x="160" y="61" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fontWeight="700" fill="var(--svg-text-primary)">
                t = {displayBatchTime.toFixed(1)} s
              </text>
              <text x="54" y="54" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="var(--svg-text-secondary)">
                NO FLOW
              </text>
              <text x="54" y="68" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#10B981">
                q = 0 m³/s
              </text>
              <text x="54" y="82" textAnchor="middle" fontSize="8" fill="var(--svg-text-muted)">
                Closed Charge
              </text>
              <text x="266" y="54" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="var(--svg-text-secondary)">
                REACTION A → B
              </text>
              <text x="266" y="70" textAnchor="middle" fontSize="10.5" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X = {(displayBatchConversion * 100).toFixed(1)}%
              </text>
              <text x="266" y="84" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="var(--svg-text-secondary)">
                Da = {batchDa.toFixed(2)}
              </text>
              <text x="160" y="125" textAnchor="middle" fontSize="8.2" fill="var(--svg-text-muted)">
                Uniform agitated batch · CA(t) = CA0·exp(−k·t)
              </text>
            </>
          )}

          {reactorType === 'cstr' && (
            <>
              <rect x="14" y="54" width="88" height="12" fill="rgba(2, 132, 199, 0.25)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.2" />
              <FlowStreamPath d="M 20 60 L 94 60" stroke="#0284C7" strokeWidth={2.5} flowSpeedNorm={flowSpeedNorm} />
              <text x="54" y="46" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0284C7">
                FEED CA0, q
              </text>
              <rect x="102" y="24" width="116" height="86" rx="10" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2" />
              <rect x="105" y="44" width="110" height="63" rx="7" fill={vesselFill} stroke={vesselStroke} strokeWidth="1.4" />
              <rect x="144" y="15" width="32" height="9" rx="3" fill="var(--svg-pipe-stroke)" />
              <line x1="160" y1="15" x2="160" y2="92" stroke="var(--svg-text-muted)" strokeWidth="2.2" />
              <rect x="136" y="86" width="48" height="6" rx="2.5" fill="var(--svg-pipe-stroke)" />
              <text x="160" y="38" textAnchor="middle" fontSize="8.2" fontWeight="700" fill="var(--svg-text-primary)">
                IDEAL CSTR
              </text>
              <text x="160" y="58" textAnchor="middle" fontSize="8" fontFamily="monospace" fontWeight="700" fill="var(--svg-text-primary)">
                CA = CA,out
              </text>
              <rect x="218" y="82" width="88" height="12" fill={vesselFill} stroke="var(--svg-pipe-stroke)" strokeWidth="1.2" />
              <FlowStreamPath d="M 224 88 L 300 88" stroke={vesselStroke} strokeWidth={2.5} flowSpeedNorm={flowSpeedNorm} />
              <text x="266" y="74" textAnchor="middle" fontSize="8" fontWeight="700" fill="#10B981">
                EFFLUENT
              </text>
              <text x="266" y="106" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X = {labels.conversionLabel}
              </text>
              <text x="160" y="125" textAnchor="middle" fontSize="8.2" fontFamily="monospace" fill="var(--svg-text-secondary)">
                V = {inputs.reactorVolume_m3.toFixed(2)} m³ · {labels.characteristicTimeLabel} · Instant Backmixing
              </text>
            </>
          )}

          {reactorType === 'pfr' && (
            <>
              <rect x="12" y="61" width="54" height="12" fill="rgba(2, 132, 199, 0.25)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.2" />
              <FlowStreamPath d="M 16 67 L 60 67" stroke="#0284C7" strokeWidth={2.2} flowSpeedNorm={flowSpeedNorm} />
              <text x="38" y="53" textAnchor="middle" fontSize="7.6" fontWeight="700" fill="#0284C7">
                INLET (V=0)
              </text>
              <rect x="66" y="42" width="188" height="50" rx="8" fill="url(#pfrAxialGradMobile)" stroke="var(--svg-pipe-stroke)" strokeWidth="2" />
              <FlowStreamPath d="M 74 67 L 246 67" stroke="#FFFFFF" strokeWidth={2.4} flowSpeedNorm={flowSpeedNorm} opacity={0.9} />
              <text x="160" y="33" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--svg-text-primary)">
                PLUG FLOW TUBE · CA0 → CA(V) AXIAL DECAY
              </text>
              <rect x="254" y="61" width="54" height="12" fill={vesselFill} stroke="var(--svg-pipe-stroke)" strokeWidth="1.2" />
              <FlowStreamPath d="M 258 67 L 302 67" stroke={vesselStroke} strokeWidth={2.2} flowSpeedNorm={flowSpeedNorm} />
              <text x="282" y="53" textAnchor="middle" fontSize="8" fontWeight="700" fill="#10B981">
                OUTLET
              </text>
              <text x="282" y="86" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X={labels.conversionLabel}
              </text>
              <text x="160" y="114" textAnchor="middle" fontSize="8.2" fontFamily="monospace" fill="var(--svg-text-secondary)">
                V = {inputs.reactorVolume_m3.toFixed(2)} m³ · {labels.characteristicTimeLabel} · k = {inputs.rateConstant_per_s.toFixed(4)} s⁻¹
              </text>
              <text x="160" y="126" textAnchor="middle" fontSize="8" fill="var(--svg-text-muted)">
                Zero axial dispersion · CA(V) = CA0·exp(−k·V/q)
              </text>
            </>
          )}
        </svg>

        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {reactorType === 'batch'
                ? 'Initial Charge (t = 0 s)'
                : reactorType === 'cstr'
                  ? 'Continuous Feed Inlet'
                  : 'PFR Inlet (V = 0 m³)'}
            </div>
            <div className="mt-1 font-mono text-[11px] font-bold text-sky-700 dark:text-sky-400 tabular-nums">
              CA0 = {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
              {reactorType === 'batch'
                ? `V = ${inputs.reactorVolume_m3.toFixed(2)} m³ · q = 0`
                : `q = ${inputs.volumetricFlowRate_m3_s.toFixed(4)} m³/s · V = ${inputs.reactorVolume_m3.toFixed(2)} m³`}
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {reactorType === 'batch'
                ? `Batch State (t = ${displayBatchTime.toFixed(1)} s)`
                : reactorType === 'cstr'
                  ? 'Steady CSTR Effluent'
                  : `PFR Outlet (V = ${inputs.reactorVolume_m3.toFixed(2)} m³)`}
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              X = {reactorType === 'batch' ? `${(displayBatchConversion * 100).toFixed(2)}%` : labels.conversionLabel}
            </div>
            <div className="mt-0.5 font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              CA = {reactorType === 'batch' ? `${displayBatchCA.toFixed(2)} mol/m³` : labels.outletConcLabel}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="reaction-engineering-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Blueprint'
              : 'Inspect Detailed Desktop Blueprint (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full SVG Schematic (>= 640px, or expanded on mobile) */}
      <div
        id="reaction-engineering-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 w-full overflow-x-auto'
            : 'hidden sm:block w-full overflow-x-auto'
        }
        data-testid="reaction-engineering-schematic"
      >
        <svg
          viewBox="0 0 880 300"
          className="w-full h-auto min-w-[640px] select-none"
          role="img"
          aria-label={titleByReactor}
        >
          <defs>
            <pattern id="rxn-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--svg-grid)" strokeWidth="1" />
            </pattern>
            <linearGradient id="pfrAxialGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              {pfrGradientStops.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} stopOpacity="0.9" />
              ))}
            </linearGradient>
            <marker
              id="rxnFlowArrow"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-pipe-stroke)" />
            </marker>
          </defs>

          <rect x="0" y="0" width="880" height="300" fill="var(--svg-bg)" rx="8" />
          <rect x="0" y="0" width="880" height="300" fill="url(#rxn-grid)" rx="8" />

          {reactorType === 'batch' && (
            <>
              {/* Closed Batch Vessel */}
              <rect
                x="235"
                y="62"
                width="260"
                height="190"
                rx="18"
                fill="var(--svg-card-bg)"
                stroke="var(--svg-pipe-stroke)"
                strokeWidth="2.5"
              />
              {/* Liquid Volume Fill strictly interpolated by live Batch X(t) */}
              <rect
                x="239"
                y="108"
                width="252"
                height="140"
                rx="14"
                fill={vesselFill}
                stroke={vesselStroke}
                strokeWidth="1.6"
              />
              {/* Top Closure Cap */}
              <rect x="325" y="46" width="80" height="16" rx="4" fill="var(--svg-pipe-stroke)" />
              {/* Impeller Shaft */}
              <line x1="365" y1="46" x2="365" y2="205" stroke="var(--svg-text-muted)" strokeWidth="3" />
              {/* GPU-composited rotating impeller hub */}
              <g
                className="viz-spin"
                style={{ '--viz-duration': `${agitatorDurationSec}s` } as React.CSSProperties}
              >
                <ellipse cx="365" cy="198" rx="46" ry="7" fill="none" stroke={vesselStroke} strokeWidth="2.5" strokeDasharray="16 8" />
                <circle cx="365" cy="198" r="7" fill="var(--svg-pipe-stroke)" />
                <line x1="323" y1="198" x2="407" y2="198" stroke="var(--svg-pipe-stroke)" strokeWidth="4.5" strokeLinecap="round" />
              </g>
              <rect x="332" y="156" width="66" height="7" rx="3" fill="var(--svg-text-muted)" />

              {/* Conversion Progress Bar inside Vessel Bottom */}
              <rect x="260" y="226" width="210" height="10" rx="5" fill="var(--svg-bg)" stroke="var(--svg-card-border)" strokeWidth="1" />
              <rect
                x="261"
                y="227"
                width={Math.max(2, 208 * displayBatchConversion)}
                height="8"
                rx="4"
                fill={vesselStroke}
              />

              {/* Left Initial Charge Box */}
              <rect
                x="28"
                y="88"
                width="172"
                height="112"
                rx="8"
                fill="var(--svg-card-bg)"
                stroke="var(--svg-card-border)"
                strokeWidth="1.5"
              />
              <text x="44" y="112" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                INITIAL CHARGE (t = 0 s)
              </text>
              <text x="44" y="136" fontSize="12" fontFamily="monospace" fontWeight="700" fill="#0284C7">
                CA0 = {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
              </text>
              <text x="44" y="156" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                V = {inputs.reactorVolume_m3.toFixed(2)} m³
              </text>
              <text x="44" y="175" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                k = {inputs.rateConstant_per_s.toFixed(4)} s⁻¹
              </text>
              <text x="44" y="191" fontSize="10" fill="var(--svg-text-muted)">
                Closed vessel (q = 0)
              </text>

              {/* Vessel Interior Labels */}
              <text x="365" y="86" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--svg-text-primary)">
                BATCH VESSEL · A → B
              </text>
              <text x="365" y="134" textAnchor="middle" fontSize="12" fontFamily="monospace" fontWeight="700" fill="var(--svg-text-primary)">
                t = {displayBatchTime.toFixed(1)} s {Math.abs(displayBatchTime - inputs.batchTime_s) > 0.2 ? `(set: ${inputs.batchTime_s.toFixed(0)}s)` : ''}
              </text>

              {/* Right State Readout Box */}
              <rect
                x="536"
                y="72"
                width="312"
                height="168"
                rx="8"
                fill="var(--svg-card-bg)"
                stroke="var(--svg-pipe-stroke)"
                strokeWidth="1.6"
              />
              <text x="554" y="96" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                BATCH STATE AT t = {displayBatchTime.toFixed(1)} s
              </text>
              <text x="554" y="122" fontSize="14" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X(t) = {isValid ? `${(displayBatchConversion * 100).toFixed(2)} %` : '—'}
              </text>
              <text x="554" y="146" fontSize="12" fontFamily="monospace" fontWeight="600" fill="var(--svg-text-primary)">
                CA(t) = {isValid ? `${displayBatchCA.toFixed(2)} mol/m³` : '—'}
              </text>
              <text x="554" y="168" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                −rA(t) = {isValid ? `${displayBatchRate.toFixed(3)} mol/(m³·s)` : '—'}
              </text>
              <text x="554" y="190" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                Moles Conv. ={' '}
                {isValid
                  ? `${(inputs.reactorVolume_m3 * (inputs.initialConcentration_mol_m3 - displayBatchCA)).toFixed(1)} mol`
                  : '—'}
              </text>
              <text x="554" y="214" fontSize="10" fill="var(--svg-text-muted)">
                Excludes filling, emptying &amp; cleaning turnaround
              </text>
            </>
          )}

          {reactorType === 'cstr' && (
            <>
              {/* Feed Pipe */}
              <rect x="44" y="132" width="210" height="16" fill="rgba(2, 132, 199, 0.22)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.5" />
              <FlowStreamPath d="M 52 140 L 246 140" stroke="#0284C7" strokeWidth={3} flowSpeedNorm={flowSpeedNorm} />
              <line x1="210" y1="140" x2="232" y2="140" stroke="var(--svg-pipe-stroke)" strokeWidth="2" markerEnd="url(#rxnFlowArrow)" />

              {/* Feed Callout */}
              <rect x="32" y="56" width="196" height="62" rx="6" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.5" />
              <text x="44" y="76" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                CONTINUOUS FEED INLET
              </text>
              <text x="44" y="95" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#0284C7">
                CA0 = {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
              </text>
              <text x="44" y="110" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                q = {inputs.volumetricFlowRate_m3_s.toFixed(4)} m³/s
              </text>

              {/* CSTR Tank */}
              <rect x="254" y="62" width="250" height="190" rx="14" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2.5" />
              {/* Uniform Mixed Liquid strictly interpolated from solver outlet X */}
              <rect x="258" y="100" width="242" height="148" rx="10" fill={vesselFill} stroke={vesselStroke} strokeWidth="1.6" />
              {/* Agitator */}
              <rect x="348" y="46" width="62" height="16" rx="4" fill="var(--svg-pipe-stroke)" />
              <line x1="379" y1="46" x2="379" y2="205" stroke="var(--svg-text-muted)" strokeWidth="3" />
              {/* GPU-composited rotating CSTR impeller */}
              <g
                className="viz-spin"
                style={{ '--viz-duration': `${agitatorDurationSec}s` } as React.CSSProperties}
              >
                <circle cx="379" cy="198" r="28" fill="none" stroke={vesselStroke} strokeWidth="2" strokeDasharray="10 8" opacity="0.85" />
                <line x1="335" y1="198" x2="423" y2="198" stroke="var(--svg-pipe-stroke)" strokeWidth="5" strokeLinecap="round" />
                <line x1="379" y1="176" x2="379" y2="220" stroke="var(--svg-pipe-stroke)" strokeWidth="4" strokeLinecap="round" />
                <circle cx="379" cy="198" r="6" fill={vesselStroke} />
              </g>
              <rect x="342" y="154" width="74" height="7" rx="3" fill="var(--svg-text-muted)" />

              <text x="379" y="84" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--svg-text-primary)">
                IDEAL CSTR (UNIFORM MIXING)
              </text>
              <text x="379" y="122" textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="var(--svg-text-primary)">
                V = {inputs.reactorVolume_m3.toFixed(2)} m³ · τ = {isValid ? `${active.characteristicTime_s.toFixed(1)} s` : '—'}
              </text>
              <text x="379" y="140" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="var(--svg-text-secondary)">
                Uniform CA = CA,out everywhere
              </text>

              {/* Outlet Pipe */}
              <rect x="504" y="186" width="126" height="16" fill={vesselFill} stroke="var(--svg-pipe-stroke)" strokeWidth="1.5" />
              <FlowStreamPath d="M 510 194 L 622 194" stroke={vesselStroke} strokeWidth={3} flowSpeedNorm={flowSpeedNorm} />
              <line x1="590" y1="194" x2="614" y2="194" stroke="var(--svg-pipe-stroke)" strokeWidth="2" markerEnd="url(#rxnFlowArrow)" />

              {/* Outlet Readout Box */}
              <rect x="630" y="72" width="224" height="168" rx="8" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.6" />
              <text x="646" y="96" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                STEADY CSTR EFFLUENT
              </text>
              <text x="646" y="122" fontSize="14" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X = {isValid ? `${active.conversion_pct.toFixed(2)} %` : '—'}
              </text>
              <text x="646" y="146" fontSize="12" fontFamily="monospace" fontWeight="600" fill="var(--svg-text-primary)">
                CA = {isValid ? `${active.outletConcentration_mol_m3.toFixed(2)} mol/m³` : '—'}
              </text>
              <text x="646" y="168" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                −rA = {isValid ? `${active.reactionRate_mol_m3_s.toFixed(3)} mol/(m³·s)` : '—'}
              </text>
              <text x="646" y="190" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                ΔFA = {isValid && active.molarFlowConverted_mol_s !== null ? `${active.molarFlowConverted_mol_s.toFixed(2)} mol/s` : '—'}
              </text>
              <text x="646" y="214" fontSize="10" fill="var(--svg-text-muted)">
                Operating at outlet rate −rA(CA,out)
              </text>
            </>
          )}

          {reactorType === 'pfr' && (
            <>
              {/* Feed Pipe */}
              <rect x="28" y="142" width="180" height="16" fill="rgba(2, 132, 199, 0.22)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.5" />
              <FlowStreamPath d="M 36 150 L 200 150" stroke="#0284C7" strokeWidth={3} flowSpeedNorm={flowSpeedNorm} />
              <line x1="170" y1="150" x2="192" y2="150" stroke="var(--svg-pipe-stroke)" strokeWidth="2" markerEnd="url(#rxnFlowArrow)" />

              {/* Feed Callout */}
              <rect x="24" y="54" width="170" height="70" rx="6" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.5" />
              <text x="36" y="74" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                PFR INLET (V = 0 m³)
              </text>
              <text x="36" y="94" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#0284C7">
                CA0 = {inputs.initialConcentration_mol_m3.toFixed(1)} mol/m³
              </text>
              <text x="36" y="112" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                q = {inputs.volumetricFlowRate_m3_s.toFixed(4)} m³/s
              </text>

              {/* Tubular PFR Body with Physics-Derived Exponential Axial Gradient */}
              <rect x="208" y="102" width="362" height="96" rx="12" fill="url(#pfrAxialGrad)" stroke="var(--svg-pipe-stroke)" strokeWidth="2.5" />
              {/* Plug-Flow Velocity Fronts */}
              {[286, 389, 492].map((xPos) => (
                <line
                  key={xPos}
                  x1={xPos}
                  y1="106"
                  x2={xPos}
                  y2="194"
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              ))}
              {/* Three Parallel Animated Plug-Flow Streams */}
              <FlowStreamPath d="M 220 126 L 558 126" stroke="#FFFFFF" strokeWidth={2.2} flowSpeedNorm={flowSpeedNorm} opacity={0.78} />
              <FlowStreamPath d="M 220 150 L 558 150" stroke="#FFFFFF" strokeWidth={3} flowSpeedNorm={flowSpeedNorm} opacity={0.92} />
              <FlowStreamPath d="M 220 174 L 558 174" stroke="#FFFFFF" strokeWidth={2.2} flowSpeedNorm={flowSpeedNorm} opacity={0.78} />

              {/* Interactive Linked Axial Probe Crosshair */}
              {probedPfrState && (
                <g pointerEvents="none">
                  <line
                    x1={probedPfrState.xSvg}
                    y1="96"
                    x2={probedPfrState.xSvg}
                    y2="206"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={probedPfrState.xSvg}
                    cy="150"
                    r="5.5"
                    fill="#F59E0B"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <rect
                    x={Math.min(Math.max(probedPfrState.xSvg - 86, 204), 400)}
                    y="28"
                    width="172"
                    height="40"
                    rx="6"
                    fill="var(--svg-card-bg)"
                    stroke="#F59E0B"
                    strokeWidth="1.5"
                  />
                  <text
                    x={Math.min(Math.max(probedPfrState.xSvg, 290), 486)}
                    y="45"
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="700"
                    fill="var(--svg-text-primary)"
                  >
                    V = {probedPfrState.volume_m3.toFixed(2)} m³ · X = {probedPfrState.conversion_pct.toFixed(1)}%
                  </text>
                  <text
                    x={Math.min(Math.max(probedPfrState.xSvg, 290), 486)}
                    y="60"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fill="var(--svg-text-secondary)"
                  >
                    CA(V) = {probedPfrState.ca.toFixed(1)} mol/m³
                  </text>
                </g>
              )}

              {/* Transparent Pointer Hit Area over PFR Tube for Bidirectional Probing */}
              <rect
                x="208"
                y="102"
                width="362"
                height="96"
                rx="12"
                fill="transparent"
                className="cursor-crosshair"
                onPointerMove={handlePfrPointerMove}
                onPointerLeave={() => onAxialProbeChange?.(null)}
              />

              {/* Tube Title & Volume Axis Callout */}
              <text x="389" y="84" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--svg-text-primary)">
                IDEAL PLUG FLOW REACTOR (CA0 → CA(V) AXIAL GRADIENT)
              </text>
              <rect x="249" y="214" width="280" height="48" rx="6" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.3" />
              <text x="389" y="234" textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="var(--svg-text-primary)">
                V = {inputs.reactorVolume_m3.toFixed(2)} m³ · τ = {isValid ? `${active.characteristicTime_s.toFixed(1)} s` : '—'}
              </text>
              <text x="389" y="251" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#10B981">
                CA(V) = CA0·exp(−k·V/q) · Hover tube to probe
              </text>

              {/* Outlet Pipe */}
              <rect x="570" y="142" width="62" height="16" fill={vesselFill} stroke="var(--svg-pipe-stroke)" strokeWidth="1.5" />
              <FlowStreamPath d="M 574 150 L 626 150" stroke={vesselStroke} strokeWidth={3} flowSpeedNorm={flowSpeedNorm} />
              <line x1="600" y1="150" x2="622" y2="150" stroke="var(--svg-pipe-stroke)" strokeWidth="2" markerEnd="url(#rxnFlowArrow)" />

              {/* Outlet Readout Box */}
              <rect x="632" y="64" width="222" height="168" rx="8" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.6" />
              <text x="648" y="88" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
                PFR OUTLET (V = {inputs.reactorVolume_m3.toFixed(2)} m³)
              </text>
              <text x="648" y="114" fontSize="14" fontFamily="monospace" fontWeight="700" fill="#10B981">
                X = {isValid ? `${active.conversion_pct.toFixed(2)} %` : '—'}
              </text>
              <text x="648" y="138" fontSize="12" fontFamily="monospace" fontWeight="600" fill="var(--svg-text-primary)">
                CA,out = {isValid ? `${active.outletConcentration_mol_m3.toFixed(2)} mol/m³` : '—'}
              </text>
              <text x="648" y="160" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                −rA,out = {isValid ? `${active.reactionRate_mol_m3_s.toFixed(3)} mol/(m³·s)` : '—'}
              </text>
              <text x="648" y="182" fontSize="11" fontFamily="monospace" fill="var(--svg-text-secondary)">
                ΔFA = {isValid && active.molarFlowConverted_mol_s !== null ? `${active.molarFlowConverted_mol_s.toFixed(2)} mol/s` : '—'}
              </text>
              <text x="648" y="206" fontSize="10" fill="var(--svg-text-muted)">
                Continuous axial conversion profile
              </text>
            </>
          )}
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}
