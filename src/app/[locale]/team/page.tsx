import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink, chipClass } from '@/components/ds/button';
import { ActionForm } from '@/components/account/action-form';
import { Field } from '@/components/ds/field';
import { createTeam } from '@/app/actions';
import { DatePill } from '@/components/ds/date-pill';
import { EventRow } from '@/components/ds/event-card';
import { NotchCard } from '@/components/ds/notch-card';
import { personName } from '@/components/ds/people';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { teamEvents } from '@/lib/events/query';
import { getTeam } from '@/lib/events/source';
import { supabaseEnv } from '@/lib/supabase/env';
import { getViewer } from '@/lib/viewer';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { addDays, dayKey, formatNumber } from '@/lib/format';
import { pageMeta } from '@/lib/seo';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = getMessages(locale).team;
  // Visitors get an invitation to start a team, which is worth finding. Who is going where is the team's own business.
  const visitor = !sampleEventsEnabled() && !(await getViewer());
  return pageMeta({ locale, path: '/team', title: visitor ? t.outTitle : t.title, description: t.outBody, card: 'team', index: visitor });
}

export default async function TeamPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { who } = await searchParams;
  const m = getMessages(locale);
  const t = m.team;
  const now = new Date();
  const team = await getTeam();
  if (team.length === 0 && !sampleEventsEnabled()) {
    const viewer = await getViewer();
    return (
      <Shell locale={locale} path="/team" active="team">
        <div className="mx-auto grid max-w-[1440px] gap-3.5 px-3.5 md:gap-4.5 md:px-10 lg:grid-cols-[7fr_5fr]">
          <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={now} locale={locale} />}>
            <div className="grid h-full content-end justify-items-start gap-5 px-5 pt-24 pb-7 md:px-11 md:pt-28 md:pb-11">
              <h1 className="text-[clamp(44px,6vw,84px)] leading-[0.98]! lang-bn:leading-[1.15]!">{viewer ? t.startTitle : t.outTitle}</h1>
              <p className="max-w-[30em] text-[18px]">{viewer ? t.startBody : t.outBody}</p>
              {!viewer && supabaseEnv() && <ButtonLink variant="paper" size="lg" href={href(locale, `/sign-in?next=${encodeURIComponent(href(locale, '/team'))}`)}>{t.signIn}</ButtonLink>}
            </div>
          </NotchCard>
          {viewer && (
            <section className="rounded-panel bg-paper p-5 md:p-9">
              <ActionForm action={createTeam} submit={t.start} variant="brand" messages={m.answers} hidden={{ locale }} className="grid gap-6">
                <Field id="team" name="team" label={t.teamName} maxLength={60} required autoComplete="organization" />
                <Field id="name" name="name" label={t.yourName} hint={t.yourNameHint} defaultValue={viewer.name ?? ''} maxLength={60} required autoComplete="name" />
              </ActionForm>
            </section>
          )}
        </div>
      </Shell>
    );
  }
  const person = team.find((p) => p.id === who);
  const events = await teamEvents(now, person?.id);
  const live = events.filter((e) => !e.cancelled).length;
  const nextWeek = addDays(dayKey(now), 7);
  const isSoon = (startsAt: string) => dayKey(new Date(startsAt)) < nextWeek;
  const groups = [
    { id: 'soon', title: m.home.nextUp, events: events.filter((e) => isSoon(e.startsAt)) },
    { id: 'later', title: m.home.later, events: events.filter((e) => !isSoon(e.startsAt)) },
  ].filter((g) => g.events.length > 0);
  const count = live === 1 ? m.event.countOne : fill(m.event.countMany, { count: formatNumber(live, locale) });
  const emptyBody = !person ? t.emptyBody : person.me ? t.emptyYou : fill(t.emptyWho, { name: person.name || t.unnamed });

  return (
    <Shell locale={locale} path={person ? `/team?who=${person.id}` : '/team'} active="team">
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={now} locale={locale} />}>
          <div className="px-5 pt-20 pb-6 md:px-11 md:pt-24 md:pb-10 lg:pt-14">
            <h1 className="max-w-[9em] text-[clamp(44px,7vw,92px)] leading-[0.95]! tracking-[-0.012em]! lang-bn:leading-[1.15]! lang-bn:tracking-normal!">{t.title}</h1>
            {live > 0 && <p className="mt-5 text-[18px] font-medium">{fill(t.count, { events: count })}</p>}
            {!sampleEventsEnabled() && <ButtonLink variant="paper" href={href(locale, '/team/manage')} className="mt-6">{t.manage}</ButtonLink>}
          </div>
        </NotchCard>

        {team.length > 0 && (
          <nav aria-label={t.filter} className="rail -mx-3.5 gap-2 px-3.5 py-4 [scroll-padding-inline:14px] md:-mx-10 md:gap-2.5 md:px-10 md:pt-6 md:pb-5 md:[scroll-padding-inline:40px]">
            <Link scroll={false} href={href(locale, '/team')} aria-current={person ? undefined : 'true'} className={chipClass(!person)}>{t.everyone}</Link>
            {team.map((p) => (
              <Link key={p.id} scroll={false} href={href(locale, `/team?who=${p.id}`)} aria-current={person?.id === p.id ? 'true' : undefined} className={chipClass(person?.id === p.id)}>
                {personName(p, t)}
              </Link>
            ))}
          </nav>
        )}

        {groups.length === 0 ? (
          <div className="mt-4 grid justify-items-start gap-4 rounded-panel bg-paper px-6 py-10 md:px-11 md:py-14">
            <h2 className="text-[44px]">{t.emptyTitle}</h2>
            <p className="max-w-[32em] text-[18px]">{emptyBody}</p>
            <ButtonLink variant="brand" href={href(locale, '/')}>{t.find}</ButtonLink>
          </div>
        ) : (
          groups.map((g, i) => (
            <section key={g.id} aria-labelledby={`team-${g.id}`} className={i > 0 ? 'mt-10 md:mt-14' : 'mt-2'}>
              <h2 id={`team-${g.id}`} className="mb-4 px-1.5 text-[32px] md:mb-5 md:px-0 md:text-[44px]">{g.title}</h2>
              <div className="grid gap-3">
                {g.events.map((e) => <EventRow key={e.id} event={e} locale={locale} team="wide" />)}
              </div>
            </section>
          ))
        )}
        {groups.length > 0 && sampleEventsEnabled() && <p className="mt-4 text-[14px] text-muted">{m.sample}</p>}
      </div>
    </Shell>
  );
}
