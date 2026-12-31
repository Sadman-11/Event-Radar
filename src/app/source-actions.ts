'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { requireStaff } from '@/lib/admin';
import { openFeed } from '@/lib/import/open-link';
import { feedAddress, readFeed, toImport } from '@/lib/sources/feed';
import { readOne, type Outcome } from '@/lib/sources/run';
import type { Problem, Skipped } from '@/lib/sources/types';
import type { Kind } from '@/lib/sources/words';

const uuid = z.string().uuid();
const name = z.string().trim().min(1).max(80);
type Db = Awaited<ReturnType<typeof requireStaff>>['db'];

/** Acts as the moderator, so the database checks the role again. */
const read = (db: Db, source: string): Promise<Outcome | null> =>
  readOne(source, {
    open: openFeed,
    rpc: async (fn, args) => {
      const { data, error } = await db.rpc(fn, args);
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      return data;
    },
  });

/** Few enough that the name and the button stay in sight on a phone. */
const PREVIEWS = 4;

export interface Look {
  address: string;
  kind: Kind;
  name: string;
  found: number;
  /** How many events would wait for review. */
  takes: number;
  first: { title: string; startsAt: string; allDay: boolean }[];
  skipped: Skipped;
}
export type LookAnswer = { ok: true; look: Look } | { ok: false; problem: Problem | 'tooMany' | 'failed' };

/** Opens an address and says what it would bring. Nothing is saved. */
export async function lookInside(typed: string): Promise<LookAnswer> {
  const { db } = await requireStaff();
  const address = feedAddress(z.string().max(4000).catch('').parse(typed));
  if (!address) return { ok: false, problem: 'address' };
  const { error } = await db.rpc('use_tool', { tool: 'read link' });
  if (error) return { ok: false, problem: error.code === 'PT429' ? 'tooMany' : 'failed' };
  const opened = await openFeed(address);
  if (!opened.ok) return opened;
  const now = Date.now();
  const feed = readFeed(opened.bytes, now, opened.charset);
  if (!feed) return { ok: false, problem: 'notFeed' };
  const { found, items, skipped } = toImport(feed, {}, now);
  return {
    ok: true,
    look: {
      address, kind: feed.kind, name: feed.name, found, takes: items.length, skipped,
      first: items.slice(0, PREVIEWS).flatMap(({ row }) => (row ? [{ title: row.title, startsAt: row.start_time_utc, allDay: row.all_day }] : [])),
    },
  };
}

export type AddAnswer = 'done' | 'name' | 'known' | 'failed';

/** Saves a source and reads it for the first time. */
export async function addSource(input: { name: string; address: string; kind: Kind }): Promise<AddAnswer> {
  const { db } = await requireStaff();
  const title = name.safeParse(input.name);
  if (!title.success) return 'name';
  const address = feedAddress(z.string().max(4000).catch('').parse(input.address));
  const kind = z.enum(['ical', 'rss']).safeParse(input.kind);
  if (!address || !kind.success) return 'failed';
  const { data, error } = await db.rpc('add_source', { name: title.data, url: address, kind: kind.data });
  if (error) return 'failed';
  if (!data) return 'known';
  // The source is saved by now. When this first read goes wrong, the list says so.
  await read(db, data as string).catch((e: unknown) => console.error('The first read stopped:', e));
  refresh();
  return 'done';
}

export type ReadAnswer = Outcome | { ok: false; problem: 'busy' | 'tooMany' | 'failed' };

export async function readNow(id: string): Promise<ReadAnswer> {
  const { db } = await requireStaff();
  if (!uuid.safeParse(id).success) return { ok: false, problem: 'failed' };
  try {
    const outcome = await read(db, id);
    refresh();
    return outcome ?? { ok: false, problem: 'busy' };
  } catch (e) {
    const { code } = e as { code?: string };
    if (code !== 'PT429') console.error('A read stopped:', e);
    return { ok: false, problem: code === 'PT429' ? 'tooMany' : 'failed' };
  }
}

const failed: ActionState = { ok: false, message: 'failed' };

/** Renames a source, or turns it off or on. */
export async function changeSource(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return failed;
  const title = form.has('name') ? name.safeParse(form.get('name')) : null;
  if (title && !title.success) return { ok: false, message: 'name' };
  const { data, error } = await db.rpc('change_source', {
    source: id.data, ...(title ? { new_name: title.data } : {}), ...(form.has('active') ? { active: form.get('active') === 'yes' } : {}),
  });
  if (error || data !== true) return failed;
  refresh();
  return { ok: true, message: 'saved' };
}

export async function deleteSource(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return failed;
  const { error } = await db.rpc('delete_source', { source: id.data });
  if (error) return failed;
  refresh();
  return { ok: true, message: 'deleted' };
}

/** The calendar called it off, and a moderator leaves it on the site all the same. */
export async function keepEvent(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const id = uuid.safeParse(form.get('id'));
  const { data, error } = id.success ? await db.rpc('keep_event', { event: id.data }) : { data: null, error: null };
  if (error || data !== true) return failed;
  refresh();
  return { ok: true, message: 'saved' };
}
