'use client';

import React, { useState, useMemo } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { LABORATORY_MODULES, LabModule } from '@/lib/labs-data';
import { MathInline, MathText } from '@/components/lab-shared';

export type AvailableLabId =
  | 'heat-exchanger'
  | 'fluid-mechanics'
  | 'reaction-engineering'
  | 'distillation'
  | 'thermodynamics'
  | 'process-control'
  | import('@/lib/operations/catalog').UnitId;

interface LabsDirectoryProps {
  onOpenLab: (labId: AvailableLabId) => void;
}

type DisciplineFilter =
  | 'all'
  | 'transport'
  | 'reaction-separation'
  | 'advanced'
  | 'thermal'
  | 'units'
  | 'thermo-control';

const DISCIPLINE_TABS: {
  id: DisciplineFilter;
  label: string;
  labIds?: string[];
}[] = [
  { id: 'all', label: 'All Laboratories (18)' },
  { id: 'advanced', label: 'Advanced Chemical Engineering (4)', labIds: ['electrochemistry','catalysis','adsorption','balances'] },
  { id: 'thermal', label: 'Thermal & Separation Processes (4)', labIds: ['evaporation', 'humidification', 'crystallization', 'extraction'] },
  { id: 'units', label: 'Transport & Unit Operations (4)', labIds: ['mass-transfer', 'fluid-solid', 'filtration', 'drying'] },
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

function getAccentDotClass(iconName: LabModule['iconName']) {
  switch (iconName) {
    case 'flame':
      return 'bg-red-600 dark:bg-orange-400';
    case 'layers':
      return 'bg-indigo-600 dark:bg-indigo-400';
    case 'flask':
      return 'bg-emerald-600 dark:bg-emerald-400';
    case 'gauge':
      return 'bg-amber-600 dark:bg-amber-400';
    case 'waves':
      return 'bg-blue-600 dark:bg-sky-400';
    case 'sliders':
      return 'bg-sky-700 dark:bg-cyan-400';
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
      {/* Top Directory Header — Hairline Architectural Bar */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Chemical Engineering Virtual Laboratories
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base">
              Explore eighteen laboratories in transport, reaction engineering, separations, thermodynamics and process control.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-80 shrink-0">
            <label htmlFor="directory-search" className="sr-only">
              Search laboratories by topic or equation
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="directory-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lab, method, or equation..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 dark:focus:border-teal-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/30"
                data-testid="directory-search-input"
              />
            </div>
          </div>
        </div>

        {/* Discipline Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:border-slate-100'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                  data-testid={`directory-filter-${tab.id}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Showing {filteredModules.length} of {LABORATORY_MODULES.length} laboratories
          </div>
        </div>
      </div>

      {/* Architectural Hairline Laboratories Grid */}
      {filteredModules.length === 0 ? (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No virtual laboratories match &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setDiscipline('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-md bg-teal-700 text-white text-xs font-semibold hover:bg-teal-600 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {filteredModules.map((module) => {
            const labNumber =
              LABORATORY_MODULES.findIndex((item) => item.id === module.id) + 1;
            return (
              <article
                key={module.id}
                className="bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                data-testid={`directory-card-${module.id}`}
              >
                <div className="space-y-3">
                  {/* Index, Discipline Accent Pip & Category */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${getAccentDotClass(module.iconName)}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {String(labNumber).padStart(2,'0')}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        /
                      </span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                        {module.category}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {module.duration}
                    </span>
                  </div>

                  {/* Title & Scope */}
                  <div>
                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white leading-snug">
                      {module.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                      <MathText text={module.description} />
                    </p>
                  </div>

                  {/* Governing Equation */}
                  <div className="py-2.5 px-3 rounded-md bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs leading-normal text-slate-800 dark:text-slate-200 overflow-x-auto overflow-y-hidden no-scrollbar whitespace-nowrap">
                    {module.governingEquationLatex ? (
                      <MathInline latex={module.governingEquationLatex} className="leading-normal" />
                    ) : (
                      <span className="font-mono">{module.governingEquation}</span>
                    )}
                  </div>

                  {/* Topic Metadata */}
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    {module.keyTopics.map((topic, idx) => (
                      <React.Fragment key={topic}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                        )}
                        <span>{topic}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Launch Laboratory Action */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {module.level}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLab(module.id as AvailableLabId)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded px-1 py-0.5"
                    data-testid={`directory-launch-${module.id}`}
                  >
                    Open Workbench
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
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
