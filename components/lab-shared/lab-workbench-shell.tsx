'use client';

import { units } from '@/lib/operations/catalog';
import { Analysis, Learn, type Chapters } from './study/workspace';
import type { Study } from '@/lib/study/model';
import { Guide } from './guided';
import type { Plan } from '@/lib/guided/notebook';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  Download,
  RotateCcw,
  Search, SlidersHorizontal,
  X,
} from 'lucide-react';
import { EntrolumeLogo } from '@/components/branding/entrolume-logo';
import { LAB_SWITCHER_ITEMS, type ActiveView } from '@/components/navbar';
import { ThemeToggleButton } from './studio-providers';
import { getNextTabIndex } from '@/lib/numeric-input';

export type WorkbenchLabId =
  | 'heat-exchanger'
  | 'fluid-mechanics'
  | 'reaction-engineering'
  | 'distillation'
  | 'thermodynamics'
  | 'process-control'
  | import('@/lib/operations/catalog').UnitId;

export type WorkbenchStageTab = 'simulate' | 'analyze' | 'learn';

export interface StudioShellNavContextValue {
  activeView: ActiveView;
  selectView: (view: ActiveView, sectionId?: string) => void;
  openCommandPalette: () => void;
}

export const StudioShellNavContext = createContext<StudioShellNavContextValue>({
  activeView: 'overview',
  selectView: () => {},
  openCommandPalette: () => {},
});

export function useStudioShellNav() {
  return useContext(StudioShellNavContext);
}

export interface WorkbenchPresetOption {
  id: string;
  label: string;
}

export interface LabWorkbenchShellProps {
  labId: WorkbenchLabId;
  labCode: string;
  labTitle: string;
  labShortTitle: string;
  presets?: WorkbenchPresetOption[];
  activePresetId?: string;
  onSelectPreset?: (presetId: string) => void;
  onSaveRun?: () => void;
  canSaveRun?: boolean;
  onExportCsv?: () => void;
  canExportCsv?: boolean;
  onReset: () => void;
  savedRunsCount?: number;
  /** Optional extra control placed inside the 48px Studio top bar (e.g. PVT / VLE module switch) */
  toolbarExtra?: React.ReactNode;
  /** Left docked control rail (`<LabParameterPanel />`) */
  parameterPanel: React.ReactNode;
  /** Validation alerts rendered cleanly above the active stage */
  alerts?: React.ReactNode;
  /** Primary Simulation Stage (KPI strip, Interactive Schematic, Primary Chart) */
  simulateContent: React.ReactNode;
  /** Analyze Stage (Experiment Challenge, Sensitivity & secondary charts, Saved Runs Comparison Table, CSV actions) */
  analyzeContent: React.ReactNode;
  /** Learn & Theory Stage (Model Assumptions, Progressive Theory Disclosure, Guided Inquiry) */
  learnContent: Chapters;
  study: Study;
  guide?: Plan;
  switchMode?: (id: string) => void;
  /** Optional subtle status cue on the Analyze tab when an experiment challenge is active or passed */
  analyzeExperimentStatus?: 'active' | 'passed';
  /** Optional externally controlled tab */
  activeTab?: WorkbenchStageTab;
  onTabChange?: (tab: WorkbenchStageTab) => void;
}

const objectives: Record<WorkbenchLabId,string> = {
  'mass-transfer': units[0].objective,
  'fluid-solid': units[1].objective,
  filtration: units[2].objective,
  drying: units[3].objective,
  evaporation: units[4].objective,
  humidification: units[5].objective,
  crystallization: units[6].objective,
  extraction: units[7].objective,
  electrochemistry: units[8].objective,
  catalysis: units[9].objective,
  adsorption: units[10].objective,
  balances: units[11].objective,
  'heat-exchanger': 'Vary flow or area and locate the smallest temperature approach.',
  'fluid-mechanics': 'Change the bore and trace how friction affects pump head.',
  'reaction-engineering': 'Compare conversion at the same reaction or residence time.',
  distillation: 'Adjust reflux and find the stages needed for both purities.',
  thermodynamics: 'Vary pressure to compare gas volumes or investigate a phase split.',
  'process-control': 'Tune the loop and compare tracking, overshoot and settling.',
};

const STAGE_TABS: {
  id: WorkbenchStageTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'simulate', label: 'Simulate', icon: Activity },
  { id: 'analyze', label: 'Analyze', icon: BarChart3 },
  { id: 'learn', label: 'Learn & Theory', icon: BookOpen },
];

function parseTabFromUrl(): WorkbenchStageTab {
  if (typeof window === 'undefined') return 'simulate';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tab');
  if (raw === 'analyze' || raw === 'learn' || raw === 'simulate') {
    return raw;
  }
  return 'simulate';
}

export function LabWorkbenchShell({
  labId,
  labCode,
  labTitle,
  labShortTitle,
  presets,
  activePresetId,
  onSelectPreset,
  onSaveRun,
  canSaveRun = true,
  onExportCsv,
  canExportCsv = true,
  onReset,
  savedRunsCount = 0,
  toolbarExtra,
  parameterPanel,
  alerts,
  simulateContent,
  analyzeContent,
  learnContent,
  study,
  guide,
  switchMode,
  analyzeExperimentStatus,
  activeTab: controlledTab,
  onTabChange,
}: LabWorkbenchShellProps) {
  const { selectView, openCommandPalette } = useStudioShellNav();
  const [internalTab, setInternalTab] = useState<WorkbenchStageTab>('simulate');
  const activeTab = controlledTab ?? internalTab;
  const [chapter, setChapter] = useState({ page: 0, key: 0 });

  const [adjusting,setAdjusting] = useState(false);
  const [labMenuOpen, setLabMenuOpen] = useState(false);
  const labMenuRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Save Run toast confirmation state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Sync initial tab from ?tab= on mount without resetting simulation state
  useEffect(() => {
    if (controlledTab) return;
    const initial = parseTabFromUrl();
    if (initial === 'simulate') return;
    const rafId = window.requestAnimationFrame(() => {
      setInternalTab(initial);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [controlledTab]);

  // Close lab dropdown on click outside or Escape
  useEffect(() => {
    if (!labMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (labMenuRef.current && !labMenuRef.current.contains(e.target as Node)) {
        setLabMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLabMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [labMenuOpen]);

  const setActiveTab = useCallback(
    (next: WorkbenchStageTab) => {
      if (onTabChange) {
        onTabChange(next);
      } else {
        setInternalTab(next);
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (next === 'simulate') {
          url.searchParams.delete('tab');
        } else {
          url.searchParams.set('tab', next);
        }
        window.history.replaceState(window.history.state, '', url.toString());
      }
    },
    [onTabChange]
  );

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const nextIdx = getNextTabIndex(idx, STAGE_TABS.length, e.key);
    if (nextIdx === null) return;
    e.preventDefault();
    const nextTab = STAGE_TABS[nextIdx].id;
    setActiveTab(nextTab);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleSaveRunClick = () => {
    if (!onSaveRun || !canSaveRun) return;
    onSaveRun();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(`Run #${savedRunsCount + 1} saved to Analyze comparison table`);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 4800);
  };

  const handleJumpToAnalyze = () => {
    setToastMessage(null);
    setActiveTab('analyze');
    window.setTimeout(() => {
      const target = document.getElementById('saved-runs-section');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      data-lab-accent={labId}
      data-testid={`workbench-${labId}`}
      className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      {/* 48px Studio Top Bar (Replaces marketing header inside lab views) */}
      <header
        className="sticky top-0 z-50 h-12 bg-white/95 dark:bg-slate-950/92 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800"
        data-testid="studio-topbar"
      >
        <div className="max-w-[1440px] mx-auto h-full px-3 sm:px-4 flex items-center justify-between gap-2">
          {/* Left: Brand Icon / Lab Switcher Dropdown + ⌘K */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => selectView('overview')}
              title="Back to Entrolume Overview"
              aria-label="Back to Entrolume Overview"
              data-testid="studio-home-button"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
            >
              <EntrolumeLogo variant="icon-only" size="xs" decorative />
            </button>

            <span
              aria-hidden="true"
              className="text-slate-300 dark:text-slate-700 font-light select-none"
            >
              /
            </span>

            {/* Lab Switcher Dropdown */}
            <div ref={labMenuRef} className="relative min-w-0">
              <button
                type="button"
                onClick={() => setLabMenuOpen((prev) => !prev)}
                aria-expanded={labMenuOpen}
                aria-haspopup="menu"
                aria-label={'Switch laboratory, current lab ' + labShortTitle}
                data-testid="studio-lab-switcher"
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer max-w-full sm:max-w-[min(100%,260px)]"
              >
                <span
                  className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0"
                  style={{
                    backgroundColor: 'var(--lab-accent-muted)',
                    color: 'var(--lab-accent)',
                  }}
                >
                  {labCode}
                </span>
                <span className="truncate">{labShortTitle}</span>
                <ChevronDown
                  className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              </button>

              {labMenuOpen && (
                <div
                  role="menu"
                  aria-label="Switch Virtual Laboratory"
                  className="absolute -left-10 sm:left-0 mt-1.5 w-64 max-h-[75dvh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 z-50"
                  data-testid="studio-lab-switcher-menu"
                >
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Virtual Laboratories
                  </div>
                  {LAB_SWITCHER_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isCurrent = item.id === labId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setLabMenuOpen(false);
                          selectView(item.id);
                        }}
                        className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono text-[11px] opacity-80">{item.code}</span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                  <div className="mt-1 pt-1 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLabMenuOpen(false);
                        selectView('directory');
                      }}
                      className="flex-1 text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      All Laboratories Directory
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openCommandPalette}
              title="Quick Switcher (⌘K / Ctrl+K)"
              aria-label="Open quick switcher (Command+K)"
              data-testid="studio-command-trigger"
              className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-3 h-3" aria-hidden="true" />
              <span>⌘K</span>
            </button>

            {toolbarExtra && <div className="hidden xl:flex items-center pl-1">{toolbarExtra}</div>}
          </div>

          {/* Right: Preset Selector + Save Run + Export CSV + Reset + Theme Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            {presets && presets.length > 0 && onSelectPreset && (
              <div className="hidden md:flex items-center">
                <label htmlFor={`preset-select-${labId}`} className="sr-only">
                  Load engineering scenario preset
                </label>
                <select
                  id={`preset-select-${labId}`}
                  value={activePresetId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) onSelectPreset(e.target.value);
                  }}
                  data-testid="studio-preset-select"
                  className="h-8 max-w-[210px] lg:max-w-[250px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/40 cursor-pointer truncate"
                >
                  <option value="">Load Preset…</option>
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onSaveRun && (
              <button
                type="button"
                onClick={handleSaveRunClick}
                disabled={!canSaveRun}
                title="Save current simulation run for comparison"
                data-testid="studio-save-run"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-opacity disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--lab-accent)',
                  color: 'var(--lab-accent-foreground)',
                }}
              >
                <BookmarkPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Save Run</span>
              </button>
            )}

            {onExportCsv && (
              <button
                type="button"
                onClick={onExportCsv}
                disabled={!canExportCsv}
                title="Export simulation data as CSV"
                data-testid="studio-export-csv"
                className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">CSV</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              title="Reset parameters to baseline"
              data-testid="studio-reset-button"
              className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <ThemeToggleButton compact />
          </div>
        </div>
      </header>

      {/* Mobile Compact Preset & Extra Slot Bar */}
      {(toolbarExtra || (presets && presets.length > 0 && onSelectPreset)) && (
        <div
          data-testid="studio-secondary-bar"
          className={`${toolbarExtra ? 'xl:hidden' : 'md:hidden'} border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2`}
        >
          {toolbarExtra && <div className="flex items-center">{toolbarExtra}</div>}
          {presets && presets.length > 0 && onSelectPreset && (
            <div className="md:hidden flex-1 min-w-[200px]">
              <select
                aria-label="Load engineering scenario preset"
                value={activePresetId ?? ''}
                onChange={(e) => {
                  if (e.target.value) onSelectPreset(e.target.value);
                }}
                className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="">Load Scenario Preset…</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Main Two-Column Flat Studio Workbench */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto border-x border-transparent 2xl:border-slate-200/80 2xl:dark:border-slate-800/80 bg-white dark:bg-slate-950">
        <div className="bench-layout grid grid-cols-1 lg:grid-cols-[minmax(340px,28%)_minmax(0,1fr)] items-start min-h-[calc(100vh-3rem)]">
          {/* Left Docked Continuous Control Rail (1px hairline vertical divider) */}
          <button type="button" className="lg:hidden sticky top-12 z-40 flex gap-2 items-center px-4 py-3 font-semibold text-sm border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" aria-expanded={adjusting} aria-controls="bench-parameters" onClick={(event) => {
              const workspace = event.currentTarget.parentElement;
              setAdjusting(!adjusting);
              if (workspace && workspace.getBoundingClientRect().top < 48) {
                workspace.scrollIntoView({block:'start', behavior:'instant'});
              }
            }}>
            <SlidersHorizontal size={16} /> {adjusting?(activeTab === 'simulate' ? 'Return to apparatus' : 'Return to workspace'):'Adjust parameters'}
            <ChevronDown className={adjusting?'ml-auto rotate-180':'ml-auto'} size={16}/>
          </button>
          <div id="bench-parameters" className={`${adjusting?'block':'hidden'} lg:block min-w-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 lg:sticky lg:top-12 lg:self-start lg:h-[calc(100vh-3rem)] lg:overflow-y-auto subtle-scrollbar`}>
            {parameterPanel}
          </div>

          {/* Right Stage Canvas + Tabbed Workspace */}
          <div className="bench-stage min-w-0 px-3.5 sm:px-5 lg:px-6 py-4 space-y-3.5">
            {/* Compact Studio Heading + Workbench Stage Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {labTitle.replace(' Virtual Laboratory','')}
                </h1>
                <p className="text-xs mt-1 text-slate-600 dark:text-slate-400">{objectives[labId]}</p>
              </div>

              <div
                role="tablist"
                aria-label={`${labShortTitle} Workbench Stages`}
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start sm:self-auto shrink-0"
                data-testid="workbench-stage-tabs"
              >
                {STAGE_TABS.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`stage-tab-${tab.id}`}
                      aria-selected={isSelected}
                      aria-controls={`stage-panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      data-testid={`stage-tab-${tab.id}`}
                      className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 ${
                        isSelected
                          ? 'text-slate-900 dark:text-white font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId={`workbench-stage-tab-pill-${labId}`}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700"
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="relative z-10">{tab.label}</span>
                      {tab.id === 'analyze' && analyzeExperimentStatus && (
                        <span
                          aria-label={
                            analyzeExperimentStatus === 'passed'
                              ? 'Experiment challenge passed'
                              : 'Experiment challenge active in Analyze'
                          }
                          title={
                            analyzeExperimentStatus === 'passed'
                              ? 'Experiment challenge passed'
                              : 'Experiment challenge active in Analyze'
                          }
                          data-testid="analyze-experiment-status"
                          className={`relative z-10 inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                            analyzeExperimentStatus === 'passed'
                              ? 'bg-emerald-500 dark:bg-emerald-400'
                              : 'bg-amber-500 dark:bg-amber-400'
                          }`}
                        />
                      )}
                      {tab.id === 'analyze' && savedRunsCount > 0 && (
                        <span
                          className="relative z-10 font-mono text-[11px] font-semibold tabular-nums"
                          style={{ color: 'var(--lab-accent)' }}
                          data-testid="analyze-runs-badge"
                        >
                          {savedRunsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Validation / Scientific Advisory Alerts */}
            {alerts}
            {guide && (
              <Guide
                plan={guide}
                switchMode={switchMode}
                study={study}
                open={(tab, page = 0) => {
                  if (tab === 'learn') setChapter((prev) => ({ page, key: prev.key + 1 }));
                  setAdjusting(false);
                  setActiveTab(tab);
                }}
              />
            )}

            {/* Active Stage Panel */}
            <div
              role="tabpanel"
              id={`stage-panel-${activeTab}`}
              aria-labelledby={`stage-tab-${activeTab}`}
              tabIndex={0}
              className="space-y-3.5 focus:outline-none min-w-0"
            >
              {activeTab === 'simulate' && simulateContent}
              {activeTab === 'analyze' && <Analysis study={study}>{analyzeContent}</Analysis>}
              {activeTab === 'learn' && (
                <Learn key={chapter.key} initialPage={chapter.page} study={study} chapters={learnContent} openAnalysis={() => {
                  setActiveTab('analyze');
                  window.scrollTo({ top: 0 });
                  tabRefs.current[1]?.focus({preventScroll: true});
                }} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Save Run Confirmation Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            data-testid="save-run-toast"
            className="fixed bottom-4 right-4 z-[110] max-w-sm rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 shadow-2xl px-3.5 py-3 flex items-center gap-3"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold leading-snug">{toastMessage}</div>
            </div>
            <button
              type="button"
              onClick={handleJumpToAnalyze}
              data-testid="toast-view-in-analyze"
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              View in Analyze
            </button>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
