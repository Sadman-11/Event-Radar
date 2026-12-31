import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { chipClass } from '@/components/ds/button';
import { EventCard, placeText, priceText } from '@/components/ds/event-card';
import { CalendarBlankIcon, ClockIcon, LockSimpleIcon, MapPinIcon, SealCheckIcon, TicketIcon, UsersIcon, VideoCameraIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import { EventActions } from '@/components/event/actions';
import { OwnerTools } from '@/components/event/owner-tools';
import { EventPoster } from '@/components/event/poster';
import { breadcrumbs, JsonLd } from '@/components/site/json-ld';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale, type Messages } from '@/i18n';
import { createText } from '@/i18n/create';
import { hostPageText } from '@/i18n/host-page';
import { notifyText } from '@/i18n/notify';
import { googleCalendarUrl, outlookCalendarUrl, venueText } from '@/lib/calendar/links';
import { landingPath, landingText, type Landing } from '@/lib/events/places';
import { getEvent, similarEvents } from '@/lib/events/query';
import { eventAccess, getTeam, movedTo, myReminders, reviewNote } from '@/lib/events/source';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { cityName, eventState, type EventView } from '@/lib/events/types';
import { dayKey, formatDay, formatNumber, formatTime } from '@/lib/format';
import { pageMeta, shorten, SITE_NAME } from '@/lib/seo';
import { emailIsSetUp } from '@/lib/reminders/setup';
import { siteUrl } from '@/lib/site';
import { getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const event = await getEvent(slug, new Date());
  if (!event) return {};
  const t = getMessages(locale);
  const start = new Date(event.startsAt);
  const facts = `${formatDay(start, locale)}, ${event.allDay ? t.event.allDay : formatTime(start, locale)}. ${placeText(event, t, locale)}. ${priceText(event, t, locale)}.`;
  return pageMeta({ locale, path: `/e/${slug}`, title: event.title, description: shorten(`${facts} ${event.description}`), index: !event.id.startsWith('sample-') && !event.teamOnly && !event.unlisted });
}

/** "9:00 AM to 5:00 PM", and the last day as well when it ends on another one. */
function timeText(event: EventView, t: Messages['event'], locale: Locale): string {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const day = dayKey(start) === dayKey(end) ? null : formatDay(end, locale);
  if (event.allDay) return day ? fill(t.untilDay, { day }) : t.allDay;
  const times = { start: formatTime(start, locale), end: formatTime(end, locale) };
  return day ? fill(t.until, { ...times, day }) : fill(t.timeRange, times);
}

function structuredData(event: EventView, url: string, city: string | null, full: boolean) {
  const offer = { priceCurrency: 'BDT', url: event.registrationUrl ?? url, availability: `https://schema.org/${full ? 'SoldOut' : 'InStock'}` };
  return {
    '@type': 'Event',
    name: event.title,
    ...(event.description ? { description: event.description } : {}),
    image: [event.imageUrl ?? `${url}/opengraph-image`],
    inLanguage: event.titleLang,
    isAccessibleForFree: event.priceMax === 0,
    startDate: event.startsAt,
    endDate: event.endsAt,
    url,
    eventStatus: `https://schema.org/${event.cancelled ? 'EventCancelled' : event.previousStartsAt ? 'EventRescheduled' : 'EventScheduled'}`,
    ...(event.previousStartsAt ? { previousStartDate: event.previousStartsAt } : {}),
    eventAttendanceMode: `https://schema.org/${event.online ? 'OnlineEventAttendanceMode' : 'OfflineEventAttendanceMode'}`,
    location: event.online
      ? { '@type': 'VirtualLocation', url }
      : { '@type': 'Place', name: event.venue ?? event.area ?? city ?? 'Bangladesh', address: { '@type': 'PostalAddress', ...(event.area ? { streetAddress: event.area } : {}), ...(city ? { addressLocality: city } : {}), addressCountry: 'BD' } },
    ...(event.host ? { organizer: { '@type': 'Organization', name: event.host.name } } : {}),
    // A price of 0 tells search engines that it is free, so an unknown one is left out.
    ...(event.feeUnknown ? {} : { offers: event.priceMax > event.priceMin ? { '@type': 'AggregateOffer', lowPrice: event.priceMin, highPrice: event.priceMax, ...offer } : { '@type': 'Offer', price: event.priceMin, ...offer } }),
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
  if (!event || event.unlisted === 'rejected') {
    const moved = await movedTo(slug);
    if (moved && moved !== slug) permanentRedirect(href(locale, `/e/${moved}`));
  }
  if (!event) notFound();

  const t = getMessages(locale);
  const e = t.event;
  const state = eventState(event, now);
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const city = event.city ? cityName(event.city, t.cities, event.cityName, locale) : null;
  const url = siteUrl() + href(locale, `/e/${slug}`);
  const similar = await similarEvents(event, now);
  const team = await getTeam();
  const access = await eventAccess(event);
  const note = await reviewNote(event);
  const own = createText[locale].own;
  const hostSlug = event.host?.slug;
  // Sample hosts have no page of their own.
  const hostHref = hostSlug && !event.id.startsWith('sample-') ? href(locale, `/h/${hostSlug}`) : null;
  const [beforeHost, afterHost] = e.hostedBy.split('{host}');
  const left = event.capacity === null ? null : event.capacity - event.going;
  const maps = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: venueText(event, city) })}`;
  const place = event.city ?? 'bangladesh';
  const names = event.cityName ? { names: event.cityName } : {};
  const lists: Landing[] = [{ place, ...names }, { place, category: event.category, ...names }];
  const closes = event.registerBy ? new Date(event.registerBy) : null;
  const registerClosed = closes !== null && closes <= now;
  const steps: [string, string][] = [[SITE_NAME, siteUrl() + href(locale, '/')], ...lists.map((l): [string, string] => [landingText(l, locale).title, siteUrl() + href(locale, landingPath(l))]), [event.title, url]];

  return (
    <Shell locale={locale} path={`/e/${slug}`} tabBar={false}>
      {!event.teamOnly && !event.unlisted && <JsonLd data={{ '@graph': [structuredData(event, url, city, state === 'full'), breadcrumbs(steps)] }} />}
      <div className="mx-auto grid max-w-[1440px] gap-x-12 gap-y-6 px-3.5 md:px-10 lg:grid-cols-[minmax(0,7fr)_minmax(340px,5fr)] lg:gap-y-10">
        <EventPoster event={event} locale={locale} />

        <div className="grid content-start gap-6 px-1.5 lg:px-0 lg:pt-2">
          {event.unlisted && <Notice kind="info" title={own[event.unlisted]}>{own[`${event.unlisted}Body`]}{note && <><br /><strong>{fill(own.reason, { reason: note })}</strong></>}</Notice>}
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
              <p>{timeText(event, e, locale)}</p>
            </Fact>
            {closes && (state === 'open' || state === 'full') && (
              <Fact icon={<ClockIcon size={24} aria-hidden />} title={<time dateTime={closes.toISOString()}>{fill(registerClosed ? e.registerClosed : e.registerBy, { day: formatDay(closes, locale) })}</time>}>
                <p>{registerClosed ? e.registerClosedHint : formatTime(closes, locale)}</p>
              </Fact>
            )}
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
              {event.feeUnknown && <p>{e.feeHint}</p>}
            </Fact>
            <Fact icon={<UsersIcon size={24} aria-hidden />} title={event.going > 0 ? fill(e.going, { count: formatNumber(event.going, locale) }) : e.beFirst}>
              {state === 'open' && left !== null && <p>{fill(e.placesLeft, { count: formatNumber(left, locale) })}</p>}
            </Fact>
            {event.teamOnly && <Fact icon={<LockSimpleIcon size={24} aria-hidden />} title={e.teamOnly}><p>{e.teamOnlyHint}</p></Fact>}
          </ul>
          {!event.unlisted && <EventActions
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
            registerClosed={registerClosed}
            pageUrl={event.websiteUrl}
            moreHref={href(locale, '/')}
            reminders={await myReminders(event)}
            notify={notifyText[locale]}
            accountHref={href(locale, '/account#reminders')}
            hostNote={hostSlug ? hostPageText[locale].seesName : undefined}
            emailOn={emailIsSetUp() && ((await getViewer())?.emailReminders ?? false)}
            links={{ google: googleCalendarUrl(event, url, city), outlook: outlookCalendarUrl(event, url, city), ics: href(locale, `/e/${slug}/calendar.ics`) }}
          />}
          <OwnerTools event={event} access={access} locale={locale} />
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
          <h2 className="mb-4 text-[22px] [overflow-wrap:anywhere]">
            {beforeHost}
            {hostHref ? <Link href={hostHref} className="inline-flex min-h-11 items-center underline decoration-2 underline-offset-4">{event.host.name}</Link> : event.host.name}
            {afterHost}
          </h2>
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
      <nav aria-label={t.footer.explore} className="mx-auto mt-6 flex max-w-[1440px] flex-wrap gap-2 px-3.5 md:gap-2.5 md:px-10">
        {lists.map((l) => <Link key={landingPath(l)} href={href(locale, landingPath(l))} className={chipClass(false)}>{landingText(l, locale).title}</Link>)}
      </nav>
    </Shell>
  );
}
