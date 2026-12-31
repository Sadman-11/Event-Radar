/** Who is signed in on this phone, and their teams. Everything else in the app works without it. */
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useSyncExternalStore } from 'react';
import { backend, connected, type Database } from '../data/backend';
import { readReturn, RETURN_TO } from '../data/sign-in';
import { createTeam, fetchTeam, forgetTeam, joinTeam, keptTeam, newInvite, Refused, saveName, setGoing, type Problem, type TeamData } from '../data/team';
import { privateStore } from '../native/private-store';

export interface AccountState {
  /** off: this build has no database. */
  phase: 'off' | 'loading' | 'out' | 'in';
  me: { id: string; email: string | null } | null;
  team: TeamData | null;
  teamPhase: 'idle' | 'loading' | 'ready' | 'failed';
  /** The browser came back and the answer is being checked. */
  returning: boolean;
  /** Why the last sign-in did not work, or why it ended. */
  problem: Problem | null;
}

const ME = 'me';
const ANSWERED = 'answered';
/** Opening the page again within this time does not ask the database again. */
const FRESH = 60_000;

let state: AccountState = { phase: connected ? 'loading' : 'off', me: null, team: null, teamPhase: 'idle', returning: false, problem: null };
const listeners = new Set<() => void>();

function set(patch: Partial<AccountState>) {
  state = { ...state, ...patch };
  for (const run of listeners) run();
}

export const useAccount = () =>
  useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => listeners.delete(run);
    },
    () => state,
  );

export const problemOf = (error: unknown): Problem => (error instanceof Refused ? error.problem : 'failed');

async function drop(problem: Problem | null = null) {
  set({ phase: 'out', me: null, team: null, teamPhase: 'idle', problem });
  await Promise.all([privateStore.removeItem(ME), privateStore.removeItem('session'), forgetTeam()]).catch(() => undefined);
}

let watched: Database | undefined;
/** Who is signed in, for the parts of the app that ask on their behalf. */
export const currentPerson = (): string | null => state.me?.id ?? null;

export async function database(): Promise<Database> {
  const db = await backend();
  if (watched !== db) {
    watched = db;
    // The library ends a session that was closed elsewhere, such as when the account was deleted.
    db.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && state.me) void drop('signedOut');
    });
  }
  return db;
}

async function enter(user: { id: string; email?: string | undefined }) {
  const me = { id: user.id, email: user.email ?? null };
  await privateStore.setItem(ME, JSON.stringify(me)).catch(() => undefined);
  set({ phase: 'in', me, team: null, teamPhase: 'idle', problem: null });
  await loadTeam(0);
}

let loading: Promise<void> | null = null;

/** Reads the teams again, unless that was just done. Offline, what was last seen stays. */
export function loadTeam(fresh = FRESH): Promise<void> {
  const { me, team } = state;
  if (!me || (team && state.teamPhase === 'ready' && Date.now() - team.at < fresh)) return Promise.resolve();
  loading ??= (async () => {
    set({ teamPhase: 'loading' });
    try {
      const db = await database();
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      if (!data.session) return await drop('signedOut');
      const next = await fetchTeam(db, me.id);
      if (state.me?.id === me.id) set({ team: next, teamPhase: 'ready' });
    } catch (error) {
      if (state.me?.id !== me.id) return;
      if (error instanceof Refused && error.problem === 'signedOut') await drop('signedOut');
      else set({ teamPhase: 'failed' });
    }
  })().finally(() => (loading = null));
  return loading;
}

/** Changes something, then reads the teams again so every screen shows it. */
async function change(run: (db: Database, me: string) => Promise<void>): Promise<void> {
  const { me } = state;
  if (!me) throw new Refused('signedOut');
  await run(await database(), me.id);
  // A read that began before the change would bring back the old answer.
  await loading;
  await loadTeam(0);
}

export const startTeam = (team: string, name: string) => change((db, me) => createTeam(db, me, team, name));
export const enterTeam = (token: string, name: string) => change((db, me) => joinTeam(db, me, token, name));
export const rename = (name: string) => change((db, me) => saveName(db, me, name));
export const renewInvite = (team: string) => change((db) => newInvite(db, team));

export async function tellGoing(event: string, going: boolean): Promise<void> {
  const { me } = state;
  if (!me) throw new Refused('signedOut');
  await setGoing(await database(), event, going);
  if (state.team) {
    // Shown at once. The number of people follows when the lists are read again.
    const all = new Map(state.team.going);
    const people = new Set(all.get(event));
    if (going) people.add(me.id);
    else people.delete(me.id);
    all.set(event, people);
    set({ team: { ...state.team, going: all } });
  }
  void Promise.resolve(loading).then(() => loadTeam(0));
}

// Signing in ------------------------------------------------------------------------------------

/** On the phone the browser opens the app again. While developing, it comes back to this same page. */
const returnTo = () => (Capacitor.isNativePlatform() ? RETURN_TO : `${location.origin}${location.pathname}?signed-in=1`);

/** Google does not allow signing in inside an app's own web view, so this opens the phone's browser. */
export async function signInWithGoogle(): Promise<void> {
  set({ problem: null });
  const db = await database();
  const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnTo(), skipBrowserRedirect: true } });
  if (error || !data.url) throw new Refused('failed');
  // Capacitor hands every address outside the app to the browser.
  location.assign(data.url);
}

export async function signInWithEmail(value: string): Promise<void> {
  const email = value.trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused('badEmail');
  set({ problem: null });
  const db = await database();
  const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: returnTo() } });
  if (error) throw new Refused(error.status === 429 ? 'tooMany' : 'failed');
}

export async function finishSignIn(address: string): Promise<void> {
  const answer = readReturn(address);
  if (!answer || state.phase === 'off') return;
  if (answer.kind === 'cancelled') return;
  if (answer.kind === 'refused') return set({ problem: 'link' });
  // Android hands over the same address again when it rebuilds the app. A code works once.
  if ((await privateStore.getItem(ANSWERED)) === answer.code) return;
  await privateStore.setItem(ANSWERED, answer.code);
  set({ returning: true, problem: null });
  try {
    const { data, error } = await (await database()).auth.exchangeCodeForSession(answer.code);
    if (error) set({ problem: error.name === 'AuthRetryableFetchError' ? 'failed' : 'link' });
    else await enter(data.user);
  } catch {
    set({ problem: 'failed' });
  } finally {
    set({ returning: false });
  }
}

export async function signOut(): Promise<void> {
  // Only this phone. Their browser stays signed in. Offline, the session is still forgotten here.
  const db = await database().catch(() => null);
  set({ phase: 'out', me: null, team: null, teamPhase: 'idle', problem: null });
  await db?.auth.signOut({ scope: 'local' }).catch(() => undefined);
  await drop();
}

let started = false;

/** Once, when the app opens. Shows what was last seen before asking the database anything. */
export async function startAccount(): Promise<void> {
  if (started || state.phase === 'off') return;
  started = true;
  const saved = await privateStore.getItem(ME).catch(() => null);
  const me = saved ? (JSON.parse(saved) as NonNullable<AccountState['me']>) : null;
  if (me) {
    set({ phase: 'in', me, team: await keptTeam(me.id) });
    void loadTeam(0);
  } else set({ phase: 'out' });
  if (Capacitor.isNativePlatform()) void NativeApp.addListener('appUrlOpen', ({ url }) => void finishSignIn(url));
  else if (new URLSearchParams(location.search).has('signed-in')) {
    const address = location.href;
    history.replaceState(null, '', location.pathname);
    await finishSignIn(address);
  }
}
