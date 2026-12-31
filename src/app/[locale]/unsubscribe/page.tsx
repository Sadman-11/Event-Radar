import type { Metadata } from 'next';
import { Unsubscribe } from '@/components/reminders/unsubscribe';
import { Shell } from '@/components/site/shell';
import type { Locale } from '@/i18n';
import { notifyText } from '@/i18n/notify';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// The address holds the key to somebody's email setting, so it is not passed on.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: notifyText[(await params).locale].unsubscribe.title, robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

export default async function UnsubscribePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { t: token } = await searchParams;
  return (
    <Shell locale={locale} path="/unsubscribe">
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <section className="rounded-panel bg-paper p-6 md:p-11">
          <Unsubscribe token={typeof token === 'string' ? token : ''} t={notifyText[locale].unsubscribe} />
        </section>
      </div>
    </Shell>
  );
}
