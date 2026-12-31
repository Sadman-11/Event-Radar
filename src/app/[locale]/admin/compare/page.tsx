import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { mergeEvents } from '@/app/admin-actions';
import { ActionForm } from '@/components/account/action-form';
import { AdminShell, Badge } from '@/components/admin/shell';
import { placeText, priceText } from '@/components/ds/event-card';
import { getMessages } from '@/i18n';
import { requireStaff } from '@/lib/admin';
import { publicEventById } from '@/lib/admin-events';
import type { EventView } from '@/lib/events/types';
import { formatDay, formatTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Compare', robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Two entries side by side. For each part, somebody chooses which version stays. */
export default async function ComparePage({ searchParams }: Props) {
  const { db } = await requireStaff();
  const ids = z.object({ a: z.string().uuid(), b: z.string().uuid() }).safeParse(await searchParams);
  if (!ids.success) notFound();
  const [first, second] = await Promise.all([publicEventById(db, ids.data.a), publicEventById(db, ids.data.b)]);
  if (!first || !second) notFound();
  // The one that is on the site keeps its address.
  const [keep, other] = !second.unlisted && first.unlisted ? [second, first] : [first, second];
  const t = getMessages('en');
  const when = (e: EventView) => `${formatDay(new Date(e.startsAt), 'en')}, ${e.allDay ? 'all day' : `${formatTime(new Date(e.startsAt), 'en')} to ${formatTime(new Date(e.endsAt), 'en')}`}`;
  const closes = (e: EventView) => e.registerBy && `${formatDay(new Date(e.registerBy), 'en')}, ${formatTime(new Date(e.registerBy), 'en')}`;
  const parts: [name: string, label: string, a: ReactNode, b: ReactNode][] = [
    ['title', 'Name', keep.title, other.title],
    ['when', 'When', when(keep), when(other)],
    ['place', 'Where', [keep.venue, placeText(keep, t, 'en')].filter(Boolean).join(', '), [other.venue, placeText(other, t, 'en')].filter(Boolean).join(', ')],
    ['price', 'Entry', priceText(keep, t, 'en'), priceText(other, t, 'en')],
    ['host', 'Run by', keep.host?.name, other.host?.name],
    ['website', 'Page', keep.websiteUrl, other.websiteUrl],
    ['register', 'Register', keep.registrationUrl, other.registrationUrl],
    ['closes', 'Registration closes', closes(keep), closes(other)],
    ['poster', 'Poster', keep.imageUrl && <Poster key="a" url={keep.imageUrl} />, other.imageUrl && <Poster key="b" url={other.imageUrl} />],
    ['about', 'About', keep.description.slice(0, 600), other.description.slice(0, 600)],
  ];
  const said = (v: ReactNode) => (typeof v === 'string' ? v.trim() : v) || null;
  return (
    <AdminShell active="queue" title="Are these the same event?">
      <p className="mb-6 max-w-[60ch]">Choose what stays for each part. The two become one entry at the address of the first. People who are going to either one are going to this one, and the other address leads here.</p>
      <ActionForm action={mergeEvents} submit="Make them one event" hidden={{ keep: keep.id, other: other.id }} messages={{ failed: 'That did not work. Please try again.', gone: 'One of them has changed or is gone. Go back to the queue.' }} className="grid gap-6">
        <div className="border-b border-line">
          <div className="grid grid-cols-2 gap-3 pb-3 md:grid-cols-[110px_1fr_1fr]">
            <span className="hidden md:block" />
            {[keep, other].map((e, i) => (
              <p key={e.id} className="flex flex-wrap items-center gap-2 font-bold">
                {i === 0 ? 'Stays' : 'Goes'} <Badge>{e.unlisted ? 'Waiting' : 'On the site'}</Badge>
              </p>
            ))}
          </div>
          {parts.filter(([, , a, b]) => said(a) || said(b)).map(([name, label, a, b]) => {
            const same = typeof a === 'string' && a === b;
            return (
              <fieldset key={name} className="grid grid-cols-2 gap-3 border-t border-line py-4 md:grid-cols-[110px_1fr_1fr]">
                <legend className="sr-only">{label}</legend>
                <span aria-hidden className="col-span-2 text-muted md:col-span-1">{label}</span>
                {([['keep', a], ['other', b]] as const).map(([side, value]) => (
                  <label key={side} className={`relative min-w-0 ${same ? '' : 'cursor-pointer'}`}>
                    <input type="radio" name={name} value={side} defaultChecked={side === (said(a) ? 'keep' : 'other')} disabled={same || !said(value)} className="peer sr-only" />
                    <span className="block h-full min-h-11 rounded-field border-[1.5px] border-line p-3 font-semibold [overflow-wrap:anywhere] whitespace-pre-line peer-checked:border-ink peer-checked:bg-sky peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-violet peer-disabled:font-normal peer-disabled:text-muted">
                      {said(value) ?? 'Not given'}
                    </span>
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
      </ActionForm>
      <Link href={`/admin?id=${other.id}`} className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">They are two different events</Link>
    </AdminShell>
  );
}

// eslint-disable-next-line @next/next/no-img-element
const Poster = ({ url }: { url: string }) => <img src={url} alt="Poster" className="max-h-52 rounded-[12px]" />;
