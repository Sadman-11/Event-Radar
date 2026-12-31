import type { Metadata } from 'next';
import { TextPage } from '@/components/site/text-page';
import type { Locale } from '@/i18n';
import { guide } from '@/i18n/pages';
import { pageMeta } from '@/lib/seo';
import { GITHUB_URL } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta({ locale, path: '/guide', title: guide[locale].title, description: guide[locale].lead, card: 'about' });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <TextPage locale={locale} path="/guide" text={guide[locale]} link={`${GITHUB_URL}/issues`} />;
}
