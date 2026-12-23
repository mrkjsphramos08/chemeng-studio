'use client';

import React from 'react';

export interface EngineeringTooltipPayloadItem {
  name?: string | number;
  dataKey?: string | number;
  value?: number | string | null;
  color?: string;
  unit?: string;
}

export interface EngineeringTooltipProps {
  active?: boolean;
  payload?: EngineeringTooltipPayloadItem[];
  label?: string | number;
  labelFormatter?: (label: string | number) => string;
  valueFormatter?: (
    value: number | string,
    name: string,
    item: EngineeringTooltipPayloadItem
  ) => string;
  footerNote?: string;
}

/**
 * Standardized Recharts custom tooltip styled with Light/Dark CSS tokens,
 * tabular monospace numerals, and clear engineering series indicators.
 */
export function EngineeringTooltip({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter,
  footerNote,
}: EngineeringTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const formattedLabel =
    label !== undefined && label !== null
      ? labelFormatter
        ? labelFormatter(label)
        : String(label)
      : null;

  return (
    <div
      className="rounded-xl border px-3 py-2.5 shadow-lg text-xs backdrop-blur-md min-w-[168px]"
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        color: 'var(--chart-tooltip-text)',
      }}
    >
      {formattedLabel && (
        <div
          className="font-mono text-[11px] font-semibold pb-1.5 mb-1.5 border-b"
          style={{ borderColor: 'var(--chart-tooltip-border)' }}
        >
          {formattedLabel}
        </div>
      )}

      <div className="space-y-1">
        {payload.map((entry, idx) => {
          if (entry.value === null || entry.value === undefined) return null;
          const name = String(entry.name ?? entry.dataKey ?? 'Value');
          const formattedVal = valueFormatter
            ? valueFormatter(entry.value, name, entry)
            : typeof entry.value === 'number'
            ? entry.value.toFixed(2)
            : String(entry.value);

          return (
            <div key={`${name}-${idx}`} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] opacity-85 truncate">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || 'var(--lab-accent)' }}
                />
                <span className="truncate">{name}</span>
              </span>
              <span className="font-mono font-semibold tabular-nums shrink-0">
                {formattedVal}
                {entry.unit ? ` ${entry.unit}` : ''}
              </span>
            </div>
          );
        })}
      </div>

      {footerNote && (
        <div
          className="mt-1.5 pt-1.5 border-t text-[10px] font-mono opacity-75"
          style={{ borderColor: 'var(--chart-tooltip-border)' }}
        >
          {footerNote}
        </div>
      )}
    </div>
  );
}
