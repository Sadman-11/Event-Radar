/** Reads sources: claim one, open it, and tell the database what was in it. */
import type { FeedAnswer } from '@/lib/import/open-link';
import { readFeed, toImport } from './feed';
import type { Problem } from './types';

type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;
type Open = (url: string) => Promise<FeedAnswer>;

const AT_ONCE = 4;

export type Outcome =
  | { ok: true; added: number; updated: number; same: number; cancelled: number; broken: number }
  | { ok: false; problem: Problem };

interface Claimed {
  id: string;
  url: string;
  claim: string;
  known: Record<string, string>;
}

interface Options {
  rpc: Rpc;
  open: Open;
  /** Moves the clock, for tests. */
  now?: () => Date;
}

/** Null when the source was deleted while it was being read. */
async function readClaimed({ url, claim, known }: Claimed, { rpc, open, now = () => new Date() }: Options, key?: string): Promise<Outcome | null> {
  const opened = await open(url);
  const at = now();
  let answer: Record<string, unknown>;
  if (opened.ok) {
    const feed = readFeed(opened.bytes, at.getTime(), opened.charset);
    answer = feed ? { ok: true, ...toImport(feed, known, at.getTime()) } : { ok: false, problem: 'notFeed' };
  } else answer = { ok: false, problem: opened.problem };
  return (await rpc('finish_source', { claim, answer, ...(key ? { key, at: at.toISOString() } : {}) })) as Outcome | null;
}

/** One source, now, for a moderator. Null when somebody else is reading it, or it is gone. */
export async function readOne(source: string, options: Options): Promise<Outcome | null> {
  const [claimed] = (await options.rpc('claim_source', { source })) as Claimed[];
  return claimed ? readClaimed(claimed, options) : null;
}

/** Everything that is due, for the clock. Several of these may run at once: the database gives each source to one of them. */
export async function readDue({ key, budget = 35_000, ...options }: Options & { key: string; /** Takes no new source after this many milliseconds. */ budget?: number }): Promise<{ worked: number; failed: number }> {
  const began = Date.now();
  const total = { worked: 0, failed: 0 };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (Date.now() - began < budget) {
      const [claimed] = (await options.rpc('claim_source', { key, at: (options.now?.() ?? new Date()).toISOString() })) as Claimed[];
      if (!claimed) return;
      try {
        const outcome = await readClaimed(claimed, options, key);
        if (outcome) total[outcome.ok ? 'worked' : 'failed']++;
      } catch (e) {
        // The database writes this one down as failed when nobody reports back. The others go on.
        console.error('A source could not be saved:', e);
        total.failed++;
      }
    }
  }));
  return total;
}
