/** Puts events in the order in which people have to sign up. The website and the app both use it. */

interface Closing {
  startsAt: string;
  /** When registration closes. Empty when nobody has said. */
  registerBy?: string | null | undefined;
}

export interface ByClosing<T> {
  /** What closes first comes first. */
  open: T[];
  /** Nobody has said when these close, so they are not mixed in with a guess. */
  unknown: T[];
  closed: T[];
}

export function byClosing<T extends Closing>(events: readonly T[], now: number): ByClosing<T> {
  const end = (e: T) => Date.parse(e.registerBy!);
  const start = (a: T, b: T) => Date.parse(a.startsAt) - Date.parse(b.startsAt);
  const known = events.filter((e) => e.registerBy);
  return {
    open: known.filter((e) => end(e) > now).sort((a, b) => end(a) - end(b) || start(a, b)),
    unknown: events.filter((e) => !e.registerBy).sort(start),
    closed: known.filter((e) => end(e) <= now).sort(start),
  };
}
