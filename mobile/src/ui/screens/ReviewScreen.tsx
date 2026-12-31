import { useEffect, useState, type ReactNode } from 'react';
import type { PublicEvent } from '../../data/events';
import type { Waiting } from '../../data/review';
import { problemOf } from '../account';
import { Button, IconButton, Notice } from '../components/basics';
import { DateCard } from '../components/DateCard';
import { Ghosts, State } from '../components/PageParts';
import { eventIsPast } from '../events';
import { placeText, useLanguage } from '../i18n';
import { ArrowLeftIcon, CheckCircleIcon, ShieldCheckIcon, WifiSlashIcon } from '../icons';
import { useBack } from '../lib/navigation';
import { loadReview, undo, useReview } from '../review';
import { useStore } from '../store';

interface Props {
  onBack: () => void;
  onOpen: (event: PublicEvent, waiting?: Waiting) => void;
}

/** What moderators and admins do most on a phone: decide about new events, and take one off the site. */
export function ReviewScreen({ onBack, onOpen }: Props) {
  const language = useLanguage();
  const { t, f } = language;
  const { events, now, loadEvents, say } = useStore();
  const { waiting, phase, last } = useReview();
  const [list, setList] = useState<'waiting' | 'live'>('waiting');
  const [undoing, setUndoing] = useState(false);
  useBack(true, onBack);
  useEffect(() => {
    void loadReview(5_000);
    void loadEvents();
  }, [loadEvents]);

  const live = events.events.filter((e) => !e.teamId && !eventIsPast(e, now));
  const card = (event: PublicEvent, foot: string, item?: Waiting) => (
    <li key={event.id}>
      <DateCard
        id={`review:${event.id}`}
        tone={event.category}
        startsAt={event.startsAt}
        allDay={event.allDay}
        title={event.title}
        place={event.online ? t.detail.online : placeText(event.place, language)}
        size="md"
        onOpen={() => onOpen(event, item)}
        foot={<span>{foot}</span>}
      />
    </li>
  );
  const takeBack = async () => {
    setUndoing(true);
    try {
      await undo();
      say(t.review.undone);
      void loadEvents(0);
    } catch (error) {
      say(t.answers[problemOf(error)]);
    }
    setUndoing(false);
  };

  let body: ReactNode;
  if (list === 'live')
    body = live.length > 0
      ? <ul className="cards">{live.map((e) => card(e, e.cancelled ? t.mine.cancelled : t.categories[e.category]))}</ul>
      : <State icon={<ShieldCheckIcon size={28} aria-hidden />} title={t.review.liveEmptyTitle} text={t.review.liveEmptyBody} action={<Button look="line" onClick={() => void loadEvents(0)} wide>{t.discover.look}</Button>} />;
  else if (waiting.length > 0)
    body = <ul className="cards">{waiting.map((w) => card(w.event, w.from ? t.review.from(w.from, f.dayTime(w.sentAt, now)) : t.review.sent(f.dayTime(w.sentAt, now)), w))}</ul>;
  else if (phase === 'failed')
    body = <State icon={<WifiSlashIcon size={28} aria-hidden />} title={t.review.failTitle} text={t.review.failBody} action={<Button onClick={() => void loadReview(0)} wide>{t.common.retry}</Button>} />;
  else if (phase === 'ready')
    body = <State icon={<ShieldCheckIcon size={28} aria-hidden />} title={t.review.emptyTitle} text={t.review.emptyBody} action={<Button look="line" onClick={() => void loadReview(0)} wide>{t.discover.look}</Button>} />;
  else body = <Ghosts label={t.review.loading} />;

  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
        <h1>{t.review.title}</h1>
      </header>
      <div className="scroll">
        {last && (
          <Notice icon={CheckCircleIcon} title={t.review[last.did](last.title)} action={<Button look="line" onClick={() => void takeBack()} disabled={undoing} wide>{t.review.undo}</Button>} />
        )}
        <div className="chips" role="group" aria-label={t.review.title}>
          <button type="button" className="chip" aria-pressed={list === 'waiting'} onClick={() => setList('waiting')}>
            {t.review.waiting}{waiting.length > 0 ? ` ${f.number(waiting.length)}` : ''}
          </button>
          <button type="button" className="chip" aria-pressed={list === 'live'} onClick={() => setList('live')}>{t.review.live}</button>
        </div>
        {body}
      </div>
    </div>
  );
}
