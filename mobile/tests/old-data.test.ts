/** `dates-0.2.2.json` was written by the code of the released version 0.2.2. People have real dates in that form. */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadItems, saveItems } from '../src/data/items';
import { planReminders } from '../src/reminders/plan';
import { dhaka } from './fake-phone';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: ({ key }: { key: string }) => Promise.resolve({ value: store.get(key) ?? null }),
    set: ({ key, value }: { key: string; value: string }) => Promise.resolve(void store.set(key, value)),
    keys: () => Promise.resolve({ keys: [...store.keys()] }),
  },
}));

const saved = readFileSync(new URL('./dates-0.2.2.json', import.meta.url), 'utf8').trim();

describe('dates saved by version 0.2.2', () => {
  beforeEach(() => {
    store.clear();
    store.set('er.items', saved);
  });
  it('are all read, with nothing lost and nothing set aside', async () => {
    const result = await loadItems();
    expect(result).toEqual({ ok: true, items: JSON.parse(saved).items, damagedKeys: [] });
    expect(store.get('er.items')).toBe(saved);
  });
  it('are written back in the same form', async () => {
    const result = await loadItems();
    if (result.ok) await saveItems(result.items);
    expect(JSON.parse(store.get('er.items')!)).toEqual(JSON.parse(saved));
  });
  it('keep their reminders at the same minutes', async () => {
    const result = await loadItems();
    const { reminders } = planReminders(result.ok ? result.items : [], { now: dhaka('2027-01-01 12:00'), locale: 'en' });
    expect(reminders.map((r) => [r.itemId, r.fireAt])).toEqual([
      ['a1', '2027-01-07T08:00:00.000Z'],
      ['a1', '2027-01-08T06:00:00.000Z'],
      ['a2', '2027-01-10T01:00:00.000Z'],
      ['a2', '2027-01-10T03:00:00.000Z'],
    ]);
  });
});
