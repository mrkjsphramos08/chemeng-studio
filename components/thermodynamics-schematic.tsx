'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { PureFluidPVTResults, BinaryVLEResults } from '@/lib/thermodynamics';
import { MathInline } from '@/components/lab-shared/math';
import { InstrumentCanvasFrame } from '@/components/lab-shared/viz';
import {
  formatThermoPVTMobileLabels,
  formatThermoVLEMobileLabels,
} from '@/lib/schematic-formatting';

interface PureFluidPVTSchematicProps {
  results: PureFluidPVTResults;
}

export function PureFluidPVTSchematic({ results }: PureFluidPVTSchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const z = results.compressibilityFactor_Z;
  const labels = formatThermoPVTMobileLabels(results);

  // Normalize piston height strictly from solver compressibility Z = v_PR / v_ideal
  const idealFillRatio = 0.62;
  const prFillRatio = Math.max(
    0.18,
    Math.min(0.88, idealFillRatio * Math.min(1.42, Math.max(0.28, z)))
  );

  const idealPistonY = 175 - idealFillRatio * 115;
  const prPistonY = 175 - prFillRatio * 115;

  const mobileIdealPistonY = 114 - idealFillRatio * 68;
  const mobilePrPistonY = 114 - prFillRatio * 68;

  // Thermal motion period scaled strictly from reduced temperature T_r (faster at higher T_r)
  const thermalDurationSec = Number(
    Math.max(1.4, Math.min(4.2, 3.6 / Math.max(0.5, results.reducedTemperature_Tr))).toFixed(2)
  );

  const statusTone = results.isNearCritical
    ? 'warning'
    : results.rootDiagnosis.hasMultipleValidRoots
      ? 'warning'
      : Math.abs(results.volumeDeviationPercent) <= 5
        ? 'nominal'
        : 'neutral';

  return (
    <InstrumentCanvasFrame
      title={`Ideal Gas vs. Peng–Robinson Compression Cell (${results.fluid.name})`}
      subtitle={`T_r = ${results.reducedTemperature_Tr.toFixed(3)} · P_r = ${results.reducedPressure_Pr.toFixed(3)} · Piston displacement reflects v_PR / v_ideal = Z`}
      statusLabel={results.regime}
      statusTone={statusTone}
      exportFilename={`entrolume-thermo-pvt-${results.fluid.id.toLowerCase()}`}
      testId="thermo-pvt-schematic-frame"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            <MathInline latex={`T = ${results.temperature_K.toFixed(1)}\\,\\mathrm{K}`} /> ·{' '}
            <MathInline latex={`P = ${results.pressure_bar.toFixed(1)}\\,\\mathrm{bar}`} />
          </span>
          <span>
            <MathInline latex={`Z = ${results.compressibilityFactor_Z.toFixed(4)}`} /> ·{' '}
            <MathInline latex={`v/b = ${results.covolumeRatio_v_over_b.toFixed(2)}\\times`} />
          </span>
        </div>
      }
    >
      {/* Mobile Real-Gas Compression Cell Schematic (< 640px) */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-xs space-y-2.5"
        data-testid="thermo-pvt-mobile-schematic"
        role="region"
        aria-label={`Pure-fluid PVT mobile schematic for ${results.fluid.name} at ${results.temperature_K.toFixed(1)} K and ${results.pressure_bar.toFixed(1)} bar: Ideal molar volume ${labels.vIdealLabel}, Peng-Robinson molar volume ${labels.vPrLabel}, compressibility Z = ${labels.zLabel}, ${labels.rootsLabel}.`}
      >
        <svg
          viewBox="0 0 320 144"
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Conceptual piston comparison showing Ideal Gas Z = 1.000 (${labels.vIdealLabel}) versus Peng-Robinson EOS Z = ${labels.zLabel} (${labels.vPrLabel})`}
        >
          <defs>
            <linearGradient id="idealGasGradMobile" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id="prGasGradMobile" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d97706" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0.16" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="320" height="144" rx="8" fill="var(--svg-bg)" stroke="var(--svg-card-border)" strokeWidth="1" />

          {/* Left Cylinder: Ideal Gas */}
          <g>
            <text x="82" y="14" textAnchor="middle" fill="#0284c7" fontSize="9.5" fontWeight="700">
              IDEAL GAS (Z = 1.000)
            </text>
            <text x="82" y="25" textAnchor="middle" fill="var(--svg-text-muted)" fontSize="7.6">
              a = 0, b = 0 (Point Mass)
            </text>
            <rect x="34" y="34" width="96" height="80" rx="5" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="1.6" />
            <rect x="36" y={mobileIdealPistonY} width="92" height={Math.max(10, 114 - mobileIdealPistonY)} fill="url(#idealGasGradMobile)" />
            <rect x="36" y={mobileIdealPistonY - 7} width="92" height="7" rx="1.5" fill="var(--svg-text-muted)" stroke="var(--svg-pipe-stroke)" strokeWidth="0.8" />
            <rect x="78" y="28" width="8" height={Math.max(3, mobileIdealPistonY - 35)} fill="var(--svg-text-muted)" />
            <text x="82" y="131" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="9" fontWeight="700" fontFamily="monospace">
              v_id = {labels.vIdealLabel}
            </text>
          </g>

          <line x1="160" y1="10" x2="160" y2="134" stroke="var(--svg-card-border)" strokeWidth="1" strokeDasharray="3 3" />

          {/* Right Cylinder: Peng-Robinson */}
          <g>
            <text x="238" y="14" textAnchor="middle" fill="#d97706" fontSize="9.5" fontWeight="700">
              PR EOS (Z = {labels.zLabel})
            </text>
            <text x="238" y="25" textAnchor="middle" fill="var(--svg-text-muted)" fontSize="7.6">
              b = {results.b_cm3_mol.toFixed(1)} cm³/mol · aα
            </text>
            <rect x="190" y="34" width="96" height="80" rx="5" fill="var(--svg-card-bg)" stroke="#d97706" strokeWidth="1.8" />
            <rect x="192" y="107" width="92" height="7" fill="var(--svg-card-border)" opacity="0.8" />
            <rect x="192" y={mobilePrPistonY} width="92" height={Math.max(10, 114 - mobilePrPistonY)} fill="url(#prGasGradMobile)" />
            <rect x="192" y={mobilePrPistonY - 7} width="92" height="7" rx="1.5" fill="#d97706" stroke="#fde68a" strokeWidth="0.8" />
            <rect x="234" y="28" width="8" height={Math.max(3, mobilePrPistonY - 35)} fill="#f59e0b" />
            <text x="238" y="131" textAnchor="middle" fill="#d97706" fontSize="9" fontWeight="700" fontFamily="monospace">
              v_PR = {labels.vPrLabel}
            </text>
          </g>
        </svg>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-1.5 font-mono text-[11px]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Repulsive P_rep</span>
            <span className="font-bold text-sky-700 dark:text-sky-400">{labels.repulsiveBarLabel}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Attractive P_att</span>
            <span className="font-bold text-rose-700 dark:text-rose-400">{labels.attractiveBarLabel}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Vol. Deviation</span>
            <span className="font-bold text-amber-700 dark:text-amber-400">{labels.deviationLabel}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="thermo-pvt-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Cell'
              : 'Inspect Detailed Desktop Cell (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full Compression Cell SVG (>= 640px, or expanded on mobile) */}
      <div
        id="thermo-pvt-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 overflow-x-auto'
            : 'hidden sm:block overflow-x-auto'
        }
        data-testid="thermo-pvt-desktop-schematic"
      >
        <svg
          viewBox="0 0 760 235"
          className="h-auto w-full min-w-[580px] select-none"
          role="img"
          aria-label={`Comparison of Ideal Gas molar volume (${results.idealMolarVolume_L_mol.toFixed(3)} L/mol, Z = 1.000) and Peng-Robinson real fluid molar volume (${results.prMolarVolume_L_mol.toFixed(3)} L/mol, Z = ${results.compressibilityFactor_Z.toFixed(4)}) for ${results.fluid.name} at ${results.temperature_K.toFixed(1)} K and ${results.pressure_bar.toFixed(1)} bar.`}
        >
          <defs>
            <pattern id="pvt-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--svg-grid)" strokeWidth="1" />
            </pattern>
            <linearGradient id="idealGasGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="prGasGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d97706" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#b45309" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="760" height="235" rx="8" fill="var(--svg-bg)" />
          <rect x="0" y="0" width="760" height="235" rx="8" fill="url(#pvt-grid)" />

          {/* Left Cylinder: Ideal Gas Reference (Z = 1) */}
          <g transform="translate(32, 16)">
            <text x="110" y="14" textAnchor="middle" fill="#0284c7" fontSize="11.5" fontWeight="700">
              IDEAL GAS MODEL (Z = 1.0000)
            </text>
            <text x="110" y="29" textAnchor="middle" fill="var(--svg-text-muted)" fontSize="9.5">
              Point-mass molecules · Zero attraction (a = 0, b = 0)
            </text>

            <rect x="40" y="42" width="140" height="135" rx="6" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2" />
            <rect x="42" y={idealPistonY} width="136" height={Math.max(12, 175 - idealPistonY)} fill="url(#idealGasGrad)" />
            <rect x="42" y={idealPistonY - 10} width="136" height="10" rx="2" fill="var(--svg-text-muted)" stroke="var(--svg-pipe-stroke)" strokeWidth="1" />
            <rect x="105" y="34" width="10" height={Math.max(4, idealPistonY - 44)} fill="var(--svg-text-muted)" />

            {/* Subtle thermal motion particles (GPU transform via .viz-rise) */}
            {[
              [68, idealPistonY + 24, 0],
              [110, idealPistonY + 38, 0.5],
              [148, idealPistonY + 26, 1.1],
              [82, idealPistonY + 56, 0.3],
              [136, idealPistonY + 58, 0.9],
            ].map(([cx, cy, delay], i) => (
              <circle
                key={i}
                cx={cx}
                cy={Math.min(168, cy)}
                r="3.2"
                fill="#0284c7"
                opacity="0.85"
                className="viz-rise"
                style={
                  {
                    '--viz-duration': `${thermalDurationSec}s`,
                    animationDelay: `${delay}s`,
                  } as React.CSSProperties
                }
              />
            ))}

            <text x="110" y="196" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="11" fontWeight="700" fontFamily="monospace">
              v_ideal = {results.idealMolarVolume_L_mol.toFixed(3)} L/mol
            </text>
          </g>

          {/* Center State & Force Balance Diagnostic */}
          <g transform="translate(275, 34)">
            <rect x="0" y="4" width="210" height="164" rx="10" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.5" />
            <text x="105" y="23" textAnchor="middle" fill="#d97706" fontSize="9.5" fontWeight="700">
              MOLECULAR INTERACTION BALANCE
            </text>
            <text x="105" y="40" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.fluid.formula} @ {results.temperature_K.toFixed(1)} K, {results.pressure_bar.toFixed(1)} bar
            </text>

            <text x="14" y="64" fill="var(--svg-text-secondary)" fontSize="10" fontWeight="600">
              Repulsive P_rep:
            </text>
            <text x="196" y="64" textAnchor="end" fill="#0284c7" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {(results.repulsivePressureTerm_Pa / 1e5).toFixed(1)} bar
            </text>

            <text x="14" y="84" fill="var(--svg-text-secondary)" fontSize="10" fontWeight="600">
              Attractive P_att:
            </text>
            <text x="196" y="84" textAnchor="end" fill="#e11d48" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              -{(results.attractivePressureTerm_Pa / 1e5).toFixed(1)} bar
            </text>

            <line x1="14" y1="95" x2="196" y2="95" stroke="var(--svg-card-border)" strokeWidth="1" />

            <text x="14" y="113" fill="var(--svg-text-muted)" fontSize="10">
              Covolume (v / b):
            </text>
            <text x="196" y="113" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.covolumeRatio_v_over_b.toFixed(2)}×
            </text>

            <text x="14" y="133" fill="var(--svg-text-muted)" fontSize="10">
              Volume Deviation:
            </text>
            <text
              x="196"
              y="133"
              textAnchor="end"
              fill={results.volumeDeviationPercent < 0 ? '#0d9488' : '#d97706'}
              fontSize="10.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              {results.volumeDeviationPercent >= 0 ? '+' : ''}
              {results.volumeDeviationPercent.toFixed(2)}%
            </text>

            <text x="14" y="153" fill="var(--svg-text-muted)" fontSize="10">
              Cubic Z Roots:
            </text>
            <text
              x="196"
              y="153"
              textAnchor="end"
              fill={results.rootDiagnosis.hasMultipleValidRoots ? '#9333ea' : '#059669'}
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              {results.rootDiagnosis.hasMultipleValidRoots
                ? `3 roots (${results.activeRootPreference})`
                : '1 physical root'}
            </text>
          </g>

          {/* Right Cylinder: Peng-Robinson Real Fluid */}
          <g transform="translate(508, 16)">
            <text x="110" y="14" textAnchor="middle" fill="#d97706" fontSize="11.5" fontWeight="700">
              PENG–ROBINSON EOS (Z = {results.compressibilityFactor_Z.toFixed(4)})
            </text>
            <text x="110" y="29" textAnchor="middle" fill="var(--svg-text-muted)" fontSize="9.5">
              Finite covolume b = {results.b_cm3_mol.toFixed(1)} cm³/mol &amp; attraction aα
            </text>

            <rect x="40" y="42" width="140" height="135" rx="6" fill="var(--svg-card-bg)" stroke="#d97706" strokeWidth="2" />
            {/* Excluded covolume b band at bottom */}
            <rect x="42" y="165" width="136" height="10" fill="var(--svg-card-border)" opacity="0.75" />
            <rect x="42" y={prPistonY} width="136" height={Math.max(12, 175 - prPistonY)} fill="url(#prGasGrad)" />
            <rect x="42" y={prPistonY - 10} width="136" height="10" rx="2" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
            <rect x="105" y="34" width="10" height={Math.max(4, prPistonY - 44)} fill="#f59e0b" />

            {[
              [72, prPistonY + 22, 0.2],
              [112, prPistonY + 30, 0.8],
              [145, prPistonY + 23, 1.3],
              [86, prPistonY + 48, 0.5],
              [134, prPistonY + 50, 1.1],
            ].map(([cx, cy, delay], i) => (
              <g
                key={i}
                className="viz-rise"
                style={
                  {
                    '--viz-duration': `${thermalDurationSec}s`,
                    animationDelay: `${delay}s`,
                  } as React.CSSProperties
                }
              >
                <circle cx={cx} cy={Math.min(160, cy)} r="7.5" fill="none" stroke="#d97706" strokeOpacity="0.4" strokeDasharray="2 2" />
                <circle cx={cx} cy={Math.min(160, cy)} r="3.8" fill="#d97706" />
              </g>
            ))}

            <text x="110" y="196" textAnchor="middle" fill="#d97706" fontSize="11" fontWeight="700" fontFamily="monospace">
              v_PR = {results.prMolarVolume_L_mol.toFixed(3)} L/mol
            </text>
          </g>
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}

interface BinaryVLESchematicProps {
  results: BinaryVLEResults;
}

export function BinaryVLESchematic({ results }: BinaryVLESchematicProps) {
  const [showDesktopOnMobile, setShowDesktopOnMobile] = useState(false);
  const labels = formatThermoVLEMobileLabels(results);
  const isTwoPhase = labels.isTwoPhase;
  const isLiquidOnly = labels.isLiquidOnly;
  const isVaporOnly = labels.isVaporOnly;

  // Dynamic liquid meniscus height strictly driven by solver liquid fraction L/F = 1 - betaV
  const liquidFraction = Math.min(1, Math.max(0, 1 - results.vaporMoleFraction_betaV));
  // Desktop vessel interior spans y=28 to y=176 (height=148)
  const meniscusY = isLiquidOnly
    ? 36
    : isVaporOnly
      ? 170
      : Math.round(162 - liquidFraction * 118);

  const mobileMeniscusY = isLiquidOnly
    ? 28
    : isVaporOnly
      ? 116
      : Math.round(112 - liquidFraction * 78);

  const bubbleDurationSec = Number(
    Math.max(1.2, 3.2 - results.vaporMoleFraction_betaV * 1.8).toFixed(2)
  );

  const statusTone = isTwoPhase ? 'nominal' : 'neutral';

  return (
    <InstrumentCanvasFrame
      title="Isothermal Binary Flash Equilibrium Cell (Components A & B)"
      subtitle={`α_AB = ${results.relativeVolatility_alphaAB.toFixed(2)} · Dynamic liquid meniscus reflects lever-rule split L/F = ${(liquidFraction * 100).toFixed(1)}%`}
      statusLabel={results.phaseStateAtSystemPressure}
      statusTone={statusTone}
      exportFilename="entrolume-thermo-binary-vle-cell"
      testId="thermo-vle-schematic-frame"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            P_sys = {results.systemPressure_kPa.toFixed(1)} kPa · P_bub ={' '}
            {results.bubblePressure_kPa.toFixed(1)} kPa · P_dew ={' '}
            {results.dewPressureAtComposition_kPa.toFixed(1)} kPa
          </span>
          <span>
            V/F = {(results.vaporMoleFraction_betaV * 100).toFixed(1)}% · y_A* ={' '}
            {results.equilibriumVapor_yA.toFixed(3)}
          </span>
        </div>
      }
    >
      {/* Mobile Isothermal Binary VLE Equilibrium Cell (< 640px) */}
      <div
        className="sm:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-xs space-y-2.5"
        data-testid="thermo-vle-mobile-schematic"
        role="region"
        aria-label={`Binary VLE mobile equilibrium cell at ${results.systemPressure_kPa.toFixed(1)} kPa: ${labels.phaseFooterLabel}, liquid x_A = ${results.xA.toFixed(3)}, bubble vapor y_A = ${results.equilibriumVapor_yA.toFixed(3)}, bubble pressure ${results.bubblePressure_kPa.toFixed(1)} kPa, dew pressure ${results.dewPressureAtComposition_kPa.toFixed(1)} kPa.`}
      >
        <svg
          viewBox="0 0 320 144"
          className="w-full h-auto select-none"
          role="img"
          aria-label={`Isothermal binary VLE cell at ${results.systemPressure_kPa.toFixed(1)} kPa showing ${labels.vaporCellLabel} above ${labels.liquidCellLabel}`}
        >
          <rect x="0" y="0" width="320" height="144" rx="8" fill="var(--svg-bg)" stroke="var(--svg-card-border)" strokeWidth="1" />
          <text x="160" y="14" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="9.5" fontWeight="700">
            ISOTHERMAL VLE CELL · P_sys = {results.systemPressure_kPa.toFixed(1)} kPa
          </text>

          <rect x="64" y="21" width="192" height="102" rx="18" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2" />

          {/* Vapor Headspace */}
          {!isLiquidOnly && (
            <rect
              x="66"
              y="23"
              width="188"
              height={Math.max(8, mobileMeniscusY - 23)}
              rx="14"
              fill="#f59e0b"
              fillOpacity="0.2"
            />
          )}

          {/* Liquid Pool */}
          {!isVaporOnly && (
            <rect
              x="66"
              y={mobileMeniscusY}
              width="188"
              height={Math.max(8, 121 - mobileMeniscusY)}
              rx="10"
              fill="#0284c7"
              fillOpacity="0.28"
            />
          )}

          <line
            x1="66"
            y1={mobileMeniscusY}
            x2="254"
            y2={mobileMeniscusY}
            stroke={isTwoPhase ? '#f59e0b' : 'var(--svg-text-muted)'}
            strokeWidth="1.8"
            strokeDasharray={isTwoPhase ? 'none' : '4 3'}
          />

          <text x="160" y="45" textAnchor="middle" fill="#d97706" fontSize="9.2" fontWeight="700">
            {labels.vaporCellLabel}
          </text>
          <text x="160" y="96" textAnchor="middle" fill="#0284c7" fontSize="9.2" fontWeight="700">
            {labels.liquidCellLabel}
          </text>
          <text x="160" y="137" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="8.8" fontWeight="700">
            {labels.phaseFooterLabel}
          </text>
        </svg>

        <button
          type="button"
          onClick={() => setShowDesktopOnMobile((prev) => !prev)}
          aria-expanded={showDesktopOnMobile}
          aria-controls="thermo-vle-desktop-schematic"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>
            {showDesktopOnMobile
              ? 'Hide Detailed Desktop Cell'
              : 'Inspect Detailed Desktop Cell (Scrollable)'}
          </span>
          {showDesktopOnMobile ? (
            <ChevronUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          )}
        </button>
      </div>

      {/* Tablet & Desktop Full VLE Equilibrium Cell SVG (>= 640px, or expanded on mobile) */}
      <div
        id="thermo-vle-desktop-schematic"
        className={
          showDesktopOnMobile
            ? 'mt-3 sm:mt-0 overflow-x-auto'
            : 'hidden sm:block overflow-x-auto'
        }
        data-testid="thermo-vle-desktop-schematic"
      >
        <svg
          viewBox="0 0 760 225"
          className="h-auto w-full min-w-[580px] select-none"
          role="img"
          aria-label={`Isothermal Binary VLE Cell at ${results.systemPressure_kPa.toFixed(1)} kPa with liquid composition x_A = ${results.xA.toFixed(3)}, bubble pressure ${results.bubblePressure_kPa.toFixed(1)} kPa, dew pressure ${results.dewPressureAtComposition_kPa.toFixed(1)} kPa, and equilibrium vapor composition y_A = ${results.equilibriumVapor_yA.toFixed(3)}.`}
        >
          <defs>
            <pattern id="vle-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--svg-grid)" strokeWidth="1" />
            </pattern>
            <clipPath id="vleDrumClip">
              <rect x="35" y="28" width="146" height="148" rx="22" />
            </clipPath>
          </defs>

          <rect x="0" y="0" width="760" height="225" rx="8" fill="var(--svg-bg)" />
          <rect x="0" y="0" width="760" height="225" rx="8" fill="url(#vle-grid)" />

          {/* Left Panel: Raoult's Law Partial Pressures */}
          <g transform="translate(22, 18)">
            <rect x="0" y="0" width="225" height="186" rx="10" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.5" />
            <text x="112" y="24" textAnchor="middle" fill="#0284c7" fontSize="10" fontWeight="700">
              RAOULT&apos;S LAW PARTIAL PRESSURES
            </text>
            <text x="14" y="48" fill="var(--svg-text-secondary)" fontSize="10">Pure A (P_A^sat):</text>
            <text x="210" y="48" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.psatA_kPa.toFixed(1)} kPa
            </text>
            <text x="14" y="68" fill="var(--svg-text-secondary)" fontSize="10">Pure B (P_B^sat):</text>
            <text x="210" y="68" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.psatB_kPa.toFixed(1)} kPa
            </text>
            <line x1="14" y1="80" x2="210" y2="80" stroke="var(--svg-card-border)" strokeWidth="1" />
            <text x="14" y="102" fill="#0284c7" fontSize="10" fontWeight="600">Partial p_A (Raoult):</text>
            <text x="210" y="102" textAnchor="end" fill="#0284c7" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.partialPressureA_kPa.toFixed(2)} kPa
            </text>
            <text x="14" y="122" fill="#6366f1" fontSize="10" fontWeight="600">Partial p_B (Raoult):</text>
            <text x="210" y="122" textAnchor="end" fill="#6366f1" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.partialPressureB_kPa.toFixed(2)} kPa
            </text>
            <line x1="14" y1="134" x2="210" y2="134" stroke="var(--svg-card-border)" strokeWidth="1" />
            <text x="14" y="154" fill="var(--svg-text-primary)" fontSize="10" fontWeight="700">Bubble Point P_bub:</text>
            <text x="210" y="154" textAnchor="end" fill="#0284c7" fontSize="11" fontWeight="700" fontFamily="monospace">
              {results.bubblePressure_kPa.toFixed(2)} kPa
            </text>
            <text x="14" y="174" fill="var(--svg-text-primary)" fontSize="10" fontWeight="700">Dew Point P_dew:</text>
            <text x="210" y="174" textAnchor="end" fill="#d97706" fontSize="11" fontWeight="700" fontFamily="monospace">
              {results.dewPressureAtComposition_kPa.toFixed(2)} kPa
            </text>
          </g>

          {/* Center Dynamic Flash Drum Vessel */}
          <g transform="translate(272, 14)">
            <text x="108" y="14" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="11" fontWeight="700">
              ISOTHERMAL FLASH CELL (P_sys = {results.systemPressure_kPa.toFixed(1)} kPa)
            </text>

            {/* Vessel Shell */}
            <rect x="33" y="26" width="150" height="152" rx="24" fill="var(--svg-card-bg)" stroke="var(--svg-pipe-stroke)" strokeWidth="2.4" />

            {/* Clipped Dynamic Vapor & Liquid Interior */}
            <g clipPath="url(#vleDrumClip)">
              {/* Vapor Headspace */}
              <rect
                x="35"
                y="28"
                width="146"
                height={Math.max(0, meniscusY - 28)}
                fill="#f59e0b"
                fillOpacity={isLiquidOnly ? '0.06' : '0.22'}
              />
              {/* Liquid Pool strictly driven by L/F = 1 - betaV */}
              <rect
                x="35"
                y={meniscusY}
                width="146"
                height={Math.max(0, 176 - meniscusY)}
                fill="#0284c7"
                fillOpacity={isVaporOnly ? '0.06' : '0.32'}
              />
              {/* Rising equilibrium vapor bubbles during two-phase coexistence */}
              {isTwoPhase &&
                [64, 92, 118, 146].map((bx, i) => (
                  <circle
                    key={bx}
                    cx={bx}
                    cy={Math.min(166, meniscusY + 18 + (i % 2) * 14)}
                    r={3 + (i % 2)}
                    fill="#f59e0b"
                    fillOpacity="0.8"
                    className="viz-rise"
                    style={
                      {
                        '--viz-duration': `${bubbleDurationSec}s`,
                        animationDelay: `${i * 0.45}s`,
                      } as React.CSSProperties
                    }
                  />
                ))}
            </g>

            {/* Meniscus interface line */}
            <line
              x1="36"
              y1={meniscusY}
              x2="180"
              y2={meniscusY}
              stroke={isTwoPhase ? '#d97706' : 'var(--svg-text-muted)'}
              strokeWidth="2.2"
              strokeDasharray={isTwoPhase ? 'none' : '4 4'}
            />

            {/* Phase Labels */}
            <text x="108" y="54" textAnchor="middle" fill="#b45309" fontSize="10" fontWeight="700">
              {isLiquidOnly
                ? 'Subcooled Liquid'
                : isTwoPhase
                  ? `Vapor: y_A = ${(results.tieLineVapor_yA ?? results.equilibriumVapor_yA).toFixed(3)}`
                  : `All Vapor: y_A = ${results.xA.toFixed(3)}`}
            </text>
            <text x="108" y="152" textAnchor="middle" fill="#0369a1" fontSize="10" fontWeight="700">
              {isVaporOnly
                ? 'P_sys < P_dew'
                : isTwoPhase
                  ? `Liquid: x_A = ${(results.tieLineLiquid_xA ?? results.xA).toFixed(3)}`
                  : `Liquid: x_A = ${results.xA.toFixed(3)}`}
            </text>

            <text x="108" y="196" textAnchor="middle" fill="var(--svg-text-primary)" fontSize="10" fontWeight="700" fontFamily="monospace">
              {isTwoPhase
                ? `Two-Phase · V/F = ${(results.vaporMoleFraction_betaV * 100).toFixed(1)}% · L/F = ${(liquidFraction * 100).toFixed(1)}%`
                : results.phaseStateAtSystemPressure}
            </text>
          </g>

          {/* Right Panel: Dalton's Law & Equilibrium Enrichment */}
          <g transform="translate(510, 18)">
            <rect x="0" y="0" width="228" height="186" rx="10" fill="var(--svg-card-bg)" stroke="var(--svg-card-border)" strokeWidth="1.5" />
            <text x="114" y="24" textAnchor="middle" fill="#d97706" fontSize="10" fontWeight="700">
              DALTON&apos;S LAW &amp; VAPOR ENRICHMENT
            </text>
            <text x="14" y="48" fill="var(--svg-text-secondary)" fontSize="10">Liquid (x_A / x_B):</text>
            <text x="214" y="48" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.xA.toFixed(3)} / {results.xB.toFixed(3)}
            </text>
            <text x="14" y="70" fill="#d97706" fontSize="10" fontWeight="600">Vapor (y_A / y_B):</text>
            <text x="214" y="70" textAnchor="end" fill="#d97706" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.equilibriumVapor_yA.toFixed(3)} / {results.equilibriumVapor_yB.toFixed(3)}
            </text>
            <text x="14" y="92" fill="var(--svg-text-secondary)" fontSize="10">Dew Liq (x_A / x_B):</text>
            <text x="214" y="92" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.equilibriumLiquidAtDew_xA.toFixed(3)} / {results.equilibriumLiquidAtDew_xB.toFixed(3)}
            </text>
            <line x1="14" y1="106" x2="214" y2="106" stroke="var(--svg-card-border)" strokeWidth="1" />
            <text x="14" y="128" fill="var(--svg-text-secondary)" fontSize="10">More Volatile:</text>
            <text x="214" y="128" textAnchor="end" fill="#0284c7" fontSize="10.5" fontWeight="700">
              {results.moreVolatileComponent}
            </text>
            <text x="14" y="150" fill="var(--svg-text-secondary)" fontSize="10">Enrichment (y_A / x_A):</text>
            <text x="214" y="150" textAnchor="end" fill="#059669" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {results.xA > 0 ? `${(results.equilibriumVapor_yA / results.xA).toFixed(2)}×` : '—'}
            </text>
            <text x="14" y="172" fill="var(--svg-text-muted)" fontSize="10">Mole Sum (Σx / Σy):</text>
            <text x="214" y="172" textAnchor="end" fill="var(--svg-text-primary)" fontSize="10.5" fontWeight="700" fontFamily="monospace">
              {(results.xA + results.xB).toFixed(2)} / {(results.equilibriumVapor_yA + results.equilibriumVapor_yB).toFixed(2)}
            </text>
          </g>
        </svg>
      </div>
    </InstrumentCanvasFrame>
  );
}
