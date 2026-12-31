import { pillParts } from '@/lib/format';
import type { Locale } from '@/i18n';

interface DatePillProps {
  date: Date;
  /** Last day of a range, such as "1–7 JAN" or "31 DEC–6 JAN". */
  end?: Date;
  locale: Locale;
  size?: 'md' | 'sm';
  className?: string;
}

export function DatePill({ date, end, locale, size = 'md', className = '' }: DatePillProps) {
  const a = pillParts(date, locale, !end);
  const b = end ? pillParts(end, locale, false) : null;
  return (
    <span className={`date-pill ${className}`} data-size={size} lang={locale}>
      <b>
        {a.day}
        {b && b.month === a.month && `–${b.day}`}
      </b>
      <i>{a.month}</i>
      {b && b.month !== a.month && (
        <>
          <b>–</b>
          <b>{b.day}</b>
          <i>{b.month}</i>
        </>
      )}
    </span>
  );
}
