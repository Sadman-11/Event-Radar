import type { LocalNotificationSchema } from '@capacitor/local-notifications';
import { createCapacitorPort, type CapacitorPortDeps } from '../src/native/capacitor-port';
import type { ReminderTag } from '../src/reminders/port';
import { createReminderService } from '../src/reminders/service';
import type { PlannerItem } from '../src/types';

/** A moment written as Dhaka wall-clock time. */
export function dhaka(text: string): number {
  return Date.parse(`${text.replace(' ', 'T')}:00+06:00`);
}

export function makeItem(startsAt: string, overrides: Partial<PlannerItem> = {}): PlannerItem {
  const saved = new Date(dhaka('2027-01-01 12:00')).toISOString();
  return {
    id: 'exam-1',
    kind: 'exam',
    title: 'CSE 246 midterm',
    startsAt: new Date(dhaka(startsAt)).toISOString(),
    place: 'Room 402',
    offsets: [1440, 120],
    createdAt: saved,
    updatedAt: saved,
    ...overrides,
  };
}

export interface Ring {
  at: number;
  id: number;
  title: string;
  body: string;
  tag: ReminderTag;
}

type Permission = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale';

/**
 * Behaves like the Android side of @capacitor/local-notifications 9.0.1, as read
 * from its Kotlin source, including the parts that are easy to get wrong.
 */
export class FakePhone {
  now: number;
  permission: Permission = 'granted';
  exactAllowed = true;
  /** How late Android delivers an inexact alarm. */
  inexactDelay = 0;

  /** Alarms Android will ring. A reboot or force stop clears them. */
  alarms = new Map<number, { at: number; notification: LocalNotificationSchema }>();
  /** What the plugin saved. It stays after ringing until dismissed or opened. */
  records = new Map<number, LocalNotificationSchema>();
  shade = new Set<number>();
  channels = new Map<string, any>();
  storage = new Map<string, string>();

  rings: Ring[] = [];
  scheduleCalls: LocalNotificationSchema[] = [];
  cancelCalls: number[][] = [];
  permissionPrompts = 0;
  settingsOpened = 0;
  /** Return an error to make a schedule call fail. */
  failSchedule: (notification: LocalNotificationSchema) => Error | undefined = () => undefined;
  /** Runs while a schedule call is on its way to Android. */
  beforeSchedule: () => void = () => undefined;

  private listeners: Array<(action: any) => void> = [];
  private retained: any[] = [];

  constructor(now: string) {
    this.now = dhaka(now);
  }

  /** What a fresh start of the app gives you. */
  startApp() {
    this.listeners = [];
    return createReminderService(createCapacitorPort(this.deps()), () => this.now);
  }

  deps(platform = 'android'): CapacitorPortDeps {
    return {
      platform,
      preferences: {
        get: async ({ key }) => ({ value: this.storage.get(key) ?? null }),
        set: async ({ key, value }) => void this.storage.set(key, value),
      },
      notifications: this.plugin as unknown as CapacitorPortDeps['notifications'],
    };
  }

  /** Moves the clock, ringing every alarm on the way. */
  advanceTo(time: string | number) {
    const target = typeof time === 'number' ? time : dhaka(time);
    for (;;) {
      const next = [...this.alarms].sort(([, a], [, b]) => a.at - b.at)[0];
      if (!next || next[1].at > target) break;
      const [id, { at, notification }] = next;
      this.alarms.delete(id);
      this.now = Math.max(this.now, at);
      this.show(notification);
    }
    this.now = target;
  }

  dismiss(id: number) {
    this.shade.delete(id);
    if (this.isOver(id)) this.records.delete(id);
  }

  /** Taps a notification, or replays an old tap the way Android can. */
  tap(ring: Ring, notification: unknown = { id: ring.id, title: ring.title, body: ring.body, extra: ring.tag }) {
    this.dismiss(ring.id);
    const action = { actionId: 'tap', notification };
    if (this.listeners.length === 0) this.retained.push(action);
    else this.listeners.forEach((listener) => listener(action));
  }

  /** Alarms are gone, but the plugin's records are not. */
  loseAlarms() {
    this.alarms.clear();
  }

  private isOver(id: number) {
    const at = this.records.get(id)?.schedule?.at;
    return !at || at.getTime() <= this.now;
  }

  private show(notification: LocalNotificationSchema) {
    if (this.permission !== 'granted') return;
    if (!this.channels.has(notification.channelId ?? '')) return;
    this.shade.add(notification.id);
    this.rings.push({
      at: this.now,
      id: notification.id,
      title: notification.title,
      body: notification.body,
      tag: notification.extra,
    });
  }

  private plugin = {
    checkPermissions: async () => ({ display: this.permission }),
    requestPermissions: async () => {
      if (this.permission !== 'granted') {
        this.permissionPrompts++;
        if (this.permission !== 'denied') this.permission = 'granted';
      }
      return { display: this.permission };
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: this.exactAllowed ? 'granted' : 'denied' }),
    changeExactNotificationSetting: async () => {
      this.settingsOpened++;
      return { exact_alarm: this.exactAllowed ? 'granted' : 'denied' };
    },
    createChannel: async (channel: any) =>
      void this.channels.set(channel.id, { ...channel, ...this.channels.get(channel.id) }),
    listChannels: async () => ({ channels: [...this.channels.values()] }),
    getAll: async () => ({
      notifications: [...this.records.values()].map(({ id, title, body, extra, isExactNotification }) => ({
        id,
        title,
        body,
        extra,
        isExactNotification,
        schedule: { at: 'Sat Jan 02 09:00:00 GMT+06:00 2027', repeats: false },
      })),
    }),
    cancel: async ({ notifications }: { notifications: Array<{ id: number }> }) => {
      if (notifications.length === 0) throw new Error('Must provide a notifications array as the notifications option.');
      this.cancelCalls.push(notifications.map(({ id }) => id));
      for (const { id } of notifications) {
        this.alarms.delete(id);
        // A reminder that already rang keeps its record.
        if (!this.isOver(id)) this.records.delete(id);
      }
    },
    removeDeliveredNotificationsById: async ({ ids }: { ids: number[] }) => {
      ids.forEach((id) => this.dismiss(id));
    },
    schedule: async ({ notifications }: { notifications: LocalNotificationSchema[] }) => {
      this.beforeSchedule();
      if (this.permission !== 'granted') this.permissionPrompts++;
      if (notifications.some((n) => n.isExactNotification !== false) && !this.exactAllowed) this.settingsOpened++;
      if (this.permission !== 'granted') throw new Error('Notifications are not enabled on this device.');
      for (const input of notifications) {
        const notification = { ...input, extra: input.extra && JSON.parse(JSON.stringify(input.extra)) };
        this.scheduleCalls.push(notification);
        this.shade.delete(notification.id);
        this.alarms.delete(notification.id);
        const failure = this.failSchedule(notification);
        if (failure) throw failure;
        const at = notification.schedule!.at!.getTime();
        if (at <= this.now) {
          this.show(notification);
        } else {
          if (this.alarms.size >= 500) throw new Error('App crashed: 500 alarms');
          const delay = notification.isExactNotification === false ? this.inexactDelay : 0;
          this.alarms.set(notification.id, { at: at + delay, notification });
        }
      }
      // Records are saved only once the whole call has worked.
      notifications.forEach((n) => this.records.set(n.id, JSON.parse(JSON.stringify(n), reviveAt)));
      return { notifications: notifications.map(({ id }) => ({ id })) };
    },
    addListener: async (_event: string, listener: (action: any) => void) => {
      this.listeners.push(listener);
      if (this.listeners.length === 1) this.retained.splice(0).forEach(listener);
      return { remove: async () => undefined };
    },
  };
}

function reviveAt(key: string, value: unknown) {
  return key === 'at' ? new Date(value as string) : value;
}
