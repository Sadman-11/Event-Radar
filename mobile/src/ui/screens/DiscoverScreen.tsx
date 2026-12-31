import { useEffect, useState, type ReactNode } from 'react';
import { byClosing } from '../../../../shared/closing';
import { CATEGORIES, type Category } from '../../data/categories';
import { DAY } from '../../data/dhaka';
import { DAYS_AHEAD } from '../../data/events';
import { loadTeam, useAccount } from '../account';
import { Button, Notice } from '../components/basics';
import { EventGroup, type EventActions } from '../components/EventCard';
import { Ghosts, OldList, PageTitle, State } from '../components/PageParts';
import { eventIsPast, splitWeek } from '../events';
import { useLanguage } from '../i18n';
import { CalendarBlankIcon, PlugsIcon, ShieldCheckIcon, WifiSlashIcon } from '../icons';
import { isStaff, loadReview, useReview } from '../review';
import { useStore } from '../store';
import { useEvents } from '../use-events';

interface Props extends EventActions {
  shown: boolean;
  onMine: () => void;
  onSettings: () => void;
  onReview: () => void;
}

/** Drawing hundreds of cards at once makes a small phone stutter. */
const STEP = 30;

/** The website's public events, and those of the person's own teams. */
export function DiscoverScreen({ shown, onMine, onSettings, onReview, ...actions }: Props) {
  const { t, f } = useLanguage();
  const { events, now, loadEvents } = useStore();
  const { role, waiting } = useReview();
  const { phase: account } = useAccount();
  const { all } = useEvents();
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [sort, setSort] = useState<'date' | 'deadline'>('date');
  const [room, setRoom] = useState(STEP);

  // Fetch when the page is opened, not at launch.
  useEffect(() => {
    if (!shown) return;
    void loadEvents();
    if (account !== 'in') return;
    void loadTeam();
    void loadReview();
  }, [shown, account, loadEvents]);

  const list = all.filter((e) => !eventIsPast(e, now));
  const kinds = ([...CATEGORIES, 'other'] as Category[]).filter((c) => list.some((e) => e.category === c));
  const active = filter !== 'all' && kinds.includes(filter) ? filter : 'all';
  const chosen = active === 'all' ? list : list.filter((e) => e.category === active);
  const closing = byClosing(chosen.filter((e) => !e.cancelled), now);
  // An event further away is only in the list because its registration closes sooner.
  const near = chosen.filter((e) => e.teamId || Date.parse(e.startsAt) <= now + DAYS_AHEAD * DAY);
  const wanted = sort === 'date' ? near : [...closing.open, ...closing.unknown, ...closing.closed];
  const drawn = wanted.slice(0, room);
  const { soon, later } = splitWeek(drawn, now);

  let body: ReactNode;
  if (events.phase === 'off') {
    body = (
      <State icon={<PlugsIcon size={28} aria-hidden />} title={t.discover.offTitle} text={t.discover.offBody} action={<Button onClick={onMine} wide>{t.discover.offButton}</Button>}>
        <p className="legend-title">{t.discover.offLegend}</p>
        <ul className="legend">
          {CATEGORIES.map((c) => (
            <li key={c} data-tone={c}>
              {t.categoriesMany[c]}
            </li>
          ))}
        </ul>
      </State>
    );
  } else if (list.length === 0 && events.phase === 'failed') {
    body = (
      <State icon={<WifiSlashIcon size={28} aria-hidden />} title={t.discover.failTitle} text={t.discover.failBody} action={<Button onClick={() => void loadEvents(0)} wide>{t.common.retry}</Button>} />
    );
  } else if (list.length === 0 && events.phase !== 'ready') {
    body = <Ghosts label={t.discover.loading} />;
  } else if (list.length === 0) {
    body = (
      <>
        <OldList />
        <State icon={<CalendarBlankIcon size={28} aria-hidden />} title={t.discover.emptyTitle} text={t.discover.emptyBody} action={<Button look="line" onClick={() => void loadEvents(0)} wide>{t.discover.look}</Button>} />
      </>
    );
  } else {
    body = (
      <>
        <OldList />
        {kinds.length > 1 && (
          <div className="chips" role="group" aria-label={t.form.type}>
            {(['all', ...kinds] as const).map((c) => (
              <button type="button" className="chip" key={c} aria-pressed={active === c} onClick={() => setFilter(c)}>
                {c === 'all' ? t.discover.all : t.categoriesMany[c]}
              </button>
            ))}
          </div>
        )}
        <div className="segments" role="group" aria-label={t.discover.sort}>
          <button type="button" aria-pressed={sort === 'date'} onClick={() => setSort('date')}>{t.discover.byDate}</button>
          <button type="button" aria-pressed={sort === 'deadline'} onClick={() => setSort('deadline')}>{t.discover.byDeadline}</button>
        </div>
        {sort === 'date' ? (
          <>
            <EventGroup title={t.discover.soon} events={soon} first={wanted[0]} {...actions} />
            <EventGroup title={t.discover.later} events={later} first={wanted[0]} {...actions} />
          </>
        ) : (
          <>
            <EventGroup title={t.discover.deadlines} events={closing.open.filter((e) => drawn.includes(e))} first={wanted[0]} deadline {...actions} />
            <EventGroup title={t.discover.noDeadline} events={closing.unknown.filter((e) => drawn.includes(e))} {...actions} />
            <EventGroup title={t.discover.closed} events={closing.closed.filter((e) => drawn.includes(e))} deadline {...actions} />
          </>
        )}
        {wanted.length > room && (
          <div className="more">
            <Button look="line" onClick={() => setRoom(room + STEP)} wide>
              {t.discover.more}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="scroll">
      <PageTitle title={t.discover.title} onSettings={onSettings} />
      {isStaff(role) && waiting.length > 0 && (
        <Notice icon={ShieldCheckIcon} title={t.review.count(f.number(waiting.length), waiting.length)} action={<Button look="line" onClick={onReview} wide>{t.review.open}</Button>} />
      )}
      {body}
    </div>
  );
}
