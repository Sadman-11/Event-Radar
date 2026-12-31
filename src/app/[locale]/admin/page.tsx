import type { Metadata } from 'next';
import Link from 'next/link';
import { ReviewActions, UndoLast } from '@/components/admin/review-actions';
import { AdminShell, Badge, Row } from '@/components/admin/shell';
import { ButtonLink } from '@/components/ds/button';
import { placeText, priceText } from '@/components/ds/event-card';
import { CaretLeftIcon } from '@/components/ds/icons';
import { getMessages } from '@/i18n';
import { requireStaff } from '@/lib/admin';
import { ago, reviewQueue, type Waiting } from '@/lib/admin-events';
import { formatDay, formatTime, pillParts } from '@/lib/format';

export const metadata: Metadata = { title: 'Review queue', robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function QueuePage({ searchParams }: Props) {
  const { db } = await requireStaff();
  const { id } = await searchParams;
  const queue = await reviewQueue(db);
  const chosen = queue.find((w) => w.event.id === id);
  // A computer always shows one. A phone shows the list until somebody picks.
  const shown = chosen ?? queue[0];
  return (
    <AdminShell active="queue" title="Review queue" bare>
      <UndoLast />
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]">
        <section aria-labelledby="queue-title" className={`border-line lg:block lg:border-r ${chosen ? 'hidden' : ''}`}>
          <h1 id="queue-title" className="px-4 pt-5 pb-4 text-[32px] lg:px-6">Review queue</h1>
          {queue.length === 0 ? (
            <div className="grid justify-items-start gap-3 border-t border-line px-4 py-8 lg:px-6">
              <p className="text-[18px] font-semibold">Nothing is waiting.</p>
              <p className="text-muted">Public events that people send in, and what the sources bring, show up here.</p>
              <ButtonLink variant="line" size="sm" href="/admin/events">See all events</ButtonLink>
            </div>
          ) : (
            <ul>{queue.map((w) => <QueueItem key={w.event.id} waiting={w} current={shown?.event.id === w.event.id} />)}</ul>
          )}
        </section>
        {shown && <Detail waiting={shown} queue={queue} hiddenOnPhone={!chosen} />}
      </div>
    </AdminShell>
  );
}

function QueueItem({ waiting: { event, lookalike }, current }: { waiting: Waiting; current: boolean }) {
  const t = getMessages('en');
  const { day, month } = pillParts(new Date(event.startsAt), 'en');
  return (
    <li className={`relative border-t border-line last:border-b ${current ? 'lg:bg-sky' : ''}`}>
      <div className="flex items-center gap-3.5 px-4 py-3.5 lg:px-6">
        <div data-cat={event.category} className="grid h-14 w-13 flex-none place-content-center rounded-field bg-(--card) text-center text-coal">
          <span className="font-pill text-[20px] leading-none font-black [font-stretch:112%]">{day}</span>
          <span className="font-pill text-[14px] leading-[1.1] font-extrabold [font-stretch:62%]">{month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h2 lang={event.titleLang} className="font-text! text-[16px]! leading-snug! font-bold! tracking-normal! [overflow-wrap:anywhere]">
            <Link href={`/admin?id=${event.id}`} aria-current={current ? 'true' : undefined} className="after:absolute after:inset-0">{event.title}</Link>
          </h2>
          <p className="text-[14px] text-muted">{placeText(event, t, 'en')}</p>
        </div>
        {lookalike && <span className="rounded-full bg-yellow px-3 py-1 text-[14px] leading-tight font-bold text-coal">Maybe a repeat</span>}
      </div>
    </li>
  );
}

const Out = ({ to }: { to: string }) => <a href={to} target="_blank" rel="noreferrer" className="underline underline-offset-4">{to.replace(/^https?:\/\/(www\.)?/, '').slice(0, 90)}</a>;

function Detail({ waiting: { event, sentAt, from, lookalike }, queue, hiddenOnPhone }: { waiting: Waiting; queue: Waiting[]; hiddenOnPhone: boolean }) {
  const t = getMessages('en');
  const at = queue.findIndex((w) => w.event.id === event.id);
  const link = (i: number) => (queue[i] ? `/admin?id=${queue[i].event.id}` : null);
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const sameDay = formatDay(start, 'en') === formatDay(end, 'en');
  const compare = lookalike ? `/admin/compare?a=${lookalike.event.id}&b=${event.id}` : null;
  return (
    <section aria-labelledby="event-title" className={`min-w-0 px-4 pt-3 pb-32 lg:block lg:px-8 lg:pt-6 lg:pb-0 ${hiddenOnPhone ? 'hidden' : ''}`}>
      <Link href="/admin" className="-ml-1 inline-flex min-h-11 items-center gap-1 font-semibold lg:hidden"><CaretLeftIcon size={18} weight="bold" aria-hidden />Review queue</Link>
      <p className="text-muted [overflow-wrap:anywhere]">{from ? `From ${from}, ` : 'Sent '}{ago(sentAt)}</p>
      <h1 id="event-title" lang={event.titleLang} className="mt-1 mb-5 text-[clamp(32px,4vw,44px)] [overflow-wrap:anywhere]">{event.title}</h1>
      {lookalike && compare && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-yellow px-4.5 py-4 text-coal">
          <p className="min-w-0 flex-1 basis-60"><strong className="[overflow-wrap:anywhere]">This looks like “{lookalike.event.title}”.</strong><br />{lookalike.why}</p>
          <Link href={compare} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5.5 font-bold text-coal">Compare <kbd aria-hidden className="hidden rounded-[7px] bg-coal/10 px-1.5 py-0.5 font-text text-[14px] lg:inline">M</kbd></Link>
        </div>
      )}
      <dl className="border-b border-line">
        <Row label="When">
          {formatDay(start, 'en')}{event.allDay ? '' : `, ${formatTime(start, 'en')}`} to {sameDay ? '' : `${formatDay(end, 'en')}, `}{event.allDay ? (sameDay ? 'the end of the day' : 'the end of that day') : formatTime(end, 'en')}
        </Row>
        <Row label="Where">{event.online ? 'Online' : [event.venue, placeText(event, t, 'en')].filter(Boolean).join(', ')}{!event.online && !event.city && <> <Badge>No city yet</Badge></>}</Row>
        <Row label="Entry">{priceText(event, t, 'en')}{event.capacity ? `, ${event.capacity} places` : ''}</Row>
        <Row label="Type">{t.category[event.category]}</Row>
        <Row label="Run by">{event.host?.name ?? <span className="font-normal text-muted">Not given</span>}</Row>
        <Row label="Page">{event.websiteUrl ? <Out to={event.websiteUrl} /> : <span className="font-normal text-muted">Not given</span>}</Row>
        <Row label="Register">{event.registrationUrl ? <Out to={event.registrationUrl} /> : <span className="font-normal text-muted">Not given</span>}</Row>
        <Row label="Registration closes">{event.registerBy ? `${formatDay(new Date(event.registerBy), 'en')}, ${formatTime(new Date(event.registerBy), 'en')}` : <span className="font-normal text-muted">Not given</span>}</Row>
      </dl>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {event.imageUrl && <img src={event.imageUrl} alt="The poster that was sent" className="mt-5 max-h-[420px] rounded-[18px]" />}
      {event.description && <div lang={event.titleLang} className="mt-5 max-w-[62ch] whitespace-pre-line [overflow-wrap:anywhere]">{event.description}</div>}
      <ReviewActions key={event.id} id={event.id} title={event.title} editHref={`/e/${event.slug}/edit?back=${encodeURIComponent(`/admin?id=${event.id}`)}`} compareHref={compare} previousHref={link(at - 1)} nextHref={link(at + 1)} />
    </section>
  );
}
