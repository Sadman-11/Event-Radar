import 'server-only';
import { computeDeduplicationScore, type EventComparisonTarget } from '@/lib/dedup/algorithm';
import { rowsToEvents, type EventRow } from '@/lib/events/source';
import type { EventView } from '@/lib/events/types';
import { dayKey } from '@/lib/format';
import type { sessionClient } from '@/lib/supabase/server';

type Db = NonNullable<Awaited<ReturnType<typeof sessionClient>>>;
const HOUR = 3_600_000;

export interface Lookalike {
  event: EventView;
  /** In words, such as "Same day, same city, similar name". */
  why: string;
}

export interface Waiting {
  event: EventView;
  sentAt: string;
  /** The calendar or feed that brought it. Null when a person sent it. */
  from: string | null;
  lookalike: Lookalike | null;
}

const target = (e: EventView): EventComparisonTarget => ({
  title: e.title, start_time_utc: e.startsAt, format: e.online ? 'virtual' : 'in_person',
  ...(e.city ? { city: e.city } : {}), ...(e.venue ? { venue_name: e.venue } : {}),
});

/** The public event most like this one, if any is close enough to ask a person. */
export function findLookalike(event: EventView, others: EventView[]): Lookalike | null {
  let best: { event: EventView; score: number; title: number } | null = null;
  for (const other of others) {
    if (other.id === event.id) continue;
    const s = computeDeduplicationScore(target(event), target(other));
    // The same sign-up page is the same event, whatever the two are called.
    const sameLink = [event.registrationUrl, event.websiteUrl].some((l) => l !== null && [other.registrationUrl, other.websiteUrl].includes(l));
    const score = sameLink ? 1 : s.composite_score;
    if ((sameLink || (s.action !== 'distinct' && s.title_similarity >= 0.3)) && score > (best?.score ?? 0)) best = { event: other, score, title: s.title_similarity };
  }
  if (!best) return null;
  const { event: other, title } = best;
  const why = [
    dayKey(new Date(event.startsAt)) === dayKey(new Date(other.startsAt)) ? 'same day' : 'a day or two apart',
    event.online && other.online ? 'both online' : event.city && event.city === other.city ? 'same city' : null,
    title > 0.8 ? 'same name' : title >= 0.3 ? 'similar name' : null,
    [event.registrationUrl, event.websiteUrl].some((l) => l !== null && [other.registrationUrl, other.websiteUrl].includes(l)) ? 'same link' : null,
  ].filter(Boolean).join(', ');
  return { event: other, why: `${why[0]!.toUpperCase()}${why.slice(1)}.` };
}

const cards = async (query: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return rowsToEvents(data as EventRow[]);
};

/** Everything that waits for a moderator, oldest first, each with the event it may repeat. */
export async function reviewQueue(db: Db): Promise<Waiting[]> {
  const { data: sent, error } = await db.from('events').select('id,created_at').is('team_id', null).eq('status', 'pending').order('created_at').limit(100);
  if (error) throw new Error(error.message);
  if (sent.length === 0) return [];
  // By id, because a feed can bring more than fits, and another hundred than these must not come back.
  const [events, origins] = await Promise.all([
    cards(db.from('event_cards').select('*').in('id', sent.map((s) => s.id as string)).limit(100)),
    db.rpc('event_origins'),
  ]);
  if (origins.error) throw new Error(origins.error.message);
  if (events.length === 0) return [];
  const from = new Map((origins.data as { event_id: string; source: string }[]).map((o) => [o.event_id, o.source]));
  const times = events.map((e) => new Date(e.startsAt).getTime());
  const near = await cards(
    db.from('event_cards').select('*').is('team_id', null).in('status', ['pending', 'published'])
      .gte('starts_at', new Date(Math.min(...times) - 48 * HOUR).toISOString()).lte('starts_at', new Date(Math.max(...times) + 48 * HOUR).toISOString()).limit(500),
  );
  const byId = new Map(events.map((e) => [e.id, e]));
  return sent.flatMap(({ id, created_at }) => {
    const event = byId.get(id as string);
    return event ? [{ event, sentAt: created_at as string, from: from.get(event.id) ?? null, lookalike: findLookalike(event, near) }] : [];
  });
}

export async function publicEventById(db: Db, id: string): Promise<EventView | null> {
  return (await cards(db.from('event_cards').select('*').is('team_id', null).eq('id', id).limit(1)))[0] ?? null;
}

export const EVENTS_PER_PAGE = 30;
export type StateFilter = 'published' | 'pending' | 'cancelled' | 'archived' | 'past';

/** One page of public events. One more than fits is asked for, to know whether there is another page. */
export async function listEvents(db: Db, { q, state, page, host }: { q: string; state: StateFilter; page: number; host?: string | undefined }): Promise<{ events: EventView[]; more: boolean }> {
  const now = new Date().toISOString();
  let query = db.from('event_cards').select('*').is('team_id', null).eq('status', state === 'past' ? 'published' : state);
  // The cards know a host by its address, not by its id.
  if (host !== undefined) query = query.eq('host_slug', host);
  if (state === 'published') query = query.gte('ends_at', now);
  if (state === 'past') query = query.lte('ends_at', now);
  // % and _ mean "anything" in a search, so typed ones are taken literally.
  if (q) query = query.ilike('title', `%${q.replace(/[\\%_]/g, '\\$&')}%`);
  const from = (page - 1) * EVENTS_PER_PAGE;
  const events = await cards(query.order('starts_at', { ascending: state === 'published' || state === 'pending' }).range(from, from + EVENTS_PER_PAGE));
  return { events: events.slice(0, EVENTS_PER_PAGE), more: events.length > EVENTS_PER_PAGE };
}

export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  const say = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (Math.abs(minutes) < 1) return 'just now';
  if (Math.abs(minutes) < 60) return say.format(minutes, 'minute');
  if (Math.abs(minutes) < 60 * 36) return say.format(Math.round(minutes / 60), 'hour');
  return say.format(Math.round(minutes / 1440), 'day');
}
