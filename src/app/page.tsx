'use client';

import React, { useState, useEffect, useRef, useTransition, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Event } from '@/types/event';
import { EventRepository } from '@/lib/data/event-repository';
import { Header } from '@/components/navigation/header';
import { Footer } from '@/components/navigation/footer';
import { FilterBar, ViewMode } from '@/components/events/filter-bar';
import { DenseListView } from '@/components/events/views/dense-list-view';
import { VisualGridView } from '@/components/events/views/visual-grid-view';
import { CalendarView } from '@/components/events/views/calendar-view';
import { EventDetailModal } from '@/components/events/event-detail-modal';
import { ShortcutsModal } from '@/components/modals/shortcuts-modal';

function HomePageContent() {
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  // State from URL
  const initialView = (searchParams.get('view') as ViewMode) || 'list';
  const initialFormat = searchParams.get('format') || 'all';
  const initialCategory = searchParams.get('category') || 'all';
  const initialTime = searchParams.get('time') || 'all';
  const initialPriority = searchParams.get('priority') || 'all';
  const initialFreeOnly = searchParams.get('free') === 'true';
  const initialQuery = searchParams.get('q') || '';
  const initialSavedOnly = searchParams.get('saved') === 'true';

  const [viewMode, setViewMode] = useState<ViewMode>(initialView);
  const [formatFilter, setFormatFilter] = useState<string>(initialFormat);
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategory);
  const [timeFilter, setTimeFilter] = useState<string>(initialTime);
  const [priorityFilter, setPriorityFilter] = useState<string>(initialPriority);
  const [isFreeOnly, setIsFreeOnly] = useState<boolean>(initialFreeOnly);
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [savedOnly, setSavedOnly] = useState<boolean>(initialSavedOnly);

  // Timezone state
  const [useUtc, setUseUtc] = useState<boolean>(false);
  const [localTimezone, setLocalTimezone] = useState<string>('UTC');

  // Bookmarks state (localStorage backed)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  // UI state
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [inspectingEvent, setInspectingEvent] = useState<Event | null>(null);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Detect local browser timezone
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setLocalTimezone(tz);
    } catch {
      setLocalTimezone('UTC');
    }

    // Load saved bookmarks from localStorage
    try {
      const stored = localStorage.getItem('eventradar_saved');
      if (stored) {
        setSavedIds(new Set(JSON.parse(stored)));
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  // Update URL Search Parameters without full page reloads
  const updateUrlParams = (updates: Record<string, string | null>) => {
    startTransition(() => {
      const params = new URLSearchParams(window.location.search);
      Object.entries(updates).forEach(([k, v]) => {
        if (v === null || v === 'all' || v === '' || v === 'false') {
          params.delete(k);
        } else {
          params.set(k, v);
        }
      });
      const newQuery = params.toString();
      const newUrl = newQuery ? `/?${newQuery}` : '/';
      window.history.replaceState(null, '', newUrl);
    });
  };

  // Fetch events based on composable filters
  useEffect(() => {
    const fetchFilteredEvents = async () => {
      let dateStart: string | undefined;
      let dateEnd: string | undefined;

      const now = new Date();
      if (timeFilter === 'week') {
        dateStart = now.toISOString();
        const nextWeek = new Date();
        nextWeek.setDate(now.getDate() + 7);
        dateEnd = nextWeek.toISOString();
      } else if (timeFilter === 'month') {
        dateStart = now.toISOString();
        const nextMonth = new Date();
        nextMonth.setDate(now.getDate() + 30);
        dateEnd = nextMonth.toISOString();
      } else if (timeFilter === 'quarter') {
        dateStart = now.toISOString();
        const nextQuarter = new Date();
        nextQuarter.setDate(now.getDate() + 90);
        dateEnd = nextQuarter.toISOString();
      }

      const res = await EventRepository.getEvents({
        format: formatFilter,
        category: categoryFilter,
        priority: priorityFilter,
        is_free: isFreeOnly ? true : undefined,
        q: searchQuery,
        date_start: dateStart,
        date_end: dateEnd,
      });

      let finalEvents = res.events;
      if (savedOnly) {
        finalEvents = finalEvents.filter((e) => savedIds.has(e.id));
      }

      setEvents(finalEvents);
      setSelectedIndex(0);
    };

    fetchFilteredEvents();
  }, [formatFilter, categoryFilter, timeFilter, priorityFilter, isFreeOnly, searchQuery, savedOnly, savedIds]);

  // Handle Bookmarking
  const handleToggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      try {
        localStorage.setItem('eventradar_saved', JSON.stringify(Array.from(next)));
      } catch {
        // Safe fallback
      }
      return next;
    });
  };

  // Keyboard navigation listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if user is typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === '1') {
        setViewMode('list');
        updateUrlParams({ view: 'list' });
        return;
      }
      if (e.key === '2') {
        setViewMode('grid');
        updateUrlParams({ view: 'grid' });
        return;
      }
      if (e.key === '3') {
        setViewMode('calendar');
        updateUrlParams({ view: 'calendar' });
        return;
      }

      if (e.key === 'j') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, Math.max(0, events.length - 1)));
        return;
      }
      if (e.key === 'k') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }

      if (e.key === 'Enter') {
        if (events[selectedIndex]) {
          setInspectingEvent(events[selectedIndex]);
        }
        return;
      }

      if (e.key === 's') {
        if (events[selectedIndex]) {
          handleToggleBookmark(events[selectedIndex].id);
        }
        return;
      }

      if (e.key === 't') {
        setUseUtc((prev) => !prev);
        return;
      }

      if (e.key === '?') {
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setInspectingEvent(null);
        setIsShortcutsOpen(false);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [events, selectedIndex]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas transition-colors">
      {/* Global Navigation Header */}
      <Header
        useUtc={useUtc}
        onToggleTimezone={() => setUseUtc((prev) => !prev)}
        localTimezone={localTimezone}
        savedCount={savedIds.size}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      {/* Sticky Composable Filter Bar */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          updateUrlParams({ q });
        }}
        formatFilter={formatFilter}
        onFormatChange={(format) => {
          setFormatFilter(format);
          updateUrlParams({ format });
        }}
        timeFilter={timeFilter}
        onTimeChange={(time) => {
          setTimeFilter(time);
          updateUrlParams({ time });
        }}
        priorityFilter={priorityFilter}
        onPriorityChange={(priority) => {
          setPriorityFilter(priority);
          updateUrlParams({ priority });
        }}
        categoryFilter={categoryFilter}
        onCategoryChange={(category) => {
          setCategoryFilter(category);
          updateUrlParams({ category });
        }}
        isFreeOnly={isFreeOnly}
        onFreeOnlyToggle={() => {
          setIsFreeOnly((prev) => {
            const next = !prev;
            updateUrlParams({ free: next ? 'true' : null });
            return next;
          });
        }}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          setViewMode(mode);
          updateUrlParams({ view: mode });
        }}
        totalCount={events.length}
        searchInputRef={searchInputRef}
      />

      {/* Active View Container */}
      <main className="flex-1 pb-16">
        {viewMode === 'list' && (
          <div className="max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6">
            <DenseListView
              events={events}
              selectedIndex={selectedIndex}
              onSelectEvent={(evt, index) => {
                setSelectedIndex(index);
                setInspectingEvent(evt);
              }}
              savedEventIds={savedIds}
              onToggleBookmark={handleToggleBookmark}
              useUtc={useUtc}
            />
          </div>
        )}

        {viewMode === 'grid' && (
          <VisualGridView
            events={events}
            onSelectEvent={(evt) => setInspectingEvent(evt)}
            savedEventIds={savedIds}
            onToggleBookmark={handleToggleBookmark}
            useUtc={useUtc}
          />
        )}

        {viewMode === 'calendar' && (
          <CalendarView
            events={events}
            onSelectEvent={(evt) => setInspectingEvent(evt)}
            useUtc={useUtc}
          />
        )}
      </main>

      {/* Footer */}
      <Footer />

      {/* Event Detail Modal */}
      <EventDetailModal
        event={inspectingEvent}
        onClose={() => setInspectingEvent(null)}
        isSaved={inspectingEvent ? savedIds.has(inspectingEvent.id) : false}
        onToggleBookmark={(id) => handleToggleBookmark(id)}
        useUtc={useUtc}
      />

      {/* Keyboard Shortcuts Cheatsheet Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <HomePageContent />
    </Suspense>
  );
}
