import type { Metadata } from 'next';
import Link from 'next/link';
import { undoChange } from '@/app/admin-actions';
import { ActionButton } from '@/components/admin/action-button';
import { AdminShell } from '@/components/admin/shell';
import { ButtonLink } from '@/components/ds/button';
import { requireStaff } from '@/lib/admin';
import { ago } from '@/lib/admin-events';
import { formatDay, formatTaka, formatTime } from '@/lib/format';

export const metadata: Metadata = { title: 'History', robots: { index: false } };

interface Change { id: string; event_id: string; slug: string | null; title: string; action: string; who: string; changes: Record<string, [unknown, unknown]>; at: string; can_undo: boolean }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const NAMES: Record<string, string> = {
  title: 'Name', description: 'About', start_time_utc: 'Starts', end_time_utc: 'Ends', all_day: 'All day', format: 'Online or in person', pricing: 'Free or paid', price_min_cents: 'Price', price_max_cents: 'Highest price',
  website_url: 'Page', registration_url: 'Register', register_by: 'Registration closes', banner_image_url: 'Poster', status: 'State', is_featured: 'Featured', category_id: 'Type', host_name: 'Run by', city: 'City', area: 'Area', venue: 'Place', capacity: 'Places',
  review_note: 'Reason', merged_into: 'Joined with another',
};
const STATES: Record<string, string> = { draft: 'draft', pending: 'waiting for review', published: 'on the site', cancelled: 'cancelled', archived: 'archived' };

function say(key: string, value: unknown): string {
  if (value === null || value === '') return 'nothing';
  if (key.endsWith('_utc') || key === 'register_by') return `${formatDay(new Date(String(value)), 'en')}, ${formatTime(new Date(String(value)), 'en')}`;
  if (key.endsWith('_cents')) return formatTaka(Number(value) / 100, 'en');
  if (key === 'status') return STATES[String(value)] ?? String(value);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (key === 'format') return value === 'virtual' ? 'online' : 'in person';
  const text = String(value).replace(/\s+/g, ' ');
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}
/** These hold ids or long addresses, so only the fact that they changed is worth reading. */
const QUIET = new Set(['category_id', 'merged_into', 'banner_image_url']);

export default async function HistoryPage({ searchParams }: Props) {
  const { db } = await requireStaff();
  const { before } = await searchParams;
  const from = typeof before === 'string' && !Number.isNaN(Date.parse(before)) ? before : null;
  const { data, error } = await db.rpc('history', { before: from });
  if (error) throw new Error(error.message);
  const changes = (data ?? []) as Change[];
  return (
    <AdminShell active="history" title="History">
      <p className="mb-5 max-w-[60ch]">Every change to a public event. Teams’ own events are not listed here. The latest change to an event can be taken back.</p>
      {changes.length === 0 ? <p className="border-t border-line py-8 text-[18px]">{from ? 'There is nothing older.' : 'Nothing has changed yet.'}</p> : (
        <ol>
          {changes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-t border-line py-4 last:border-b">
              <div className="min-w-0 flex-1 basis-72 [overflow-wrap:anywhere]">
                <p><strong>{c.who}</strong> {{ CREATE: 'added', DELETE: 'deleted' }[c.action] ?? 'changed'} {c.slug ? <Link href={`/e/${c.slug}`} className="font-bold underline underline-offset-4">{c.title}</Link> : <strong>{c.title}</strong>}</p>
                <p className="text-[14px] text-muted"><time dateTime={c.at}>{ago(c.at)}</time></p>
                {Object.keys(c.changes).length > 0 && (
                  <ul className="mt-2 grid gap-1">
                    {Object.entries(c.changes).filter(([key]) => key !== 'pricing').map(([key, [old, now]]) => (
                      <li key={key}><span className="text-muted">{NAMES[key] ?? key}:</span> {QUIET.has(key) ? 'changed' : <><s className="text-muted">{say(key, old)}</s> <span aria-hidden>→</span><span className="sr-only">is now</span> {say(key, now)}</>}</li>
                    ))}
                  </ul>
                )}
              </div>
              {c.can_undo && <ActionButton action={undoChange} hidden={{ id: c.id }} messages={{ failed: 'That did not work. Please try again.', newer: 'Somebody has changed it since.' }} label="Undo" fullLabel={`Undo the change to ${c.title}`} />}
            </li>
          ))}
        </ol>
      )}
      {changes.length === 50 && <ButtonLink variant="line" size="sm" href={`/admin/history?before=${encodeURIComponent(changes.at(-1)!.at)}`} className="mt-6">Older</ButtonLink>}
    </AdminShell>
  );
}
