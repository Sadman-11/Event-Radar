import { formatNumber } from '@/lib/format';
import type { Skipped } from '@/lib/sources/types';
import { leftOut } from '@/lib/sources/words';

/** What was not taken from a feed, with how many and why. */
export function LeftOut({ skipped }: { skipped: Skipped }) {
  const list = leftOut(skipped);
  if (list.length === 0) return 'Nothing';
  return <ul>{list.map(({ reason, n, text }) => <li key={reason}>{formatNumber(n, 'en')} {text}</li>)}</ul>;
}
