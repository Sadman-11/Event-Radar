import type { Metadata } from 'next';
import { TextPage } from '@/components/site/text-page';
import { href, type Locale } from '@/i18n';
import { about } from '@/i18n/pages';
import { GITHUB_URL } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: { absolute: about[locale].title }, description: about[locale].lead, alternates: { canonical: href(locale, '/about'), languages: { en: '/about', bn: '/bn/about' } } };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <TextPage locale={locale} path="/about" text={about[locale]} link={GITHUB_URL} />;
}
