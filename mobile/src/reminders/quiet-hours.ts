import { DAY, HOUR, MINUTE, dhakaMidnight } from './dhaka';

/** Quiet hours run from 11 PM up to, but not including, 7 AM in Dhaka. */
const QUIET_START = 23 * HOUR;
const QUIET_END = 7 * HOUR;
/** Reminders that would ring in quiet hours go out at 10:45 PM instead. */
const LEAD = 15 * MINUTE;

export interface QuietWindow {
  start: number;
  /** Exclusive: 7:00 AM itself is no longer quiet. */
  end: number;
}

/** The quiet night that contains this moment, or null in the daytime. */
export function quietWindowAt(at: number): QuietWindow | null {
  const midnight = dhakaMidnight(at);
  if (at < midnight + QUIET_END) {
    return { start: midnight - DAY + QUIET_START, end: midnight + QUIET_END };
  }
  if (at >= midnight + QUIET_START) {
    return { start: midnight + QUIET_START, end: midnight + DAY + QUIET_END };
  }
  return null;
}

/**
 * When a reminder due at `dueAt` should ring. It keeps its time if the event
 * itself starts during that same night, because 10:45 PM could be hours early
 * for someone who is awake for it.
 */
export function applyQuietHours(dueAt: number, startsAt: number): number {
  const night = quietWindowAt(dueAt);
  if (!night) return dueAt;
  if (startsAt >= night.start && startsAt < night.end) return dueAt;
  return night.start - LEAD;
}
