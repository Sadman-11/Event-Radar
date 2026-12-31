import { useRef, useState, type ReactNode } from 'react';
import { isPast } from '../../data/dhaka';
import type { PublicEvent } from '../../data/events';
import type { SavedItem } from '../../data/items';
import { goingTo } from '../../data/team';
import { useAccount } from '../account';
import { UserTitle } from '../components/AskSheet';
import { Button, DatePill, IconButton, LinkButton, NotchCard, Notice, Sheet, UserText } from '../components/basics';
import { toneOf } from '../components/DateCard';
import { Fact } from '../components/PageParts';
import { PosterTitle } from '../components/PosterTitle';
import { ReminderHealth, RemindPanel } from '../components/RemindPanel';
import { hoursText, personName } from '../events';
import { isBangla, placeText, priceText, useLanguage } from '../i18n';
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  BellIcon,
  CalendarBlankIcon,
  CheckCircleIcon,
  ClockIcon,
  LockSimpleIcon,
  MapPinIcon,
  NoteIcon,
  PencilSimpleIcon,
  ShieldCheckIcon,
  TicketIcon,
  TrashIcon,
  UserCircleIcon,
  UsersIcon,
  WarningCircleIcon,
  XIcon,
} from '../icons';
import { useBack } from '../lib/navigation';
import { useStore } from '../store';

interface Props {
  /** The saved date, if there is one. */
  item: SavedItem | undefined;
  /** The event in the database, when it is known. */
  event: PublicEvent | undefined;
  /** Opened from My dates, so the page closes once the date is gone. */
  own: boolean;
  onBack: () => void;
  onEdit: () => void;
  onSaveEvent: (event: PublicEvent) => Promise<void>;
  /** Tells the team, and keeps the date and its reminders on this phone in step. */
  onGoing: (event: PublicEvent, going: boolean) => Promise<void>;
  onGone: (message: string) => void;
  /** Only for moderators and admins, and only for public events. */
  onManage?: ((event: PublicEvent) => void) | undefined;
}

export function DetailScreen({ item, event: current, own, onBack, onEdit, onSaveEvent, onGoing, onGone, onManage }: Props) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, planned, status, putItem, removeItem, askPermission, offerExact, say } = useStore();
  const { phase: account, team } = useAccount();
  const [deleting, setDeleting] = useState(false);
  const [telling, setTelling] = useState(false);
  useBack(true, onBack);
  // An event can leave the lists while its page is open. The page then keeps what it had.
  const last = useRef(current);
  if (current) last.current = current;
  const event = current ?? last.current;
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
  const place = (hosted ? placeText(source.place, language) : source.place) ?? (event?.online ? t.detail.online : undefined);

  const people = event ? goingTo(team, event.id) : [];
  const going = people.some((p) => p.me);
  const left = event?.capacity === undefined ? undefined : Math.max(0, event.capacity - event.going);
  /** One button on the page is violet: the next thing to do. */
  const next = Boolean(event) && !past && !cancelled && (account === 'off' ? !item : !going);
  const tell = async (yes: boolean) => {
    if (!event) return;
    setTelling(true);
    await onGoing(event, yes);
    setTelling(false);
  };

  const hours = hoursText(source, language);
  const registerBy = event?.registerBy;
  const registerClosed = registerBy !== undefined && Date.parse(registerBy) <= now;

  const remove = async () => {
    if (!item) return;
    try {
      await removeItem(item.id);
      setDeleting(false);
      const words = hosted ? t.toast.removed : t.toast.deleted;
      if (own) onGone(words);
      else say(words);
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
          {registerBy && !past && !cancelled && (
            <Fact icon={ClockIcon} title={(registerClosed ? t.detail.registerClosed : t.detail.registerBy)(f.fullDate(registerBy, now))}>
              {registerClosed ? t.detail.registerClosedHint : f.time(registerBy)}
            </Fact>
          )}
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
          {isEvent && source.url && (
            <Fact icon={ArrowSquareOutIcon} title={t.detail.page}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {new URL(source.url).hostname.replace(/^www\./, '')}
              </a>
            </Fact>
          )}
          {event?.price && (
            <Fact icon={TicketIcon} title={priceText(event.price, language)}>
              {!past && !cancelled && left !== undefined && (left > 0 ? t.detail.left(f.number(left), left) : t.detail.full)}
            </Fact>
          )}
          {event?.feeUnknown && (
            <Fact icon={TicketIcon} title={t.detail.feeUnknown}>
              {t.detail.feeHint}
            </Fact>
          )}
          {event && (people.length > 0 || event.going > 0) && (
            <Fact icon={UsersIcon} title={t.detail.whoIsGoing}>
              {people.length > 0 && (
                <>
                  <UserText>{f.list(people.map((p) => personName(p, language)))}</UserText>
                  <br />
                </>
              )}
              {event.going > 0 && t.detail.count(f.number(event.going))}
            </Fact>
          )}
          {event?.teamId && (
            <Fact icon={LockSimpleIcon} title={t.detail.teamOnly}>
              {t.detail.teamOnlyBody}
            </Fact>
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
        {event?.imageUrl && <Poster key={event.imageUrl} url={event.imageUrl} />}
        {event && !event.teamId && onManage && (
          <div className="more">
            <Button look="line" icon={ShieldCheckIcon} onClick={() => onManage(event)} wide>
              {t.review.manage}
            </Button>
          </div>
        )}
      </div>

      <footer className="act">
        {registerUrl && !past && !cancelled && (
          <LinkButton href={registerUrl} look={registerClosed ? 'line' : next ? 'ink' : 'main'} icon={ArrowSquareOutIcon} full>
            {t.detail.register}
          </LinkButton>
        )}
        {event?.hostSees && !past && !cancelled && account !== 'off' && !going && left !== 0 && <p className="act-note">{t.detail.hostSees}</p>}
        {event && !past && !cancelled && account !== 'off' && !going && (
          <Button look="main" icon={CheckCircleIcon} onClick={() => void tell(true)} disabled={telling || left === 0} wide>
            {left === 0 ? t.detail.full : t.detail.imGoing}
          </Button>
        )}
        {event && !past && going && (
          <Button look="line" icon={XIcon} onClick={() => void tell(false)} disabled={telling} wide>
            {t.detail.cantGo}
          </Button>
        )}
        {!item && event && !past && !cancelled && (
          <Button look={account === 'off' ? 'main' : 'line'} icon={BellIcon} onClick={() => void onSaveEvent(event)} wide>
            {t.remind.button}
          </Button>
        )}
        {item && !hosted && (
          <Button icon={PencilSimpleIcon} onClick={onEdit} wide>
            {t.detail.edit}
          </Button>
        )}
        {item && !(going && !past) && (
          <Button look="line" icon={TrashIcon} onClick={() => setDeleting(true)} wide={hosted}>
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

/** The host's own picture. One that does not load leaves no hole. */
function Poster({ url }: { url: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return <img className="picture" src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}
