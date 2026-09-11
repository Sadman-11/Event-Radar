'use client';

import React from 'react';
import Link from 'next/link';
import { Radio, Bookmark, PlusCircle, ShieldAlert, HelpCircle, Flame } from 'lucide-react';
import { MetadataChip } from '@/components/ui/metadata-chip';
import { ThemeToggle } from '@/components/ui/theme-toggle';

interface HeaderProps {
  useUtc: boolean;
  onToggleTimezone: () => void;
  localTimezone: string;
  savedCount: number;
  onOpenShortcuts: () => void;
}

export function Header({
  useUtc,
  onToggleTimezone,
  localTimezone,
  savedCount,
  onOpenShortcuts,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border-default bg-canvas/90 backdrop-blur-md transition-colors">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3 sm:gap-6 min-w-0">
          <Link href="/" className="flex items-center group shrink-0" title="EventRadar">
            <div className="relative h-13 sm:h-16 md:h-18 w-auto flex items-center justify-center group-hover:scale-105 transition-all shrink-0 py-1">
              {/* Dark Theme Logo */}
              <img
                src="/brand/logo_dark.png"
                alt="EventRadar"
                className="h-13 sm:h-16 md:h-18 w-auto object-contain hidden dark:block drop-shadow-md"
              />
              {/* Light Theme Logo */}
              <img
                src="/brand/logo_light.png"
                alt="EventRadar"
                className="h-13 sm:h-16 md:h-18 w-auto object-contain dark:hidden drop-shadow-md"
              />
            </div>
          </Link>

          {/* Timezone Switcher Chip */}
          <div className="hidden sm:flex items-center gap-1.5">
            <MetadataChip
              onClick={onToggleTimezone}
              active={useUtc}
              className="hover:border-accent transition-colors py-1 px-2.5 rounded-lg text-xs"
            >
              TZ: {useUtc ? 'UTC' : localTimezone.split('/')[1]?.replace('_', ' ') || localTimezone}
              <span className="text-[10px] opacity-75 font-mono ml-1">
                {useUtc ? '(UTC)' : '(Local)'}
              </span>
            </MetadataChip>
          </div>
        </div>

        {/* Navigation & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Saved Events Counter */}
          <Link
            href="/?saved=true"
            className="flex items-center gap-1.5 sm:gap-2 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-border-default bg-surface hover:bg-subtle text-text-secondary hover:text-text-primary text-xs font-medium transition-all shadow-sm"
            title="Saved Events"
          >
            <Bookmark className="w-4 h-4" />
            <span className="hidden md:inline">Bookmarks</span>
            {savedCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-accent/20 border border-accent/40 text-accent font-mono text-[11px] font-bold">
                {savedCount}
              </span>
            )}
          </Link>

          {/* Submit Event */}
          <Link
            href="/submit"
            className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-border-default bg-surface hover:bg-subtle text-text-secondary hover:text-text-primary text-xs font-medium transition-all shadow-sm"
            title="Submit Event"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Submit</span>
          </Link>

          {/* Admin Triage Dashboard */}
          <Link
            href="/admin"
            className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-warning/40 bg-warning/10 hover:bg-warning/20 text-text-primary text-xs font-medium transition-all shadow-sm"
            title="Admin Console"
          >
            <ShieldAlert className="w-4 h-4 text-warning" />
            <span className="hidden sm:inline">Admin</span>
          </Link>

          {/* Light / Dark Mode Toggle */}
          <ThemeToggle />

          {/* Shortcut Help Button */}
          <button
            onClick={onOpenShortcuts}
            className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-border-default bg-surface hover:bg-subtle text-text-muted hover:text-text-primary transition-all shadow-sm"
            title="Keyboard Shortcuts (?)"
            aria-label="Keyboard Shortcuts"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
