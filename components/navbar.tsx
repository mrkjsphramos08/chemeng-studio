'use client';

import { units } from '@/lib/operations/catalog';
import React, { useEffect, useRef, useState } from 'react';
import {
  Droplets, Orbit, Funnel, Wind, Heater, Fan, Gem, Split, Zap, Network, CircleDot, Workflow,
  Flame,
  Waves,
  FlaskConical,
  Layers,
  Gauge,
  Sliders,
  Menu,
  X,
  ArrowRight,
  Search,
} from 'lucide-react';
import { EntrolumeLogo } from './branding/entrolume-logo';
import { ThemeToggleButton } from '@/components/lab-shared/studio-providers';

export type ActiveView =
  | 'overview'
  | 'directory'
  | 'heat-exchanger'
  | 'fluid-mechanics'
  | 'reaction-engineering'
  | 'distillation'
  | 'thermodynamics'
  | 'process-control'
  | import('@/lib/operations/catalog').UnitId;

interface NavbarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView, sectionId?: string) => void;
  onOpenCommandPalette?: () => void;
}

export const LAB_SWITCHER_ITEMS: {
  id: ActiveView;
  code: string;
  label: string;
  shortLabel: string;
  testId: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'heat-exchanger',
    code: '01',
    label: 'Heat Exchanger',
    shortLabel: 'Heat Exchanger',
    testId: 'nav-heat-exchanger',
    icon: Flame,
  },
  {
    id: 'fluid-mechanics',
    code: '02',
    label: 'Fluid Mechanics',
    shortLabel: 'Fluid Mechanics',
    testId: 'nav-fluid-mechanics',
    icon: Waves,
  },
  {
    id: 'reaction-engineering',
    code: '03',
    label: 'Reaction Engineering',
    shortLabel: 'Reaction Eng.',
    testId: 'nav-reaction-engineering',
    icon: FlaskConical,
  },
  {
    id: 'distillation',
    code: '04',
    label: 'Distillation',
    shortLabel: 'Distillation',
    testId: 'nav-distillation',
    icon: Layers,
  },
  {
    id: 'thermodynamics',
    code: '05',
    label: 'Thermodynamics',
    shortLabel: 'Thermodynamics',
    testId: 'nav-thermodynamics',
    icon: Gauge,
  },
  {
    id: 'process-control',
    code: '06',
    label: 'Process Control',
    shortLabel: 'Process Control',
    testId: 'nav-process-control',
    icon: Sliders,
  },
  ...units.map(({id, code, shortTitle}) => ({ id, code, label: shortTitle, shortLabel: shortTitle, testId: 'nav-'+id, icon: {
    'mass-transfer': Droplets, 'fluid-solid': Orbit, filtration: Funnel, drying: Wind,
    evaporation: Heater, humidification: Fan, crystallization: Gem, extraction: Split,
    electrochemistry: Zap, catalysis: Network, adsorption: CircleDot, balances: Workflow,
  }[id] })),
];

export function Navbar({
  activeView,
  onSelectView,
  onOpenCommandPalette,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);

  // Dismiss mobile/tablet drawer on Escape and return focus to toggle button
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleNav = (view: ActiveView, sectionId?: string) => {
    setMobileMenuOpen(false);
    onSelectView(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800">
      {/* Single 56px Marketing / Directory Top Bar */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Identity */}
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 rounded-lg shrink-0 cursor-pointer"
          data-testid="nav-brand"
          aria-label="Entrolume Home — Explore. Simulate. Understand."
        >
          <EntrolumeLogo
            variant="primary"
            size="md"
            decorative
            className="[&_svg]:h-[24px] [&_svg]:w-[123px] sm:[&_svg]:h-[28px] sm:[&_svg]:w-[143px]"
          />
        </button>

        {/* Zone 2: Primary Platform Navigation (4 clean single-line links) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => handleNav('overview')}
            aria-current={activeView === 'overview' ? 'page' : undefined}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeView === 'overview'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            data-testid="nav-overview"
          >
            Overview
          </button>

          <button
            type="button"
            onClick={() => handleNav('directory')}
            aria-current={activeView === 'directory' ? 'page' : undefined}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
              activeView === 'directory'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            data-testid="nav-directory"
          >
            Laboratories ({LAB_SWITCHER_ITEMS.length})
          </button>

          <button
            type="button"
            onClick={() => handleNav('overview', 'how-it-works-section')}
            className="px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            data-testid="nav-how-it-works"
          >
            How It Works
          </button>

          <button
            type="button"
            onClick={() => handleNav('overview', 'educators-section')}
            className="px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            data-testid="nav-educators"
          >
            For Educators
          </button>
        </nav>

        {/* Zone 3: Quick Switcher, Theme Toggle, Primary CTA & Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
              aria-label="Open quick laboratory switcher (Command+K)"
              data-testid="nav-command-trigger"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span className="hidden xl:inline">Jump to lab…</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                ⌘K
              </kbd>
            </button>
          )}

          <ThemeToggleButton compact />

          <button
            type="button"
            onClick={() => handleNav('directory')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-teal-700 hover:bg-teal-600 text-white transition-colors cursor-pointer"
            data-testid="nav-primary-cta"
          >
            Explore Laboratories
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="nav-mobile-drawer"
            data-testid="nav-mobile-toggle"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      <div
        id="nav-mobile-drawer"
        hidden={!mobileMenuOpen}
        className={
          mobileMenuOpen
            ? 'lg:hidden max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-4 shadow-lg'
            : 'hidden'
        }
        data-testid="nav-mobile-drawer"
      >
        <div className="space-y-1">
          <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <EntrolumeLogo variant="icon-only" size="xs" decorative />
            <span>Entrolume Platform</span>
          </div>
          <button
            type="button"
            onClick={() => handleNav('overview')}
            aria-current={activeView === 'overview' ? 'page' : undefined}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
              activeView === 'overview'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Platform Overview
          </button>
          <button
            type="button"
            onClick={() => handleNav('directory')}
            aria-current={activeView === 'directory' ? 'page' : undefined}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium ${
              activeView === 'directory'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Virtual Laboratories Directory ({LAB_SWITCHER_ITEMS.length})
          </button>
          <button
            type="button"
            onClick={() => handleNav('overview', 'how-it-works-section')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            How Entrolume Works
          </button>
          <button
            type="button"
            onClick={() => handleNav('overview', 'educators-section')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            For Students &amp; Educators
          </button>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Launch Virtual Laboratory
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {LAB_SWITCHER_ITEMS.map((item) => {
              const Icon = item.icon;
              const isSelected = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-left ${
                    isSelected
                      ? 'bg-teal-700 text-white font-semibold'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-teal-200' : 'text-teal-700 dark:text-teal-400'
                    }`}
                  />
                  <span className="font-mono text-[11px] opacity-90">
                    {item.code}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
