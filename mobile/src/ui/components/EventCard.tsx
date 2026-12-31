import type { PublicEvent } from '../../data/events';
import { goingTo } from '../../data/team';
import { useAccount } from '../account';
import { deadlineText, goingText } from '../events';
import { placeText, priceText, useLanguage } from '../i18n';
import { BookmarkSimpleIcon } from '../icons';
import { eventItemId, useStore } from '../store';
import { DateCard } from './DateCard';

/** What a list of events can do with one of them. */
export interface EventActions {
  onOpen: (event: PublicEvent) => void;
  /** Saves it on this phone, or removes it again. */
  onToggle: (event: PublicEvent) => void;
}

interface CardProps extends EventActions {
  event: PublicEvent;
  size?: 'lg' | 'md';
  /** Says when registration closes, for a list in that order. */
  deadline?: boolean | undefined;
}

export function EventCard({ event, size = 'md', deadline, onOpen, onToggle }: CardProps) {
  const language = useLanguage();
  const { t } = language;
  const { items, now } = useStore();
  const { team } = useAccount();
  const id = eventItemId(event.id);
  const saved = items.some((i) => i.id === id);
  const foot = event.cancelled ? t.mine.cancelled : deadline && event.registerBy ? deadlineText(event, now, language) : event.teamId ? t.detail.teamOnly : event.feeUnknown ? t.detail.feeUnknown : event.price ? priceText(event.price, language) : t.categories[event.category];
  return (
    <DateCard
      id={id}
      tone={event.category}
      startsAt={event.startsAt}
      allDay={event.allDay}
      title={event.title}
      place={event.online ? t.detail.online : placeText(event.place, language)}
      people={goingText(goingTo(team, event.id), language)}
      size={size}
      onOpen={() => onOpen(event)}
      foot={<span>{foot}</span>}
      corner={
        <button type="button" className="save" aria-pressed={saved} aria-label={saved ? t.discover.saved(event.title) : t.discover.save(event.title)} onClick={() => onToggle(event)}>
          <BookmarkSimpleIcon size={22} weight={saved ? 'fill' : 'regular'} aria-hidden />
        </button>
      }
    />
  );
}

/** A heading and its cards. */
export function EventGroup({ title, events, first, deadline, ...actions }: EventActions & { title: string; events: PublicEvent[]; deadline?: boolean; /** This one is drawn large. */ first?: PublicEvent | undefined }) {
  if (events.length === 0) return null;
  return (
    <section className="group">
      <h2>{title}</h2>
      <ul className="cards">
        {events.map((event) => (
          <li key={event.id}>
            <EventCard event={event} size={event === first ? 'lg' : 'md'} deadline={deadline} {...actions} />
          </li>
        ))}
      </ul>
    </section>
  );
}
