import assert from 'node:assert/strict';
import { it } from 'node:test';
import './alias.mjs';

const { byClosing } = await import('../shared/closing.ts');

const now = Date.parse('2027-01-10T06:00:00Z');
const event = (id, startsAt, registerBy) => ({ id, startsAt, registerBy });
const ids = (list) => list.map((e) => e.id).join(' ');

it('puts what closes first on top, whenever the event itself is', () => {
  const list = [
    event('soon-no-date', '2027-01-11T04:00:00Z', null),
    event('february', '2027-02-18T03:00:00Z', '2027-01-12T17:59:00Z'),
    event('tomorrow', '2027-01-11T04:00:00Z', '2027-01-10T17:59:00Z'),
    event('over', '2027-01-20T04:00:00Z', '2027-01-09T17:59:00Z'),
    event('april', '2027-04-03T04:00:00Z', '2027-01-12T17:59:00Z'),
    event('later-no-date', '2027-01-30T04:00:00Z'),
  ];
  const { open, unknown, closed } = byClosing(list, now);
  assert.equal(ids(open), 'tomorrow february april');
  assert.equal(ids(unknown), 'soon-no-date later-no-date');
  assert.equal(ids(closed), 'over');
  assert.equal(ids(list), 'soon-no-date february tomorrow over april later-no-date', 'the list that came in stays as it was');
});

it('counts the very moment of closing as closed', () => {
  assert.equal(byClosing([event('a', '2027-01-20T04:00:00Z', new Date(now).toISOString())], now).closed.length, 1);
});
