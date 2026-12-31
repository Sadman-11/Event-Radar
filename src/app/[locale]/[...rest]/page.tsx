import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { landingMeta, LandingPage } from '@/components/site/landing';
import type { Locale } from '@/i18n';
import { addedCities } from '@/lib/events/cities';
import { parseLanding } from '@/lib/events/places';

type Props = { params: Promise<{ locale: Locale; rest: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, rest } = await params;
  const landing = parseLanding(rest) ?? parseLanding(rest, await addedCities());
  if (!landing) return {};
  return landingMeta(locale, landing);
}

export default async function RestPage({ params }: Props) {
  const { locale, rest } = await params;
  const landing = parseLanding(rest) ?? parseLanding(rest, await addedCities());
  if (!landing) notFound();
  return <LandingPage locale={locale} landing={landing} />;
}
