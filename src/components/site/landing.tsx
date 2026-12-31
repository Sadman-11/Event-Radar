import type { Metadata } from 'next';
import Link from 'next/link';
import { DatePill } from '@/components/ds/date-pill';
import { NotchCard } from '@/components/ds/notch-card';
import { EventGrid } from '@/components/event/event-grid';
import { breadcrumbs, JsonLd } from '@/components/site/json-ld';
import { CityLinks, TypeLinks } from '@/components/site/places';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { landingCard, landingFilters, landingPath, landingText, placeName, worthIndexing, type Landing } from '@/lib/events/places';
import { homeData } from '@/lib/events/query';
import { publicEvents } from '@/lib/events/source';
import { addDays, dayKey, dayStart } from '@/lib/format';
import { pageMeta, SITE_NAME } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

/** `/?city=sylhet` shows the same list as `/sylhet`, so both use this and point to the second. */
export async function landingMeta(locale: Locale, landing: Landing): Promise<Metadata> {
  const now = new Date();
  const { metaTitle, lead } = landingText(landing, locale);
  return pageMeta({ locale, path: landingPath(landing), title: `${metaTitle} | ${SITE_NAME}`, absolute: true, description: lead, card: landingCard(landing), index: worthIndexing(landing, await publicEvents(now), now) });
}

/** What is on in one place over the next 30 days, all of it or one type. */
export async function LandingPage({ locale, landing }: { locale: Locale; landing: Landing }) {
  const m = getMessages(locale);
  const t = m.places;
  const now = new Date();
  const { place, category, names } = landing;
  const at = names ? { place, names } : { place };
  const { events } = await homeData(landingFilters(landing), now);
  const { title, lead } = landingText(landing, locale);
  const url = (path: string) => siteUrl() + href(locale, path);
  const cityTitle = landingText(at, locale).title;
  const listed = events.filter((e) => !e.teamOnly && !e.cancelled);

  return (
    <Shell locale={locale} path={landingPath(landing)} active="discover">
      <JsonLd
        data={{
          '@graph': [
            breadcrumbs([[SITE_NAME, url('/')], [cityTitle, url(landingPath({ place }))], ...(category ? [[title, url(landingPath(landing))] as [string, string]] : [])]),
            ...(listed.length > 0
              ? [{ '@type': 'ItemList', name: title, itemListElement: listed.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.title, url: url(`/e/${e.slug}`) })) }]
              : []),
          ],
        }}
      />
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <nav aria-label={t.path} className="px-1.5 md:px-0">
          <ol className="flex flex-wrap items-center">
            <li><Link href={href(locale, '/')} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">{m.nav.discover}</Link></li>
            {category && <li className="flex items-center"><span aria-hidden className="px-2.5">/</span><Link href={href(locale, landingPath({ place }))} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">{cityTitle}</Link></li>}
            <li className="flex items-center"><span aria-hidden className="px-2.5">/</span><span aria-current="page">{title}</span></li>
          </ol>
        </nav>
        <NotchCard
          as="section"
          color={category ?? 'brand'}
          corner="right"
          className="mt-1 rounded-[30px]! md:rounded-panel!"
          pill={<DatePill date={dayStart(dayKey(now))} end={dayStart(addDays(dayKey(now), 29))} locale={locale} />}
        >
          <div className="grid gap-4 px-5 pt-24 pb-7 md:px-11 md:pt-28 md:pb-11">
            <h1 className="max-w-[12em] text-[clamp(44px,6.4vw,92px)] leading-[0.94]! [overflow-wrap:anywhere] lang-bn:leading-[1.15]!">{title}</h1>
            <p className="max-w-[36em] text-[18px]">{lead}</p>
          </div>
        </NotchCard>
        <section aria-label={title} className="mt-4 md:mt-6">
          <EventGrid events={events} locale={locale} now={now} empty={m.empty.none} />
        </section>
        <section aria-labelledby="types-title" className="mt-12 md:mt-18">
          <h2 id="types-title" className="mb-5 text-[32px] md:text-[44px]">{fill(t.moreTypes, { place: placeName(place, locale, names) })}</h2>
          <TypeLinks locale={locale} place={place} current={category} />
        </section>
        <section aria-labelledby="cities-title" className="mt-12 md:mt-18">
          <h2 id="cities-title" className="mb-5 text-[32px] md:text-[44px]">{t.moreCities}</h2>
          <CityLinks locale={locale} category={category} except={place} />
        </section>
      </div>
    </Shell>
  );
}
