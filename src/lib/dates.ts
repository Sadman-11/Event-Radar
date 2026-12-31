import 'server-only';
import { cache } from 'react';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { eventsBetween, eventsById, myEventIds } from '@/lib/events/source';
import type { EventView } from '@/lib/events/types';
import { addDays, DAY_MS, dayKey, dayStart } from '@/lib/format';
import { sessionClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/viewer';
import { eventEntry, groupByDay, overAt, ownEntry, type Entry, type Groups, type PrivateDate, type PrivateKind } from './date-rules';

/** One row of `private_dates`. The database only returns the viewer's own. */
interface Row {
  id: string; kind: PrivateKind; title: string; starts_at: string; ends_at: string | null;
  place: string | null; note: string | null; offsets: number[];
}

const COLUMNS = 'id,kind,title,starts_at,ends_at,place,note,offsets';

const toDate = (row: Row): PrivateDate => ({
  id: row.id, kind: row.kind, title: row.title, place: row.place, note: row.note, offsets: row.offsets,
  startsAt: new Date(row.starts_at).toISOString(),
  endsAt: row.ends_at && new Date(row.ends_at).toISOString(),
});

function rows(answer: { data: unknown; error: { message: string } | null }): PrivateDate[] {
  if (answer.error) throw new Error(answer.error.message);
  return ((answer.data ?? []) as Row[]).map(toDate);
}

/** Made-up private dates for design review. Only ever shown while the sample events are, and nothing can change them. */
function sampleDates(now: Date): PrivateDate[] {
  const at = (day: number, hour: number, minutes = 0) => new Date(dayStart(addDays(dayKey(now), day)).getTime() + (hour * 60 + minutes) * 60_000).toISOString();
  return [
    { id: 'sample-report', kind: 'assignment', title: 'Database report', startsAt: at(-2, 23), endsAt: null, place: null, note: null, offsets: [1440, 120] },
    { id: 'sample-quiz', kind: 'quiz', title: 'পদার্থবিজ্ঞান কুইজ ৩', startsAt: at(1, 15, 30), endsAt: null, place: 'রুম ২১০', note: null, offsets: [1440, 120] },
    { id: 'sample-midterm', kind: 'exam', title: 'CSE 246 midterm', startsAt: at(3, 9), endsAt: at(3, 11), place: 'Room 402', note: 'Chapters 3 to 6, bring a calculator', offsets: [1440, 120] },
  ];
}

/** Whether there is somebody whose own dates can be shown. The sample stands in for a person. */
export const signedIn = async () => sampleEventsEnabled() || (await getViewer()) !== null;

/** The viewer's private dates that touch this stretch of time. Empty when signed out. */
async function privateBetween(from: Date, to: Date): Promise<PrivateDate[]> {
  if (sampleEventsEnabled()) return sampleDates(new Date());
  const db = (await getViewer()) && (await sessionClient());
  if (!db) return [];
  const dates = () => db.from('private_dates').select(COLUMNS);
  const [starting, going] = await Promise.all([
    dates().gte('starts_at', from.toISOString()).lte('starts_at', to.toISOString()).order('starts_at').limit(500),
    // Started earlier and still going on, such as a trip.
    dates().lte('starts_at', new Date(from.getTime() - 1).toISOString()).gte('ends_at', from.toISOString()).limit(100),
  ]);
  return [...rows(going), ...rows(starting)];
}

/** Everything the viewer may see from the first day to the last one: events, and their own dates. */
export async function entriesBetween(first: string, last: string): Promise<Entry[]> {
  const from = dayStart(first);
  const to = new Date(dayStart(last).getTime() + DAY_MS - 1);
  const [events, own] = await Promise.all([eventsBetween(from, to), privateBetween(from, to)]);
  return [...events.map(eventEntry), ...own.map(ownEntry)];
}

const allPrivate = cache(async (): Promise<PrivateDate[]> => {
  if (sampleEventsEnabled()) return sampleDates(new Date());
  const db = (await getViewer()) && (await sessionClient());
  return db ? rows(await db.from('private_dates').select(COLUMNS).order('starts_at', { ascending: false }).limit(500)) : [];
});

export interface MyDates {
  /** Events they are going to, mixed with their private dates. */
  groups: Groups<Entry>;
  /** Saved, but not going. */
  saved: EventView[];
  added: EventView[];
}

/** Everything on /me. Whatever is over moves to `groups.past`, once each. */
export async function myDates(now: Date): Promise<MyDates> {
  const [ids, own] = await Promise.all([myEventIds(), allPrivate()]);
  const events = await eventsById([...new Set([...ids.going, ...ids.saved, ...ids.added])]);
  const going = new Set(ids.going);
  const saved = new Set(ids.saved);
  const added = new Set(ids.added);
  const ahead = (e: EventView) => overAt(e) > now.getTime();
  return {
    groups: groupByDay([...events.filter((e) => going.has(e.id) || !ahead(e)).map(eventEntry), ...own.map(ownEntry)], now),
    saved: events.filter((e) => ahead(e) && saved.has(e.id) && !going.has(e.id)),
    added: events.filter((e) => ahead(e) && added.has(e.id)),
  };
}
