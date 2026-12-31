import { useState, type ReactNode } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { dayIndex, isPast } from '../../data/dhaka';
import type { PublicEvent } from '../../data/events';
import type { SavedItem } from '../../data/items';
import { UserTitle } from '../components/AskSheet';
import { Button, DatePill, IconButton, LinkButton, NotchCard, Notice, Sheet, UserText } from '../components/basics';
import { toneOf } from '../components/DateCard';
import { PosterTitle } from '../components/PosterTitle';
import { ReminderHealth, RemindPanel } from '../components/RemindPanel';
import { isBangla, priceText, useLanguage } from '../i18n';
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  BellIcon,
  CalendarBlankIcon,
  ClockIcon,
  MapPinIcon,
  NoteIcon,
  PencilSimpleIcon,
  TicketIcon,
  TrashIcon,
  UserCircleIcon,
  WarningCircleIcon,
} from '../icons';
import { useBack } from '../lib/navigation';
import { useStore } from '../store';

interface Props {
  /** The saved date, if there is one. */
  item: SavedItem | undefined;
  /** The public event, when opened from Discover. */
  event: PublicEvent | undefined;
  onBack: () => void;
  onEdit: () => void;
  onSaveEvent: (event: PublicEvent) => Promise<void>;
  onGone: (message: string) => void;
}

export function DetailScreen({ item, event, onBack, onEdit, onSaveEvent, onGone }: Props) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, planned, status, putItem, removeItem, askPermission, offerExact, say } = useStore();
  const [deleting, setDeleting] = useState(false);
  useBack(true, onBack);
  const source = item ?? event;
  if (!source) return null;

  const isEvent = Boolean(event) || item?.kind === 'event';
  /** Kept up to date from Discover. An event the person added by hand or from a link is theirs to edit. */
  const hosted = Boolean(event) || Boolean(item?.sourceId);
  const registerUrl = item?.registerUrl ?? event?.registerUrl;
  const startsAt = source.startsAt;
  const past = isPast({ kind: item?.kind ?? 'event', startsAt, ...(source.endsAt ? { endsAt: source.endsAt } : {}) }, now);
  const cancelled = source.cancelled === true;
  const tone = item ? toneOf(item) : (event?.category ?? 'other');
  const kind = item && item.kind !== 'event' ? t.kinds[item.kind] : t.categories[event?.category ?? item?.category ?? 'other'];
  const place = source.place ?? (event?.online ? t.detail.online : undefined);

  let hours = f.time(startsAt);
  if (source.endsAt) {
    const sameDay = dayIndex(Date.parse(source.endsAt)) === dayIndex(Date.parse(startsAt));
    hours = sameDay
      ? t.time.range(hours, f.time(source.endsAt))
      : `${hours}. ${t.time.until(f.shortDate(source.endsAt), f.time(source.endsAt))}`;
  }

  const remove = async () => {
    if (!item) return;
    try {
      await removeItem(item.id);
      setDeleting(false);
      const words = hosted ? t.toast.removed : t.toast.deleted;
      if (event) say(words);
      else onGone(words);
    } catch {
      setDeleting(false);
      say(t.toast.failed);
    }
  };

  const setOffsets = async (offsets: number[], turnedOn: boolean) => {
    if (!item) return;
    try {
      await putItem({ ...item, offsets, updatedAt: new Date().toISOString() });
      // Turning a reminder on is the moment to ask, and only if Android has not been asked yet.
      if (turnedOn && status?.notifications === 'prompt') await askPermission();
      else if (turnedOn) offerExact(status);
    } catch {
      say(t.toast.failed);
    }
  };

  let reminders: ReactNode = null;
  if (cancelled) reminders = <Notice icon={WarningCircleIcon}>{t.remind.cancelled}</Notice>;
  else if (past) reminders = <Notice icon={ClockIcon}>{t.remind.past}</Notice>;
  else if (item) {
    const health = item.offsets.length > 0 && <ReminderHealth />;
    const off = status !== null && status.notifications !== 'granted';
    reminders = (
      <>
        {off && health}
        <RemindPanel
          kind={item.kind}
          startsAt={item.startsAt}
          offsets={item.offsets}
          planned={planned.filter((p) => p.itemId === item.id)}
          onChange={(offsets, turnedOn) => void setOffsets(offsets, turnedOn)}
        />
        {!off && health}
      </>
    );
  }

  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
      </header>

      <div className="scroll">
        <NotchCard as="article" className="poster" tone={tone} pill={<DatePill {...f.pill(startsAt)} />}>
          <p className="card-when">
            {kind}
            {!past && !cancelled && (
              <>
                <br />
                {f.away(startsAt, now)}
              </>
            )}
          </p>
          <PosterTitle text={source.title} />
          {cancelled && <p className="poster-flag">{t.detail.cancelled}</p>}
        </NotchCard>

        <div className="facts">
          <Fact icon={CalendarBlankIcon} title={f.fullDate(startsAt, now)}>
            {hours}
          </Fact>
          {place && (
            <Fact icon={MapPinIcon} title={<UserText>{place}</UserText>}>
              {isEvent && source.place && !event?.online && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(source.place)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.detail.maps}
                </a>
              )}
            </Fact>
          )}
          {isEvent && !hosted && source.url && (
            <Fact icon={ArrowSquareOutIcon} title={t.detail.page}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {new URL(source.url).hostname.replace(/^www\./, '')}
              </a>
            </Fact>
          )}
          {event?.price && (
            <Fact icon={TicketIcon} title={priceText(event.price, language)} />
          )}
          {event?.host && (
            <Fact icon={UserCircleIcon} title={<UserText>{event.host}</UserText>}>
              {t.detail.host}
            </Fact>
          )}
          {item?.note && (
            <Fact icon={NoteIcon} title={t.detail.note}>
              <span className="prose" lang={isBangla(item.note) ? 'bn' : 'en'}>
                {item.note}
              </span>
            </Fact>
          )}
        </div>

        {reminders}

        {event?.description && (
          <section className="about">
            <h2>{t.detail.about}</h2>
            <p className="prose" lang={isBangla(event.description) ? 'bn' : 'en'}>
              {event.description}
            </p>
          </section>
        )}
      </div>

      <footer className="act">
        {registerUrl && !past && !cancelled && (
          <LinkButton href={registerUrl} look={item ? 'main' : 'ink'} icon={ArrowSquareOutIcon} full>
            {t.detail.register}
          </LinkButton>
        )}
        {!item && event && !past && !cancelled && (
          <Button look="main" icon={BellIcon} onClick={() => void onSaveEvent(event)} wide>
            {t.remind.button}
          </Button>
        )}
        {item && !hosted && (
          <Button icon={PencilSimpleIcon} onClick={onEdit} wide>
            {t.detail.edit}
          </Button>
        )}
        {hosted && source.url && (
          <LinkButton href={source.url} look={item || past || cancelled ? 'ink' : 'line'} icon={ArrowSquareOutIcon} wide={Boolean(item)}>
            {t.detail.page}
          </LinkButton>
        )}
        {item && (
          <Button look="line" icon={TrashIcon} onClick={() => setDeleting(true)}>
            {hosted ? t.detail.remove : t.detail.delete}
          </Button>
        )}
      </footer>

      {deleting && item && (
        <Sheet
          title={<UserTitle make={hosted ? t.detail.removeTitle : t.detail.deleteTitle} name={item.title} />}
          onClose={() => setDeleting(false)}
          actions={
            <>
              <Button icon={TrashIcon} onClick={() => void remove()} wide>
                {hosted ? t.detail.removeYes : t.detail.deleteYes}
              </Button>
              <Button look="line" onClick={() => setDeleting(false)} wide autoFocus>
                {t.detail.deleteNo}
              </Button>
            </>
          }
        >
          <p>{hosted ? t.detail.removeBody : t.detail.deleteBody}</p>
        </Sheet>
      )}
    </div>
  );
}

function Fact({ icon: Glyph, title, children }: { icon: Icon; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="fact">
      <Glyph size={24} aria-hidden />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  );
}
