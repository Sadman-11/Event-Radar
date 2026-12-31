'use server';

import { updateTag } from 'next/cache';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { requireStaff } from '@/lib/admin';
import { EVENTS_TAG } from '@/lib/supabase/server';

/** Verifies or suspends a host, and takes either back. */
export async function changeHost(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const input = z.object({ id: z.string().uuid(), change: z.enum(['verify', 'unverify', 'suspend', 'lift']) }).safeParse({ id: form.get('id'), change: form.get('change') });
  if (!input.success) return { ok: false, message: 'failed' };
  const to = { verify: { verified: true }, unverify: { verified: false }, suspend: { suspended: true }, lift: { suspended: false } }[input.data.change];
  const { data, error } = await db.rpc('set_host', { host: input.data.id, ...to });
  if (error || data !== true) return { ok: false, message: 'failed' };
  // Event cards carry the host's name and badge.
  updateTag(EVENTS_TAG);
  return { ok: true, message: 'done' };
}
