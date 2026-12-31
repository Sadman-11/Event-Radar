import Link from 'next/link';
import type { ReactNode } from 'react';
import { placeText } from '@/components/ds/event-card';
import { PeopleDots } from '@/components/ds/people';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { datesText } from '@/i18n/dates';
import { daysOf, type Entry } from '@/lib/date-rules';
import { DAY_MS, dayStart, formatDay, formatNumber, formatTime, formatWeekday, pillParts } from '@/lib/format';

export const textLang = (text: string) => (/[\u0980-\u09ff]/.test(text) ? 'bn' : 'en');

/** What it is and who can see it, such as "Exam, only you". */
export function whatAndWho({ event, own }: Entry, locale: Locale): string {
  const t = datesText[locale];
  if (own) return fill(t.who.own, { kind: t.kinds[own.kind] });
  return fill(event.teamOnly ? t.who.team : t.who.public, { kind: getMessages(locale).category[event.category] });
}

/** The two short lines in the coloured block: a time such as "9:00 AM", or "Day 2" of something longer. */
function timeLines(entry: Entry, day: string, locale: Locale): string[] {
  const { first } = daysOf(entry);
  const passed = Math.round((dayStart(day).getTime() - dayStart(first).getTime()) / DAY_MS);
  const text = passed > 0
    ? fill(datesText[locale].calendar.dayNumber, { n: formatNumber(passed + 1, locale) })
    : entry.event?.allDay ? getMessages(locale).event.allDay : formatTime(new Date(entry.startsAt), locale);
  const cut = text.indexOf(' ');
  return cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
}

function whenText(entry: Entry, onDay: boolean, locale: Locale): string | null {
  const t = getMessages(locale).event;
  const start = new Date(entry.startsAt);
  const { first, last } = daysOf(entry);
  const end = entry.endsAt && entry.endsAt > entry.startsAt ? new Date(entry.endsAt) : null;
  if (end && last > first) return fill(t.timeRange, { start: formatDay(start, locale), end: formatDay(dayStart(last), locale) });
  const time = entry.event?.allDay ? t.allDay : end ? fill(t.timeRange, { start: formatTime(start, locale), end: formatTime(end, locale) }) : formatTime(start, locale);
  // Beside a calendar the block already shows the start and the heading shows the day.
  if (onDay) return end && !entry.event?.allDay ? time : null;
  return `${formatWeekday(start, locale)}, ${entry.event?.allDay ? time.toLocaleLowerCase() : formatTime(start, locale)}`;
}

interface DateRowProps {
  entry: Entry;
  locale: Locale;
  /** The day chosen on the calendar. The block then shows the time instead of the date. */
  day?: string;
  /** Replaces the words about what it is and who can see it. */
  words?: string;
  /** Without a language prefix. Events open their own page. */
  to?: string;
  children?: ReactNode;
}

/** A quiet row for events and private dates alike. */
export function DateRow({ entry, locale, day, words, to, children }: DateRowProps) {
  const m = getMessages(locale);
  const { event, own } = entry;
  const { title } = event ?? own;
  const pill = pillParts(new Date(entry.startsAt), locale);
  const lines = day ? timeLines(entry, day, locale) : [pill.day, pill.month];
  const when = whenText(entry, day !== undefined, locale);
  const place = event ? placeText(event, m, locale) : own.place;
  const link = to ?? (event ? `/e/${event.slug}` : null);
  return (
    <article className="relative flex items-start gap-4 rounded-card bg-paper p-3.5 pr-5">
      <div data-cat={event?.category ?? 'private'} lang={locale} className="grid h-17 w-16 flex-none place-content-center rounded-field bg-(--card) text-center text-coal">
        {lines.map((line) => /[\d০-৯]/.test(line) ? (
          <span key={line} className={`font-pill leading-none font-black tabular-nums lang-bn:leading-[1.2] ${line.length > 4 ? 'text-[16px]' : line.length > 3 ? 'text-[18px]' : 'text-[22px] [font-stretch:112%]'}`}>{line}</span>
        ) : (
          <span key={line} className="font-pill text-[18px] leading-[1.15] font-extrabold [font-stretch:62%] lang-bn:text-[16px] lang-bn:leading-[1.3]">{line}</span>
        ))}
      </div>
      <div className="grid min-w-0 flex-1 gap-1 text-[14px] leading-snug">
        <h3 lang={event?.titleLang ?? textLang(title)} className="line-clamp-3 text-[18px] leading-[1.15] tracking-[-0.02em] [overflow-wrap:anywhere] lang-bn:leading-[1.36] lang-bn:tracking-normal">
          {link ? <Link href={href(locale, link)} prefetch={event ? undefined : false} className="after:absolute after:inset-0 after:rounded-card">{title}</Link> : title}
        </h3>
        <p className="font-semibold">{words ?? whatAndWho(entry, locale)}</p>
        {(when ?? event?.cancelled) && (
          <p className="text-muted">
            {when && <span className={event?.cancelled ? 'line-through' : ''}>{when}</span>}
            {event?.cancelled && <strong className={`text-ink ${when ? 'ml-2' : ''}`}>{m.event.cancelledShort}</strong>}
          </p>
        )}
        {place && <p lang={textLang(place)} className="text-muted [overflow-wrap:anywhere]">{place}</p>}
        {event && event.team.length > 0 && <div className="pt-1"><PeopleDots people={event.team} t={m.team} locale={locale} /></div>}
        {children}
      </div>
    </article>
  );
}
