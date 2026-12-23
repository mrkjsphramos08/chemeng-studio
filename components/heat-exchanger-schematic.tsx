'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { HeatExchangerInputs, HeatExchangerResults } from '@/lib/heat-exchanger';
import { formatHeatExchangerMobileLabels } from '@/lib/schematic-formatting';
import {
  FlowStreamPath,
  InstrumentCanvasFrame,
  LabModelScopeDisclosure,
  MathInline,
  ThermalGradientDef,
} from '@/components/lab-shared';

interface SchematicProps {
  inputs: HeatExchangerInputs;
  results: HeatExchangerResults;
  probePos?: number | null;
  onProbeChange?: (pos: number | null) => void;
}

function interpolateProfile(results: HeatExchangerResults, normPos: number) {
  const pts = results.axialProfile;
  if (!pts || pts.length === 0) return null;
  const clamped = Math.max(0, Math.min(1, normPos));
  const scaled = clamped * (pts.length - 1);
  const lo = Math.floor(scaled);
  const hi = Math.min(pts.length - 1, lo + 1);
  const frac = scaled - lo;
  const p0 = pts[lo];
  const p1 = pts[hi];
  const Th = p0.Th + (p1.Th - p0.Th) * frac;
  const Tc = p0.Tc + (p1.Tc - p0.Tc) * frac;
  return {
    pos: clamped,
    Th,
    Tc,
    dT: Th - Tc,
  };
}

export function HeatExchangerSchematic({
  inputs,
  results,
  probePos = null,
  onProbeChange,
}: SchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const labels = formatHeatExchangerMobileLabels(inputs, results);
  const isTemperatureCross = labels.isTemperatureCross;

  const hotSpeedNorm = Math.max(0.08, Math.min(1, inputs.mh / 8.0));
  const coldSpeedNorm = Math.max(0.08, Math.min(1, inputs.mc / 8.0));

  const hotTemps = useMemo(
    () =>
      results.isValid && results.axialProfile.length > 0
        ? results.axialProfile.map((p) => p.Th)
        : [inputs.Th_in, inputs.Th_in],
    [results, inputs.Th_in]
  );

  const coldTemps = useMemo(
    () =>
      results.isValid && results.axialProfile.length > 0
        ? results.axialProfile.map((p) => p.Tc)
        : [inputs.Tc_in, inputs.Tc_in],
    [results, inputs.Tc_in]
  );

  const minTemp = Math.min(inputs.Tc_in, inputs.Th_in);
  const maxTemp = Math.max(inputs.Tc_in, inputs.Th_in);

  const pinchEnd: 'hot' | 'cold' | null = results.isValid
    ? results.approachTempHotEnd <= results.approachTempColdEnd
      ? 'hot'
      : 'cold'
    : null;
  const minApproach = results.isValid
    ? Math.min(results.approachTempHotEnd, results.approachTempColdEnd)
    : 0;

  const probeData = useMemo(() => {
    if (probePos === null || !results.isValid) return null;
    return interpolateProfile(results, probePos);
  }, [probePos, results]);

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onProbeChange || !results.isValid) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * 860;
    if (svgX >= 220 && svgX <= 640) {
      onProbeChange(Number(((svgX - 220) / 420).toFixed(2)));
    } else {
      onProbeChange(null);
    }
  };

  return (
    <InstrumentCanvasFrame
      title="Ideal Countercurrent Heat Exchanger Schematic"
      subtitle="Hover along the exchanger axis to inspect local $T_h(x)$, $T_c(x)$, and $\Delta T(x)$ synced with the axial profile"
      statusLabel={
        !results.isValid
          ? 'Invalid Inputs'
          : isTemperatureCross
          ? 'Temperature Cross Active'
          : `ΔTmin = ${minApproach.toFixed(1)} °C`
      }
      statusTone={
        !results.isValid
          ? 'critical'
          : isTemperatureCross
          ? 'nominal'
          : minApproach < 8
          ? 'warning'
          : 'nominal'
      }
      exportFilename="entrolume-heat-exchanger"
      testId="heat-exchanger-schematic-frame"
      footer={
        <>
          <span>UA = {labels.uaLabel}</span>
          <span>LMTD = {labels.lmtdLabel}</span>
          <span>
            Pinch: {pinchEnd === 'hot' ? 'Hot End (x/L=0)' : 'Cold End (x/L=1)'} ·{' '}
            {minApproach.toFixed(1)} °C
          </span>
        </>
      }
    >
      {/* Idealized Flow Scope Clarification */}
      <LabModelScopeDisclosure
        badge="Idealized 1D Model"
        summary="Pure countercurrent flow (no multi-pass $F_T$ correction)."
        id="hx-model-scope"
      >
        <strong className="text-slate-900 dark:text-slate-100">Model Idealization Note:</strong> This
        conceptual tubular diagram illustrates{' '}
        <strong className="text-slate-900 dark:text-slate-100">
          ideal 1D pure countercurrent flow
        </strong>{' '}
        (concentric double-pipe or single-pass countercurrent unit). Real multi-pass shell-and-tube
        exchangers require LMTD correction factors{' '}
        <span className="whitespace-nowrap">(<MathInline latex="F_T" />)</span>.
      </LabModelScopeDisclosure>

      {/* Mobile Countercurrent Schematic (< 640px) */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/70 p-3 space-y-3"
        data-testid="heat-exchanger-mobile-schematic"
        role="region"
        aria-label={`Countercurrent heat exchanger mobile schematic: Hot stream enters at ${labels.hotInLabel} and exits at ${labels.hotOutLabel}; cold stream enters countercurrently at ${labels.coldInLabel} and exits at ${labels.coldOutLabel}; heat duty Q = ${labels.dutyLabel}.`}
      >
        <svg
          viewBox="0 0 320 142"
          className="w-full h-auto select-none"
          role="img"
          aria-label="Countercurrent flow diagram showing hot stream flowing left to right, heat transferring downward, and cold stream flowing right to left"
        >
          <defs>
            <ThermalGradientDef
              id="hotStreamGradMobile"
              temperatures={hotTemps}
              minTemp={minTemp}
              maxTemp={maxTemp}
            />
            <ThermalGradientDef
              id="coldStreamGradMobile"
              temperatures={coldTemps}
              minTemp={minTemp}
              maxTemp={maxTemp}
            />
          </defs>

          <rect
            x="0"
            y="0"
            width="320"
            height="142"
            rx="8"
            fill="var(--svg-bg)"
            stroke="var(--svg-stroke)"
            strokeWidth="1"
          />

          <text x="12" y="15" textAnchor="start" fontSize="9" fontFamily="monospace" fill="var(--svg-text-muted)">
            x/L = 0 (Hot End)
          </text>
          <text x="308" y="15" textAnchor="end" fontSize="9" fontFamily="monospace" fill="var(--svg-text-muted)">
            x/L = 1 (Cold End)
          </text>

          {/* Hot Stream Channel (Left -> Right) */}
          <rect x="12" y="23" width="296" height="28" rx="6" fill="url(#hotStreamGradMobile)" stroke="var(--svg-stroke)" strokeWidth="1.5" />
          <FlowStreamPath
            d="M 22 37 L 298 37"
            stroke="#FFFFFF"
            strokeWidth={2}
            flowSpeedNorm={hotSpeedNorm}
            direction="forward"
            dashArray="8 16"
            opacity={0.75}
          />
          <text x="160" y="40.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FFFFFF">
            Hot Stream ({inputs.mh.toFixed(1)} kg/s) →
          </text>

          {/* Heat Transfer Flux Arrows & Duty Pill */}
          {[42, 82, 238, 278].map((xPos) => (
            <g key={xPos}>
              <line x1={xPos} y1="53" x2={xPos} y2="79" stroke="#EA580C" strokeWidth="1.6" />
              <polygon points={`${xPos - 3.5},77 ${xPos + 3.5},77 ${xPos},83`} fill="#EA580C" />
            </g>
          ))}
          <rect x="102" y="55" width="116" height="28" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="1" />
          <text x="160" y="66" textAnchor="middle" fontSize="7.8" fontWeight="600" fill="#CBD5E1">
            HEAT TRANSFER (Q)
          </text>
          <text x="160" y="78" textAnchor="middle" fontSize="10.5" fontFamily="monospace" fontWeight="700" fill="#5EEAD4">
            {labels.dutyLabel}
          </text>

          {/* Cold Stream Channel (Right -> Left) */}
          <rect x="12" y="87" width="296" height="28" rx="6" fill="url(#coldStreamGradMobile)" stroke="var(--svg-stroke)" strokeWidth="1.5" />
          <FlowStreamPath
            d="M 22 101 L 298 101"
            stroke="#FFFFFF"
            strokeWidth={2}
            flowSpeedNorm={coldSpeedNorm}
            direction="reverse"
            dashArray="8 16"
            opacity={0.75}
          />
          <text x="160" y="104.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FFFFFF">
            ← Cold Stream ({inputs.mc.toFixed(1)} kg/s)
          </text>

          <text x="160" y="131" textAnchor="middle" fontSize="9.2" fontFamily="monospace" fill="var(--svg-text-muted)">
            A = {inputs.A.toFixed(1)} m² · U = {inputs.U.toFixed(0)} W/(m²·K) · LMTD = {labels.lmtdLabel}
          </text>
        </svg>

        {isTemperatureCross && (
          <div className="rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-3 py-2 text-[11px] text-teal-950 dark:text-teal-200 leading-snug">
            <strong className="font-semibold">▲ Temperature Cross Active:</strong> Cold outlet ({labels.coldOutLabel}) exceeds hot outlet ({labels.hotOutLabel}) while local{' '}
            <span className="font-mono">Th(x) &gt; Tc(x)</span> everywhere.
          </div>
        )}

        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/90 dark:bg-rose-950/40 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-rose-950 dark:text-rose-200">
              Hot Inlet (Th,in) →
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-rose-800 dark:text-rose-300 tabular-nums">
              {labels.hotInLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-rose-900 dark:text-rose-300/90 tabular-nums">
              mh = {inputs.mh.toFixed(2)} kg/s
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/90 dark:bg-amber-950/40 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-amber-950 dark:text-amber-200">
              → Hot Outlet (Th,out)
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-amber-800 dark:text-amber-300 tabular-nums">
              {labels.hotOutLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-amber-900 dark:text-amber-300/90 tabular-nums">
              ΔTh = {labels.deltaThLabel}
            </div>
          </div>

          <div className="rounded-lg border border-teal-200 dark:border-teal-900 bg-teal-50/90 dark:bg-teal-950/40 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-teal-950 dark:text-teal-200">
              ← Cold Outlet (Tc,out)
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-teal-800 dark:text-teal-300 tabular-nums">
              {labels.coldOutLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-teal-900 dark:text-teal-300/90 tabular-nums">
              ΔT1 = {labels.approachHotLabel}
            </div>
          </div>

          <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50/90 dark:bg-sky-950/40 p-2.5 min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wide text-sky-950 dark:text-sky-200">
              Cold Inlet (Tc,in) ←
            </div>
            <div className="mt-0.5 font-mono text-base font-bold text-sky-800 dark:text-sky-300 tabular-nums">
              {labels.coldInLabel}
            </div>
            <div className="mt-1 font-mono text-[11px] text-sky-900 dark:text-sky-300/90 tabular-nums">
              mc = {inputs.mc.toFixed(2)} kg/s · ΔT2 = {labels.approachColdLabel}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="heat-exchanger-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Blueprint'
              : 'Inspect Detailed Desktop Blueprint (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full Interactive Engineering Schematic SVG */}
      <div
        id="heat-exchanger-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 w-full overflow-x-auto'
            : 'hidden sm:block w-full overflow-x-auto'
        }
        data-testid="heat-exchanger-schematic"
      >
        <svg
          viewBox="0 0 860 324"
          className={
            showDesktopOnMobile
              ? 'w-full h-auto min-w-[640px] sm:min-w-0 select-none cursor-crosshair'
              : 'w-full h-auto select-none cursor-crosshair'
          }
          role="img"
          aria-label="Ideal countercurrent heat exchanger process schematic showing hot stream entering left and exiting right, and cold stream entering bottom right and exiting top left"
          onMouseMove={handleSvgMouseMove}
          onMouseLeave={() => onProbeChange?.(null)}
        >
          <defs>
            <ThermalGradientDef
              id="hotStreamGrad"
              temperatures={hotTemps}
              minTemp={minTemp}
              maxTemp={maxTemp}
            />
            <ThermalGradientDef
              id="coldStreamGrad"
              temperatures={coldTemps}
              minTemp={minTemp}
              maxTemp={maxTemp}
            />

            <marker id="arrowHot" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
            </marker>
            <marker id="arrowWarm" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#EA580C" />
            </marker>
            <marker id="arrowCold" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284C7" />
            </marker>
            <marker id="arrowTeal" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0D9488" />
            </marker>
          </defs>

          {/* Subtle instrument frame plate */}
          <rect x="0" y="0" width="860" height="324" rx="10" fill="var(--svg-bg)" fillOpacity="0.55" />

          {/* Axial coordinate indicator top */}
          <line x1="220" y1="26" x2="640" y2="26" stroke="var(--svg-stroke)" strokeWidth="1" strokeDasharray="4 4" />
          <circle cx="220" cy="26" r="3" fill={pinchEnd === 'hot' ? '#F59E0B' : 'var(--svg-text-muted)'} />
          <circle cx="640" cy="26" r="3" fill={pinchEnd === 'cold' ? '#F59E0B' : 'var(--svg-text-muted)'} />
          <text x="220" y="15" textAnchor="start" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            x/L = 0 (Hot End){pinchEnd === 'hot' ? ' · ΔTmin' : ''}
          </text>
          <text x="430" y="15" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono), monospace" fontWeight="600" fill="var(--svg-text)">
            A = {inputs.A.toFixed(1)} m² · U = {inputs.U.toFixed(0)} W/(m²·K)
          </text>
          <text x="640" y="15" textAnchor="end" fontSize="10" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
            {pinchEnd === 'cold' ? 'ΔTmin · ' : ''}x/L = 1 (Cold End)
          </text>

          {/* Outer Annular / Jacket Body */}
          <rect
            x="220"
            y="88"
            width="420"
            height="144"
            rx="16"
            fill="var(--svg-surface)"
            stroke="var(--svg-stroke)"
            strokeWidth="2.4"
          />

          {/* Cold Annulus Live Thermal Wash (from solver Tc(x)) */}
          <rect
            x="224"
            y="92"
            width="412"
            height="136"
            rx="13"
            fill="url(#coldStreamGrad)"
            fillOpacity="0.22"
          />

          {/* Cold Fluid Inlet Nozzle (Bottom Right, x=605) */}
          <rect x="592" y="232" width="26" height="40" fill="var(--svg-surface)" stroke="var(--svg-stroke)" strokeWidth="2" />
          <FlowStreamPath
            d="M 605 288 L 605 236"
            stroke="#0284C7"
            strokeWidth={3}
            flowSpeedNorm={coldSpeedNorm}
            direction="forward"
            dashArray="7 9"
            markerEnd="url(#arrowCold)"
          />

          {/* Cold Fluid Outlet Nozzle (Top Left, x=255) */}
          <rect x="242" y="48" width="26" height="40" fill="var(--svg-surface)" stroke="var(--svg-stroke)" strokeWidth="2" />
          <FlowStreamPath
            d="M 255 86 L 255 34"
            stroke="#0D9488"
            strokeWidth={3}
            flowSpeedNorm={coldSpeedNorm}
            direction="forward"
            dashArray="7 9"
            markerEnd="url(#arrowTeal)"
          />

          {/* Physics-Driven Animated Countercurrent Cold Streams Inside Annulus */}
          <FlowStreamPath
            d="M 620 112 L 245 112"
            stroke="#0D9488"
            strokeWidth={2.4}
            flowSpeedNorm={coldSpeedNorm}
            direction="forward"
            dashArray="10 14"
            opacity={0.9}
            markerEnd="url(#arrowTeal)"
          />
          <FlowStreamPath
            d="M 620 208 L 245 208"
            stroke="#0284C7"
            strokeWidth={2.4}
            flowSpeedNorm={coldSpeedNorm}
            direction="forward"
            dashArray="10 14"
            opacity={0.9}
            markerEnd="url(#arrowCold)"
          />
          <text
            x="430"
            y="104"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--svg-text)"
          >
            ← Cold Stream Flow (Countercurrent Annulus · {inputs.mc.toFixed(1)} kg/s)
          </text>

          {/* Hot Stream Core Tube with Continuous Solver Thermal Gradient */}
          <rect
            x="170"
            y="142"
            width="520"
            height="36"
            rx="5"
            fill="url(#hotStreamGrad)"
            stroke="var(--svg-stroke)"
            strokeWidth="2"
          />

          {/* Physics-Driven Animated Hot Stream Flow */}
          <FlowStreamPath
            d="M 130 160 L 208 160"
            stroke="#DC2626"
            strokeWidth={3}
            flowSpeedNorm={hotSpeedNorm}
            direction="forward"
            dashArray="8 10"
            markerEnd="url(#arrowHot)"
          />
          <FlowStreamPath
            d="M 225 160 L 635 160"
            stroke="#FFFFFF"
            strokeWidth={2.4}
            flowSpeedNorm={hotSpeedNorm}
            direction="forward"
            dashArray="12 18"
            opacity={0.85}
          />
          <FlowStreamPath
            d="M 655 160 L 725 160"
            stroke="#EA580C"
            strokeWidth={3}
            flowSpeedNorm={hotSpeedNorm}
            direction="forward"
            dashArray="8 10"
            markerEnd="url(#arrowWarm)"
          />
          <text
            x="430"
            y="164"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#FFFFFF"
          >
            Hot Stream Flow ({inputs.mh.toFixed(1)} kg/s) →
          </text>

          {/* Vertical Heat Flux Indicators scaled by local ΔT(x)/ΔTmax */}
          {[0.14, 0.33, 0.5, 0.67, 0.86].map((frac) => {
            const xPos = 220 + frac * 420;
            const local = results.isValid ? interpolateProfile(results, frac) : null;
            const span = Math.max(1, inputs.Th_in - inputs.Tc_in);
            const relFlux = local ? Math.max(0.28, Math.min(1, local.dT / span)) : 0.6;
            return (
              <g key={frac} opacity={relFlux}>
                <line x1={xPos} y1="140" x2={xPos} y2="122" stroke="#F97316" strokeWidth={1.3 + relFlux * 0.9} />
                <polygon points={`${xPos - 3},124 ${xPos + 3},124 ${xPos},118`} fill="#F97316" />
                <line x1={xPos} y1="180" x2={xPos} y2="198" stroke="#F97316" strokeWidth={1.3 + relFlux * 0.9} />
                <polygon points={`${xPos - 3},196 ${xPos + 3},196 ${xPos},202`} fill="#F97316" />
              </g>
            );
          })}

          {/* Interactive Linked Axial Probe Crosshair */}
          {probeData && (
            <g data-testid="hx-schematic-probe">
              {(() => {
                const px = 220 + probeData.pos * 420;
                const boxX = px > 475 ? px - 142 : px + 10;
                return (
                  <>
                    <line
                      x1={px}
                      y1="30"
                      x2={px}
                      y2="236"
                      stroke="#F59E0B"
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                    <circle cx={px} cy="160" r="4.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
                    <circle cx={px} cy="112" r="4.5" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.5" />
                    <g transform={`translate(${boxX}, 34)`}>
                      <rect
                        width="132"
                        height="50"
                        rx="7"
                        fill="#0F172A"
                        fillOpacity="0.95"
                        stroke="#F59E0B"
                        strokeWidth="1.2"
                      />
                      <text x="8" y="15" fontSize="9.5" fontFamily="var(--font-mono), monospace" fill="#FCD34D" fontWeight="700">
                        x/L = {probeData.pos.toFixed(2)} · ΔT = {probeData.dT.toFixed(1)}°C
                      </text>
                      <text x="8" y="29" fontSize="9.5" fontFamily="var(--font-mono), monospace" fill="#FCA5A5">
                        Th(x) = {probeData.Th.toFixed(1)} °C
                      </text>
                      <text x="8" y="42" fontSize="9.5" fontFamily="var(--font-mono), monospace" fill="#5EEAD4">
                        Tc(x) = {probeData.Tc.toFixed(1)} °C
                      </text>
                    </g>
                  </>
                );
              })()}
            </g>
          )}

          {/* Central Heat Transfer Duty Readout Box */}
          <rect x="344" y="246" width="172" height="48" rx="8" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
          <text x="430" y="265" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#CBD5E1">
            HEAT TRANSFER RATE (Q)
          </text>
          <text x="430" y="284" textAnchor="middle" fontSize="15" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="#5EEAD4">
            {results.isValid ? `${results.Q_kW.toFixed(1)} kW` : 'Invalid Input'}
          </text>

          {/* 1. HOT INLET CALLOUT (LEFT) */}
          <g transform="translate(8, 114)" data-testid="hx-svg-hot-inlet-callout">
            <rect width="154" height="92" rx="8" fill="var(--svg-callout-bg)" stroke="#FB7185" strokeWidth="1.5" />
            <text x="10" y="20" fontSize="10.5" fontWeight="700" fill="#E11D48">
              HOT INLET (Th,in)
            </text>
            <text x="10" y="44" fontSize="19" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
              {inputs.Th_in.toFixed(1)} °C
            </text>
            <text x="10" y="64" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              mh = {inputs.mh.toFixed(2)} kg/s
            </text>
            <text x="10" y="80" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              Cp,h = {inputs.Cph_kJ.toFixed(2)} kJ/kg·K
            </text>
          </g>

          {/* 2. HOT OUTLET CALLOUT (RIGHT) */}
          <g transform="translate(698, 114)" data-testid="hx-svg-hot-outlet-callout">
            <rect width="150" height="92" rx="8" fill="var(--svg-callout-bg)" stroke="#F59E0B" strokeWidth="1.5" />
            <text x="12" y="20" fontSize="10.5" fontWeight="700" fill="#D97706">
              HOT OUTLET (Th,out)
            </text>
            <text x="12" y="44" fontSize="19" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
              {results.isValid ? `${results.Th_out.toFixed(1)} °C` : '—'}
            </text>
            <text x="12" y="64" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              ΔTh = −{results.isValid ? results.deltaTh.toFixed(1) : '0.0'} °C
            </text>
            <text x="12" y="80" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              Ch = {results.isValid ? results.Ch_kW_K.toFixed(2) : '0.00'} kW/K
            </text>
          </g>

          {/* 3. COLD OUTLET CALLOUT (TOP LEFT) */}
          <g transform="translate(14, 16)">
            <rect width="192" height="72" rx="8" fill="var(--svg-callout-bg)" stroke="#14B8A6" strokeWidth="1.5" />
            <text x="12" y="19" fontSize="10.5" fontWeight="700" fill="#0D9488">
              COLD OUTLET (Tc,out)
            </text>
            <text x="12" y="42" fontSize="17.5" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
              {results.isValid ? `${results.Tc_out.toFixed(1)} °C` : '—'}
            </text>
            <text x="108" y="41" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="#0D9488">
              (+{results.isValid ? results.deltaTc.toFixed(1) : '0.0'} °C)
            </text>
            <text x="12" y="60" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              Hot-End ΔT1 = {results.isValid ? `${results.approachTempHotEnd.toFixed(1)} °C` : '—'}
            </text>
          </g>

          {/* 4. COLD INLET CALLOUT (BOTTOM RIGHT) */}
          <g transform="translate(624, 224)" data-testid="hx-svg-cold-inlet-callout">
            <rect width="224" height="90" rx="8" fill="var(--svg-callout-bg)" stroke="#38BDF8" strokeWidth="1.5" />
            <text x="12" y="18" fontSize="10.5" fontWeight="700" fill="#0284C7">
              COLD INLET (Tc,in)
            </text>
            <text x="12" y="40" fontSize="17.5" fontFamily="var(--font-mono), monospace" fontWeight="700" fill="var(--svg-text)">
              {inputs.Tc_in.toFixed(1)} °C
            </text>
            <text x="100" y="39" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              mc = {inputs.mc.toFixed(2)} kg/s
            </text>
            <text x="12" y="59" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              Cc = {results.isValid ? results.Cc_kW_K.toFixed(2) : '0.00'} kW/K
            </text>
            <text x="12" y="76" fontSize="10.5" fontFamily="var(--font-mono), monospace" fill="var(--svg-text-muted)">
              Cold-End ΔT2 = {results.isValid ? `${results.approachTempColdEnd.toFixed(1)} °C` : '—'}
            </text>
          </g>
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}
