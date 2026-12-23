'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

export type StudioTheme = 'light' | 'dark';

interface StudioThemeContextValue {
  theme: StudioTheme;
  mounted: boolean;
  setTheme: (theme: StudioTheme) => void;
  toggleTheme: () => void;
}

interface StudioMotionContextValue {
  isMotionPaused: boolean;
  prefersReducedMotion: boolean;
  effectiveMotionActive: boolean;
  toggleMotionPaused: () => void;
  setMotionPaused: (paused: boolean) => void;
}

const StudioThemeContext = createContext<StudioThemeContextValue>({
  theme: 'light',
  mounted: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

const StudioMotionContext = createContext<StudioMotionContextValue>({
  isMotionPaused: false,
  prefersReducedMotion: false,
  effectiveMotionActive: true,
  toggleMotionPaused: () => {},
  setMotionPaused: () => {},
});

export function useStudioTheme() {
  return useContext(StudioThemeContext);
}

export function useStudioMotion() {
  return useContext(StudioMotionContext);
}

export function StudioProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<StudioTheme>('light');
  const [mounted, setMounted] = useState(false);
  const [isMotionPaused, setMotionPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rafId = window.requestAnimationFrame(() => {
      setMounted(true);
      const root = document.documentElement;
      const initial: StudioTheme = root.classList.contains('dark') ? 'dark' : 'light';
      setThemeState(initial);
      setPrefersReducedMotion(media.matches);
    });
    const onMediaChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };
    media.addEventListener('change', onMediaChange);
    return () => {
      window.cancelAnimationFrame(rafId);
      media.removeEventListener('change', onMediaChange);
    };
  }, []);

  const setTheme = useCallback((next: StudioTheme) => {
    setThemeState(next);
    const root = document.documentElement;
    if (next === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('entrolume-theme', next);
    } catch {
      // Ignore storage access errors in private browsing / iframes
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const toggleMotionPaused = useCallback(() => {
    setMotionPaused((prev) => !prev);
  }, []);

  const effectiveMotionActive = !isMotionPaused && !prefersReducedMotion;

  return (
    <MotionConfig reducedMotion="user">
      <StudioThemeContext.Provider value={{ theme, mounted, setTheme, toggleTheme }}>
        <StudioMotionContext.Provider
          value={{
            isMotionPaused,
            prefersReducedMotion,
            effectiveMotionActive,
            toggleMotionPaused,
            setMotionPaused,
          }}
        >
          {children}
        </StudioMotionContext.Provider>
      </StudioThemeContext.Provider>
    </MotionConfig>
  );
}

export function ThemeToggleButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, mounted, toggleTheme } = useStudioTheme();
  const isDark = mounted && theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      data-testid="theme-toggle-button"
      className={`inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ${
        compact ? 'h-8 w-8' : 'h-9 w-9'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
      )}
    </button>
  );
}
