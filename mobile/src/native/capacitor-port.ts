import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
  type LocalNotificationsPlugin,
} from '@capacitor/local-notifications';
import { Preferences, type PreferencesPlugin } from '@capacitor/preferences';
import type { ReminderPort, ReminderTag } from '../reminders/port';
import type { PermissionState } from '../types';

/** Never change the id: Android would show a second "Reminders" entry in settings. */
export const REMINDER_CHANNEL_ID = 'reminders';
const SMALL_ICON = 'ic_stat_event_radar';
const COLOUR = '#654BFE';

const IMPORTANCE_NONE = 0;
const IMPORTANCE_HIGH = 4;
const VISIBILITY_PRIVATE = 0;

type Notifications = Pick<
  LocalNotificationsPlugin,
  | 'checkPermissions'
  | 'requestPermissions'
  | 'checkExactNotificationSetting'
  | 'changeExactNotificationSetting'
  | 'createChannel'
  | 'listChannels'
  | 'getAll'
  | 'cancel'
  | 'removeDeliveredNotificationsById'
  | 'schedule'
  | 'addListener'
>;

export interface CapacitorPortDeps {
  notifications: Notifications;
  preferences: Pick<PreferencesPlugin, 'get' | 'set'>;
  platform: string;
}

/** What the comments say about Android comes from the source of @capacitor/local-notifications 9.0.1. */
export function createCapacitorPort(
  { notifications, preferences, platform }: CapacitorPortDeps = {
    notifications: LocalNotifications,
    preferences: Preferences,
    platform: Capacitor.getPlatform(),
  },
): ReminderPort {
  const android = platform === 'android';
  let channel: Promise<void> | undefined;
  let browserReady: Promise<unknown> | undefined;

  /**
   * In a browser, Capacitor loads the plugin on first use, and two first calls at
   * once load it twice. Taps then go to one copy and reminders to the other. So
   * the calls that can come first wait here for a single load.
   */
  async function ready(): Promise<void> {
    if (!android) await (browserReady ??= notifications.getAll());
  }

  /** Android drops notifications whose channel does not exist. */
  function ensureChannel(): Promise<void> {
    channel ??= notifications
      .createChannel({
        id: REMINDER_CHANNEL_ID,
        name: 'Reminders',
        description: 'Your exams, quizzes, deadlines and events',
        importance: IMPORTANCE_HIGH,
        visibility: VISIBILITY_PRIVATE,
        vibration: true,
        lights: true,
        lightColor: COLOUR,
      })
      .catch((problem) => {
        channel = undefined;
        throw problem;
      });
    return channel;
  }

  async function permission(): Promise<PermissionState> {
    let display;
    try {
      ({ display } = await notifications.checkPermissions());
    } catch (problem) {
      // Some browsers have no notifications at all, and the plugin throws there.
      if (!android) return 'denied';
      throw problem;
    }
    if (display === 'prompt-with-rationale') return 'prompt';
    if (display !== 'granted' || !android) return display;
    // Someone can allow the app but switch off the "Reminders" channel.
    const { channels } = await notifications.listChannels();
    const reminders = channels.find(({ id }) => id === REMINDER_CHANNEL_ID);
    return reminders?.importance === IMPORTANCE_NONE ? 'denied' : 'granted';
  }

  return {
    async status() {
      await ready();
      const exact = android && (await notifications.checkExactNotificationSetting()).exact_alarm === 'granted';
      return { notifications: await permission(), exactAlarms: exact };
    },

    async requestPermission() {
      await ready();
      try {
        await notifications.requestPermissions();
      } catch (problem) {
        if (android) throw problem;
      }
    },

    async openExactAlarmSettings() {
      if (android) await notifications.changeExactNotificationSetting();
    },

    async list() {
      // This includes reminders that already rang, until they are dismissed. Their
      // time is read from the tag, because Android returns schedule.at as
      // Java date text that JavaScript cannot rely on parsing.
      const { notifications: all } = await notifications.getAll();
      return all.flatMap(({ id, title, body, isExactNotification, extra }) =>
        isReminderTag(extra) ? [{ id, title, body, exact: isExactNotification !== false, tag: extra }] : [],
      );
    },

    async cancel(ids) {
      if (ids.length === 0) return; // Android rejects an empty list.
      await notifications.cancel({ notifications: ids.map((id) => ({ id })) });
      await notifications.removeDeliveredNotificationsById({ ids });
    },

    async schedule({ id, title, body, fireAt, exact, tag }) {
      // Android replaces a notification with the same id. The browser version adds a second one.
      if (android) await ensureChannel();
      else await notifications.cancel({ notifications: [{ id }] });

      const notification: LocalNotificationSchema = {
        id,
        title,
        body,
        largeBody: body, // Lets a long place name expand instead of being cut off.
        channelId: REMINDER_CHANNEL_ID,
        smallIcon: SMALL_ICON,
        iconColor: COLOUR,
        // allowWhileIdle lets it ring while the phone is in Doze.
        schedule: { at: new Date(fireAt), allowWhileIdle: true },
        // The default is true, and then Android opens a settings screen by itself
        // whenever exact alarms are not allowed.
        isExactNotification: exact,
        extra: tag,
      };
      // One per call: Android saves its records only after a whole call succeeds.
      await notifications.schedule({ notifications: [notification] });
    },

    async onTap(listener) {
      await ready();
      await notifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        const tag: unknown = notification?.extra;
        if (isReminderTag(tag)) listener(notification.id, tag);
      });
    },

    async read(key) {
      return (await preferences.get({ key })).value;
    },

    async write(key, value) {
      await preferences.set({ key, value });
    },
  };
}

function isReminderTag(value: unknown): value is ReminderTag {
  if (typeof value !== 'object' || value === null) return false;
  const tag = value as Partial<ReminderTag>;
  return typeof tag.itemId === 'string' && typeof tag.fireAt === 'string' && typeof tag.startsAt === 'string';
}
