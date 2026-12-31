/** What moderators read about a source. The admin pages are in English only. */
import type { Problem, Skipped, SkipReason } from './types';

export const PROBLEMS: Record<Problem, string> = {
  address: 'This address, or the one it leads to, is not one this site opens. It has to be an ordinary https address.',
  unreachable: 'The address did not open. The other site may be down, or the address has a mistake in it.',
  timeout: 'The other site took longer than 15 seconds to answer.',
  missing: 'There is nothing at this address. A calendar that is not public looks the same.',
  refused: 'The other site did not let us read it. The calendar may be private.',
  trouble: 'The other site has a problem of its own.',
  tooBig: 'The file is larger than 8 MB.',
  notFeed: 'What opened is not a calendar or a news feed. It may be an ordinary web page.',
  stopped: 'The read was cut off before it was finished.',
};

/** Each one follows a number: "6 already over". */
const LEFT_OUT: Record<SkipReason, string> = {
  over: 'already over',
  noDate: 'without a clear day ahead',
  cancelled: 'cancelled',
  far: 'more than 180 days away',
  repeats: 'repeating by a rule that is not read',
  zone: 'in an unknown time zone',
  dates: 'with a date that cannot be read',
  long: 'lasting longer than two months',
  title: 'without a name',
  id: 'without an id, so changes could not be followed',
  broken: 'that could not be saved',
  tooMany: 'left for the next read',
};

export function leftOut(skipped: Skipped): { reason: SkipReason; n: number; text: string }[] {
  return (Object.keys(LEFT_OUT) as SkipReason[]).flatMap((reason) => (skipped[reason] ? [{ reason, n: skipped[reason], text: LEFT_OUT[reason] }] : []));
}

export const KINDS = { ical: 'Calendar', rss: 'News feed' } as const;
export type Kind = keyof typeof KINDS;

/** One row of `source_report()`. */
export interface Source {
  id: string; name: string; url: string | null; kind: Kind; active: boolean;
  /** Null until the first read. */
  state: 'healthy' | 'degraded' | 'failed' | null;
  problem: Problem | null; failures: number; reading: boolean;
  last_run_at: string | null; last_success_at: string | null; next_run_at: string;
  found: number | null; added: number | null; updated: number | null; skipped: Skipped; waiting: number; published: number;
}

const total = (skipped: Skipped) => leftOut(skipped).reduce((sum, r) => sum + r.n, 0);

/** What was in the last read, but had come in before. Without it, the numbers on the page would not add up. */
export const knownBefore = (s: Source) => Math.max(0, (s.found ?? 0) - total(s.skipped) - (s.added ?? 0) - (s.updated ?? 0));

/** What the last reads showed, in a word or two and in a sentence. Never more than was measured. */
export function stateOf(s: Source): { label: string; tone: 'good' | 'warn' | 'bad' | 'none'; more: string | null } {
  if (s.state === null) return { label: 'Not read yet', tone: 'none', more: null };
  if (s.state === 'failed') return { label: 'Does not work', tone: 'bad', more: `${s.problem ? PROBLEMS[s.problem] : ''}${s.failures > 1 ? ` That is ${s.failures} times in a row.` : ''}`.trim() };
  if (s.state === 'healthy') return { label: 'Works', tone: 'good', more: null };
  return { label: 'Works, with trouble', tone: 'warn', more: s.found && total(s.skipped) >= s.found ? 'The last read worked, but nothing in it could be used.' : 'The last read worked, but one or more of the few before it did not.' };
}
