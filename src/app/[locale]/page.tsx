import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink, buttonClass, chipClass } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { EventRow } from '@/components/ds/event-card';
import { MagnifyingGlassIcon } from '@/components/ds/icons';
import { NotchCard } from '@/components/ds/notch-card';
import { WeekChart } from '@/components/ds/week-chart';
import { EventGrid } from '@/components/event/event-grid';
import { FilterSheet } from '@/components/site/filters';
import { JsonLd } from '@/components/site/json-ld';
import { landingMeta } from '@/components/site/landing';
import { CityLinks, TypeLinks } from '@/components/site/places';
import { Shell } from '@/components/site/shell';
import { bnInCity } from '@/i18n/bn';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { addedCities, cityLabels } from '@/lib/events/cities';
import { bnIn } from '@/lib/events/places';
import { filterQuery, homeData, parseFilters, teamEvents } from '@/lib/events/query';
import { cityName, PUBLIC_CATEGORIES, type City } from '@/lib/events/types';
import { addDays, dayStart, formatDay, formatNumber, isWeekend } from '@/lib/format';
import { pageMeta, SITE_NAME } from '@/lib/seo';
import { GITHUB_URL, siteUrl } from '@/lib/site';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** "Next 30 days / in Bangladesh", or "This week / in Khulna" for somebody who chose that. */
function headline(city: string, show: 'month' | 'week' | 'deadlines', locale: Locale, added?: City): [string, string] {
  const t = getMessages(locale);
  if (locale === 'bn') return [city === 'all' ? t.home.allPlaces : (bnInCity[city] ?? (added ? bnIn(added.bn) : '')), show === 'deadlines' ? t.home.deadlines : show === 'week' ? 'এই সপ্তাহে' : 'আগামী ৩০ দিনে'];
  const name = city === 'all' ? t.home.allPlaces : cityName(city, t.cities, added, locale);
  return [show === 'deadlines' ? t.home.deadlines : show === 'week' ? 'This week' : 'Next 30 days', `in ${name}`];
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = getMessages(locale).seo;
  const added = await addedCities();
  const f = parseFilters(await searchParams, added.map((c) => c.slug));
  // The layout's title template skips a page in its own folder, so this one adds the name itself.
  const home = { locale, path: '/', title: `${t.home} | ${SITE_NAME}`, absolute: true, description: t.homeBody, card: 'home' };
  // A search or a single day is only of use to the person who asked for it.
  if (f.q || f.day || f.range || f.price || f.place || f.sort) return pageMeta({ ...home, index: false });
  // A city or a type has a page of its own, and that is the one to find.
  if (!f.city && !f.category) return pageMeta(home);
  const names = added.find((c) => c.slug === f.city);
  return landingMeta(locale, { place: f.city ?? 'bangladesh', ...(f.category ? { category: f.category } : {}), ...(names ? { names } : {}) });
}

/** Who runs the site and how to search it. */
function siteData() {
  const url = siteUrl();
  return {
    '@graph': [
      {
        '@type': 'WebSite', '@id': `${url}/#website`, url, name: SITE_NAME, alternateName: ['EventRadar', 'ইভেন্ট রাডার'], inLanguage: ['en', 'bn'], publisher: { '@id': `${url}/#organization` },
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${url}/?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
      },
      { '@type': 'Organization', '@id': `${url}/#organization`, name: SITE_NAME, url, logo: `${url}/brand/icon-512.png`, sameAs: [GITHUB_URL] },
    ],
  };
}

/** More than this belongs in the calendar. */
const SOON = 48;
const LATER = 30;

export default async function HomePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const t = getMessages(locale);
  const now = new Date();
  const added = await addedCities();
  const filters = parseFilters(await searchParams, added.map((c) => c.slug));
  const { week, events, later: allLater, closing, otherCities } = await homeData(filters, now);
  const team = (await teamEvents(now)).filter((e) => !e.cancelled).slice(0, 3);
  const filtered = Boolean(filters.category || filters.day || filters.range || filters.price || filters.place || filters.q);
  const weekend = filtered || closing ? [] : week.filter((d) => isWeekend(d.key)).flatMap((d) => d.events);
  // Somebody who asked for a day, a price or a word wants only that.
  const later = filters.day || filters.range || filters.price || filters.place || filters.q || closing ? [] : allLater;
  const thisWeek = Boolean(filters.range || filters.day);
  const lastDay = thisWeek ? week[6]!.key : addDays(week[0]!.key, closing ? 59 : 29);
  const [line1, line2] = headline(filters.city ?? 'all', thisWeek ? 'week' : closing ? 'deadlines' : 'month', locale, added.find((c) => c.slug === filters.city));
  const sheetCount = [filters.range, filters.city, filters.price, filters.place].filter(Boolean).length;
  const longLine = Math.max(line1.length, line2.length) > 10;

  const listTitle = filters.q
    ? fill(t.home.results, { q: filters.q })
    : filters.day
      ? formatDay(dayStart(filters.day), locale)
      : filters.range === 'today'
        ? t.filters.today
        : filters.range === 'weekend'
          ? t.home.weekend
          : filters.range === 'week'
            ? t.home.nextUp
            : closing
              ? t.home.deadlines
              : t.filters.month;

  return (
    <Shell locale={locale} path={filterQuery(filters)} active="discover">
      {!filtered && !filters.city && <JsonLd data={siteData()} />}
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <NotchCard
          as="section"
          color="brand"
          corner="right"
          className="rounded-[30px]! md:rounded-panel!"
          pill={
            <>
              <DatePill date={dayStart(week[0]!.key)} end={dayStart(lastDay)} locale={locale} size="sm" className="md:hidden!" />
              <DatePill date={dayStart(week[0]!.key)} end={dayStart(lastDay)} locale={locale} className="hidden! md:inline-flex!" />
            </>
          }
        >
          <div className="grid gap-10 px-5 pt-20 pb-5 md:px-11 md:pt-24 md:pb-10 lg:grid-cols-[1fr_auto] lg:items-end lg:pt-12">
            <div className="min-w-0">
              <h1 className={`leading-[0.92]! tracking-[-0.012em]! lang-bn:leading-[1.12]! lang-bn:tracking-normal! ${longLine ? 'text-[clamp(44px,6.4vw,84px)]' : 'text-[clamp(52px,8vw,104px)]'}`}>
                {line1}{' '}
                <br />
                {line2}
              </h1>
              <form action={href(locale, '/')} role="search" className="mt-6 flex h-14 max-w-[460px] items-center gap-3 rounded-full bg-paper pr-1.5 pl-5 text-ink md:mt-7.5">
                <MagnifyingGlassIcon size={20} weight="bold" className="flex-none max-sm:hidden" aria-hidden />
                <label className="sr-only" htmlFor="q">{t.nav.search}</label>
                {filters.category && <input type="hidden" name="category" value={filters.category} />}
                {filters.city && <input type="hidden" name="city" value={filters.city} />}
                {filters.sort && <input type="hidden" name="sort" value={filters.sort} />}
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
          <FilterSheet action={href(locale, '/')} filters={filters} t={t.filters} cities={{ ...t.cities, ...(await cityLabels(locale)) }} count={sheetCount ? formatNumber(sheetCount, locale) : ''} />
        </nav>

        <nav aria-label={t.filters.sort} className="mb-4 flex rounded-full bg-paper p-1 sm:w-fit md:mb-5">
          {([[undefined, t.filters.byDate], ['closing', t.filters.byDeadline]] as const).map(([sort, label]) => (
            <Link
              key={label}
              scroll={false}
              href={href(locale, filterQuery(filters, { sort }))}
              aria-current={filters.sort === sort ? 'true' : undefined}
              className={`inline-flex h-11 flex-auto items-center justify-center rounded-full px-4 text-[16px] font-semibold whitespace-nowrap sm:px-5 ${filters.sort === sort ? 'bg-ink text-on-ink' : 'text-ink'}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <section aria-labelledby="list-title">
          <div className={filtered ? 'mb-5 flex flex-wrap items-center justify-between gap-3' : ''}>
            <h2 id="list-title" className={filtered ? 'text-[32px] [overflow-wrap:anywhere]' : 'sr-only'}>{listTitle}</h2>
            {filtered && <ButtonLink variant="line" size="sm" href={href(locale, filterQuery({ sort: filters.sort }))}>{t.home.showAll}</ButtonLink>}
          </div>
          {closing && closing.open.length === 0 && closing.unknown.length + closing.closed.length > 0 ? (
            <p className="text-[18px]">{t.home.noneOpen}</p>
          ) : (
            <EventGrid events={(closing?.open ?? events).slice(0, SOON)} locale={locale} now={now} deadline={closing !== null} empty={filtered ? t.empty.filtered : t.empty.none} />
          )}
          {(closing?.open ?? events).length > SOON && <ButtonLink variant="line" href={href(locale, '/calendar')} className="mt-5 max-md:w-full">{t.home.laterMore}</ButtonLink>}
        </section>

        {closing && closing.unknown.length > 0 && (
          <section aria-labelledby="unknown-title" className="mt-12 md:mt-18">
            <h2 id="unknown-title" className="mb-2 text-[32px] md:text-[44px]">{t.home.noDeadline}</h2>
            <p className="mb-5 text-[18px]">{t.home.noDeadlineBody}</p>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {closing.unknown.slice(0, LATER).map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
            {closing.unknown.length > LATER && <ButtonLink variant="line" href={href(locale, '/calendar')} className="mt-5 max-md:w-full">{t.home.laterMore}</ButtonLink>}
          </section>
        )}

        {closing && closing.closed.length > 0 && (
          <section aria-labelledby="closed-title" className="mt-12 md:mt-18">
            <h2 id="closed-title" className="mb-5 text-[32px] md:text-[44px]">{t.home.closed}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {closing.closed.slice(0, LATER).map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
          </section>
        )}

        {weekend.length > 0 && (
          <section aria-labelledby="weekend-title" className="mt-12 md:mt-18">
            <h2 id="weekend-title" className="mb-5 text-[32px] md:text-[44px]">{t.home.weekend}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {weekend.map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
          </section>
        )}

        {later.length > 0 && (
          <section aria-labelledby="later-title" className="mt-12 md:mt-18">
            <h2 id="later-title" className="mb-2 text-[32px] md:text-[44px]">{t.home.later}</h2>
            <p className="mb-5 text-[18px]">{t.home.laterBody}</p>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {later.slice(0, LATER).map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
            {later.length > LATER && <ButtonLink variant="line" href={href(locale, '/calendar')} className="mt-5 max-md:w-full">{t.home.laterMore}</ButtonLink>}
          </section>
        )}

        {!filtered && (
          <section aria-labelledby="browse-title" className="mt-12 md:mt-18">
            <h2 id="browse-title" className="mb-3 text-[32px] md:text-[44px]">{t.seo.browse}</h2>
            <p className="mb-6 max-w-[38em] text-[18px]">{t.seo.browseBody}</p>
            <TypeLinks locale={locale} place="bangladesh" />
            <div className="mt-4 md:mt-5">
              <CityLinks locale={locale} counts={Object.fromEntries(otherCities.map((c) => [c.city, c.count]))} />
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}
