import 'server-only';
import { cache } from 'react';
import { sessionClient } from './supabase/server';

export interface Viewer {
  id: string;
  email: string | null;
  /** Empty until they have said what their team should call them. */
  name: string | null;
  role: 'member' | 'moderator' | 'admin';
  emailReminders: boolean;
}

/** Who is signed in. Asked once per request, however many components need it. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await sessionClient();
  if (!db) return null;
  // getClaims checks the signature. The cookie alone could be forged.
  const { data } = await db.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return null;
  const { data: profile } = await db.from('profiles').select('display_name,role,email_reminders').eq('id', id).maybeSingle();
  // The account was deleted on another device while this session was still open.
  if (!profile) return null;
  return { id, email: data.claims.email ?? null, name: profile.display_name, role: profile.role, emailReminders: profile.email_reminders };
});

export interface Member {
  id: string;
  name: string | null;
  me: boolean;
  owner: boolean;
}

export interface Team {
  id: string;
  name: string;
  owner: boolean;
  members: Member[];
  invite: { token: string; expiresAt: string } | null;
}

/** Every team the viewer is in, with its people. The database only returns their own. */
export const getMyTeams = cache(async (): Promise<Team[]> => {
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db) return [];
  const [teams, members, people, invites] = await Promise.all([
    db.from('teams').select('id,name').order('created_at'),
    db.from('team_members').select('team_id,user_id,role').order('joined_at'),
    db.from('profiles').select('id,display_name'),
    db.from('team_invites').select('team_id,token,expires_at'),
  ]);
  for (const { error } of [teams, members, people, invites]) if (error) throw new Error(error.message);
  const names = new Map(people.data?.map((p) => [p.id, p.display_name as string | null]));
  return (teams.data ?? []).map((team) => {
    const invite = invites.data?.find((i) => i.team_id === team.id && new Date(i.expires_at) > new Date());
    const list = (members.data ?? [])
      .filter((m) => m.team_id === team.id)
      .map((m): Member => ({ id: m.user_id, name: names.get(m.user_id) ?? null, me: m.user_id === viewer.id, owner: m.role === 'owner' }));
    return {
      id: team.id,
      name: team.name,
      owner: list.some((m) => m.me && m.owner),
      members: list,
      invite: invite ? { token: invite.token, expiresAt: invite.expires_at } : null,
    };
  });
});

/** A path on this site, for going back after signing in. Anything else becomes the fallback. */
export function safePath(path: string | null | undefined, fallback: string): string {
  if (!path?.startsWith('/')) return fallback;
  try {
    const base = 'http://event-radar.invalid';
    const url = new URL(path, base);
    return url.origin === base ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
