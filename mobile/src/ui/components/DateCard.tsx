import type { ReactNode } from 'react';
import type { SavedItem } from '../../data/items';
import { placeText, useLanguage } from '../i18n';
import { BellIcon, BellSlashIcon, MapPinIcon, UsersIcon } from '../icons';
import { useStore } from '../store';
import { DatePill, NotchCard, UserText } from './basics';
import { CardTitle } from './CardTitle';

export const toneOf = (item: SavedItem) => (item.kind === 'event' ? (item.category ?? 'other') : 'mine');

interface CardProps {
  id: string;
  tone: string;
  startsAt: string;
  allDay?: boolean | undefined;
  title: string;
  place?: string | undefined;
  /** Which teammates are going, in words. */
  people?: string | undefined;
  size: 'lg' | 'md';
  foot: ReactNode;
  corner?: ReactNode;
  onOpen: () => void;
}

/** One dated card, used for private dates and public events alike. */
export function DateCard({ id, tone, startsAt, allDay, title, place, people, size, foot, corner, onOpen }: CardProps) {
  const { t, f } = useLanguage();
  return (
    <NotchCard
      as="article"
      className="card"
      tone={tone}
      size={size}
      cardId={id}
      pill={<DatePill {...f.pill(startsAt)} size={size === 'lg' ? 'md' : 'sm'} />}
    >
      <p className="card-when">
        {f.weekday(startsAt)}
        <br />
        {allDay ? t.time.allDay : f.time(startsAt)}
      </p>
      <h3>
        <button type="button" className="card-open" aria-label={title} onClick={onOpen}>
          <CardTitle text={title} />
        </button>
      </h3>
      {place && (
        <p className="card-place">
          <MapPinIcon size={18} aria-hidden />
          <span>
            <UserText>{place}</UserText>
          </span>
        </p>
      )}
      {people && (
        <p className="card-place">
          <UsersIcon size={18} weight="fill" aria-hidden />
          <span>
            <UserText>{people}</UserText>
          </span>
        </p>
      )}
      <div className="card-foot">
        {foot}
        {corner}
      </div>
    </NotchCard>
  );
}

/** A saved date: its kind on the left, its next reminder on the right. */
export function ItemCard({ item, size, onOpen }: { item: SavedItem; size: 'lg' | 'md'; onOpen: () => void }) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, planned, status } = useStore();
  const kind = item.kind === 'event' ? t.categories[item.category ?? 'other'] : t.kinds[item.kind];

  const next = planned
    .filter((p) => p.itemId === item.id && Date.parse(p.fireAt) > now)
    .sort((a, b) => Date.parse(a.fireAt) - Date.parse(b.fireAt))[0];
  const off = status !== null && status.notifications !== 'granted';
  let bell: ReactNode = null;
  if (item.cancelled) bell = <span>{t.mine.cancelled}</span>;
  else if (item.offsets.length === 0) bell = <Bell off text={t.mine.noReminders} />;
  else if (off) bell = <Bell off text={t.mine.remindersOff} />;
  else if (next) bell = <Bell text={f.dayTime(next.fireAt, now)} />;

  return (
    <DateCard
      id={item.id}
      tone={toneOf(item)}
      startsAt={item.startsAt}
      allDay={item.allDay}
      title={item.title}
      place={item.sourceId ? placeText(item.place, language) : item.place}
      size={size}
      onOpen={onOpen}
      foot={<span>{kind}</span>}
      corner={bell}
    />
  );
}

function Bell({ off, text }: { off?: boolean; text: string }) {
  const Glyph = off ? BellSlashIcon : BellIcon;
  return (
    <span className="card-bell">
      <Glyph size={18} weight={off ? 'regular' : 'fill'} aria-hidden />
      {text}
    </span>
  );
}
