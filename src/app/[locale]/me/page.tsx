import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AddDate } from '@/components/dates/add-date';
import { DateRow } from '@/components/dates/date-row';
import { OwnButtons, PrivateCard } from '@/components/dates/private-card';
import { ButtonLink } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { EventCard } from '@/components/ds/event-card';
import { CaretDownIcon, LockSimpleIcon } from '@/components/ds/icons';
import { NotchCard } from '@/components/ds/notch-card';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { datesText } from '@/i18n/dates';
import { isDay, eventEntry } from '@/lib/date-rules';
import { myDates, signedIn } from '@/lib/dates';
import { sampleEventsEnabled } from '@/lib/events/sample';
import type { EventView } from '@/lib/events/types';
import { dayKey, formatNumber } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import { supabaseEnv } from '@/lib/supabase/env';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const PAST_SHOWN = 100;
const grid = 'grid gap-3.5 md:grid-cols-2 md:gap-4.5 xl:grid-cols-3';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = datesText[locale].me;
  const visitor = !(await signedIn());
  // Visitors get an invitation, which is worth finding. Somebody's own dates are nobody else's business.
  return pageMeta({ locale, path: '/me', title: visitor ? t.metaTitle : getMessages(locale).nav.myDates, description: t.outBody, card: 'home', index: visitor });
}

/** The state of an event the viewer added, in plain words. */
function stateOf(event: EventView, t: (typeof datesText)[Locale]['me']['states']): string {
  if (event.cancelled) return t.cancelled;
  return t[event.unlisted ?? (event.teamOnly ? 'team' : 'public')];
}

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-9 md:mt-13">
      <div className="mb-4 px-1.5 md:mb-5 md:px-0">
        <h2 id={id} className="text-[32px] md:text-[44px]">{title}</h2>
        {hint && <p className="mt-2">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function MePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const m = getMessages(locale);
  const text = datesText[locale];
  const t = text.me;
  const now = new Date();

  if (!(await signedIn())) {
    return (
      <Shell locale={locale} path="/me" active="me">
        <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
          <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={now} locale={locale} />}>
            <div className="grid content-end justify-items-start gap-5 px-5 pt-24 pb-7 md:px-11 md:pt-28 md:pb-11">
              <h1 className="max-w-[9em] text-[clamp(44px,7vw,92px)] leading-[0.98]! lang-bn:leading-[1.15]!">{t.outTitle}</h1>
              <p className="max-w-[32em] text-[18px]">{t.outBody}</p>
              {supabaseEnv() && <ButtonLink variant="paper" size="lg" href={href(locale, `/sign-in?next=${encodeURIComponent(href(locale, '/me'))}`)}>{m.nav.signIn}</ButtonLink>}
            </div>
          </NotchCard>
        </div>
      </Shell>
    );
  }

  const { add, edit } = await searchParams;
  const { groups, saved, added } = await myDates(now);
  const lists = [
    { id: 'today', title: m.filters.today, entries: groups.today },
    { id: 'tomorrow', title: t.tomorrow, entries: groups.tomorrow },
    { id: 'week', title: t.week, entries: groups.week },
    { id: 'later', title: t.later, entries: groups.later },
  ].filter((g) => g.entries.length > 0);
  const left = [...groups.today, ...groups.tomorrow, ...groups.week].filter((e) => !e.event?.cancelled).length;
  const empty = lists.length + saved.length + added.length === 0;
  const past = groups.past.slice(0, PAST_SHOWN);

  return (
    <Shell locale={locale} path="/me" active="me">
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={now} locale={locale} />}>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 px-5 pt-20 pb-6 md:px-11 md:pt-24 md:pb-10 lg:pt-14">
            <div>
              <h1 className="text-[clamp(44px,7vw,92px)] leading-[0.95]! lang-bn:leading-[1.15]!">{m.nav.myDates}</h1>
              <p className="mt-4 text-[18px] font-medium">{left === 0 ? t.weekNone : left === 1 ? t.weekOne : fill(t.weekMany, { count: formatNumber(left, locale) })}</p>
            </div>
            <AddDate t={text.form} kinds={text.kinds} answers={text.answers} today={dayKey(now)} day={isDay(add) ? add : undefined} />
          </div>
        </NotchCard>
        <p className="mt-4 flex items-start gap-2 px-1.5 md:px-0">
          <LockSimpleIcon size={20} weight="bold" className="mt-0.5 flex-none" aria-hidden />
          {t.private}
        </p>

        {empty && (
          <div className="mt-5 grid justify-items-start gap-4 rounded-panel bg-paper px-6 py-10 md:px-11 md:py-14">
            <h2 className="text-[clamp(32px,9vw,44px)]">{t.emptyTitle}</h2>
            <p className="max-w-[32em] text-[18px]">{t.emptyBody}</p>
            <ButtonLink href={href(locale, '/')}>{t.find}</ButtonLink>
          </div>
        )}

        {lists.map((g) => (
          <Section key={g.id} id={g.id} title={g.title}>
            <ul className={grid}>
              {g.entries.map((e) => (
                <li key={(e.event ?? e.own).id} className="grid">
                  {e.event ? <EventCard event={e.event} locale={locale} now={now} /> : <PrivateCard date={e.own} locale={locale} now={now} editing={edit === e.own.id} />}
                </li>
              ))}
            </ul>
          </Section>
        ))}

        {saved.length > 0 && (
          <Section id="saved" title={t.saved} hint={t.savedHint}>
            <ul className={grid}>
              {saved.map((e) => <li key={e.id} className="grid"><EventCard event={e} locale={locale} now={now} /></li>)}
            </ul>
          </Section>
        )}

        {added.length > 0 && (
          <Section id="added" title={t.added}>
            <ul className="grid gap-3 lg:grid-cols-2">
              {added.map((e) => <li key={e.id} className="grid"><DateRow entry={eventEntry(e)} locale={locale} words={stateOf(e, t.states)} /></li>)}
            </ul>
          </Section>
        )}

        {past.length > 0 && (
          <details className="group mt-9 md:mt-13" open={past.some((e) => e.own && e.own.id === edit)}>
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 px-1.5 md:px-0 [&::-webkit-details-marker]:hidden">
              <h2 className="text-[22px]">{t.past}</h2>
              <CaretDownIcon size={20} weight="bold" className="transition-transform duration-150 group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="grid gap-3 pt-2 lg:grid-cols-2">
              {past.map((e) => (
                <li key={(e.event ?? e.own).id} className="grid">
                  <DateRow entry={e} locale={locale}>
                    {e.own && <div className="pt-2"><OwnButtons date={e.own} locale={locale} now={now} editing={edit === e.own.id} /></div>}
                  </DateRow>
                </li>
              ))}
            </ul>
          </details>
        )}
        {sampleEventsEnabled() && <p className="mt-5 px-1.5 text-[14px] text-muted md:px-0">{m.sample}</p>}
      </div>
    </Shell>
  );
}
