'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Download, Image as ImageIcon, ZoomIn, ZoomOut, Pause, Play } from 'lucide-react';
import { useStudioMotion, useStudioTheme } from '../studio-providers';
import { MathText } from '../math';

export type InstrumentStatusTone = 'neutral' | 'nominal' | 'warning' | 'critical';

export interface InstrumentCanvasFrameProps {
  title: string;
  diagram?: boolean;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: InstrumentStatusTone;
  controls?: React.ReactNode;
  footer?: React.ReactNode;
  exportFilename?: string;
  showMotionToggle?: boolean;
  showExport?: boolean;
  className?: string;
  testId?: string;
  children: React.ReactNode;
}

const STATUS_DOT_CLASS: Record<InstrumentStatusTone, string> = {
  neutral: 'bg-slate-400 dark:bg-slate-500',
  nominal: 'bg-emerald-500 dark:bg-emerald-400',
  warning: 'bg-amber-500 dark:bg-amber-400',
  critical: 'bg-rose-500 dark:bg-rose-400',
};

const STATUS_TEXT_CLASS: Record<InstrumentStatusTone, string> = {
  neutral: 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80',
  nominal: 'text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/50',
  warning: 'text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/50',
  critical: 'text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/50',
};

const FONT_VAR_FALLBACKS: Record<string, string> = {
  '--font-mono': '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  '--font-sans': '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
};

const SVG_RESOLVABLE_ATTRIBUTES = [
  'fill',
  'stroke',
  'color',
  'stop-color',
  'font-family',
  'flood-color',
  'lighting-color',
] as const;

const SIMPLE_CSS_VAR_REGEX = /var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)/g;

/**
 * Recursively resolves CSS custom property references `var(--token, fallback)`
 * including nested `var(...)` and parenthesized fallbacks like `rgba(...)`.
 */
export function resolveCssVarsInString(
  input: string,
  resolveToken: (varName: string) => string
): string {
  if (!input.includes('var(')) return input;

  let current = input;
  for (let pass = 0; pass < 8 && current.includes('var('); pass++) {
    let result = '';
    let i = 0;
    let changed = false;

    while (i < current.length) {
      const start = current.indexOf('var(', i);
      if (start === -1) {
        result += current.slice(i);
        break;
      }

      result += current.slice(i, start);

      // Walk to the matching closing parenthesis so nested var() or rgba() stay intact
      let depth = 0;
      let end = -1;
      for (let j = start + 3; j < current.length; j++) {
        if (current[j] === '(') depth++;
        else if (current[j] === ')') {
          depth--;
          if (depth === 0) {
            end = j;
            break;
          }
        }
      }

      if (end === -1) {
        result += current.slice(start);
        break;
      }

      const inner = current.slice(start + 4, end).trim();
      const commaIdx = inner.indexOf(',');
      const varName = (commaIdx === -1 ? inner : inner.slice(0, commaIdx)).trim();
      const fallbackRaw = commaIdx === -1 ? '' : inner.slice(commaIdx + 1).trim();

      if (/^--[a-zA-Z0-9_-]+$/.test(varName)) {
        const resolved = resolveToken(varName);
        if (resolved) {
          result += resolved;
          changed = true;
        } else if (fallbackRaw) {
          result += resolveCssVarsInString(fallbackRaw, resolveToken);
          changed = true;
        } else {
          // Strip unresolvable bare var() cleanly rather than leaking literal var(--...)
          result += '';
          changed = true;
        }
      } else {
        result += current.slice(start, end + 1);
      }

      i = end + 1;
    }

    current = result;
    if (!changed) break;
  }

  // Final safeguard regex pass for any simple residual var() forms
  if (current.includes('var(')) {
    current = current.replace(
      SIMPLE_CSS_VAR_REGEX,
      (_match, varName: string, fallback?: string) => {
        const resolved = resolveToken(varName);
        if (resolved) return resolved;
        return fallback ? fallback.trim() : '';
      }
    );
  }

  return current;
}

function createTokenResolver(sourceEl: Element): (varName: string) => string {
  const sourceComputed = window.getComputedStyle(sourceEl);
  const rootComputed = window.getComputedStyle(document.documentElement);
  const cache = new Map<string, string>();

  const resolveToken = (varName: string): string => {
    const cached = cache.get(varName);
    if (cached !== undefined) return cached;

    if (FONT_VAR_FALLBACKS[varName]) {
      const value = FONT_VAR_FALLBACKS[varName];
      cache.set(varName, value);
      return value;
    }

    const raw =
      sourceComputed.getPropertyValue(varName).trim() ||
      rootComputed.getPropertyValue(varName).trim();

    if (!raw) {
      cache.set(varName, '');
      return '';
    }

    // Prevent infinite self-reference while allowing chained custom properties
    cache.set(varName, '');
    const resolved = raw.includes('var(') ? resolveCssVarsInString(raw, resolveToken) : raw;
    cache.set(varName, resolved);
    return resolved;
  };

  return resolveToken;
}

function resolveCssVariablesInSvg(svgClone: SVGSVGElement, sourceEl: Element) {
  const resolveToken = createTokenResolver(sourceEl);

  const elements: Element[] = [svgClone, ...Array.from(svgClone.querySelectorAll('*'))];
  for (const el of elements) {
    for (const attr of SVG_RESOLVABLE_ATTRIBUTES) {
      const val = el.getAttribute(attr);
      if (val && val.includes('var(')) {
        el.setAttribute(attr, resolveCssVarsInString(val, resolveToken));
      }
    }

    const styleAttr = el.getAttribute('style');
    if (styleAttr && styleAttr.includes('var(')) {
      el.setAttribute('style', resolveCssVarsInString(styleAttr, resolveToken));
    }

    if (el.tagName.toLowerCase() === 'style' && el.textContent?.includes('var(')) {
      el.textContent = resolveCssVarsInString(el.textContent, resolveToken);
    }
  }

  const serialized = new XMLSerializer().serializeToString(svgClone);
  return resolveCssVarsInString(serialized, resolveToken);
}

function resolveExportSurfaceColor(sourceEl: Element, theme: 'light' | 'dark'): string {
  const resolveToken = createTokenResolver(sourceEl);
  return (
    resolveToken('--svg-surface') ||
    resolveToken('--svg-bg') ||
    (theme === 'dark' ? '#0f172a' : '#ffffff')
  );
}

export function InstrumentCanvasFrame({
  title,
  diagram=false,
  subtitle,
  statusLabel,
  statusTone = 'nominal',
  controls,
  footer,
  exportFilename = 'entrolume-schematic',
  showMotionToggle = true,
  showExport = true,
  className = '',
  testId,
  children,
}: InstrumentCanvasFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { isMotionPaused, prefersReducedMotion, effectiveMotionActive, toggleMotionPaused } =
    useStudioMotion();
  const { theme } = useStudioTheme();
  const [zoom, setZoom] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const findPrimarySvg = useCallback((): SVGSVGElement | null => {
    const root = containerRef.current;
    if (!root) return null;
    const svgs = Array.from(root.querySelectorAll('svg')).filter((svg) => {
      const rect = svg.getBoundingClientRect();
      return rect.width >= 120 && rect.height >= 80;
    });
    if (svgs.length === 0) return null;
    svgs.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return rb.width * rb.height - ra.width * ra.height;
    });
    return svgs[0];
  }, []);

  const handleExportSvg = useCallback(() => {
    const svg = findPrimarySvg();
    if (!svg || !containerRef.current) return;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

    const bgFill = resolveExportSurfaceColor(containerRef.current, theme);
    const vb = clone.getAttribute('viewBox');
    if (vb) {
      const [x, y, w, h] = vb.split(/\s+/).map(Number);
      if (Number.isFinite(w) && Number.isFinite(h)) {
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('x', String(x));
        bgRect.setAttribute('y', String(y));
        bgRect.setAttribute('width', String(w));
        bgRect.setAttribute('height', String(h));
        bgRect.setAttribute('fill', bgFill);
        clone.insertBefore(bgRect, clone.firstChild);
      }
    }

    const svgText = resolveCssVariablesInSvg(clone, containerRef.current);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exportFilename}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportStatus('SVG saved');
    window.setTimeout(() => setExportStatus(null), 1800);
  }, [exportFilename, findPrimarySvg, theme]);

  const handleExportPng = useCallback(() => {
    const svg = findPrimarySvg();
    if (!svg || !containerRef.current) return;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const rect = svg.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 800);
    const height = Math.round(width * rect.height / rect.width);
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));

    const bgFill = resolveExportSurfaceColor(containerRef.current, theme);
    const svgText = resolveCssVariablesInSvg(clone, containerRef.current);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const img = new window.Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = bgFill;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${exportFilename}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
      setExportStatus('PNG saved');
      window.setTimeout(() => setExportStatus(null), 1800);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [exportFilename, findPrimarySvg, theme]);

  return (
    <section
      ref={containerRef}
      data-testid={testId}
      data-zoom={zoom} data-bench={diagram?undefined:""}
      data-motion-paused={!effectiveMotionActive ? 'true' : 'false'}
      className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden ${className}`}
    >
      {/* Instrument Header Bar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              <MathText text={title} />
            </h3>
            {statusLabel && (
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[11px] font-medium ${STATUS_TEXT_CLASS[statusTone]}`}
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT_CLASS[statusTone]}`}
                />
                <MathText text={statusLabel} />
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
              <MathText text={subtitle} />
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {diagram && controls}
          {!diagram && showExport && <button type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)} aria-label={zoom?'Fit apparatus':'Enlarge apparatus'} title={zoom?'Fit apparatus':'Enlarge apparatus'} className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded cursor-pointer text-xs">
            {zoom?<ZoomOut size={15}/>:<ZoomIn size={15}/>}<span className="sm:hidden">{zoom?"Fit":"Zoom"}</span>
          </button>}

          {showMotionToggle && (
            <button
              type="button"
              onClick={toggleMotionPaused}
              disabled={prefersReducedMotion}
              title={
                prefersReducedMotion
                  ? 'Motion paused by system reduced-motion setting'
                  : isMotionPaused
                  ? 'Resume flow cues'
                  : 'Pause flow cues'
              }
              aria-label={isMotionPaused ? 'Play flow cues' : 'Pause flow cues'}
              aria-pressed={!effectiveMotionActive}
              data-testid="viz-motion-toggle"
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {effectiveMotionActive ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Pause flow</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Resume flow</span>
                </>
              )}
            </button>
          )}

          {showExport && (
            <div className="inline-flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={handleExportSvg}
                title="Download vector SVG schematic"
                aria-label="Download SVG"
                data-testid="viz-export-svg"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border-r border-slate-200 dark:border-slate-700"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                title="Download 2x PNG image"
                aria-label="Download PNG"
                data-testid="viz-export-png"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ImageIcon className="w-3 h-3" aria-hidden="true" />
                <span>PNG</span>
              </button>
            </div>
          )}

          {exportStatus && (
            <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              {exportStatus}
            </span>
          )}
        </div>
      </div>

      {!diagram && controls}
      {diagram?<div className="p-3 instrument-grid-bg">{children}</div>:children}

      {footer && (
        <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
          {footer}
        </div>
      )}
    </section>
  );
}
