'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { DistillationInputs, DistillationResults } from '@/lib/distillation';
import { formatDistillationMobileLabels } from '@/lib/schematic-formatting';
import {
  FlowStreamPath,
  InstrumentCanvasFrame,
  LabModelScopeDisclosure,
  MathInline,
} from '@/components/lab-shared';

interface DistillationSchematicProps {
  inputs: DistillationInputs;
  results: DistillationResults;
  /** Bidirectional hovered stage number linked with McCabe-Thiele diagram */
  activeStageNumber?: number | null;
  onHoverStage?: (stageNum: number | null) => void;
}

export function DistillationSchematic({
  inputs,
  results,
  activeStageNumber = null,
  onHoverStage,
}: DistillationSchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const { isValid, materialBalance, internalFlows, operatingLines, minimumReflux, stageCalculation } =
    results;
  const labels = formatDistillationMobileLabels(inputs, results);

  const F = inputs.feedFlow_kmol_h;
  const zF = inputs.feedComposition_zF;
  const xD = inputs.distillateComposition_xD;
  const xB = inputs.bottomsComposition_xB;
  const R = inputs.refluxRatio_R;
  const alpha = inputs.relativeVolatility_alpha;
  const q = inputs.feedQuality_q;

  const D = isValid ? materialBalance.distillateFlow_kmol_h : 0;
  const B = isValid ? materialBalance.bottomsFlow_kmol_h : 0;
  const L = isValid ? internalFlows.rectifyingLiquid_L_kmol_h : 0;
  const V = isValid ? internalFlows.rectifyingVapor_V_kmol_h : 0;
  const Lbar = isValid ? internalFlows.strippingLiquid_Lbar_kmol_h : 0;
  const Vbar = isValid ? internalFlows.strippingVapor_Vbar_kmol_h : 0;

  const totalStages = stageCalculation.totalTheoreticalStages;
  const columnTrays = stageCalculation.columnTheoreticalTrays;
  const fracStages = stageCalculation.fractionalTheoreticalStages;
  const feedStage = stageCalculation.feedStageNumber;
  const rMin = minimumReflux.minimumRefluxRatio_Rmin;

  // Physics-scaled stream speeds (0..1) from internal molar flow rates relative to feed F
  const refFlow = Math.max(F * 2.5, 50);
  const vaporSpeedNorm = isValid && V > 0 ? Math.max(0.18, Math.min(1, V / refFlow)) : 0;
  const liquidSpeedNorm = isValid && L > 0 ? Math.max(0.15, Math.min(1, L / refFlow)) : 0;
  const boilupSpeedNorm = isValid && Vbar > 0 ? Math.max(0.18, Math.min(1, Vbar / refFlow)) : 0;
  const feedSpeedNorm = isValid && F > 0 ? Math.max(0.2, Math.min(1, F / 250)) : 0;

  // Dynamic tray layout inside the column shell (y = 98..304)
  const rectCount = Math.max(1, Math.min(6, stageCalculation.rectifyingStageCount ?? 3));
  const stripTrayCount = Math.max(
    1,
    Math.min(6, Math.max(1, (stageCalculation.strippingStageCount ?? 3) - 1))
  );
  const feedY = 198;

  const rectTrays = Array.from({ length: rectCount }, (_, i) => {
    const frac = (i + 1) / (rectCount + 1);
    const y = 96 + frac * (feedY - 14 - 96);
    const stageNum =
      feedStage !== null && rectCount > 0
        ? Math.max(1, Math.round(1 + (i / Math.max(1, rectCount - 1)) * Math.max(0, feedStage - 2)))
        : i + 1;
    return { y, stageNum };
  });

  const stripTrays = Array.from({ length: stripTrayCount }, (_, i) => {
    const frac = (i + 1) / (stripTrayCount + 1);
    const y = feedY + 18 + frac * (306 - (feedY + 18));
    const startStg = (feedStage ?? rectCount + 1) + 1;
    const endStg = Math.max(startStg, (totalStages ?? startStg + stripTrayCount) - 1);
    const stageNum =
      stripTrayCount === 1
        ? startStg
        : Math.round(startStg + (i / (stripTrayCount - 1)) * (endStg - startStg));
    return { y, stageNum };
  });

  const isReboilerHighlighted =
    activeStageNumber !== null && totalStages !== null && activeStageNumber === totalStages;

  return (
    <InstrumentCanvasFrame
      title="Binary Fractional Distillation Column Schematic"
      subtitle="Continuous rectifying & stripping sections · Total condenser (0 eq. stages) · Partial reboiler (1 eq. stage). Hover trays to highlight stages on McCabe–Thiele."
      statusLabel={
        stageCalculation.converged && totalStages !== null
          ? `N = ${totalStages} stages · NF = ${feedStage}`
          : labels.isPinched
          ? 'Pinched (R ≤ Rmin)'
          : 'Unconverged'
      }
      statusTone={
        !isValid || labels.isPinched
          ? 'critical'
          : !stageCalculation.converged
          ? 'warning'
          : 'nominal'
      }
      exportFilename="entrolume-distillation-column-schematic"
      testId="distillation-schematic"
      footer={
        <>
          <span>
            α = {alpha.toFixed(2)} · R = {R.toFixed(2)} (Rmin = {rMin !== null ? rMin.toFixed(3) : '—'})
          </span>
          <span>
            D = {D.toFixed(1)} · B = {B.toFixed(1)} · V = {V.toFixed(1)} kmol/h
          </span>
        </>
      }
    >
      {/* Scope Banner (Progressive Disclosure) */}
      <LabModelScopeDisclosure
        badge="Ideal Binary CMO Model"
        summary={`Constant molar overflow & constant relative volatility ($\\alpha = ${alpha.toFixed(2)}$).`}
        id="dist-model-scope"
      >
        <strong className="text-slate-900 dark:text-slate-100">Column Model Scope:</strong>{' '}
        Hypothetical binary mixture (Light Component <MathInline latex="A" />, Heavy Component{' '}
        <MathInline latex="B" />) under Constant Molar Overflow (CMO) and constant relative
        volatility <MathInline latex={`\\alpha = ${alpha.toFixed(2)}`} />. Stage temperatures,
        column pressures, and tray hydraulics are not modeled in this McCabe–Thiele solver.
      </LabModelScopeDisclosure>

      {/* Mobile Compact Vertical Column Schematic (< 640px) */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/70 p-3 space-y-3"
        data-testid="distillation-mobile-schematic"
        role="region"
        aria-label={`Binary distillation column mobile schematic: Feed F = ${F.toFixed(1)} kmol/h at zF = ${zF.toFixed(3)}, Distillate D = ${D.toFixed(2)} kmol/h at xD = ${xD.toFixed(3)}, Bottoms B = ${B.toFixed(2)} kmol/h at xB = ${xB.toFixed(3)}, ${labels.stageHeadline}.`}
      >
        <svg
          viewBox="0 0 320 264"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Vertical distillation column schematic showing feed entry, rectifying and stripping sections, total condenser with reflux and distillate, and partial reboiler with boilup and bottoms"
        >
          <defs>
            <linearGradient id="columnGradientMobile" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.18" />
            </linearGradient>
          </defs>

          <rect
            x="0"
            y="0"
            width="320"
            height="264"
            rx="8"
            fill="var(--svg-surface)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1"
          />

          {/* FEED STREAM ENTRY */}
          <rect
            x="8"
            y="102"
            width="76"
            height="58"
            rx="6"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.2"
          />
          <text x="14" y="116" fontSize="8" fontWeight="700" fill="var(--svg-text)">
            FEED (F)
          </text>
          <text x="14" y="129" fontSize="8.2" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="#14B8A6">
            {F.toFixed(1)} kmol/h
          </text>
          <text x="14" y="142" fontSize="8" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            zF = {zF.toFixed(3)}
          </text>
          <text x="14" y="153" fontSize="7.6" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            q = {q.toFixed(2)}
          </text>
          <FlowStreamPath d="M 84 132 L 108 132" stroke="#14B8A6" strokeWidth={2.2} flowSpeedNorm={feedSpeedNorm} dashArray="5 6" />

          {/* COLUMN SHELL */}
          <rect
            x="110"
            y="26"
            width="86"
            height="214"
            rx="18"
            fill="url(#columnGradientMobile)"
            stroke="var(--svg-stroke)"
            strokeWidth="2"
          />

          <text x="153" y="45" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--svg-text)">
            RECTIFYING
          </text>
          <text x="153" y="56" textAnchor="middle" fontSize="7.2" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            L={L.toFixed(0)} · V={V.toFixed(0)}
          </text>
          <line x1="118" y1="70" x2="188" y2="70" stroke="var(--svg-text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1="118" y1="92" x2="188" y2="92" stroke="var(--svg-text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />

          {/* Rising vapor stream inside mobile column */}
          <FlowStreamPath d="M 136 226 L 136 42" stroke="#38BDF8" strokeWidth={1.6} flowSpeedNorm={vaporSpeedNorm} dashArray="5 8" opacity={0.8} />
          <FlowStreamPath d="M 170 50 L 170 226" stroke="#6366F1" strokeWidth={1.6} flowSpeedNorm={liquidSpeedNorm} dashArray="5 8" opacity={0.75} />

          {/* Feed Stage Plate */}
          <rect x="113" y="121" width="80" height="20" rx="4" fill="#6366F1" fillOpacity="0.2" stroke="#6366F1" strokeWidth="1.2" />
          <text x="153" y="134" textAnchor="middle" fontSize="7.5" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
            {feedStage !== null ? `FEED NF = ${feedStage}` : 'FEED ZONE'}
          </text>

          <line x1="118" y1="162" x2="188" y2="162" stroke="var(--svg-text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1="118" y1="184" x2="188" y2="184" stroke="var(--svg-text-muted)" strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="153" y="206" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--svg-text)">
            STRIPPING
          </text>
          <text x="153" y="218" textAnchor="middle" fontSize="7.2" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            L̄={Lbar.toFixed(0)} · V̄={Vbar.toFixed(0)}
          </text>

          {/* Overhead Vapor & Condenser */}
          <FlowStreamPath d="M 153 26 L 153 12 L 260 12 L 260 28" stroke="#0EA5E9" strokeWidth={2} flowSpeedNorm={vaporSpeedNorm} dashArray="6 7" />
          <text x="208" y="9" textAnchor="middle" fontSize="7.2" fontFamily="var(--font-mono), monospace" fill="#0EA5E9">
            Vapor V = {V.toFixed(1)}
          </text>

          <rect x="220" y="30" width="84" height="36" rx="6" fill="#0EA5E9" fillOpacity="0.14" stroke="#0EA5E9" strokeWidth="1.5" />
          <text x="262" y="45" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--svg-text)">
            CONDENSER
          </text>
          <text x="262" y="57" textAnchor="middle" fontSize="7" fontFamily="var(--font-mono), monospace" fill="#0EA5E9">
            Total · 0 Stages
          </text>

          <FlowStreamPath d="M 220 48 L 198 48" stroke="#6366F1" strokeWidth={2} flowSpeedNorm={liquidSpeedNorm} dashArray="5 6" />
          <FlowStreamPath d="M 262 66 L 262 82" stroke="#14B8A6" strokeWidth={2} flowSpeedNorm={liquidSpeedNorm} dashArray="4 5" />

          <rect x="212" y="84" width="100" height="38" rx="6" fill="var(--svg-callout-bg)" stroke="#14B8A6" strokeWidth="1.3" />
          <text x="262" y="96" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="var(--svg-text)">
            DISTILLATE (D)
          </text>
          <text x="262" y="107" textAnchor="middle" fontSize="8" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="#14B8A6">
            D={D.toFixed(1)} · xD={xD.toFixed(3)}
          </text>
          <text x="262" y="117" textAnchor="middle" fontSize="7" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            L/D = {R.toFixed(2)}
          </text>

          {/* Reboiler & Bottoms */}
          <FlowStreamPath d="M 196 222 L 218 222" stroke="var(--svg-text-muted)" strokeWidth={2} flowSpeedNorm={liquidSpeedNorm} dashArray="5 6" />
          <rect x="220" y="202" width="84" height="38" rx="6" fill="#F59E0B" fillOpacity="0.16" stroke="#D97706" strokeWidth="1.5" />
          <text x="262" y="217" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--svg-text)">
            REBOILER
          </text>
          <text x="262" y="229" textAnchor="middle" fontSize="7" fontFamily="var(--font-mono), monospace" fill="#D97706">
            Partial · Stage N
          </text>

          <FlowStreamPath d="M 262 202 L 262 188 L 198 188" stroke="#F59E0B" strokeWidth={2} flowSpeedNorm={boilupSpeedNorm} dashArray="5 6" />
          <text x="234" y="183" textAnchor="middle" fontSize="7.2" fontFamily="var(--font-mono), monospace" fill="#D97706">
            Boilup V̄ = {Vbar.toFixed(1)}
          </text>

          <rect x="212" y="138" width="100" height="36" rx="6" fill="var(--svg-callout-bg)" stroke="var(--svg-callout-border)" strokeWidth="1.3" />
          <text x="262" y="150" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="var(--svg-text)">
            BOTTOMS (B)
          </text>
          <text x="262" y="161" textAnchor="middle" fontSize="8" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
            B={B.toFixed(1)} · xB={xB.toFixed(3)}
          </text>
          <text x="262" y="170" textAnchor="middle" fontSize="7" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            V̄/B = {internalFlows.boilupRatio_Vb.toFixed(2)}
          </text>

          <text x="160" y="255" textAnchor="middle" fontSize="8" fontFamily="var(--font-mono), monospace" fontWeight="600" fill="var(--svg-text-muted)">
            {labels.stageHeadline}
          </text>
        </svg>

        {/* Mobile Toggle for Full Desktop Schematic */}
        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="distillation-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Blueprint'
              : 'Inspect Detailed Desktop Blueprint (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full SVG Process Flow Diagram */}
      <div
        id="distillation-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 w-full overflow-x-auto'
            : 'hidden sm:block w-full overflow-x-auto'
        }
      >
        <svg
          viewBox="0 0 820 412"
          className="w-full h-auto min-w-[640px] select-none"
          role="img"
          aria-label="Binary Distillation Column Schematic showing feed, dynamic rectifying and stripping trays, rising vapor and descending liquid flows, total condenser, reflux, distillate, partial reboiler, and bottoms"
        >
          <defs>
            <linearGradient id="columnGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.20" />
              <stop offset="48%" stopColor="#0EA5E9" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.18" />
            </linearGradient>
            <radialGradient id="condenserGlow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.04" />
            </radialGradient>
            <radialGradient id="reboilerGlow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.36" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.05" />
            </radialGradient>
          </defs>

          <rect
            x="2"
            y="2"
            width="816"
            height="408"
            fill="var(--svg-surface)"
            fillOpacity="0.6"
            stroke="var(--svg-callout-border)"
            strokeWidth="1"
            rx="10"
          />

          {/* ==================== FEED STREAM (LEFT) ==================== */}
          <rect
            x="20"
            y="144"
            width="196"
            height="108"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.4"
          />
          <rect x="20" y="152" width="3.5" height="92" rx="1.75" fill="#14B8A6" />
          <text x="34" y="164" fontSize="11" fontWeight="700" fill="var(--svg-text)">
            FEED STREAM (F)
          </text>
          <text x="34" y="182" fontSize="11" fontFamily="var(--font-mono), monospace" fill="#14B8A6" fontWeight="700">
            F = {F.toFixed(1)} kmol/h
          </text>
          <text x="34" y="198" fontSize="11" fontFamily="var(--font-mono), monospace" fill="var(--svg-text)">
            zF = {zF.toFixed(3)} mol/mol A
          </text>
          <text x="34" y="214" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            q = {q.toFixed(2)} ({q === 1 ? 'Sat. Liquid' : q === 0 ? 'Sat. Vapor' : 'Two-Phase'})
          </text>
          <text x="34" y="234" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            {feedStage !== null
              ? `Enters at Optimal Stage NF = ${feedStage}`
              : 'Feed stage unresolved (pinched)'}
          </text>

          {/* Feed Pipe into Column */}
          <line x1="216" y1="198" x2="300" y2="198" stroke="#14B8A6" strokeWidth="4" strokeOpacity="0.28" />
          <FlowStreamPath
            d="M 218 198 L 298 198"
            stroke="#14B8A6"
            strokeWidth={2.6}
            flowSpeedNorm={feedSpeedNorm}
            dashArray="8 8"
          />
          <text x="256" y="188" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="#14B8A6">
            Feed
          </text>

          {/* ==================== DISTILLATION COLUMN SHELL ==================== */}
          <rect
            x="302"
            y="46"
            width="138"
            height="312"
            rx="28"
            fill="url(#columnGradient)"
            stroke="var(--svg-stroke)"
            strokeWidth="2.4"
          />

          {/* Internal Countercurrent Vapor (Rising Left) & Liquid (Descending Right) Streams */}
          <FlowStreamPath
            d="M 332 344 L 332 62"
            stroke="#0EA5E9"
            strokeWidth={2.2}
            flowSpeedNorm={vaporSpeedNorm}
            dashArray="7 11"
            opacity={0.78}
          />
          <FlowStreamPath
            d="M 410 68 L 410 344"
            stroke="#6366F1"
            strokeWidth={2.2}
            flowSpeedNorm={liquidSpeedNorm}
            dashArray="7 11"
            opacity={0.75}
          />

          {/* Section Titles inside Column */}
          <text x="371" y="72" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--svg-text)">
            RECTIFYING SECTION
          </text>
          <text x="371" y="86" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            L={L.toFixed(0)} · V={V.toFixed(0)}
          </text>

          {/* Dynamic Interactive Rectifying Trays */}
          {rectTrays.map((tray, i) => {
            const isHighlighted = activeStageNumber === tray.stageNum;
            return (
              <g
                key={`rect-tray-${i}`}
                onMouseEnter={() => onHoverStage?.(tray.stageNum)}
                onMouseLeave={() => onHoverStage?.(null)}
                className="cursor-pointer"
              >
                {isHighlighted && (
                  <rect
                    x="308"
                    y={tray.y - 7}
                    width="126"
                    height="14"
                    rx="3"
                    fill="#6366F1"
                    fillOpacity="0.22"
                    stroke="#6366F1"
                    strokeWidth="1.2"
                  />
                )}
                <line
                  x1="314"
                  y1={tray.y}
                  x2="428"
                  y2={tray.y}
                  stroke={isHighlighted ? '#6366F1' : 'var(--svg-text-muted)'}
                  strokeWidth={isHighlighted ? 2.4 : 1.5}
                  strokeDasharray={isHighlighted ? undefined : '6 4'}
                />
                <text
                  x="434"
                  y={tray.y + 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fontFamily="var(--font-mono), monospace"
                  fontWeight={isHighlighted ? '700' : '500'}
                  fill={isHighlighted ? '#6366F1' : 'var(--svg-text-muted)'}
                >
                  {tray.stageNum}
                </text>
              </g>
            );
          })}

          {/* Highlighted Interactive Feed Stage Plate */}
          <g
            onMouseEnter={() => feedStage !== null && onHoverStage?.(feedStage)}
            onMouseLeave={() => onHoverStage?.(null)}
            className="cursor-pointer"
          >
            <rect
              x="306"
              y="187"
              width="130"
              height="22"
              rx="4"
              fill={activeStageNumber === feedStage ? '#6366F1' : '#14B8A6'}
              fillOpacity={activeStageNumber === feedStage ? 0.34 : 0.18}
              stroke={activeStageNumber === feedStage ? '#6366F1' : '#14B8A6'}
              strokeWidth={activeStageNumber === feedStage ? 2 : 1.5}
            />
            <text
              x="371"
              y="202"
              textAnchor="middle"
              fontSize="10"
              fontFamily="var(--font-mono), monospace"
              fontWeight="700"
              fill="var(--svg-text)"
            >
              {feedStage !== null ? `FEED STAGE NF = ${feedStage}` : 'FEED ZONE'}
            </text>
          </g>

          {/* Dynamic Interactive Stripping Trays */}
          {stripTrays.map((tray, i) => {
            const isHighlighted = activeStageNumber === tray.stageNum;
            return (
              <g
                key={`strip-tray-${i}`}
                onMouseEnter={() => onHoverStage?.(tray.stageNum)}
                onMouseLeave={() => onHoverStage?.(null)}
                className="cursor-pointer"
              >
                {isHighlighted && (
                  <rect
                    x="308"
                    y={tray.y - 7}
                    width="126"
                    height="14"
                    rx="3"
                    fill="#F59E0B"
                    fillOpacity="0.22"
                    stroke="#F59E0B"
                    strokeWidth="1.2"
                  />
                )}
                <line
                  x1="314"
                  y1={tray.y}
                  x2="428"
                  y2={tray.y}
                  stroke={isHighlighted ? '#F59E0B' : 'var(--svg-text-muted)'}
                  strokeWidth={isHighlighted ? 2.4 : 1.5}
                  strokeDasharray={isHighlighted ? undefined : '6 4'}
                />
                <text
                  x="434"
                  y={tray.y + 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fontFamily="var(--font-mono), monospace"
                  fontWeight={isHighlighted ? '700' : '500'}
                  fill={isHighlighted ? '#D97706' : 'var(--svg-text-muted)'}
                >
                  {tray.stageNum}
                </text>
              </g>
            );
          })}

          <text x="371" y="324" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--svg-text)">
            STRIPPING SECTION
          </text>
          <text x="371" y="339" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            L̄={Lbar.toFixed(0)} · V̄={Vbar.toFixed(0)}
          </text>

          {/* Column Stage Summary Badge below Column */}
          <rect
            x="244"
            y="366"
            width="254"
            height="36"
            rx="7"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.2"
          />
          <text
            x="371"
            y="381"
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono), monospace"
            fontWeight="700"
            fill="var(--svg-text)"
          >
            {totalStages !== null && columnTrays !== null && fracStages !== null
              ? `Total Stages N = ${totalStages} (${columnTrays} Trays + 1 Reboiler)`
              : 'Theoretical Stages: Unresolved / Pinched'}
          </text>
          <text
            x="371"
            y="395"
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="var(--font-mono), monospace"
            fill="var(--lab-accent)"
          >
            {fracStages !== null
              ? `Exact Fractional Requirement = ${fracStages.toFixed(2)} stages`
              : rMin !== null
              ? `Minimum Reflux Rmin = ${rMin.toFixed(3)}`
              : 'Check composition bounds'}
          </text>

          {/* ==================== OVERHEAD VAPOR & TOTAL CONDENSER ==================== */}
          <path d="M 371 46 L 371 24 L 533 24 L 533 50" fill="none" stroke="#0EA5E9" strokeWidth="4" strokeOpacity="0.22" />
          <FlowStreamPath
            d="M 371 46 L 371 24 L 533 24 L 533 50"
            stroke="#0EA5E9"
            strokeWidth={2.5}
            flowSpeedNorm={vaporSpeedNorm}
            dashArray="8 8"
          />
          <text x="454" y="18" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono), monospace" fill="#0EA5E9" fontWeight="600">
            Overhead Vapor V = {V.toFixed(1)} kmol/h
          </text>

          {/* Total Condenser Unit with static radial cooling gradient */}
          <ellipse cx="533" cy="76" rx="56" ry="30" fill="url(#condenserGlow)" />
          <rect
            x="484"
            y="52"
            width="98"
            height="48"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="#0EA5E9"
            strokeWidth="2"
          />
          <text x="533" y="73" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-text)">
            TOTAL CONDENSER
          </text>
          <text x="533" y="88" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono), monospace" fill="#0EA5E9">
            0 Eq. Stages
          </text>

          {/* Reflux Stream returning to Column Top */}
          <line x1="484" y1="76" x2="442" y2="76" stroke="#6366F1" strokeWidth="4" strokeOpacity="0.22" />
          <FlowStreamPath
            d="M 484 76 L 442 76"
            stroke="#6366F1"
            strokeWidth={2.4}
            flowSpeedNorm={liquidSpeedNorm}
            dashArray="6 7"
          />
          <text x="463" y="68" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono), monospace" fill="#6366F1" fontWeight="700">
            L={L.toFixed(0)}
          </text>

          {/* Distillate Product Stream */}
          <FlowStreamPath
            d="M 582 76 L 614 76"
            stroke="#14B8A6"
            strokeWidth={2.4}
            flowSpeedNorm={liquidSpeedNorm}
            dashArray="6 6"
          />

          {/* Distillate Callout Card */}
          <rect
            x="616"
            y="34"
            width="186"
            height="104"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="#14B8A6"
            strokeWidth="1.6"
          />
          <text x="628" y="54" fontSize="10.5" fontWeight="700" fill="var(--svg-text)">
            DISTILLATE PRODUCT (D)
          </text>
          <text x="628" y="72" fontSize="12" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="#14B8A6">
            D = {D.toFixed(2)} kmol/h
          </text>
          <text x="628" y="89" fontSize="11" fontFamily="var(--font-mono), monospace" fontWeight="600" fill="var(--svg-text)">
            xD = {xD.toFixed(3)} mol/mol A
          </text>
          <text x="628" y="105" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            Reflux L/D = {R.toFixed(2)}
          </text>
          <text x="628" y="121" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            A Recovery: {materialBalance.lightRecoveryInDistillate_pct.toFixed(1)}%
          </text>

          {/* ==================== PARTIAL REBOILER & BOTTOMS ==================== */}
          <FlowStreamPath
            d="M 440 334 L 484 334"
            stroke="var(--svg-text-muted)"
            strokeWidth={2.4}
            flowSpeedNorm={liquidSpeedNorm}
            dashArray="6 7"
          />

          {/* Partial Reboiler Unit with static warm thermal gradient */}
          <g
            onMouseEnter={() => totalStages !== null && onHoverStage?.(totalStages)}
            onMouseLeave={() => onHoverStage?.(null)}
            className="cursor-pointer"
          >
            <ellipse cx="533" cy="328" rx="56" ry="30" fill="url(#reboilerGlow)" />
            <rect
              x="484"
              y="302"
              width="98"
              height="52"
              rx="8"
              fill="var(--svg-callout-bg)"
              stroke={isReboilerHighlighted ? '#6366F1' : '#D97706'}
              strokeWidth={isReboilerHighlighted ? 2.6 : 2}
            />
            <text x="533" y="323" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-text)">
              PARTIAL REBOILER
            </text>
            <text x="533" y="339" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono), monospace" fill="#D97706">
              Stage {totalStages ?? 'N'} (1 Eq. Stage)
            </text>
          </g>

          {/* Boilup Vapor Returning from Reboiler */}
          <path d="M 533 302 L 533 276 L 442 276" fill="none" stroke="#F59E0B" strokeWidth="4" strokeOpacity="0.22" />
          <FlowStreamPath
            d="M 533 302 L 533 276 L 442 276"
            stroke="#F59E0B"
            strokeWidth={2.4}
            flowSpeedNorm={boilupSpeedNorm}
            dashArray="6 7"
          />
          <text x="488" y="269" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono), monospace" fill="#D97706" fontWeight="700">
            Boilup V̄ = {Vbar.toFixed(1)}
          </text>

          {/* Bottoms Product Stream */}
          <FlowStreamPath
            d="M 582 328 L 614 328"
            stroke="var(--svg-text-muted)"
            strokeWidth={2.4}
            flowSpeedNorm={liquidSpeedNorm}
            dashArray="6 6"
          />

          {/* Bottoms Callout Card */}
          <rect
            x="616"
            y="278"
            width="186"
            height="104"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.6"
          />
          <text x="628" y="298" fontSize="10.5" fontWeight="700" fill="var(--svg-text)">
            BOTTOMS PRODUCT (B)
          </text>
          <text x="628" y="316" fontSize="12" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
            B = {B.toFixed(2)} kmol/h
          </text>
          <text x="628" y="333" fontSize="11" fontFamily="var(--font-mono), monospace" fontWeight="600" fill="var(--svg-text)">
            xB = {xB.toFixed(3)} mol/mol A
          </text>
          <text x="628" y="349" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            Boilup V̄/B = {internalFlows.boilupRatio_Vb.toFixed(2)}
          </text>
          <text x="628" y="365" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            Heavy (1−xB) = {(1 - xB).toFixed(3)}
          </text>

          {/* Operating Envelope Summary Box */}
          <rect
            x="616"
            y="158"
            width="186"
            height="98"
            rx="8"
            fill="var(--svg-callout-bg)"
            stroke="var(--svg-callout-border)"
            strokeWidth="1.4"
          />
          <text x="628" y="177" fontSize="10" fontWeight="700" fill="var(--svg-text-muted)">
            OPERATING ENVELOPE
          </text>
          <text x="628" y="194" fontSize="11" fontFamily="var(--font-mono), monospace" fill="var(--svg-text)">
            Rmin = {rMin !== null ? rMin.toFixed(3) : '—'}
          </text>
          <text x="628" y="210" fontSize="11" fontFamily="var(--font-mono), monospace" fill="var(--lab-accent)" fontWeight="700">
            R / Rmin ={' '}
            {minimumReflux.operatingToMinRefluxRatio !== null
              ? `${minimumReflux.operatingToMinRefluxRatio.toFixed(2)}×`
              : '—'}
          </text>
          <text x="628" y="226" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            Fenske Nmin ={' '}
            {minimumReflux.fenskeMinimumStages_Nmin !== null
              ? minimumReflux.fenskeMinimumStages_Nmin.toFixed(2)
              : '—'}
          </text>
          <text x="628" y="242" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            Int: ({operatingLines.intersection_x.toFixed(3)}, {operatingLines.intersection_y.toFixed(3)})
          </text>
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}
