import type { Metadata } from 'next';
import { TextPage } from '@/components/site/text-page';
import type { Locale } from '@/i18n';
import { privacy } from '@/i18n/pages';
import { pageMeta } from '@/lib/seo';
import { GITHUB_URL } from '@/lib/site';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta({ locale, path: '/privacy', title: privacy[locale].title, description: privacy[locale].lead, card: 'about' });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  return <TextPage locale={locale} path="/privacy" text={privacy[locale]} link={`${GITHUB_URL}/issues`} />;
}
