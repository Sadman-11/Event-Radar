import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink, buttonClass, chipClass } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { EventCard, EventRow, TicketCard } from '@/components/ds/event-card';
import { MagnifyingGlassIcon } from '@/components/ds/icons';
import { NotchCard } from '@/components/ds/notch-card';
import { WeekChart } from '@/components/ds/week-chart';
import { FilterSheet } from '@/components/site/filters';
import { Shell } from '@/components/site/shell';
import { bnInCity } from '@/i18n/bn';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { placeEvents } from '@/lib/events/layout';
import { filterQuery, homeData, parseFilters, teamEvents } from '@/lib/events/query';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { PUBLIC_CATEGORIES } from '@/lib/events/types';
import { dayStart, formatDay, formatNumber, isWeekend } from '@/lib/format';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const md = { 6: 'md:col-span-6', 12: 'md:col-span-12' } as const;
const xl = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 5: 'xl:col-span-5', 7: 'xl:col-span-7' } as const;

function headline(city: string, locale: Locale): [string, string] {
  const t = getMessages(locale);
  if (locale === 'bn') return [city === 'all' ? t.home.allPlaces : (bnInCity[city] ?? ''), 'এই সপ্তাহে'];
  const name = city === 'all' ? t.home.allPlaces : t.cities[city as keyof typeof t.cities];
  return ['This week', `in ${name}`];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: headline('dhaka', locale).join(' '), alternates: { canonical: href(locale, '/'), languages: { en: '/', bn: '/bn' } } };
}

export default async function HomePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const t = getMessages(locale);
  const now = new Date();
  const filters = parseFilters(await searchParams);
  const { week, events, otherCities } = await homeData(filters, now);
  const placed = placeEvents(events);
  const team = (await teamEvents(now)).filter((e) => !e.cancelled).slice(0, 3);
  const filtered = Boolean(filters.category || filters.day || filters.range || filters.price || filters.place || filters.q);
  const weekend = filtered ? [] : week.filter((d) => isWeekend(d.key)).flatMap((d) => d.events);
  const [line1, line2] = headline(filters.city ?? 'dhaka', locale);
  const sheetCount = [filters.range, filters.city, filters.price, filters.place].filter(Boolean).length;
  const longCity = line2.length > 12;

  const listTitle = filters.q
    ? fill(t.home.results, { q: filters.q })
    : filters.day
      ? formatDay(dayStart(filters.day), locale)
      : filters.range === 'today'
        ? t.filters.today
        : filters.range === 'weekend'
          ? t.home.weekend
          : filters.range === 'month'
            ? t.filters.month
            : t.home.nextUp;

  return (
    <Shell locale={locale} path={filterQuery(filters)} active="discover">
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <NotchCard
          as="section"
          color="brand"
          corner="right"
          className="rounded-[30px]! md:rounded-panel!"
          pill={
            <>
              <DatePill date={dayStart(week[0]!.key)} end={dayStart(week[6]!.key)} locale={locale} size="sm" className="md:hidden!" />
              <DatePill date={dayStart(week[0]!.key)} end={dayStart(week[6]!.key)} locale={locale} className="hidden! md:inline-flex!" />
            </>
          }
        >
          <div className="grid gap-10 px-5 pt-20 pb-5 md:px-11 md:pt-24 md:pb-10 lg:grid-cols-[1fr_auto] lg:items-end lg:pt-12">
            <div className="min-w-0">
              <h1 className={`leading-[0.92]! tracking-[-0.012em]! lang-bn:leading-[1.12]! lang-bn:tracking-normal! ${longCity ? 'text-[clamp(44px,6.4vw,84px)]' : 'text-[clamp(52px,8vw,104px)]'}`}>
                {line1}{' '}
                <br />
                {line2}
              </h1>
              <form action={href(locale, '/')} role="search" className="mt-6 flex h-14 max-w-[460px] items-center gap-3 rounded-full bg-paper pr-1.5 pl-5 text-ink md:mt-7.5">
                <MagnifyingGlassIcon size={20} weight="bold" className="flex-none max-sm:hidden" aria-hidden />
                <label className="sr-only" htmlFor="q">{t.nav.search}</label>
                {filters.category && <input type="hidden" name="category" value={filters.category} />}
                {filters.city && <input type="hidden" name="city" value={filters.city} />}
                <input id="q" name="q" type="search" defaultValue={filters.q} placeholder={t.home.searchPlaceholder} className="h-full min-w-0 flex-1 bg-transparent text-ellipsis placeholder:text-muted focus:outline-none" />
                <button type="submit" aria-label={t.nav.search} className={buttonClass({ size: 'sm' }, 'max-sm:size-11 max-sm:px-0!')}>
                  <span className="max-sm:hidden">{t.nav.search}</span>
                  <MagnifyingGlassIcon size={20} weight="bold" className="sm:hidden" aria-hidden />
                </button>
              </form>
            </div>
            <div className="hidden w-[440px] lg:block xl:w-[454px]">
              <WeekChart week={week} filters={filters} locale={locale} />
            </div>
          </div>
        </NotchCard>

        {!filtered && team.length > 0 && (
          <section aria-labelledby="team-title" className="mt-8 mb-6 md:mt-12 md:mb-8">
            <div className="mb-4 flex items-center justify-between gap-4 px-1.5 md:mb-5 md:px-0">
              <h2 id="team-title" className="text-[32px] md:text-[44px]">{t.team.home}</h2>
              <ButtonLink variant="line" size="sm" href={href(locale, '/team')} className="hidden! md:inline-flex!">{t.team.all}</ButtonLink>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {team.map((e) => <EventRow key={e.id} event={e} locale={locale} team="stacked" />)}
            </div>
            <ButtonLink variant="line" href={href(locale, '/team')} className="mt-3 w-full md:hidden!">{t.team.all}</ButtonLink>
          </section>
        )}

        <nav aria-label={t.filters.title} className="rail -mx-3.5 [scroll-padding-inline:14px] md:[scroll-padding-inline:40px] gap-2 px-3.5 py-4 md:-mx-10 md:gap-2.5 md:px-10 md:pt-6 md:pb-5">
          <Link scroll={false} href={href(locale, filterQuery(filters, { category: undefined }))} aria-current={!filters.category ? 'true' : undefined} className={chipClass(!filters.category)}>
            {t.categories.all}
          </Link>
          {PUBLIC_CATEGORIES.map((c) => (
            <Link key={c} scroll={false} href={href(locale, filterQuery(filters, { category: c }))} aria-current={filters.category === c ? 'true' : undefined} className={chipClass(filters.category === c)}>
              {t.categories[c]}
            </Link>
          ))}
          <FilterSheet action={href(locale, '/')} filters={filters} t={t.filters} cities={t.cities} count={sheetCount ? formatNumber(sheetCount, locale) : ''} />
        </nav>

        <section aria-labelledby="list-title">
          <div className={filtered ? 'mb-5 flex flex-wrap items-center justify-between gap-3' : ''}>
            <h2 id="list-title" className={filtered ? 'text-[32px] [overflow-wrap:anywhere]' : 'sr-only'}>{listTitle}</h2>
            {filtered && <ButtonLink variant="line" size="sm" href={href(locale, '/')}>{t.home.showAll}</ButtonLink>}
          </div>
          {placed.length === 0 ? (
            <div className="grid justify-items-start gap-4 rounded-panel bg-paper px-6 py-10 md:px-11 md:py-14">
              <h3 className="text-[44px]">{t.empty.title}</h3>
              <p className="max-w-[32em] text-[18px]">{filtered ? t.empty.filtered : t.empty.none}</p>
              <ButtonLink variant="brand" href={href(locale, '/create')}>{t.empty.cta}</ButtonLink>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:gap-4.5">
              {placed.map(({ event, shape, md: m, xl: x }) =>
                shape === 'ticket' ? (
                  <TicketCard key={event.id} event={event} locale={locale} now={now} className={`${md[m]} ${xl[x]}`} />
                ) : (
                  <EventCard key={event.id} event={event} locale={locale} now={now} big={shape === 'big'} className={`${md[m]} ${xl[x]}`} />
                ),
              )}
            </div>
          )}
          {placed.length > 0 && sampleEventsEnabled() && <p className="mt-4 text-[14px] text-muted">{t.sample}</p>}
        </section>

        {weekend.length > 0 && (
          <section aria-labelledby="weekend-title" className="mt-12 md:mt-18">
            <h2 id="weekend-title" className="mb-5 text-[32px] md:text-[44px]">{t.home.weekend}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {weekend.map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
          </section>
        )}

        {!filtered && otherCities.length > 0 && (
          <section aria-labelledby="cities-title" className="mt-12 md:mt-18">
            <h2 id="cities-title" className="mb-5 text-[32px] md:text-[44px]">{t.home.cities}</h2>
            <ul className="flex flex-wrap gap-3">
              {otherCities.map(({ city, count }) => (
                <li key={city}>
                  <Link href={href(locale, filterQuery({ city, range: 'month' }))} className="flex min-h-16 items-center gap-3 rounded-full bg-paper px-6 py-4 transition-transform duration-150 active:scale-[0.98]">
                    <span className="font-display text-[22px] leading-none font-extrabold tracking-[-0.03em]">{t.cities[city]}</span>
                    <span className="text-muted">{count === 1 ? t.event.countOne : fill(t.event.countMany, { count: formatNumber(count, locale) })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Shell>
  );
}
