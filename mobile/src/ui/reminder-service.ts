/** The one place where the interface meets the reminder engine. */
import { createReminderService } from '../reminders/service';
import type { ReminderService } from '../types';

declare global {
  interface Window {
    /** Development only: lets a check put the phone in any permission state. */
    __erReminders?: ReminderService;
  }
}

export const reminders: ReminderService =
  (import.meta.env.DEV ? window.__erReminders : undefined) ?? createReminderService();

/**
 * A tapped notification can start the app, so the id may arrive before the dates are loaded.
 * Keep it until the interface is ready to open it.
 */
let waiting: string | null = null;
let open: ((itemId: string) => void) | null = null;

reminders.onOpen((itemId) => {
  if (open) open(itemId);
  else waiting = itemId;
});

export function whenReminderOpened(listener: (itemId: string) => void): () => void {
  open = listener;
  if (waiting !== null) {
    const id = waiting;
    waiting = null;
    listener(id);
  }
  return () => {
    if (open === listener) open = null;
  };
}
