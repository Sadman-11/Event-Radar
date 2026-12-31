'use client';

import { useRef, useState, useTransition } from 'react';
import { addSource, lookInside, type Look, type LookAnswer } from '@/app/source-actions';
import { Button } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { Sheet } from '@/components/ds/sheet';
import { formatDay, formatNumber, formatTime } from '@/lib/format';
import { KINDS, PROBLEMS } from '@/lib/sources/words';
import { LeftOut } from './left-out';

const say = (problem: Extract<LookAnswer, { ok: false }>['problem']) =>
  problem === 'tooMany' ? 'That were many addresses in one hour. Try again a little later.' : problem === 'failed' ? 'That did not work. Please try again.' : PROBLEMS[problem];

const events = (n: number) => `${formatNumber(n, 'en')} ${n === 1 ? 'event' : 'events'}`;

/** Two steps: open the address and see what is inside, then give it a name and add it. */
export function AddSource() {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [look, setLook] = useState<Look | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const heading = useRef<HTMLParagraphElement>(null);

  const reset = () => {
    setLook(null);
    setProblem(null);
  };
  const close = () => {
    setOpen(false);
    setAddress('');
    setName('');
    reset();
  };
  const readIt = () =>
    start(async () => {
      setProblem(null);
      const answer = await lookInside(address).catch(() => ({ ok: false, problem: 'failed' }) as const);
      if (!answer.ok) return setProblem(say(answer.problem));
      setLook(answer.look);
      setName((typed) => typed || answer.look.name);
      requestAnimationFrame(() => heading.current?.focus());
    });
  const add = (l: Look) =>
    start(async () => {
      setProblem(null);
      const answer = await addSource({ name, address: l.address, kind: l.kind }).catch(() => 'failed' as const);
      if (answer === 'done') return close();
      setProblem(answer === 'name' ? 'Give it a name of up to 80 characters.' : answer === 'known' ? 'This address is already in the list.' : 'That did not work. Please try again.');
    });

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>Add a source</Button>
      <Sheet open={open} onClose={close} title="Add a source" closeLabel="Close">
        {!look ? (
          <form onSubmit={(e) => { e.preventDefault(); if (!busy) readIt(); }} className="grid gap-5">
            <Field
              id="address" label="Address of the calendar or feed" value={address} onChange={(e) => setAddress(e.target.value)} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              placeholder="https://" maxLength={2000} required hint="In Google Calendar it is under Settings, your calendar, Integrate calendar, “Public address in iCal format”." {...(problem ? { error: problem } : {})}
            />
            <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? 'Opening it' : 'Look inside'}</Button>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (!busy) add(look); }} className="grid gap-5">
            <div>
              <p ref={heading} tabIndex={-1} className="text-[18px] font-bold outline-none">
                {look.takes === 0 ? 'Nothing in it can be used right now.' : `${events(look.takes)} would wait for review.`}
              </p>
              <p className="text-[14px] text-muted">{KINDS[look.kind]}, {formatNumber(look.found, 'en')} {look.kind === 'rss' ? 'articles' : 'entries'} found</p>
              {look.first.length > 0 && (
                <ul className="mt-3">
                  {look.first.map((e, i) => (
                    <li key={i} className="border-t border-line py-2.5 last:border-b">
                      <p lang={/[\u0980-\u09ff]/.test(e.title) ? 'bn' : 'en'} className="font-semibold [overflow-wrap:anywhere]">{e.title}</p>
                      <p className="text-[14px] text-muted">{formatDay(new Date(e.startsAt), 'en')}{e.allDay ? ', all day' : `, ${formatTime(new Date(e.startsAt), 'en')}`}</p>
                    </li>
                  ))}
                </ul>
              )}
              {look.takes > look.first.length && <p className="mt-2.5">And {formatNumber(look.takes - look.first.length, 'en')} more.</p>}
              {Object.keys(look.skipped).length > 0 && <div className="mt-3"><p className="text-muted">Left out</p><LeftOut skipped={look.skipped} /></div>}
            </div>
            <Field id="source-name" label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required {...(problem ? { error: problem } : {})} />
            <div className="grid gap-2.5">
              <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? 'Adding it' : look.takes === 0 ? 'Add it anyway' : 'Add this source'}</Button>
              <Button variant="line" size="lg" onClick={busy ? undefined : reset} className="w-full">Use another address</Button>
            </div>
          </form>
        )}
      </Sheet>
    </>
  );
}
