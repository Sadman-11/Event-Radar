import { useEffect, useState, type ReactNode } from 'react';
import { CATEGORIES, type Category } from '../../data/categories';
import { isPast } from '../../data/dhaka';
import type { PublicEvent } from '../../data/events';
import { Button, NotchCard } from '../components/basics';
import { DateCard } from '../components/DateCard';
import { priceText, useLanguage } from '../i18n';
import { BookmarkSimpleIcon, CalendarBlankIcon, PlugsIcon, WifiSlashIcon } from '../icons';
import { eventItemId, useStore } from '../store';

interface Props {
  shown: boolean;
  onOpen: (event: PublicEvent) => void;
  onSave: (event: PublicEvent) => Promise<void>;
  onMine: () => void;
}

export function DiscoverScreen({ shown, onOpen, onSave, onMine }: Props) {
  const language = useLanguage();
  const { t } = language;
  const { events, items, now, loadEvents, removeItem, say } = useStore();
  const [filter, setFilter] = useState<Category | 'all'>('all');

  // Fetch when the page is opened, not at launch.
  useEffect(() => {
    if (shown) void loadEvents();
  }, [shown, loadEvents]);

  const list = events.events
    .filter((e) => !isPast({ kind: 'event', startsAt: e.startsAt, ...(e.endsAt ? { endsAt: e.endsAt } : {}) }, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const kinds = ([...CATEGORIES, 'other'] as Category[]).filter((c) => list.some((e) => e.category === c));
  const active = filter !== 'all' && kinds.includes(filter) ? filter : 'all';
  const visible = active === 'all' ? list : list.filter((e) => e.category === active);
  const saved = new Set(items.map((i) => i.id));

  const toggle = async (event: PublicEvent) => {
    const id = eventItemId(event.id);
    if (!saved.has(id)) return onSave(event);
    try {
      await removeItem(id);
      say(t.toast.removed);
    } catch {
      say(t.toast.failed);
    }
  };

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
  } else if (events.phase === 'failed') {
    body = (
      <State icon={<WifiSlashIcon size={28} aria-hidden />} title={t.discover.failTitle} text={t.discover.failBody} action={<Button onClick={() => void loadEvents()} wide>{t.common.retry}</Button>} />
    );
  } else if (events.phase === 'loading' || events.phase === 'idle') {
    body = (
      <div className="cards" role="status">
        <span className="sr">{t.discover.loading}</span>
        <div className="ghost" />
        <div className="ghost" />
        <div className="ghost" />
      </div>
    );
  } else if (list.length === 0) {
    body = (
      <State icon={<CalendarBlankIcon size={28} aria-hidden />} title={t.discover.emptyTitle} text={t.discover.emptyBody} action={<Button onClick={() => void loadEvents()} wide>{t.common.retry}</Button>} />
    );
  } else {
    body = (
      <>
        {kinds.length > 1 && (
          <div className="chips" role="group" aria-label={t.form.type}>
            {(['all', ...kinds] as const).map((c) => (
              <button type="button" className="chip" key={c} aria-pressed={active === c} onClick={() => setFilter(c)}>
                {c === 'all' ? t.discover.all : t.categoriesMany[c]}
              </button>
            ))}
          </div>
        )}
        <ul className="cards">
          {visible.map((event, i) => {
            const isSaved = saved.has(eventItemId(event.id));
            const price = event.price && priceText(event.price, language);
            return (
              <li key={event.id}>
                <DateCard
                  id={eventItemId(event.id)}
                  tone={event.category}
                  startsAt={event.startsAt}
                  title={event.title}
                  place={event.place ?? (event.online ? t.detail.online : undefined)}
                  size={i === 0 ? 'lg' : 'md'}
                  onOpen={() => onOpen(event)}
                  foot={<span>{event.cancelled ? t.mine.cancelled : (price ?? t.categories[event.category])}</span>}
                  corner={
                    <button
                      type="button"
                      className="save"
                      aria-pressed={isSaved}
                      aria-label={isSaved ? t.discover.saved(event.title) : t.discover.save(event.title)}
                      onClick={() => void toggle(event)}
                    >
                      <BookmarkSimpleIcon size={22} weight={isSaved ? 'fill' : 'regular'} aria-hidden />
                    </button>
                  }
                />
              </li>
            );
          })}
        </ul>
        {events.nextCursor && active === 'all' && (
          <div className="more">
            <Button look="line" onClick={() => void loadEvents(true)} disabled={events.loadingMore} wide>
              {events.loadingMore ? t.discover.loading : t.discover.more}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="scroll">
      <header className="pagetitle">
        <h1>{t.discover.title}</h1>
      </header>
      {body}
    </div>
  );
}

/** A page with nothing to list still gets the brand shape, one headline and one button. */
function State({ icon, title, text, action, children }: { icon: ReactNode; title: string; text: string; action: ReactNode; children?: ReactNode }) {
  return (
    <NotchCard as="section" className="state" pill={<span className="pill">{icon}</span>}>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        {children}
        {action}
      </div>
    </NotchCard>
  );
}
