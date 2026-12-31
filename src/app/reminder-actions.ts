'use server';

import { z } from 'zod';
import { sessionClient, visitorClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/viewer';

type Answer = 'ok' | 'signIn' | 'failed';

async function mine() {
  return (await getViewer()) ? sessionClient() : null;
}

/** Minutes before the start, for an event the person is going to. */
export async function setReminders(eventId: string, minutes: number[]): Promise<Answer> {
  const input = z.object({ event: z.string().uuid(), minutes: z.array(z.number().int().min(0).max(43_200)).max(10) }).safeParse({ event: eventId, minutes });
  if (!input.success) return 'failed';
  const db = await mine();
  if (!db) return 'signIn';
  return (await db.rpc('set_reminders', input.data)).error ? 'failed' : 'ok';
}

/** The half of the key pair that browsers need. Empty until reminders have run once. */
export async function pushKey(): Promise<string | null> {
  const answer = await (await sessionClient())?.rpc('push_public_key');
  return answer && !answer.error && typeof answer.data === 'string' ? answer.data : null;
}

export async function addDevice(input: { endpoint: string; p256dh: string; auth: string }): Promise<Answer> {
  const device = z.object({ endpoint: z.string().url().startsWith('https://').max(1000), p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{16,40}=*$/) }).safeParse(input);
  if (!device.success) return 'failed';
  const db = await mine();
  if (!db) return 'signIn';
  return (await db.rpc('add_push', device.data)).error ? 'failed' : 'ok';
}

export async function removeDevice(endpoint: string): Promise<void> {
  const url = z.string().url().max(1000).safeParse(endpoint);
  const db = await mine();
  if (db && url.success) await db.from('push_subscriptions').delete().eq('endpoint', url.data);
}

export async function setEmailReminders(on: boolean): Promise<Answer> {
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db) return 'signIn';
  return (await db.from('profiles').update({ email_reminders: on === true }).eq('id', viewer.id)).error ? 'failed' : 'ok';
}

/** From the link in an email. Works signed out. */
export async function unsubscribe(token: string, stop: boolean): Promise<boolean> {
  if (!z.string().uuid().safeParse(token).success) return false;
  const answer = await visitorClient()?.rpc('unsubscribe', { token, stop });
  return answer?.data === true;
}
