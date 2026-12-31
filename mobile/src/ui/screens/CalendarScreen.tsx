import { useEffect, useMemo, useState } from 'react';
import { connected } from '../../data/backend';
import { byDay, firstDay, monthDays, monthOf } from '../../data/calendar';
import { dayIndex, dayToDate, HOUR } from '../../data/dhaka';
import { fetchBetween, type PublicEvent } from '../../data/events';
import type { SavedItem } from '../../data/items';
import { goingTo } from '../../data/team';
import { loadTeam, useAccount } from '../account';
import { Button, DatePill, IconButton, NotchCard, Notice } from '../components/basics';
import { ItemCard, toneOf } from '../components/DateCard';
import { EventCard, type EventActions } from '../components/EventCard';
import { PageTitle } from '../components/PageParts';
import { useEvents } from '../use-events';
import { useLanguage } from '../i18n';
import { CaretLeftIcon, CaretRightIcon, WifiSlashIcon } from '../icons';
import { eventItemId, useStore } from '../store';

interface Props extends EventActions {
  shown: boolean;
  onOpenItem: (id: string) => void;
  onSettings: () => void;
}

/** An event, or a date of the person's own. An event they saved is shown once, as the event. */
type Entry = { startsAt: string; endsAt?: string } & ({ event: PublicEvent; item?: undefined } | { item: SavedItem; event?: undefined });

const span = (x: { startsAt: string; endsAt?: string }) => ({ startsAt: x.startsAt, ...(x.endsAt ? { endsAt: x.endsAt } : {}) });
/** Months back and ahead. */
const REACH = 24;
const MAX_DOTS = 4;
const isOn = (e: Entry) => !(e.event ?? e.item).cancelled;

export function CalendarScreen({ shown, onOpenItem, onSettings, ...actions }: Props) {
  const { t, f } = useLanguage();
  const { now, items, loadEvents } = useStore();
  const { me, phase, team } = useAccount();
  const { all } = useEvents();
  const today = dayIndex(now);
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(monthOf(today));
  const [ours, setOurs] = useState(false);
  const [offline, setOffline] = useState(false);
  /** Months read from the database. The list on Discover only holds what is still to come. */
  const [read, setRead] = useState<Record<string, PublicEvent[]>>({});

  useEffect(() => {
    if (!shown) return;
    void loadEvents();
    if (phase === 'in') void loadTeam();
  }, [shown, phase, loadEvents]);

  const days = useMemo(() => monthDays(month), [month]);
  // What a team can see must not stay on the screen after signing out, so each account has its own months.
  const key = `${me?.id ?? ''} ${month}`;
  useEffect(() => {
    if (!shown || !connected || phase === 'loading') return;
    let open = true;
    const from = dayToDate(days[0]!).getTime() - 12 * HOUR;
    const to = dayToDate(days.at(-1)!).getTime() + 12 * HOUR;
    fetchBetween(from, to).then(
      (events) => {
        if (!open) return;
        setRead((r) => ({ ...r, [key]: events }));
        setOffline(false);
      },
      () => open && setOffline(true),
    );
    return () => {
      open = false;
    };
  }, [shown, phase, key, days]);

  const entries = useMemo(() => {
    const events = new Map([...(read[key] ?? []), ...all].map((e) => [eventItemId(e.id), e]));
    const saved = new Set(items.map((i) => i.id));
    const list: Entry[] = [];
    for (const event of events.values())
      if (!ours || saved.has(eventItemId(event.id)) || event.teamId || goingTo(team, event.id).length > 0) list.push({ ...span(event), event });
    for (const item of items) if (!events.has(item.id)) list.push({ ...span(item), item });
    return byDay(list);
  }, [read, key, all, items, ours, team]);

  const list = entries.get(day) ?? [];
  const next = days.find((d) => d > day && entries.get(d)?.some(isOn));
  const count = (d: number) => (entries.get(d) ?? []).filter(isOn).length;
  const words = (n: number) => (n === 0 ? t.calendar.none : t.calendar.count(f.number(n), n));
  const turn = (by: number) => {
    const to = month + by;
    setMonth(to);
    setDay(to === monthOf(today) ? today : firstDay(to));
  };
  const goToday = () => {
    setMonth(monthOf(today));
    setDay(today);
  };

  return (
    <div className="scroll">
      <PageTitle title={t.calendar.title} onSettings={onSettings} />
      <NotchCard as="section" className="hero month" corner="right" pill={<DatePill {...f.pill(dayToDate(day))} size="sm" />}>
        <div className="month-bar">
          {month > monthOf(today) - REACH && <IconButton icon={CaretLeftIcon} label={t.calendar.previous} onClick={() => turn(-1)} />}
          {month < monthOf(today) + REACH && <IconButton icon={CaretRightIcon} label={t.calendar.next} onClick={() => turn(1)} />}
          <button type="button" className="month-today" onClick={goToday}>
            {t.calendar.today}
          </button>
        </div>
        <h2 aria-live="polite">{f.monthYear(dayToDate(firstDay(month)))}</h2>
        <div className="month-names" aria-hidden>
          {days.slice(0, 7).map((d) => <span key={d}>{f.weekdayTiny(dayToDate(d))}</span>)}
        </div>
        <ol className="month-days">
          {days.map((d) => {
            const tones = [...new Set((entries.get(d) ?? []).filter(isOn).map((e) => (e.event ? e.event.category : toneOf(e.item))))].slice(0, MAX_DOTS);
            return (
              <li key={d}>
                <button
                  type="button"
                  aria-pressed={d === day}
                  aria-current={d === today ? 'date' : undefined}
                  aria-label={`${f.fullDate(dayToDate(d), now)}, ${words(count(d))}`}
                  data-other={monthOf(d) !== month || undefined}
                  onClick={() => setDay(d)}
                >
                  <b>{f.dayNumber(dayToDate(d))}</b>
                  <span className="dots" data-none={tones.length === 0 || undefined}>
                    {tones.map((tone) => <i key={tone} data-tone={tone} />)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </NotchCard>

      {offline && <Notice icon={WifiSlashIcon}>{t.calendar.offline}</Notice>}

      <div className="chips" role="group" aria-label={t.calendar.show}>
        {[false, true].map((only) => (
          <button type="button" className="chip" key={String(only)} aria-pressed={ours === only} onClick={() => setOurs(only)}>
            {!only ? t.calendar.everything : team && team.teams.length > 0 ? t.calendar.ours : t.calendar.mine}
          </button>
        ))}
      </div>

      <section className="group" aria-live="polite">
        <h2>{f.fullDate(dayToDate(day), now)}</h2>
        {list.length > 0 ? (
          <ul className="cards">
            {list.map((entry) =>
              entry.event ? (
                <li key={entry.event.id}>
                  <EventCard event={entry.event} {...actions} />
                </li>
              ) : (
                <li key={entry.item.id}>
                  <ItemCard item={entry.item} size="md" onOpen={() => onOpenItem(entry.item.id)} />
                </li>
              ),
            )}
          </ul>
        ) : (
          <div className="quiet">
            <p>{t.calendar.empty}</p>
            {next !== undefined && (
              <Button look="line" onClick={() => setDay(next)} wide>
                {t.calendar.goTo(f.fullDate(dayToDate(next), now))}
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
