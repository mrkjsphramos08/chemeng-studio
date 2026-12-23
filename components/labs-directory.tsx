'use client';

import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  Flame,
  Layers,
  FlaskConical,
  Gauge,
  Waves,
  Sliders,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { LABORATORY_MODULES, LabModule } from '@/lib/labs-data';
import { MathText } from '@/components/lab-shared';

export type AvailableLabId =
  | 'heat-exchanger'
  | 'fluid-mechanics'
  | 'reaction-engineering'
  | 'distillation'
  | 'thermodynamics'
  | 'process-control';

interface LabsDirectoryProps {
  onOpenLab: (labId: AvailableLabId) => void;
}

type DisciplineFilter =
  | 'all'
  | 'transport'
  | 'reaction-separation'
  | 'thermo-control';

const DISCIPLINE_TABS: {
  id: DisciplineFilter;
  label: string;
  labIds?: string[];
}[] = [
  { id: 'all', label: 'All Laboratories (6)' },
  {
    id: 'transport',
    label: 'Transport & Hydraulics (2)',
    labIds: ['heat-exchanger', 'fluid-mechanics'],
  },
  {
    id: 'reaction-separation',
    label: 'Reaction & Separations (2)',
    labIds: ['reaction-engineering', 'distillation'],
  },
  {
    id: 'thermo-control',
    label: 'Thermodynamics & Control (2)',
    labIds: ['thermodynamics', 'process-control'],
  },
];

function getModuleIcon(iconName: LabModule['iconName']) {
  switch (iconName) {
    case 'flame':
      return <Flame className="w-5 h-5 text-red-600 dark:text-orange-400" />;
    case 'layers':
      return <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
    case 'flask':
      return <FlaskConical className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
    case 'gauge':
      return <Gauge className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
    case 'waves':
      return <Waves className="w-5 h-5 text-blue-600 dark:text-sky-400" />;
    case 'sliders':
      return <Sliders className="w-5 h-5 text-sky-600 dark:text-cyan-400" />;
  }
}

export function LabsDirectory({ onOpenLab }: LabsDirectoryProps) {
  const [discipline, setDiscipline] = useState<DisciplineFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredModules = useMemo(() => {
    const activeTab = DISCIPLINE_TABS.find((t) => t.id === discipline);
    return LABORATORY_MODULES.filter((m) => {
      if (activeTab?.labIds && !activeTab.labIds.includes(m.id)) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.shortTitle.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.keyTopics.some((t) => t.toLowerCase().includes(q)) ||
        m.searchKeywords.some((k) => k.toLowerCase().includes(q)) ||
        m.governingEquation.toLowerCase().includes(q)
      );
    });
  }, [discipline, searchQuery]);

  return (
    <section
      aria-label="Virtual Laboratories Directory"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6"
      data-testid="labs-directory-view"
    >
      {/* Top Directory Header */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-2xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-400">
              Entrolume Virtual Laboratory Library
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Chemical Engineering Virtual Laboratories
            </h1>
            <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base">
              Choose a laboratory to begin simulating in real time.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-80 shrink-0">
            <label htmlFor="directory-search" className="sr-only">
              Search laboratories by topic or equation
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="directory-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lab, method, or concept..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:border-teal-600 dark:focus:border-teal-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
                data-testid="directory-search-input"
              />
            </div>
          </div>
        </div>

        {/* Discipline Filter Controls */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter laboratories by chemical engineering discipline"
          >
            {DISCIPLINE_TABS.map((tab) => {
              const isSelected = discipline === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setDiscipline(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                  data-testid={`directory-filter-${tab.id}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono">
            <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <span>Showing {filteredModules.length} of 6 Laboratories</span>
          </div>
        </div>
      </div>

      {/* Laboratories Grid */}
      {filteredModules.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No virtual laboratories match &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setDiscipline('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-600 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredModules.map((module) => {
            const labNumber =
              LABORATORY_MODULES.findIndex((item) => item.id === module.id) + 1;
            return (
              <article
                key={module.id}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between transition-all hover:border-teal-600/70 dark:hover:border-teal-500/70 hover:shadow-xs"
                data-testid={`directory-card-${module.id}`}
              >
                <div className="space-y-3">
                  {/* Category & Lab Metadata */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0">
                        {getModuleIcon(module.iconName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 truncate">
                          {module.category}
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                          LAB 0{labNumber} · {module.level}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {module.duration}
                    </span>
                  </div>

                  {/* Title & Student-Facing Description */}
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {module.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                      <MathText text={module.description} />
                    </p>
                  </div>

                  {/* Topic Tags */}
                  <div className="pt-1 text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    {module.keyTopics.map((topic, idx) => (
                      <React.Fragment key={topic}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                        )}
                        <span className="text-slate-700 dark:text-slate-300">{topic}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Launch Laboratory Action */}
                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onOpenLab(module.id as AvailableLabId)}
                    className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    data-testid={`directory-launch-${module.id}`}
                  >
                    Launch Laboratory
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
