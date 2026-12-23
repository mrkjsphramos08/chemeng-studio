'use client';

import React, { useCallback, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Pause, Play } from 'lucide-react';
import { useStudioMotion, useStudioTheme } from '../studio-providers';
import { MathText } from '../math';

export type InstrumentStatusTone = 'neutral' | 'nominal' | 'warning' | 'critical';

export interface InstrumentCanvasFrameProps {
  title: string;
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

function resolveCssVariablesInSvg(svgClone: SVGSVGElement, sourceEl: Element) {
  const computed = window.getComputedStyle(sourceEl);
  const varNames = [
    '--svg-bg',
    '--svg-surface',
    '--svg-stroke',
    '--svg-text',
    '--svg-text-muted',
    '--svg-grid-dot',
    '--svg-callout-bg',
    '--svg-callout-border',
    '--lab-accent',
    '--lab-accent-bright',
    '--lab-accent-muted',
    '--lab-accent-border',
    '--chart-grid',
    '--chart-axis',
  ];

  const varMap: Record<string, string> = {};
  for (const name of varNames) {
    const val = computed.getPropertyValue(name).trim();
    if (val) varMap[name] = val;
  }

  let serialized = new XMLSerializer().serializeToString(svgClone);
  for (const [varName, value] of Object.entries(varMap)) {
    const regex = new RegExp(`var\\(${varName}(?:,[^)]+)?\\)`, 'g');
    serialized = serialized.replace(regex, value);
  }
  return serialized;
}

export function InstrumentCanvasFrame({
  title,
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

    const bgFill = theme === 'dark' ? '#0f172a' : '#ffffff';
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
    const height = Math.max(Math.round(rect.height), 420);
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));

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
        ctx.fillStyle = theme === 'dark' ? '#0f172a' : '#ffffff';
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
      data-motion-paused={!effectiveMotionActive ? 'true' : 'false'}
      className={`rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden ${className}`}
    >
      {/* Instrument Header Bar */}
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
              <MathText text={title} />
            </h3>
            {statusLabel && (
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-mono text-[11px] font-semibold ${STATUS_TEXT_CLASS[statusTone]}`}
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
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              <MathText text={subtitle} />
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {controls}

          {showMotionToggle && (
            <button
              type="button"
              onClick={toggleMotionPaused}
              disabled={prefersReducedMotion}
              title={
                prefersReducedMotion
                  ? 'Motion paused by system reduced-motion setting'
                  : isMotionPaused
                  ? 'Resume physics animation'
                  : 'Pause physics animation'
              }
              aria-label={isMotionPaused ? 'Play physics animation' : 'Pause physics animation'}
              aria-pressed={!effectiveMotionActive}
              data-testid="viz-motion-toggle"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {effectiveMotionActive ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Play</span>
                </>
              )}
            </button>
          )}

          {showExport && (
            <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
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

      {/* Main Engineering Canvas Body with subtle 16px dot grid */}
      <div className="p-3.5 sm:p-4 instrument-grid-bg">{children}</div>

      {footer && (
        <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
          {footer}
        </div>
      )}
    </section>
  );
}
