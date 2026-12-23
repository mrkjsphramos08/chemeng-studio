'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MathText } from './math';
import { AnimatedKpiValue } from './viz/animated-kpi-value';

export interface LabTelemetryStripProps {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  testId?: string;
  className?: string;
}

export function LabTelemetryStrip({
  children,
  columns = 4,
  testId,
  className = '',
}: LabTelemetryStripProps) {
  const colClass =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 3
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-2 xl:grid-cols-4';

  return (
    <div
      className={`grid ${colClass} gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden ${className}`}
      data-testid={testId}
    >
      {children}
    </div>
  );
}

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
  valueClassName = 'text-base sm:text-lg text-slate-900 dark:text-white',
}: LabMetricCardProps) {
  return (
    <div
      className="bg-white dark:bg-slate-900 px-3 py-2.5 flex flex-col justify-between min-w-0"
      data-testid={testId}
    >
      <div className="text-[11px] font-medium tracking-tight text-slate-500 dark:text-slate-400 leading-tight truncate">
        <MathText text={label} />
      </div>
      <div
        className={`font-mono font-bold tracking-tight mt-1 tabular-nums leading-tight ${valueClassName}`}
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
      className="bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
      data-testid={testId}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        data-testid="additional-metrics-toggle"
        className="w-full px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-semibold text-slate-900 dark:text-white">
            Secondary Telemetry ({count})
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-normal text-slate-500 dark:text-slate-400 truncate">
            <MathText text={summary} />
          </span>
        </div>
        <span
          className="inline-flex items-center gap-1 shrink-0 font-semibold"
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
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50">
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
  kicker: _kicker,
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
  void _kicker;
  const effectiveSub = subtitle ?? description;
  const effectiveRight = rightMeta ?? headerRight;

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 space-y-3 ${className}`}
      data-testid={testId}
    >
      <div className="space-y-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white leading-snug min-w-0">
            <MathText text={title} />
          </h3>
          {effectiveRight && (
            <div className="shrink-0 text-[11px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              {typeof effectiveRight === 'string' ? (
                <MathText text={effectiveRight} />
              ) : (
                effectiveRight
              )}
            </div>
          )}
        </div>
        {effectiveSub && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
            <MathText text={effectiveSub} />
          </p>
        )}
      </div>

      {children}

      {footer && (
        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          {footer}
        </div>
      )}
    </div>
  );
}
