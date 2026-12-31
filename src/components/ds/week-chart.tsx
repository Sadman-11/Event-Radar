import Link from 'next/link';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { filterQuery, type HomeData } from '@/lib/events/query';
import type { EventFilters } from '@/lib/events/types';
import { dayStart, formatDay, formatNumber, formatWeekday, pillParts } from '@/lib/format';

const MAX_BLOCKS = 5;

/** One block per event, stacked by day and coloured by category. Tapping a day filters the list. */
export function WeekChart({ week, filters, locale }: { week: HomeData['week']; filters: EventFilters; locale: Locale }) {
  const t = getMessages(locale);
  return (
    <ul aria-label={t.home.weekChart} className="grid grid-cols-7 items-end gap-2 text-center text-[14px] leading-tight font-semibold">
      {week.map(({ key, events }) => {
        const date = dayStart(key);
        const on = filters.day === key;
        const count = events.length === 1 ? t.event.countOne : fill(t.event.countMany, { count: formatNumber(events.length, locale) });
        return (
          <li key={key}>
            <Link
              scroll={false}
              href={href(locale, filterQuery(filters, { day: on ? undefined : key, range: undefined }))}
              aria-current={on ? 'date' : undefined}
              aria-label={fill(t.home.dayLabel, { day: formatDay(date, locale), count })}
              className="group grid min-h-11 gap-[5px] rounded-field"
            >
              {events.slice(0, MAX_BLOCKS).map((e) => (
                <span key={e.id} data-cat={e.category} className="h-6.5 rounded-[9px] bg-(--card) transition-transform duration-150 group-hover:-translate-y-0.5" />
              ))}
              <span className={`mt-1 grid justify-items-center rounded-field py-1.5 ${on ? 'bg-white text-coal' : ''}`}>
                <span className="font-pill text-[20px] leading-[1.1] font-black [font-stretch:125%]">{pillParts(date, locale, false).day}</span>
                {formatWeekday(date, locale, 'short')}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
