import type { Locale, PlannedReminder, PlannerItem } from '../types';
import { HOUR } from '../../../shared/time';
import { MINUTE } from './dhaka';
import { assignIds, reminderKey } from './ids';
import { applyQuietHours } from './quiet-hours';
import { reminderText } from './text';

/** A planned reminder with everything needed to put it on the phone. */
export interface PlannedNotification extends PlannedReminder {
  /** ISO-8601 in UTC, normalised, so an edited time can be told apart. */
  startsAt: string;
  title: string;
  body: string;
}

/** An event without a time counts as 9 in the morning, so nobody is reminded at midnight. The website does the same. */
const MORNING = 9 * HOUR;

export interface PlanOptions {
  now: number;
  locale: Locale;
  /** Did a notification for this item and start already go out at this minute? */
  alreadySent?: (itemId: string, startsAt: number, fireAt: number) => boolean;
  /** Keep only this many, soonest first. */
  limit?: number;
}

export interface Plan {
  /** Soonest first. Every one is in the future. */
  reminders: PlannedNotification[];
  /** Items whose start time could not be read. */
  unreadable: string[];
}

export function planReminders(items: readonly PlannerItem[], options: PlanOptions): Plan {
  const { now, locale, alreadySent = () => false, limit = Infinity } = options;
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  // Ids cover every item and offset, including ones that are over or cancelled,
  // so an id does not change just because time passed.
  const ids = assignIds(unique.flatMap((item) => validOffsets(item).map((offset) => reminderKey(item.id, offset))));

  const reminders: PlannedNotification[] = [];
  const unreadable: string[] = [];

  for (const item of unique) {
    const startsAt = Date.parse(item.startsAt);
    if (Number.isNaN(startsAt)) {
      unreadable.push(item.id);
      continue;
    }
    if (item.cancelled) continue;

    const allDay = item.allDay === true;
    const from = startsAt + (allDay ? MORNING : 0);
    const minutes = new Set<number>();
    // Longest offset first: when two land on the same minute, that one is kept.
    for (const offset of validOffsets(item)) {
      const dueAt = from - offset * MINUTE;
      const fireAt = chooseTime(dueAt, from, now, (at) => alreadySent(item.id, startsAt, at));
      if (fireAt === null || minutes.has(minuteOf(fireAt))) continue;
      minutes.add(minuteOf(fireAt));
      reminders.push({
        notificationId: ids.get(reminderKey(item.id, offset))!,
        itemId: item.id,
        offset,
        fireAt: new Date(fireAt).toISOString(),
        movedForQuietHours: fireAt !== dueAt,
        startsAt: new Date(startsAt).toISOString(),
        ...reminderText({ kind: item.kind, title: item.title, place: item.place, startsAt, fireAt, ...(allDay ? { allDay } : {}) }, locale),
      });
    }
  }

  reminders.sort((a, b) => Date.parse(a.fireAt) - Date.parse(b.fireAt) || a.notificationId - b.notificationId);
  return { reminders: reminders.slice(0, limit), unreadable };
}

/**
 * The moment to ring, or null when there is nothing left to send.
 *
 * If 10:45 PM has already passed, either the reminder went out then, or the date
 * was saved too late for it. Only the second case still owes the person a
 * reminder, and it rings at the time they asked for: a reminder during quiet
 * hours is better than none.
 */
function chooseTime(
  dueAt: number,
  startsAt: number,
  now: number,
  sentAt: (fireAt: number) => boolean,
): number | null {
  if (dueAt <= now) return null;
  const quietTime = applyQuietHours(dueAt, startsAt);
  if (quietTime > now) return quietTime;
  return sentAt(quietTime) ? null : dueAt;
}

function validOffsets(item: PlannerItem): number[] {
  return [...new Set(item.offsets)].filter((offset) => Number.isFinite(offset) && offset >= 0).sort((a, b) => b - a);
}

export function minuteOf(at: number): number {
  return Math.floor(at / MINUTE);
}
