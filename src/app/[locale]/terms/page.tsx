import type { Metadata } from 'next';
import { TextPage } from '@/components/site/text-page';
import { href, type Locale } from '@/i18n';
import { terms } from '@/i18n/pages';
import { GITHUB_URL } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: terms[locale].title, description: terms[locale].lead, alternates: { canonical: href(locale, '/terms'), languages: { en: '/terms', bn: '/bn/terms' } } };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <TextPage locale={locale} path="/terms" text={terms[locale]} link={`${GITHUB_URL}/issues`} />;
}
