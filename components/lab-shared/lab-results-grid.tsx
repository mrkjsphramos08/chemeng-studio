'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MathText } from './math';
import { AnimatedKpiValue } from './viz/animated-kpi-value';

export interface LabMetricCardProps {
  label: string;
  value: string;
  subtext: string;
  testId?: string;
  valueClassName?: string;
}

export function LabMetricCard({
  label,
  value,
  subtext,
  testId,
  valueClassName = 'text-lg sm:text-xl text-slate-900 dark:text-white',
}: LabMetricCardProps) {
  return (
    <div
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
      data-testid={testId}
    >
      <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400 leading-snug">
        <MathText text={label} />
      </div>
      <div
        className={`font-mono font-bold tracking-tight mt-1 tabular-nums ${valueClassName}`}
      >
        <AnimatedKpiValue value={value} />
      </div>
      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 leading-snug">
        <MathText text={subtext} />
      </div>
    </div>
  );
}

export interface LabAdditionalMetricsDisclosureProps {
  count: number;
  summary: string;
  children: React.ReactNode;
  testId?: string;
}

export function LabAdditionalMetricsDisclosure({
  count,
  summary,
  children,
  testId = 'additional-metrics-disclosure',
}: LabAdditionalMetricsDisclosureProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/90 dark:border-slate-800 rounded-xl"
      data-testid={testId}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        data-testid="additional-metrics-toggle"
        className="w-full px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/70 rounded-xl transition-colors cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-slate-900 dark:text-white">Additional Metrics ({count})</span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-normal text-slate-600 dark:text-slate-400 truncate">
            <MathText text={summary} />
          </span>
        </div>
        <span
          className="inline-flex items-center gap-1 shrink-0"
          style={{ color: 'var(--lab-accent)' }}
        >
          <span>{expanded ? 'Hide' : 'Show'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          {children}
        </div>
      )}
    </div>
  );
}

export interface LabChartCardProps {
  kicker?: string;
  title: string;
  subtitle?: string;
  description?: string;
  rightMeta?: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  testId?: string;
}

export function LabChartCard({
  kicker,
  title,
  subtitle,
  description,
  rightMeta,
  headerRight,
  children,
  footer,
  className = '',
  testId,
}: LabChartCardProps) {
  const effectiveSub = subtitle ?? description;
  const effectiveRight = rightMeta ?? headerRight;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-3.5 ${className}`}
      data-testid={testId}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {kicker && (
              <span
                className="text-[11px] font-semibold uppercase tracking-wider block mb-0.5"
                style={{ color: 'var(--lab-accent)' }}
              >
                <MathText text={kicker} />
              </span>
            )}
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
              <MathText text={title} />
            </h3>
          </div>
          {effectiveRight && (
            <div className="shrink-0 text-xs font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 px-2.5 py-1 rounded-lg">
              {typeof effectiveRight === 'string' ? (
                <MathText text={effectiveRight} />
              ) : (
                effectiveRight
              )}
            </div>
          )}
        </div>
        {effectiveSub && (
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            <MathText text={effectiveSub} />
          </p>
        )}
      </div>

      {children}

      {footer && (
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          {footer}
        </div>
      )}
    </div>
  );
}
