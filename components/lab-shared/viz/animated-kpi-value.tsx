'use client';

import React, { useEffect, useRef } from 'react';
import { useStudioMotion } from '../studio-providers';
import { MathText } from '../math';

export interface AnimatedKpiValueProps {
  /** Formatted string value, e.g. "397.59 kW" or "66.75%" */
  value: string;
  className?: string;
}

/**
 * Displays tabular monospace KPI readouts with a subtle GPU-composited scale pulse
 * when the numeric value changes under user manipulation, while preserving exact
 * deterministic formatting and zero extra React re-renders.
 */
export function AnimatedKpiValue({ value, className = '' }: AnimatedKpiValueProps) {
  const { effectiveMotionActive } = useStudioMotion();
  const prevValueRef = useRef<string>(value);
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (prevValueRef.current !== value) {
      prevValueRef.current = value;
      if (effectiveMotionActive && spanRef.current && typeof spanRef.current.animate === 'function') {
        spanRef.current.animate(
          [{ transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
          { duration: 220, easing: 'ease-out' }
        );
      }
    }
  }, [value, effectiveMotionActive]);

  return (
    <span
      ref={spanRef}
      className={`inline-block font-mono tabular-nums ${className}`}
    >
      <MathText text={value} />
    </span>
  );
}
