import { describe, expect, it } from 'vitest';
import type { Database } from '../src/data/backend';
import { changeEvent, fetchRole, fetchWaiting, review, undoLatest } from '../src/data/review';
import { row } from './event-row';

type Answer = { data: unknown; error?: { code?: string; message: string } | null };

/** Answers each table and function with what is given, and records what was asked. */
function fakeDatabase(tables: Record<string, Answer[]>, functions: Record<string, Answer> = {}) {
  const asked: unknown[][] = [];
  const from = (table: string) => {
    const answer = { error: null, ...(tables[table]?.shift() ?? { data: [] }) };
    const query: Record<string, unknown> = { then: (done: (a: unknown) => void) => done(answer) };
    for (const name of ['select', 'is', 'in', 'eq', 'order', 'limit', 'update']) query[name] = (...args: unknown[]) => (asked.push([table, name, ...args]), query);
    return query;
  };
  const rpc = async (name: string, args?: unknown) => (asked.push(['rpc', name, args]), { error: null, ...(functions[name] ?? { data: null }) });
  return { asked, db: { from, rpc } as unknown as Database };
}
const denied = { data: null, error: { code: '42501', message: 'permission denied' } };

describe('the review queue', () => {
  it('knows a role, and treats anything else as a member', async () => {
    for (const [role, is] of [['admin', 'admin'], ['moderator', 'moderator'], ['member', 'member'], ['owner', 'member'], [undefined, 'member']])
      expect(await fetchRole(fakeDatabase({ profiles: [{ data: role ? [{ role }] : [] }] }).db, 'me')).toBe(is);
    await expect(fetchRole(fakeDatabase({ profiles: [denied] }).db, 'me')).rejects.toMatchObject({ problem: 'notAllowed' });
  });
  it('lists what waits, oldest first, with where it came from', async () => {
    const { db } = fakeDatabase(
      { events: [{ data: [{ id: 'b', created_at: '2027-01-01T00:00:00Z' }, { id: 'a', created_at: '2027-01-02T00:00:00Z' }] }, { data: [{ id: 'a' }] }], event_cards: [{ data: [row({ id: 'a', status: 'pending' }), row({ id: 'b', status: 'pending' })] }] },
      { event_origins: { data: [{ event_id: 'b', source: 'BUET calendar' }] } },
    );
    const list = await fetchWaiting(db);
    expect(list.map((w) => [w.event.id, w.from])).toEqual([['b', 'BUET calendar'], ['a', null]]);
    expect([list[1]!.event.feeUnknown, list[1]!.event.price]).toEqual([true, undefined]);
    expect([list[0]!.event.feeUnknown, list[0]!.event.price]).toEqual([undefined, { free: true }]);
  });
  it('never sends a rejection without a reason', async () => {
    const { db, asked } = fakeDatabase({});
    await expect(review(db, 'e1', false, '   ')).rejects.toMatchObject({ problem: 'needReason' });
    expect(asked).toEqual([]);
  });
  it('approves and rejects through the database', async () => {
    const { db, asked } = fakeDatabase({}, { review_event: { data: 'done' } });
    await review(db, 'e1', true);
    await review(db, 'e1', false, ' Wrong date. ');
    expect(asked).toEqual([['rpc', 'review_event', { event: 'e1', approve: true, reason: '' }], ['rpc', 'review_event', { event: 'e1', approve: false, reason: 'Wrong date.' }]]);
    await expect(review(fakeDatabase({}, { review_event: { data: 'gone' } }).db, 'e1', true)).rejects.toMatchObject({ problem: 'gone' });
    await expect(review(fakeDatabase({}, { review_event: denied }).db, 'e1', true)).rejects.toMatchObject({ problem: 'notAllowed' });
  });
  it('changes public events only, and notices when nothing changed', async () => {
    const { db, asked } = fakeDatabase({ events: [{ data: [{ id: 'e1' }] }] });
    await changeEvent(db, 'e1', 'cancel');
    expect(asked).toContainEqual(['events', 'update', { status: 'cancelled' }]);
    expect(asked).toContainEqual(['events', 'is', 'team_id', null]);
    expect(asked).toContainEqual(['events', 'in', 'status', ['published']]);
    await expect(changeEvent(fakeDatabase({ events: [{ data: [] }] }).db, 'e1', 'archive')).rejects.toMatchObject({ problem: 'gone' });
  });
  it('takes back only the latest change', async () => {
    const { db, asked } = fakeDatabase({}, { history: { data: [{ id: 'h2', can_undo: true }, { id: 'h1', can_undo: false }] }, undo_change: { data: 'done' } });
    await undoLatest(db, 'e1');
    expect(asked.at(-1)).toEqual(['rpc', 'undo_change', { change: 'h2' }]);
    await expect(undoLatest(fakeDatabase({}, { history: { data: [{ id: 'h2', can_undo: false }] } }).db, 'e1')).rejects.toMatchObject({ problem: 'gone' });
  });
});
