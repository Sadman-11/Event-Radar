import { useId, useState } from 'react';
import type { PublicEvent } from '../../data/events';
import type { Waiting } from '../../data/review';
import type { Problem } from '../../data/team';
import { problemOf } from '../account';
import { UserTitle } from '../components/AskSheet';
import { Button, DatePill, IconButton, NotchCard, Sheet, UserText } from '../components/basics';
import { Fact, Mistake } from '../components/PageParts';
import { PosterTitle } from '../components/PosterTitle';
import { hoursText } from '../events';
import { isBangla, placeText, priceText, useLanguage } from '../i18n';
import { ArrowLeftIcon, ArrowSquareOutIcon, CalendarBlankIcon, CheckCircleIcon, ClockIcon, MapPinIcon, TicketIcon, UserCircleIcon, UsersIcon, XIcon } from '../icons';
import { useBack } from '../lib/navigation';
import { approve, change, reject } from '../review';
import { useStore } from '../store';

interface Props {
  event: PublicEvent;
  waiting?: Waiting | undefined;
  onBack: () => void;
  /** It is decided. `gone` when the event has no page any more. */
  onDone: (gone: boolean) => void;
}

/** Everything a decision needs, with the whole web address of every link, because that is what gets published. */
export function ReviewEventScreen({ event, waiting, onBack, onDone }: Props) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, say } = useStore();
  const [asking, setAsking] = useState<'reject' | 'cancel' | 'archive' | null>(null);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useId();
  useBack(true, onBack);

  const act = async (run: () => Promise<void>, words: string, gone: boolean) => {
    setBusy(true);
    setProblem(null);
    try {
      await run();
      setAsking(null);
      // The review page says it itself, next to the way to take it back.
      if (!waiting) say(words);
      onDone(gone);
    } catch (error) {
      const what = problemOf(error);
      setBusy(false);
      if (what === 'needReason') return setProblem(what);
      setAsking(null);
      say(t.answers[what]);
      if (what === 'gone') onDone(false);
    }
  };
  const place = event.online ? t.detail.online : placeText(event.place, language);
  const link = (url: string) => (
    <a href={url} target="_blank" rel="noopener noreferrer" className="wrap">
      {url}
    </a>
  );
  const no = <Button look="line" onClick={() => setAsking(null)} disabled={busy} wide autoFocus>{t.review.back}</Button>;

  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
      </header>
      <div className="scroll">
        <NotchCard as="article" className="poster" tone={event.category} pill={<DatePill {...f.pill(event.startsAt)} />}>
          <p className="card-when">{t.categories[event.category]}</p>
          <PosterTitle text={event.title} />
          {event.cancelled && <p className="poster-flag">{t.mine.cancelled}</p>}
        </NotchCard>
        <div className="facts">
          {waiting && (
            <Fact icon={ClockIcon} title={waiting.from ? <UserText>{t.review.from(waiting.from, f.dayTime(waiting.sentAt, now))}</UserText> : t.review.sent(f.dayTime(waiting.sentAt, now))} />
          )}
          <Fact icon={CalendarBlankIcon} title={f.fullDate(event.startsAt, now)}>{hoursText(event, language)}</Fact>
          {event.registerBy && <Fact icon={ClockIcon} title={t.detail.registerBy(f.fullDate(event.registerBy, now))}>{f.time(event.registerBy)}</Fact>}
          {place && <Fact icon={MapPinIcon} title={<UserText>{place}</UserText>} />}
          <Fact icon={TicketIcon} title={event.price ? priceText(event.price, language) : t.detail.feeUnknown} />
          {event.host && <Fact icon={UserCircleIcon} title={<UserText>{event.host}</UserText>}>{t.detail.host}</Fact>}
          {event.going > 0 && <Fact icon={UsersIcon} title={t.detail.count(f.number(event.going))} />}
          {event.registerUrl && <Fact icon={ArrowSquareOutIcon} title={t.detail.register}>{link(event.registerUrl)}</Fact>}
          {event.url && <Fact icon={ArrowSquareOutIcon} title={t.detail.page}>{link(event.url)}</Fact>}
        </div>
        {event.description && (
          <section className="about">
            <h2>{t.detail.about}</h2>
            <p className="prose" lang={isBangla(event.description) ? 'bn' : 'en'}>{event.description}</p>
          </section>
        )}
        {event.imageUrl && <img className="picture" src={event.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      </div>

      <footer className="act">
        {waiting ? (
          <>
            <Button look="main" icon={CheckCircleIcon} onClick={() => void act(() => approve(event), t.review.approved(event.title), false)} disabled={busy} wide>{t.review.approve}</Button>
            <Button look="line" icon={XIcon} onClick={() => setAsking('reject')} disabled={busy} wide>{t.review.reject}</Button>
          </>
        ) : (
          <>
            {!event.cancelled && <Button look="line" onClick={() => setAsking('cancel')} disabled={busy} wide>{t.review.cancel}</Button>}
            <Button look="line" onClick={() => setAsking('archive')} disabled={busy} wide>{t.review.archive}</Button>
          </>
        )}
      </footer>

      {asking === 'reject' && (
        <Sheet
          title={<UserTitle make={t.review.rejectTitle} name={event.title} />}
          onClose={() => setAsking(null)}
          actions={
            <>
              <Button onClick={() => void act(() => reject(event, reason), t.review.rejected(event.title), false)} disabled={busy} wide>{t.review.rejectYes}</Button>
              <Button look="line" onClick={() => setAsking(null)} disabled={busy} wide>{t.review.back}</Button>
            </>
          }
        >
          <div className="field">
            <label htmlFor={field}>{t.review.reason}</label>
            <textarea id={field} rows={3} maxLength={500} value={reason} autoFocus aria-invalid={problem ? true : undefined} aria-describedby={`${field}-hint`} onChange={(e) => { setReason(e.target.value); setProblem(null); }} />
            <div id={`${field}-hint`}>{problem ? <Mistake>{t.answers[problem]}</Mistake> : <small>{t.review.reasonHint}</small>}</div>
          </div>
        </Sheet>
      )}
      {(asking === 'cancel' || asking === 'archive') && (
        <Sheet
          title={<UserTitle make={asking === 'cancel' ? t.review.cancelTitle : t.review.archiveTitle} name={event.title} />}
          onClose={() => setAsking(null)}
          actions={
            <>
              <Button onClick={() => void act(() => change(event, asking), asking === 'cancel' ? t.review.cancelled(event.title) : t.review.archived(event.title), asking === 'archive')} disabled={busy} wide>
                {asking === 'cancel' ? t.review.cancel : t.review.archiveYes}
              </Button>
              {no}
            </>
          }
        >
          <p>{asking === 'cancel' ? t.review.cancelBody : t.review.archiveBody}</p>
        </Sheet>
      )}
    </div>
  );
}
