import type { Metadata } from 'next';
import { retryReminder } from '@/app/admin-actions';
import { ActionButton } from '@/components/admin/action-button';
import { AdminShell, Row } from '@/components/admin/shell';
import { Notice } from '@/components/ds/notice';
import { requireStaff } from '@/lib/admin';
import { ago } from '@/lib/admin-events';
import { formatDay, formatNumber, formatTime } from '@/lib/format';
import { emailIsSetUp } from '@/lib/reminders/setup';

export const metadata: Metadata = { title: 'Reminders', robots: { index: false } };

const KINDS: Record<string, string> = { reminder: 'Reminder', moved: 'New time', cancelled: 'Cancelled', approved: 'Approved', rejected: 'Not accepted' };
const STATES = [['waiting', 'Waiting'], ['sent', 'Sent in 7 days'], ['failed', 'Failed'], ['skipped', 'Not needed']] as const;

/** Whether reminders really go out. It shows numbers and reasons, never whose reminder it was or what for. */
export default async function RemindersPage() {
  const { db } = await requireStaff();
  const [report, failed, calls] = await Promise.all([db.rpc('reminder_report'), db.rpc('failed_reminders'), db.rpc('last_calls')]);
  for (const { error } of [report, failed, calls]) if (error) throw new Error(error.message);
  const rows = (report.data ?? []) as { channel: string; status: string; n: number | string }[];
  const count = (channel: string, status: string) => formatNumber(rows.filter((r) => r.channel === channel && (r.status === status || (status === 'waiting' && r.status === 'sending'))).reduce((sum, r) => sum + Number(r.n), 0), 'en');
  const last = ((calls.data ?? []) as { name: string; last_call: string }[]).find((c) => c.name === 'reminders')?.last_call;
  // It is called every five minutes. Three missed calls are no accident.
  // eslint-disable-next-line react-hooks/purity -- a server page is drawn once per request
  const silent = !last || Date.now() - new Date(last).getTime() > 16 * 60_000;
  const list = (failed.data ?? []) as { id: string; kind: string; channel: string; send_at: string; attempts: number; reason: string | null }[];
  return (
    <AdminShell active="reminders" title="Reminders">
      <div className="mb-6 grid gap-3 [&>div]:bg-sky">
        {silent && <Notice kind="error" title={last ? `The clock has not called since ${ago(last)}.` : 'The clock has never called.'}>Reminders do not go out until it does. docs/setup.md, “Turn reminders on”, says how to start it.</Notice>}
        {!silent && <Notice kind="success" title={`The clock called ${ago(last!)}.`} />}
        {!emailIsSetUp() && <Notice kind="info" title="Emails are not set up, so only notifications go out." />}
      </div>
      <table className="mb-10 w-full max-w-[720px] text-left">
        <thead>
          <tr className="text-[14px] text-muted"><th className="py-2 pr-3 font-normal"><span className="sr-only">How</span></th>{STATES.map(([s, label]) => <th key={s} className="py-2 pr-3 font-normal">{label}</th>)}</tr>
        </thead>
        <tbody>
          {[['push', 'Notification'], ['email', 'Email']].map(([channel, label]) => (
            <tr key={channel} className="border-t border-line last:border-b">
              <th className="py-3.5 pr-3">{label}</th>
              {STATES.map(([s]) => <td key={s} className="py-3.5 pr-3 text-[18px] font-bold tabular-nums">{count(channel!, s)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="mb-3 text-[22px]">Failed</h2>
      {list.length === 0 ? <p>Nothing has failed.</p> : (
        <ul>
          {list.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-2 last:border-b">
              <dl className="min-w-0 flex-1 basis-72 [&>div]:border-0 [&>div]:py-1.5">
                <Row label="What">{KINDS[r.kind] ?? r.kind}, {r.channel === 'push' ? 'notification' : 'email'}, {formatDay(new Date(r.send_at), 'en')}, {formatTime(new Date(r.send_at), 'en')}</Row>
                <Row label="Why">{r.reason ?? 'Unknown'}</Row>
              </dl>
              <ActionButton action={retryReminder} hidden={{ id: r.id }} messages={{ failed: 'That did not work. Please try again.' }} label="Try again" />
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
