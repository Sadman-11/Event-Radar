import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signInWithEmail, signInWithGoogle } from '@/app/actions';
import { ActionForm } from '@/components/account/action-form';
import { DatePill } from '@/components/ds/date-pill';
import { Field } from '@/components/ds/field';
import { GoogleLogoIcon } from '@/components/ds/icons';
import { NotchCard } from '@/components/ds/notch-card';
import { Notice } from '@/components/ds/notice';
import { Shell } from '@/components/site/shell';
import { getMessages, href, type Locale } from '@/i18n';
import { supabaseEnv } from '@/lib/supabase/env';
import { getViewer, safePath } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getMessages((await params).locale).signIn.title, robots: { index: false } };
}

/** Google needs its own setup in Supabase, so the button only shows once that is done. */
async function googleIsOn(): Promise<boolean> {
  const env = supabaseEnv();
  if (!env) return false;
  try {
    const r = await fetch(`${env.url}/auth/v1/settings`, { headers: { apikey: env.key }, next: { revalidate: 600 }, signal: AbortSignal.timeout(4000) });
    const settings = (await r.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

export default async function SignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const query = await searchParams;
  const m = getMessages(locale);
  const t = m.signIn;
  const next = safePath(typeof query.next === 'string' ? query.next : null, href(locale, '/team'));
  if (await getViewer()) redirect(next);
  const google = await googleIsOn();
  const hidden = { locale, next };

  return (
    <Shell locale={locale} path={`/sign-in?${new URLSearchParams({ next })}`}>
      <div className="mx-auto grid max-w-[1440px] gap-3.5 px-3.5 md:gap-4.5 md:px-10 lg:grid-cols-[7fr_5fr]">
        <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={new Date()} locale={locale} />}>
          <div className="grid h-full content-end gap-5 px-5 pt-20 pb-7 md:px-11 md:pt-28 md:pb-11">
            <h1 className="text-[clamp(52px,8vw,104px)]">{t.title}</h1>
            <p className="max-w-[30em] text-[18px]">{t.lead}</p>
          </div>
        </NotchCard>
        <section className="grid content-center gap-5 rounded-panel bg-paper p-5 md:p-9">
          {query.error === 'link' && <Notice kind="error" title={m.answers.link} />}
          {supabaseEnv() ? (
            <>
              {google && (
                <>
                  <ActionForm action={signInWithGoogle} variant="line" messages={m.answers} hidden={hidden} submit={<><GoogleLogoIcon size={22} weight="bold" aria-hidden />{t.google}</>} />
                  <p className="text-center text-muted">{t.or}</p>
                </>
              )}
              <ActionForm action={signInWithEmail} variant="brand" submit={t.send} messages={m.answers} hidden={hidden} className="grid gap-6">
                <Field id="email" name="email" type="email" inputMode="email" autoComplete="email" label={t.email} hint={t.emailHint} maxLength={254} required />
              </ActionForm>
              <Link href={href(locale, '/terms')} className="inline-flex min-h-11 items-center justify-self-center text-center underline underline-offset-4">{t.terms}</Link>
            </>
          ) : (
            <Notice kind="info" title={t.off} />
          )}
        </section>
      </div>
    </Shell>
  );
}
