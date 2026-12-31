/** Sums behind the calendar. Days are counted as in dhaka.ts, and weeks run from Saturday to Friday. */
import { dayIndex, dayToDate, HOUR, weekStart } from './dhaka';

/** Hours after midnight that still belong to the evening before, so a concert until 1 AM is not on two days. */
const NIGHT = 6 * HOUR;

interface Timed {
  startsAt: string;
  endsAt?: string;
}

/** The month a day is in, counted from January of the year 0. */
export function monthOf(day: number): number {
  const date = dayToDate(day);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

export const firstDay = (month: number) => dayIndex(Date.UTC(Math.floor(month / 12), month % 12, 1));

/** Whole weeks that cover the month. */
export function monthDays(month: number): number[] {
  const start = weekStart(firstDay(month));
  const end = weekStart(firstDay(month + 1) - 1) + 6;
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/** The first and last day something is on. */
export function daysOf({ startsAt, endsAt }: Timed): [first: number, last: number] {
  const first = dayIndex(Date.parse(startsAt));
  return [first, Math.max(first, endsAt ? dayIndex(Date.parse(endsAt) - NIGHT) : first)];
}

/** Everything on each day, soonest first. What started on an earlier day comes first. */
export function byDay<T extends Timed>(items: T[]): Map<number, T[]> {
  const days = new Map<number, T[]>();
  for (const item of [...items].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))) {
    const [first, last] = daysOf(item);
    // Nothing here lasts longer than this. A wrong end date must not fill the calendar.
    for (let day = first; day <= Math.min(last, first + 60); day++) days.set(day, [...(days.get(day) ?? []), item]);
  }
  return days;
}
