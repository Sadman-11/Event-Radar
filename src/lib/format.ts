import type { Locale } from '@/i18n/config';

/** Bangladesh is UTC+6 all year, with no daylight saving. */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const TZ = 'Asia/Dhaka';
export const DAY_MS = 24 * 60 * 60 * 1000;

const tag = (locale: Locale) => (locale === 'bn' ? 'bn-BD' : 'en-US');

/** "2027-01-02" as seen on a calendar in Dhaka. */
export function dayKey(date: Date): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Midnight in Dhaka at the start of that day. */
export function dayStart(key: string): Date {
  return new Date(Date.parse(`${key}T00:00:00Z`) - DHAKA_OFFSET_MS);
}

export function addDays(key: string, days: number): string {
  return dayKey(new Date(dayStart(key).getTime() + days * DAY_MS));
}

/** 0 is Sunday, 5 is Friday, 6 is Saturday. */
export function weekday(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

export function isWeekend(key: string): boolean {
  return weekday(key) === 5 || weekday(key) === 6;
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-IN').format(value);
}

export function formatTaka(value: number, locale: Locale): string {
  return `৳${formatNumber(value, locale)}`;
}

/** The two parts of a date pill: a wide number and a narrow month. */
export function pillParts(date: Date, locale: Locale, pad = true): { day: string; month: string } {
  const day = new Intl.DateTimeFormat(tag(locale), { day: pad ? '2-digit' : 'numeric', timeZone: TZ }).format(date);
  const month = new Intl.DateTimeFormat(tag(locale), { month: 'short', timeZone: TZ }).format(date);
  return { day, month: locale === 'en' ? month.toUpperCase() : month };
}

export function formatWeekday(date: Date, locale: Locale, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(tag(locale), { weekday: style, timeZone: TZ }).format(date);
}

/** "Saturday 2 January" */
export function formatDay(date: Date, locale: Locale): string {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(locale), { ...o, timeZone: TZ }).format(date);
  return `${part({ weekday: 'long' })} ${part({ day: 'numeric' })} ${part({ month: 'long' })}`;
}

/** "2 January", where the weekday would take too much room. */
export function formatShortDay(date: Date, locale: Locale): string {
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag(locale), { ...o, timeZone: TZ }).format(date);
  return `${part({ day: 'numeric' })} ${part({ month: 'long' })}`;
}

/** English "9:00 AM". Bangla names the part of the day: "সকাল ৯টা", "বিকাল ৫:৩০". */
export function formatTime(date: Date, locale: Locale): string {
  if (locale === 'en') {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).format(date).replace(/\u202f/g, ' ');
  }
  const local = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const h = local.getUTCHours();
  const m = local.getUTCMinutes();
  const part = h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
  const digits = (n: number, pad: boolean) =>
    new Intl.NumberFormat('bn-BD', { minimumIntegerDigits: pad ? 2 : 1 }).format(n);
  const hour = digits(h % 12 || 12, false);
  return m === 0 ? `${part} ${hour}টা` : `${part} ${hour}:${digits(m, true)}`;
}

/** "Rafi, Nadia and Tanvir" */
export function formatList(items: string[], locale: Locale): string {
  return new Intl.ListFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { type: 'conjunction' }).format(items);
}
