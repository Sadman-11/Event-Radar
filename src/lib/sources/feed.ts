/** From the bytes of a feed to the rows of `events`. Nothing here opens a link or talks to the database. */
import { createHash, randomBytes } from 'node:crypto';
import { checkDraft, draftFromFound, draftRow, emptyDraft, makeSlug, type EventDraft } from '@/lib/events/draft';
import { safeLink } from '@/lib/import/open-link';
import { findLinks, type Found } from '@shared/import';
import { readText } from '@shared/import/read-text';
import { toInputs } from '@shared/time';
import { readCalendar } from './ical';
import { readNews } from './rss';
import { count, DAY, type Feed, type FeedEvent, type Skipped } from './types';

/** Events that begin later than this are left for another time. */
export const DAYS_AHEAD = 180;
/** What one read may add or change. */
export const MOST = 200;

/** What somebody typed, as an address we open. Calendars are often shared as `webcal://`, which is https by another name. */
export function feedAddress(raw: string): string | null {
  const text = raw.trim().replace(/^(?:webcals?|http):\/\//i, 'https://');
  const url = text ? safeLink(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`) : null;
  if (!url || url.href.length > 2000) return null;
  url.hash = '';
  return url.href;
}

/**
 * Null when the bytes are neither a calendar nor a feed.
 *
 * Calendar files break long lines, and some programs break them in the middle of a Bangla letter.
 * Joining the bytes before turning them into text puts such a letter back together.
 */
export function readFeed(bytes: Buffer, now: number, charset?: string): Feed | null {
  const head = bytes.subarray(0, 300).toString('latin1').replace(/^(?:\xef\xbb\xbf)?\s*/, '');
  if (/^BEGIN:VCALENDAR/i.test(head)) return readCalendar(Buffer.from(bytes.toString('latin1').replace(/\r?\n[ \t]/g, ''), 'latin1').toString('utf8').replace(/^\ufeff/, ''), now);
  if (!head.startsWith('<')) return null;
  const named = charset ?? /^<\?xml[^>]*\bencoding\s*=\s*["']([\w-]+)["']/i.exec(head)?.[1] ?? 'utf-8';
  let text: string;
  try {
    text = new TextDecoder(named).decode(bytes);
  } catch {
    text = bytes.toString('utf8');
  }
  return readNews(text.trimStart(), now);
}

const ONLINE = /^(?:online|virtual|zoom|google meet|microsoft teams|webinar|discord|অনলাইন)(?:\s+(?:event|meeting|only))?$/iu;

/** The same steps as a pasted link: what was found becomes a form, and the form has to pass the usual checks. */
function toDraft(e: FeedEvent): EventDraft {
  const start = toInputs(new Date(e.start).toISOString());
  const end = new Date(e.end).toISOString();
  const found: Found = { title: e.title, date: start.date, note: e.note };
  if (!e.allDay) Object.assign(found, { time: start.time, endsAt: end });
  const online = ONLINE.test(e.place) || /^https?:\/\/\S+$/i.test(e.place);
  if (online) found.online = true;
  else if (e.place) found.place = e.place;
  const register = readText(e.note.slice(0, 3000), e.start).registerUrl;
  if (register) found.registerUrl = register;
  const url = e.url ?? (/^https?:/i.test(e.place) ? findLinks(e.place)[0] : undefined) ?? findLinks(e.note).find((l) => l !== register);
  if (url && url.length <= 1000) found.url = url;
  const draft = { ...emptyDraft('public'), ...draftFromFound(found), title: e.title };
  const last = toInputs(end).date;
  return e.allDay ? { ...draft, allDay: true, endDate: last === start.date ? '' : last } : draft;
}

export interface Item {
  id: string;
  series: string;
  cancelled?: boolean;
  slug?: string;
  hash?: string;
  row?: ReturnType<typeof draftRow> & { category: string | null };
}

export interface Import {
  kind: Feed['kind'];
  found: number;
  skipped: Skipped;
  /** At most `MOST`: cancellations first, then what begins soonest. */
  items: Item[];
}

/**
 * What has to be told to the database. `known` is what it already has from this source: the hash of an
 * event that still waits for review, or `decided` or `cancelled` for one that a moderator has dealt with.
 */
export function toImport(feed: Feed, known: Record<string, string>, now: number): Import {
  const skipped = { ...feed.skipped };
  const items: Item[] = [];
  const gone = new Set(feed.cancelled);
  for (const [id, state] of Object.entries(known)) {
    const series = id.replace(/ on \d{4}-\d{2}-\d{2}$/, '');
    if ((gone.has(id) || gone.has(series)) && state !== 'cancelled') items.push({ id, series, cancelled: true });
  }

  const fresh: Item[] = [];
  for (const event of [...feed.events].sort((a, b) => a.start - b.start)) {
    if (event.end <= now) count(skipped, 'over');
    else if (event.start > now + DAYS_AHEAD * DAY) count(skipped, 'far');
    else if (known[event.id] !== 'decided') {
      const draft = toDraft(event);
      const { category: _, city: __, ...wrong } = checkDraft(draft, now);
      const mistakes = Object.values(wrong);
      if (mistakes.length > 0) {
        count(skipped, mistakes.includes('tooLong') ? 'long' : 'dates');
        continue;
      }
      const row = { ...draftRow(draft), category: draft.category || null };
      const hash = createHash('sha256').update(JSON.stringify(row)).digest('hex');
      if (known[event.id] !== hash) fresh.push({ id: event.id, series: event.series ?? event.id, slug: makeSlug(event.title, draft.category || 'events', randomBytes(4).toString('hex')), hash, row });
    }
  }
  const all = [...items, ...fresh];
  count(skipped, 'tooMany', Math.max(0, all.length - MOST));
  return { kind: feed.kind, found: feed.found, skipped, items: all.slice(0, MOST) };
}
