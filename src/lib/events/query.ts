import { addDays, dayKey, isWeekend } from '@/lib/format';
import { byClosing, type ByClosing } from '@shared/closing';
import { eventBySlug, upcomingEvents } from './source';
import { CITIES, PUBLIC_CATEGORIES, type EventFilters, type EventView } from './types';

/** The page and its title both ask, so the time is rounded to let them share one answer. */
export async function getEvent(slug: string, now: Date): Promise<EventView | null> {
  return eventBySlug(slug, Math.floor(now.getTime() / 60_000) * 60_000);
}

export async function similarEvents(event: EventView, now: Date, limit = 3): Promise<EventView[]> {
  const upcoming = (await upcomingEvents(now)).filter((e) => e.id !== event.id && !e.cancelled && new Date(e.endsAt) >= now);
  const score = (e: EventView) =>
    (e.category === event.category ? 2 : 0) + (e.city === event.city ? 1 : 0) + (e.host && e.host.name === event.host?.name ? 1 : 0);
  return upcoming.sort((a, b) => score(b) - score(a) || a.startsAt.localeCompare(b.startsAt)).slice(0, limit);
}

/** What the team is going to in the next 30 days, soonest first. Cancelled events stay, so nobody turns up. */
export async function teamEvents(now: Date, who?: string): Promise<EventView[]> {
  const last = addDays(dayKey(now), 29);
  return (await upcomingEvents(now)).filter(
    (e) => new Date(e.endsAt) >= now && dayKey(new Date(e.startsAt)) <= last && e.team.some((p) => !who || p.id === who),
  );
}

export interface HomeData {
  /** Seven Dhaka days starting today, for the week chart. */
  week: { key: string; events: EventView[] }[];
  events: EventView[];
  /** After the next 30 days, up to 60 days ahead. */
  later: EventView[];
  /** By when registration closes. Only when somebody asked for that order. Then `events` and `later` are not needed. */
  closing: ByClosing<EventView> | null;
  otherCities: { city: NonNullable<EventView['city']>; count: number }[];
}

export async function homeData(filters: EventFilters, now: Date): Promise<HomeData> {
  const today = dayKey(now);
  const upcoming = (await upcomingEvents(now)).filter((e) => new Date(e.endsAt) >= now);
  // Without a city: all of Bangladesh.
  const city = filters.city;
  const q = filters.q?.trim().toLocaleLowerCase();

  // Online events belong to every city.
  const inCity = (e: EventView) => !city || city === 'all' || e.online || e.city === city;
  const base = upcoming.filter(
    (e) =>
      inCity(e) &&
      (!filters.category || e.category === filters.category) &&
      (!filters.price || (filters.price === 'free' ? e.priceMin === 0 && !e.feeUnknown : e.priceMin > 0)) &&
      (!filters.place || (filters.place === 'online') === e.online) &&
      (!q || [e.title, e.host?.name, e.area, e.venue, e.city].some((s) => s?.toLocaleLowerCase().includes(q))),
  );

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const dayOf = (e: EventView) => {
    const key = dayKey(new Date(e.startsAt));
    return key < today ? today : key;
  };
  const lastDay = filters.range === 'week' ? days[6]! : addDays(today, 29);

  const inRange = (e: EventView) => {
    const key = dayOf(e);
    if (filters.day) return key === filters.day;
    if (filters.range === 'today') return key === today;
    if (filters.range === 'weekend') return key <= days[6]! && isWeekend(key);
    return key <= lastDay;
  };
  const events = base.filter(inRange);
  // Registration closes long before the event, so without a chosen day this looks at everything ahead.
  const chosen = Boolean(filters.day || filters.range);
  const closing = filters.sort === 'closing' ? byClosing(base.filter((e) => !e.cancelled && (!chosen || inRange(e))), now.getTime()) : null;

  const counts = new Map<NonNullable<EventView['city']>, number>();
  for (const e of upcoming) if (e.city && e.city !== city && !e.cancelled) counts.set(e.city, (counts.get(e.city) ?? 0) + 1);

  return {
    week: days.map((key) => ({ key, events: base.filter((e) => !e.cancelled && dayOf(e) === key) })),
    events,
    closing,
    later: upcoming.filter((e) => !e.cancelled && dayOf(e) > addDays(today, 29) && dayOf(e) <= addDays(today, 59) && inCity(e) && (!filters.category || e.category === filters.category)),
    otherCities: [...counts].map(([c, count]) => ({ city: c, count })).sort((a, b) => b.count - a.count),
  };
}

type Params = Record<string, string | string[] | undefined>;

/** Reads filters from the address bar and ignores anything it does not recognise. */
export function parseFilters(params: Params, added: string[] = []): EventFilters {
  const one = (k: string) => (typeof params[k] === 'string' ? (params[k] as string) : undefined);
  const pick = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
    value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
  const day = one('day');
  return {
    category: pick(one('category'), PUBLIC_CATEGORIES),
    // `all` is in older links. It is what everybody gets now.
    city: pick(one('city'), [...CITIES, ...added]),
    day: day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined,
    range: pick(one('range'), ['today', 'weekend', 'week'] as const),
    price: pick(one('price'), ['free', 'paid'] as const),
    place: pick(one('place'), ['online', 'in-person'] as const),
    q: one('q')?.slice(0, 80).trim() || undefined,
    sort: pick(one('sort'), ['closing'] as const),
  };
}

/** Builds a query string from filters, with some of them changed. `undefined` removes one. */
export function filterQuery(filters: EventFilters, change: Partial<EventFilters> = {}): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filters, ...change })) if (v) params.set(k, v);
  const s = params.toString();
  return s ? `/?${s}` : '/';
}
