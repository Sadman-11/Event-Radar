import type { ReminderStatus } from '../types';

/** What each notification remembers, so a later sync can recognise it. */
export interface ReminderTag {
  itemId: string;
  offset: number;
  startsAt: string;
  fireAt: string;
}

/** A notification to put on the phone. A test notification has no tag. */
export interface PhoneNotification {
  id: number;
  title: string;
  body: string;
  fireAt: number;
  /** Ask for an exact alarm. Only set this when Android allows them. */
  exact: boolean;
  tag?: ReminderTag;
}

/** A reminder the phone still has a record of. It may already have rung. */
export interface PhoneRecord {
  id: number;
  title: string;
  body: string;
  exact: boolean;
  tag: ReminderTag;
}

/** Everything the reminder service needs from the device. */
export interface ReminderPort {
  /** Must never show a prompt. */
  status(): Promise<ReminderStatus>;
  requestPermission(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  list(): Promise<PhoneRecord[]>;
  /** Stops the alarms and clears any that are still showing. */
  cancel(ids: number[]): Promise<void>;
  /** Replaces whatever has the same id. */
  schedule(notification: PhoneNotification): Promise<void>;
  /** Taps that happened before this call, such as the one that opened the app, are delivered too. */
  onTap(listener: (id: number, tag: ReminderTag) => void): Promise<void>;
  /** Small storage that survives restarts. */
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
}
