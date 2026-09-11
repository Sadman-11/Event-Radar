'use client';

import React, { useEffect } from 'react';
import { Event } from '@/types/event';
import { TagPill } from '@/components/ui/tag-pill';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  Globe,
  ExternalLink,
  Download,
  Bookmark,
  CalendarPlus,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import { format } from 'date-fns';
import {
  generateEventIcs,
  generateGoogleCalendarUrl,
  generateOutlookCalendarUrl,
} from '@/lib/calendar/ics';
import { getTimeRemaining } from '@/lib/utils/time';

interface EventDetailModalProps {
  event: Event | null;
  onClose: () => void;
  isSaved: boolean;
  onToggleBookmark: (id: string) => void;
  useUtc: boolean;
}

export function EventDetailModal({
  event,
  onClose,
  isSaved,
  onToggleBookmark,
  useUtc,
}: EventDetailModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 's' && event) onToggleBookmark(event.id);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onToggleBookmark, event]);

  if (!event) return null;

  const startDate = new Date(event.start_time_utc);
  const endDate = new Date(event.end_time_utc);
  const timeRemaining = getTimeRemaining(event.start_time_utc, event.end_time_utc);

  const localDateStr = `${format(startDate, 'EEEE, MMMM d, yyyy · h:mm a')} – ${format(
    endDate,
    'h:mm a'
  )}`;
  const utcDateStr = `${format(startDate, 'yyyy-MM-dd HH:mm')} – ${format(
    endDate,
    'HH:mm'
  )} UTC`;

  const handleDownloadIcs = () => {
    const icsContent = generateEventIcs(event);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${event.slug}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border border-border-default bg-surface shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ease-out"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-default bg-canvas/60">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-mono uppercase font-bold tracking-wide shadow-xs ${
                event.format === 'virtual'
                  ? 'bg-blue-600 text-white'
                  : event.format === 'hybrid'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-800 text-white dark:bg-slate-700'
              }`}
            >
              {event.format.replace('_', ' ')}
            </span>
            {event.is_free ? (
              <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-600 text-white shadow-xs">
                FREE ADMISSION
              </span>
            ) : (
              <span className="font-mono text-xs text-text-primary font-bold bg-surface px-3 py-1 rounded-xl border border-border-default shadow-xs">
                From ${( (event.price_min_cents || 0) / 100).toFixed(0)} {event.currency}
              </span>
            )}
            {event.is_featured && (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-extrabold bg-amber-400 text-slate-950 shadow-xs border border-amber-300">
                <Flame className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                FEATURED EVENT
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onToggleBookmark(event.id)}
              className={`p-2 rounded-xl border border-border-default hover:bg-subtle hover:scale-110 active:scale-90 transition-all duration-150 shadow-xs ${
                isSaved ? 'text-accent border-accent bg-accent/10' : 'text-text-muted hover:text-text-primary'
              }`}
              title="Bookmark Event (S)"
            >
              <Bookmark className={`w-4 h-4 transition-transform ${isSaved ? 'fill-accent text-accent scale-110' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl border border-border-default hover:bg-subtle hover:scale-110 active:scale-90 text-text-muted hover:text-text-primary transition-all duration-150 shadow-xs"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Time Remaining Callout Strip */}
        <div className={`px-6 py-2.5 border-b border-border-default flex items-center justify-between text-xs font-mono ${
          timeRemaining.isHappeningNow
            ? 'bg-success/15 text-success font-semibold'
            : timeRemaining.isImminent
            ? 'bg-warning/15 text-warning font-semibold'
            : 'bg-canvas/50 text-text-secondary'
        }`}>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>Status: <strong>{timeRemaining.text}</strong></span>
          </div>
          {timeRemaining.days > 0 && (
            <span className="text-text-muted hidden sm:inline">
              Countdown: {timeRemaining.days}d {timeRemaining.hours}h remaining
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
          {/* Banner Media if available */}
          {event.banner_image_url && (
            <div className="aspect-[21/9] w-full rounded-2xl overflow-hidden bg-subtle border border-border-default shadow-sm">
              <img
                src={event.banner_image_url}
                alt={event.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Title & Organizer */}
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2 tracking-tight">
              {event.title}
            </h2>
            {event.organizer && (
              <p className="text-sm text-text-muted font-mono flex items-center gap-1.5">
                Organized by{' '}
                <span className="text-text-secondary font-semibold">{event.organizer.name}</span>
                {event.organizer.is_verified && (
                  <span className="inline-flex items-center gap-0.5 text-xs text-accent font-semibold ml-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified Host
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Timing Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-canvas border border-border-default font-mono text-xs shadow-xs">
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="text-text-muted text-[10px] uppercase font-bold tracking-wider mb-0.5">
                  Local Timezone
                </div>
                <div className="text-text-primary font-medium text-xs leading-relaxed">
                  {localDateStr}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Globe className="w-4 h-4 text-text-muted shrink-0 mt-0.5" />
              <div>
                <div className="text-text-muted text-[10px] uppercase font-bold tracking-wider mb-0.5">
                  Universal Standard (UTC)
                </div>
                <div className="text-text-secondary text-xs leading-relaxed">
                  {utcDateStr}
                </div>
              </div>
            </div>
          </div>

          {/* Location & Venue */}
          {event.location && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-canvas border border-border-default text-xs text-text-secondary font-mono shadow-xs">
              <MapPin className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <div className="text-text-primary font-semibold text-sm">
                  {event.location.venue_name || event.location.city}
                </div>
                <div className="text-text-muted mt-0.5">
                  {event.location.address_street ? `${event.location.address_street}, ` : ''}
                  {event.location.city}, {event.location.country}
                </div>
              </div>
            </div>
          )}

          {/* Description */}
          <div className="pt-2 border-t border-border-default space-y-2">
            <h4 className="font-mono text-xs font-bold text-text-muted uppercase tracking-wider">
              Event Overview
            </h4>
            <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-line">
              {event.description}
            </p>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-2 pt-2">
            {event.tags.map((t) => (
              <TagPill key={t.id} name={t.slug} />
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-t border-border-default bg-canvas/80">
          {/* Calendar Export Triggers */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadIcs}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle hover:scale-105 active:scale-95 text-xs text-text-secondary hover:text-text-primary font-mono transition-all duration-150 shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>.ICS File</span>
            </button>

            <a
              href={generateGoogleCalendarUrl(event)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle hover:scale-105 active:scale-95 text-xs text-text-secondary hover:text-text-primary font-mono transition-all duration-150 shadow-xs"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Google Cal</span>
            </a>

            <a
              href={generateOutlookCalendarUrl(event)}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-default bg-surface hover:bg-subtle hover:scale-105 active:scale-95 text-xs text-text-secondary hover:text-text-primary font-mono transition-all duration-150 shadow-xs"
            >
              <Calendar className="w-4 h-4" />
              <span>Outlook</span>
            </a>
          </div>

          {/* Direct Website / Registration Links */}
          <div className="flex items-center gap-2">
            <a
              href={event.website_url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-5 py-2 rounded-xl border border-accent bg-accent text-white hover:bg-accent-hover hover:scale-105 active:scale-95 text-xs font-semibold transition-all duration-150 shadow-md hover:shadow-accent/25"
            >
              <span>Visit Official Site</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
