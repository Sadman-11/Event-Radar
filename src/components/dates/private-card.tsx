import { DatePill } from '@/components/ds/date-pill';
import { titleLength } from '@/components/ds/event-card';
import { NotchCard } from '@/components/ds/notch-card';
import { fill, getMessages, type Locale } from '@/i18n';
import { datesText } from '@/i18n/dates';
import { daysOf, type PrivateDate } from '@/lib/date-rules';
import { dayKey, dayStart, formatDay, formatTime, formatWeekday } from '@/lib/format';
import { DateButtons } from './date-buttons';
import { textLang } from './date-row';

interface PrivateDateProps {
  date: PrivateDate;
  locale: Locale;
  now: Date;
  /** Opens the form straight away. The calendar links here. */
  editing?: boolean;
}

/** Edit and delete, with every text ready in the page's language. */
export function OwnButtons({ date, locale, now, editing, onCard }: PrivateDateProps & { onCard?: boolean }) {
  const t = datesText[locale];
  const start = new Date(date.startsAt);
  return (
    <DateButtons
      date={date}
      t={t.form}
      kinds={t.kinds}
      answers={t.answers}
      today={dayKey(now)}
      startOpen={editing}
      onCard={onCard}
      editLabel={fill(t.form.editLabel, { title: date.title })}
      deleteLabel={fill(t.form.deleteLabel, { title: date.title })}
      deleteBody={fill(t.form.deleteBody, { title: date.title, day: formatDay(start, locale), time: formatTime(start, locale) })}
    />
  );
}

/** One of the viewer's own dates: lilac, with a green pill. */
export function PrivateCard({ date, locale, now, editing }: PrivateDateProps) {
  const t = getMessages(locale).event;
  const start = new Date(date.startsAt);
  const { first, last } = daysOf(date);
  const sameDay = first === last;
  return (
    <NotchCard as="article" color="private" pill={<DatePill date={start} end={sameDay ? undefined : dayStart(last)} locale={locale} />} className="@container min-h-[236px] md:min-h-[300px]">
      <div className="flex h-full min-h-[inherit] flex-col px-5 pt-4.5 pb-5 md:px-6 md:pt-5.5 md:pb-5.5">
        <p className="min-h-14.5 self-end text-right text-[16px] leading-[1.25] font-semibold tabular-nums">
          {formatWeekday(start, locale)}
          <br />
          {formatTime(start, locale)}
        </p>
        <h3 lang={textLang(date.title)} data-len={titleLength(date.title)} className="card-title mt-4 md:mt-5">{date.title}</h3>
        {date.place && <p lang={textLang(date.place)} className="mt-2.5 leading-[1.35] font-medium [overflow-wrap:anywhere]">{date.place}</p>}
        {sameDay && date.endsAt && <p className="mt-1 leading-[1.35] font-medium tabular-nums">{fill(t.timeRange, { start: formatTime(start, locale), end: formatTime(new Date(date.endsAt), locale) })}</p>}
        {date.note && <p lang={textLang(date.note)} className="mt-2.5 line-clamp-3 leading-[1.4] whitespace-pre-line [overflow-wrap:anywhere]">{date.note}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-5">
          <p className="font-semibold">{datesText[locale].kinds[date.kind]}</p>
          <OwnButtons date={date} locale={locale} now={now} editing={editing} onCard />
        </div>
      </div>
    </NotchCard>
  );
}
