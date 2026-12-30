import { describe, expect, it, vi } from 'vitest';
import { createCapacitorPort, type CapacitorPortDeps } from '../src/native/capacitor-port';
import { createReminderService } from '../src/reminders/service';
import { FakePhone, dhaka, makeItem } from './fake-phone';

const NOW = '2027-01-01 12:00';

describe('on Android', () => {
  it('creates the channel first and sends everything a reminder needs', async () => {
    const phone = new FakePhone(NOW);
    await phone.startApp().sync([makeItem('2027-01-05 14:00', { offsets: [120] })], 'en');
    expect(phone.channels.get('reminders')).toMatchObject({ name: 'Reminders', importance: 4, visibility: 0, vibration: true });
    expect(phone.scheduleCalls).toEqual([
      {
        id: expect.any(Number),
        title: 'CSE 246 midterm',
        body: 'Starts today at 2:00 PM, Room 402',
        largeBody: 'Starts today at 2:00 PM, Room 402',
        channelId: 'reminders',
        smallIcon: 'ic_stat_event_radar',
        iconColor: '#654BFE',
        isExactNotification: true,
        schedule: { at: new Date(dhaka('2027-01-05 12:00')), allowWhileIdle: true },
        extra: {
          itemId: 'exam-1',
          offset: 120,
          startsAt: '2027-01-05T08:00:00.000Z',
          fireAt: '2027-01-05T06:00:00.000Z',
        },
      },
    ]);
  });

  it('tries the channel again if creating it failed', async () => {
    const phone = new FakePhone(NOW);
    const deps = phone.deps();
    vi.spyOn(deps.notifications, 'createChannel').mockRejectedValueOnce(new Error('No channel'));
    const service = createReminderService(createCapacitorPort(deps), () => phone.now);
    const items = [makeItem('2027-01-05 14:00', { offsets: [120] })];
    await expect(service.sync(items, 'en')).rejects.toThrow('No channel');
    expect(await service.sync(items, 'en')).toHaveLength(1);
  });

  it('never sends an empty cancel, which Android rejects', async () => {
    const phone = new FakePhone(NOW);
    await createCapacitorPort(phone.deps()).cancel([]);
    expect(phone.cancelCalls).toEqual([]);
  });

  it('passes on permission errors instead of guessing', async () => {
    const phone = new FakePhone(NOW);
    const deps = phone.deps();
    vi.spyOn(deps.notifications, 'checkPermissions').mockRejectedValue(new Error('Bridge broke'));
    await expect(createCapacitorPort(deps).status()).rejects.toThrow('Bridge broke');
  });
});

describe('in a browser', () => {
  /** The plugin's browser version throws for these. */
  function browser(phone: FakePhone) {
    const deps = phone.deps('web');
    const missing = () => Promise.reject(new Error('Not implemented on web.'));
    for (const name of ['createChannel', 'listChannels', 'checkExactNotificationSetting', 'changeExactNotificationSetting'] as const) {
      vi.spyOn(deps.notifications, name).mockImplementation(missing);
    }
    return deps;
  }

  it('works without channels or exact alarms', async () => {
    const phone = new FakePhone(NOW);
    const service = createReminderService(createCapacitorPort(browser(phone)), () => phone.now);
    expect(await service.status()).toEqual({ notifications: 'granted', exactAlarms: false });
    expect(await service.openExactAlarmSettings()).toEqual({ notifications: 'granted', exactAlarms: false });
    expect(await service.sync([makeItem('2027-01-05 14:00')], 'en')).toHaveLength(2);
    await service.sendTest('bn');
  });

  it('says denied when the browser has no notifications', async () => {
    const phone = new FakePhone(NOW);
    const deps = browser(phone);
    const unavailable = () => Promise.reject(new Error('Notifications not supported in this browser.'));
    vi.spyOn(deps.notifications, 'checkPermissions').mockImplementation(unavailable);
    vi.spyOn(deps.notifications, 'requestPermissions').mockImplementation(unavailable);
    const service = createReminderService(createCapacitorPort(deps), () => phone.now);
    expect(await service.requestPermission()).toEqual({ notifications: 'denied', exactAlarms: false });
    expect(await service.sync([makeItem('2027-01-05 14:00')], 'en')).toEqual([]);
  });

  it('loads the plugin once, even when the app subscribes and syncs at the same moment', async () => {
    const phone = new FakePhone(NOW);
    const real = browser(phone).notifications as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    let loads = 0;
    let loaded = false;
    // Capacitor loads the browser plugin like this, with nothing to stop a second load.
    const notifications = new Proxy(real, {
      get: (target, name: string) => async (...args: unknown[]) => {
        if (!loaded) {
          loads++;
          await Promise.resolve();
          loaded = true;
        }
        return target[name]!(...args);
      },
    });
    const deps = { ...phone.deps('web'), notifications } as unknown as CapacitorPortDeps;
    const service = createReminderService(createCapacitorPort(deps), () => phone.now);
    service.onOpen(() => undefined);
    await Promise.all([service.status(), service.sync([], 'en')]);
    expect(loads).toBe(1);
  });

  it('can be created with the real plugin and no phone', () => {
    expect(createReminderService()).toBe(createReminderService());
  });
});
