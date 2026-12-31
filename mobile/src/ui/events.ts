import { dayIndex, isPast } from '../data/dhaka';
import type { PublicEvent } from '../data/events';
import { goingTo, type Person, type TeamData } from '../data/team';
import type { Language } from './i18n';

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
