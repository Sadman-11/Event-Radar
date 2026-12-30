import 'server-only';
import { cache } from 'react';
import { publicClient, sessionClient } from '@/lib/supabase/server';
import { getMyTeams, getViewer } from '@/lib/viewer';
import { sampleEvents, sampleEventsEnabled, sampleTeam } from './sample';
import { CITIES, PUBLIC_CATEGORIES, type CityKey, type EventView, type PublicCategory, type Teammate } from './types';

/** One row of the `event_cards` view. */
interface Row {
  id: string; slug: string; title: string; description: string; category: string | null;
  starts_at: string; ends_at: string; all_day: boolean; online: boolean;
  city: string | null; area: string | null; venue: string | null; price_min: number; price_max: number;
  website_url: string | null; registration_url: string | null; image_url: string | null;
  going: number; capacity: number | null; status: string; previous_starts_at: string | null; featured: boolean;
  team_id: string | null; host_slug: string | null; host_name: string | null; host_verified: boolean;
}

const HOUR = 3_600_000;
/** How far ahead the lists look. */
const DAYS_AHEAD = 60;

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;

function toView(row: Row): EventView {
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
    city: oneOf<CityKey>(row.city, CITIES),
    area: row.area,
    venue: row.venue,
    priceMin: row.price_min,
    priceMax: row.price_max,
    websiteUrl: row.website_url,
    registrationUrl: row.registration_url,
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
  };
}

function rows(answer: { data: unknown; error: { message: string } | null }): Row[] {
  if (answer.error) throw new Error(answer.error.message);
  return (answer.data ?? []) as Row[];
}

/** The same for everyone and shared for a minute, so the times are rounded to keep one address per hour. */
export async function publicEvents(now: Date): Promise<EventView[]> {
  if (sampleEventsEnabled()) return sampleEvents(now);
  const hour = Math.floor(now.getTime() / HOUR) * HOUR;
  const answer = await publicClient()
    ?.from('event_cards').select('*').is('team_id', null)
    .gte('ends_at', new Date(hour).toISOString())
    .lte('starts_at', new Date(hour + DAYS_AHEAD * 24 * HOUR).toISOString())
    .order('starts_at').limit(500);
  return answer ? rows(answer).map(toView) : [];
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
    db?.from('event_cards').select('*').not('team_id', 'is', null).in('status', ['published', 'cancelled'])
      .gte('ends_at', now.toISOString()).order('starts_at').limit(500).then((answer) => rows(answer).map(toView)) ?? [],
  ]);
  const events = [...open.filter((e) => new Date(e.endsAt) >= now), ...team];
  return (await withPeople(events)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export const eventBySlug = cache(async (slug: string, nowKey: number): Promise<EventView | null> => {
  if (sampleEventsEnabled()) return sampleEvents(new Date(nowKey)).find((e) => e.slug === slug) ?? null;
  const db = (await getViewer()) ? await sessionClient() : publicClient();
  const answer = await db?.from('event_cards').select('*').eq('slug', slug).limit(1);
  const row = answer && rows(answer)[0];
  return row ? ((await withPeople([toView(row)]))[0] ?? null) : null;
});
