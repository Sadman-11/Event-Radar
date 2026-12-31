import { createCapacitorPort } from '../native/capacitor-port';
import type { Locale, PlannedReminder, PlannerItem, ReminderService } from '../types';
import { MINUTE } from './dhaka';
import { TEST_NOTIFICATION_ID } from './ids';
import { minuteOf, planReminders, type PlannedNotification } from './plan';
import type { PhoneRecord, ReminderPort } from './port';
import { testText } from './text';

/**
 * Android allows an app 500 alarms and throws past that. Capacitor turns such an
 * exception into a crash, so stay well below it.
 */
export const MAX_SCHEDULED = 400;

/** An alarm this close to ringing is left alone, so it cannot ring twice. */
const HANDS_OFF = MINUTE;
const TEST_DELAY = 5_000;
const SENT_KEY = 'reminders.sent';
const OPENED_KEY = 'reminders.opened';
const OPENED_KEPT = 50;

/** Thrown by sendTest() when the person has not allowed notifications. */
export class NotificationsNotAllowedError extends Error {
  override name = 'NotificationsNotAllowedError';
  constructor() {
    super('Notifications are not allowed for this app.');
  }
}

/** Thrown by sync() after it has done everything it could. The next sync retries the rest. */
export class ReminderSyncError extends Error {
  override name = 'ReminderSyncError';
  constructor(
    readonly problems: readonly unknown[],
    /** Reminders that are on the phone despite the problems. */
    readonly scheduled: readonly PlannedReminder[],
  ) {
    super(`Some reminders could not be set (${problems.length}): ${problems.map(String).join('; ')}`, {
      cause: problems[0],
    });
  }
}

/** One entry per notification handed to the phone, kept until the item starts. */
interface SentEntry {
  itemId: string;
  startsAt: number;
  fireAt: number;
}

let shared: ReminderService | undefined;

/** Without arguments this always returns the same service for the real phone or browser. */
export function createReminderService(port?: ReminderPort, clock: () => number = Date.now): ReminderService {
  if (port) return buildService(port, clock);
  shared ??= buildService(createCapacitorPort(), clock);
  return shared;
}

function buildService(port: ReminderPort, clock: () => number): ReminderService {
  let queue: Promise<unknown> = Promise.resolve();
  // The phone's records can outlive its alarms: a force stop, or losing the exact
  // alarm permission, clears alarms only. So set every alarm again on the first
  // sync after the app starts, and after any sync that did not fully work.
  let setAllAgain = true;

  async function runSync(items: readonly PlannerItem[], locale: Locale): Promise<PlannedReminder[]> {
    const problems: unknown[] = [];
    const attempt = async (work: () => Promise<void>): Promise<boolean> => {
      try {
        await work();
        return true;
      } catch (problem) {
        problems.push(problem);
        return false;
      }
    };

    const status = await port.status();
    const allowed = status.notifications === 'granted';
    const records = await port.list();
    let sent: SentEntry[] = [];
    await attempt(async () => {
      sent = parseList<SentEntry>(await port.read(SENT_KEY));
    });
    const before = JSON.stringify(sent);
    sent = sent.concat(records.map(({ tag }) => sentEntry(tag)));
    const sentKeys = new Set(sent.map(sentKey));

    const now = clock();
    const plan = planReminders(items, {
      now,
      locale,
      limit: MAX_SCHEDULED,
      alreadySent: (itemId, startsAt, fireAt) => sentKeys.has(sentKey({ itemId, startsAt, fireAt })),
    });
    for (const itemId of plan.unreadable) problems.push(new Error(`Item ${itemId} has a start time that cannot be read.`));

    const wanted = new Set(plan.reminders.map((reminder) => reminder.notificationId));
    const extras = records.filter((record) => !wanted.has(record.id) && isExtra(record, items, now)).map(({ id }) => id);
    // Only alarms still ahead count towards the limit. Reminders that already rang
    // stay on record until they are dismissed.
    const waitingToRing = new Set(records.filter(({ tag }) => Date.parse(tag.fireAt) > now).map(({ id }) => id));
    // Cancel first, so the phone never holds more than the limit.
    if (extras.length && (await attempt(() => port.cancel(extras)))) extras.forEach((id) => waitingToRing.delete(id));

    const scheduled: PlannedNotification[] = [];
    if (allowed) {
      const byId = new Map(records.map((record) => [record.id, record]));
      for (const reminder of plan.reminders) {
        const id = reminder.notificationId;
        const record = byId.get(id);
        const fireAt = Date.parse(reminder.fireAt);
        const timeLeft = fireAt - clock();

        if (record && isSameAlarm(record, reminder)) {
          const unchanged =
            record.title === reminder.title && record.body === reminder.body && record.exact === status.exactAlarms;
          if (timeLeft < HANDS_OFF || (unchanged && !setAllAgain)) {
            scheduled.push(reminder);
            continue;
          }
        }
        if (timeLeft <= 0) continue;
        if (!waitingToRing.has(id) && waitingToRing.size >= MAX_SCHEDULED) {
          problems.push(new Error('The phone is holding too many reminders to add more.'));
          break;
        }

        const { itemId, offset, startsAt, title, body } = reminder;
        const tag = { itemId, offset, startsAt, fireAt: reminder.fireAt };
        const done = await attempt(() => port.schedule({ id, title, body, fireAt, exact: status.exactAlarms, tag }));
        if (done) {
          waitingToRing.add(id);
          scheduled.push(reminder);
        }
      }
    }

    // Remember what has rung, and what will. Without this, a reminder moved to
    // 10:45 PM would look unsent at 10:46 PM and ring again at its original time.
    const remembered = new Map(
      sent
        .filter((entry) => entry.fireAt <= now && entry.startsAt > now)
        .concat(scheduled.map(sentEntry))
        .map((entry) => [sentKey(entry), entry]),
    );
    const after = JSON.stringify([...remembered.values()]);
    if (after !== before) await attempt(() => port.write(SENT_KEY, after));

    setAllAgain = !allowed || problems.length > plan.unreadable.length;
    const result = scheduled.map(toPlannedReminder);
    if (problems.length) throw new ReminderSyncError(problems, result);
    return result;
  }

  const listeners = new Set<(itemId: string) => void>();
  let waiting: string[] = [];
  let listening = false;
  let taps: Promise<void> = Promise.resolve();

  function deliver(itemId: string): void {
    if (listeners.size === 0) waiting.push(itemId);
    else listeners.forEach((listener) => listener(itemId));
  }

  /**
   * When Android closes the app in the background and the person returns to it
   * from the recent apps screen, it replays the tap that first opened the app.
   * Each notification can really be tapped once, so a repeat is ignored.
   */
  async function handleTap(id: number, itemId: string, fireAt: string): Promise<void> {
    const key = `${id}@${fireAt}`;
    try {
      const opened = parseList<string>(await port.read(OPENED_KEY));
      if (opened.includes(key)) return;
      await port.write(OPENED_KEY, JSON.stringify([...opened, key].slice(-OPENED_KEPT)));
    } catch (problem) {
      console.error('Could not remember which reminder was opened', problem);
    }
    deliver(itemId);
  }

  function listenForTaps(): void {
    if (listening) return;
    listening = true;
    port
      .onTap((id, tag) => {
        taps = taps.then(() => handleTap(id, tag.itemId, tag.fireAt)).catch((problem) => console.error(problem));
      })
      .catch((problem) => {
        listening = false;
        console.error('Could not listen for opened reminders', problem);
      });
  }

  return {
    status: () => port.status(),

    async requestPermission() {
      await port.requestPermission();
      return port.status();
    },

    async openExactAlarmSettings() {
      await port.openExactAlarmSettings();
      return port.status();
    },

    sync(items, locale) {
      const result = queue.then(() => runSync(items, locale));
      queue = result.catch(() => undefined);
      return result;
    },

    async sendTest(locale) {
      const status = await port.status();
      if (status.notifications !== 'granted') throw new NotificationsNotAllowedError();
      await port.schedule({
        id: TEST_NOTIFICATION_ID,
        ...testText(locale),
        fireAt: clock() + TEST_DELAY,
        exact: status.exactAlarms,
      });
    },

    onOpen(listener) {
      // Wrapped, so subscribing the same function twice gives two subscriptions.
      const entry = (itemId: string) => listener(itemId);
      listeners.add(entry);
      listenForTaps();
      const missed = waiting;
      waiting = [];
      missed.forEach(entry);
      return () => {
        listeners.delete(entry);
      };
    },
  };
}

/**
 * A record nobody planned. If its time is still ahead it should not exist. If its
 * time has passed it may be showing right now, or be an alarm Android is
 * delivering late, so it only goes when the item it speaks about has changed.
 */
function isExtra(record: PhoneRecord, items: readonly PlannerItem[], now: number): boolean {
  if (Date.parse(record.tag.fireAt) > now) return true;
  const item = items.find(({ id }) => id === record.tag.itemId);
  return !item || item.cancelled === true || Date.parse(item.startsAt) !== Date.parse(record.tag.startsAt);
}

function isSameAlarm({ tag }: PhoneRecord, reminder: PlannedNotification): boolean {
  return tag.itemId === reminder.itemId && tag.startsAt === reminder.startsAt && tag.fireAt === reminder.fireAt;
}

function sentEntry(from: { itemId: string; startsAt: string; fireAt: string }): SentEntry {
  return { itemId: from.itemId, startsAt: Date.parse(from.startsAt), fireAt: Date.parse(from.fireAt) };
}

function sentKey({ itemId, startsAt, fireAt }: SentEntry): string {
  return `${startsAt}:${minuteOf(fireAt)}:${itemId}`;
}

/** Unreadable storage counts as empty: it must never stop reminders from being set. */
function parseList<T>(stored: string | null): T[] {
  try {
    const value: unknown = JSON.parse(stored ?? '[]');
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

function toPlannedReminder(reminder: PlannedNotification): PlannedReminder {
  const { notificationId, itemId, offset, fireAt, movedForQuietHours } = reminder;
  return { notificationId, itemId, offset, fireAt, movedForQuietHours };
}
