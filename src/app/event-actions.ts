'use server';

import { randomBytes, randomUUID } from 'node:crypto';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { href, isLocale, type Locale } from '@/i18n';
import { checkDraft, draftFromFound, draftRow, makeSlug, type DraftErrors, type EventDraft } from '@/lib/events/draft';
import { cityList } from '@/lib/events/cities';
import { PUBLIC_CATEGORIES } from '@/lib/events/types';
import { myHosts } from '@/lib/hosts-data';
import { openLink } from '@/lib/import/open-link';
import { supabaseEnv } from '@/lib/supabase/env';
import { EVENTS_TAG, sessionClient } from '@/lib/supabase/server';
import { getViewer, safePath } from '@/lib/viewer';
import { importEvent } from '@shared/import';

type Trouble = 'signIn' | 'tooMany' | 'failed';
const trouble = (error: { code?: string | undefined; status?: number | undefined }): Trouble => (error.code === 'PT429' || error.status === 429 ? 'tooMany' : 'failed');
const uuid = z.string().uuid();

export type ReadAnswer =
  | { ok: true; draft: Partial<EventDraft>; missing: ('date' | 'time' | 'place')[]; cancelled: boolean }
  | { ok: false; message: Trouble | 'closed' | 'unreachable' | 'nothing' };

/** Fills in the form from a link or the text of a post. Nothing is saved: the person checks it first. */
export async function readLink(input: string): Promise<ReadAnswer> {
  const text = z.string().trim().min(1).max(20_000).safeParse(input);
  if (!text.success) return { ok: false, message: 'nothing' };
  const db = await sessionClient();
  if (!db || !(await getViewer())) return { ok: false, message: 'signIn' };
  const { error } = await db.rpc('use_tool', { tool: 'read link' });
  if (error) return { ok: false, message: trouble(error) };
  const answer = await importEvent(text.data, Date.now(), openLink);
  if (!answer.ok) return { ok: false, message: answer.reason };
  return { ok: true, draft: draftFromFound(answer.found), missing: answer.missing, cancelled: answer.found.cancelled === true };
}

const text = (max: number) => z.string().max(max);
const draftShape = z.object({
  title: text(400), category: z.enum(['', ...PUBLIC_CATEGORIES]), audience: z.union([z.literal('public'), uuid, z.string().regex(/^host:[0-9a-f-]{36}$/)]),
  date: text(10), time: text(8), endDate: text(10), endTime: text(8), allDay: z.boolean(), online: z.boolean(),
  city: text(40), area: text(400), venue: text(400), host: text(400), paid: z.boolean(), feeUnknown: z.boolean().default(false), priceMin: text(20), priceMax: text(20),
  websiteUrl: text(2100), registrationUrl: text(2100), capacity: text(20), description: text(20_000), imageUrl: text(500),
});

const posterBase = () => `${supabaseEnv()?.url}/storage/v1/object/public/posters/`;

/** Removes a picture nobody uses any more. The storage rules only let people delete their own. */
async function dropPoster(db: NonNullable<Awaited<ReturnType<typeof sessionClient>>>, url: string | null | undefined, me: string) {
  const path = url?.startsWith(posterBase()) ? url.slice(posterBase().length) : '';
  if (path.startsWith(`${me}/`)) await db.storage.from('posters').remove([path]);
}

export type SaveAnswer = { ok: true; slug: string } | { ok: false; errors?: DraftErrors; message?: Trouble };

/** Adds an event, or changes one when `id` is given. The database decides who may do which. */
export async function saveEvent(input: EventDraft, id: string | null): Promise<SaveAnswer> {
  const shape = draftShape.safeParse(input);
  if (!shape.success || (id !== null && !uuid.safeParse(id).success)) return { ok: false, message: 'failed' };
  const draft = shape.data;
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db) return { ok: false, message: 'signIn' };

  const errors = checkDraft(draft, Date.now(), id !== null);
  if (!draft.online && draft.city && !(await cityList()).some((c) => c.slug === draft.city)) errors.city = 'needCity';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const { data: categories, error: noCategories } = await db.from('categories').select('id,slug').eq('slug', draft.category);
  if (noCategories || !categories[0]) return { ok: false, message: 'failed' };
  const row = { ...draftRow(draft), category_id: categories[0].id as string };
  const canPublish = viewer.role !== 'member';

  if (id !== null) {
    const [{ data: access }, { data: old }] = await Promise.all([
      db.rpc('event_access', { event: id }),
      db.from('events').select('slug,team_id,organizer_id,banner_image_url').eq('id', id).maybeSingle(),
    ]);
    if (!old || !(access as { can_edit: boolean }[] | null)?.[0]?.can_edit) return { ok: false, message: 'failed' };
    if (row.banner_image_url !== old.banner_image_url && row.banner_image_url && !row.banner_image_url.startsWith(posterBase())) return { ok: false, message: 'failed' };
    // A public event that changes goes back to review, unless a moderator or the people of its verified host changed it.
    const direct = canPublish || (old.organizer_id !== null && (await myHosts()).some((h) => h.id === old.organizer_id && h.verified && !h.suspended));
    // The host's own name is shown, so no other one is stored beside it.
    const next = old.organizer_id === null ? row : { ...row, host_name: null };
    const { error } = await db.from('events').update(old.team_id === null && !direct ? { ...next, status: 'pending' } : next).eq('id', id);
    if (error) return { ok: false, message: trouble(error) };
    if (old.banner_image_url !== row.banner_image_url) await dropPoster(db, old.banner_image_url as string | null, viewer.id);
    updateTag(EVENTS_TAG);
    return { ok: true, slug: old.slug as string };
  }

  if (row.banner_image_url && !row.banner_image_url.startsWith(`${posterBase()}${viewer.id}/`)) return { ok: false, message: 'failed' };
  // The database would quietly drop a host that is not theirs and add the event in their own name, so it is checked first.
  const asHost = draft.audience.startsWith('host:');
  const host = asHost ? (await myHosts()).find((h) => `host:${h.id}` === draft.audience && !h.suspended) : undefined;
  if (asHost && !host) return { ok: false, message: 'failed' };
  const team = asHost || draft.audience === 'public' ? null : draft.audience;
  const extra = host ? { organizer_id: host.id, host_name: null } : {};
  for (let tries = 0; ; tries++) {
    const slug = makeSlug(draft.title, draft.category, randomBytes(4).toString('hex').slice(0, 4 + tries));
    const { error } = await db.from('events').insert({ ...row, ...extra, slug, team_id: team, status: team || canPublish || host?.verified ? 'published' : 'pending' });
    if (!error) {
      updateTag(EVENTS_TAG);
      return { ok: true, slug };
    }
    // Somebody has this address already. One more letter makes it free.
    if (error.code !== '23505' || tries === 3) return { ok: false, message: trouble(error) };
  }
}

export type PosterAnswer = { ok: true; url: string } | { ok: false; message: Trouble | 'badImage' };

/** Checks a picture by opening it, whatever its name says, and stores a small WebP without its hidden details, such as where it was taken. */
export async function addPoster(form: FormData): Promise<PosterAnswer> {
  const file = form.get('poster');
  if (!(file instanceof File) || file.size === 0 || file.size > 4_000_000) return { ok: false, message: 'badImage' };
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db) return { ok: false, message: 'signIn' };
  const { error: limit } = await db.rpc('use_tool', { tool: 'add picture' });
  if (limit) return { ok: false, message: trouble(limit) };
  let small: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: 'error' });
    const { format, width, height } = await image.metadata();
    if (!format || !['jpeg', 'png', 'webp', 'avif', 'heif'].includes(format) || width < 200 || height < 200) return { ok: false, message: 'badImage' };
    small = await image.rotate().resize({ width: 1400, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    return { ok: false, message: 'badImage' };
  }
  const path = `${viewer.id}/${randomUUID()}.webp`;
  const { error } = await db.storage.from('posters').upload(path, small, { contentType: 'image/webp', cacheControl: '31536000' });
  return error ? { ok: false, message: 'failed' } : { ok: true, url: posterBase() + path };
}

const failed: ActionState = { ok: false, message: 'failed' };
const localeOf = (form: FormData): Locale => {
  const value = String(form.get('locale') ?? '');
  return isLocale(value) ? value : 'en';
};

/** Cancels an event, or puts a team's event back on. People who are going still see it, so nobody turns up. */
export async function setCancelled(_: ActionState, form: FormData): Promise<ActionState> {
  const id = uuid.safeParse(form.get('id'));
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db || !id.success) return failed;
  const { data } = await db.rpc('event_access', { event: id.data });
  if (!(data as { can_edit: boolean }[] | null)?.[0]?.can_edit) return failed;
  const { error } = await db.from('events').update({ status: form.has('undo') ? 'published' : 'cancelled' }).eq('id', id.data);
  if (error) return { ok: false, message: trouble(error) };
  updateTag(EVENTS_TAG);
  const slug = z.string().regex(/^[\w-]+$/).safeParse(form.get('slug'));
  const to = href(localeOf(form), slug.success ? `/e/${slug.data}` : '/team');
  redirect(safePath(String(form.get('back') ?? ''), to));
}

/** For something added by mistake. An event other people know about is cancelled instead. */
export async function deleteEvent(_: ActionState, form: FormData): Promise<ActionState> {
  const id = uuid.safeParse(form.get('id'));
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db || !id.success) return failed;
  const [{ data }, { data: old }] = await Promise.all([db.rpc('event_access', { event: id.data }), db.from('events').select('banner_image_url').eq('id', id.data).maybeSingle()]);
  if (!(data as { can_remove: boolean }[] | null)?.[0]?.can_remove) return failed;
  const { error } = await db.from('events').delete().eq('id', id.data);
  if (error) return { ok: false, message: trouble(error) };
  await dropPoster(db, old?.banner_image_url as string | null | undefined, viewer.id);
  updateTag(EVENTS_TAG);
  redirect(href(localeOf(form), '/me'));
}
