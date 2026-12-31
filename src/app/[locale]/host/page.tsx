import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createHost } from '@/app/host-actions';
import { ActionForm } from '@/components/account/action-form';
import { Field, TextArea } from '@/components/ds/field';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { hostText } from '@/i18n/host';
import { formatNumber } from '@/lib/format';
import { myHosts } from '@/lib/hosts-data';
import { getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: hostText[(await params).locale].title, robots: { index: false } };
}

export default async function HostsPage({ params }: Props) {
  const { locale } = await params;
  if (!(await getViewer())) redirect(href(locale, `/sign-in?next=${encodeURIComponent(href(locale, '/host'))}`));
  const m = getMessages(locale);
  const t = hostText[locale];
  const hosts = await myHosts();
  return (
    <Shell locale={locale} path="/host">
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <h1 className="mb-3 px-1.5 text-[clamp(44px,6vw,84px)]">{t.title}</h1>
        <p className="mb-6 px-1.5 text-[18px]">{t.lead}</p>
        {hosts.length === 0 ? (
          <p className="rounded-panel bg-paper p-5 md:p-9">{t.none}</p>
        ) : (
          <ul className="grid gap-3">
            {hosts.map((h) => (
              <li key={h.id} className="relative rounded-card bg-paper p-5">
                <h2 className="text-[22px] [overflow-wrap:anywhere]">
                  <Link href={href(locale, `/host/${h.slug}`)} className="after:absolute after:inset-0 after:rounded-card">{h.name}</Link>
                </h2>
                <p className="mt-1 text-[14px] font-semibold">{h.suspended ? t.suspendedTitle : h.verified ? m.event.verified : t.waitingCheck}</p>
                <p className="text-[14px]">{Number(h.followers) === 1 ? t.followersOne : fill(t.followers, { count: formatNumber(Number(h.followers), locale) })}</p>
              </li>
            ))}
          </ul>
        )}
        <section aria-labelledby="start-title" className="mt-3.5 rounded-panel bg-paper p-5 md:p-9">
          <h2 id="start-title" className="text-[32px]">{t.start}</h2>
          <p className="mt-2 mb-5 max-w-[36em]">{t.startHint}</p>
          <ActionForm action={createHost} submit={t.start} variant="brand" messages={t.answers} hidden={{ locale }} className="grid gap-6">
            <Field id="name" name="name" label={t.name} maxLength={80} required autoComplete="organization" />
            <Field id="about" label={t.about}>
              <TextArea id="about" name="about" maxLength={2000} rows={4} />
            </Field>
            <Field id="website" name="website" label={t.website} type="url" inputMode="url" autoComplete="off" />
          </ActionForm>
        </section>
      </div>
    </Shell>
  );
}
