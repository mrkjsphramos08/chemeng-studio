'use client';

import React, { useState } from 'react';
import { RotateCcw, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { MathInline, MathText } from './math';
import { NumericDraftInput } from './numeric-draft-input';

export interface LabSliderControlConfig<K extends string = string> {
  key: K;
  label: string;
  symbol: string;
  /** Optional LaTeX string for the parameter symbol (e.g. "T_{h,\\mathrm{in}}") */
  symbolLatex?: string;
  unit: string;
  /** Optional LaTeX string for the engineering unit (e.g. "\\mathrm{kJ/(kg\\cdot K)}") */
  unitLatex?: string;
  min: number;
  max: number;
  step: number;
  inputMin?: number;
  inputMax?: number;
  inputStep?: number | 'any';
  group: string;
  helpText?: string;
  helperText?: string;
}

export interface LabControlGroup {
  id: string;
  title: string;
}

export interface LabParameterPanelProps<T extends object> {
  title?: string;
  subtitle?: string;
  groups: LabControlGroup[];
  controls: LabSliderControlConfig<Extract<keyof T, string>>[];
  values: T;
  onChange: (key: Extract<keyof T, string>, rawValue: string) => void;
  onReset?: () => void;
  /** Hidden by default inside LabWorkbenchShell because the 48px Studio top bar owns the single Reset control. */
  showResetButton?: boolean;
  topSlot?: React.ReactNode;
  headerSlot?: React.ReactNode;
  footerContent?: React.ReactNode;
  className?: string;
}

export function LabParameterPanel<T extends object>({
  title = 'Operating Parameters',
  subtitle = 'SI inputs · live recalculation',
  groups,
  controls,
  values,
  onChange,
  onReset,
  showResetButton = false,
  topSlot,
  headerSlot,
  footerContent,
  className = '',
}: LabParameterPanelProps<T>) {
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) => {
    setCollapsedGroupIds((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <aside
      aria-label={title}
      className={`lg:col-span-4 min-w-0 bg-slate-50/85 dark:bg-slate-900/80 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs space-y-3 lg:sticky lg:top-16 lg:self-start lg:max-h-[calc(100vh-4.75rem)] lg:overflow-y-auto subtle-scrollbar ${className}`}
      data-testid="lab-parameter-panel"
    >
      <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2.5 gap-2">
        <div className="min-w-0">
          <div
            className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--lab-accent)' }}
          >
            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
            <span>Control Rail</span>
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight mt-0.5">
            {title}
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
            <MathText text={subtitle} />
          </p>
        </div>

        {showResetButton && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 inline-flex items-center gap-1 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 rounded-md px-1.5 py-1"
            data-testid="panel-reset-button"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      {(topSlot || headerSlot) && <div className="pb-0.5">{topSlot ?? headerSlot}</div>}

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
        {groups.map((group) => {
          const groupControls = controls.filter((c) => c.group === group.id);
          if (groupControls.length === 0) return null;
          const isCollapsed = Boolean(collapsedGroupIds[group.id]);
          const groupBodyId = `param-group-${group.id}`;

          return (
            <div key={group.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between text-left gap-2 rounded-lg bg-white/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-2.5 py-1.5 hover:bg-white dark:hover:bg-slate-800/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                aria-expanded={!isCollapsed}
                aria-controls={groupBodyId}
              >
                <span className="text-[11px] font-bold tracking-wide text-slate-800 dark:text-slate-200">
                  <MathText text={group.title} />
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                  <span>{groupControls.length}</span>
                  {isCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </span>
              </button>

              {!isCollapsed && (
                <div
                  id={groupBodyId}
                  className="divide-y divide-slate-200/60 dark:divide-slate-800/80 px-0.5"
                >
                  {groupControls.map((ctrl) => {
                    const currentVal = Number(
                      (values as Record<string, unknown>)[ctrl.key] ?? 0
                    );
                    const clampedVal = Math.min(Math.max(currentVal, ctrl.min), ctrl.max);
                    const pct =
                      ctrl.max > ctrl.min
                        ? ((clampedVal - ctrl.min) / (ctrl.max - ctrl.min)) * 100
                        : 0;
                    const effectiveHelp = ctrl.helpText ?? ctrl.helperText;
                    const plainLabel = ctrl.label.replace(/\$[^$]*\$/g, '').trim();

                    return (
                      <div
                        key={ctrl.key}
                        className="group/row py-2 first:pt-1 last:pb-0.5 space-y-1"
                        data-testid={`param-row-${ctrl.key}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`input-${ctrl.key}`}
                            className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-tight min-w-0"
                          >
                            <MathText text={ctrl.label} />{' '}
                            <span className="text-slate-500 dark:text-slate-400 font-normal whitespace-nowrap inline-flex items-baseline">
                              (
                              {ctrl.symbolLatex ? (
                                <MathInline latex={ctrl.symbolLatex} />
                              ) : (
                                <span className="font-mono">{ctrl.symbol}</span>
                              )}
                              )
                            </span>
                          </label>
                          <div className="flex items-center gap-1 shrink-0">
                            <NumericDraftInput
                              id={`input-${ctrl.key}`}
                              aria-label={`${plainLabel} (${ctrl.symbol}, ${ctrl.unit}) numeric input`}
                              min={ctrl.inputMin}
                              max={ctrl.inputMax}
                              step={ctrl.inputStep ?? ctrl.step}
                              value={currentVal}
                              onCommit={(_num, rawStr) => onChange(ctrl.key, rawStr)}
                              className="w-20 min-w-[5rem] px-2 py-0.5 text-right text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/50 tabular-nums"
                              data-testid={`number-${ctrl.key}`}
                            />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap min-w-[2.1rem]">
                              {ctrl.unitLatex ? (
                                <MathInline latex={ctrl.unitLatex} />
                              ) : (
                                <span className="font-mono">{ctrl.unit}</span>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Custom Accessible Discipline-Accent Slider Track */}
                        <div className="relative flex items-center h-4">
                          <div
                            aria-hidden="true"
                            className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700/80 overflow-hidden"
                          >
                            <div
                              className="h-full rounded-full transition-[width] duration-75"
                              style={{
                                width: `${Math.max(0, Math.min(100, pct))}%`,
                                backgroundColor: 'var(--lab-accent)',
                              }}
                            />
                          </div>
                          <input
                            type="range"
                            aria-label={`${plainLabel} (${ctrl.symbol}, ${ctrl.unit}) slider`}
                            aria-valuemin={ctrl.min}
                            aria-valuemax={ctrl.max}
                            aria-valuenow={clampedVal}
                            min={ctrl.min}
                            max={ctrl.max}
                            step={ctrl.step}
                            value={clampedVal}
                            onChange={(e) => onChange(ctrl.key, e.target.value)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer peer z-10"
                            data-testid={`slider-${ctrl.key}`}
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white dark:bg-slate-100 border-2 shadow-xs transition-transform peer-hover:scale-110 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1 peer-focus-visible:ring-teal-500"
                            style={{
                              left: `${Math.max(0, Math.min(100, pct))}%`,
                              borderColor: 'var(--lab-accent)',
                            }}
                          />
                        </div>

                        {/* Screen-reader range + subtle hover/focus-within Min/Max bounds */}
                        <span className="sr-only">
                          Slider range from {ctrl.min} to {ctrl.max} {ctrl.unit}
                        </span>
                        <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums opacity-0 max-h-0 overflow-hidden transition-all duration-150 group-hover/row:opacity-100 group-hover/row:max-h-4 group-focus-within/row:opacity-100 group-focus-within/row:max-h-4">
                          <span>Min: {ctrl.min}</span>
                          <span>Max: {ctrl.max}</span>
                        </div>

                        {effectiveHelp && (
                          <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 leading-snug">
                            <MathText text={effectiveHelp} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {footerContent && (
        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 text-xs">
          {footerContent}
        </div>
      )}
    </aside>
  );
}
