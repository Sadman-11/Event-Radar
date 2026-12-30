import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { EventCard, placeText, priceText } from '@/components/ds/event-card';
import { CalendarBlankIcon, LockSimpleIcon, MapPinIcon, SealCheckIcon, TicketIcon, UsersIcon, VideoCameraIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import { EventActions } from '@/components/event/actions';
import { EventPoster } from '@/components/event/poster';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { googleCalendarUrl, outlookCalendarUrl, venueText } from '@/lib/calendar/links';
import { getEvent, similarEvents } from '@/lib/events/query';
import { getTeam } from '@/lib/events/source';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { eventState, type EventView } from '@/lib/events/types';
import { formatDay, formatNumber, formatTime } from '@/lib/format';
import { siteUrl } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const event = await getEvent(slug, new Date());
  if (!event) return {};
  const t = getMessages(locale);
  const start = new Date(event.startsAt);
  const description = `${formatDay(start, locale)}, ${event.allDay ? t.event.allDay : formatTime(start, locale)}. ${placeText(event, t, locale)}.`;
  return {
    title: event.title,
    description,
    alternates: { canonical: href(locale, `/e/${slug}`), languages: { en: `/e/${slug}`, bn: `/bn/e/${slug}` } },
    openGraph: { title: event.title, description, url: href(locale, `/e/${slug}`) },
    robots: event.id.startsWith('sample-') || event.teamOnly ? { index: false } : undefined,
  };
}

function structuredData(event: EventView, url: string, city: string | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description,
    startDate: event.startsAt,
    endDate: event.endsAt,
    url,
    eventStatus: `https://schema.org/${event.cancelled ? 'EventCancelled' : event.previousStartsAt ? 'EventRescheduled' : 'EventScheduled'}`,
    ...(event.previousStartsAt ? { previousStartDate: event.previousStartsAt } : {}),
    eventAttendanceMode: `https://schema.org/${event.online ? 'OnlineEventAttendanceMode' : 'OfflineEventAttendanceMode'}`,
    location: event.online
      ? { '@type': 'VirtualLocation', url }
      : { '@type': 'Place', name: event.venue ?? event.area ?? city, address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: 'BD' } },
    ...(event.host ? { organizer: { '@type': 'Organization', name: event.host.name } } : {}),
    offers: { '@type': 'Offer', price: event.priceMin, priceCurrency: 'BDT', url: event.registrationUrl ?? url },
  };
}

function Fact({ icon, title, children }: { icon: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-3.5 leading-[1.4]">
      <span className="mt-px flex-none">{icon}</span>
      <div className="min-w-0">
        <p className="font-bold">{title}</p>
        {children}
      </div>
    </li>
  );
}

export default async function EventPage({ params }: Props) {
  const { locale, slug } = await params;
  const now = new Date();
  const event = await getEvent(slug, now);
  if (!event) notFound();

  const t = getMessages(locale);
  const e = t.event;
  const state = eventState(event, now);
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const city = event.city ? t.cities[event.city] : null;
  const url = siteUrl() + href(locale, `/e/${slug}`);
  const similar = await similarEvents(event, now);
  const team = await getTeam();
  const left = event.capacity === null ? null : event.capacity - event.going;
  const maps = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: venueText(event, city) })}`;

  return (
    <Shell locale={locale} path={`/e/${slug}`} tabBar={false}>
      {!event.teamOnly && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(event, url, city)).replace(/</g, '\\u003c') }} />}
      <div className="mx-auto grid max-w-[1440px] gap-x-12 gap-y-6 px-3.5 md:px-10 lg:grid-cols-[minmax(0,7fr)_minmax(340px,5fr)] lg:gap-y-10">
        <EventPoster event={event} locale={locale} />

        <div className="grid content-start gap-6 px-1.5 lg:px-0 lg:pt-2">
          {state === 'cancelled' && <Notice kind="cancelled" title={e.cancelled}>{e.cancelledHint}</Notice>}
          {state === 'finished' && <Notice kind="info" title={e.finished}>{e.finishedHint}</Notice>}
          {state === 'full' && <Notice kind="info" title={e.full}>{e.fullHint}</Notice>}
          {(state === 'open' || state === 'full') && event.previousStartsAt && (
            <Notice kind="time" title={e.changed}>
              {fill(e.changedHint, { old: `${formatDay(new Date(event.previousStartsAt), locale)}, ${formatTime(new Date(event.previousStartsAt), locale)}` })}
            </Notice>
          )}
          <ul className="grid gap-4.5">
            <Fact icon={<CalendarBlankIcon size={24} aria-hidden />} title={<time dateTime={event.startsAt} className={event.cancelled ? 'line-through' : ''}>{formatDay(start, locale)}</time>}>
              <p>{event.allDay ? e.allDay : fill(e.timeRange, { start: formatTime(start, locale), end: formatTime(end, locale) })}</p>
            </Fact>
            {event.online ? (
              <Fact icon={<VideoCameraIcon size={24} aria-hidden />} title={e.online}><p>{e.onlineLink}</p></Fact>
            ) : (
              <Fact icon={<MapPinIcon size={24} aria-hidden />} title={<span lang={event.titleLang}>{event.venue ?? placeText(event, t, locale)}</span>}>
                {event.venue && <p>{placeText(event, t, locale)}</p>}
                <a href={maps} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">{e.openMaps}</a>
              </Fact>
            )}
            <Fact icon={<TicketIcon size={24} aria-hidden />} title={priceText(event, t, locale)}>
              {event.priceMin > 0 && <p>{e.payNote}</p>}
            </Fact>
            <Fact icon={<UsersIcon size={24} aria-hidden />} title={event.going > 0 ? fill(e.going, { count: formatNumber(event.going, locale) }) : e.beFirst}>
              {state === 'open' && left !== null && <p>{fill(e.placesLeft, { count: formatNumber(left, locale) })}</p>}
            </Fact>
            {event.teamOnly && <Fact icon={<LockSimpleIcon size={24} aria-hidden />} title={e.teamOnly}><p>{e.teamOnlyHint}</p></Fact>}
          </ul>
          <EventActions
            eventId={event.id}
            t={e}
            teamText={t.team}
            team={team}
            teamGoing={event.team.map((p) => p.id)}
            closeLabel={t.filters.close}
            state={state}
            title={event.title}
            url={url}
            registerUrl={event.registrationUrl}
            pageUrl={event.websiteUrl}
            moreHref={href(locale, '/')}
            links={{ google: googleCalendarUrl(event, url, city), outlook: outlookCalendarUrl(event, url, city), ics: href(locale, `/e/${slug}/calendar.ics`) }}
          />
        </div>

        <section className="px-1.5 pt-2 lg:px-0">
          {event.description && (
            <>
              <h2 className="mb-4 text-[32px]">{e.about}</h2>
              <div lang={event.titleLang} className="max-w-[62ch] text-[18px] leading-[1.55] whitespace-pre-line [overflow-wrap:anywhere] lang-bn:leading-[1.7]">{event.description}</div>
            </>
          )}
        </section>
        {event.host && <section className="px-1.5 pt-2 lg:px-0">
          <h2 className="mb-4 text-[22px]">{fill(e.hostedBy, { host: event.host.name })}</h2>
          {event.host.verified && (
            <p className="flex items-center gap-2 font-semibold"><SealCheckIcon size={22} weight="fill" className="text-violet dark:text-lilac" aria-hidden />{e.verified}</p>
          )}
        </section>}
      </div>

      {similar.length > 0 && (
        <section className="mx-auto mt-12 max-w-[1440px] px-3.5 md:mt-18 md:px-10">
          <h2 className="mb-5 px-1.5 text-[32px] md:px-0 md:text-[44px]">{e.similar}</h2>
          <div className="grid gap-3.5 md:grid-cols-2 md:gap-4.5 xl:grid-cols-3">
            {similar.map((s) => <EventCard key={s.id} event={s} locale={locale} now={now} />)}
          </div>
          {sampleEventsEnabled() && <p className="mt-4 text-[14px] text-muted">{t.sample}</p>}
        </section>
      )}
    </Shell>
  );
}
