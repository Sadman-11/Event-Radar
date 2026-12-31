/**
 * Events from the website's database: the view `event_cards`, one row for each event.
 * Everything is checked, because the database changes on its own schedule.
 */
import { Preferences } from '@capacitor/preferences';
import { backend, type Database } from './backend';
import { toCategory, type Category } from './categories';
import { DAY, HOUR } from './dhaka';

export interface PublicEvent {
  id: string;
  /** Its page on the website is /e/{slug}. */
  slug?: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  allDay?: boolean;
  category: Category;
  place?: string;
  online: boolean;
  description?: string;
  host?: string;
  /** The host has a page on Event Radar, and sees the names of people who say they are going. */
  hostSees?: boolean;
  /** Undefined when the database does not say. */
  price?: { free: true } | { free: false; amount: number; currency: string; more: boolean };
  /** Nobody has said yet what it costs, which is not the same as free. */
  feeUnknown?: boolean;
  url?: string;
  /** The official sign-up page. */
  registerUrl?: string;
  /** When registration closes. Undefined when nobody has said. */
  registerBy?: string;
  imageUrl?: string;
  cancelled: boolean;
  /** How many people are going, and how many can. */
  going: number;
  capacity?: number;
  /** Set when only this team can see it. */
  teamId?: string;
}

/** What the website lists: 60 days ahead, at most 500. */
export const DAYS_AHEAD = 60;
const LIMIT = 500;
const SHOWN = ['published', 'cancelled'];

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
const iso = (v: unknown) => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
};
const link = (v: unknown) => {
  const s = text(v);
  return s && /^https?:\/\//i.test(s) ? s : undefined;
};

/** Cities are stored as short names, such as `dhaka` or `coxs-bazar`. */
const cityName = (v: unknown) => text(v)?.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) => (dash ? ' ' : '') + letter.toUpperCase());

/** "Palashi, Dhaka". "Old Dhaka" already says which city it is in. */
function readPlace(raw: Raw): string | undefined {
  const parts: string[] = [];
  for (const part of [text(raw.venue), text(raw.area), cityName(raw.city)])
    if (part && !parts.some((p) => p.toLowerCase().includes(part.toLowerCase()))) parts.push(part);
  return parts.length > 0 ? parts.join(', ') : undefined;
}

function readPrice(raw: Raw): PublicEvent['price'] {
  if (raw.fee_unknown === true) return undefined;
  const min = count(raw.price_min);
  if (min === undefined) return undefined;
  if (min === 0) return { free: true };
  // Say "from" only when some tickets cost more.
  return { free: false, amount: min, currency: 'BDT', more: (count(raw.price_max) ?? 0) > min };
}

export function parseEvent(raw: unknown, states = SHOWN): PublicEvent | null {
  if (!isRecord(raw)) return null;
  const id = text(raw.id);
  const title = text(raw.title);
  const startsAt = iso(raw.starts_at);
  if (!id || !title || !startsAt || !states.includes(String(raw.status))) return null;

  const event: PublicEvent = {
    id,
    title,
    startsAt,
    category: toCategory(raw.category),
    online: raw.online === true,
    cancelled: raw.status === 'cancelled',
    going: count(raw.going) ?? 0,
  };
  const slug = text(raw.slug);
  if (slug) event.slug = slug;
  const endsAt = iso(raw.ends_at);
  if (endsAt && Date.parse(endsAt) > Date.parse(startsAt)) event.endsAt = endsAt;
  if (raw.all_day === true) event.allDay = true;
  const place = event.online ? undefined : readPlace(raw);
  if (place) event.place = place;
  const description = text(raw.description);
  if (description) event.description = description;
  const host = text(raw.host_name);
  if (host) event.host = host;
  if (text(raw.host_slug)) event.hostSees = true;
  const price = readPrice(raw);
  if (price) event.price = price;
  if (raw.fee_unknown === true) event.feeUnknown = true;
  const url = link(raw.website_url);
  const registerUrl = link(raw.registration_url);
  if (url && url !== registerUrl) event.url = url;
  if (registerUrl) event.registerUrl = registerUrl;
  const registerBy = iso(raw.register_by);
  if (registerBy) event.registerBy = registerBy;
  const imageUrl = link(raw.image_url);
  if (imageUrl?.startsWith('https:')) event.imageUrl = imageUrl;
  const capacity = count(raw.capacity);
  if (capacity) event.capacity = capacity;
  const teamId = text(raw.team_id);
  if (teamId) event.teamId = teamId;
  return event;
}

export function parseEvents(rows: unknown, states = SHOWN): PublicEvent[] {
  if (!Array.isArray(rows)) throw new Error('Unexpected response');
  const events = new Map<string, PublicEvent>();
  for (const raw of rows) {
    const event = parseEvent(raw, states);
    if (event && !events.has(event.id)) events.set(event.id, event);
  }
  // A full list with nothing readable means the format changed. That is an error, not "no events".
  if (rows.length > 0 && events.size === 0) throw new Error('Unexpected events');
  return [...events.values()].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/** The rows of an answer, or an error the screens can show. */
export function rowsOf(answer: { data: unknown; error: { message: string } | null }): unknown[] {
  if (answer.error) throw new Error(answer.error.message);
  if (!Array.isArray(answer.data)) throw new Error('Unexpected response');
  return answer.data;
}

type Question = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Runs a question to `event_cards`. That view turns a fee nobody has said yet into 0, which would read
 * as free, so those events are asked for as well and marked. When that fails, the events still show.
 */
async function askCards(db: Database, question: Question): Promise<unknown[]> {
  const [answer, unknown] = await Promise.all([question, db.from('events').select('id').is('price_min_cents', null).limit(1000)]);
  const ids = new Set(((unknown.data ?? []) as { id: string }[]).map((e) => e.id));
  return rowsOf(answer).map((row) => (isRecord(row) && ids.has(String(row.id)) ? { ...row, fee_unknown: true } : row));
}

/** Events in the given states, ready to show. */
export const fetchCards = async (db: Database, question: Question, states = SHOWN) => parseEvents(await askCards(db, question), states);

/**
 * The website's list: public, not over yet, 60 days ahead. One that is further away is in it too when
 * its registration closes within that time; when that question fails, the others still show. A moderator could also read events that
 * wait for review, so the states are named here. Those do not belong in anybody's list.
 */
export async function fetchPublicRows(db: Database, now: number): Promise<unknown[]> {
  const today = new Date(now).toISOString();
  const last = new Date(now + DAYS_AHEAD * DAY).toISOString();
  const cards = () => db.from('event_cards').select('*').is('team_id', null).in('status', SHOWN);
  const both = Promise.all([
    cards().gte('ends_at', today).lte('starts_at', last).order('starts_at').limit(LIMIT),
    cards().gt('starts_at', last).gte('register_by', today).lte('register_by', last).order('starts_at').limit(LIMIT),
  ]).then(([near, far]) => ({ error: near.error, data: near.error ? null : [...(near.data ?? []), ...(far.data ?? [])] }));
  return askCards(db, both);
}

/** Everything of the person's own teams that is not over yet. */
export async function fetchTeamRows(db: Database, now: number): Promise<unknown[]> {
  return askCards(
    db,
    db.from('event_cards').select('*').not('team_id', 'is', null).in('status', SHOWN)
      .gte('ends_at', new Date(now).toISOString()).order('starts_at').limit(LIMIT),
  );
}

/** All this person may see in a stretch of time, finished events included, for the calendar. */
export async function fetchBetween(from: number, to: number): Promise<PublicEvent[]> {
  const db = await backend();
  return fetchCards(
    db,
    db.from('event_cards').select('*').in('status', SHOWN)
      .gte('ends_at', new Date(from).toISOString()).lte('starts_at', new Date(to).toISOString())
      .order('starts_at').limit(LIMIT),
  );
}

/** Saved events that the lists above do not reach, such as one that moved to next season. */
export async function fetchById(ids: string[]): Promise<PublicEvent[]> {
  if (ids.length === 0) return [];
  const db = await backend();
  return fetchCards(db, db.from('event_cards').select('*').in('id', ids).limit(LIMIT));
}

// The last list, kept on the phone ---------------------------------------------------------------

const KEY = 'er.events';
/** After this long a list may be missing something, so the page says how old it is. */
export const OLD = 12 * HOUR;

export interface KeptEvents {
  /** When the list was read from the database. */
  at: number;
  events: PublicEvent[];
}

/** The rows as they came, so a newer version of the app can read more out of them. */
export async function keepEvents(at: number, rows: unknown[]): Promise<void> {
  await Preferences.set({ key: KEY, value: JSON.stringify({ at, rows }) });
}

export async function keptEvents(): Promise<KeptEvents | null> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    const kept: unknown = value ? JSON.parse(value) : null;
    if (!isRecord(kept) || typeof kept.at !== 'number') return null;
    return { at: kept.at, events: parseEvents(kept.rows) };
  } catch {
    // It can always be read again.
    return null;
  }
}
