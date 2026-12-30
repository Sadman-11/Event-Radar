import { ViewTransition } from 'react';
import { DatePill } from '@/components/ds/date-pill';
import { NotchCard } from '@/components/ds/notch-card';
import { titleLength } from '@/components/ds/event-card';
import type { Locale } from '@/i18n';
import type { EventView } from '@/lib/events/types';

const size = {
  short: 'text-[clamp(44px,14cqi,104px)]',
  medium: 'text-[clamp(36px,10cqi,72px)]',
  long: 'text-[clamp(30px,7cqi,52px)] leading-[1]!',
} as const;

interface PosterProps {
  event: EventView;
  locale: Locale;
  /** The page heading is h1. The style guide uses h3. */
  heading?: 'h1' | 'h3';
  morph?: boolean;
}

/** An event with no image still gets a real poster, made from its colour, its date and its title. */
export function EventPoster({ event, locale, heading: H = 'h1', morph = true }: PosterProps) {
  const pill = <DatePill date={new Date(event.startsAt)} locale={locale} />;
  const poster = (
    <NotchCard color={event.category} pill={pill} className="@container rounded-[32px]! md:rounded-panel!">
      {event.imageUrl ? (
        <div className="px-3.5 pt-20 pb-3.5">
          {/* Shown whole, never cropped: hosts put the details on the poster itself. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={event.imageUrl} alt="" className="max-h-[70dvh] w-full rounded-[20px] object-contain" />
          <H lang={event.titleLang} className="px-2 pt-5 pb-2 text-[clamp(32px,8cqi,58px)] [overflow-wrap:anywhere] lang-bn:leading-[1.16]!">{event.title}</H>
        </div>
      ) : (
        <div className="grid min-h-[330px] content-end px-5.5 pt-22 pb-6 md:min-h-[520px] md:px-9 md:pb-9">
          <H lang={event.titleLang} className={`tracking-[-0.025em]! [overflow-wrap:anywhere] hyphens-auto leading-[0.92] lang-bn:leading-[1.16]! lang-bn:tracking-normal! ${size[titleLength(event.title)]}`}>
            {event.title}
          </H>
        </div>
      )}
    </NotchCard>
  );
  return morph ? <ViewTransition name={`event-${event.slug}`} share="morph" default="none">{poster}</ViewTransition> : poster;
}
