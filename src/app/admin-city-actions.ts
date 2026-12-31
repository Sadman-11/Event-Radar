'use server';

import { updateTag } from 'next/cache';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { requireStaff } from '@/lib/admin';
import { EVENTS_TAG } from '@/lib/supabase/server';

const name = z.string().trim().min(1).max(40);
const address = z.string().trim().toLowerCase().max(40);

async function answer(call: PromiseLike<{ data: unknown; error: unknown }>): Promise<ActionState> {
  const { data, error } = await call;
  if (error || data !== 'done') return { ok: false, message: typeof data === 'string' ? data : 'failed' };
  updateTag(EVENTS_TAG);
  return { ok: true, message: 'done' };
}

const cityForm = (form: FormData) => z.object({ city: address, english: name, bangla: name }).safeParse({ city: form.get('city'), english: form.get('english'), bangla: form.get('bangla') });

export async function addCity(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const input = cityForm(form);
  return input.success ? answer(db.rpc('add_city', input.data)) : { ok: false, message: 'bad' };
}

export async function renameCity(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const input = cityForm(form);
  return input.success ? answer(db.rpc('rename_city', input.data)) : { ok: false, message: 'bad' };
}

export async function removeCity(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const city = address.safeParse(form.get('city'));
  return city.success ? answer(db.rpc('remove_city', { city: city.data })) : { ok: false, message: 'failed' };
}
