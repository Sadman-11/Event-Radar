'use server';

import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { requireStaff } from '@/lib/admin';
import { publicEventById } from '@/lib/admin-events';
import { EVENTS_TAG } from '@/lib/supabase/server';

const uuid = z.string().uuid();
const no = (message: string): ActionState => ({ ok: false, message });

export type ReviewAnswer = 'done' | 'gone' | 'reason' | 'failed';

export async function reviewEvent(id: string, approve: boolean, reason = ''): Promise<ReviewAnswer> {
  const { db } = await requireStaff();
  const input = z.object({ id: uuid, reason: z.string().max(500) }).safeParse({ id, reason });
  if (!input.success) return 'failed';
  const { data, error } = await db.rpc('review_event', { event: input.data.id, approve, reason: input.data.reason });
  if (error) return 'failed';
  updateTag(EVENTS_TAG);
  return data as ReviewAnswer;
}

/** Takes back the latest change to an event, such as an approval a moment ago. */
export async function undoLatest(eventId: string): Promise<boolean> {
  const { db } = await requireStaff();
  if (!uuid.safeParse(eventId).success) return false;
  const { data } = await db.rpc('history', { event: eventId });
  const latest = (data as { id: string; can_undo: boolean }[] | null)?.[0];
  if (!latest?.can_undo) return false;
  const answer = await db.rpc('undo_change', { change: latest.id });
  updateTag(EVENTS_TAG);
  return answer.data === 'done';
}

export async function undoChange(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return no('failed');
  const { data, error } = await db.rpc('undo_change', { change: id.data });
  if (error || data !== 'done') return no(data === 'newer' ? 'newer' : 'failed');
  updateTag(EVENTS_TAG);
  redirect('/admin/history');
}

/** Features, cancels, archives or brings back a public event. */
export async function changeEvent(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const input = z.object({ id: uuid, change: z.enum(['feature', 'unfeature', 'cancel', 'archive', 'restore']) }).safeParse({ id: form.get('id'), change: form.get('change') });
  if (!input.success) return no('failed');
  const to = { feature: { is_featured: true }, unfeature: { is_featured: false }, cancel: { status: 'cancelled' }, archive: { status: 'archived' }, restore: { status: 'published' } }[input.data.change];
  const { error } = await db.from('events').update(to).eq('id', input.data.id).is('team_id', null);
  if (error) return no('failed');
  updateTag(EVENTS_TAG);
  return { ok: true, message: 'done' };
}

const PARTS = ['title', 'when', 'place', 'price', 'host', 'website', 'register', 'closes', 'poster', 'about'] as const;

/** Joins two entries for one event. For each part, the form says whose version stays. */
export async function mergeEvents(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const input = z.object({ keep: uuid, other: uuid }).safeParse({ keep: form.get('keep'), other: form.get('other') });
  if (!input.success) return no('failed');
  // Read again here, so the form only chooses and never brings details of its own.
  const other = await publicEventById(db, input.data.other);
  if (!other) return no('gone');
  const take = new Set<string>(PARTS.filter((p) => form.get(p) === 'other'));
  const details = {
    ...(take.has('title') ? { title: other.title } : {}),
    ...(take.has('when') ? { start_time_utc: other.startsAt, end_time_utc: other.endsAt, all_day: other.allDay } : {}),
    ...(take.has('place') ? { city: other.city, area: other.area, venue: other.venue } : {}),
    ...(take.has('price') && !other.feeUnknown ? { price_min_cents: other.priceMin * 100, price_max_cents: other.priceMax * 100 } : {}),
    ...(take.has('host') ? { host_name: other.host?.name } : {}),
    ...(take.has('website') ? { website_url: other.websiteUrl } : {}),
    ...(take.has('register') ? { registration_url: other.registrationUrl } : {}),
    ...(take.has('closes') ? { register_by: other.registerBy } : {}),
    ...(take.has('poster') ? { banner_image_url: other.imageUrl } : {}),
    ...(take.has('about') ? { description: other.description } : {}),
  };
  const { data, error } = await db.rpc('merge_events', { ...input.data, details });
  if (error || data !== 'done') return no(data === 'gone' ? 'gone' : 'failed');
  updateTag(EVENTS_TAG);
  redirect('/admin');
}

export async function retryReminder(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff();
  const id = uuid.safeParse(form.get('id'));
  if (!id.success) return no('failed');
  const { data, error } = await db.rpc('retry_reminder', { reminder: id.data });
  if (error || data !== true) return no('failed');
  redirect('/admin/reminders');
}

export async function setRole(_: ActionState, form: FormData): Promise<ActionState> {
  const { db } = await requireStaff('admin');
  const input = z.object({ person: uuid, role: z.enum(['member', 'moderator', 'admin']) }).safeParse({ person: form.get('person'), role: form.get('role') });
  if (!input.success) return no('failed');
  const { data, error } = await db.rpc('set_role', { person: input.data.person, new_role: input.data.role });
  if (error || data !== 'done') return no(data === 'last' ? 'last' : 'failed');
  redirect(`/admin/people${form.get('q') ? `?q=${encodeURIComponent(String(form.get('q')))}` : ''}`);
}
