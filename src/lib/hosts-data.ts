import 'server-only';
import { cache } from 'react';
import { rowsToEvents, type EventRow } from './events/source';
import type { EventView } from './events/types';
import type { Guest } from './hosts';
import { sessionClient } from './supabase/server';
import { getViewer } from './viewer';

export interface MyHost {
  id: string;
  slug: string;
  name: string;
  about: string | null;
  website: string | null;
  logo_url: string | null;
  role: 'member' | 'owner';
  verified: boolean;
  suspended: boolean;
  followers: number;
}

/** The hosts the viewer looks after, suspended ones included. */
export const myHosts = cache(async (): Promise<MyHost[]> => {
  const db = (await getViewer()) && (await sessionClient());
  if (!db) return [];
  const { data, error } = await db.rpc('my_hosts');
  if (error) throw new Error(error.message);
  return (data ?? []) as MyHost[];
});

/** Everything a host has, in any state, soonest first. The database shows the unlisted ones to its people only. */
export async function hostEvents(slug: string): Promise<EventView[]> {
  const db = await sessionClient();
  if (!db) return [];
  const { data, error } = await db.from('event_cards').select('*').eq('host_slug', slug).is('team_id', null).order('starts_at', { ascending: false }).limit(300);
  if (error) throw new Error(error.message);
  return rowsToEvents((data ?? []) as EventRow[]).reverse();
}

/** Who is going and has a name to show. Empty for anybody who does not look after the host. */
export async function guestList(event: string): Promise<Guest[]> {
  const db = await sessionClient();
  if (!db) return [];
  const all: Guest[] = [];
  // The database answers a thousand rows at most.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.rpc('guest_list', { event }).range(from, from + 999);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as Guest[]));
    if ((data as Guest[] | null)?.length !== 1000) return all;
  }
}
