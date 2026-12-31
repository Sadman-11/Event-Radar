/** Sums behind /calendar and /me. Nothing here touches the database, so tests/dates.test.mjs can run it. */
import { HOUR, toInputs } from '@shared/time';
import type { Locale } from '@/i18n/config';
import { addDays, dayKey, weekday } from './format';
import type { EventView } from './events/types';

export const PRIVATE_KINDS = ['exam', 'quiz', 'assignment', 'personal', 'event'] as const;
export type PrivateKind = (typeof PRIVATE_KINDS)[number];

/** Minutes before the start. 0 is the start itself. */
export const REMINDERS = [1440, 120, 0] as const;
export const DEFAULT_OFFSETS: number[] = [1440, 120];

/** One row of `private_dates`. Only its owner can ever read it. */
export interface PrivateDate {
  id: string;
  kind: PrivateKind;
  title: string;
  startsAt: string;
  endsAt: string | null;
  place: string | null;
  note: string | null;
  offsets: number[];
}

interface Timed { startsAt: string; endsAt: string | null; kind?: PrivateKind }

/** Something with a time: an event, or one of the viewer's own dates. */
export type Entry = Timed & ({ own: PrivateDate; event?: undefined } | { event: EventView; own?: undefined });

export const ownEntry = (own: PrivateDate): Entry => ({ startsAt: own.startsAt, endsAt: own.endsAt, kind: own.kind, own });
export const eventEntry = (event: EventView): Entry => ({ startsAt: event.startsAt, endsAt: event.endsAt, event });
export const byStart = (a: Timed, b: Timed) => a.startsAt.localeCompare(b.startsAt);

/**
 * When something leaves the upcoming list. Someone running late still needs the room number, so a
 * date without an end stays for an hour. An assignment is over at its deadline. Same as the app.
 */
export function overAt({ startsAt, endsAt, kind }: Timed): number {
  const start = Date.parse(startsAt);
  const end = endsAt ? Date.parse(endsAt) : 0;
  if (end > start) return end;
  return kind === 'assignment' ? start : start + HOUR;
}

/** The Saturday that starts this day's week. */
export const weekStart = (day: string) => addDays(day, -((weekday(day) + 1) % 7));

export interface Groups<T> { today: T[]; tomorrow: T[]; week: T[]; later: T[]; past: T[] }

/** Soonest first. What is over comes separately, latest first. */
export function groupByDay<T extends Timed>(items: T[], now: Date): Groups<T> {
  const groups: Groups<T> = { today: [], tomorrow: [], week: [], later: [], past: [] };
  const today = dayKey(now);
  const tomorrow = addDays(today, 1);
  const friday = addDays(weekStart(today), 6);
  for (const item of [...items].sort(byStart)) {
    const day = dayKey(new Date(item.startsAt));
    if (overAt(item) <= now.getTime()) groups.past.unshift(item);
    else if (day <= today) groups.today.push(item);
    else if (day === tomorrow) groups.tomorrow.push(item);
    else if (day <= friday) groups.week.push(item);
    else groups.later.push(item);
  }
  return groups;
}

/** Hours after midnight that still belong to the evening before, so a concert until 1 AM is not on two days. */
const NIGHT = 6 * HOUR;

/** The first and last day something is on. */
export function daysOf(item: Timed): { first: string; last: string } {
  const first = dayKey(new Date(item.startsAt));
  const last = item.endsAt ? dayKey(new Date(Date.parse(item.endsAt) - NIGHT)) : first;
  return { first, last: last > first ? last : first };
}

/** Everything on each of these days. What started on an earlier day comes first. */
export function onDays<T extends Timed>(items: T[], days: string[]): Map<string, T[]> {
  const out = new Map(days.map((day): [string, T[]] => [day, []]));
  for (const item of [...items].sort(byStart)) {
    const { first, last } = daysOf(item);
    for (const day of days) if (day >= first && day <= last) out.get(day)?.push(item);
  }
  return out;
}

// The calendar's address ------------------------------------------------------------------------

/** The calendar goes this many months back and ahead. Without an end, search engines would follow "next" for ever. */
const REACH = 24;

export function addMonths(month: string, by: number): string {
  const [y = 0, m = 0] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export const inReach = (month: string, today: string) =>
  month >= addMonths(today.slice(0, 7), -REACH) && month <= addMonths(today.slice(0, 7), REACH);

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

export interface CalendarView {
  month: string;
  day: string;
  /** Phones show one week until somebody opens the month. */
  whole: boolean;
  /** Only what the viewer or their team is going to. */
  ours: boolean;
}

/** Reads the address and ignores what it does not recognise. A day decides its own month. */
export function parseCalendar(query: Record<string, string | string[] | undefined>, today: string): CalendarView {
  const flags = { whole: query.view === 'month', ours: query.show === 'ours' };
  if (isDay(query.day) && inReach(query.day.slice(0, 7), today)) return { month: query.day.slice(0, 7), day: query.day, ...flags };
  const month = typeof query.month === 'string' && isDay(`${query.month}-01`) && inReach(query.month, today) ? query.month : today.slice(0, 7);
  return { month, day: month === today.slice(0, 7) ? today : `${month}-01`, ...flags };
}

/** The address for a view. Today in its plain form is just `/calendar`. */
export function calendarPath({ month, day, whole, ours }: CalendarView, today: string): string {
  const query = new URLSearchParams();
  if (day !== today) {
    query.set('month', month);
    query.set('day', day);
  }
  if (whole) query.set('view', 'month');
  if (ours) query.set('show', 'ours');
  const text = query.toString();
  return text ? `/calendar?${text}` : '/calendar';
}

/** Whole weeks, Saturday to Friday, that cover the month. */
export function monthWeeks(month: string): string[][] {
  const weeks: string[][] = [];
  for (let day = weekStart(`${month}-01`); day.slice(0, 7) <= month; day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  return weeks;
}

/** "January 2027" */
export const monthName = (month: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));

/** What the form shows for a date that exists. */
export function formValues(date: PrivateDate): { date: string; time: string; endDate: string; endTime: string } {
  const start = toInputs(date.startsAt);
  const end = date.endsAt ? toInputs(date.endsAt) : { date: '', time: '' };
  return { ...start, endDate: end.date === start.date ? '' : end.date, endTime: end.time };
}
