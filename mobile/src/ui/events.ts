import { dayIndex, isPast } from '../data/dhaka';
import type { PublicEvent } from '../data/events';
import { goingTo, type Person, type TeamData } from '../data/team';
import type { Language } from './i18n';

/** "Register by 15 January", or undefined when nobody has said. */
export function deadlineText(e: PublicEvent, now: number, { t, f }: Language): string | undefined {
  if (!e.registerBy) return undefined;
  const at = Date.parse(e.registerBy);
  const days = dayIndex(at) - dayIndex(now);
  if (at <= now) return t.detail.registerClosed(f.shortDate(at));
  if (days === 0) return t.detail.registerToday(f.time(at));
  return days === 1 ? t.detail.registerTomorrow(f.time(at)) : t.detail.registerBy(f.shortDate(at));
}

export const eventIsPast = (e: PublicEvent, now: number) => isPast({ kind: 'event', startsAt: e.startsAt, ...(e.endsAt ? { endsAt: e.endsAt } : {}) }, now);

/** Today and the six days after it, then the rest. */
export function splitWeek(events: PublicEvent[], now: number): { soon: PublicEvent[]; later: PublicEvent[] } {
  const end = dayIndex(now) + 7;
  const isSoon = (e: PublicEvent) => dayIndex(Date.parse(e.startsAt)) < end;
  return { soon: events.filter(isSoon), later: events.filter((e) => !isSoon(e)) };
}

/** What the team is going to in the next 30 days. Cancelled events stay, so nobody turns up. The website does the same. */
export function teamPlans(events: PublicEvent[], team: TeamData, now: number, who?: string): PublicEvent[] {
  const last = dayIndex(now) + 29;
  return events.filter(
    (e) => !eventIsPast(e, now) && dayIndex(Date.parse(e.startsAt)) <= last && goingTo(team, e.id).some((p) => !who || p.id === who),
  );
}

export const personName = (person: Person, { t }: Language) => (person.me ? t.team.you : person.name || t.team.unnamed);

/** "You, Rafi and 3 others going", or undefined when nobody is. */
export function goingText(people: Person[], language: Language): string | undefined {
  const { t, f } = language;
  if (people.length === 0) return undefined;
  if (people.length === 1 && people[0]!.me) return t.team.youGoing;
  const names = people.map((p) => personName(p, language));
  const rest = names.length - 2;
  return t.team.going(f.list(rest > 1 ? [...names.slice(0, 2), t.team.others(f.number(rest), rest)] : names));
}

/** "9:00 AM to 5:00 PM", with the last day when it ends on another one. */
export function hoursText(source: { startsAt: string; endsAt?: string; allDay?: boolean }, { t, f }: Language): string {
  const start = source.allDay ? t.time.allDay : f.time(source.startsAt);
  if (!source.endsAt) return start;
  // An all-day event ends at midnight, which already belongs to the next day.
  const lastMoment = Date.parse(source.endsAt) - (source.allDay ? 1 : 0);
  const sameDay = dayIndex(lastMoment) === dayIndex(Date.parse(source.startsAt));
  if (source.allDay) return sameDay ? start : `${start}. ${t.time.untilDay(f.shortDate(lastMoment))}`;
  return sameDay ? t.time.range(start, f.time(source.endsAt)) : `${start}. ${t.time.until(f.shortDate(source.endsAt), f.time(source.endsAt))}`;
}
