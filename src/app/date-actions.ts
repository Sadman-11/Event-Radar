'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { readDateForm, type DateErrors } from '@/lib/date-input';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { sessionClient } from '@/lib/supabase/server';

/** `message` and every mistake are keys in the texts the form was given. */
export type DateState = { ok: boolean; message?: string; errors?: DateErrors } | null;

const uuid = z.string().uuid();

async function me() {
  const db = await sessionClient();
  const { data } = (await db?.auth.getClaims()) ?? {};
  return data?.claims.sub ? db : null;
}

/** Adds a private date, or changes one when the form has its id. The database only lets people touch their own. */
export async function saveDate(_: DateState, form: FormData): Promise<DateState> {
  const read = readDateForm(form, new Date());
  if (!read.ok) return { ok: false, errors: read.errors };
  if (sampleEventsEnabled()) return { ok: false, message: 'sample' };
  const db = await me();
  if (!db) return { ok: false, message: 'signIn' };
  const { startsAt, endsAt, ...rest } = read.values;
  const row = { ...rest, starts_at: startsAt, ends_at: endsAt };

  if (!form.has('id')) {
    const { error } = await db.from('private_dates').insert(row);
    if (error) return { ok: false, message: 'failed' };
  } else {
    const id = uuid.safeParse(form.get('id'));
    if (!id.success) return { ok: false, message: 'failed' };
    const { data: there, error: lost } = await db.from('private_dates').select('id').eq('id', id.data).maybeSingle();
    if (lost) return { ok: false, message: 'failed' };
    if (!there) return { ok: false, message: 'gone' };
    const { error } = await db.from('private_dates').update(row).eq('id', id.data);
    if (error) return { ok: false, message: 'failed' };
  }
  refresh();
  return { ok: true };
}

export async function deleteDate(_: ActionState, form: FormData): Promise<ActionState> {
  if (sampleEventsEnabled()) return { ok: false, message: 'sample' };
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return { ok: false, message: 'failed' };
  const db = await me();
  if (!db) return { ok: false, message: 'signIn' };
  const { error } = await db.from('private_dates').delete().eq('id', id.data);
  if (error) return { ok: false, message: 'failed' };
  refresh();
  return { ok: true, message: 'deleted' };
}
