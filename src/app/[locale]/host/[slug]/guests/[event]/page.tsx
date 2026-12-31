import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { ButtonLink, buttonClass } from '@/components/ds/button';
import { Shell } from '@/components/site/shell';
import { fill, href, type Locale } from '@/i18n';
import { hostText } from '@/i18n/host';
import { getEvent } from '@/lib/events/query';
import { formatDay, formatNumber } from '@/lib/format';
import { guestList, myHosts } from '@/lib/hosts-data';
import { getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale; slug: string; event: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: hostText[(await params).locale].guestTitle, robots: { index: false } };
}

export default async function GuestsPage({ params }: Props) {
  const { locale, slug, event: eventSlug } = await params;
  const path = `/host/${slug}/guests/${eventSlug}`;
  if (!(await getViewer())) redirect(href(locale, `/sign-in?next=${encodeURIComponent(href(locale, path))}`));
  const host = (await myHosts()).find((h) => h.slug === slug && !h.suspended);
  const event = host ? await getEvent(eventSlug, new Date()) : null;
  if (!host || !event || event.host?.slug !== slug) notFound();
  const t = hostText[locale];
  const guests = await guestList(event.id);
  const more = Math.max(0, event.going - guests.length);
  return (
    <Shell locale={locale} path={path}>
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <h1 className="mb-2 px-1.5 text-[clamp(40px,6vw,72px)]">{t.guestTitle}</h1>
        <p lang={event.titleLang} className="px-1.5 text-[18px] font-bold [overflow-wrap:anywhere]">{event.title}</p>
        <p className="px-1.5">{event.going === 1 ? t.totalOne : fill(t.going, { count: formatNumber(event.going, locale) })}</p>
        <div className="my-4 flex flex-wrap gap-2.5">
          {guests.length > 0 && <a href={href(locale, `${path}/csv`)} download className={buttonClass({ variant: 'brand' })}>{t.csv}</a>}
          <ButtonLink variant="line" href={href(locale, `/host/${slug}`)}>{t.back}</ButtonLink>
        </div>
        <section className="rounded-panel bg-paper p-5 md:p-9">
          {guests.length === 0 ? (
            <p>{t.guestNone}</p>
          ) : (
            <ul className="grid gap-3">
              {guests.map((g, i) => (
                <li key={i} className="[overflow-wrap:anywhere]">
                  <span className="font-bold">{g.name || t.unnamed}</span>
                  <span className="block text-[14px]">{fill(t.since, { day: formatDay(new Date(g.joined_at), locale) })}</span>
                </li>
              ))}
            </ul>
          )}
          {more > 0 && <p className="mt-4">{more === 1 ? t.hiddenOne : fill(t.hidden, { count: formatNumber(more, locale) })}</p>}
        </section>
      </div>
    </Shell>
  );
}
