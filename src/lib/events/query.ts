import { addDays, dayKey, isWeekend } from '@/lib/format';
import { sampleEvents, sampleEventsEnabled, sampleTeam } from './sample';
import { CITIES, PUBLIC_CATEGORIES, type EventFilters, type EventView, type Teammate } from './types';

/** Phase 3 swaps the body of this function for a Supabase query. Nothing else reads the source. */
async function allEvents(now: Date): Promise<EventView[]> {
  return sampleEventsEnabled() ? sampleEvents(now) : [];
}

export async function getEvent(slug: string, now: Date): Promise<EventView | null> {
  return (await allEvents(now)).find((e) => e.slug === slug) ?? null;
}

export async function similarEvents(event: EventView, now: Date, limit = 3): Promise<EventView[]> {
  const upcoming = (await allEvents(now)).filter(
    (e) => e.id !== event.id && !e.cancelled && new Date(e.endsAt) >= now,
  );
  const score = (e: EventView) =>
    (e.category === event.category ? 2 : 0) + (e.city === event.city ? 1 : 0) + (e.host.slug === event.host.slug ? 1 : 0);
  return upcoming.sort((a, b) => score(b) - score(a) || a.startsAt.localeCompare(b.startsAt)).slice(0, limit);
}

/** Phase 3 reads this from the signed-in person's team. With nobody signed in it is empty. */
export async function getTeam(): Promise<Teammate[]> {
  return sampleTeam();
}

/** What the team is going to in the next 30 days, soonest first. Cancelled events stay, so nobody turns up. */
export async function teamEvents(now: Date, who?: string): Promise<EventView[]> {
  const last = addDays(dayKey(now), 29);
  return (await allEvents(now)).filter(
    (e) => new Date(e.endsAt) >= now && dayKey(new Date(e.startsAt)) <= last && e.team.some((p) => !who || p.id === who),
  );
}

export interface HomeData {
  /** Seven Dhaka days starting today, for the week chart. */
  week: { key: string; events: EventView[] }[];
  events: EventView[];
  otherCities: { city: NonNullable<EventView['city']>; count: number }[];
}

export async function homeData(filters: EventFilters, now: Date): Promise<HomeData> {
  const today = dayKey(now);
  const upcoming = (await allEvents(now)).filter((e) => new Date(e.endsAt) >= now);
  const city = filters.city ?? 'dhaka';
  const q = filters.q?.trim().toLocaleLowerCase();

  // Online events belong to every city.
  const inCity = (e: EventView) => city === 'all' || e.online || e.city === city;
  const base = upcoming.filter(
    (e) =>
      inCity(e) &&
      (!filters.category || e.category === filters.category) &&
      (!filters.price || (filters.price === 'free' ? e.priceMin === 0 : e.priceMin > 0)) &&
      (!filters.place || (filters.place === 'online') === e.online) &&
      (!q || [e.title, e.host.name, e.area, e.venue, e.city].some((s) => s?.toLocaleLowerCase().includes(q))),
  );

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const dayOf = (e: EventView) => {
    const key = dayKey(new Date(e.startsAt));
    return key < today ? today : key;
  };
  const lastDay = filters.range === 'month' || q ? addDays(today, 29) : days[6]!;

  const events = base.filter((e) => {
    const key = dayOf(e);
    if (filters.day) return key === filters.day;
    if (filters.range === 'today') return key === today;
    if (filters.range === 'weekend') return key <= days[6]! && isWeekend(key);
    return key <= lastDay;
  });

  const counts = new Map<NonNullable<EventView['city']>, number>();
  for (const e of upcoming) if (e.city && e.city !== city && !e.cancelled) counts.set(e.city, (counts.get(e.city) ?? 0) + 1);

  return {
    week: days.map((key) => ({ key, events: base.filter((e) => !e.cancelled && dayOf(e) === key) })),
    events,
    otherCities: city === 'all' ? [] : [...counts].map(([c, count]) => ({ city: c, count })).sort((a, b) => b.count - a.count),
  };
}

type Params = Record<string, string | string[] | undefined>;

/** Reads filters from the address bar and ignores anything it does not recognise. */
export function parseFilters(params: Params): EventFilters {
  const one = (k: string) => (typeof params[k] === 'string' ? (params[k] as string) : undefined);
  const pick = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
    value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
  const day = one('day');
  return {
    category: pick(one('category'), PUBLIC_CATEGORIES),
    city: pick(one('city'), [...CITIES, 'all'] as const),
    day: day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined,
    range: pick(one('range'), ['today', 'weekend', 'month'] as const),
    price: pick(one('price'), ['free', 'paid'] as const),
    place: pick(one('place'), ['online', 'in-person'] as const),
    q: one('q')?.slice(0, 80).trim() || undefined,
  };
}

/** Builds a query string from filters, with some of them changed. `undefined` removes one. */
export function filterQuery(filters: EventFilters, change: Partial<EventFilters> = {}): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...change })) if (v) params.set(k, v);
  const s = params.toString();
  return s ? `/?${s}` : '/';
}
