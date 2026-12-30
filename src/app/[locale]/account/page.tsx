import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { deleteAccount, saveName, signOut } from '@/app/actions';
import { ActionForm } from '@/components/account/action-form';
import { ConfirmAction } from '@/components/account/confirm-action';
import { Button } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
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
  return (
    <Shell locale={locale} path="/account">
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <h1 className="mb-6 px-1.5 text-[clamp(44px,6vw,84px)]">{t.title}</h1>
        <section className="rounded-panel bg-paper p-5 md:p-9">
          <ActionForm action={saveName} submit={t.save} messages={m.answers} hidden={{ locale }} className="grid gap-6">
            <Field id="name" name="name" label={m.team.yourName} hint={m.team.yourNameHint} defaultValue={viewer.name ?? ''} maxLength={60} required autoComplete="name" />
          </ActionForm>
        </section>
        <section className="mt-3.5 grid gap-5 rounded-panel bg-paper p-5 md:p-9">
          {viewer.email && <p className="[overflow-wrap:anywhere]">{fill(t.signedIn, { email: viewer.email })}</p>}
          <div className="flex flex-wrap gap-2.5">
            <form action={signOut}>
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" size="sm">{t.signOut}</Button>
            </form>
            <ConfirmAction action={deleteAccount} label={t.delete} title={t.deleteTitle} body={t.deleteBody} confirm={t.deleteConfirm} closeLabel={m.filters.close} messages={m.answers} hidden={{ locale }} />
          </div>
        </section>
      </div>
    </Shell>
  );
}
