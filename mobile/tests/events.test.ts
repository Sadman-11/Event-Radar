import { describe, expect, it } from 'vitest';
import type { Database } from '../src/data/backend';
import { fetchPublicRows, fetchTeamRows, parseEvent, parseEvents } from '../src/data/events';
import { row } from './event-row';

/** Records what was asked, and answers with these rows. */
function fakeDatabase(rows: unknown[]) {
  const asked: unknown[][] = [];
  const query: Record<string, unknown> = { then: (done: (answer: unknown) => void) => done({ data: rows, error: null }) };
  for (const name of ['select', 'is', 'not', 'in', 'gt', 'gte', 'lte', 'order', 'limit']) {
    query[name] = (...args: unknown[]) => {
      asked.push([name, ...args]);
      return query;
    };
  }
  return { asked, db: { from: (table: string) => (asked.push(['from', table]), query) } as unknown as Database };
}

describe('events from the database', () => {
  it('reads a row', () => {
    expect(parseEvent(row())).toEqual({
      id: 'e1', slug: 'bitfest', title: 'KUET BitFest', startsAt: '2027-01-08T04:00:00.000Z', endsAt: '2027-01-08T12:00:00.000Z',
      category: 'hackathon', place: 'KUET, Fulbarigate, Khulna', online: false, description: 'Bring a laptop.', host: 'KUET',
      price: { free: true }, url: 'https://example.com/bitfest', registerUrl: 'https://example.com/register', cancelled: false, going: 12,
    });
  });
  it('knows when the host will see who is going', () => {
    expect(parseEvent(row({ host_slug: 'kuet' }))?.hostSees).toBe(true);
    expect(parseEvent(row())?.hostSees).toBeUndefined();
  });
  it('keeps a fee nobody knows apart from free', () => {
    expect(parseEvent(row())).toMatchObject({ price: { free: true } });
    const unknown = parseEvent({ ...row(), fee_unknown: true });
    expect([unknown?.feeUnknown, unknown?.price]).toEqual([true, undefined]);
  });
  it('reads when registration closes', () => {
    expect(parseEvent(row({ register_by: '2027-01-05T17:59:00+00:00' }))?.registerBy).toBe('2027-01-05T17:59:00.000Z');
    for (const nothing of [null, undefined, 'soon']) expect(parseEvent(row({ register_by: nothing }))).not.toHaveProperty('registerBy');
  });
  it('knows every type the website has', () => {
    const types = ['hackathons', 'meetups', 'workshops', 'conferences', 'fests'].map((category) => parseEvent(row({ category }))?.category);
    expect(types).toEqual(['hackathon', 'meetup', 'workshop', 'conference', 'fest']);
  });
  it('does not repeat the city, and leaves the place out when it is online', () => {
    expect(parseEvent(row({ venue: null, area: 'Old Dhaka', city: 'dhaka' }))?.place).toBe('Old Dhaka');
    expect(parseEvent(row({ online: true }))?.place).toBeUndefined();
  });
  it('says "from" only when some tickets cost more', () => {
    expect(parseEvent(row({ price_min: 200, price_max: 200 }))?.price).toEqual({ free: false, amount: 200, currency: 'BDT', more: false });
    expect(parseEvent(row({ price_min: 200, price_max: 500 }))?.price).toMatchObject({ more: true });
  });
  it('keeps out what is not published, and links that are not web pages', () => {
    for (const status of ['draft', 'pending', 'archived']) expect(parseEvent(row({ status }))).toBeNull();
    expect(parseEvent(row({ status: 'cancelled' }))?.cancelled).toBe(true);
    const event = parseEvent(row({ website_url: 'javascript:alert(1)', registration_url: 'intent://x', image_url: 'http://example.com/a.png' }));
    expect([event?.url, event?.registerUrl, event?.imageUrl]).toEqual([undefined, undefined, undefined]);
  });
  it('tells an empty list from one it cannot read', () => {
    expect(parseEvents([])).toEqual([]);
    expect(() => parseEvents([{ nothing: 'known' }])).toThrow();
    expect(() => parseEvents({ message: 'no' })).toThrow();
    expect(parseEvents([row(), { broken: true }])).toHaveLength(1);
  });
  it('asks for the same list as the website', async () => {
    const now = Date.parse('2027-01-01T00:00:00Z');
    const { asked, db } = fakeDatabase([row()]);
    expect(await fetchPublicRows(db, now)).toHaveLength(2);
    expect(asked).toEqual([
      ['from', 'event_cards'], ['select', '*'], ['is', 'team_id', null],
      // Moderators may read events that wait for review. Nobody should find those in a list.
      ['in', 'status', ['published', 'cancelled']],
      ['gte', 'ends_at', '2027-01-01T00:00:00.000Z'], ['lte', 'starts_at', '2027-03-02T00:00:00.000Z'],
      ['order', 'starts_at'], ['limit', 500],
      // And what is further away, when its registration closes within that time.
      ['from', 'event_cards'], ['select', '*'], ['is', 'team_id', null], ['in', 'status', ['published', 'cancelled']],
      ['gt', 'starts_at', '2027-03-02T00:00:00.000Z'], ['gte', 'register_by', '2027-01-01T00:00:00.000Z'], ['lte', 'register_by', '2027-03-02T00:00:00.000Z'],
      ['order', 'starts_at'], ['limit', 500],
      // The view turns a fee nobody knows into 0, so those events are asked for by themselves.
      ['from', 'events'], ['select', 'id'], ['is', 'price_min_cents', null], ['limit', 1000],
    ]);
  });
  it('still shows the list when the question about far-away events fails', async () => {
    const answers = [{ data: [row()], error: null }, { data: null, error: { message: 'column does not exist' } }, { data: [], error: null }];
    const from = () => {
      const answer = answers.shift();
      const query: Record<string, unknown> = { then: (done: (a: unknown) => void) => done(answer) };
      for (const name of ['select', 'is', 'in', 'gt', 'gte', 'lte', 'order', 'limit']) query[name] = () => query;
      return query;
    };
    expect(await fetchPublicRows({ from } as unknown as Database, 0)).toHaveLength(1);
  });
  it('asks for team events separately', async () => {
    const { asked, db } = fakeDatabase([]);
    await fetchTeamRows(db, 0);
    expect(asked).toContainEqual(['not', 'team_id', 'is', null]);
  });
});
