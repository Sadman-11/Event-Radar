'use server';

import { randomBytes } from 'node:crypto';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { ActionState } from '@/app/actions';
import { href, isLocale, type Locale } from '@/i18n';
import { fixLink } from '@/lib/events/draft';
import { hostAddress } from '@/lib/hosts';
import { myHosts } from '@/lib/hosts-data';
import { supabaseEnv } from '@/lib/supabase/env';
import { EVENTS_TAG, sessionClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/viewer';

const failed: ActionState = { ok: false, message: 'failed' };
const say = (message: string): ActionState => ({ ok: false, message });
const problem = (error: { code?: string | undefined }): ActionState => (error.code === 'PT429' ? say('tooMany') : failed);
const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const localeOf = (form: FormData): Locale => {
  const value = text(form, 'locale');
  return isLocale(value) ? value : 'en';
};
const uuid = z.string().uuid();

/** The name, about and website of a host, or which of them is wrong. */
function details(form: FormData): { name: string; about: string | null; website: string | null } | string {
  const name = z.string().min(1).max(80).safeParse(text(form, 'name'));
  if (!name.success) return 'needName';
  const about = z.string().max(2000).safeParse(text(form, 'about').replace(/\r\n/g, '\n'));
  if (!about.success) return 'longText';
  const website = fixLink(text(form, 'website'));
  if (website === null) return 'badLink';
  return { name: name.data, about: about.data || null, website: website || null };
}

export async function createHost(_: ActionState, form: FormData): Promise<ActionState> {
  const host = details(form);
  if (typeof host === 'string') return say(host);
  const db = (await getViewer()) && (await sessionClient());
  if (!db) return failed;
  const { data, error } = await db.rpc('create_host', { host_name: host.name, wish: hostAddress(host.name, randomBytes(3).toString('hex')), about: host.about, website: host.website });
  if (error || typeof data !== 'string') return error ? problem(error) : failed;
  redirect(href(localeOf(form), `/host/${data}`));
}

export async function saveHost(_: ActionState, form: FormData): Promise<ActionState> {
  const id = uuid.safeParse(text(form, 'id'));
  const host = details(form);
  if (typeof host === 'string') return say(host);
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  const old = id.success ? (await myHosts()).find((h) => h.id === id.data && !h.suspended) : undefined;
  if (!db || !old) return failed;
  // Only the picture that is there already, or one this person has just added.
  const logo = text(form, 'logo');
  const posters = `${supabaseEnv()?.url}/storage/v1/object/public/posters/`;
  if (logo && logo !== old.logo_url && !logo.startsWith(`${posters}${viewer.id}/`)) return failed;
  const { data, error } = await db.from('organizers').update({ name: host.name, about: host.about, website: host.website, logo_url: logo || null }).eq('id', old.id).select('id');
  if (error || !data?.length) return error ? problem(error) : failed;
  // The storage rules only let people delete their own pictures.
  if (old.logo_url && old.logo_url !== logo && old.logo_url.startsWith(`${posters}${viewer.id}/`)) await db.storage.from('posters').remove([old.logo_url.slice(posters.length)]);
  // Event cards show the name and whether it is verified.
  updateTag(EVENTS_TAG);
  return { ok: true, message: 'saved' };
}

export async function addHostMember(_: ActionState, form: FormData): Promise<ActionState> {
  const who = z.object({ host: uuid, person: uuid }).safeParse({ host: text(form, 'id'), person: text(form, 'person') });
  const db = (await getViewer()) && (await sessionClient());
  if (!db || !who.success) return failed;
  const { data, error } = await db.rpc('add_host_member', { host: who.data.host, person: who.data.person });
  if (error) return problem(error);
  updateTag(EVENTS_TAG);
  return data === 'done' ? { ok: true, message: 'done' } : say(String(data));
}

/** An owner removing somebody, or a person leaving. The database checks which of the two is allowed. */
export async function removeHostMember(_: ActionState, form: FormData): Promise<ActionState> {
  const who = z.object({ host: uuid, person: uuid }).safeParse({ host: text(form, 'id'), person: text(form, 'person') });
  const slug = z.string().regex(/^[a-z0-9-]+$/).safeParse(text(form, 'slug'));
  const db = (await getViewer()) && (await sessionClient());
  if (!db || !who.success || !slug.success) return failed;
  const { data, error } = await db.rpc('remove_host_member', { host: who.data.host, person: who.data.person });
  if (error) return problem(error);
  if (data !== 'done') return say(String(data));
  updateTag(EVENTS_TAG);
  redirect(href(localeOf(form), form.has('leave') ? '/host' : `/host/${slug.data}`));
}
