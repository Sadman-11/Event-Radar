/** Teams, who is going, and invites. The database only ever answers about the person's own teams. */
import { privateStore } from '../native/private-store';
import { SITE, type Database } from './backend';
import { fetchTeamRows, parseEvents, rowsOf, type PublicEvent } from './events';

export interface Person {
  id: string;
  /** Empty until they have said what their team should call them. */
  name: string | null;
  me: boolean;
}

export interface Team {
  id: string;
  name: string;
  owner: boolean;
  members: (Person & { owner: boolean })[];
  invite: { token: string; expiresAt: string } | null;
}

export interface TeamData {
  /** When it was read from the database. */
  at: number;
  /** What this person is called. */
  name: string | null;
  teams: Team[];
  /** Everybody on the person's teams, themselves first. */
  people: Person[];
  /** Event id to the ids of who is going, for the person and their teammates. */
  going: Map<string, Set<string>>;
  /** Events only their teams can see. */
  events: PublicEvent[];
}

interface TeamRows {
  at: number;
  me: string;
  teams: { id: string; name: string }[];
  members: { team_id: string; user_id: string; role: string }[];
  people: { id: string; display_name: string | null }[];
  invites: { team_id: string; token: string; expires_at: string }[];
  going: { event_id: string; user_id: string }[];
  events: unknown[];
}

export function shapeTeam(rows: TeamRows): TeamData {
  const names = new Map(rows.people.map((p) => [p.id, p.display_name]));
  const teams = rows.teams.map((team): Team => {
    const members = rows.members
      .filter((m) => m.team_id === team.id)
      .map((m) => ({ id: m.user_id, name: names.get(m.user_id) ?? null, me: m.user_id === rows.me, owner: m.role === 'owner' }));
    const invite = rows.invites.find((i) => i.team_id === team.id && Date.parse(i.expires_at) > Date.now());
    return {
      id: team.id,
      name: team.name,
      owner: members.some((m) => m.me && m.owner),
      members,
      invite: invite ? { token: invite.token, expiresAt: invite.expires_at } : null,
    };
  });
  const people = new Map<string, Person>([[rows.me, { id: rows.me, name: names.get(rows.me) ?? null, me: true }]]);
  for (const { id, name, me } of teams.flatMap((t) => t.members)) if (!people.has(id)) people.set(id, { id, name, me });
  const going = new Map<string, Set<string>>();
  for (const { event_id, user_id } of rows.going) going.set(event_id, (going.get(event_id) ?? new Set()).add(user_id));
  return { at: rows.at, name: names.get(rows.me) ?? null, teams, people: [...people.values()], going, events: parseEvents(rows.events) };
}

/** Everyone who is going to this event and is on one of the person's teams, or is the person. */
export const goingTo = (team: TeamData | null, eventId: string): Person[] => team?.people.filter((p) => team.going.get(eventId)?.has(p.id)) ?? [];

const KEY = 'team';

export async function fetchTeam(db: Database, me: string): Promise<TeamData> {
  const at = Date.now();
  const [teams, members, people, invites, going, events] = await Promise.all([
    db.from('teams').select('id,name').order('created_at'),
    db.from('team_members').select('team_id,user_id,role').order('joined_at'),
    db.from('profiles').select('id,display_name'),
    db.from('team_invites').select('team_id,token,expires_at'),
    db.from('rsvps').select('event_id,user_id').order('created_at', { ascending: false }).limit(2000),
    fetchTeamRows(db, at),
  ]);
  const rows = {
    at, me, events,
    teams: rowsOf(teams), members: rowsOf(members), people: rowsOf(people), invites: rowsOf(invites), going: rowsOf(going),
  } as TeamRows;
  // The account was deleted on another device while this session was still open.
  if (!rows.people.some((p) => p.id === me)) throw new Refused('signedOut');
  const data = shapeTeam(rows);
  await privateStore.setItem(KEY, JSON.stringify(rows)).catch(() => undefined);
  return data;
}

/** The team as it was last seen, for opening the app without a connection. */
export async function keptTeam(me: string): Promise<TeamData | null> {
  try {
    const rows = JSON.parse((await privateStore.getItem(KEY)) ?? 'null') as TeamRows | null;
    return rows?.me === me ? shapeTeam(rows) : null;
  } catch {
    return null;
  }
}

export const forgetTeam = () => privateStore.removeItem(KEY);

// Changing things --------------------------------------------------------------------------------

/** Keys in the texts, under `answers`. */
export type Problem = 'failed' | 'tooMany' | 'badEmail' | 'needName' | 'needTeam' | 'badInvite' | 'oldInvite' | 'teamFull' | 'link' | 'signedOut' | 'closed' | 'full' | 'gone' | 'notAllowed' | 'needReason';

export class Refused extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

const refuse = (error: { code?: string | undefined; status?: number | undefined; message: string } | null) => {
  if (!error) return;
  throw new Refused(error.code === 'PT429' || error.status === 429 ? 'tooMany' : error.code === 'P0001' ? 'teamFull' : 'failed');
};

/** Up to 60 letters, the same as the database allows. */
const shortName = (value: string, problem: Problem) => {
  const name = value.trim();
  if (!name || [...name].length > 60) throw new Refused(problem);
  return name;
};

export async function saveName(db: Database, me: string, value: string): Promise<void> {
  const { error } = await db.from('profiles').update({ display_name: shortName(value, 'needName') }).eq('id', me);
  refuse(error);
}

export async function createTeam(db: Database, me: string, team: string, name: string): Promise<void> {
  const teamName = shortName(team, 'needTeam');
  await saveName(db, me, name);
  const { error } = await db.rpc('create_team', { team_name: teamName });
  refuse(error);
}

/** The 32 letters and digits at the end of an invite link, from the link, a message with the link, or on their own. */
export const inviteIn = (value: string): string | null => /(?:\/join\/|^\s*)([0-9a-f]{32})(?![0-9a-z])/i.exec(value)?.[1]?.toLowerCase() ?? null;
export const inviteLink = (token: string) => `${SITE}/join/${token}`;

export interface Invite {
  team: string;
  members: number;
  joined: boolean;
}

/** Null when the link is old or wrong. */
export async function readInvite(db: Database, token: string): Promise<Invite | null> {
  const { data, error } = await db.rpc('invite_details', { invite: token });
  refuse(error);
  const row = (data as { team_name: string; members: number | string; joined: boolean }[] | null)?.[0];
  return row ? { team: row.team_name, members: Number(row.members), joined: row.joined } : null;
}

export async function joinTeam(db: Database, me: string, token: string, name: string): Promise<void> {
  await saveName(db, me, name);
  const { data, error } = await db.rpc('join_team', { invite: token });
  refuse(error);
  if (!data) throw new Refused('oldInvite');
}

export async function newInvite(db: Database, team: string): Promise<void> {
  const { error } = await db.rpc('new_invite', { team });
  refuse(error);
}

/** Tells the team. The database answers whether there was still a place. */
export async function setGoing(db: Database, event: string, going: boolean): Promise<void> {
  const { data, error } = await db.rpc('set_going', { event, going });
  refuse(error);
  if (data === 'full') throw new Refused('full');
  if (data !== (going ? 'on' : 'off')) throw new Refused('closed');
}
