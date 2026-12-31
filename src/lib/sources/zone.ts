/** Wall-clock times in any time zone, turned into moments. Days are counted from 1 January 1970, so sums with them are plain. */

export const DHAKA = 'Asia/Dhaka';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Outlook and Office 365 use Windows' own names. Only those with one clear meaning are here. */
const WINDOWS: Record<string, string> = {
  'Bangladesh Standard Time': 'Asia/Dhaka', 'India Standard Time': 'Asia/Kolkata', 'Singapore Standard Time': 'Asia/Singapore', 'Tokyo Standard Time': 'Asia/Tokyo',
  'GMT Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris',
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Pacific Standard Time': 'America/Los_Angeles',
};

const clocks = new Map<string, Intl.DateTimeFormat | null>();

function clockOf(zone: string): Intl.DateTimeFormat | null {
  let clock = clocks.get(zone);
  if (clock === undefined) {
    try {
      clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    } catch {
      clock = null;
    }
    // A feed can name as many zones as it likes.
    if (clocks.size > 500) clocks.clear();
    clocks.set(zone, clock);
  }
  return clock;
}

/** The name to use for a TZID, or null when nobody knows it. */
export function knownZone(tzid: string): string | null {
  const name = WINDOWS[tzid.trim()] ?? tzid.trim();
  return clockOf(name) ? name : null;
}

/** How far a zone is ahead of UTC at that moment. */
function offsetAt(zone: string, at: number): number {
  if (zone === 'UTC') return 0;
  const p = Object.fromEntries(clockOf(zone)!.formatToParts(at).map(({ type, value }) => [type, Number(value)])) as Record<string, number>;
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) - Math.floor(at / 1000) * 1000;
}

/**
 * RFC 5545: a time that happens twice when clocks go back means the first one, and a time that is
 * skipped when they go forward is read with the offset from before.
 */
export function toMoment(day: number, minutes: number, zone: string): number {
  const wall = day * DAY + minutes * MINUTE;
  const first = wall - offsetAt(zone, wall - DAY);
  if (first + offsetAt(zone, first) === wall) return first;
  const second = wall - offsetAt(zone, wall + DAY);
  return second + offsetAt(zone, second) === wall ? second : first;
}

/** The day on the calendar in that zone. */
export const dayIn = (zone: string, at: number) => Math.floor((at + offsetAt(zone, at)) / DAY);

/** A real day, or null for 30 February. */
export function dayNumber(year: number, month: number, day: number): number | null {
  const at = new Date(Date.UTC(year, month - 1, day));
  return year >= 1900 && year <= 2200 && at.getUTCMonth() === month - 1 && at.getUTCDate() === day ? at.getTime() / DAY : null;
}

export const dayText = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

/** 0 is Monday. */
export const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;
