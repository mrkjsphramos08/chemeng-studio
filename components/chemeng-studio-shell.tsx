'use client';

import {unitIds, type UnitId} from '@/lib/operations/catalog';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Navbar, ActiveView } from '@/components/navbar';
import { LandingSections } from '@/components/landing-sections';
import { LabsDirectory, AvailableLabId } from '@/components/labs-directory';
import {
  CommandSwitcher,
  StudioShellNavContext,
} from '@/components/lab-shared';
import { buildViewUrl, parseViewFromSearch } from '@/lib/navigation';

function LabLoadingFallback() {
  return (
    <div className="mx-auto max-w-[1440px] border-x border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      <div className="h-12 w-full border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70 animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-4 h-[520px] lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 animate-pulse" />
        <div className="lg:col-span-8 p-5 space-y-4">
          <div className="h-20 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
          <div className="h-[360px] rounded-lg bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

const HeatExchangerLab = dynamic(
  () => import('@/components/heat-exchanger-lab').then((m) => m.HeatExchangerLab),
  { loading: () => <LabLoadingFallback /> }
);
const FluidMechanicsLab = dynamic(
  () => import('@/components/fluid-mechanics-lab').then((m) => m.FluidMechanicsLab),
  { loading: () => <LabLoadingFallback /> }
);
const ReactionEngineeringLab = dynamic(
  () => import('@/components/reaction-engineering-lab').then((m) => m.ReactionEngineeringLab),
  { loading: () => <LabLoadingFallback /> }
);
const DistillationLab = dynamic(
  () => import('@/components/distillation-lab').then((m) => m.DistillationLab),
  { loading: () => <LabLoadingFallback /> }
);
const ThermodynamicsLab = dynamic(
  () => import('@/components/thermodynamics-lab').then((m) => m.ThermodynamicsLab),
  { loading: () => <LabLoadingFallback /> }
);
const ProcessControlLab = dynamic(
  () => import('@/components/process-control-lab').then((m) => m.ProcessControlLab),
  { loading: () => <LabLoadingFallback /> }
);

const OperationsLab = dynamic(() => import('./operations/lab'), {loading: LabLoadingFallback});

interface ChemEngStudioShellProps {
  initialView: ActiveView;
}

const LAB_VIEWS = new Set<ActiveView>([
  'heat-exchanger',
  'fluid-mechanics',
  'reaction-engineering',
  'distillation',
  'thermodynamics',
  'process-control',
  ...unitIds,
]);

export function ChemEngStudioShell({ initialView }: ChemEngStudioShellProps) {
  const router = useRouter();
  const [activeView, setActiveView] = useState<ActiveView>(initialView);
  const [commandOpen, setCommandOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const isStudioLabView = LAB_VIEWS.has(activeView);

  // Sync with browser URL on mount and browser Back / Forward (popstate)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncFromLocation = () => {
      const parsed = parseViewFromSearch(window.location.search);
      const mapped: ActiveView = parsed === 'landing' ? 'overview' : parsed;
      setActiveView((prev) => (prev === mapped ? prev : mapped));
    };

    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  // Global ⌘K / Ctrl+K shortcut for quick switcher
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const handleSelectView = useCallback((view: ActiveView, sectionId?: string) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const nextUrl = buildViewUrl(view, sectionId);
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.pushState({ view, sectionId }, '', nextUrl);
      }

      if (sectionId) {
        setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  const handleOpenLab = useCallback(
    (labId?: string) => {
      const validLabId = (labId ?? 'heat-exchanger') as AvailableLabId;
      handleSelectView(validLabId);
    },
    [handleSelectView]
  );

  const handleOpenCommandPalette = useCallback(() => {
    setCommandOpen(true);
  }, []);

  const handleSkipToMain = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const mainEl = mainRef.current ?? document.getElementById('main-content');
    if (mainEl) {
      mainEl.focus({ preventScroll: false });
      mainEl.scrollIntoView({ block: 'start' });
    }
  };

  return (
    <StudioShellNavContext.Provider
      value={{
        activeView,
        selectView: handleSelectView,
        openCommandPalette: handleOpenCommandPalette,
      }}
    >
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-clip">
        <a
          href="#main-content"
          onClick={handleSkipToMain}
          data-testid="skip-to-main-link"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[130] focus:inline-flex focus:items-center focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg focus:ring-2 focus:ring-teal-400 focus:ring-offset-2 focus:outline-none"
        >
          Skip to main content
        </a>

        {/* Render marketing header ONLY on Overview and Directory views; Labs use the 48px Studio Top Bar */}
        {!isStudioLabView && (
          <Navbar
            activeView={activeView}
            onSelectView={handleSelectView}
            onOpenCommandPalette={handleOpenCommandPalette}
          />
        )}

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 min-w-0 focus:outline-none"
        >
          {activeView === 'overview' && (
            <LandingSections
              onOpenLab={handleOpenLab}
              onOpenDirectory={() => handleSelectView('directory')}
            />
          )}

          {activeView === 'directory' && (
            <LabsDirectory onOpenLab={handleOpenLab} />
          )}

          {activeView === 'heat-exchanger' && <HeatExchangerLab />}

          {activeView === 'fluid-mechanics' && <FluidMechanicsLab />}

          {activeView === 'reaction-engineering' && <ReactionEngineeringLab />}

          {activeView === 'distillation' && <DistillationLab />}

          {activeView === 'thermodynamics' && <ThermodynamicsLab />}

          {unitIds.includes(activeView as UnitId) && <OperationsLab key={activeView} id={activeView as UnitId} />}
          {activeView === 'process-control' && <ProcessControlLab />}
        </main>

        <CommandSwitcher
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          activeView={activeView}
          onSelectView={handleSelectView}
          onOpenChangelog={() => router.push('/changelog')}
        />
      </div>
    </StudioShellNavContext.Provider>
  );
}
