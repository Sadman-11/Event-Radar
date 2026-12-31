/** Dates, times and numbers in either language, always in Dhaka time. */
import type { Locale } from '../../types';
import { DAY, HOUR, MINUTE, dayIndex } from '../../data/dhaka';
import type { Messages } from './en';

const zone = 'Asia/Dhaka';

/** How people in Bangladesh name the parts of a day, instead of AM and PM. */
const banglaDayPart = (hour: number) => {
  if (hour < 4) return 'রাত';
  if (hour < 6) return 'ভোর';
  if (hour < 12) return 'সকাল';
  if (hour < 15) return 'দুপুর';
  if (hour < 18) return 'বিকাল';
  if (hour < 20) return 'সন্ধ্যা';
  return 'রাত';
};

export function createFormat(locale: Locale, t: Messages) {
  const tag = locale === 'bn' ? 'bn-BD' : 'en-US';
  const make = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, { timeZone: zone, ...options });
  const f = {
    day2: make({ day: '2-digit' }),
    day: make({ day: 'numeric' }),
    monthShort: make({ month: 'short' }),
    monthLong: make({ month: 'long' }),
    monthYear: make({ month: 'long', year: 'numeric' }),
    year: make({ year: 'numeric' }),
    weekdayLong: make({ weekday: 'long' }),
    weekdayShort: make({ weekday: 'short' }),
    weekdayTiny: make({ weekday: locale === 'bn' ? 'narrow' : 'short' }),
    time: make({ hour: 'numeric', minute: '2-digit', hour12: true }),
    hour24: new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }),
    number: new Intl.NumberFormat(tag),
    list: new Intl.ListFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { type: 'conjunction' }),
    money: new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 0 }),
  };
  type When = number | string | Date;
  const at = (w: When) => new Date(w);

  const number = (n: number) => f.number.format(n);
  const weekday = (w: When) => f.weekdayLong.format(at(w));
  const time = (w: When) => {
    if (locale === 'en') return f.time.format(at(w)).replace(/\s/g, ' ');
    const parts = f.time.formatToParts(at(w));
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const name = banglaDayPart(Number(f.hour24.format(at(w))));
    const minutes = at(w).getUTCMinutes();
    return minutes === 0 ? `${name} ${part('hour')}টা` : `${name} ${part('hour')}:${part('minute')}`;
  };
  const shortDate = (w: When) => `${f.day.format(at(w))} ${f.monthShort.format(at(w))}`;
  const fullDate = (w: When, now: number) => {
    const d = at(w);
    const year = f.year.format(d) === f.year.format(now) ? '' : ` ${f.year.format(d)}`;
    const comma = locale === 'bn' ? ',' : '';
    return `${weekday(d)}${comma} ${f.day.format(d)} ${f.monthLong.format(d)}${year}`;
  };

  return {
    number,
    weekday,
    time,
    shortDate,
    fullDate,
    weekdayTiny: (w: When) => f.weekdayTiny.format(at(w)),
    dayNumber: (w: When) => f.day.format(at(w)),
    monthYear: (w: When) => f.monthYear.format(at(w)),
    /** "Rafi, Nadia and Tanvir" */
    list: (words: string[]) => f.list.format(words),
    pill: (w: When) => ({ day: f.day2.format(at(w)), month: f.monthShort.format(at(w)).toUpperCase() }),
    /** "Fri 9:00 AM" within a week, "12 Feb, 9:00 AM" beyond it. */
    dayTime: (w: When, now: number) => {
      const d = at(w);
      const days = dayIndex(d.getTime()) - dayIndex(now);
      if (days === 0) return `${t.time.today}, ${time(d)}`;
      if (days === 1) return `${t.time.tomorrow}, ${time(d)}`;
      if (days > 1 && days < 7) return `${f.weekdayShort.format(d)}, ${time(d)}`;
      return `${shortDate(d)}, ${time(d)}`;
    },
    /** How far away it is, in plain words. */
    away: (w: When, now: number) => {
      const ms = at(w).getTime() - now;
      if (ms <= 0) return t.time.now;
      if (ms < HOUR) {
        const m = Math.max(1, Math.round(ms / MINUTE));
        return t.time.inMinutes(number(m), m);
      }
      const days = dayIndex(at(w).getTime()) - dayIndex(now);
      if (days === 0 || ms < DAY / 4) {
        const h = Math.max(1, Math.round(ms / HOUR));
        return t.time.inHours(number(h), h);
      }
      return days === 1 ? t.time.tomorrow : t.time.inDays(number(days));
    },
    money: (amount: number, currency: string) =>
      currency === 'BDT' ? `৳${f.money.format(amount)}` : `${currency} ${f.money.format(amount)}`,
  };
}

export type Format = ReturnType<typeof createFormat>;
