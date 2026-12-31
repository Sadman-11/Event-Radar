import type { Metadata } from 'next';
import { joinTeam } from '@/app/actions';
import { ActionForm } from '@/components/account/action-form';
import { ButtonLink } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { Field } from '@/components/ds/field';
import { NotchCard } from '@/components/ds/notch-card';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { cardUrl, SITE_NAME } from '@/lib/seo';
import { sessionClient } from '@/lib/supabase/server';
import { getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale; token: string }> };

// The address is the key to the team, so it stays out of search engines and other sites' logs, and out of these tags.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { invited: title, invitedBody: description } = getMessages(locale).seo;
  const images = [{ url: cardUrl(locale, 'join'), width: 1200, height: 630, alt: title }];
  return { title, description, robots: { index: false, follow: false }, referrer: 'no-referrer', openGraph: { type: 'website', siteName: SITE_NAME, title, description, images }, twitter: { card: 'summary_large_image', title, description, images } };
}

export default async function JoinPage({ params }: Props) {
  const { locale, token } = await params;
  const m = getMessages(locale);
  const t = m.join;
  const db = /^[0-9a-f]{32}$/.test(token) ? await sessionClient() : null;
  const viewer = await getViewer();
  const answer = await db?.rpc('invite_details', { invite: token });
  if (answer?.error) throw new Error(answer.error.message);
  const invite = (answer?.data as { team_name: string; members: number; joined: boolean }[] | undefined)?.[0];
  const path = `/join/${token}`;

  return (
    <Shell locale={locale} path={path}>
      <div className="mx-auto grid max-w-[1440px] gap-3.5 px-3.5 md:gap-4.5 md:px-10 lg:grid-cols-[7fr_5fr]">
        <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={new Date()} locale={locale} />}>
          <div className="grid h-full content-end gap-5 px-5 pt-20 pb-7 md:px-11 md:pt-28 md:pb-11">
            <h1 className="text-[clamp(44px,6vw,84px)] leading-[0.98]! [overflow-wrap:anywhere] lang-bn:leading-[1.15]!">{invite ? fill(t.title, { team: invite.team_name }) : t.badTitle}</h1>
            <p className="max-w-[30em] text-[18px]">
              {invite ? (Number(invite.members) === 1 ? t.one : fill(t.many, { count: formatNumber(Number(invite.members), locale) })) : t.badBody}
            </p>
          </div>
        </NotchCard>
        {invite && (
          <section className="grid content-center gap-5 rounded-panel bg-paper p-5 md:p-9">
            <p className="text-[18px]">{invite.joined ? t.already : t.body}</p>
            {invite.joined ? (
              <ButtonLink variant="brand" size="lg" href={href(locale, '/team')}>{t.open}</ButtonLink>
            ) : viewer ? (
              <ActionForm action={joinTeam} variant="brand" submit={t.button} messages={m.answers} hidden={{ locale, token }} className="grid gap-6">
                <Field id="name" name="name" label={m.team.yourName} hint={m.team.yourNameHint} defaultValue={viewer.name ?? ''} maxLength={60} required autoComplete="name" />
              </ActionForm>
            ) : (
              <ButtonLink variant="brand" size="lg" href={href(locale, `/sign-in?next=${encodeURIComponent(href(locale, path))}`)}>{t.signIn}</ButtonLink>
            )}
          </section>
        )}
      </div>
    </Shell>
  );
}
