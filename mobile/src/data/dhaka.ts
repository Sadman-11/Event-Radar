/**
 * All day and week sums use Dhaka time, whatever the phone's own time zone is.
 * Bangladesh is UTC+6 all year.
 */
import type { PlannerItem } from '../types';
import { DAY, DHAKA_OFFSET as DHAKA, HOUR } from '../../../shared/time';

export { DAY, HOUR, MINUTE, fromInputs, toInputs } from '../../../shared/time';

/** Days since 1 January 1970 (a Thursday), counted in Dhaka. */
export const dayIndex = (time: number) => Math.floor((time + DHAKA) / DAY);

/** Noon in Dhaka on that day, safe to pass to Intl. */
export const dayToDate = (day: number) => new Date(day * DAY - DHAKA + 12 * HOUR);

/** The Saturday that starts this day's week. Friday is the last day. */
export const weekStart = (day: number) => day - ((((day + 5) % 7) + 7) % 7);

type Timed = Pick<PlannerItem, 'kind' | 'startsAt' | 'endsAt'>;

/**
 * When an item leaves the upcoming list. Someone running late still needs the room number,
 * so a date without an end stays for an hour. An assignment is over at its deadline.
 */
export function overAt(item: Timed): number {
  const start = Date.parse(item.startsAt);
  const end = item.endsAt ? Date.parse(item.endsAt) : NaN;
  if (!Number.isNaN(end) && end > start) return end;
  return item.kind === 'assignment' ? start : start + HOUR;
}

export const isPast = (item: Timed, now: number) => overAt(item) <= now;

export interface Groups<T> {
  today: T[];
  tomorrow: T[];
  week: T[];
  later: T[];
  past: T[];
}

export function groupByDay<T extends Timed>(items: T[], now: number): Groups<T> {
  const groups: Groups<T> = { today: [], tomorrow: [], week: [], later: [], past: [] };
  const today = dayIndex(now);
  const lastOfWeek = weekStart(today) + 6;
  const byStart = [...items].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  for (const item of byStart) {
    if (isPast(item, now)) {
      groups.past.unshift(item);
      continue;
    }
    const day = dayIndex(Date.parse(item.startsAt));
    if (day <= today) groups.today.push(item);
    else if (day === today + 1) groups.tomorrow.push(item);
    else if (day <= lastOfWeek) groups.week.push(item);
    else groups.later.push(item);
  }
  return groups;
}
