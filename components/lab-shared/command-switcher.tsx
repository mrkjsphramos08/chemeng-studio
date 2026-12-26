'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Compass,
  FileText,
  Home,
  Moon,
  Pause,
  Play,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { LAB_SWITCHER_ITEMS, type ActiveView } from '@/components/navbar';
import { useStudioMotion, useStudioTheme } from './studio-providers';

interface CommandItem {
  id: string;
  group: 'Laboratories' | 'Navigation' | 'Studio Preferences';
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export interface CommandSwitcherProps {
  open: boolean;
  onClose: () => void;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onOpenChangelog: () => void;
}

export function CommandSwitcher({
  open,
  onClose,
  activeView,
  onSelectView,
  onOpenChangelog,
}: CommandSwitcherProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { theme, toggleTheme } = useStudioTheme();
  const { effectiveMotionActive, toggleMotionPaused } = useStudioMotion();

  const items: CommandItem[] = useMemo(() => {
    const labItems: CommandItem[] = LAB_SWITCHER_ITEMS.map((lab) => ({
      id: `lab-${lab.id}`,
      group: 'Laboratories',
      title: `${lab.code} · ${lab.label}`,
      subtitle:
        activeView === lab.id
          ? 'Currently active laboratory'
          : 'Switch to virtual laboratory workbench',
      keywords: `${lab.code} ${lab.label} ${lab.shortLabel} ${lab.id}`,
      icon: lab.icon,
      onSelect: () => {
        onSelectView(lab.id);
        onClose();
      },
    }));

    const navItems: CommandItem[] = [
      {
        id: 'nav-overview',
        group: 'Navigation',
        title: 'Platform Overview',
        subtitle: 'Return to Entrolume landing page',
        keywords: 'home overview landing start',
        icon: Home,
        onSelect: () => {
          onSelectView('overview');
          onClose();
        },
      },
      {
        id: 'nav-directory',
        group: 'Navigation',
        title: 'Laboratories Directory (10)',
        subtitle: 'Browse and filter all chemical engineering labs',
        keywords: 'directory browse catalog search labs',
        icon: Compass,
        onSelect: () => {
          onSelectView('directory');
          onClose();
        },
      },
      {
        id: 'nav-changelog',
        group: 'Navigation',
        title: 'Release Changelog',
        subtitle: 'View engineering release milestones',
        keywords: 'changelog releases history updates',
        icon: FileText,
        onSelect: () => {
          onOpenChangelog();
          onClose();
        },
      },
    ];

    const prefItems: CommandItem[] = [
      {
        id: 'pref-theme',
        group: 'Studio Preferences',
        title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle studio workbench color scheme',
        keywords: 'theme dark light mode appearance',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'pref-motion',
        group: 'Studio Preferences',
        title: effectiveMotionActive
          ? 'Pause Schematic Animations'
          : 'Resume Schematic Animations',
        subtitle: 'Control physics-driven SVG flow animations',
        keywords: 'motion animation pause play reduced',
        icon: effectiveMotionActive ? Pause : Play,
        onSelect: () => {
          toggleMotionPaused();
          onClose();
        },
      },
    ];

    return [...labItems, ...navItems, ...prefItems];
  }, [
    activeView,
    effectiveMotionActive,
    onClose,
    onOpenChangelog,
    onSelectView,
    theme,
    toggleMotionPaused,
    toggleTheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  const safeSelectedIndex =
    filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setQuery('');
      setSelectedIndex(0);
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = filtered[safeSelectedIndex];
        if (item) item.onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filtered, onClose, open, safeSelectedIndex]);

  const groups: CommandItem['group'][] = [
    'Laboratories',
    'Navigation',
    'Studio Preferences',
  ];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Laboratory Switcher"
          data-testid="command-switcher-dialog"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16 }}
            className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
          >
            {/* Search Bar */}
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder="Jump to laboratory, page, or studio preference..."
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                data-testid="command-switcher-input"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close switcher"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[56vh] overflow-y-auto subtle-scrollbar p-2 space-y-2">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching laboratories or actions found.
                </div>
              ) : (
                groups.map((group) => {
                  const groupItems = filtered.filter((item) => item.group === group);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={group} className="space-y-0.5">
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {group}
                      </div>
                      {groupItems.map((item) => {
                        const globalIdx = filtered.indexOf(item);
                        const isHighlighted = globalIdx === safeSelectedIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={item.onSelect}
                            onMouseEnter={() => setSelectedIndex(globalIdx)}
                            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                              isHighlighted
                                ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-950 dark:text-teal-100'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                            }`}
                            data-testid={`command-item-${item.id}`}
                          >
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                                isHighlighted
                                  ? 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold truncate">{item.title}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {item.subtitle}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>↑↓ Navigate · ↵ Open</span>
              <span>ESC Close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
