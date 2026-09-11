'use client';

import React from 'react';
import Link from 'next/link';
import { Event } from '@/types/event';
import { MetadataChip } from '@/components/ui/metadata-chip';
import { TagPill } from '@/components/ui/tag-pill';
import { Bookmark, Clock, Flame, Globe, MapPin, PlusCircle } from 'lucide-react';
import { format } from 'date-fns';
import { getTimeRemaining } from '@/lib/utils/time';

interface DenseListViewProps {
  events: Event[];
  selectedIndex: number;
  onSelectEvent: (event: Event, index: number) => void;
  savedEventIds: Set<string>;
  onToggleBookmark: (eventId: string, e: React.MouseEvent) => void;
  useUtc: boolean;
}

export function DenseListView({
  events,
  selectedIndex,
  onSelectEvent,
  savedEventIds,
  onToggleBookmark,
  useUtc,
}: DenseListViewProps) {
  if (events.length === 0) {
    return (
      <div className="py-24 text-center px-4 max-w-md mx-auto space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-surface border border-border-default flex items-center justify-center mx-auto text-text-muted shadow-xs">
          <Clock className="w-6 h-6 text-accent" />
        </div>
        <div className="space-y-1">
          <p className="font-mono text-sm font-semibold text-text-primary">No events on the radar</p>
          <p className="text-xs text-text-secondary leading-relaxed">
            There are currently no events matching your view. Submit your upcoming exams, quizzes, or hackathons, or configure automated feeds.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Link
            href="/submit"
            className="px-4 py-2 rounded-xl bg-accent text-white font-semibold text-xs hover:bg-accent/90 transition shadow-xs flex items-center gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Submit Event / Exam</span>
          </Link>
          <Link
            href="/admin?tab=sources"
            className="px-3.5 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle text-xs text-text-secondary transition"
          >
            Configure Sources
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-6 py-4 font-sans text-xs">
      <div className="rounded-2xl border border-border-default bg-surface/30 overflow-hidden shadow-sm">
        {/* Table Header Row */}
        <div className="bg-surface border-b border-border-default text-text-muted font-mono text-xs py-3 px-3 sm:px-4 2xl:px-6 flex items-center gap-3 sm:gap-4 2xl:gap-6 select-none">
          <div className="w-20 sm:w-28 2xl:w-36 shrink-0">Date</div>
          <div className="w-24 2xl:w-32 shrink-0 hidden sm:block">Countdown</div>
          <div className="flex-1 min-w-0">Event / Exam Title</div>
          <div className="w-36 2xl:w-56 shrink-0 hidden md:block">Organizer / Course</div>
          <div className="w-40 2xl:w-64 shrink-0 hidden lg:block">Location / Campus</div>
          <div className="w-24 2xl:w-28 shrink-0 hidden sm:block text-center">Format</div>
          <div className="w-20 2xl:w-28 shrink-0 hidden sm:block text-right">Price</div>
          <div className="w-36 2xl:w-60 shrink-0 hidden xl:block">Tags</div>
          <div className="w-8 sm:w-10 shrink-0 text-center">Save</div>
        </div>

        {/* Row Feed with Rounded Hover Rows */}
        <div className="divide-y divide-border-muted/70 bg-canvas/40">
          {events.map((event, index) => {
            const isSelected = selectedIndex === index;
            const isSaved = savedEventIds.has(event.id);
            const startDate = new Date(event.start_time_utc);
            const timeRemaining = getTimeRemaining(event.start_time_utc, event.end_time_utc);

            const dateStr = useUtc
              ? `${startDate.getUTCFullYear()}-${String(startDate.getUTCMonth() + 1).padStart(2, '0')}-${String(
                  startDate.getUTCDate()
                ).padStart(2, '0')}`
              : format(startDate, 'MMM d, yyyy');

            const timeStr = useUtc
              ? `${String(startDate.getUTCHours()).padStart(2, '0')}:${String(
                  startDate.getUTCMinutes()
                ).padStart(2, '0')} UTC`
              : format(startDate, 'HH:mm');

            return (
              <div
                key={event.id}
                onClick={() => onSelectEvent(event, index)}
                className={`flex items-center gap-3 sm:gap-4 2xl:gap-6 px-3 sm:px-4 2xl:px-6 py-3 sm:py-3.5 2xl:py-4 cursor-pointer transition-all duration-200 group transform-gpu ${
                  isSelected
                    ? 'bg-subtle/90 ring-1 ring-inset ring-accent translate-x-1 shadow-sm'
                    : 'hover:bg-subtle/70 hover:translate-x-1.5 hover:shadow-xs'
                } active:scale-[0.99] active:translate-x-0.5 active:duration-75`}
              >
                {/* Date Chip */}
                <div className="w-20 sm:w-28 2xl:w-36 shrink-0 flex flex-col">
                  <span className="font-mono text-xs 2xl:text-sm font-semibold text-text-primary">{dateStr}</span>
                  <span className="font-mono text-[10px] 2xl:text-xs text-text-muted">{timeStr}</span>
                </div>

                {/* Time Remaining / Countdown Badge */}
                <div className="w-24 2xl:w-32 shrink-0 hidden sm:flex items-center">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] 2xl:text-xs font-mono ${
                      timeRemaining.isHappeningNow
                        ? 'bg-success/15 text-success font-semibold border border-success/30 animate-pulse'
                        : timeRemaining.isImminent
                        ? 'bg-warning/15 text-warning font-semibold border border-warning/30'
                        : 'bg-surface text-text-muted border border-border-muted'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>{timeRemaining.shortText}</span>
                  </span>
                </div>

                {/* Title & Mobile Metadata */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 overflow-hidden">
                    <span className="font-semibold text-xs sm:text-sm 2xl:text-base text-text-primary group-hover:text-accent transition-colors truncate">
                      {event.title}
                    </span>
                    {event.is_featured && (
                      <span className="shrink-0 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-mono text-[9px] font-extrabold shadow-xs">
                        <Flame className="w-2.5 h-2.5 fill-slate-950 text-slate-950" />
                        <span className="hidden xs:inline">FEATURED</span>
                      </span>
                    )}
                  </div>

                  {/* Mobile Sub-line: Format & Price cleanly positioned under title without horizontal crowding */}
                  <div className="flex sm:hidden items-center gap-1.5 mt-0.5 text-[10px] font-mono">
                    <span
                      className={`font-bold uppercase tracking-wider ${
                        event.format === 'virtual'
                          ? 'text-blue-500'
                          : event.format === 'hybrid'
                          ? 'text-purple-500'
                          : 'text-text-secondary'
                      }`}
                    >
                      {event.format.replace('_', ' ')}
                    </span>
                    <span className="text-text-muted">•</span>
                    {event.is_free ? (
                      <span className="text-emerald-500 font-bold">FREE</span>
                    ) : (
                      <span className="text-text-primary font-semibold">
                        ${((event.price_min_cents || 0) / 100).toFixed(0)}
                      </span>
                    )}
                    {timeRemaining.isHappeningNow && (
                      <>
                        <span className="text-text-muted">•</span>
                        <span className="text-emerald-500 font-bold animate-pulse">LIVE</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Organizer */}
                <div className="w-36 2xl:w-56 shrink-0 hidden md:block text-text-secondary truncate text-xs 2xl:text-sm font-mono">
                  {event.organizer?.name || '—'}
                </div>

                {/* Location */}
                <div className="w-40 2xl:w-64 shrink-0 hidden lg:flex items-center gap-1.5 text-text-secondary truncate text-xs 2xl:text-sm">
                  {event.format === 'virtual' ? (
                    <span className="flex items-center gap-1 text-accent font-mono text-xs 2xl:text-sm font-semibold">
                      <Globe className="w-3.5 h-3.5" /> Virtual
                    </span>
                  ) : (
                    <span className="truncate flex items-center gap-1.5 font-mono text-xs 2xl:text-sm text-text-primary">
                      <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" />
                      {event.location?.venue_name ? `${event.location.venue_name}, ${event.location.city}` : event.location?.city ? `${event.location.city}, ${event.location.country_code}` : 'Dhaka, BD'}
                    </span>
                  )}
                </div>

                {/* Format Badge (Desktop / Tablet) */}
                <div className="w-24 2xl:w-28 shrink-0 hidden sm:block text-center">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] 2xl:text-xs font-mono uppercase font-bold tracking-wide ${
                      event.format === 'virtual'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-300 dark:border-blue-700'
                        : event.format === 'hybrid'
                        ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-300 dark:border-purple-700'
                        : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {event.format.replace('_', ' ')}
                  </span>
                </div>

                {/* Price (Desktop / Tablet) */}
                <div className="w-20 2xl:w-28 shrink-0 hidden sm:block text-right font-mono text-xs 2xl:text-sm">
                  {event.is_free ? (
                    <span className="px-2 py-0.5 rounded-md bg-success/15 border border-success/30 text-success font-semibold">
                      FREE
                    </span>
                  ) : (
                    <span className="text-text-primary font-medium">
                      {event.currency === 'BDT' || !event.currency ? '৳' : '$'}{((event.price_min_cents || 0) / 100).toFixed(0)}
                    </span>
                  )}
                </div>

                {/* Tags */}
                <div className="w-36 2xl:w-60 shrink-0 hidden xl:flex items-center gap-1.5 overflow-hidden">
                  {event.tags.slice(0, 3).map((t) => (
                    <TagPill key={t.id} name={t.slug} />
                  ))}
                  {event.tags.length > 3 && (
                    <span className="text-[10px] font-mono text-text-muted">
                      +{event.tags.length - 3}
                    </span>
                  )}
                </div>

                {/* Bookmark Action */}
                <div className="w-10 shrink-0 text-center">
                  <button
                    onClick={(e) => onToggleBookmark(event.id, e)}
                    title={isSaved ? 'Remove Bookmark' : 'Bookmark Event (S)'}
                    className={`p-2 rounded-xl hover:bg-subtle hover:scale-110 active:scale-90 transition-all duration-150 ${
                      isSaved ? 'text-accent' : 'text-text-muted hover:text-text-primary'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 transition-transform ${isSaved ? 'fill-accent text-accent scale-110' : ''}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
