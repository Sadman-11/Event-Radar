import Link from 'next/link';
import { DatePill } from '@/components/ds/date-pill';
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon } from '@/components/ds/icons';
import { NotchCard } from '@/components/ds/notch-card';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { datesText } from '@/i18n/dates';
import { addMonths, calendarPath, inReach, monthName, parseCalendar, type CalendarView, type Entry } from '@/lib/date-rules';
import type { CategoryKey } from '@/lib/events/types';
import { addDays, dayStart, formatDay, formatNumber, formatWeekday, isWeekend, pillParts, weekday } from '@/lib/format';

const MAX_DOTS = 4;

/** Nobody turns up to a cancelled event, so it does not count. */
const isOn = (e: Entry) => !e.event?.cancelled;

/** "2 events, 1 private date" */
export function countText(entries: Entry[], locale: Locale): string {
  const { event } = getMessages(locale);
  const t = datesText[locale].calendar;
  const live = entries.filter(isOn);
  const own = live.filter((e) => e.own).length;
  const events = live.length - own;
  const say = (n: number, one: string, many: string) => (n === 0 ? [] : [n === 1 ? one : fill(many, { count: formatNumber(n, locale) })]);
  return [...say(events, event.countOne, event.countMany), ...say(own, t.ownOne, t.ownMany)].join(', ') || t.none;
}

function Dots({ entries }: { entries: Entry[] }) {
  const colours = [...new Set(entries.filter(isOn).map((e): CategoryKey => e.event?.category ?? 'private'))].slice(0, MAX_DOTS);
  return (
    <span aria-hidden className={`flex h-3.5 items-center gap-0.5 rounded-full px-1 md:h-4 md:gap-1 md:px-1.5 ${colours.length > 0 ? 'bg-coal' : ''}`}>
      {colours.map((c) => <span key={c} data-cat={c} className="size-[7px] rounded-full bg-(--card) md:size-2" />)}
    </span>
  );
}

interface MonthProps {
  view: CalendarView;
  weeks: string[][];
  days: Map<string, Entry[]>;
  today: string;
  locale: Locale;
}

/** The month on the brand's card. Phones show only the chosen week until somebody opens the rest. Everything is a link, so it works without JavaScript. */
export function Month({ view, weeks, days, today, locale }: MonthProps) {
  const m = getMessages(locale);
  const t = datesText[locale].calendar;
  const { month, day, whole } = view;
  const to = (change: Partial<CalendarView>) => href(locale, calendarPath({ ...view, ...change }, today));
  const toDay = (key: string) => to({ day: key, month: key.slice(0, 7) });

  const arrow = (key: string, label: string, Icon: typeof CaretLeftIcon, show: string) =>
    inReach(key.slice(0, 7), today) ? (
      <Link key={label} href={toDay(key)} scroll={false} prefetch={false} rel="nofollow" aria-label={label} className={`size-11 place-items-center rounded-full bg-coal/20 active:scale-95 ${show}`}>
        <Icon size={20} weight="bold" aria-hidden />
      </Link>
    ) : null;
  const monthDay = (by: number) => parseCalendar({ month: addMonths(month, by) }, today).day;
  const weekOnly = whole ? 'hidden' : 'grid md:hidden';
  const monthOnly = whole ? 'grid' : 'hidden md:grid';

  return (
    <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={dayStart(day)} locale={locale} />}>
      <div className="px-2 pt-3 pb-2 md:px-6 md:pt-6 md:pb-6">
        <div className="flex flex-col gap-5 md:flex-row-reverse md:items-end md:justify-between md:gap-6 md:pt-13">
          <div className="flex gap-1 px-1 md:gap-1.5 md:px-2">
            {arrow(addDays(day, -7), t.previousWeek, CaretLeftIcon, weekOnly)}
            {arrow(monthDay(-1), t.previousMonth, CaretLeftIcon, monthOnly)}
            {arrow(addDays(day, 7), t.nextWeek, CaretRightIcon, weekOnly)}
            {arrow(monthDay(1), t.nextMonth, CaretRightIcon, monthOnly)}
            <Link href={toDay(today)} scroll={false} prefetch={false} className="inline-flex h-11 items-center rounded-full bg-coal/20 px-3 font-bold active:scale-95 md:px-4">{m.filters.today}</Link>
          </div>
          <h1 className="px-3 text-[clamp(32px,9.4vw,40px)] md:px-2 md:text-[clamp(44px,4.2vw,58px)] md:tracking-[-0.03em] lang-bn:tracking-normal!">
            <span className="sr-only">{m.nav.calendar}, </span>
            {monthName(month, locale)}
          </h1>
        </div>
        <a href="#day" className="sr-only rounded-full bg-paper font-bold text-ink focus:not-sr-only focus:mx-3! focus:mt-3! focus:inline-flex focus:h-11 focus:items-center focus:px-5!">{t.skip}</a>

        <table className="mt-3 w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-[3px] text-center md:mt-6 md:border-spacing-1.5">
          <caption className="sr-only">{fill(t.days, { month: monthName(month, locale) })}</caption>
          <thead>
            <tr>
              {weeks[0]?.map((key) => (
                <th key={key} scope="col" abbr={formatWeekday(dayStart(key), locale)} className="pb-1 text-[14px] leading-tight font-semibold">{weekday(key) === 4 ? t.thursday : formatWeekday(dayStart(key), locale, 'short')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]} className={whole || week.includes(day) ? '' : 'hidden md:table-row'}>
                {week.map((key) => {
                  const date = dayStart(key);
                  const entries = days.get(key) ?? [];
                  const label = fill(m.home.dayLabel, { day: formatDay(date, locale), count: countText(entries, locale) });
                  const inside = key.startsWith(month);
                  const look = key === day ? 'bg-white text-coal' : isWeekend(key) && inside ? 'bg-coal/12 hover:bg-coal/25' : 'hover:bg-coal/20';
                  return (
                    <td key={key} className="p-0">
                      <Link
                        href={toDay(key)}
                        scroll={false}
                        prefetch={false}
                        rel="nofollow"
                        aria-current={key === day ? 'true' : undefined}
                        aria-label={key === today ? fill(t.todayLabel, { day: label }) : label}
                        className={`grid min-h-15 content-center justify-items-center gap-1 rounded-field py-1.5 md:min-h-18 lg:min-h-20 ${look}`}
                      >
                        <span className={`grid size-8 place-items-center rounded-full leading-none tabular-nums md:size-10 ${inside ? 'font-pill text-[18px] font-black [font-stretch:112%] md:text-[22px]' : 'text-[16px]'} ${key === today ? 'bg-coal text-white' : ''}`}>
                          {pillParts(date, locale, false).day}
                        </span>
                        <Dots entries={entries} />
                      </Link>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <Link href={to({ whole: !whole })} scroll={false} prefetch={false} rel="nofollow" className="flex min-h-11 items-center justify-center gap-2 font-semibold md:hidden">
          {whole ? t.openWeek : t.openMonth}
          <CaretDownIcon size={18} weight="bold" className={whole ? 'rotate-180' : ''} aria-hidden />
        </Link>
      </div>
    </NotchCard>
  );
}
