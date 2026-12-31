import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { dayIndex, dayToDate, groupByDay, weekStart } from '../../data/dhaka';
import type { SavedItem } from '../../data/items';
import { Button, DatePill, IconButton, Logo, NotchCard } from '../components/basics';
import { ItemCard, toneOf } from '../components/DateCard';
import { ReminderHealth } from '../components/RemindPanel';
import { UpdateNotice } from '../components/UpdatePanel';
import { useLanguage } from '../i18n';
import { CaretDownIcon, GearSixIcon, PlusIcon } from '../icons';
import { useStore } from '../store';
import { DamagedNotice } from './SettingsScreen';

interface Props {
  onOpen: (id: string) => void;
  onAdd: () => void;
  onSettings: () => void;
  reveal: { id: string } | null;
}

export function MyDatesScreen({ onOpen, onAdd, onSettings, reveal }: Props) {
  const { t, f } = useLanguage();
  const { now, phase, items, damaged, change } = useStore();
  const scroller = useRef<HTMLDivElement>(null);
  const [pastOpen, setPastOpen] = useState(false);

  const scrollToCard = (id: string, block: ScrollLogicalPosition = 'start') => {
    const card = [...(scroller.current?.querySelectorAll<HTMLElement>('[data-card]') ?? [])].find((el) => el.dataset.card === id);
    card?.scrollIntoView({ block, behavior: 'smooth' });
  };
  useEffect(() => {
    if (reveal) scrollToCard(reveal.id, 'nearest');
  }, [reveal]);

  const groups = groupByDay(items, now);
  const upcoming = [...groups.today, ...groups.tomorrow, ...groups.week, ...groups.later];
  const first = upcoming[0];
  const wantsReminders = upcoming.some((i) => i.offsets.length > 0 && !i.cancelled);
  const today = <DatePill {...f.pill(now)} size="sm" />;

  const past = groups.past.length > 0 && (
    <section className="past">
      <button type="button" className="past-toggle" aria-expanded={pastOpen} onClick={() => setPastOpen(!pastOpen)}>
        <span>{t.mine.past(f.number(groups.past.length))}</span>
        <CaretDownIcon size={20} weight="bold" aria-hidden />
      </button>
      {pastOpen && (
        <ul className="cards">
          {groups.past.map((item) => (
            <li key={item.id}>
              <ItemCard item={item} size="md" onOpen={() => onOpen(item.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="scroll" ref={scroller}>
      <header className="topbar">
        <h1 className="sr">{t.mine.title}</h1>
        <Logo />
        <button type="button" className="lang" lang={t.switchToLang} onClick={() => change({ locale: t.switchToLang === 'bn' ? 'bn' : 'en' })}>
          {t.switchTo}
        </button>
        <IconButton icon={GearSixIcon} label={t.nav.settings} onClick={onSettings} />
      </header>

      {phase !== 'loading' && <UpdateNotice />}

      {phase === 'loading' ? null : upcoming.length === 0 ? (
        <>
          {damaged && <DamagedNotice />}
          <NotchCard as="section" className="hero welcome" corner="right" pill={today}>
            <div>
              <h2>{items.length === 0 ? t.mine.emptyTitle : t.mine.clearTitle}</h2>
              <p>{items.length === 0 ? t.mine.emptyBody : t.mine.clearBody}</p>
              <Button look="plain" icon={PlusIcon} onClick={onAdd} wide>
                {t.mine.add}
              </Button>
            </div>
          </NotchCard>
          {past}
        </>
      ) : (
        <>
          <NotchCard as="section" className="hero" corner="right" pill={today}>
            <WeekStrip items={upcoming} now={now} onDay={(id) => scrollToCard(id)} />
          </NotchCard>
          {damaged && <DamagedNotice />}
          {wantsReminders && <ReminderHealth quietWhenLate />}
          {(['today', 'tomorrow', 'week', 'later'] as const).map(
            (name) =>
              groups[name].length > 0 && (
                <section className="group" key={name}>
                  <h2>{t.mine.groups[name]}</h2>
                  <ul className="cards">
                    {groups[name].map((item) => (
                      <li key={item.id}>
                        <ItemCard item={item} size={item === first ? 'lg' : 'md'} onOpen={() => onOpen(item.id)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
          {past}
        </>
      )}
    </div>
  );
}

/** Saturday to Friday, with one block for each date still to come, in the colour of its kind. */
function WeekStrip({ items, now, onDay }: { items: SavedItem[]; now: number; onDay: (id: string) => void }) {
  const { t, f } = useLanguage();
  const today = dayIndex(now);
  const start = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = start + i;
    return {
      day,
      date: dayToDate(day),
      items: items.filter((item) => Math.max(today, dayIndex(Date.parse(item.startsAt))) === day),
    };
  });
  const rows = Math.max(1, ...days.map((d) => Math.min(3, d.items.length)));
  const count = days.reduce((sum, d) => sum + d.items.length, 0);

  return (
    <>
      <h2>{count === 0 ? t.mine.weekNone : t.mine.week(f.number(count), count)}</h2>
      <ol className="week" aria-label={t.mine.weekLabel} style={{ '--rows': rows } as CSSProperties}>
        {days.map(({ day, date, items: list }) => {
          const target = list[0];
          const inside = (
            <>
              <span className="week-blocks">
                {list.slice(0, 3).map((item) => (
                  <i key={item.id} data-tone={toneOf(item)} />
                ))}
              </span>
              <span className="week-name">{f.weekdayTiny(date)}</span>
              <b>{f.dayNumber(date)}</b>
            </>
          );
          return (
            <li key={day} aria-current={day === today ? 'date' : undefined} data-gone={day < today || undefined}>
              {target ? (
                <button
                  type="button"
                  aria-label={t.mine.dayWith(f.fullDate(date, now), f.number(list.length), list.length)}
                  onClick={() => onDay(target.id)}
                >
                  {inside}
                </button>
              ) : (
                <span>{inside}</span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

