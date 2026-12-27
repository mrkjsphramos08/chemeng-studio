import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Compass } from 'lucide-react';
import { DEVELOPMENT_ROADMAP } from '@/lib/labs-data';
import { EntrolumeLogo } from '@/components/branding/entrolume-logo';
import { ThemeToggleButton } from '@/components/lab-shared/studio-providers';

export const metadata: Metadata = {
  title: 'Release Changelog | Entrolume',
  description:
    'Engineering release milestones and deterministic simulation updates across all eighteen Entrolume chemical engineering virtual laboratories.',
};

export default function ChangelogPage() {
  const releasedMilestones = DEVELOPMENT_ROADMAP.filter(
    (stage) => stage.status === 'Implemented' || stage.status === 'Current Phase'
  ).reverse();

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800">
        <div className="max-w-[1080px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg"
            aria-label="Back to Entrolume Home"
          >
            <EntrolumeLogo
              variant="primary"
              size="sm"
              decorative
            />
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/?view=directory"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              All Laboratories
            </Link>
            <ThemeToggleButton compact />
          </div>
        </div>
      </header>

      <main className="max-w-[1080px] mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
        <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Overview
          </Link>
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-widest text-teal-700 dark:text-teal-400">
              Entrolume Engineering Record
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Release Changelog
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
              Chronological record of deterministic SI solver modules, interactive schematics,
              mathematical typography, and studio workbench releases.
            </p>
          </div>
        </div>

        <ol className="space-y-5" data-testid="changelog-list">
          {releasedMilestones.map((stage) => (
            <li
              key={stage.phase}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-3 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/80">
                    {stage.phase}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {stage.title}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Released
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {stage.summary}
              </p>

              <ul className="space-y-1.5 pt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                {stage.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 shrink-0"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
