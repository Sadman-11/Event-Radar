/**
 * Finds events in an RSS 2.0 or Atom feed. An item there is an article, and the date it carries is
 * when it was written. It only becomes an event when its own words name a day that is still ahead.
 */
import { createHash } from 'node:crypto';
import { readText } from '@shared/import/read-text';
import { fromInputs } from '@shared/time';
import { stripTags, tidyLine, tidyText, webLink } from './text';
import { count, DAY, USUAL_LENGTH, type Feed, type FeedEvent, type SkipReason } from './types';
import { BadXml, readXml } from './xml';

type Item = Record<string, string>;

const FIELDS = {
  rss: { title: 'title', description: 'summary', 'content:encoded': 'content', link: 'link', guid: 'id', pubDate: 'written', 'dc:date': 'written' },
  feed: { title: 'title', summary: 'summary', content: 'content', id: 'id', published: 'written', updated: 'changed' },
} as Record<string, Record<string, string>>;

function readItems(xml: string): { items: Item[]; name: string } | null {
  const path: string[] = [];
  const items: Item[] = [];
  let item: Item | null = null;
  let field = '';
  let plain = false;
  let name = '';
  for (const part of readXml(xml)) {
    const root = path[0] ?? '';
    if ('open' in part) {
      // Checked before the rest is read: a web page is not worth reading to its end.
      if (path.length === 0 && !FIELDS[part.open]) return null;
      path.push(part.open);
      const depth = root === 'rss' ? 3 : 2;
      if (path.length === depth && part.open === (root === 'rss' ? 'item' : 'entry') && (root !== 'rss' || path[1] === 'channel')) item = {};
      else if (item && path.length === depth + 1) {
        field = FIELDS[root]![part.open] ?? '';
        // Atom says how its text is written. RSS never does, and mostly means HTML.
        plain = root === 'feed' && (part.attributes.type ?? 'text') === 'text';
        if (root === 'feed' && part.open === 'link' && part.attributes.href && (part.attributes.rel ?? 'alternate') === 'alternate') item.link ??= part.attributes.href;
        if (field && item[field] !== undefined) field = '';
        else if (field) item[field] = '';
      } else if (item && field) item[field] += ' ';
    } else if ('close' in part) {
      if (item && path.length === (root === 'rss' ? 3 : 2)) {
        items.push(item);
        item = null;
      } else if (item && path.length === (root === 'rss' ? 4 : 3)) field = '';
      path.pop();
    } else if (item && field) item[field] += plain ? part.text : stripTags(part.text);
    else if (!item && !name && path.at(-1) === 'title' && path.length === (root === 'rss' ? 3 : 2)) name = tidyLine(stripTags(part.text), 80);
  }
  return { items, name };
}

/** Longer texts are blog posts, where a date further down is rarely the event's. */
const READ = 3000;

function toEvent(item: Item, now: number): FeedEvent | SkipReason {
  const link = webLink(item.link) ?? webLink(item.id);
  const id = (item.id ?? '').trim() || link;
  if (!id) return 'id';
  const title = tidyLine(item.title ?? '', 200);
  if (!title) return 'title';
  const note = tidyText(item.summary || item.content || '', 4000);
  const words = `${title}\n${note}`.slice(0, READ);
  const written = Date.parse(item.written ?? item.changed ?? '');
  const found = readText(words, now, Math.min(written || now, now));
  // "5 April" without a year means the next one after the article was written. When nobody knows when
  // that was, reading it a year earlier gives another answer, and then the date is not clear.
  if (!found.date || (!written && readText(words, now, now - 365 * DAY).date !== found.date)) return 'noDate';
  const start = Date.parse(fromInputs(found.date, found.time ?? '00:00') ?? '');
  const allDay = !found.time;
  const end = found.endsAt ? Date.parse(found.endsAt) : allDay ? start + DAY - 60_000 : start + USUAL_LENGTH;
  // Articles stay in a feed long after the day they write about.
  if (!(end > now)) return 'noDate';
  return {
    id: id.length <= 200 ? id.toWellFormed().replace(/[\u0000-\u001f]/g, ' ') : createHash('sha256').update(id).digest('hex'),
    title, start, end, allDay, place: found.place ?? '', note, url: link,
  };
}

/** Null when it is something else, such as a web page or a damaged file. */
export function readNews(xml: string, now: number): Feed | null {
  let read: ReturnType<typeof readItems>;
  try {
    read = readItems(xml);
  } catch (e) {
    if (e instanceof BadXml) return null;
    throw e;
  }
  if (!read) return null;
  const feed: Feed = { kind: 'rss', name: read.name, found: 0, events: [], cancelled: [], skipped: {} };
  const seen = new Set<string>();
  for (const item of read.items) {
    const event = toEvent(item, now);
    if (typeof event !== 'string') {
      if (seen.has(event.id)) continue;
      seen.add(event.id);
      feed.events.push(event);
    } else count(feed.skipped, event);
    feed.found++;
  }
  return feed;
}
