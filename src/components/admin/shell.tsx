import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/ds/logo';
import { ThemeToggle } from '@/components/site/theme-toggle';
import { getMessages } from '@/i18n';
import { requireStaff } from '@/lib/admin';

const PAGES = [
  ['queue', '/admin', 'Review queue'],
  ['events', '/admin/events', 'Events'],
  ['hosts', '/admin/hosts', 'Hosts'],
  ['cities', '/admin/cities', 'Cities'],
  ['sources', '/admin/sources', 'Sources'],
  ['reminders', '/admin/reminders', 'Reminders'],
  ['history', '/admin/history', 'History'],
  ['people', '/admin/people', 'People'],
] as const;

interface AdminShellProps {
  active: (typeof PAGES)[number][0];
  title: string;
  /** Beside the title, such as a button. */
  aside?: ReactNode;
  /** Pages that lay out their own columns, such as the queue. */
  bare?: boolean;
  children: ReactNode;
}

/** The frame of every admin page: calm, white, thin lines, and colour only for category and state. In English only. */
export async function AdminShell({ active, title, aside, bare = false, children }: AdminShellProps) {
  const { viewer, db } = await requireStaff();
  const { count } = await db.from('events').select('id', { count: 'exact', head: true }).is('team_id', null).eq('status', 'pending');
  const nav = getMessages('en').nav;
  return (
    <div lang="en" className="min-h-dvh bg-paper lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <header className="bg-sky lg:flex lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-2 lg:px-5 lg:py-4">
          <Link href="/" aria-label={nav.home} className="inline-flex h-11 items-center"><Logo /></Link>
          <ThemeToggle lightLabel={nav.light} darkLabel={nav.dark} />
        </div>
        <nav aria-label="Admin" className="flex flex-wrap gap-1 px-2.5 pb-3 lg:flex-col lg:px-4">
          {PAGES.filter(([key]) => key !== 'people' || viewer.role === 'admin').map(([key, to, label]) => (
            <Link key={key} href={to} aria-current={active === key ? 'page' : undefined} className={`flex min-h-11 items-center justify-between gap-3 rounded-field px-3.5 font-semibold whitespace-nowrap ${active === key ? 'bg-ink text-on-ink' : ''}`}>
              {label}
              {key === 'queue' && count ? <span className="tabular-nums">{count}</span> : null}
            </Link>
          ))}
        </nav>
      </header>
      <main id="main" className="min-w-0">
        {bare ? children : (
          <div className="max-w-[1180px] px-4 pt-5 pb-16 md:px-8 md:pt-7">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <h1 className="text-[32px]">{title}</h1>
              {aside}
            </div>
            {children}
          </div>
        )}
      </main>
    </div>
  );
}

/** A label on the left and what it says on the right, with a thin line between rows. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 border-t border-line py-3 sm:grid-cols-[120px_minmax(0,1fr)]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** A state in words, on a quiet pill. */
export function Badge({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return <span className={`inline-flex min-h-7 items-center rounded-full px-3 text-[14px] leading-tight font-semibold ${strong ? 'bg-ink text-on-ink' : 'bg-sky'}`}>{children}</span>;
}
