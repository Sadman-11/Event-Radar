import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ds/button';
import { EventRow } from '@/components/ds/event-card';
import { ArrowSquareOutIcon, SealCheckIcon } from '@/components/ds/icons';
import { EventGrid } from '@/components/event/event-grid';
import { FollowButton } from '@/components/host/follow-button';
import { JsonLd } from '@/components/site/json-ld';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { hostPageText } from '@/i18n/host-page';
import { getHost, hostEvents } from '@/lib/events/source';
import { formatNumber } from '@/lib/format';
import { pageMeta, shorten } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const host = await getHost(slug);
  if (!host) return {};
  const description = shorten(host.about || fill(hostPageText[locale].meta, { name: host.name }));
  return pageMeta({ locale, path: `/h/${host.slug}`, title: host.name, description, card: 'about' });
}

const bangla = (text: string) => (/[\u0980-\u09ff]/.test(text) ? 'bn' : 'en');

export default async function HostPage({ params }: Props) {
  const { locale, slug } = await params;
  const host = await getHost(slug);
  if (!host) notFound();

  const now = new Date();
  const t = getMessages(locale);
  const own = hostPageText[locale];
  const { upcoming, past } = await hostEvents(host.slug, now);
  const url = siteUrl() + href(locale, `/h/${host.slug}`);

  return (
    <Shell locale={locale} path={`/h/${host.slug}`}>
      <JsonLd
        data={{
          '@type': 'Organization',
          name: host.name,
          url,
          ...(host.about ? { description: host.about } : {}),
          ...(host.logo_url ? { logo: host.logo_url } : {}),
          ...(host.website ? { sameAs: [host.website] } : {}),
        }}
      />
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <header className="grid justify-items-start gap-4 rounded-panel bg-paper px-6 py-8 md:px-11 md:py-12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {host.logo_url && <img src={host.logo_url} alt="" className="size-24 rounded-field object-contain" />}
          <h1 lang={bangla(host.name)} className="max-w-full text-[clamp(40px,6vw,84px)] leading-[0.98]! [overflow-wrap:anywhere] lang-bn:leading-[1.16]!">{host.name}</h1>
          {host.verified && (
            <p className="flex items-center gap-2 font-semibold"><SealCheckIcon size={22} weight="fill" className="text-violet dark:text-lilac" aria-hidden />{t.event.verified}</p>
          )}
          {host.about && <p lang={bangla(host.about)} className="max-w-[62ch] text-[18px] leading-[1.55] whitespace-pre-line [overflow-wrap:anywhere] lang-bn:leading-[1.7]">{host.about}</p>}
          {host.website && (
            <a href={host.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
              <ArrowSquareOutIcon size={22} aria-hidden />
              {own.website}
            </a>
          )}
          {host.followers > 0 && <p className="font-semibold">{host.followers === 1 ? own.oneFollower : fill(own.followers, { count: formatNumber(host.followers, locale) })}</p>}
          <div className="flex flex-wrap items-start gap-3">
            <FollowButton hostId={host.id} following={host.following} t={{ follow: own.follow, following: own.following, followFailed: own.followFailed }} />
            {host.mine && <ButtonLink size="lg" variant="line" href={href(locale, `/host/${host.slug}`)}>{own.manage}</ButtonLink>}
          </div>
        </header>

        <section className="mt-10 md:mt-14">
          <h2 className="mb-5 px-1.5 text-[32px] md:px-0 md:text-[44px]">{own.upcoming}</h2>
          {upcoming.length > 0 ? <EventGrid events={upcoming} locale={locale} now={now} empty={own.none} /> : <p className="px-1.5 text-[18px] md:px-0">{own.none}</p>}
        </section>

        {past.length > 0 && (
          <section className="mt-10 md:mt-14">
            <h2 className="mb-5 px-1.5 text-[32px] md:px-0">{own.past}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {past.map((e) => <EventRow key={e.id} event={e} locale={locale} />)}
            </div>
          </section>
        )}
        <p className="mt-8">
          <Link href={href(locale, '/')} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t.event.moreDates}</Link>
        </p>
      </div>
    </Shell>
  );
}
