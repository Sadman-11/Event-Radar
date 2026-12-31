'use client';

import { useState, useTransition } from 'react';
import { unsubscribe } from '@/app/reminder-actions';
import { Button } from '@/components/ds/button';
import type { NotifyText } from '@/i18n/notify';

/** One tap, and one tap to undo it. It asks first, because mail scanners open every link in an email. */
export function Unsubscribe({ token, t }: { token: string; t: NotifyText['unsubscribe'] }) {
  const [state, setState] = useState<'ask' | 'done' | 'undone' | 'bad'>('ask');
  const [busy, start] = useTransition();
  const set = (stop: boolean) => start(async () => setState((await unsubscribe(token, stop).catch(() => false)) ? (stop ? 'done' : 'undone') : 'bad'));
  const [title, body] = { ask: [t.title, t.body], done: [t.done, t.doneBody], undone: [t.undone, ''], bad: [t.bad, t.badBody] }[state] as [string, string];
  return (
    <div aria-live="polite" className="grid justify-items-start gap-5">
      <h1 className="text-[clamp(36px,6vw,58px)]">{title}</h1>
      {body && <p className="max-w-[32em] text-[18px]">{body}</p>}
      {state === 'ask' && <Button size="lg" disabled={busy} onClick={() => set(true)}>{t.button}</Button>}
      {state === 'done' && <Button size="lg" variant="line" disabled={busy} onClick={() => set(false)}>{t.undo}</Button>}
    </div>
  );
}
