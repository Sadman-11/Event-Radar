import type { Metadata } from 'next';
import Link from 'next/link';
import { changeEvent } from '@/app/admin-actions';
import { keepEvent } from '@/app/source-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ActionButton } from '@/components/admin/action-button';
import { AdminShell, Row } from '@/components/admin/shell';
import { AddSource } from '@/components/admin/sources/add-source';
import { LeftOut } from '@/components/admin/sources/left-out';
import { SourceButtons } from '@/components/admin/sources/source-buttons';
import { CheckCircleIcon, ClockIcon, InfoIcon, WarningCircleIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import { requireStaff } from '@/lib/admin';
import { ago } from '@/lib/admin-events';
import { formatDay, formatNumber, formatTime } from '@/lib/format';
import { KINDS, knownBefore, stateOf, type Source } from '@/lib/sources/words';

export const metadata: Metadata = { title: 'Sources', robots: { index: false } };
/** "Read now" opens somebody else's site, which may take its time. */
export const maxDuration = 60;

interface Cancellation { event_id: string; slug: string; title: string; starts_at: string; all_day: boolean; source: string }

const HOUR = 3_600_000;
const messages = { failed: 'That did not work. Please try again.' };
const when = (iso: string) => `${formatDay(new Date(iso), 'en')}, ${formatTime(new Date(iso), 'en')}`;

export default async function SourcesPage() {
  const { db } = await requireStaff();
  const [report, off, calls] = await Promise.all([db.rpc('source_report'), db.rpc('feed_cancellations'), db.rpc('last_calls')]);
  for (const { error } of [report, off, calls]) if (error) throw new Error(error.message);
  const sources = ((report.data ?? []) as Source[]).map((s) => ({ ...s, waiting: Number(s.waiting), published: Number(s.published) }));
  const cancelled = (off.data ?? []) as Cancellation[];
  const last = ((calls.data ?? []) as { name: string; last_call: string }[]).find((c) => c.name === 'importer')?.last_call;
  const now = new Date();
  // It is called every six hours.
  const silent = !last || now.getTime() - new Date(last).getTime() > 6.5 * HOUR;
  return (
    <AdminShell active="sources" title="Sources" aside={<AddSource />}>
      <p className="mb-5 max-w-[62ch]">Calendars and news feeds that bring events in. What they bring waits in the <Link href="/admin" className="font-semibold underline underline-offset-4">review queue</Link>.</p>
      <div className="mb-7 [&>div]:bg-sky">
        {silent
          ? <Notice kind="error" title={last ? `The clock has not called since ${ago(last)}.` : 'The clock has never called.'}>Until it does, sources are only read when somebody presses “Read now”. docs/setup.md, “Turn reminders on”, says how to start it.</Notice>
          : <Notice kind="success" title={`The clock called ${ago(last!)}.`}>It calls every six hours.</Notice>}
      </div>

      {cancelled.length > 0 && (
        <section aria-labelledby="off" className="mb-9">
          <h2 id="off" className="mb-1 text-[22px]">Called off by their own calendar</h2>
          <p className="mb-3 max-w-[62ch]">These are still on this site. Cancel them here too, or leave them on.</p>
          <ul>
            {cancelled.map((c) => (
              <li key={c.event_id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line py-4 last:border-b">
                <div className="min-w-0 flex-1 basis-64">
                  <h3 lang={/[\u0980-\u09ff]/.test(c.title) ? 'bn' : 'en'} className="font-text! text-[16px]! leading-snug! font-bold! tracking-normal! [overflow-wrap:anywhere]"><Link href={`/e/${c.slug}`} className="inline-flex min-h-6 items-center hover:underline">{c.title}</Link></h3>
                  <p className="text-[14px] text-muted [overflow-wrap:anywhere]">{c.all_day ? formatDay(new Date(c.starts_at), 'en') : when(c.starts_at)}, from {c.source}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ConfirmAction action={changeEvent} hidden={{ id: c.event_id, change: 'cancel' }} messages={messages} label="Cancel" fullLabel={`Cancel ${c.title}`} title="Cancel this event?" body={`“${c.title}” stays on the site, marked as cancelled. Everyone who is going is told once.`} confirm="Cancel event" closeLabel="Close" />
                  <ActionButton action={keepEvent} hidden={{ id: c.event_id }} messages={messages} label="Leave it on" fullLabel={`Leave ${c.title} on`} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sources.length === 0 ? (
        <div className="border-t border-line py-8">
          <p className="text-[18px] font-semibold">There are no sources yet.</p>
          <p className="max-w-[62ch] text-muted">Add the calendar of a club, a university or a community. You see what is inside before anything is saved.</p>
        </div>
      ) : (
        <>
          {cancelled.length > 0 && <h2 className="mb-3 text-[22px]">All sources</h2>}
          <ul>{sources.map((s) => <SourceLine key={s.id} source={s} now={now} />)}</ul>
        </>
      )}

      <section aria-labelledby="rules" className="mt-12">
        <h2 id="rules" className="mb-3 text-[22px]">What a source brings</h2>
        <dl className="border-b border-line [&_dd]:max-w-[62ch] [&_dd]:font-normal">
          <Row label="How far">Events up to 180 days ahead, and at most 200 new or changed ones in one read. The rest comes with the next.</Row>
          <Row label="Repeating">Something that repeats every day or every week brings one date, the next one. Once that is over, the next is suggested. Turn one down and the series does not come back. Monthly, yearly and other special rules are left out.</Row>
          <Row label="Time">Every time becomes Dhaka time. A time zone nobody knows is left out, not guessed.</Row>
          <Row label="News feeds">An article only counts when its title or summary names a day ahead. The day it was written is never used.</Row>
          <Row label="After review">A source never changes an event that you approved or rejected. When it calls an approved one off, that shows on this page. One that was still waiting leaves the queue.</Row>
          <Row label="Please check">Feeds rarely give the city, the type or the price. An event without a price says that its fee is not known yet.</Row>
        </dl>
      </section>
    </AdminShell>
  );
}

const TONES = {
  good: [CheckCircleIcon, 'bg-sky'], warn: [WarningCircleIcon, 'bg-sky'], bad: [WarningCircleIcon, 'bg-ink text-on-ink'], none: [ClockIcon, 'bg-sky'],
} as const;

function SourceLine({ source: s, now }: { source: Source; now: Date }) {
  const state = stateOf(s);
  const known = knownBefore(s);
  const [Icon, look] = TONES[state.tone];
  const badge = 'inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-[14px] leading-tight font-semibold';
  return (
    <li className="flex flex-wrap items-start gap-x-6 gap-y-4 border-t border-line py-5 last:border-b lg:flex-nowrap">
      <div className="min-w-0 flex-1 basis-full lg:basis-0">
        <h2 lang={/[\u0980-\u09ff]/.test(s.name) ? 'bn' : 'en'} className="font-text! text-[18px]! leading-snug! font-bold! tracking-normal! [overflow-wrap:anywhere]">{s.name}</h2>
        <p className="text-[14px] text-muted [overflow-wrap:anywhere]">{KINDS[s.kind]} at {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{s.url.replace(/^https:\/\//, '').slice(0, 80)}{s.url.length > 88 ? '…' : ''}</a>}</p>
        <p className="mt-2.5 flex flex-wrap gap-1.5">
          <span className={`${badge} ${look}`}><Icon size={18} weight="fill" aria-hidden />{state.label}</span>
          {!s.active && <span className={`${badge} bg-sky`}><InfoIcon size={18} weight="fill" aria-hidden />Paused</span>}
          {s.reading && <span className={`${badge} bg-sky`}><ClockIcon size={18} weight="fill" aria-hidden />Being read now</span>}
        </p>
        {state.more && <p className="mt-2 max-w-[62ch]">{state.more}</p>}
        <dl className="mt-2 [&>div]:grid-cols-[104px_minmax(0,1fr)] [&>div]:gap-x-3 [&>div]:border-0 [&>div]:py-1">
          {s.last_run_at && <Row label="Last worked">{s.last_success_at ? when(s.last_success_at) : 'Never'}</Row>}
          {s.state === 'failed' && s.last_run_at && <Row label="Last try">{when(s.last_run_at)}</Row>}
          {s.found !== null && (
            <>
              <Row label={s.state === 'failed' ? 'Found then' : 'Found'}>{formatNumber(s.found, 'en')}</Row>
              <Row label="Added">{formatNumber(s.added ?? 0, 'en')}</Row>
              {s.updated ? <Row label="Updated">{formatNumber(s.updated, 'en')}</Row> : null}
              {known > 0 && <Row label="Here before">{formatNumber(known, 'en')}</Row>}
              <Row label="Left out"><LeftOut skipped={s.skipped} /></Row>
              <Row label="From it now">{formatNumber(s.waiting, 'en')} waiting for review, {formatNumber(s.published, 'en')} on the site</Row>
            </>
          )}
          <Row label="Next read">{!s.active ? 'Only when somebody presses “Read now”' : new Date(s.next_run_at) > now ? `After ${when(s.next_run_at)}` : 'At the next call of the clock'}</Row>
        </dl>
      </div>
      <SourceButtons id={s.id} name={s.name} active={s.active} waiting={s.waiting} published={s.published} />
    </li>
  );
}
