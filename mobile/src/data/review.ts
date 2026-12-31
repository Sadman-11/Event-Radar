/** What moderators and admins do with public events. The database checks the role every time, whatever this app thinks. */
import type { Database } from './backend';
import { fetchCards, rowsOf, type PublicEvent } from './events';
import { Refused } from './team';

export type Role = 'member' | 'moderator' | 'admin';
export type Change = 'cancel' | 'archive';

/** An event that nobody has decided about yet. */
export interface Waiting {
  event: PublicEvent;
  sentAt: string;
  /** The calendar or feed that brought it. Null when a person sent it in. */
  from: string | null;
}

const refuse = (error: { code?: string | undefined; status?: number | undefined; message: string } | null) => {
  if (!error) return;
  throw new Refused(error.code === '42501' ? 'notAllowed' : error.code === 'PT429' || error.status === 429 ? 'tooMany' : 'failed');
};

export async function fetchRole(db: Database, me: string): Promise<Role> {
  const { data, error } = await db.from('profiles').select('role').eq('id', me).limit(1);
  refuse(error);
  const role = (data as { role: string }[] | null)?.[0]?.role;
  return role === 'admin' || role === 'moderator' ? role : 'member';
}

/** The oldest hundred, the same as the queue on the website. */
export async function fetchWaiting(db: Database): Promise<Waiting[]> {
  const sent = rowsOf(await db.from('events').select('id,created_at').is('team_id', null).eq('status', 'pending').order('created_at').limit(100)) as { id: string; created_at: string }[];
  if (sent.length === 0) return [];
  const [events, origins] = await Promise.all([
    fetchCards(db, db.from('event_cards').select('*').in('id', sent.map((s) => s.id)).limit(100), ['pending']),
    db.rpc('event_origins'),
  ]);
  refuse(origins.error);
  const from = new Map((origins.data as { event_id: string; source: string }[]).map((o) => [o.event_id, o.source]));
  const byId = new Map(events.map((e) => [e.id, e]));
  return sent.flatMap(({ id, created_at }) => {
    const event = byId.get(id);
    return event ? [{ event, sentAt: created_at, from: from.get(id) ?? null }] : [];
  });
}

/** Approves it, or turns it down with a reason that its sender reads. */
export async function review(db: Database, event: string, approve: boolean, reason = ''): Promise<void> {
  const why = reason.trim().slice(0, 500);
  if (!approve && !why) throw new Refused('needReason');
  const { data, error } = await db.rpc('review_event', { event, approve, reason: why });
  refuse(error);
  if (data !== 'done') throw new Refused(data === 'reason' ? 'needReason' : 'gone');
}

/** Cancelled stays on the site and says so. Archived is gone for everybody. */
export async function changeEvent(db: Database, event: string, change: Change): Promise<void> {
  const [to, was] = change === 'cancel' ? ['cancelled', ['published']] : ['archived', ['published', 'cancelled']];
  const { data, error } = await db.from('events').update({ status: to }).eq('id', event).is('team_id', null).in('status', was as string[]).select('id');
  refuse(error);
  // The access rules leave out what this person may not change, without an error.
  if (!data?.length) throw new Refused('gone');
}

/** Takes back the latest change to an event. Not once somebody has changed it since. */
export async function undoLatest(db: Database, event: string): Promise<void> {
  const history = await db.rpc('history', { event });
  refuse(history.error);
  const latest = (history.data as { id: string; can_undo: boolean }[] | null)?.[0];
  if (!latest?.can_undo) throw new Refused('gone');
  const { data, error } = await db.rpc('undo_change', { change: latest.id });
  refuse(error);
  if (data !== 'done') throw new Refused('gone');
}
