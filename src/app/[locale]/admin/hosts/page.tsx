import type { Metadata } from 'next';
import Link from 'next/link';
import { changeHost } from '@/app/admin-host-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ActionButton } from '@/components/admin/action-button';
import { AdminShell, Badge } from '@/components/admin/shell';
import { Button, ButtonLink } from '@/components/ds/button';
import { requireStaff } from '@/lib/admin';
import { formatNumber } from '@/lib/format';

export const metadata: Metadata = { title: 'Hosts', robots: { index: false } };

interface Host {
  id: string; slug: string; name: string; website: string | null; verified: boolean; suspended: boolean;
  people: number; followers: number; upcoming: number; waiting: number; events: number;
}
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const messages = { failed: 'That did not work. Please try again.' };

export default async function HostsPage({ searchParams }: Props) {
  const { db } = await requireStaff();
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.slice(0, 80).trim() : '';
  const { data, error } = await db.rpc('hosts', { search: q || null });
  if (error) throw new Error(error.message);
  const hosts = (data ?? []) as Host[];
  return (
    <AdminShell active="hosts" title="Hosts">
      <form action="/admin/hosts" role="search" className="mb-5 flex max-w-[520px] gap-2.5">
        <label htmlFor="q" className="sr-only">Search by name</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Search by name" className="h-12 min-w-0 flex-1 rounded-field border-[1.5px] border-line bg-paper px-4 focus:border-ink focus:outline-none" />
        <Button type="submit" variant="line">Search</Button>
      </form>
      {hosts.length === 0 ? (
        <p className="border-t border-line py-8 text-[18px] [overflow-wrap:anywhere]">{q ? `Nothing matches “${q}”.` : 'There are none.'}</p>
      ) : (
        <ul>{hosts.map((h) => <HostLine key={h.id} host={h} />)}</ul>
      )}
    </AdminShell>
  );
}

function HostLine({ host: h }: { host: Host }) {
  const act = (change: string) => ({ action: changeHost, hidden: { id: h.id, change }, messages });
  const n = (value: number) => formatNumber(value, 'en');
  const counts: [string, number][] = [['People', h.people], ['Followers', h.followers], ['Upcoming', h.upcoming], ['Waiting', h.waiting], ['All events', h.events]];
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line py-4 last:border-b">
      <div className="min-w-0 flex-1 basis-64 [overflow-wrap:anywhere]">
        <h2 className="font-text! text-[16px]! leading-snug! font-bold! tracking-normal!"><Link href={`/h/${h.slug}`} className="inline-flex min-h-6 items-center hover:underline">{h.name}</Link></h2>
        {h.website && <p className="text-[14px]"><a href={h.website} rel="noreferrer nofollow" target="_blank" className="inline-flex min-h-11 items-center underline">{h.website}</a></p>}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
          {counts.map(([label, value]) => <div key={label} className="flex gap-1"><dt>{label}</dt><dd className="tabular-nums">{n(value)}</dd></div>)}
        </dl>
        {(h.verified || h.suspended) && (
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            {h.verified && <Badge>Verified</Badge>}
            {h.suspended && <Badge strong>Suspended</Badge>}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink size="sm" variant="line" href={`/admin/events?host=${h.id}`} aria-label={`See the events of ${h.name}`}>See its events</ButtonLink>
        {!h.suspended && !h.verified && <ActionButton {...act('verify')} label="Verify" fullLabel={`Verify ${h.name}`} />}
        {!h.suspended && h.verified && <ConfirmAction {...act('unverify')} label="Take the verification away" fullLabel={`Take the verification of ${h.name} away`} title="Take the verification away?" body={`New events of “${h.name}” wait for a moderator again, and the page no longer says it is verified.`} confirm="Take it away" closeLabel="Close" />}
        {h.suspended ? (
          <ActionButton {...act('lift')} label="Lift the suspension" fullLabel={`Lift the suspension of ${h.name}`} />
        ) : (
          <ConfirmAction {...act('suspend')} label="Suspend" fullLabel={`Suspend ${h.name}`} title="Suspend this host?" body={`“${h.name}” will have no page, and its people cannot add or change anything in its name. Its events stay on the site without its name until somebody cancels or archives them. It also loses its verification, which lifting the suspension does not bring back.`} confirm="Suspend host" closeLabel="Close" />
        )}
      </div>
    </li>
  );
}
