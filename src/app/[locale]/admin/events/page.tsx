import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { changeEvent } from '@/app/admin-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ActionButton } from '@/components/admin/action-button';
import { AdminShell, Badge } from '@/components/admin/shell';
import { Button, ButtonLink, chipClass } from '@/components/ds/button';
import { placeText } from '@/components/ds/event-card';
import { getMessages } from '@/i18n';
import { requireStaff } from '@/lib/admin';
import { listEvents, type StateFilter } from '@/lib/admin-events';
import type { EventView } from '@/lib/events/types';
import { formatDay, formatNumber, formatTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Events', robots: { index: false } };

const STATES: [StateFilter, string][] = [['published', 'On the site'], ['pending', 'Waiting'], ['cancelled', 'Cancelled'], ['archived', 'Archived'], ['past', 'Over']];
const messages = { failed: 'That did not work. Please try again.' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function EventsPage({ searchParams }: Props) {
  const { db } = await requireStaff();
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.slice(0, 80).trim() : '';
  const state = STATES.find(([s]) => s === query.state)?.[0] ?? 'published';
  const page = Math.min(Math.max(Number(query.page) || 1, 1), 500);
  // Moderators can read every host, suspended ones too.
  const asked = z.string().uuid().safeParse(query.host);
  const host = asked.success ? (await db.from('organizers').select('id,slug,name').eq('id', asked.data).maybeSingle()).data : null;
  const { events, more } = await listEvents(db, { q, state, page, host: host?.slug as string | undefined });
  const to = (change: Record<string, string | number>) => {
    const p = new URLSearchParams(Object.entries({ q, state, page: 1, host: (host?.id as string | undefined) ?? '', ...change }).filter(([k, v]) => v && !(k === 'page' && v === 1) && !(k === 'state' && v === 'published')).map(([k, v]) => [k, String(v)]));
    return `/admin/events${p.size ? `?${p}` : ''}`;
  };
  return (
    <AdminShell active="events" title="Events" aside={<ButtonLink size="sm" href="/create">Add an event</ButtonLink>}>
      <form action="/admin/events" role="search" className="mb-4 flex max-w-[520px] gap-2.5">
        <label htmlFor="q" className="sr-only">Search by name</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Search by name" className="h-12 min-w-0 flex-1 rounded-field border-[1.5px] border-line bg-paper px-4 focus:border-ink focus:outline-none" />
        {state !== 'published' && <input type="hidden" name="state" value={state} />}
        {host && <input type="hidden" name="host" value={host.id as string} />}
        <Button type="submit" variant="line">Search</Button>
      </form>
      {host && (
        <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 [overflow-wrap:anywhere]">
          <span className="font-bold">Events of {host.name as string}</span>
          <ButtonLink variant="line" size="sm" href={to({ host: '' })}>Show all events</ButtonLink>
        </p>
      )}
      <nav aria-label="State" className="mb-4 flex flex-wrap gap-2">
        {STATES.map(([s, label]) => <Link key={s} href={to({ state: s })} aria-current={s === state ? 'true' : undefined} className={`${chipClass(s === state)} ${s === state ? '' : 'bg-sky!'}`}>{label}</Link>)}
      </nav>
      {events.length === 0 ? (
        <p className="border-t border-line py-8 text-[18px]">{q ? `Nothing matches “${q}”.` : 'There are none.'}</p>
      ) : (
        <ul>{events.map((e) => <EventLine key={e.id} event={e} />)}</ul>
      )}
      {(page > 1 || more) && (
        <nav aria-label="Pages" className="mt-6 flex gap-2.5">
          {page > 1 && <ButtonLink variant="line" size="sm" href={to({ page: page - 1 })}>Previous</ButtonLink>}
          {more && <ButtonLink variant="line" size="sm" href={to({ page: page + 1 })}>Next</ButtonLink>}
        </nav>
      )}
    </AdminShell>
  );
}

function EventLine({ event: e }: { event: EventView }) {
  const t = getMessages('en');
  const start = new Date(e.startsAt);
  const archived = e.unlisted === 'rejected';
  const act = (change: string) => ({ action: changeEvent, hidden: { id: e.id, change }, messages });
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line py-4 last:border-b">
      <span data-cat={e.category} aria-hidden className="h-11 w-2 flex-none rounded-full bg-(--card)" />
      <div className="min-w-0 flex-1 basis-64">
        <h2 lang={e.titleLang} className="font-text! text-[16px]! leading-snug! font-bold! tracking-normal! [overflow-wrap:anywhere]"><Link href={`/e/${e.slug}`} className="inline-flex min-h-6 items-center hover:underline">{e.title}</Link></h2>
        <p className="text-[14px] text-muted">{t.category[e.category]}, {formatDay(start, 'en')}{e.allDay ? '' : `, ${formatTime(start, 'en')}`}, {placeText(e, t, 'en')}</p>
        <p className="mt-1.5 flex flex-wrap gap-1.5">
          {e.featured && <Badge strong>Featured</Badge>}
          {e.going > 0 && <Badge>{formatNumber(e.going, 'en')} going</Badge>}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!archived && !e.cancelled && <ButtonLink size="sm" variant="line" href={`/e/${e.slug}/edit?back=${encodeURIComponent('/admin/events')}`}>Edit</ButtonLink>}
        {!archived && !e.cancelled && !e.unlisted && <ActionButton {...act(e.featured ? 'unfeature' : 'feature')} label={e.featured ? 'Stop featuring' : 'Feature'} fullLabel={`${e.featured ? 'Stop featuring' : 'Feature'} ${e.title}`} />}
        {!archived && !e.cancelled && !e.unlisted && <ConfirmAction {...act('cancel')} label="Cancel" fullLabel={`Cancel ${e.title}`} title="Cancel this event?" body={`“${e.title}” stays on the site, marked as cancelled. Everyone who is going is told once.`} confirm="Cancel event" closeLabel="Close" />}
        {!archived && <ConfirmAction {...act('archive')} label="Archive" fullLabel={`Archive ${e.title}`} title="Take it off the site?" body={`Nobody can open “${e.title}” any more. You can bring it back here.`} confirm="Archive event" closeLabel="Close" />}
        {(archived || e.cancelled) && <ActionButton {...act('restore')} label="Bring back" fullLabel={`Bring back ${e.title}`} />}
      </div>
    </li>
  );
}
