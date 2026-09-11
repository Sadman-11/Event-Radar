'use client';

import React, { useState } from 'react';
import { Event } from '@/types/event';
import { MetadataChip } from '@/components/ui/metadata-chip';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, MapPin, Globe } from 'lucide-react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
  addMonths,
  subMonths,
  getDay,
} from 'date-fns';

interface CalendarViewProps {
  events: Event[];
  onSelectEvent: (event: Event) => void;
  useUtc: boolean;
}

export function CalendarView({ events, onSelectEvent }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(() => new Date());

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Leading empty days for Sunday-aligned grid
  const startDayOfWeek = getDay(monthStart);
  const leadingDays = Array.from({ length: startDayOfWeek });

  // Map events to days
  const eventsByDay = new Map<string, Event[]>();
  events.forEach((event) => {
    const key = format(new Date(event.start_time_utc), 'yyyy-MM-dd');
    if (!eventsByDay.has(key)) {
      eventsByDay.set(key, []);
    }
    eventsByDay.get(key)!.push(event);
  });

  const selectedDayEvents = selectedDay
    ? eventsByDay.get(format(selectedDay, 'yyyy-MM-dd')) || []
    : [];

  return (
    <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row gap-4">
      {/* Main Calendar Grid */}
      <div className="flex-1 rounded-lg border border-border-default bg-surface p-4">
        {/* Month Header Controls */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-accent" />
            <h2 className="font-semibold text-sm text-text-primary font-mono">
              {format(currentMonth, 'MMMM yyyy')}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-1 rounded-xs border border-border-default hover:bg-subtle text-text-secondary hover:text-text-primary transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentMonth(new Date('2026-08-01'))}
              className="px-2 py-0.5 rounded-xs border border-border-default font-mono text-[11px] text-text-secondary hover:bg-subtle"
            >
              Today
            </button>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-1 rounded-xs border border-border-default hover:bg-subtle text-text-secondary hover:text-text-primary transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Day of Week Header */}
        <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] text-text-muted mb-1 pb-1 border-b border-border-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Month Grid Cells */}
        <div className="grid grid-cols-7 gap-1">
          {/* Leading empty spacers */}
          {leadingDays.map((_, i) => (
            <div key={`lead-${i}`} className="min-h-[84px] rounded-xs bg-canvas/30 opacity-25" />
          ))}

          {/* Actual days */}
          {daysInMonth.map((day) => {
            const dayKey = format(day, 'yyyy-MM-dd');
            const dayEvents = eventsByDay.get(dayKey) || [];
            const isSelected = selectedDay && isSameDay(day, selectedDay);
            const count = dayEvents.length;

            return (
              <div
                key={dayKey}
                onClick={() => setSelectedDay(day)}
                className={`min-h-[84px] p-1.5 rounded-lg border transition-all duration-150 cursor-pointer flex flex-col justify-between transform-gpu ${
                  isSelected
                    ? 'border-accent bg-accent/10 shadow-sm ring-1 ring-accent'
                    : 'border-border-muted hover:border-border-default hover:bg-subtle/50 bg-canvas hover:-translate-y-0.5 hover:shadow-xs'
                } active:scale-[0.97] active:duration-75`}
              >
                {/* Day Number and Density Indicator */}
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isSelected ? 'text-accent' : 'text-text-secondary'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>

                  {/* Heat Density Indicator */}
                  {count > 0 && (
                    <div className="flex items-center gap-1">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          count >= 3 ? 'bg-danger' : count === 2 ? 'bg-warning' : 'bg-accent'
                        }`}
                      />
                      <span className="font-mono text-[9px] text-text-muted">{count}</span>
                    </div>
                  )}
                </div>

                {/* Inline Event Chips */}
                <div className="flex flex-col gap-1 mt-1 overflow-hidden">
                  {dayEvents.slice(0, 2).map((evt) => (
                    <div
                      key={evt.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(evt);
                      }}
                      className="px-1.5 py-0.5 rounded-md bg-surface border border-border-default font-mono text-[10px] text-text-primary hover:border-accent hover:text-accent hover:scale-[1.02] active:scale-95 transition-all duration-150 truncate shadow-xs"
                    >
                      {evt.title}
                    </div>
                  ))}
                  {count > 2 && (
                    <span className="font-mono text-[9px] text-text-muted">
                      +{count - 2} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda Drawer (320px fixed) */}
      <div className="w-full lg:w-80 rounded-lg border border-border-default bg-surface p-4 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-border-muted mb-3">
          <h3 className="font-semibold text-xs text-text-primary font-mono">
            Agenda — {selectedDay ? format(selectedDay, 'EEE, MMM d, yyyy') : 'Select a day'}
          </h3>
          <span className="font-mono text-[11px] text-text-muted">
            {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5">
          {selectedDayEvents.length === 0 ? (
            <div className="py-12 text-center text-text-muted text-xs font-mono">
              No technical events scheduled on this date.
            </div>
          ) : (
            selectedDayEvents.map((evt) => (
              <div
                key={evt.id}
                onClick={() => onSelectEvent(evt)}
                className="p-3 rounded-xl border border-border-default bg-canvas hover:border-accent hover:translate-x-1.5 hover:shadow-sm cursor-pointer transition-all duration-200 active:scale-[0.98] active:duration-75 transform-gpu"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-mono text-[10px] text-accent font-semibold uppercase">
                    {evt.format.replace('_', ' ')}
                  </span>
                  <span className="font-mono text-[10px] text-text-muted">
                    {format(new Date(evt.start_time_utc), 'HH:mm')} UTC
                  </span>
                </div>
                <h4 className="font-medium text-xs text-text-primary mb-1 line-clamp-1">
                  {evt.title}
                </h4>
                <div className="flex items-center gap-1 text-[11px] text-text-secondary font-mono">
                  {evt.format === 'virtual' ? (
                    <span className="flex items-center gap-1">
                      <Globe className="w-3 h-3 text-accent" /> Virtual
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-text-muted" />
                      {evt.location?.city || 'TBA'}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
