'use server';

import { updateTag } from 'next/cache';
import { z } from 'zod';
import { EVENTS_TAG, sessionClient } from '@/lib/supabase/server';

export async function followHost(hostId: string, follow: boolean): Promise<'on' | 'off' | 'signIn' | 'failed'> {
  const db = await sessionClient();
  const { data: me } = (await db?.auth.getClaims()) ?? {};
  if (!db || !me?.claims.sub) return 'signIn';
  if (!z.string().uuid().safeParse(hostId).success) return 'failed';
  const { data, error } = await db.rpc('follow_host', { host: hostId, follow });
  if (error) return 'failed';
  // The follower number on the page is shared between visitors for a minute.
  updateTag(EVENTS_TAG);
  return data ? 'on' : 'off';
}
