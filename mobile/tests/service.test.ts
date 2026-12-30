import { describe, expect, it, vi } from 'vitest';
import { TEST_NOTIFICATION_ID } from '../src/reminders/ids';
import { MAX_SCHEDULED, NotificationsNotAllowedError, ReminderSyncError } from '../src/reminders/service';
import type { PlannerItem } from '../src/types';
import { FakePhone, dhaka, makeItem } from './fake-phone';

const MINUTE = 60_000;
const NOW = '2027-01-01 12:00';

function rangAt(phone: FakePhone) {
  return phone.rings.map(({ at }) => new Date(at + 360 * MINUTE).toISOString().slice(0, 16).replace('T', ' '));
}

describe('sync', () => {
  it('sets the reminders and returns them', async () => {
    const phone = new FakePhone(NOW);
    const result = await phone.startApp().sync([makeItem('2027-01-05 14:00')], 'en');
    expect(result).toEqual([
      { notificationId: expect.any(Number), itemId: 'exam-1', offset: 1440, fireAt: '2027-01-04T08:00:00.000Z', movedForQuietHours: false },
      { notificationId: expect.any(Number), itemId: 'exam-1', offset: 120, fireAt: '2027-01-05T06:00:00.000Z', movedForQuietHours: false },
    ]);
    expect([...phone.alarms.keys()].sort()).toEqual(result.map(({ notificationId }) => notificationId).sort());
  });

  it('does nothing the second time', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const first = await service.sync([makeItem('2027-01-05 14:00')], 'en');
    const second = await service.sync([makeItem('2027-01-05 14:00')], 'en');
    expect(second).toEqual(first);
    expect(phone.scheduleCalls).toHaveLength(2);
    expect(phone.cancelCalls).toHaveLength(0);
  });

  it('creates no duplicates when called twice at once', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = [makeItem('2027-01-05 14:00')];
    await Promise.all([service.sync(items, 'en'), service.sync(items, 'en'), service.sync(items, 'en')]);
    expect(phone.scheduleCalls).toHaveLength(2);
    phone.advanceTo('2027-01-06 12:00');
    expect(phone.rings).toHaveLength(2);
  });

  it('ends with the latest items when calls overlap', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await Promise.all([
      service.sync([makeItem('2027-01-05 14:00')], 'en'),
      service.sync([makeItem('2027-01-07 14:00')], 'en'),
      service.sync([], 'en'),
    ]);
    expect(phone.alarms.size).toBe(0);
    expect(phone.records.size).toBe(0);
  });

  it('recalculates when the time is edited, with nothing left at the old time', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    await service.sync([makeItem('2027-01-08 16:00')], 'en');
    phone.advanceTo('2027-01-10 12:00');
    expect(rangAt(phone)).toEqual(['2027-01-07 16:00', '2027-01-08 14:00']);
  });

  it('updates the text when the title, place or language changes', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    await service.sync([makeItem('2027-01-05 14:00', { title: 'CSE 246 final', place: 'Room 101' })], 'bn');
    phone.advanceTo('2027-01-04 14:00');
    expect(phone.rings).toHaveLength(1);
    expect(phone.rings[0]).toMatchObject({ title: 'CSE 246 final', body: 'আগামীকাল দুপুর ২টায় শুরু, Room 101' });
  });

  it.each<[string, PlannerItem[]]>([
    ['deleted', []],
    ['cancelled', [makeItem('2027-01-05 14:00', { cancelled: true })]],
    ['without reminders', [makeItem('2027-01-05 14:00', { offsets: [] })]],
  ])('drops reminders once an item is %s', async (_name, items) => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    expect(await service.sync(items, 'en')).toEqual([]);
    phone.advanceTo('2027-01-06 12:00');
    expect(phone.rings).toEqual([]);
    expect(phone.records.size).toBe(0);
  });

  it('leaves a delivered notification alone, and clears it if the item is deleted', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = [makeItem('2027-01-05 14:00')];
    await service.sync(items, 'en');
    phone.advanceTo('2027-01-04 15:00');
    expect(phone.shade.size).toBe(1);
    await service.sync(items, 'en');
    expect(phone.shade.size).toBe(1);
    expect(phone.cancelCalls).toEqual([]);
    await service.sync([], 'en');
    expect(phone.shade.size).toBe(0);
    const cancels = phone.cancelCalls.length;
    await service.sync([], 'en');
    expect(phone.cancelCalls).toHaveLength(cancels);
  });

  it('stops an alarm Android is delivering late if the item was deleted meanwhile', async () => {
    const phone = new FakePhone(NOW);
    phone.exactAllowed = false;
    phone.inexactDelay = 40 * MINUTE;
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00', { offsets: [120] })], 'en');
    phone.advanceTo('2027-01-05 12:10');
    await service.sync([], 'en');
    phone.advanceTo('2027-01-05 15:00');
    expect(phone.rings).toEqual([]);
  });

  it('does not schedule something whose time passes while it is working', async () => {
    const phone = new FakePhone('2027-01-05 11:59');
    phone.beforeSchedule = () => phone.advanceTo(phone.now + 2 * MINUTE);
    const items = ['a', 'b'].map((id) => makeItem('2027-01-05 14:00', { id, offsets: [120, 60] }));
    const service = phone.startApp();
    await service.sync(items, 'en');
    const late = phone.scheduleCalls.slice(1).filter(({ schedule }) => schedule!.at!.getTime() <= dhaka('2027-01-05 12:00'));
    expect(late).toEqual([]);
  });

  it('keeps the soonest reminders when there are too many, and refills later', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const start = dhaka('2027-02-01 08:00');
    const items = Array.from({ length: 700 }, (_, i) =>
      makeItem(NOW, { id: `item-${i}`, startsAt: new Date(start + i * 1440 * MINUTE).toISOString(), offsets: [0] }),
    ).reverse();
    const first = await service.sync(items, 'en');
    expect(first).toHaveLength(MAX_SCHEDULED);
    expect(phone.alarms.size).toBe(MAX_SCHEDULED);
    expect(first[0]?.itemId).toBe('item-0');
    expect(first.at(-1)?.itemId).toBe(`item-${MAX_SCHEDULED - 1}`);

    phone.advanceTo(start + 9 * 1440 * MINUTE);
    const second = await service.sync(items, 'en');
    expect(second.at(-1)?.itemId).toBe(`item-${MAX_SCHEDULED + 9}`);
    expect(phone.alarms.size).toBe(MAX_SCHEDULED);
    expect(phone.scheduleCalls).toHaveLength(MAX_SCHEDULED + 10);
  });

  it('makes room for a sooner reminder without passing the limit', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = Array.from({ length: MAX_SCHEDULED }, (_, i) =>
      makeItem(NOW, { id: `item-${i}`, startsAt: new Date(dhaka('2027-02-01 08:00') + i * 1440 * MINUTE).toISOString(), offsets: [0] }),
    );
    await service.sync(items, 'en');
    let most = 0;
    phone.beforeSchedule = () => (most = Math.max(most, phone.alarms.size + 1));
    const result = await service.sync([...items, makeItem('2027-01-02 14:00', { id: 'soon', offsets: [0] })], 'en');
    expect(result[0]?.itemId).toBe('soon');
    expect(most).toBe(MAX_SCHEDULED);
  });
});

describe('when something fails', () => {
  it('sets what it can, tells the caller, and the next sync repairs the rest', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = ['a', 'b', 'c'].map((id) => makeItem('2027-01-05 14:00', { id, offsets: [120] }));
    phone.failSchedule = ({ extra }) => (extra.itemId === 'b' ? new Error('No room') : undefined);

    const problem = await service.sync(items, 'en').catch((error: unknown) => error);
    expect(problem).toBeInstanceOf(ReminderSyncError);
    expect((problem as ReminderSyncError).message).toContain('No room');
    expect((problem as ReminderSyncError).scheduled.map(({ itemId }) => itemId).sort()).toEqual(['a', 'c']);
    expect(phone.alarms.size).toBe(2);

    phone.failSchedule = () => undefined;
    expect(await service.sync(items, 'en')).toHaveLength(3);
    phone.advanceTo('2027-01-06 12:00');
    expect(phone.rings.map(({ tag }) => tag.itemId).sort()).toEqual(['a', 'b', 'c']);
  });

  it('repairs an alarm that was lost while being replaced', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = [makeItem('2027-01-05 14:00', { offsets: [120] })];
    await service.sync(items, 'en');
    // Android stops the old alarm first, so a failure here leaves a record with no alarm.
    phone.failSchedule = () => new Error('Failed');
    await expect(service.sync([makeItem('2027-01-05 14:00', { offsets: [120], title: 'New' })], 'en')).rejects.toThrow('Failed');
    expect(phone.alarms.size).toBe(0);
    phone.failSchedule = () => undefined;
    await service.sync(items, 'en');
    expect(phone.alarms.size).toBe(1);
  });

  it('keeps working after a failed call, and passes on a failure to read the phone', async () => {
    const phone = new FakePhone(NOW);
    const deps = phone.deps();
    const { createCapacitorPort } = await import('../src/native/capacitor-port');
    const { createReminderService } = await import('../src/reminders/service');
    const service = createReminderService(createCapacitorPort(deps), () => phone.now);
    const spy = vi.spyOn(deps.notifications, 'getAll').mockRejectedValueOnce(new Error('Bridge broke'));
    await expect(service.sync([makeItem('2027-01-05 14:00')], 'en')).rejects.toThrow('Bridge broke');
    expect(await service.sync([makeItem('2027-01-05 14:00')], 'en')).toHaveLength(2);
    spy.mockRestore();
  });

  it('still sets the other reminders when one item has an unreadable time', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const items = [{ ...makeItem(NOW, { id: 'bad' }), startsAt: '' }, makeItem('2027-01-05 14:00')];
    await expect(service.sync(items, 'en')).rejects.toThrow('Item bad has a start time that cannot be read');
    expect(phone.alarms.size).toBe(2);
    await service.sync(items, 'en').catch(() => undefined);
    expect(phone.scheduleCalls).toHaveLength(2);
  });

  it('ignores damaged storage', async () => {
    const phone = new FakePhone(NOW);
    phone.storage.set('reminders.sent', '{oops');
    expect(await phone.startApp().sync([makeItem('2027-01-05 14:00')], 'en')).toHaveLength(2);
  });

  it.each(['a force stop', 'an exact alarm permission that was taken away'])('sets every alarm again after %s', async (cause) => {
    const phone = new FakePhone(NOW);
    const items = [makeItem('2027-01-05 14:00')];
    await phone.startApp().sync(items, 'en');
    phone.loseAlarms();
    if (cause.includes('permission')) phone.exactAllowed = false;
    expect(phone.records.size).toBe(2);
    await phone.startApp().sync(items, 'en');
    expect(phone.alarms.size).toBe(2);
  });
});

describe('permissions', () => {
  it.each(['prompt', 'prompt-with-rationale', 'denied'] as const)('sync never prompts while permission is %s', async (permission) => {
    const phone = new FakePhone(NOW);
    phone.permission = permission;
    const service = phone.startApp();
    expect(await service.sync([makeItem('2027-01-05 14:00')], 'en')).toEqual([]);
    expect(phone.scheduleCalls).toEqual([]);
    expect(phone.permissionPrompts).toBe(0);
    expect(phone.settingsOpened).toBe(0);
    expect((await service.status()).notifications).toBe(permission === 'denied' ? 'denied' : 'prompt');
  });

  it('asks only from requestPermission, and the next sync sets the reminders', async () => {
    const phone = new FakePhone(NOW);
    phone.permission = 'prompt';
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    expect(await service.requestPermission()).toEqual({ notifications: 'granted', exactAlarms: true });
    expect(phone.permissionPrompts).toBe(1);
    expect(await service.sync([makeItem('2027-01-05 14:00')], 'en')).toHaveLength(2);
  });

  it('still removes reminders for deleted items when notifications are switched off', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    phone.permission = 'denied';
    await service.sync([], 'en');
    expect(phone.alarms.size).toBe(0);
  });

  it('works without exact alarms, never opens settings by itself, and upgrades once allowed', async () => {
    const phone = new FakePhone(NOW);
    phone.exactAllowed = false;
    const service = phone.startApp();
    const items = [makeItem('2027-01-05 14:00')];
    expect(await service.sync(items, 'en')).toHaveLength(2);
    await service.sendTest('en');
    expect(phone.settingsOpened).toBe(0);
    expect(phone.scheduleCalls.every(({ isExactNotification }) => isExactNotification === false)).toBe(true);

    phone.exactAllowed = true;
    expect(await service.openExactAlarmSettings()).toEqual({ notifications: 'granted', exactAlarms: true });
    expect(phone.settingsOpened).toBe(1);
    await service.sync(items, 'en');
    expect(phone.scheduleCalls.slice(-2).every(({ isExactNotification }) => isExactNotification === true)).toBe(true);
  });

  it('says denied when only the Reminders channel is switched off', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sync([makeItem('2027-01-05 14:00')], 'en');
    phone.channels.get('reminders').importance = 0;
    expect((await service.status()).notifications).toBe('denied');
  });
});

describe('the test notification', () => {
  it('arrives a few seconds later and survives a sync', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    await service.sendTest('en');
    await service.sync([], 'en');
    phone.advanceTo(phone.now + 10_000);
    expect(phone.rings).toMatchObject([{ id: TEST_NOTIFICATION_ID, title: 'Reminders are working' }]);
    expect(phone.rings[0]!.at - dhaka(NOW)).toBe(5_000);
  });

  it('fails clearly, without a prompt, when notifications are not allowed', async () => {
    const phone = new FakePhone(NOW);
    phone.permission = 'prompt';
    await expect(phone.startApp().sendTest('en')).rejects.toBeInstanceOf(NotificationsNotAllowedError);
    expect(phone.permissionPrompts).toBe(0);
  });
});

describe('each reminder rings exactly once', () => {
  it('for a moved reminder, however often the app is opened that night', async () => {
    const phone = new FakePhone(NOW);
    const items = [makeItem('2027-01-05 07:30', { offsets: [120, 60] })];
    await phone.startApp().sync(items, 'en');
    for (const time of ['2027-01-04 22:44', '2027-01-04 22:45', '2027-01-04 22:46', '2027-01-04 23:30', '2027-01-05 05:00']) {
      phone.advanceTo(time);
      // The person clears it, so the phone keeps no trace of it.
      [...phone.shade].forEach((id) => phone.dismiss(id));
      const service = phone.startApp();
      await service.sync(items, 'en');
      await service.sync([{ ...items[0]!, title: 'Renamed', note: 'Bring a calculator' }], 'bn');
      await service.sync(items, 'en');
    }
    phone.advanceTo('2027-01-06 12:00');
    expect(rangAt(phone)).toEqual(['2027-01-04 22:45']);
  });

  it('for a date saved after 10:45 PM, at the original time', async () => {
    const phone = new FakePhone('2027-01-04 22:50');
    const items = [makeItem('2027-01-05 07:30', { offsets: [120] })];
    for (const time of ['2027-01-04 22:50', '2027-01-04 23:30', '2027-01-05 05:29', '2027-01-05 05:31', '2027-01-05 07:00']) {
      phone.advanceTo(time);
      await phone.startApp().sync(items, 'en');
    }
    phone.advanceTo('2027-01-06 12:00');
    expect(rangAt(phone)).toEqual(['2027-01-05 05:30']);
  });

  it('for a time moved away and back again after 10:45 PM', async () => {
    const phone = new FakePhone(NOW);
    const service = phone.startApp();
    const original = [makeItem('2027-01-05 07:30', { offsets: [120] })];
    await service.sync(original, 'en');
    phone.advanceTo('2027-01-04 21:00');
    await service.sync([makeItem('2027-01-09 14:00', { offsets: [120] })], 'en');
    phone.advanceTo('2027-01-04 22:50');
    await service.sync(original, 'en');
    phone.advanceTo('2027-01-06 12:00');
    // 10:45 PM never rang for this time, so the person is still owed one.
    expect(rangAt(phone)).toEqual(['2027-01-05 05:30']);
  });

  it('while an alarm is about to ring as the app opens', async () => {
    const phone = new FakePhone(NOW);
    const items = [makeItem('2027-01-05 14:00', { offsets: [120] })];
    await phone.startApp().sync(items, 'en');
    phone.advanceTo(dhaka('2027-01-05 12:00') - 5);
    phone.beforeSchedule = () => phone.advanceTo(phone.now + 50);
    await phone.startApp().sync([{ ...items[0]!, title: 'Renamed' }], 'en');
    phone.advanceTo('2027-01-06 12:00');
    expect(phone.rings).toHaveLength(1);
  });

  it('for hundreds of random reminders, with the app opened and restarted at random', { timeout: 30_000 }, async () => {
    const random = seeded(20270101);
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    const from = dhaka('2027-01-01 00:00');
    const items = Array.from({ length: 80 }, (_, i) =>
      makeItem(NOW, {
        id: `item-${i}`,
        startsAt: new Date(from + Math.floor(random() * 20 * 288) * 5 * MINUTE).toISOString(),
        offsets: [0, 15, 60, 120, 180, 480, 525, 1440, 2880].filter(() => random() < 0.4),
      }),
    );
    const phone = new FakePhone('2027-01-01 00:00');
    let service = phone.startApp();
    await service.sync(items, 'en');
    while (phone.now < from + 21 * 1440 * MINUTE) {
      phone.advanceTo(phone.now + Math.ceil(random() * 300) * MINUTE);
      if (random() < 0.3) [...phone.shade].forEach((id) => phone.dismiss(id));
      if (random() < 0.3) service = phone.startApp();
      await service.sync(items, pick(['en', 'bn'] as const));
    }

    const expected = items.flatMap((item) => expectedMinutes(item, from).map((minute) => `${item.id} ${minute}`));
    const actual = phone.rings.map(({ at, tag }) => `${tag.itemId} ${at / MINUTE}`);
    expect(expected.length).toBeGreaterThan(200);
    expect(actual.sort()).toEqual(expected.sort());
  });
});

describe('opening a reminder', () => {
  async function ringOne(phone: FakePhone) {
    await phone.startApp().sync([makeItem('2027-01-05 14:00', { offsets: [120] })], 'en');
    phone.advanceTo('2027-01-05 12:00');
    return phone.rings[0]!;
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('reports the item while the app is open, until unsubscribed', async () => {
    const phone = new FakePhone(NOW);
    const ring = await ringOne(phone);
    const opened: string[] = [];
    const stop = phone.startApp().onOpen((id) => opened.push(id));
    await settle();
    phone.tap(ring);
    await settle();
    stop();
    phone.tap({ ...ring, tag: { ...ring.tag, fireAt: 'later' } });
    await settle();
    expect(opened).toEqual(['exam-1']);
  });

  it('reports a tap that opened a closed app, even if nothing listens yet', async () => {
    const phone = new FakePhone(NOW);
    const ring = await ringOne(phone);
    const service = phone.startApp();
    phone.tap(ring);
    const opened: string[] = [];
    // React runs effects twice in development: subscribe, unsubscribe, subscribe.
    service.onOpen((id) => opened.push(`first ${id}`))();
    await settle();
    service.onOpen((id) => opened.push(id));
    await settle();
    expect(opened).toEqual(['exam-1']);
  });

  it('ignores the old tap Android replays when it reopens the app from recent apps', async () => {
    const phone = new FakePhone(NOW);
    const ring = await ringOne(phone);
    const opened: string[] = [];
    for (let i = 0; i < 2; i++) {
      const service = phone.startApp();
      phone.tap(ring);
      service.onOpen((id) => opened.push(id));
      await settle();
    }
    expect(opened).toEqual(['exam-1']);
  });

  it('ignores taps on the test notification and taps without details', async () => {
    const phone = new FakePhone(NOW);
    const opened: string[] = [];
    phone.startApp().onOpen((id) => opened.push(id));
    await settle();
    phone.tap({ id: TEST_NOTIFICATION_ID } as any);
    phone.tap({ id: 1 } as any, null);
    await settle();
    expect(opened).toEqual([]);
  });
});

const DHAKA_HOUR = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Dhaka' });

/** A separate, plainer statement of the rules, to check the real code against. */
function expectedMinutes(item: PlannerItem, from: number): number[] {
  const startsAt = Date.parse(item.startsAt);
  const hourInDhaka = (at: number) => Number(DHAKA_HOUR.format(at));
  const isQuiet = (at: number) => hourInDhaka(at) >= 23 || hourInDhaka(at) < 7;
  const minutes = item.offsets.flatMap((offset) => {
    const due = startsAt - offset * MINUTE;
    if (due <= from) return [];
    if (!isQuiet(due)) return [due / MINUTE];
    let sameNight = true;
    for (let at = due; sameNight && at <= startsAt; at += MINUTE) sameNight = isQuiet(at);
    if (sameNight) return [due / MINUTE];
    let earlier = due;
    while (isQuiet(earlier - MINUTE)) earlier -= MINUTE;
    earlier -= 15 * MINUTE;
    return [(earlier > from ? earlier : due) / MINUTE];
  });
  return [...new Set(minutes)];
}

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
