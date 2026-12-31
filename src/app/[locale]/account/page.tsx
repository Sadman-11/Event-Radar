import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { deleteAccount, saveName } from '@/app/actions';
import { ActionForm } from '@/components/account/action-form';
import { ConfirmAction } from '@/components/account/confirm-action';
import { SignOut } from '@/components/account/sign-out';
import { ButtonLink } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { ReminderSettings } from '@/components/reminders/settings';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { hostText } from '@/i18n/host';
import { notifyText } from '@/i18n/notify';
import { emailIsSetUp } from '@/lib/reminders/setup';
import { getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getMessages((await params).locale).account.title, robots: { index: false } };
}

export default async function AccountPage({ params }: Props) {
  const { locale } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(href(locale, `/sign-in?next=${encodeURIComponent(href(locale, '/account'))}`));
  const m = getMessages(locale);
  const t = m.account;
  const notify = notifyText[locale];
  return (
    <Shell locale={locale} path="/account">
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <h1 className="mb-6 px-1.5 text-[clamp(44px,6vw,84px)]">{t.title}</h1>
        <section className="rounded-panel bg-paper p-5 md:p-9">
          <ActionForm action={saveName} submit={t.save} messages={m.answers} hidden={{ locale }} className="grid gap-6">
            <Field id="name" name="name" label={m.team.yourName} hint={m.team.yourNameHint} defaultValue={viewer.name ?? ''} maxLength={60} required autoComplete="name" />
          </ActionForm>
        </section>
        <section id="reminders" aria-labelledby="reminders-title" className="mt-3.5 scroll-mt-4 rounded-panel bg-paper p-5 md:p-9">
          <h2 id="reminders-title" className="text-[32px]">{notify.title}</h2>
          <p className="mt-2 mb-5 max-w-[36em]">{notify.lead}</p>
          <ReminderSettings t={notify} email={viewer.emailReminders} emailReady={emailIsSetUp()} />
        </section>
        <section className="mt-3.5 grid gap-5 rounded-panel bg-paper p-5 md:p-9">
          {viewer.email && <p className="[overflow-wrap:anywhere]">{fill(t.signedIn, { email: viewer.email })}</p>}
          <div className="flex flex-wrap gap-2.5">
            {viewer.role !== 'member' && <ButtonLink size="sm" variant="brand" href="/admin">{t.admin}</ButtonLink>}
            <ButtonLink size="sm" variant="line" href={href(locale, '/host')}>{hostText[locale].title}</ButtonLink>
            <SignOut locale={locale} label={t.signOut} />
            <ConfirmAction action={deleteAccount} label={t.delete} title={t.deleteTitle} body={t.deleteBody} confirm={t.deleteConfirm} closeLabel={m.filters.close} messages={m.answers} hidden={{ locale }} />
          </div>
        </section>
      </div>
    </Shell>
  );
}
