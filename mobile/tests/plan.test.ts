import { describe, expect, it } from 'vitest';
import { TEST_NOTIFICATION_ID, assignIds, hashId } from '../src/reminders/ids';
import { planReminders, type PlanOptions } from '../src/reminders/plan';
import { DEFAULT_OFFSETS, type PlannerItem } from '../src/types';
import { dhaka, makeItem } from './fake-phone';

function plan(items: PlannerItem[], now: string, options: Partial<PlanOptions> = {}) {
  return planReminders(items, { now: dhaka(now), locale: 'en', ...options }).reminders;
}

function times(items: PlannerItem[], now: string, options: Partial<PlanOptions> = {}) {
  return plan(items, now, options).map(({ offset, fireAt, movedForQuietHours }) => [
    offset,
    new Date(Date.parse(fireAt) + 6 * 3_600_000).toISOString().slice(0, 16).replace('T', ' '),
    movedForQuietHours,
  ]);
}

describe('planning', () => {
  it('uses the default 1 day and 2 hours', () => {
    expect(times([makeItem('2027-01-05 14:00', { offsets: [...DEFAULT_OFFSETS] })], '2027-01-01 12:00')).toEqual([
      [1440, '2027-01-04 14:00', false],
      [120, '2027-01-05 12:00', false],
    ]);
  });

  it('treats no offsets as no reminders, and 0 as when it starts', () => {
    expect(times([makeItem('2027-01-05 14:00', { offsets: [] })], '2027-01-01 12:00')).toEqual([]);
    expect(times([makeItem('2027-01-05 14:00', { offsets: [0] })], '2027-01-01 12:00')).toEqual([
      [0, '2027-01-05 14:00', false],
    ]);
  });

  it('never plans anything that is due now or in the past', () => {
    const item = makeItem('2027-01-05 14:00', { offsets: [1440, 120, 0] });
    expect(times([item], '2027-01-05 12:00')).toEqual([[0, '2027-01-05 14:00', false]]);
    expect(times([item], '2027-01-05 14:00')).toEqual([]);
  });

  it('skips cancelled items', () => {
    expect(plan([makeItem('2027-01-05 14:00', { cancelled: true })], '2027-01-01 12:00')).toEqual([]);
  });

  it('moves a reminder out of quiet hours and says so', () => {
    expect(times([makeItem('2027-01-05 07:30', { offsets: [120] })], '2027-01-01 12:00')).toEqual([
      [120, '2027-01-04 22:45', true],
    ]);
  });

  it('sends one notification when offsets land on the same minute, keeping the longest', () => {
    const bothMoved = makeItem('2027-01-05 07:30', { offsets: [60, 120] });
    expect(times([bothMoved], '2027-01-01 12:00')).toEqual([[120, '2027-01-04 22:45', true]]);
    const oneWasAlreadyThere = makeItem('2027-01-05 07:30', { offsets: [120, 525] });
    expect(times([oneWasAlreadyThere], '2027-01-01 12:00')).toEqual([[525, '2027-01-04 22:45', false]]);
    expect(times([makeItem('2027-01-05 14:00', { offsets: [60, 60] })], '2027-01-01 12:00')).toHaveLength(1);
  });

  it('keeps separate notifications for different items at the same minute', () => {
    const items = ['a', 'b'].map((id) => makeItem('2027-01-05 07:30', { id, offsets: [120] }));
    expect(new Set(plan(items, '2027-01-01 12:00').map(({ notificationId }) => notificationId)).size).toBe(2);
  });

  describe('when 10:45 PM has already passed but the original time has not', () => {
    const item = makeItem('2027-01-05 07:30', { offsets: [120, 60] });

    it('keeps the original times for a date saved too late', () => {
      expect(times([item], '2027-01-04 22:45')).toEqual([
        [120, '2027-01-05 05:30', false],
        [60, '2027-01-05 06:30', false],
      ]);
    });

    it('sends nothing more if that notification already went out', () => {
      const sentAt = dhaka('2027-01-04 22:45');
      const alreadySent: PlanOptions['alreadySent'] = (id, startsAt, fireAt) =>
        id === item.id && startsAt === Date.parse(item.startsAt) && fireAt === sentAt;
      expect(times([item], '2027-01-04 22:46', { alreadySent })).toEqual([]);
    });
  });

  it('writes text for the moment it rings, not the moment it was planned', () => {
    const [first] = plan([makeItem('2027-01-05 05:00', { offsets: [1440] })], '2027-01-01 12:00');
    expect(first?.body).toBe('Starts on Tuesday, 5 January at 5:00 AM, Room 402');
  });

  it('returns the soonest first and respects the limit', () => {
    const items = [9, 5, 7].map((day) => makeItem(`2027-01-0${day} 14:00`, { id: `d${day}`, offsets: [60] }));
    expect(plan(items, '2027-01-01 12:00', { limit: 2 }).map(({ itemId }) => itemId)).toEqual(['d5', 'd7']);
  });

  it('reports an unreadable start time and still plans the rest', () => {
    const bad = { ...makeItem('2027-01-05 14:00', { id: 'bad' }), startsAt: 'soon' };
    const result = planReminders([bad, makeItem('2027-01-05 14:00')], { now: dhaka('2027-01-01 12:00'), locale: 'en' });
    expect(result.unreadable).toEqual(['bad']);
    expect(result.reminders).toHaveLength(2);
  });

  it('ignores offsets that make no sense', () => {
    const item = makeItem('2027-01-05 14:00', { offsets: [-5, NaN, Infinity, 60] });
    expect(times([item], '2027-01-01 12:00')).toHaveLength(1);
  });
});

describe('notification ids', () => {
  it('are positive 32-bit integers and never the test id', () => {
    const ids = [...assignIds(Array.from({ length: 20_000 }, (_, i) => `120:item-${i}`)).values()];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => Number.isInteger(id) && id > 0 && id < TEST_NOTIFICATION_ID)).toBe(true);
  });

  it('do not depend on item order, other items, or the time', () => {
    const a = makeItem('2027-01-05 14:00', { id: 'a' });
    const b = makeItem('2027-01-06 14:00', { id: 'b' });
    const idOf = (items: PlannerItem[], now: string) =>
      plan(items, now).find(({ itemId, offset }) => itemId === 'b' && offset === 120)?.notificationId;
    const id = idOf([a, b], '2027-01-01 12:00');
    expect(id).toBeTypeOf('number');
    expect(idOf([b, a], '2027-01-01 12:00')).toBe(id);
    expect(idOf([b], '2027-01-06 10:00')).toBe(id);
  });

  it('stay unique when hashes collide, in any order', () => {
    const pair = ['120:item-620098', '120:item-808216'];
    expect(hashId(pair[0]!)).toBe(hashId(pair[1]!));
    const ids = assignIds(pair);
    expect(new Set(ids.values()).size).toBe(2);
    expect(assignIds([...pair].reverse())).toEqual(ids);
  });

  it('avoid the test id even if a key hashes to it', () => {
    const ids = assignIds(['x'], (key) => (key === 'x' ? TEST_NOTIFICATION_ID : 7));
    expect(ids.get('x')).toBe(7);
  });
});

describe('an event without a time', () => {
  it('counts as 9 in the morning, and says "all day"', () => {
    const { reminders } = planReminders([makeItem('2027-01-08 00:00', { kind: 'event', title: 'Campus fest', allDay: true, offsets: [1440, 120] })], { now: dhaka('2027-01-01 12:00'), locale: 'en' });
    expect(reminders.map((r) => [r.fireAt, r.body])).toEqual([
      [new Date(dhaka('2027-01-07 09:00')).toISOString(), 'Tomorrow, all day, Room 402'],
      [new Date(dhaka('2027-01-08 07:00')).toISOString(), 'Today, all day, Room 402'],
    ]);
  });
});
