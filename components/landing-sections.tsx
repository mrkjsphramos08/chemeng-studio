'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import { LABORATORY_MODULES, LabModule } from '@/lib/labs-data';
import { MathInline, MathText } from '@/components/lab-shared';
import { EntrolumeLogo } from './branding/entrolume-logo';
import { HeroDistillationCanvas } from './hero-distillation-canvas';

interface LandingSectionsProps {
  onOpenLab: (labId?: string) => void;
  onOpenDirectory: () => void;
}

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

export function LandingSections({ onOpenLab, onOpenDirectory }: LandingSectionsProps) {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-16 lg:space-y-20 pb-16">
      {/* 1. INTERACTIVE ENGINEERING HERO */}
      <section className="pt-8 pb-12 lg:pt-12 lg:pb-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Crisp Editorial Positioning & Actions */}
            <div className="lg:col-span-5 space-y-5">
              <h1 className="text-3xl sm:text-[2.65rem] font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] text-balance">
                First-Principles Chemical Engineering Workbenches.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                Manipulate SI operating variables across six deterministic process models—heat
                exchangers, pipe hydraulics, ideal reactors, McCabe–Thiele columns, Peng–Robinson
                thermodynamics, and FOPDT PID loops.
              </p>

              {/* Primary & Secondary Hero CTAs */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenDirectory}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-teal-700 hover:bg-teal-600 text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  data-testid="hero-browse-directory"
                >
                  Explore Laboratories
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('how-it-works-section')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  data-testid="hero-how-it-works"
                >
                  How It Works
                </button>
              </div>

              {/* Compact Quick-Jump Discipline Index */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                  {LABORATORY_MODULES.map((lab, idx) => (
                    <button
                      key={lab.id}
                      type="button"
                      onClick={() => onOpenLab(lab.id)}
                      className="inline-flex items-center gap-1.5 text-left text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer truncate py-0.5"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${getAccentDotClass(lab.iconName)}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="truncate font-medium">{lab.shortTitle}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Real Live Interactive Distillation Solver Canvas */}
            <div className="lg:col-span-7">
              <HeroDistillationCanvas onOpenLab={onOpenLab} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL ARCHITECTURAL LABORATORY DIRECTORY */}
      <section
        id="featured-labs-section"
        className="scroll-mt-20 max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
              Laboratory Index
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Six self-contained SI workbenches with live P&amp;ID schematics, parametric curves,
              scenario tables, and SVG/PNG/CSV export.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDirectory}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded"
          >
            Open Filterable Directory
            <Compass className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Hairline 6-Lab Architectural Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {LABORATORY_MODULES.map((module, idx) => (
            <article
              key={module.id}
              data-testid={`landing-lab-card-${module.id}`}
              className="bg-white dark:bg-slate-900 hover:bg-slate-50/75 dark:hover:bg-slate-800/40 transition-colors flex flex-col justify-between"
            >
              <button
                type="button"
                onClick={() => onOpenLab(module.id)}
                data-testid={`launch-lab-${module.id}`}
                className="w-full h-full p-5 flex flex-col justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${getAccentDotClass(module.iconName)}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                        /
                      </span>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                        {module.category}
                      </span>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-teal-700 dark:group-hover:text-teal-400 group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>

                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-slate-950 dark:text-white group-hover:text-teal-800 dark:group-hover:text-teal-300 transition-colors">
                      {module.shortTitle}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2">
                      <MathText text={module.description} />
                    </p>
                  </div>
                </div>

                {/* Governing Equation Line */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <div className="py-1.5 text-xs leading-normal text-slate-800 dark:text-slate-200 overflow-x-auto overflow-y-hidden no-scrollbar whitespace-nowrap">
                    {module.governingEquationLatex ? (
                      <MathInline latex={module.governingEquationLatex} className="leading-normal" />
                    ) : (
                      <span className="font-mono">{module.governingEquation}</span>
                    )}
                  </div>
                </div>
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 3. FOUR-STAGE WORKFLOW (THEME-NATIVE HAIRLINE BAND) */}
      <section
        id="how-it-works-section"
        className="scroll-mt-20 border-y border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-12 lg:py-16"
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              How Each Workbench Operates
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Every laboratory uses the same synchronized SI parameter rail, real-time solver,
              and verification structure.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                01 · Configure
              </div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                Set Operating Conditions
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Load a curated engineering preset or dial process variables with synchronized SI
                sliders and numeric inputs.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                02 · Simulate
              </div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                Observe Real-Time Responses
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Deterministic solvers recalculate outlet states, regime boundaries, and conservation
                residuals instantaneously.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                03 · Analyze
              </div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                Evaluate Specs &amp; Sensitivity
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Check design constraints, inspect parametric sweeps, compare saved runs, and export
                CSV data or vector SVG/PNG schematics.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 space-y-2">
              <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                04 · Verify
              </div>
              <h3 className="text-sm sm:text-base font-semibold tracking-tight text-slate-950 dark:text-white">
                Inspect Assumptions &amp; Proofs
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Work through guided engineering checks and expand numbered KaTeX derivations and
                model boundaries on demand.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. STUDENTS & ENGINEERING FACULTY */}
      <section
        id="educators-section"
        className="scroll-mt-20 max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5"
      >
        <div className="max-w-2xl space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-950 dark:text-white tracking-tight">
            Built for Students and Engineering Faculty
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Connect textbook conservation laws directly to interactive unit-operations behavior.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {/* For Students */}
          <div className="bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="space-y-0.5">
              <div className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                For Students
              </div>
              <h3 className="text-base sm:text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
                Physical Intuition &amp; Problem Verification
              </h3>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Boundary &amp; Limit Exploration:
                  </strong>{' '}
                  Test temperature cross, minimum reflux (<MathInline latex="R_{\min}" />),
                  cubic EOS roots, and PID saturation directly.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Transparent SI Outputs:
                  </strong>{' '}
                  Cross-check homework and design calculations against explicit First Law and
                  material-balance residuals.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Report-Ready Exports:
                  </strong>{' '}
                  Save scenario comparisons and download structured CSV datasets or vector SVG/PNG
                  schematics.
                </span>
              </li>
            </ul>
          </div>

          {/* For Educators */}
          <div className="bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="space-y-0.5">
              <div className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                For Educators &amp; Departments
              </div>
              <h3 className="text-base sm:text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
                Lecture Demonstrations &amp; Pre-Lab Preparation
              </h3>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Curated Operating Presets:
                  </strong>{' '}
                  Switch instantly between laminar/turbulent pipe flow, pinched columns, and
                  aggressive PID tuning during lectures.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Documented Model Scope:
                  </strong>{' '}
                  Every workbench states its physical assumptions, dimensionless numbers, and
                  applicable domain limits explicitly.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold text-slate-950 dark:text-white">
                    Specification Challenges:
                  </strong>{' '}
                  Structured engineering targets in every lab evaluate pass/fail constraints live as
                  students tune designs.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. FOOTER */}
      <footer className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 border-t border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8">
          <div className="md:col-span-5 space-y-2.5">
            <EntrolumeLogo
              variant="primary"
              size="md"
              ariaLabel="entrolume — Explore. Simulate. Understand."
            />
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              Deterministic chemical engineering virtual laboratories built around SI conservation
              laws and interactive unit-operations models.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Virtual Laboratories
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              {LABORATORY_MODULES.map((lab, idx) => (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => onOpenLab(lab.id)}
                  className="text-left hover:text-teal-700 dark:hover:text-teal-400 transition-colors py-0.5 cursor-pointer font-mono text-[11px]"
                >
                  0{idx + 1}. {lab.shortTitle}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Platform Navigation
            </div>
            <div className="flex flex-col gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={onOpenDirectory}
                className="text-left hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
              >
                All Laboratories Directory (6)
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works-section')}
                className="text-left hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
              >
                How Each Workbench Operates
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('educators-section')}
                className="text-left hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
              >
                For Students &amp; Educators
              </button>
              <Link
                href="/changelog"
                className="text-left hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                data-testid="footer-changelog-link"
              >
                Release Changelog
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            © {new Date().getFullYear()} Entrolume · Chemical Engineering Virtual Laboratories
          </div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            First-Principles SI Standard
          </div>
        </div>
      </footer>
    </div>
  );
}
