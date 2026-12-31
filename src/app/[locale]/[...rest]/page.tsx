import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ds/button';
import { landingMeta, LandingPage } from '@/components/site/landing';
import { Shell } from '@/components/site/shell';
import { getMessages, href, type Locale } from '@/i18n';
import { parseLanding } from '@/lib/events/places';

type Props = { params: Promise<{ locale: Locale; rest: string[] }> };

/** Pages the navigation already points to, which later phases build. Each one leaves this list when it exists. */
const PLANNED: Record<string, 'calendar' | 'me' | 'create' | undefined> = { calendar: 'calendar', me: 'me', create: 'create' };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, rest } = await params;
  const landing = parseLanding(rest);
  if (!landing) return { title: getMessages(locale).soon.title, robots: { index: false } };
  return landingMeta(locale, landing);
}

export default async function RestPage({ params }: Props) {
  const { locale, rest } = await params;
  const landing = parseLanding(rest);
  if (landing) return <LandingPage locale={locale} landing={landing} />;
  const path = rest.join('/');
  if (!(path in PLANNED)) notFound();
  const t = getMessages(locale).soon;
  return (
    <Shell locale={locale} path={`/${path}`} active={PLANNED[path]}>
      <div className="mx-auto grid max-w-[1440px] justify-items-start gap-5 px-5 pt-12 pb-8 md:px-10 md:pt-18">
        <h1 className="text-[clamp(44px,7vw,104px)]">{t.title}</h1>
        <p className="max-w-[30em] text-[18px]">{t.body}</p>
        <ButtonLink href={href(locale, '/')}>{t.cta}</ButtonLink>
      </div>
    </Shell>
  );
}
