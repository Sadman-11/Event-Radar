'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  LayoutList,
  LayoutGrid,
  Calendar,
  X,
  DollarSign,
  Globe,
  MapPin,
  Flame,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { KbdBadge } from '@/components/ui/kbd-badge';

export type ViewMode = 'list' | 'grid' | 'calendar';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  formatFilter: string;
  onFormatChange: (format: string) => void;
  timeFilter: string;
  onTimeChange: (time: string) => void;
  priorityFilter: string;
  onPriorityChange: (priority: string) => void;
  isFreeOnly: boolean;
  onFreeOnlyToggle: () => void;
  categoryFilter: string;
  onCategoryChange: (category: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  totalCount: number;
  searchInputRef: React.RefObject<HTMLInputElement>;
}

export function FilterBar({
  searchQuery,
  onSearchChange,
  formatFilter,
  onFormatChange,
  timeFilter,
  onTimeChange,
  priorityFilter,
  onPriorityChange,
  isFreeOnly,
  onFreeOnlyToggle,
  categoryFilter,
  onCategoryChange,
  viewMode,
  onViewModeChange,
  totalCount,
  searchInputRef,
}: FilterBarProps) {
  // Mobile Collapsible Filters Drawer State
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Calculate active filter count
  const activeFilterCount =
    (formatFilter !== 'all' ? 1 : 0) +
    (timeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (priorityFilter === 'featured' ? 1 : 0) +
    (isFreeOnly ? 1 : 0);

  // Auto-collapse mobile filters when user scrolls down
  useEffect(() => {
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY + 30 && currentScrollY > 60) {
        // User is scrolling down, collapse mobile filters to unblock view
        setIsMobileFiltersOpen(false);
      }
      lastScrollY = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const resetAllFilters = () => {
    onFormatChange('all');
    onTimeChange('all');
    onCategoryChange('all');
    onPriorityChange('all');
    if (isFreeOnly) onFreeOnlyToggle();
  };

  const formats = [
    { id: 'all', label: 'All Formats' },
    { id: 'in_person', label: 'In-Person', icon: <MapPin className="w-3.5 h-3.5" /> },
    { id: 'virtual', label: 'Virtual', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'hybrid', label: 'Hybrid' },
  ];

  const horizons = [
    { id: 'all', label: 'Any Time' },
    { id: 'week', label: 'This Week' },
    { id: 'month', label: 'This Month' },
    { id: 'quarter', label: 'Next 90 Days' },
  ];

  const categories = [
    { id: 'all', label: 'All Categories' },
    { id: 'exams', label: '🎓 Exams & Quizzes' },
    { id: 'hackathons', label: '⚡ Hackathons & Contests' },
    { id: 'workshops', label: '🛠️ Workshops & Seminars' },
    { id: 'meetups', label: '👥 Meetups & Tech Talks' },
    { id: 'conferences', label: '🌐 Conferences' },
    { id: 'security', label: '🛡️ Security & CTF' },
  ];

  return (
    <div className="border-b border-border-default bg-surface/80 py-2.5 sm:py-3.5 px-4 sm:px-6 lg:px-8 sticky top-14 z-30 backdrop-blur-md transition-all shadow-xs">
      <div className="max-w-[1800px] mx-auto flex flex-col gap-2.5 sm:gap-3.5">
        {/* Row 1: Search, Mobile Filters Toggle & View Switcher */}
        <div className="flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0 max-w-lg">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search events, organizers, tags..."
              className="w-full h-10 sm:h-11 pl-9 sm:pl-10 pr-10 sm:pr-14 rounded-xl border border-border-default bg-canvas text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-border-focus focus:ring-2 focus:ring-accent/20 transition-all shadow-xs"
            />
            {searchQuery ? (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary p-1 rounded-lg hover:bg-subtle transition-colors"
                title="Clear Search"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-1 pointer-events-none">
                <KbdBadge>/</KbdBadge>
              </div>
            )}
          </div>

          {/* Mobile Filter Expand/Collapse Button (Visible on Mobile only) */}
          <button
            onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
            className={`md:hidden flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold transition-all shadow-xs shrink-0 ${
              isMobileFiltersOpen || activeFilterCount > 0
                ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent/30'
                : 'border-border-default bg-canvas text-text-secondary hover:text-text-primary'
            }`}
            aria-label="Toggle Filters"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
            {isMobileFiltersOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {/* View Switcher Controls */}
          <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-xl border border-border-default bg-canvas shadow-xs shrink-0">
            <button
              onClick={() => onViewModeChange('list')}
              title="Dense List View [1]"
              className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold active:scale-95 transition-all duration-150 ${
                viewMode === 'list'
                  ? 'bg-subtle text-text-primary shadow-xs'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <LayoutList className="w-4 h-4" />
              <span className="hidden sm:inline">List</span>
              <KbdBadge className="hidden sm:inline-flex text-[9px] h-4 px-1">1</KbdBadge>
            </button>

            <button
              onClick={() => onViewModeChange('grid')}
              title="Visual Grid View [2]"
              className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold active:scale-95 transition-all duration-150 ${
                viewMode === 'grid'
                  ? 'bg-subtle text-text-primary shadow-xs'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Grid</span>
              <KbdBadge className="hidden sm:inline-flex text-[9px] h-4 px-1">2</KbdBadge>
            </button>

            <button
              onClick={() => onViewModeChange('calendar')}
              title="Calendar View [3]"
              className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold active:scale-95 transition-all duration-150 ${
                viewMode === 'calendar'
                  ? 'bg-subtle text-text-primary shadow-xs'
                  : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Cal</span>
              <KbdBadge className="hidden sm:inline-flex text-[9px] h-4 px-1">3</KbdBadge>
            </button>
          </div>
        </div>

        {/* Row 2: Composable Filter Chips (Always visible on desktop, Collapsible on mobile) */}
        <div
          className={`flex-wrap items-center justify-between gap-3 text-xs md:flex ${
            isMobileFiltersOpen
              ? 'flex animate-in fade-in slide-in-from-top-2 pt-2.5 border-t border-border-default max-h-[60vh] overflow-y-auto'
              : 'hidden'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Priority / Featured Filter */}
            <button
              onClick={() => onPriorityChange(priorityFilter === 'featured' ? 'all' : 'featured')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-medium text-xs active:scale-95 transition-all duration-150 shadow-xs ${
                priorityFilter === 'featured'
                  ? 'border-amber-400 bg-amber-400/15 text-amber-500 font-bold ring-1 ring-amber-400/30'
                  : 'border-border-default bg-canvas text-text-secondary hover:border-border-focus hover:text-text-primary'
              }`}
              title="Filter by Priority / Featured events"
            >
              <Flame
                className={`w-3.5 h-3.5 ${
                  priorityFilter === 'featured' ? 'fill-amber-500 text-amber-500' : 'text-amber-500'
                }`}
              />
              <span>{priorityFilter === 'featured' ? '🔥 Featured Only' : 'Priority: All'}</span>
            </button>

            {/* Format Chips */}
            <div className="flex items-center gap-1 sm:border-l sm:border-r border-border-default sm:px-2 flex-wrap sm:flex-nowrap">
              {formats.map((f) => (
                <button
                  key={f.id}
                  onClick={() => onFormatChange(f.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-mono active:scale-95 transition-all duration-150 shadow-xs ${
                    formatFilter === f.id
                      ? 'border-accent bg-accent/15 text-accent font-semibold'
                      : 'border-border-muted bg-canvas text-text-secondary hover:border-border-default hover:text-text-primary'
                  }`}
                >
                  {f.icon}
                  <span>{f.label}</span>
                </button>
              ))}
            </div>

            {/* Time Horizon Filter */}
            <div className="flex items-center gap-1 flex-wrap sm:flex-nowrap">
              {horizons.map((h) => (
                <button
                  key={h.id}
                  onClick={() => onTimeChange(h.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono active:scale-95 transition-all duration-150 shadow-xs ${
                    timeFilter === h.id
                      ? 'border-accent bg-accent/15 text-accent font-semibold'
                      : 'border-border-muted bg-canvas text-text-secondary hover:border-border-default hover:text-text-primary'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>

            {/* Category Dropdown Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="h-8 px-3 rounded-xl border border-border-default bg-canvas text-text-secondary hover:border-border-focus text-xs font-mono focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all shadow-xs"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            {/* Free Admission Toggle */}
            <button
              onClick={onFreeOnlyToggle}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono active:scale-95 transition-all duration-150 shadow-xs ${
                isFreeOnly
                  ? 'border-success bg-success-surface text-success font-semibold ring-1 ring-success/30'
                  : 'border-border-default bg-canvas text-text-secondary hover:border-border-default hover:text-text-primary'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Free Admission</span>
            </button>

            {/* Reset All Filters Button (visible when active filters exist) */}
            {activeFilterCount > 0 && (
              <button
                onClick={resetAllFilters}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-danger/30 bg-danger/10 text-danger text-xs font-mono hover:bg-danger/20 transition-colors"
                title="Reset All Filters"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Result Count Metric & Mobile Done Button */}
          <div className="flex items-center justify-between w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-border-muted">
            <div className="font-mono text-xs text-text-muted bg-canvas px-3 py-1.5 rounded-xl border border-border-muted">
              <span className="text-text-primary font-bold">{totalCount}</span> events found
            </div>

            {/* Mobile Done / Close Button */}
            <button
              onClick={() => setIsMobileFiltersOpen(false)}
              className="md:hidden px-3 py-1.5 rounded-xl bg-accent text-white font-semibold text-xs transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
