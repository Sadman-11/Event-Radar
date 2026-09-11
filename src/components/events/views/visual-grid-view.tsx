'use client';

import React from 'react';
import Link from 'next/link';
import { Event } from '@/types/event';
import { MetadataChip } from '@/components/ui/metadata-chip';
import { TagPill } from '@/components/ui/tag-pill';
import { Bookmark, CalendarPlus, Globe, MapPin, Clock, Flame, PlusCircle } from 'lucide-react';
import { format } from 'date-fns';
import { generateGoogleCalendarUrl } from '@/lib/calendar/ics';
import { getTimeRemaining } from '@/lib/utils/time';

interface VisualGridViewProps {
  events: Event[];
  onSelectEvent: (event: Event) => void;
  savedEventIds: Set<string>;
  onToggleBookmark: (eventId: string, e: React.MouseEvent) => void;
  useUtc: boolean;
}

export function VisualGridView({
  events,
  onSelectEvent,
  savedEventIds,
  onToggleBookmark,
  useUtc,
}: VisualGridViewProps) {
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
    <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
      {events.map((event) => {
        const isSaved = savedEventIds.has(event.id);
        const startDate = new Date(event.start_time_utc);
        const timeRemaining = getTimeRemaining(event.start_time_utc, event.end_time_utc);

        const dateStr = useUtc
          ? `${startDate.getUTCFullYear()}-${String(startDate.getUTCMonth() + 1).padStart(2, '0')}-${String(
              startDate.getUTCDate()
            ).padStart(2, '0')}`
          : format(startDate, 'EEE, MMM d, yyyy');

        const timeStr = useUtc
          ? `${String(startDate.getUTCHours()).padStart(2, '0')}:${String(
              startDate.getUTCMinutes()
            ).padStart(2, '0')} UTC`
          : format(startDate, 'h:mm a');

        return (
          <div
            key={event.id}
            onClick={() => onSelectEvent(event)}
            className="group relative flex flex-col rounded-2xl border border-border-default bg-surface hover:border-accent/60 dark:hover:border-accent/50 hover:-translate-y-2 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.18),0_0_20px_0_rgba(59,130,246,0.12)] dark:hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85),0_0_25px_0_rgba(59,130,246,0.2)] active:scale-[0.98] active:translate-y-0 active:duration-75 active:shadow-md transition-all duration-300 ease-out cursor-pointer overflow-hidden shadow-sm transform-gpu"
          >
            {/* 16:9 Banner Media Container with Depth of Field & High-Contrast Overlay Badges */}
            <div className="relative aspect-[16/9] w-full bg-slate-950 overflow-hidden">
              {event.banner_image_url ? (
                <img
                  src={event.banner_image_url}
                  alt={event.title}
                  className="w-full h-full object-cover group-hover:scale-110 group-hover:brightness-105 transition-transform duration-500 ease-out"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 font-mono text-slate-400 text-xs">
                  EventRadar Media
                </div>
              )}

              {/* Dynamic Glare / Light Reflection Sheen on Hover */}
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.04] to-white/[0.12] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none z-10" />

              {/* Multi-Layer Depth Scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/50 pointer-events-none group-hover:opacity-85 transition-opacity duration-300" />

              {/* Top-Left Overlay Badges (Elevated Foreground Layer) */}
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10 group-hover:-translate-y-0.5 transition-transform duration-300">
                {/* Format Badge */}
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase font-bold tracking-wide shadow-lg backdrop-blur-md ${
                    event.format === 'virtual'
                      ? 'bg-blue-600 text-white'
                      : event.format === 'hybrid'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-900/95 text-white border border-white/25'
                  }`}
                >
                  {event.format.replace('_', ' ')}
                </span>

                {/* Free Badge */}
                {event.is_free && (
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-emerald-600 text-white shadow-lg">
                    FREE
                  </span>
                )}

                {/* FEATURED Badge: Solid Vibrant Amber with Pitch-Black Bold Text */}
                {event.is_featured && (
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-extrabold bg-amber-400 text-slate-950 shadow-lg flex items-center gap-1 border border-amber-300">
                    <Flame className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                    FEATURED
                  </span>
                )}
              </div>

              {/* Top-Right Bookmark Trigger (Floating Elevated Button) */}
              <button
                onClick={(e) => onToggleBookmark(event.id, e)}
                title={isSaved ? 'Remove Bookmark' : 'Bookmark Event'}
                className="absolute top-3 right-3 z-10 w-8 h-8 rounded-xl bg-slate-900/80 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:text-amber-400 hover:scale-115 active:scale-90 transition-all duration-150 shadow-lg"
              >
                <Bookmark className={`w-4 h-4 transition-transform ${isSaved ? 'fill-amber-400 text-amber-400 scale-110' : ''}`} />
              </button>

              {/* Bottom-Left Countdown / Time Left Badge (Elevated Foreground Layer) */}
              <div className="absolute bottom-3 left-3 z-10 group-hover:translate-x-1 group-hover:-translate-y-0.5 transition-transform duration-300">
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-bold shadow-lg backdrop-blur-md border ${
                    timeRemaining.isHappeningNow
                      ? 'bg-emerald-600 border-emerald-400 text-white animate-pulse'
                      : timeRemaining.isImminent
                      ? 'bg-amber-400 border-amber-300 text-slate-950'
                      : 'bg-slate-950/85 border-white/25 text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{timeRemaining.text}</span>
                </div>
              </div>
            </div>

            {/* Content Body - Crisp High-Contrast Typography */}
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div>
                {/* Date & Time Row */}
                <div className="flex items-center gap-2 mb-2.5">
                  <MetadataChip className="rounded-lg text-xs font-bold py-1 px-2.5">
                    {dateStr}
                  </MetadataChip>
                  <span className="font-mono text-xs text-text-secondary font-medium">{timeStr}</span>
                </div>

                {/* Title */}
                <h3 className="font-bold text-base sm:text-lg text-text-primary group-hover:text-accent transition-colors line-clamp-1 mb-1.5 tracking-tight">
                  {event.title}
                </h3>

                {/* Organizer */}
                {event.organizer && (
                  <p className="text-xs text-text-secondary mb-2.5 font-mono">
                    by <span className="text-text-primary font-semibold">{event.organizer.name}</span>
                  </p>
                )}

                {/* Description Excerpt */}
                <p className="text-sm text-text-secondary line-clamp-2 leading-relaxed">
                  {event.description}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {/* Location & Price */}
                <div className="flex items-center justify-between text-xs text-text-secondary pt-3 border-t border-border-default">
                  <div className="flex items-center gap-1.5 truncate font-mono font-medium">
                    {event.format === 'virtual' ? (
                      <span className="flex items-center gap-1 text-accent font-semibold">
                        <Globe className="w-3.5 h-3.5" /> Virtual Event
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 truncate text-text-primary">
                        <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" />
                        {event.location?.city ? `${event.location.city}, ${event.location.country_code}` : 'TBA'}
                      </span>
                    )}
                  </div>
                  {event.price_min_cents !== undefined && !event.is_free && (
                    <span className="font-mono text-xs text-text-primary font-bold bg-subtle px-2 py-0.5 rounded-lg border border-border-default">
                      ${(event.price_min_cents / 100).toFixed(0)}
                    </span>
                  )}
                </div>

                {/* Tags Cluster & Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-hidden flex-wrap">
                    {event.tags.slice(0, 3).map((t) => (
                      <TagPill key={t.id} name={t.slug} />
                    ))}
                  </div>

                  <a
                    href={generateGoogleCalendarUrl(event)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-2 rounded-xl border border-border-default hover:border-accent bg-surface hover:bg-subtle text-text-secondary hover:text-accent hover:scale-110 active:scale-90 transition-all duration-150 shadow-xs"
                    title="Add to Google Calendar"
                  >
                    <CalendarPlus className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
