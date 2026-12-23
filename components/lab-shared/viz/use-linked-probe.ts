'use client';

import { useCallback, useState } from 'react';

/**
 * Lightweight bidirectional brushing hook linking SVG schematics and Recharts plots.
 * Supports transient hover probing plus optional click-to-pin inspection.
 */
export function useLinkedProbe<T>(initialValue: T | null = null) {
  const [hoverValue, setHoverValue] = useState<T | null>(null);
  const [pinnedValue, setPinnedValue] = useState<T | null>(initialValue);

  const activeValue = hoverValue ?? pinnedValue;

  const setProbe = useCallback((value: T | null) => {
    setHoverValue(value);
  }, []);

  const clearProbe = useCallback(() => {
    setHoverValue(null);
  }, []);

  const togglePin = useCallback((value: T) => {
    setPinnedValue((prev) => (prev === value ? null : value));
  }, []);

  const clearAll = useCallback(() => {
    setHoverValue(null);
    setPinnedValue(null);
  }, []);

  return {
    activeValue,
    hoverValue,
    pinnedValue,
    isPinned: pinnedValue !== null,
    setProbe,
    clearProbe,
    togglePin,
    clearAll,
  };
}
