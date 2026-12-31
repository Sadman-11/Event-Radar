import Link from 'next/link';
import { ViewTransition } from 'react';
import { bnAreas } from '@/lib/events/areas';
import { fill, getMessages, href, type Locale, type Messages } from '@/i18n';
import { cityName, eventState, type EventView } from '@/lib/events/types';
import { addDays, dayKey, formatNumber, formatShortDay, formatTaka, formatTime, formatWeekday, pillParts } from '@/lib/format';
import { DatePill } from './date-pill';
import { NotchCard } from './notch-card';
import { PeopleDots, PeopleNames } from './people';
import { SaveButton } from './save-button';

export function titleLength(title: string): 'short' | 'medium' | 'long' {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length));
  if (title.length > 56 || longestWord > 20) return 'long';
  return title.length > 30 || longestWord > 13 ? 'medium' : 'short';
}

export function placeText(event: EventView, t: Messages, locale: Locale): string {
  if (event.online) return t.event.online;
  if (!event.city) return event.area ?? event.venue ?? t.event.placeSoon;
  const city = cityName(event.city, t.cities, event.cityName, locale);
  if (!event.area) return city;
  // "Old Dhaka" already says which city it is in.
  const area = locale === 'bn' ? (bnAreas[event.area] ?? event.area) : event.area;
  return area.includes(city) ? area : `${area}, ${city}`;
}

export function priceText(event: EventView, t: Messages, locale: Locale): string {
  if (event.feeUnknown) return t.event.feeUnknown;
  if (event.priceMin === 0) return t.event.free;
  const price = formatTaka(event.priceMin, locale);
  return event.priceMax > event.priceMin ? fill(t.event.from, { price }) : price;
}

/** "Register by 15 January", or null when nobody has said. */
export function deadlineText(event: EventView, t: Messages, locale: Locale, now: Date): string | null {
  if (!event.registerBy) return null;
  const at = new Date(event.registerBy);
  const day = dayKey(at);
  const today = dayKey(now);
  if (at <= now) return fill(t.event.registerClosed, { day: formatShortDay(at, locale) });
  if (day === today) return fill(t.event.registerToday, { time: formatTime(at, locale) });
  if (day === addDays(today, 1)) return fill(t.event.registerTomorrow, { time: formatTime(at, locale) });
  return fill(t.event.registerBy, { day: formatShortDay(at, locale) });
}

function footText(event: EventView, t: Messages, locale: Locale, now: Date, deadline = false): string[] {
  const state = eventState(event, now);
  if (state === 'cancelled') return [t.event.cancelledShort];
  if (state === 'full') return [t.event.fullButton];
  const last = deadline ? deadlineText(event, t, locale, now) : null;
  if (last) return [last, priceText(event, t, locale)];
  const out = [priceText(event, t, locale)];
  if (event.teamOnly) return [...out, t.event.teamOnly];
  if (event.going > 0) out.push(fill(t.event.going, { count: formatNumber(event.going, locale) }));
  return out;
}

interface CardProps {
  event: EventView;
  locale: Locale;
  now: Date;
  big?: boolean;
  /** Colour directly behind the card. */
  cut?: string;
  className?: string;
  /** Off in the style guide, where the same event is drawn many times. */
  morph?: boolean;
  /** Says when registration closes, for a list in that order. */
  deadline?: boolean;
}

function Title({ event, locale, big, className = '' }: { event: EventView; locale: Locale; big?: boolean; className?: string }) {
  return (
    <h3 lang={event.titleLang} data-big={big || undefined} data-len={titleLength(event.title)} className={`card-title ${className}`}>
      {/* The link covers the whole card, so the card is one big target. */}
      <Link href={href(locale, `/e/${event.slug}`)} className="after:absolute after:inset-0 after:rounded-card">
        {event.title}
      </Link>
    </h3>
  );
}

function Morph({ event, on, children }: { event: EventView; on: boolean; children: React.ReactElement }) {
  return on ? (
    <ViewTransition name={`event-${event.slug}`} share="morph" default="none">{children}</ViewTransition>
  ) : (
    children
  );
}

export function EventCard({ event, locale, now, big = false, cut, className = '', morph = true, deadline }: CardProps) {
  const t = getMessages(locale);
  const start = new Date(event.startsAt);
  const cancelled = event.cancelled;
  return (
    <Morph event={event} on={morph}>
      <NotchCard as="article" color={event.category} cut={cut} pill={<DatePill date={start} locale={locale} />} className={`@container min-h-[236px] md:min-h-[300px] ${className}`}>
        <div className="flex h-full min-h-[inherit] flex-col px-5 pt-4.5 pb-5 md:px-6 md:pt-5.5 md:pb-5.5">
          <p className="min-h-14.5 self-end text-right text-[16px] leading-[1.25] font-semibold tabular-nums">
            {formatWeekday(start, locale)}
            <br />
            <span className={cancelled ? 'line-through' : ''}>{event.allDay ? t.event.allDay : formatTime(start, locale)}</span>
          </p>
          <Title event={event} locale={locale} big={big} className="mt-4 md:mt-5" />
          <p className="mt-2.5 mb-3 leading-[1.35] font-medium">{placeText(event, t, locale)}</p>
          <PeopleDots people={event.team} t={t.team} locale={locale} onCard />
          <div className="mt-auto flex items-end justify-between gap-4 pt-5">
            <p className="flex flex-wrap gap-x-5 gap-y-1 pb-2.5 text-[16px] leading-tight font-semibold">
              {footText(event, t, locale, now, deadline).map((s) => <span key={s}>{s}</span>)}
            </p>
            <SaveButton eventId={event.id} initial={event.saved} saveLabel={fill(t.event.save, { title: event.title })} savedLabel={fill(t.event.saved, { title: event.title })} />
          </div>
        </div>
      </NotchCard>
    </Morph>
  );
}

/** The ticket: a coloured stub with the date set large, a dotted tear line, and the details. */
export function TicketCard({ event, locale, now, className = '', morph = true, deadline }: CardProps) {
  const t = getMessages(locale);
  const start = new Date(event.startsAt);
  const { day, month } = pillParts(start, locale);
  return (
    <Morph event={event} on={morph}>
      <article data-cat={event.category} className={`relative grid min-h-[220px] grid-cols-[116px_1fr] overflow-hidden rounded-card bg-paper md:grid-cols-[200px_1fr] ${className}`}>
        <div lang={locale} className="flex flex-col justify-end bg-(--card) p-3.5 text-coal md:p-5">
          <span className="font-pill text-[32px] leading-none font-extrabold [font-stretch:62%] md:text-[44px]">{month}</span>
          <span className="mt-1 font-pill text-[58px] leading-[0.82] font-black tracking-[-0.07em] [font-stretch:115%] md:text-[84px] md:[font-stretch:125%]">{day}</span>
        </div>
        <div className="@container flex min-w-0 flex-col border-l-3 border-dotted border-ink p-4.5 md:px-6.5 md:py-6">
          <Title event={event} locale={locale} />
          <p className="mt-2 leading-[1.35] font-medium">
            {placeText(event, t, locale)}
            <br />
            {formatWeekday(start, locale)}, {event.allDay ? t.event.allDay.toLocaleLowerCase() : formatTime(start, locale)}
          </p>
          <div className="pt-3"><PeopleDots people={event.team} t={t.team} locale={locale} /></div>
          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
            <p className="flex flex-wrap gap-x-5 gap-y-1 pb-2.5 leading-tight font-semibold">
              {footText(event, t, locale, now, deadline).map((s) => <span key={s}>{s}</span>)}
            </p>
            <SaveButton eventId={event.id} initial={event.saved} onPaper saveLabel={fill(t.event.save, { title: event.title })} savedLabel={fill(t.event.saved, { title: event.title })} />
          </div>
        </div>
      </article>
    </Morph>
  );
}

/** A quiet row for short lists. `team` spells out which teammates are going. */
export function EventRow({ event, locale, team }: { event: EventView; locale: Locale; team?: 'stacked' | 'wide' }) {
  const t = getMessages(locale);
  const start = new Date(event.startsAt);
  const { day, month } = pillParts(start, locale);
  return (
    <article className={`relative rounded-card bg-paper p-3.5 pr-5 ${team ? 'grid content-start items-center gap-x-6 gap-y-3.5' : ''} ${team === 'wide' ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}>
      <div className="flex items-center gap-4">
        <div data-cat={event.category} lang={locale} className="grid h-17 w-16 flex-none place-content-center rounded-field bg-(--card) text-center text-coal">
          <span className="font-pill text-[22px] leading-none font-black [font-stretch:112%]">{day}</span>
          <span className="font-pill text-[18px] leading-[1.1] font-extrabold [font-stretch:62%]">{month}</span>
        </div>
        <div className="min-w-0">
          <h3 lang={event.titleLang} className="line-clamp-2 text-[18px] leading-[1.15] tracking-[-0.02em] [overflow-wrap:anywhere]">
            <Link href={href(locale, `/e/${event.slug}`)} className="after:absolute after:inset-0 after:rounded-card">{event.title}</Link>
          </h3>
          <p className="mt-1 text-[14px] leading-snug text-muted">
            <span className={event.cancelled ? 'line-through' : ''}>
              {formatWeekday(start, locale)}, {event.allDay ? t.event.allDay.toLocaleLowerCase() : formatTime(start, locale)}
            </span>
            {event.cancelled && <strong className="ml-2 text-ink">{t.event.cancelledShort}</strong>}
            <br />
            {placeText(event, t, locale)}
          </p>
        </div>
      </div>
      {team && <PeopleNames people={event.team} t={t.team} />}
    </article>
  );
}
