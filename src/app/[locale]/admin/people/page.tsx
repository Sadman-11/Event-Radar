import type { Metadata } from 'next';
import { setRole } from '@/app/admin-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { AdminShell, Badge } from '@/components/admin/shell';
import { Button } from '@/components/ds/button';
import { requireStaff } from '@/lib/admin';

export const metadata: Metadata = { title: 'People', robots: { index: false } };

interface Person { id: string; name: string | null; email: string; role: 'member' | 'moderator' | 'admin' }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const MAY = {
  member: 'They can no longer open the admin pages.',
  moderator: 'They can review, change and archive public events, and look after the sources. They cannot see teams, private dates or this page.',
  admin: 'They can do everything a moderator can, see everyone’s email address here, and give and take these roles.',
};
const NAMES = { member: 'Member', moderator: 'Moderator', admin: 'Admin' };

/** Admins only. The one place where email addresses are shown. */
export default async function PeoplePage({ searchParams }: Props) {
  const { db, viewer } = await requireStaff('admin');
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.slice(0, 80).trim() : '';
  const { data, error } = await db.rpc('people', { search: q || null });
  if (error) throw new Error(error.message);
  const people = (data ?? []) as Person[];
  return (
    <AdminShell active="people" title="People">
      <form action="/admin/people" role="search" className="mb-5 flex max-w-[520px] gap-2.5">
        <label htmlFor="q" className="sr-only">Search by name or email</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Name or email" className="h-12 min-w-0 flex-1 rounded-field border-[1.5px] border-line bg-paper px-4 focus:border-ink focus:outline-none" />
        <Button type="submit" variant="line">Search</Button>
      </form>
      {people.length === 0 && <p className="border-t border-line py-8 text-[18px]">Nobody matches “{q}”.</p>}
      <ul>
        {people.map((p) => {
          const who = p.name ?? p.email;
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line py-4 last:border-b">
              <div className="min-w-0 flex-1 basis-64 [overflow-wrap:anywhere]">
                <p className="flex flex-wrap items-center gap-2 font-bold">{p.name ?? 'No name yet'} {p.id === viewer.id && <span className="font-normal text-muted">(you)</span>} {p.role !== 'member' && <Badge strong={p.role === 'admin'}>{NAMES[p.role]}</Badge>}</p>
                <p className="text-[14px] text-muted">{p.email}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['member', 'moderator', 'admin'] as const).filter((r) => r !== p.role).map((role) => (
                  <ConfirmAction
                    key={role} action={setRole} hidden={{ person: p.id, role, q }} messages={{ failed: 'That did not work. Please try again.', last: 'This is the only admin. Make somebody else an admin first.' }}
                    label={role === 'member' ? 'Take the role away' : `Make ${NAMES[role].toLowerCase()}`} fullLabel={role === 'member' ? `Take the role of ${who} away` : `Make ${who} ${NAMES[role].toLowerCase()}`}
                    title={role === 'member' ? `Take the role of ${who} away?` : `Make ${who} ${role === 'admin' ? 'an admin' : 'a moderator'}?`} body={MAY[role]} confirm="Yes, do it" closeLabel="Close"
                  />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </AdminShell>
  );
}
