/** Why something in a feed was left out. */
export type SkipReason = 'over' | 'far' | 'repeats' | 'zone' | 'dates' | 'title' | 'id' | 'cancelled' | 'long' | 'noDate' | 'tooMany' | 'broken';
export type Skipped = Partial<Record<SkipReason, number>>;

/** Why a feed could not be read at all. The database knows the same list. */
export type Problem = 'address' | 'unreachable' | 'timeout' | 'missing' | 'refused' | 'trouble' | 'tooBig' | 'notFeed' | 'stopped';

export interface FeedEvent {
  /** The same in every read, so nothing is added twice. */
  id: string;
  /** Set for one date of something that repeats: the id of the whole series. */
  series?: string;
  title: string;
  /** Moments. A whole day begins at midnight in Dhaka and ends a minute before the next one. */
  start: number;
  end: number;
  allDay: boolean;
  place: string;
  note: string;
  url?: string | undefined;
}

export interface Feed {
  kind: 'ical' | 'rss';
  /** What the feed calls itself. */
  name: string;
  /** Everything in it. A series counts as one. */
  found: number;
  events: FeedEvent[];
  /** Ids of events, dates and whole series that the feed says are cancelled. */
  cancelled: string[];
  skipped: Skipped;
}

export const DAY = 24 * 60 * 60_000;
export const HOUR = 60 * 60_000;
/** Without an end, two hours is what the form for adding an event assumes as well. */
export const USUAL_LENGTH = 2 * HOUR;

export const count = (skipped: Skipped, reason: SkipReason, n = 1) => {
  if (n > 0) skipped[reason] = (skipped[reason] ?? 0) + n;
};
