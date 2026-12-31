/**
 * Finds the title, date, time and place of an event in a pasted post, in English or Bangla.
 *
 * A wrong date is worse than an empty one: a sign-up deadline is never used as the event's date,
 * and "tomorrow" or "this Friday" is left for the person to fill in.
 */
import { DAY, fromInputs, toInputs } from '../time';

export interface Found {
  title?: string;
  /** "2027-01-10", a day in Dhaka. */
  date?: string;
  /** "18:30", Dhaka time. */
  time?: string;
  /** ISO time in UTC. Only when both the start and the end are known. */
  endsAt?: string;
  place?: string;
  online?: boolean;
  note?: string;
  /** The page the details came from. */
  url?: string;
  /** The official sign-up page, when the post names one. */
  registerUrl?: string;
  /** When registration closes: ISO time in UTC, the last minute of the day when the post names no time. */
  registerBy?: string;
  cancelled?: boolean;
  /** Only when the page names them itself. */
  host?: string;
  /** Whole taka. Only when the page gives a price in BDT, or says it is free. */
  price?: { min: number; max: number };
}

// The same Bangla letter can be stored in two ways, so patterns and text are both normalised.
const rx = (source: string, flags = 'iu') => new RegExp(source.normalize('NFKC'), flags);

const MONTHS: readonly (readonly string[])[] = [
  ['january', 'jan', 'জানুয়ারি', 'জানুয়ারী'],
  ['february', 'feb', 'ফেব্রুয়ারি', 'ফেব্রুয়ারী'],
  ['march', 'mar', 'মার্চ'],
  ['april', 'apr', 'এপ্রিল'],
  ['may', 'মে'],
  ['june', 'jun', 'জুন'],
  ['july', 'jul', 'জুলাই'],
  ['august', 'aug', 'আগস্ট', 'আগষ্ট'],
  ['september', 'sept', 'sep', 'সেপ্টেম্বর'],
  ['october', 'oct', 'অক্টোবর'],
  ['november', 'nov', 'নভেম্বর'],
  ['december', 'dec', 'ডিসেম্বর'],
];
const monthOf = new Map(MONTHS.flatMap((names, i) => names.map((n) => [n.normalize('NFKC'), i + 1] as const)));
const MONTH = `(?<![\\p{L}\\p{M}])(${[...monthOf.keys()].sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\p{M}])\\.?`;
const NTH = '(?:st|nd|rd|th|লা|রা|ঠা|ই|শে)?';
/** "6th & 7th". A number that turns out to be a time, as in "Jan 10, 9 a.m.", is not a day. */
const MORE_DAYS = `(?:\\s*(?:-|–|—|&|,|and|to|ও|থেকে)\\s*\\d{1,2}(?!\\d|[:.]\\d|\\s*(?:[ap]\\.?m|টা))${NTH})*`;

const DATES: readonly { at: RegExp; read: (m: RegExpMatchArray) => [day: number, month: number, year: number | undefined] }[] = [
  { at: rx('(?<!\\d)(20\\d{2})-(\\d{1,2})-(\\d{1,2})(?!\\d)'), read: (m) => [+m[3]!, +m[2]!, +m[1]!] },
  {
    // Day first, as Bangladesh writes it. "01/25/2027" can only be month first.
    at: rx('(?<!\\d)(\\d{1,2})[/.](\\d{1,2})[/.](20\\d{2})(?!\\d)'),
    read: (m) => (+m[2]! > 12 ? [+m[2]!, +m[1]!, +m[3]!] : [+m[1]!, +m[2]!, +m[3]!]),
  },
  {
    at: rx(`(?<![\\d:])(\\d{1,2})${NTH}${MORE_DAYS}\\s*(?:of\\s+)?${MONTH}(?:,?\\s*(20\\d{2}))?`),
    read: (m) => [+m[1]!, monthOf.get(m[2]!.toLowerCase())!, m[3] ? +m[3] : undefined],
  },
  {
    at: rx(`${MONTH}\\s*(\\d{1,2})(?![\\d:])${NTH}${MORE_DAYS}(?:,?\\s*(20\\d{2}))?`),
    read: (m) => [+m[2]!, monthOf.get(m[1]!.toLowerCase())!, m[3] ? +m[3] : undefined],
  },
];

const pad = (n: number) => String(n).padStart(2, '0');

interface FoundDate {
  date: string;
  text: string;
}

/** `since` is when the post was written. A date without a year is the next one after that. */
function findDate(text: string, since: number): FoundDate | null {
  for (const { at, read } of DATES) {
    const m = text.match(at);
    if (!m) continue;
    const [day, month, given] = read(m);
    const today = toInputs(new Date(since).toISOString()).date;
    let year = given ?? +today.slice(0, 4);
    if (given === undefined && `${year}-${pad(month)}-${pad(day)}` < today) year += 1;
    const real = new Date(Date.UTC(year, month - 1, day));
    if (month < 1 || month > 12 || real.getUTCDate() !== day || real.getUTCMonth() !== month - 1) continue;
    return { date: `${year}-${pad(month)}-${pad(day)}`, text: m[0] };
  }
  return null;
}

const HALF = '(a\\.?m|p\\.?m)(?![\\p{L}])\\.?';
const CLOCK = '(?<![\\d:/])(\\d{1,2})(?:[:.](\\d{2}))?';
const TO = '\\s*(?:-|–|—|to|until|till)\\s*';
const RANGE_12 = rx(`${CLOCK}\\s*(?:${HALF})?${TO}(\\d{1,2})(?:[:.](\\d{2}))?\\s*${HALF}`);
const ONE_12 = rx(`${CLOCK}\\s*${HALF}`);
const RANGE_24 = rx(`(?<![\\d:])([01]?\\d|2[0-3]):([0-5]\\d)${TO}([01]?\\d|2[0-3]):([0-5]\\d)(?![\\d:])`);
const ONE_24 = rx('(?<![\\d:])([01]?\\d|2[0-3]):([0-5]\\d)(?![\\d:])');
const PART = '(ভোর|সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|সন্ধ্যে|রাত)';
const BANGLA = `${PART}\\s*(\\d{1,2})(?:[:.](\\d{2}))?`;
const ONE_BN = rx(BANGLA);
const RANGE_BN = rx(`${BANGLA}\\s*(?:টা|টায়)?\\s*(?:-|–|—|থেকে)\\s*(?:${PART}\\s*)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:টা|টায়)`);

const clock = (h: number, m: number) => (h >= 0 && h < 24 && m >= 0 && m < 60 ? `${pad(h)}:${pad(m)}` : undefined);

function from12(hour: string, minute: string | undefined, half: string): string | undefined {
  const h = +hour;
  if (h < 1 || h > 12) return undefined;
  return clock((h % 12) + (half.toLowerCase().startsWith('p') ? 12 : 0), +(minute ?? 0));
}

function fromBangla(part: string, hour: string, minute: string | undefined): string | undefined {
  const h = +hour;
  if (h < 1 || h > 12) return undefined;
  const is = (...names: string[]) => names.some((n) => n.normalize('NFKC') === part);
  let hours = h;
  if (is('বিকাল', 'বিকেল', 'সন্ধ্যা', 'সন্ধ্যে') && h < 12) hours = h + 12;
  else if (is('দুপুর') && h < 6) hours = h + 12;
  else if (is('রাত')) {
    // "12 at night" could mean either end of the day, so leave it for the person.
    if (h === 12) return undefined;
    hours = h >= 6 ? h + 12 : h;
  }
  return clock(hours, +(minute ?? 0));
}

interface FoundTime {
  time: string;
  end?: string;
}

function findTime(text: string): FoundTime | null {
  const made = (time: string | undefined, end?: string | undefined): FoundTime | null => (time ? (end ? { time, end } : { time }) : null);

  let m = text.match(RANGE_12);
  if (m) {
    const end = from12(m[4]!, m[5], m[6]!);
    let start = from12(m[1]!, m[2], m[3] ?? m[6]!);
    // "11 to 2 PM" starts in the morning.
    if (!m[3] && start && end && start > end) start = from12(m[1]!, m[2], 'am');
    if (start) return made(start, end);
  }
  m = text.match(ONE_12);
  if (m) return made(from12(m[1]!, m[2], m[3]!));
  m = text.match(RANGE_BN);
  if (m) {
    const start = fromBangla(m[1]!, m[2]!, m[3]);
    let end = fromBangla(m[4] ?? m[1]!, m[5]!, m[6]);
    // "10 in the morning to 4" ends in the afternoon.
    if (!m[4] && start && end && end <= start && +end.slice(0, 2) < 12) end = clock(+end.slice(0, 2) + 12, +end.slice(3));
    if (start) return made(start, end);
  }
  m = text.match(ONE_BN);
  if (m) return made(fromBangla(m[1]!, m[2]!, m[3]));
  m = text.match(RANGE_24);
  if (m) return made(clock(+m[1]!, +m[2]!), clock(+m[3]!, +m[4]!));
  m = text.match(ONE_24);
  if (m) return made(clock(+m[1]!, +m[2]!));
  return /\bnoon\b/i.test(text) ? { time: '12:00' } : null;
}

const DEADLINE = rx('deadline|last date|closes|early bird|\\bregist(?:er|ration)|\\bapply|\\bappl(?:y|ication)|submission|শেষ তারিখ|শেষ সময়|শেষ দিন|রেজিস্ট্রেশন|নিবন্ধন|আবেদন');
/** Only words that clearly end the time to register. */
const CLOSES = rx('regist(?:er|ration)[^.]{0,40}\\b(?:by|before|until|till|clos(?:es?|ing)|ends?|deadline)\\b|(?:last (?:date|day)|deadline|clos(?:es?|ing))[^.]{0,30}(?:regist|\\bapply|\\bapplication)|^[^\\p{L}]*deadline\\s*[:\\-–—]|\\bapply (?:by|before)\\b|(?:রেজিস্ট্রেশন|নিবন্ধন|আবেদন)[^।]{0,30}শেষ|শেষ[^।]{0,20}(?:রেজিস্ট্রেশন|নিবন্ধন|আবেদন)');
/** Dates that stand next to the same words and mean something else. */
const NOT_CLOSING = rx('early bird|submission|submit|abstract|payment|\\bopens\\b|\\bstarts?\\b|\\bfrom\\b|শুরু');
const SAYS_DATE = rx('^[^\\p{L}]*(?:event\\s+|main\\s+)?(?:date|dates|when|day|date\\s*(?:&|and)\\s*time|তারিখ|কবে)(?:\\s*(?:&|and|ও)\\s*(?:time|সময়))?\\s*[:\\-–—]');
const SAYS_TIME = rx('^[^\\p{L}]*(?:time|starts?(?:\\s+at)?|doors(?:\\s+open)?|reporting\\s+time|সময়|শুরু)\\s*[:\\-–—]');
const SAYS_PLACE = rx('^[^\\p{L}]*(?:venue|location|place|where|address|ভেন্যু|স্থান|ঠিকানা|জায়গা)\\s*[:\\-–—]\\s*(.*)$');
const PIN = /^\s*📍\s*(.+)$/u;
const SAYS_TITLE = rx('^[^\\p{L}]*(?:event(?:\\s+name)?|title|programme?|ইভেন্ট|অনুষ্ঠান)\\s*[:\\-–—]\\s*(.+)$');
const ONLY_LABEL = rx('^[^\\p{L}]*(?:event\\s+)?(?:date|when|time|venue|location|place|where|date\\s*(?:&|and)\\s*time|তারিখ|সময়|স্থান|ভেন্যু)\\s*[:\\-–—]?\\s*$');
const LINK = /https?:\/\/\S+|www\.\S+/gi;
const SAYS_REGISTER = rx('regist(?:er|ration)|sign ?up|enrol|apply|application|\\bform\\b|\\brsvp\\b|রেজিস্ট্রেশন|রেজিস্টার|নিবন্ধন|আবেদন|ফর্ম');
const FORM_SITE = /^https:\/\/(?:forms\.gle|docs\.google\.com\/forms|forms\.office\.com|(?:[\w-]+\.)?typeform\.com|tally\.so|airtable\.com)\//i;

const digits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

/** One idea per line: posts often put the date, time and place on one line, split by bars or emoji. */
function toLines(text: string): string[] {
  const lines = text
    .normalize('NFKC')
    .replace(/\u00a0/g, ' ')
    .replace(/\s*(?=[📍📅📆🗓⏰⏱🕐-🕧🎟🔗])/gu, '\n')
    .split(/\r?\n|\s+[|•]\s+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    // "Date:" on its own line belongs to the line after it.
    if (ONLY_LABEL.test(lines[i]!) && lines[i + 1]) out.push(`${lines[i]!.replace(/[\s:–—-]+$/, '')}: ${lines[++i]}`);
    else out.push(lines[i]!);
  }
  return out;
}

/** Sentences, so "Register by 3 Oct. The event is on 18 Oct" keeps its two dates apart. */
const toParts = (lines: string[]) => lines.flatMap((l) => l.split(/(?<=[.!?।;])\s+(?=[\p{Lu}\u0980-\u09ff])/u));

const trimEnds = (s: string) => s.replace(/^[^\p{L}\p{N}“"'(]+/u, '').replace(/[^\p{L}\p{M}\p{N}”"')!?]+$/u, '').trim();

function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const short = text.slice(0, max);
  return short.slice(0, short.lastIndexOf(' ') > max / 2 ? short.lastIndexOf(' ') : max).replace(/[\s,;:–—-]+$/, '');
}

function findTitle(lines: string[]): string | undefined {
  for (const line of lines) {
    const named = line.match(SAYS_TITLE)?.[1];
    if (named) return cut(trimEnds(named), 140);
  }
  for (const line of lines) {
    if (SAYS_DATE.test(digits(line)) || SAYS_TIME.test(line) || SAYS_PLACE.test(line) || PIN.test(line)) continue;
    const plain = trimEnds(line.replace(LINK, '').replace(/#[\p{L}\p{M}\p{N}_]+/gu, ''));
    if ((plain.match(/[\p{L}]/gu)?.length ?? 0) < 4) continue;
    const sentence = plain.length > 90 ? (plain.split(/(?<=[.!?।])\s/u)[0] ?? plain) : plain;
    return cut(trimEnds(sentence), 140);
  }
  return undefined;
}

function findPlace(lines: string[]): string | undefined {
  for (const line of lines) {
    const value = line.match(SAYS_PLACE)?.[1] ?? line.match(PIN)?.[1];
    if (!value) continue;
    const place = cut(trimEnds(value.replace(LINK, '')), 120);
    if (place) return place;
  }
  return undefined;
}

/** Android does not open plain http, and a link at the end of a sentence brings its full stop along. */
export function cleanLink(raw: string): string | undefined {
  const url = raw.trim().replace(/[).,!?;:।]+$/, '').replace(/^http:\/\//i, 'https://').replace(/^(?!https:\/\/)/i, 'https://');
  return URL.canParse(url) && new URL(url).hostname.includes('.') ? url : undefined;
}

/** The link next to "Register", on the same line or the one after. A form site needs no label. */
function findRegister(lines: string[]): string | undefined {
  let form: string | undefined;
  for (const [i, line] of lines.entries()) {
    const link = line.match(LINK)?.map(cleanLink).find(Boolean);
    if (!link) continue;
    const before = lines[i - 1];
    if (SAYS_REGISTER.test(line.replace(LINK, ' ')) || (before && !before.match(LINK) && SAYS_REGISTER.test(before))) return link;
    if (FORM_SITE.test(link)) form ??= link;
  }
  return form;
}

/** Empty when a line has two dates, because the first may be the day registration opens. */
function findClosing(parts: string[], since: number): string | undefined {
  for (const part of parts) {
    if (!CLOSES.test(part) || NOT_CLOSING.test(part)) continue;
    const hit = findDate(part, since);
    if (!hit) continue;
    const rest = part.replace(hit.text, ' ');
    if (findDate(rest, since)) continue;
    return fromInputs(hit.date, findTime(rest)?.time ?? '23:59') ?? undefined;
  }
  return undefined;
}

/** Puts an end time on the start's day, or on the next day when it is past midnight. */
export function endFor(date: string, time: string, end: string): string | undefined {
  const start = fromInputs(date, time);
  const stop = fromInputs(date, end);
  if (!start || !stop || start === stop) return undefined;
  return stop > start ? stop : new Date(Date.parse(stop) + DAY).toISOString();
}

export function readText(text: string, now: number, since = now): Found {
  const lines = toLines(text.slice(0, 20_000));
  const parts = toParts(lines).map(digits);
  const today = toInputs(new Date(now).toISOString()).date;

  const dates = parts.flatMap((part, i) => {
    if (DEADLINE.test(part) && !SAYS_DATE.test(part)) return [];
    const hit = findDate(part, since);
    if (!hit) return [];
    const rest = part.replace(hit.text, ' ');
    const time = findTime(rest);
    const score = (hit.date >= today ? 10 : 0) + (SAYS_DATE.test(part) ? 3 : 0) + (time ? 1 : 0);
    return [{ i, date: hit.date, time, score }];
  });
  const best = dates.sort((a, b) => b.score - a.score || a.i - b.i)[0];

  let time = best?.time ?? null;
  if (!time) {
    const usable = (p: string) => !DEADLINE.test(p) || SAYS_TIME.test(p);
    const labelled = parts.find((p) => SAYS_TIME.test(p) && findTime(p));
    const near = best ? parts.slice(best.i + 1, best.i + 4).find((p) => usable(p) && findTime(p)) : undefined;
    const from = labelled ?? near;
    // The date is taken out first, so "10.01.2027" is never read as a time.
    if (from) time = findTime(from.replace(findDate(from, since)?.text ?? '\0', ' '));
  }

  const found: Found = {};
  const title = findTitle(lines);
  const place = findPlace(lines);
  if (title) found.title = title;
  if (best) found.date = best.date;
  if (time) found.time = time.time;
  if (best && time?.end) {
    const endsAt = endFor(best.date, time.time, time.end);
    if (endsAt) found.endsAt = endsAt;
  }
  if (place) found.place = place;
  const registerUrl = findRegister(lines);
  if (registerUrl) found.registerUrl = registerUrl;
  const registerBy = findClosing(parts, since);
  // After the event it was read wrongly.
  if (registerBy && !(best && toInputs(registerBy).date > best.date)) found.registerBy = registerBy;
  return found;
}
