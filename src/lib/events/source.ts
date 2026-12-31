import 'server-only';
import { cache } from 'react';
import { publicClient, sessionClient } from '@/lib/supabase/server';
import { getMyTeams, getViewer } from '@/lib/viewer';
import { sampleEvents, sampleEventsEnabled, sampleTeam } from './sample';
import { CITIES, PUBLIC_CATEGORIES, type EventView, type PublicCategory, type Teammate } from './types';

/** One row of the `event_cards` view. */
export interface EventRow {
  id: string; slug: string; title: string; description: string; category: string | null;
  starts_at: string; ends_at: string; all_day: boolean; online: boolean;
  city: string | null; area: string | null; venue: string | null; price_min: number; price_max: number;
  website_url: string | null; registration_url: string | null; image_url: string | null;
  going: number; capacity: number | null; status: string; previous_starts_at: string | null; featured: boolean;
  team_id: string | null; host_slug: string | null; host_name: string | null; host_verified: boolean;
  /** Only filled for a city that a moderator added. */
  city_name_en?: string | null; city_name_bn?: string | null;
  register_by: string | null;
}

const HOUR = 3_600_000;
/** How far ahead the lists look. */
const DAYS_AHEAD = 60;

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;

function toView(row: EventRow, unknown: Set<string>): EventView {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    titleLang: /[\u0980-\u09ff]/.test(row.title) ? 'bn' : 'en',
    description: row.description,
    category: oneOf<PublicCategory>(row.category, PUBLIC_CATEGORIES) ?? 'meetups',
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: new Date(row.ends_at).toISOString(),
    allDay: row.all_day,
    online: row.online,
    city: row.city_name_en ? row.city : oneOf(row.city, CITIES),
    ...(row.city_name_en ? { cityName: { en: row.city_name_en, bn: row.city_name_bn ?? row.city_name_en } } : {}),
    area: row.area,
    venue: row.venue,
    priceMin: row.price_min,
    priceMax: row.price_max,
    ...(unknown.has(row.id) ? { feeUnknown: true } : {}),
    websiteUrl: row.website_url,
    registrationUrl: row.registration_url,
    registerBy: row.register_by && new Date(row.register_by).toISOString(),
    going: row.going,
    team: [],
    saved: false,
    teamOnly: row.team_id !== null,
    capacity: row.capacity,
    host: row.host_name ? { slug: row.host_slug, name: row.host_name, verified: row.host_verified } : null,
    cancelled: row.status === 'cancelled',
    previousStartsAt: row.previous_starts_at && new Date(row.previous_starts_at).toISOString(),
    featured: row.featured,
    imageUrl: row.image_url,
    unlisted: row.status === 'draft' || row.status === 'pending' ? row.status : row.status === 'archived' ? 'rejected' : null,
  };
}

function rows(answer: { data: unknown; error: { message: string } | null }): EventRow[] {
  if (answer.error) throw new Error(answer.error.message);
  return (answer.data ?? []) as EventRow[];
}

type Reader = Pick<NonNullable<ReturnType<typeof publicClient>>, 'from'>;
type Answer = { data: unknown; error: { message: string } | null };

/**
 * Events whose fee nobody has said yet: their price is empty. `event_cards` turns that into 0, so it is
 * asked for here. When this fails, the events still show.
 */
async function unknownFees(db: Reader): Promise<Set<string>> {
  const { data } = await db.from('events').select('id').is('price_min_cents', null).limit(1000);
  return new Set(((data ?? []) as { id: string }[]).map((e) => e.id));
}

/** Runs a question to `event_cards` and turns the answer into what the pages show. */
export async function readCards(db: Reader, question: PromiseLike<Answer>): Promise<EventView[]> {
  const [answer, unknown] = await Promise.all([question, unknownFees(db)]);
  return rows(answer).map((row) => toView(row, unknown));
}

/** The same for everyone and shared for a minute, so the times are rounded to keep one address per hour. */
export async function publicEvents(now: Date): Promise<EventView[]> {
  if (sampleEventsEnabled()) return sampleEvents(now);
  const hour = Math.floor(now.getTime() / HOUR) * HOUR;
  const db = publicClient();
  if (!db) return [];
  const today = new Date(hour).toISOString();
  const last = new Date(hour + DAYS_AHEAD * 24 * HOUR).toISOString();
  const cards = () => db.from('event_cards').select('*').is('team_id', null);
  const both = Promise.all([
    cards().gte('ends_at', today).lte('starts_at', last).order('starts_at').limit(500),
    // An event in four months may well close next week. When this fails, the others still show.
    cards().gt('starts_at', last).gte('register_by', today).lte('register_by', last).order('starts_at').limit(500),
  ]).then(([near, far]) => ({ error: near.error, data: near.error ? null : [...(near.data ?? []), ...(far.data ?? [])] }));
  return readCards(db, both);
}

/** Public events that touch this stretch of time, finished ones included. */
async function publicBetween(from: Date, to: Date): Promise<EventView[]> {
  if (sampleEventsEnabled()) return sampleEvents(new Date());
  const db = publicClient();
  if (!db) return [];
  return readCards(db, db.from('event_cards').select('*').is('team_id', null)
    .gte('ends_at', from.toISOString()).lte('starts_at', to.toISOString()).order('starts_at').limit(500));
}

/** People on the viewer's teams, themselves first. Empty when they are not in a team. */
export const getTeam = cache(async (): Promise<Teammate[]> => {
  if (sampleEventsEnabled()) return sampleTeam();
  const people = new Map<string, Teammate>();
  for (const team of await getMyTeams())
    for (const m of team.members) people.set(m.id, { id: m.id, name: m.name ?? '', ...(m.me ? { me: true } : {}) });
  return [...people.values()].sort((a, b) => Number(b.me ?? false) - Number(a.me ?? false));
});

/** What only this viewer may see: who from their team goes where, and what they saved. */
const mine = cache(async () => {
  const db = (await getViewer()) && (await sessionClient());
  if (!db) return null;
  const [going, saved, team] = await Promise.all([
    db.from('rsvps').select('event_id,user_id').order('created_at', { ascending: false }).limit(2000),
    db.from('saved_events').select('event_id').limit(1000),
    getTeam(),
  ]);
  if (going.error || saved.error) throw new Error((going.error ?? saved.error)?.message);
  const viewer = await getViewer();
  return { going: going.data, saved: new Set(saved.data.map((s) => s.event_id as string)), team, viewer };
});

async function withPeople(events: EventView[]): Promise<EventView[]> {
  const own = sampleEventsEnabled() ? null : await mine();
  if (!own) return events;
  const by = new Map<string, Set<string>>();
  for (const { event_id, user_id } of own.going) by.set(event_id, (by.get(event_id) ?? new Set()).add(user_id));
  // Somebody without a team still sees that they are going themselves.
  const people = own.team.length > 0 ? own.team : own.viewer ? [{ id: own.viewer.id, name: own.viewer.name ?? '', me: true }] : [];
  return events.map((e) => ({ ...e, team: people.filter((p) => by.get(e.id)?.has(p.id)), saved: own.saved.has(e.id) }));
}

/** Everything this viewer may see that has not ended: public events, and those of their own teams. */
export async function upcomingEvents(now: Date): Promise<EventView[]> {
  const db = !sampleEventsEnabled() && (await getViewer()) ? await sessionClient() : null;
  const [open, team] = await Promise.all([
    publicEvents(now),
    db ? readCards(db, db.from('event_cards').select('*').not('team_id', 'is', null).in('status', ['published', 'cancelled'])
      .gte('ends_at', now.toISOString()).order('starts_at').limit(500)) : [],
  ]);
  const events = [...open.filter((e) => new Date(e.endsAt) >= now), ...team];
  return (await withPeople(events)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Everything this viewer may see in a stretch of time, for the calendar. Unlike the lists, it can look back. */
export async function eventsBetween(from: Date, to: Date): Promise<EventView[]> {
  const db = !sampleEventsEnabled() && (await getViewer()) ? await sessionClient() : null;
  const [open, team] = await Promise.all([
    publicBetween(from, to),
    db ? readCards(db, db.from('event_cards').select('*').not('team_id', 'is', null).in('status', ['published', 'cancelled'])
      .gte('ends_at', from.toISOString()).lte('starts_at', to.toISOString()).order('starts_at').limit(500)) : [],
  ]);
  const inside = [...open, ...team].filter((e) => new Date(e.endsAt) >= from && new Date(e.startsAt) <= to);
  return (await withPeople(inside)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Events by id, soonest first, in whatever state they are. Ids the viewer may not see are left out. */
export async function eventsById(ids: string[]): Promise<EventView[]> {
  if (sampleEventsEnabled()) return sampleEvents(new Date()).filter((e) => ids.includes(e.id));
  const db = ids.length > 0 && (await getViewer()) ? await sessionClient() : null;
  if (!db) return [];
  const found: EventView[] = [];
  // The ids travel in the address, which has a length limit.
  for (let i = 0; i < ids.length; i += 80)
    found.push(...(await readCards(db, db.from('event_cards').select('*').in('id', ids.slice(i, i + 80)).limit(80))));
  return (await withPeople(found)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Ids of what the viewer is going to, saved and added. Empty when signed out. */
export const myEventIds = cache(async (): Promise<{ going: string[]; saved: string[]; added: string[] }> => {
  if (sampleEventsEnabled()) {
    const events = sampleEvents(new Date());
    return { going: events.filter((e) => e.team.some((p) => p.me)).map((e) => e.id), saved: events.slice(5, 7).map((e) => e.id), added: events.slice(0, 1).map((e) => e.id) };
  }
  const own = await mine();
  const db = own && (await sessionClient());
  if (!own || !db) return { going: [], saved: [], added: [] };
  const added = await db.rpc('my_events');
  if (added.error) throw new Error(added.error.message);
  return {
    going: own.going.filter((g) => g.user_id === own.viewer?.id).map((g) => g.event_id as string),
    saved: [...own.saved],
    added: ((added.data ?? []) as { event_id: string }[]).map((r) => r.event_id),
  };
});

/** Where an event went when it was joined with another. */
export async function movedTo(slug: string): Promise<string | null> {
  const answer = await publicClient()?.from('event_slug_redirects').select('new_slug').eq('old_slug', slug).limit(1);
  return (answer?.data?.[0]?.new_slug as string | undefined) ?? null;
}

/** Why an event was not accepted. Only its sender and moderators get an answer. */
export async function reviewNote(event: EventView): Promise<string | null> {
  const db = event.unlisted === 'rejected' && (await getViewer()) ? await sessionClient() : null;
  const answer = await db?.rpc('review_note', { event: event.id });
  return typeof answer?.data === 'string' ? answer.data : null;
}

/** Minutes before the start that the viewer chose for an event, or null when they are not going. */
export async function myReminders(event: EventView): Promise<number[] | null> {
  const db = event.id.startsWith('sample-') || !(await getViewer()) ? null : await sessionClient();
  const answer = await db?.rpc('my_reminders', { event: event.id });
  return Array.isArray(answer?.data) ? (answer.data as number[]) : null;
}

export interface EventAccess { mine: boolean; edit: boolean; remove: boolean }

/** What the viewer may do with an event. The database decides again when they do it. */
export async function eventAccess(event: EventView): Promise<EventAccess> {
  const none = { mine: false, edit: false, remove: false };
  const db = event.id.startsWith('sample-') || !(await getViewer()) ? null : await sessionClient();
  const answer = await db?.rpc('event_access', { event: event.id });
  const row = (answer?.data as { mine: boolean; can_edit: boolean; can_remove: boolean }[] | null | undefined)?.[0];
  return row ? { mine: row.mine, edit: row.can_edit, remove: row.can_remove } : none;
}

export const eventBySlug = cache(async (slug: string, nowKey: number): Promise<EventView | null> => {
  if (sampleEventsEnabled()) return sampleEvents(new Date(nowKey)).find((e) => e.slug === slug) ?? null;
  const db = (await getViewer()) ? await sessionClient() : publicClient();
  const found = db ? await readCards(db, db.from('event_cards').select('*').eq('slug', slug).limit(1)) : [];
  return (await withPeople(found))[0] ?? null;
});

export interface Host {
  id: string; slug: string; name: string; about: string | null; website: string | null; logo_url: string | null;
  verified: boolean; suspended: boolean; followers: number; following: boolean;
  /** The viewer looks after it. */
  mine: boolean;
}

/** A host's page. Null when there is none, or it is suspended. */
export const getHost = cache(async (slug: string): Promise<Host | null> => {
  const db = (await getViewer()) ? await sessionClient() : publicClient();
  if (!db) return null;
  const { data, error } = await db.rpc('host_page', { host_slug: slug });
  if (error) throw new Error(error.message);
  const host = (data as Host[] | null)?.[0];
  return host && !host.suspended ? { ...host, followers: Number(host.followers) } : null;
});

/** What is on the site in a host's name: what is coming, soonest first, and the latest few that are over. */
export async function hostEvents(slug: string, now: Date): Promise<{ upcoming: EventView[]; past: EventView[] }> {
  const db = (await getViewer()) ? await sessionClient() : publicClient();
  if (!db) return { upcoming: [], past: [] };
  // Rounded to the hour, so visitors share one answer.
  const hour = new Date(Math.floor(now.getTime() / HOUR) * HOUR).toISOString();
  const list = () => db.from('event_cards').select('*').eq('host_slug', slug).is('team_id', null).in('status', ['published', 'cancelled']);
  const [soon, over] = await Promise.all([
    readCards(db, list().gte('ends_at', hour).order('starts_at').limit(60)),
    readCards(db, list().lt('ends_at', hour).order('starts_at', { ascending: false }).limit(6)),
  ]);
  // What ended since the hour began came with the first answer.
  const justOver = soon.filter((e) => new Date(e.endsAt) < now).reverse();
  return { upcoming: await withPeople(soon.filter((e) => new Date(e.endsAt) >= now)), past: [...justOver, ...over].slice(0, 6) };
}
