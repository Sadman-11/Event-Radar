import type { Metadata } from 'next';
import Link from 'next/link';
import { DateRow } from '@/components/dates/date-row';
import { countText, Month } from '@/components/dates/month';
import { ButtonLink, chipClass } from '@/components/ds/button';
import { PlusIcon } from '@/components/ds/icons';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { datesText } from '@/i18n/dates';
import { calendarPath, monthWeeks, onDays, parseCalendar } from '@/lib/date-rules';
import { entriesBetween, signedIn } from '@/lib/dates';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { dayKey, dayStart, formatDay } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import { supabaseEnv } from '@/lib/supabase/env';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = datesText[locale].calendar;
  const today = dayKey(new Date());
  // Every other month and day is a view of this one page, so search engines get only the plain address.
  const index = calendarPath(parseCalendar(await searchParams, today), today) === '/calendar';
  return pageMeta({ locale, path: '/calendar', title: t.metaTitle, description: t.metaBody, card: 'home', index });
}

export default async function CalendarPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const m = getMessages(locale);
  const t = datesText[locale].calendar;
  const today = dayKey(new Date());
  const member = await signedIn();
  const asked = parseCalendar(await searchParams, today);
  const view = { ...asked, ours: asked.ours && member };
  const weeks = monthWeeks(view.month);
  const keys = weeks.flat();
  const all = await entriesBetween(keys[0]!, keys.at(-1)!);
  const days = onDays(view.ours ? all.filter((e) => e.own || e.event.team.length > 0) : all, keys);
  const list = days.get(view.day) ?? [];
  const next = keys.find((key) => key > view.day && days.get(key)?.some((e) => !e.event?.cancelled));
  const path = calendarPath(view, today);
  const to = (change: Partial<typeof view>) => href(locale, calendarPath({ ...view, ...change }, today));

  return (
    <Shell locale={locale} path={path} active="calendar">
      <div className="mx-auto grid max-w-[1440px] items-start gap-x-8 gap-y-5 px-3.5 md:px-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Stays beside a long list, where the whole month fits on the screen. */}
        <div className="lg:top-22 lg:[@media(min-height:860px)]:sticky">
          <Month view={view} weeks={weeks} days={days} today={today} locale={locale} />
        </div>

        <div className="grid min-w-0 gap-5 lg:pt-1">
          {member && (
            <nav aria-label={t.show} className="flex flex-wrap gap-2">
              {[{ ours: false, label: t.everything }, { ours: true, label: t.ours }].map(({ ours, label }) => (
                <Link key={label} href={to({ ours })} scroll={false} prefetch={false} aria-current={view.ours === ours ? 'true' : undefined} className={chipClass(view.ours === ours)}>{label}</Link>
              ))}
            </nav>
          )}

          <section id="day" tabIndex={-1} aria-labelledby="day-title" className="scroll-mt-4 outline-none">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-1.5 md:px-0">
              <div aria-live="polite">
                <h2 id="day-title" className="text-[32px]">{formatDay(dayStart(view.day), locale)}</h2>
                {list.length > 0 && <p className="mt-1.5 font-medium">{countText(list, locale)}</p>}
              </div>
              {member && view.day >= today && (
                <ButtonLink href={href(locale, `/me?add=${view.day}`)} prefetch={false} size="sm" variant="paper">
                  <PlusIcon size={18} weight="bold" aria-hidden />
                  {datesText[locale].form.add}
                </ButtonLink>
              )}
            </div>

            {list.length > 0 ? (
              <ul className="grid gap-3">
                {list.map((entry) => (
                  <li key={(entry.event ?? entry.own).id}>
                    <DateRow entry={entry} locale={locale} day={view.day} to={entry.own && `/me?edit=${entry.own.id}`} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid justify-items-start gap-4 rounded-card bg-paper px-5 py-7 md:px-7">
                <h3 className="text-[22px]">{t.empty}</h3>
                <p>{next ? t.emptyBody : t.emptyMonth}</p>
                {next && <ButtonLink href={to({ day: next, month: next.slice(0, 7) })} scroll={false} prefetch={false} rel="nofollow">{fill(t.next, { day: formatDay(dayStart(next), locale) })}</ButtonLink>}
              </div>
            )}
          </section>

          {!member && supabaseEnv() && (
            <p className="px-1.5 md:px-0">
              <Link href={href(locale, `/sign-in?next=${encodeURIComponent(href(locale, path))}`)} className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-4">{t.signIn}</Link>
            </p>
          )}
          {sampleEventsEnabled() && <p className="px-1.5 text-[14px] text-muted md:px-0">{m.sample}</p>}
        </div>
      </div>
    </Shell>
  );
}
