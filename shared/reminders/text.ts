import type { ItemKind, Locale } from '../types';
import { DHAKA_TIME_ZONE, MINUTE, dhakaClock, dhakaDay } from './dhaka';

export interface NotificationText {
  title: string;
  body: string;
}

interface TextInput {
  kind: ItemKind;
  title: string;
  place?: string;
  startsAt: number;
  /** When the notification rings. "Today" and "tomorrow" are relative to this. */
  fireAt: number;
}

type When = 'now' | 'today' | 'tonight' | 'tomorrow' | 'date';

export function reminderText(input: TextInput, locale: Locale): NotificationText {
  const when = relativeDay(input.fireAt, input.startsAt);
  const due = input.kind === 'assignment';
  const sentence = locale === 'bn' ? banglaSentence(when, input.startsAt, due) : englishSentence(when, input.startsAt, due);
  const place = tidy(input.place);
  return {
    title: tidy(input.title) || (locale === 'bn' ? 'রিমাইন্ডার' : 'Reminder'),
    body: place ? `${sentence}, ${place}` : sentence,
  };
}

export function testText(locale: Locale): NotificationText {
  return locale === 'bn'
    ? { title: 'রিমাইন্ডার কাজ করছে', body: 'আপনার রিমাইন্ডার এভাবেই আসবে' }
    : { title: 'Reminders are working', body: 'This is how your reminders will arrive' };
}

function relativeDay(fireAt: number, startsAt: number): When {
  if (startsAt - fireAt < MINUTE) return 'now';
  const days = dhakaDay(startsAt) - dhakaDay(fireAt);
  if (days === 0) return 'today';
  if (days > 1) return 'date';
  // "Tomorrow at 12:00 AM" is easily read as a day later than it is, which would
  // make someone miss a midnight deadline. The night that follows is "tonight".
  const afterMidnight = dhakaClock(startsAt).hour < 4;
  return afterMidnight && dhakaClock(fireAt).hour >= 6 ? 'tonight' : 'tomorrow';
}

function englishSentence(when: When, startsAt: number, due: boolean): string {
  const { hour, minute } = dhakaClock(startsAt);
  const time = `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  // The clock time stays in the text because Android may deliver this late.
  if (when === 'now') return `${due ? 'Due' : 'Starting'} now, ${time}`;
  const day = when === 'date' ? `on ${calendarDate(startsAt, 'en-GB')}` : when;
  return `${due ? 'Due' : 'Starts'} ${day} at ${time}`;
}

function banglaSentence(when: When, startsAt: number, due: boolean): string {
  const { hour, minute } = dhakaClock(startsAt);
  const clock = `${banglaPeriod(hour)} ${banglaNumber(hour % 12 || 12)}টা`;
  const time = minute ? `${clock} ${banglaNumber(minute)} মিনিট` : clock;
  if (when === 'now') return `${due ? 'জমা দেওয়ার সময় শেষ হচ্ছে' : 'এখন শুরু হচ্ছে'}, ${time}`;
  const day = {
    today: 'আজ',
    tonight: 'আজ',
    tomorrow: 'আগামীকাল',
    date: calendarDate(startsAt, 'bn-BD'),
  }[when];
  if (due) return `${day} ${time}${minute ? 'ের' : 'র'} মধ্যে জমা দিতে হবে`;
  return `${day} ${time}${minute ? 'ে' : 'য়'} শুরু`;
}

/** Bangla names the part of the day where English writes AM or PM. */
function banglaPeriod(hour: number): string {
  if (hour < 4) return 'রাত';
  if (hour < 6) return 'ভোর';
  if (hour < 12) return 'সকাল';
  if (hour < 15) return 'দুপুর';
  if (hour < 18) return 'বিকেল';
  if (hour < 20) return 'সন্ধ্যা';
  return 'রাত';
}

// Building an Intl formatter is slow on a phone, so each one is made once.
let banglaDigits: Intl.NumberFormat | undefined;
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function banglaNumber(value: number): string {
  banglaDigits ??= new Intl.NumberFormat('bn-BD');
  return banglaDigits.format(value);
}

/** "Friday, 2 January" or "শুক্রবার, ২ জানুয়ারি". */
function calendarDate(at: number, tag: string): string {
  let format = dateFormats.get(tag);
  if (!format) {
    format = new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long', timeZone: DHAKA_TIME_ZONE });
    dateFormats.set(tag, format);
  }
  const parts = format.formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('weekday')}, ${part('day')} ${part('month')}`;
}

function tidy(text: string | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}
