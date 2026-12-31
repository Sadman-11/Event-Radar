/**
 * Reads events out of a calendar file (RFC 5545).
 *
 * Strict where a guess could put a wrong date on the site: an unknown time zone, a date that does not
 * exist or a rule for repeating that is not plain means the event is left out and counted.
 *
 * Something that repeats gives one date only, the next one. See `nextOf`.
 */
import { createHash } from 'node:crypto';
import { decodeEntities, looksLikeHtml, stripTags, tidyLine, tidyText, webLink } from './text';
import { count, DAY, USUAL_LENGTH, type Feed, type FeedEvent, type SkipReason } from './types';
import { dayIn, dayNumber, dayText, DHAKA, knownZone, toMoment, weekday } from './zone';

interface Line {
  params: Record<string, string>;
  value: string;
}
type Raw = Record<string, Line[]>;

const WANTED = new Set(['UID', 'DTSTART', 'DTEND', 'DURATION', 'SUMMARY', 'DESCRIPTION', 'LOCATION', 'URL', 'STATUS', 'SEQUENCE', 'DTSTAMP', 'LAST-MODIFIED', 'RRULE', 'RDATE', 'EXDATE', 'EXRULE', 'RECURRENCE-ID']);

/** `NAME;PARAM="a:b":value`. A colon or semicolon inside quotes belongs to the parameter. */
function readLine(line: string): (Line & { name: string }) | null {
  const cuts: number[] = [];
  let quoted = false;
  let colon = -1;
  for (let i = 0; i < line.length && colon < 0; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === ':') colon = i;
    else if (!quoted && c === ';') cuts.push(i);
  }
  if (colon < 0) return null;
  const params: Record<string, string> = {};
  cuts.forEach((at, i) => {
    const [key, ...rest] = line.slice(at + 1, cuts[i + 1] ?? colon).split('=');
    params[key!.toUpperCase()] = rest.join('=').replace(/^"|"$/g, '');
  });
  return { name: line.slice(0, cuts[0] ?? colon).toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Every VEVENT. An alarm inside one has a description of its own, so only lines directly in the event count. */
function readEvents(text: string): { events: Raw[]; name: string } | null {
  if (!/^\s*BEGIN:VCALENDAR\s*$/im.test(text.slice(0, 200))) return null;
  const events: Raw[] = [];
  const inside: string[] = [];
  let event: Raw = {};
  let name = '';
  for (const line of text.split(/\r\n|\n|\r/)) {
    const edge = /^(BEGIN|END):\s*([\w-]+)\s*$/i.exec(line);
    if (edge) {
      const what = edge[2]!.toUpperCase();
      if (edge[1]!.toUpperCase() === 'BEGIN') {
        inside.push(what);
        if (what === 'VEVENT') event = {};
      } else {
        // An END without its BEGIN means the file is damaged from here on.
        if (inside.pop() !== what) break;
        if (what === 'VEVENT' && inside.at(-1) === 'VCALENDAR') events.push(event);
      }
      continue;
    }
    const at = inside.at(-1);
    if (at !== 'VEVENT' && !(at === 'VCALENDAR' && !name)) continue;
    const key = /^[\w-]+/.exec(line)?.[0].toUpperCase() ?? '';
    if (at === 'VCALENDAR' ? key !== 'X-WR-CALNAME' && key !== 'NAME' : !WANTED.has(key)) continue;
    const read = readLine(line);
    if (!read) continue;
    if (at === 'VCALENDAR') name = tidyLine(plain(read.value), 80);
    else (event[key] ??= []).push(read);
  }
  return { events, name };
}

const plain = (value: string) => value.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c));

/** A date, with the minute of the day unless it is a whole day. */
interface Stamp {
  day: number;
  minutes: number | null;
  zone: string;
}

/** `floating` is for times without a zone: Dhaka, or the zone of the event they belong to. */
function readStamp(line: Line, floating = DHAKA): Stamp | SkipReason {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(line.value.trim());
  const day = m && dayNumber(+m[1]!, +m[2]!, +m[3]!);
  if (!m || day === null) return 'dates';
  if (m[4] === undefined) return { day, minutes: null, zone: floating };
  if (+m[4] > 23 || +m[5]! > 59 || +m[6]! > 60 || line.params.VALUE?.toUpperCase() === 'DATE') return 'dates';
  const zone = m[7] ? 'UTC' : line.params.TZID ? knownZone(line.params.TZID) : floating;
  return zone ? { day, minutes: +m[4] * 60 + +m[5]!, zone } : 'zone';
}

const momentOf = (s: Stamp) => (s.minutes === null ? toMoment(s.day, 0, DHAKA) : toMoment(s.day, s.minutes, s.zone));

/** "P1D", "PT1H30M", "P2W". Days are counted on the calendar, so they survive a change of clocks. */
function readDuration(value: string): { days: number; ms: number } | null {
  const m = /^\+?P(?:(\d{1,4})W|(?:(\d{1,4})D)?(?:T(?:(\d{1,5})H)?(?:(\d{1,6})M)?(?:(\d{1,8})S)?)?)$/.exec(value.trim());
  if (!m || !/\d/.test(value)) return null;
  return { days: +(m[1] ?? 0) * 7 + +(m[2] ?? 0), ms: (+(m[3] ?? 0) * 3600 + +(m[4] ?? 0) * 60 + +(m[5] ?? 0)) * 1000 };
}

interface Timed extends FeedEvent {
  first: Stamp;
}

function readEvent(raw: Raw, id: string, title = ''): Timed | SkipReason {
  if (!raw.DTSTART?.[0]) return 'dates';
  const first = readStamp(raw.DTSTART[0]);
  if (typeof first === 'string') return first;
  const last = raw.DTEND?.[0] ? readStamp(raw.DTEND[0]) : null;
  if (typeof last === 'string') return last;
  const length = raw.DURATION?.[0] ? readDuration(raw.DURATION[0].value) : null;
  if ((raw.DURATION?.[0] && !length) || (last && (last.minutes === null) !== (first.minutes === null))) return 'dates';

  const allDay = first.minutes === null;
  const start = momentOf(first);
  let end: number;
  if (allDay) {
    // The end is the day after the last one. Some calendars write the last day itself when there is only one.
    const after = last ? last.day : first.day + (length?.days ?? 1);
    if (after < first.day) return 'dates';
    end = toMoment(Math.max(after, first.day + 1), 0, DHAKA) - 60_000;
  } else {
    end = last ? momentOf(last) : length ? momentOf({ ...first, day: first.day + length.days }) + length.ms : start;
    if (end < start) return 'dates';
    if (end - start < 60_000) end = start + USUAL_LENGTH;
  }

  const words = (key: string) => plain(raw[key]?.[0]?.value ?? '');
  const name = tidyLine(decodeEntities(words('SUMMARY')), 200) || title;
  if (!name) return 'title';
  const about = words('DESCRIPTION');
  return {
    id, title: name, start, end, allDay, first,
    place: tidyLine(looksLikeHtml(words('LOCATION')) ? stripTags(words('LOCATION')) : words('LOCATION'), 300),
    note: tidyText(looksLikeHtml(about) ? stripTags(about) : about, 4000),
    url: webLink(raw.URL?.[0]?.value),
  };
}

interface Rule {
  /** Days from one round to the next. */
  step: number;
  /** For a weekly rule: which days, counted from the day its week begins. */
  week: { begins: number; days: number[] } | null;
  times: number;
  until: Stamp | null;
}

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** Only plain daily and weekly rules. "Every second Tuesday of the month" and the like are left out rather than read wrongly. */
function readRule(raw: Raw, first: Stamp): Rule | null {
  if (raw.RDATE || raw.EXRULE || raw.RRULE!.length > 1) return null;
  const parts = new Map(raw.RRULE![0]!.value.trim().toUpperCase().split(';').filter(Boolean).map((p) => p.split('=') as [string, string]));
  if ([...parts.keys()].some((k) => !['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'BYDAY', 'WKST'].includes(k))) return null;
  const freq = parts.get('FREQ');
  const number = (key: string, otherwise: number) => (parts.has(key) ? (/^\d{1,5}$/.test(parts.get(key)!) ? +parts.get(key)! : 0) : otherwise);
  const interval = number('INTERVAL', 1);
  const times = number('COUNT', Infinity);
  const begins = DAYS.indexOf(parts.get('WKST') ?? 'MO');
  if (interval < 1 || times < 1 || begins < 0) return null;
  const until = parts.has('UNTIL') ? readStamp({ params: {}, value: parts.get('UNTIL')! }, first.zone) : null;
  if (typeof until === 'string') return null;
  if (freq === 'DAILY' && !parts.has('BYDAY')) return { step: interval, week: null, times, until };
  if (freq !== 'WEEKLY') return null;
  const own = weekday(first.day);
  const names = parts.has('BYDAY') ? parts.get('BYDAY')!.split(',').map((d) => DAYS.indexOf(d)) : [own];
  // The first date has to follow its own rule, or nobody can say how the dates are counted.
  if (names.includes(-1) || !names.includes(own)) return null;
  return { step: interval * 7, week: { begins, days: [...new Set(names.map((d) => (d - begins + 7) % 7))].sort((a, b) => a - b) }, times, until };
}

/** Goes through the days of a rule from about today, without walking through the years before. */
function* daysOf(rule: Rule, first: number, from: number, to: number): Generator<number> {
  const begin = rule.week ? first - ((weekday(first) - rule.week.begins + 7) % 7) : first;
  const days = rule.week?.days ?? [0];
  const missed = days.filter((d) => begin + d < first).length;
  for (let round = Math.max(0, Math.floor((from - begin) / rule.step)); begin + round * rule.step <= to; round++) {
    for (const [i, d] of days.entries()) {
      const day = begin + round * rule.step + d;
      if (round * days.length + i - missed >= rule.times) return;
      if (day >= first && day >= from) yield day;
    }
  }
}

const isCancelled = (raw: Raw) => raw.STATUS?.[0]?.value.trim().toUpperCase() === 'CANCELLED';

/** The version that counts when a file holds the same event more than once. */
function newest(all: Raw[]): Raw | undefined {
  const rank = (r: Raw) => [Number(r.SEQUENCE?.[0]?.value) || 0, r['LAST-MODIFIED']?.[0]?.value ?? r.DTSTAMP?.[0]?.value ?? ''] as const;
  return all.reduce<Raw | undefined>((best, r) => {
    if (!best) return r;
    const [a, b] = [rank(best), rank(r)];
    return b[0] > a[0] || (b[0] === a[0] && b[1] >= a[1]) ? r : best;
  }, undefined);
}

/** One date of a series. The day it was planned for is its name, so moving it by an hour does not make it another one. */
export const dateId = (series: string, day: string) => `${series} on ${day}`;

/** The next date of something that repeats, with the changes made to single dates. */
function nextOf(id: string, main: Raw | undefined, single: Raw[], now: number, cancelled: string[]): FeedEvent | SkipReason {
  const base = main && readEvent(main, id);
  if (typeof base === 'string') return base;
  const rule = main?.RRULE && base ? readRule(main, base.first) : null;
  if (main?.RDATE || (main?.RRULE && !rule)) return 'repeats';

  const dayOf = (line: Line): number | null => {
    const stamp = readStamp(line, base?.first.zone);
    if (typeof stamp === 'string') return null;
    return stamp.minutes === null || !base ? stamp.day : dayIn(base.first.zone, momentOf(stamp));
  };
  const changed = new Map<number, Raw[]>();
  for (const raw of single) {
    const day = dayOf(raw['RECURRENCE-ID']![0]!);
    if (day !== null) changed.set(day, [...(changed.get(day) ?? []), raw]);
  }
  const off = new Set<number>();
  for (const line of main?.EXDATE ?? []) for (const value of line.value.split(',')) {
    const day = dayOf({ ...line, value });
    if (day !== null && !changed.has(day)) off.add(day);
  }

  const dates: FeedEvent[] = [];
  let reason: SkipReason = 'over';
  for (const [day, versions] of changed) {
    const raw = newest(versions)!;
    if (isCancelled(raw)) {
      off.add(day);
      continue;
    }
    const event = readEvent(raw, dateId(id, dayText(day)), base?.title);
    if (typeof event === 'string') reason = event;
    else dates.push(event);
  }
  const today = Math.floor(now / DAY);
  for (const day of off) if (day >= today - 2) cancelled.push(dateId(id, dayText(day)));

  if (base) {
    const { first } = base;
    const long = Math.ceil((base.end - base.start) / DAY);
    for (const day of rule ? daysOf(rule, first.day, today - long - 2, Math.max(today, first.day) + rule.step + 200) : [first.day]) {
      const start = first.minutes === null ? toMoment(day, 0, DHAKA) : toMoment(day, first.minutes, first.zone);
      if (rule?.until && (rule.until.minutes === null ? day > rule.until.day : start > momentOf(rule.until))) break;
      const end = start + base.end - base.start;
      if (end <= now || off.has(day) || changed.has(day)) continue;
      dates.push({ ...base, id: dateId(id, dayText(day)), start, end });
      break;
    }
  }
  const next = dates.filter((d) => d.end > now).sort((a, b) => a.start - b.start)[0];
  if (next) return { ...next, series: id };
  return dates.length === 0 && off.size > 0 && !main ? 'cancelled' : reason;
}

export function readCalendar(text: string, now: number): Feed | null {
  const read = readEvents(text);
  if (!read) return null;
  const feed: Feed = { kind: 'ical', name: read.name, found: 0, events: [], cancelled: [], skipped: {} };
  const groups = new Map<string, Raw[]>();
  for (const raw of read.events) {
    const uid = plain(raw.UID?.[0]?.value ?? '').trim().toWellFormed();
    if (!uid) {
      feed.found++;
      count(feed.skipped, 'id');
      continue;
    }
    const id = uid.length <= 200 && !/[\u0000-\u001f]/.test(uid) ? uid : createHash('sha256').update(uid).digest('hex');
    const group = groups.get(id);
    if (group) group.push(raw);
    else groups.set(id, [raw]);
  }
  for (const [id, all] of groups) {
    feed.found++;
    const main = newest(all.filter((r) => !r['RECURRENCE-ID']));
    const single = all.filter((r) => r['RECURRENCE-ID']);
    let event: FeedEvent | SkipReason;
    if (main && isCancelled(main)) {
      feed.cancelled.push(id);
      event = 'cancelled';
    } else if (main && !main.RRULE && !main.RDATE && single.length === 0) event = readEvent(main, id);
    else event = nextOf(id, main, single, now, feed.cancelled);
    if (typeof event === 'string') count(feed.skipped, event);
    else feed.events.push(event);
  }
  return feed;
}
