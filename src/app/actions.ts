'use server';

import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { href, isLocale, type Locale } from '@/i18n';
import { siteUrl } from '@/lib/site';
import { EVENTS_TAG, sessionClient } from '@/lib/supabase/server';
import { safePath } from '@/lib/viewer';

/** `message` is a key in the texts the form was given, so every answer exists in both languages. */
export type ActionState = { ok: boolean; message: string } | null;
type Action = (previous: ActionState, form: FormData) => Promise<ActionState>;

const failed: ActionState = { ok: false, message: 'failed' };
const say = (message: string): ActionState => ({ ok: false, message });
const problem = (error: { code?: string | undefined; status?: number | undefined }): ActionState =>
  error.code === 'PT429' || error.status === 429 ? say('tooMany') : failed;

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const localeOf = (form: FormData): Locale => {
  const value = text(form, 'locale');
  return isLocale(value) ? value : 'en';
};
const name = z.string().min(1).max(60);
const uuid = z.string().uuid();
const token = z.string().regex(/^[0-9a-f]{32}$/);

const comeBack = (form: FormData) =>
  `${siteUrl()}/auth/confirm?${new URLSearchParams({ next: safePath(text(form, 'next'), href(localeOf(form), '/team')) })}`;

export const signInWithEmail: Action = async (_, form) => {
  const email = z.string().email().max(254).safeParse(text(form, 'email'));
  if (!email.success) return say('badEmail');
  const db = await sessionClient();
  if (!db) return say('off');
  const { error } = await db.auth.signInWithOtp({ email: email.data, options: { emailRedirectTo: comeBack(form) } });
  return error ? problem(error) : { ok: true, message: 'sent' };
};

export const signInWithGoogle: Action = async (_, form) => {
  const db = await sessionClient();
  if (!db) return say('off');
  const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: comeBack(form) } });
  if (error || !data.url) return failed;
  redirect(data.url);
};

export async function signOut(form: FormData): Promise<void> {
  const db = await sessionClient();
  // Only this browser. Their phone stays signed in.
  await db?.auth.signOut({ scope: 'local' });
  redirect(href(localeOf(form), '/'));
}

/** Teammates need something to call a person, so forms that touch a team ask for it when it is missing. */
async function saveNameFrom(form: FormData, db: NonNullable<Awaited<ReturnType<typeof sessionClient>>>): Promise<ActionState> {
  if (!form.has('name')) return null;
  const parsed = name.safeParse(text(form, 'name'));
  if (!parsed.success) return say('needName');
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub) return say('signIn');
  const { error } = await db.from('profiles').update({ display_name: parsed.data, locale: localeOf(form) }).eq('id', data.claims.sub);
  return error ? problem(error) : null;
}

export const saveName: Action = async (_, form) => {
  const db = await sessionClient();
  if (!db) return failed;
  return (await saveNameFrom(form, db)) ?? { ok: true, message: 'saved' };
};

export const createTeam: Action = async (_, form) => {
  const team = name.safeParse(text(form, 'team'));
  if (!team.success) return say('needTeam');
  const db = await sessionClient();
  if (!db) return failed;
  const wrong = await saveNameFrom(form, db);
  if (wrong) return wrong;
  const { error } = await db.rpc('create_team', { team_name: team.data });
  if (error) return problem(error);
  redirect(href(localeOf(form), '/team/manage'));
};

export const joinTeam: Action = async (_, form) => {
  const invite = token.safeParse(text(form, 'token'));
  const db = await sessionClient();
  if (!db || !invite.success) return failed;
  const wrong = await saveNameFrom(form, db);
  if (wrong) return wrong;
  const { data, error } = await db.rpc('join_team', { invite: invite.data });
  if (error) return error.code === 'P0001' ? say('full') : problem(error);
  if (!data) return say('oldLink');
  redirect(href(localeOf(form), '/team'));
};

export const renameTeam: Action = async (_, form) => {
  const team = z.object({ id: uuid, name }).safeParse({ id: text(form, 'id'), name: text(form, 'team') });
  if (!team.success) return say('needTeam');
  const db = await sessionClient();
  const answer = await db?.from('teams').update({ name: team.data.name }).eq('id', team.data.id);
  if (!answer || answer.error) return failed;
  redirect(href(localeOf(form), '/team/manage'));
};

export const newInvite: Action = async (_, form) => {
  const id = uuid.safeParse(text(form, 'id'));
  const db = await sessionClient();
  if (!db || !id.success) return failed;
  const { error } = await db.rpc('new_invite', { team: id.data });
  if (error) return problem(error);
  redirect(href(localeOf(form), '/team/manage'));
};

export const turnOffInvite: Action = async (_, form) => {
  const id = uuid.safeParse(text(form, 'id'));
  const db = await sessionClient();
  if (!db || !id.success) return failed;
  const { error } = await db.from('team_invites').delete().eq('team_id', id.data);
  if (error) return problem(error);
  redirect(href(localeOf(form), '/team/manage'));
};

/** Leaving, or an owner removing someone. The database checks which of the two is allowed. */
export const removeMember: Action = async (_, form) => {
  const who = z.object({ team: uuid, person: uuid }).safeParse({ team: text(form, 'id'), person: text(form, 'person') });
  const db = await sessionClient();
  if (!db || !who.success) return failed;
  const { error } = await db.from('team_members').delete().eq('team_id', who.data.team).eq('user_id', who.data.person);
  if (error) return problem(error);
  updateTag(EVENTS_TAG);
  redirect(href(localeOf(form), form.has('leave') ? '/team' : '/team/manage'));
};

export const deleteAccount: Action = async (_, form) => {
  const db = await sessionClient();
  const { data } = (await db?.auth.getClaims()) ?? {};
  const id = data?.claims.sub;
  if (!db || !id) return failed;
  // Files are not rows, so deleting the account does not reach them.
  const files = await db.storage.from('posters').list(id, { limit: 1000 });
  if (files.data?.length) await db.storage.from('posters').remove(files.data.map((f) => `${id}/${f.name}`));
  const { error } = await db.rpc('delete_account');
  if (error) return problem(error);
  await db.auth.signOut({ scope: 'local' });
  updateTag(EVENTS_TAG);
  redirect(href(localeOf(form), '/'));
};

export type GoingAnswer = 'on' | 'off' | 'full' | 'closed' | 'signIn' | 'failed';

export async function setGoing(eventId: string, going: boolean): Promise<GoingAnswer> {
  const db = await sessionClient();
  const { data: me } = (await db?.auth.getClaims()) ?? {};
  if (!db || !me?.claims.sub) return 'signIn';
  if (!uuid.safeParse(eventId).success) return 'failed';
  const { data, error } = await db.rpc('set_going', { event: eventId, going });
  if (error || data === 'missing') return 'failed';
  updateTag(EVENTS_TAG);
  return data as GoingAnswer;
}

export async function setSaved(eventId: string, saved: boolean): Promise<'ok' | 'signIn' | 'failed'> {
  const db = await sessionClient();
  const { data: me } = (await db?.auth.getClaims()) ?? {};
  if (!db || !me?.claims.sub) return 'signIn';
  if (!uuid.safeParse(eventId).success) return 'failed';
  const { error } = saved
    ? await db.from('saved_events').insert({ event_id: eventId })
    : await db.from('saved_events').delete().eq('event_id', eventId);
  // 23505: it was saved already, on another device or by a double tap.
  return error && error.code !== '23505' ? 'failed' : 'ok';
}
