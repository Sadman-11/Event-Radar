/** The review queue of moderators and admins. For everybody else this stays empty, and nothing of it shows. */
import { useSyncExternalStore } from 'react';
import { changeEvent, fetchRole, fetchWaiting, review, undoLatest, type Change, type Role, type Waiting } from '../data/review';
import { Refused } from '../data/team';
import { currentPerson, database } from './account';

export type Did = 'approved' | 'rejected' | 'cancelled' | 'archived';

export interface ReviewState {
  role: Role;
  waiting: Waiting[];
  phase: 'idle' | 'loading' | 'ready' | 'failed';
  at: number;
  /** What was decided last, so a wrong tap can be taken back. */
  last: { id: string; title: string; did: Did } | null;
}

const NOTHING: ReviewState = { role: 'member', waiting: [], phase: 'idle', at: 0, last: null };
const FRESH = 60_000;
let state = NOTHING;
const listeners = new Set<() => void>();

function set(patch: Partial<ReviewState>) {
  state = { ...state, ...patch };
  for (const run of listeners) run();
}

export const useReview = () =>
  useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => listeners.delete(run);
    },
    () => state,
  );

export const isStaff = (role: Role) => role !== 'member';
export const forgetReview = () => set(NOTHING);

let loading: Promise<void> | null = null;

/** Asks who this person is and what waits, unless that was just done. */
export function loadReview(fresh = FRESH): Promise<void> {
  const me = currentPerson();
  if (!me || (state.phase === 'ready' && Date.now() - state.at < fresh)) return Promise.resolve();
  loading ??= (async () => {
    set({ phase: 'loading' });
    try {
      const db = await database();
      const role = await fetchRole(db, me);
      const waiting = isStaff(role) ? await fetchWaiting(db) : [];
      // Somebody else may have signed in meanwhile.
      if (currentPerson() === me) set({ role, waiting, phase: 'ready', at: Date.now() });
    } catch {
      if (currentPerson() === me) set({ phase: 'failed' });
    }
  })().finally(() => (loading = null));
  return loading;
}

async function act(event: { id: string; title: string }, did: Did, run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    // Somebody else was faster, or the role was taken away. Either way the list is old.
    if (error instanceof Refused && (error.problem === 'gone' || error.problem === 'notAllowed')) void loadReview(0);
    throw error;
  }
  set({ waiting: state.waiting.filter((w) => w.event.id !== event.id), last: { id: event.id, title: event.title, did } });
}

type Named = { id: string; title: string };
export const approve = (event: Named) => act(event, 'approved', async () => review(await database(), event.id, true));
export const reject = (event: Named, reason: string) => act(event, 'rejected', async () => review(await database(), event.id, false, reason));
export const change = (event: Named, what: Change) => act(event, what === 'cancel' ? 'cancelled' : 'archived', async () => changeEvent(await database(), event.id, what));

export async function undo(): Promise<void> {
  const { last } = state;
  if (!last) return;
  try {
    await undoLatest(await database(), last.id);
  } finally {
    set({ last: null });
    void loadReview(0);
  }
}
