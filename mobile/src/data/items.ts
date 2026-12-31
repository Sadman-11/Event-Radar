/**
 * My dates, kept on this phone with @capacitor/preferences.
 *
 * Rules: never overwrite something we could not read without keeping a copy first,
 * never write over data from a newer version, and never add sample data.
 */
import { Preferences } from '@capacitor/preferences';
import type { ItemKind, PlannerItem } from '../types';
import { isCategory, type Category } from './categories';

export const SCHEMA = 1;
const KEY = 'er.items';
const DAMAGED = 'er.items.damaged.';

/** A planner item plus what this screen needs to draw a saved public event. */
export interface SavedItem extends PlannerItem {
  category?: Category;
  /** Id of the public event it came from. */
  sourceId?: string;
  /** The official sign-up page. */
  registerUrl?: string;
}

export type LoadResult =
  | { ok: true; items: SavedItem[]; damagedKeys: string[] }
  | { ok: false; reason: 'newer' | 'unreadable' };

const KINDS: readonly ItemKind[] = ['exam', 'quiz', 'assignment', 'personal', 'event'];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);
const time = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : undefined);

/** Returns a clean item, or null when the parts that matter are missing. */
export function parseItem(raw: unknown): SavedItem | null {
  if (!isRecord(raw)) return null;
  const id = text(raw.id);
  const title = text(raw.title);
  const startsAt = time(raw.startsAt);
  const kind = KINDS.find((k) => k === raw.kind);
  if (!id || !title || !startsAt || !kind) return null;
  const offsets = Array.isArray(raw.offsets)
    ? [...new Set(raw.offsets.filter((o): o is number => typeof o === 'number' && Number.isFinite(o) && o >= 0))]
    : [];
  const item: SavedItem = {
    id,
    kind,
    title,
    startsAt,
    offsets,
    createdAt: time(raw.createdAt) ?? startsAt,
    updatedAt: time(raw.updatedAt) ?? startsAt,
  };
  const endsAt = time(raw.endsAt);
  const place = text(raw.place);
  const note = text(raw.note);
  const url = text(raw.url);
  const sourceId = text(raw.sourceId);
  const registerUrl = text(raw.registerUrl);
  if (endsAt) item.endsAt = endsAt;
  if (raw.allDay === true) item.allDay = true;
  if (place) item.place = place;
  if (note) item.note = note;
  if (url && /^https?:\/\//i.test(url)) item.url = url;
  if (registerUrl && /^https:\/\//i.test(registerUrl)) item.registerUrl = registerUrl;
  if (raw.cancelled === true) item.cancelled = true;
  if (isCategory(raw.category)) item.category = raw.category;
  if (sourceId) item.sourceId = sourceId;
  return item;
}

async function keepCopy(value: string): Promise<void> {
  await Preferences.set({ key: `${DAMAGED}${Date.now()}`, value });
}

async function damagedKeys(): Promise<string[]> {
  const { keys } = await Preferences.keys();
  return keys.filter((k) => k.startsWith(DAMAGED)).sort();
}

const write = (items: SavedItem[]) => Preferences.set({ key: KEY, value: JSON.stringify({ schema: SCHEMA, items }) });

export async function loadItems(): Promise<LoadResult> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value === null) return { ok: true, items: [], damagedKeys: await damagedKeys() };

    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = undefined;
    }

    if (isRecord(parsed) && typeof parsed.schema === 'number' && parsed.schema > SCHEMA) {
      return { ok: false, reason: 'newer' };
    }

    if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
      await keepCopy(value);
      await write([]);
      return { ok: true, items: [], damagedKeys: await damagedKeys() };
    }

    const items: SavedItem[] = [];
    const unreadable: unknown[] = [];
    const seen = new Set<string>();
    for (const raw of parsed.items) {
      const item = parseItem(raw);
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        items.push(item);
      } else {
        unreadable.push(raw);
      }
    }
    if (unreadable.length > 0) {
      await keepCopy(JSON.stringify(unreadable));
      await write(items);
    }
    return { ok: true, items, damagedKeys: await damagedKeys() };
  } catch {
    // The phone's storage did not answer, or a copy could not be kept. Nothing was changed.
    return { ok: false, reason: 'unreadable' };
  }
}

let queue: Promise<unknown> = Promise.resolve();

/** Writes one at a time, in order, so quick edits cannot land out of order. */
export function saveItems(items: SavedItem[]): Promise<void> {
  const next = queue.then(() => write(items));
  queue = next.catch(() => undefined);
  return next;
}

/** The raw text of anything that could not be read, for the person to copy. */
export async function readDamaged(): Promise<string> {
  const values = await Promise.all((await damagedKeys()).map((key) => Preferences.get({ key })));
  return values.map((v) => v.value ?? '').join('\n');
}

export function newId(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
