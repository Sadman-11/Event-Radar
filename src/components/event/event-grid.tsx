import { ButtonLink } from '@/components/ds/button';
import { EventCard, TicketCard } from '@/components/ds/event-card';
import { getMessages, href, type Locale } from '@/i18n';
import { placeEvents } from '@/lib/events/layout';
import { sampleEventsEnabled } from '@/lib/events/sample';
import type { EventView } from '@/lib/events/types';

const md = { 6: 'md:col-span-6', 12: 'md:col-span-12' } as const;
const xl = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 5: 'xl:col-span-5', 7: 'xl:col-span-7' } as const;

/** Events in cards of different sizes, or a word about why there are none. */
export function EventGrid({ events, locale, now, empty, deadline }: { events: EventView[]; locale: Locale; now: Date; empty: string; /** The cards say when registration closes. */ deadline?: boolean }) {
  const t = getMessages(locale);
  if (events.length === 0) {
    return (
      <div className="grid justify-items-start gap-4 rounded-panel bg-paper px-6 py-10 md:px-11 md:py-14">
        <h3 className="text-[44px]">{t.empty.title}</h3>
        <p className="max-w-[32em] text-[18px]">{empty}</p>
        <ButtonLink variant="brand" href={href(locale, '/create')}>{t.empty.cta}</ButtonLink>
      </div>
    );
  }
  return (
    <>
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:gap-4.5">
        {placeEvents(events).map(({ event, shape, md: m, xl: x }) =>
          shape === 'ticket' ? (
            <TicketCard key={event.id} event={event} locale={locale} now={now} deadline={deadline} className={`${md[m]} ${xl[x]}`} />
          ) : (
            <EventCard key={event.id} event={event} locale={locale} now={now} deadline={deadline} big={shape === 'big'} className={`${md[m]} ${xl[x]}`} />
          ),
        )}
      </div>
      {sampleEventsEnabled() && <p className="mt-4 text-[14px] text-muted">{t.sample}</p>}
    </>
  );
}
