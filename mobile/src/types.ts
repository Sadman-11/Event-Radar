/** Shared contract for the mobile app. Changing this file affects every module. */

import type { ItemKind, Locale } from '../../shared/types';

export type { ItemKind, Locale };

/** Minutes before the start. 0 means "when it starts". */
export type ReminderOffset = number;

/** 1 day and 2 hours before are on by default. */
export const DEFAULT_OFFSETS: readonly ReminderOffset[] = [1440, 120];

export interface PlannerItem {
  id: string;
  kind: ItemKind;
  title: string;
  /** ISO-8601 in UTC. Always shown in Asia/Dhaka. */
  startsAt: string;
  endsAt?: string;
  /** `startsAt` is then midnight in Dhaka. Older versions of the app did not have this. */
  allDay?: boolean;
  /** Room for a private date, venue for a public event. */
  place?: string;
  note?: string;
  offsets: ReminderOffset[];
  /** Set when a public event was cancelled by its host. */
  cancelled?: boolean;
  /** Only for kind "event": the page to open. */
  url?: string;
  createdAt: string;
  updatedAt: string;
}

/** One notification that should exist on the phone. */
export interface PlannedReminder {
  /** Stable positive 32-bit integer derived from itemId and offset. */
  notificationId: number;
  itemId: string;
  offset: ReminderOffset;
  /** ISO-8601 in UTC, after quiet hours were applied. */
  fireAt: string;
  /** True when quiet hours moved it earlier. */
  movedForQuietHours: boolean;
}

export type PermissionState = 'granted' | 'denied' | 'prompt';

export interface ReminderStatus {
  notifications: PermissionState;
  /** False means Android may deliver up to an hour late. */
  exactAlarms: boolean;
}

/** What the UI calls. Implemented in src/reminders/service.ts. */
export interface ReminderService {
  status(): Promise<ReminderStatus>;
  /** Call only after the person taps "Remind me". Never on launch. */
  requestPermission(): Promise<ReminderStatus>;
  openExactAlarmSettings(): Promise<ReminderStatus>;
  /** Makes the phone's scheduled notifications match the items. Safe to call repeatedly. */
  sync(items: PlannerItem[], locale: Locale): Promise<PlannedReminder[]>;
  /** Fires one notification a few seconds from now so a person can check it works. */
  sendTest(locale: Locale): Promise<void>;
  /** Called with the item id when a notification is tapped. Returns an unsubscribe function. */
  onOpen(listener: (itemId: string) => void): () => void;
}
