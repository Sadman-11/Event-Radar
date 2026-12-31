/**
 * Public events from the Event Radar website: GET {VITE_API_URL}/api/v1/events
 * Response today: { data: Event[], pagination: { has_more, next_cursor } }
 * Everything is checked, because the website changes on its own schedule.
 */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { toCategory, type Category } from './categories';

export interface PublicEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  category: Category;
  place?: string;
  online: boolean;
  description?: string;
  host?: string;
  /** Undefined when the website does not say. */
  price?: { free: true } | { free: false; amount: number; currency: string; more: boolean };
  url?: string;
  /** The official sign-up page. */
  registerUrl?: string;
  cancelled: boolean;
}

export interface EventsPage {
  events: PublicEvent[];
  nextCursor?: string;
}

const TIMEOUT = 12_000;
const PAGE_SIZE = 30;

const base = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

/** False when this build was made without the website's address. */
export const eventsConnected = /^https?:\/\//i.test(base);

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const iso = (v: unknown) => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
};
const link = (v: unknown) => {
  const s = text(v);
  return s && /^https?:\/\//i.test(s) ? s : undefined;
};

function readPlace(raw: Raw): string | undefined {
  const loc = raw.location;
  if (typeof loc === 'string') return text(loc);
  if (!isRecord(loc)) return text(raw.venue) ?? text(raw.city);
  const parts = [text(loc.venue_name), text(loc.city)].filter((p): p is string => Boolean(p));
  return parts.length > 0 ? [...new Set(parts)].join(', ') : text(loc.raw_location_string);
}

function readPrice(raw: Raw): PublicEvent['price'] {
  if (raw.is_free === true || raw.pricing === 'free') return { free: true };
  if (typeof raw.price_min_cents === 'number' && raw.price_min_cents > 0) {
    // Say "from" only when some tickets cost more.
    const more = typeof raw.price_max_cents === 'number' && raw.price_max_cents > raw.price_min_cents;
    return { free: false, amount: raw.price_min_cents / 100, currency: text(raw.currency) ?? 'BDT', more };
  }
  return undefined;
}

export function parseEvent(raw: unknown): PublicEvent | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'number' ? String(raw.id) : text(raw.id);
  const title = text(raw.title);
  const startsAt = iso(raw.start_time_utc) ?? iso(raw.starts_at);
  if (!id || !title || !startsAt) return null;
  if (raw.status === 'draft' || raw.status === 'archived') return null;

  const category = isRecord(raw.category) ? (raw.category.slug ?? raw.category.name) : raw.category;
  const event: PublicEvent = {
    id,
    title,
    startsAt,
    category: toCategory(category),
    online: raw.format === 'virtual',
    cancelled: raw.status === 'cancelled',
  };
  const endsAt = iso(raw.end_time_utc) ?? iso(raw.ends_at);
  if (endsAt && Date.parse(endsAt) > Date.parse(startsAt)) event.endsAt = endsAt;
  const place = readPlace(raw);
  if (place) event.place = place;
  const description = text(raw.description);
  if (description) event.description = description;
  const host = isRecord(raw.organizer) ? text(raw.organizer.name) : text(raw.organizer);
  if (host) event.host = host;
  const price = readPrice(raw);
  if (price) event.price = price;
  const url = link(raw.website_url);
  const registerUrl = link(raw.registration_url);
  if (url && url !== registerUrl) event.url = url;
  if (registerUrl) event.registerUrl = registerUrl;
  return event;
}

export function parsePage(body: unknown): EventsPage {
  const list = Array.isArray(body) ? body : isRecord(body) ? (body.data ?? body.events) : undefined;
  if (!Array.isArray(list)) throw new Error('Unexpected response');
  const seen = new Set<string>();
  const events: PublicEvent[] = [];
  for (const raw of list) {
    const event = parseEvent(raw);
    if (event && !seen.has(event.id)) {
      seen.add(event.id);
      events.push(event);
    }
  }
  // A full list with nothing readable means the format changed. That is an error, not "no events".
  if (list.length > 0 && events.length === 0) throw new Error('Unexpected events');
  const pages = isRecord(body) && isRecord(body.pagination) ? body.pagination : {};
  const nextCursor = pages.has_more === true ? text(pages.next_cursor) : undefined;
  return nextCursor ? { events, nextCursor } : { events };
}

async function getJson(url: string): Promise<unknown> {
  // On the phone, the request goes through Android itself, so the website needs no CORS setup.
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers: { Accept: 'application/json' },
      connectTimeout: TIMEOUT,
      readTimeout: TIMEOUT,
    });
    if (res.status < 200 || res.status >= 300) throw new Error(`Status ${res.status}`);
    return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  }
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`Status ${res.status}`);
  return res.json();
}

export async function fetchEvents(cursor?: string): Promise<EventsPage> {
  if (!eventsConnected) throw new Error('Not connected');
  const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (cursor) query.set('cursor', cursor);
  return parsePage(await getJson(`${base}/api/v1/events?${query}`));
}
