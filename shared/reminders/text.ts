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
  /** It has a day but no hour. */
  allDay?: boolean;
}

type When = 'now' | 'today' | 'tonight' | 'tomorrow' | 'date';

export function reminderText(input: TextInput, locale: Locale): NotificationText {
  const when = relativeDay(input.fireAt, input.startsAt);
  const due = input.kind === 'assignment';
  const sentence = input.allDay ? allDaySentence(input, locale) : locale === 'bn' ? banglaSentence(when, input.startsAt, due) : englishSentence(when, input.startsAt, due);
  const place = tidy(input.place);
  return {
    title: tidy(input.title) || (locale === 'bn' ? 'রিমাইন্ডার' : 'Reminder'),
    body: place ? `${sentence}, ${place}` : sentence,
  };
}

/** News about an event somebody is going to. */
export function changeText(input: { title: string; change: 'moved' | 'cancelled'; startsAt: number; before?: number; allDay?: boolean }, locale: Locale): NotificationText {
  const day = (at: number) => calendarDate(at, locale === 'bn' ? 'bn-BD' : 'en-GB');
  const moment = (at: number) => (input.allDay ? day(at) : `${day(at)}, ${clockTime(at, locale)}`);
  const body =
    input.change === 'cancelled'
      ? locale === 'bn' ? `বাতিল হয়েছে। হওয়ার কথা ছিল ${moment(input.startsAt)}` : `Cancelled. It was planned for ${moment(input.startsAt)}`
      : locale === 'bn'
        ? `নতুন সময়: ${moment(input.startsAt)}${input.before ? `। আগে ছিল ${moment(input.before)}` : ''}`
        : `New time: ${moment(input.startsAt)}${input.before ? `. It was ${moment(input.before)}` : ''}`;
  return { title: tidy(input.title), body };
}

export function testText(locale: Locale): NotificationText {
  return locale === 'bn'
    ? { title: 'রিমাইন্ডার কাজ করছে', body: 'আপনার রিমাইন্ডার এভাবেই আসবে' }
    : { title: 'Reminders are working', body: 'This is how your reminders will arrive' };
}

function allDaySentence({ startsAt, fireAt }: TextInput, locale: Locale): string {
  const days = dhakaDay(startsAt) - dhakaDay(fireAt);
  if (locale === 'bn') return `${days <= 0 ? 'আজ' : days === 1 ? 'আগামীকাল' : calendarDate(startsAt, 'bn-BD')}, সারা দিন`;
  return `${days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : calendarDate(startsAt, 'en-GB')}, all day`;
}

/** "9:00 AM" or "সকাল ৯টা ৩০ মিনিট". */
function clockTime(at: number, locale: Locale): string {
  const { hour, minute } = dhakaClock(at);
  if (locale === 'en') return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  const clock = `${banglaPeriod(hour)} ${banglaNumber(hour % 12 || 12)}টা`;
  return minute ? `${clock} ${banglaNumber(minute)} মিনিট` : clock;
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
  const time = clockTime(startsAt, 'en');
  // The clock time stays in the text because Android may deliver this late.
  if (when === 'now') return `${due ? 'Due' : 'Starting'} now, ${time}`;
  const day = when === 'date' ? `on ${calendarDate(startsAt, 'en-GB')}` : when;
  return `${due ? 'Due' : 'Starts'} ${day} at ${time}`;
}

function banglaSentence(when: When, startsAt: number, due: boolean): string {
  const { minute } = dhakaClock(startsAt);
  const time = clockTime(startsAt, 'bn');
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
