'use client';

import { useActionState, type ComponentProps } from 'react';
import type { ActionForm } from '@/components/account/action-form';
import { Button } from '@/components/ds/button';

/** One small button that does one thing at once, for things that are easy to take back. */
export function ActionButton({ action, hidden = {}, messages, label, fullLabel }: Pick<ComponentProps<typeof ActionForm>, 'action' | 'hidden' | 'messages'> & { label: string; fullLabel?: string }) {
  const [state, run, busy] = useActionState(action, null);
  return (
    <form action={run} className="contents">
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <Button type="submit" variant="line" size="sm" disabled={busy} aria-label={fullLabel}>{label}</Button>
      {state && !state.ok && <p role="alert" className="basis-full font-semibold">{messages[state.message] ?? messages.failed}</p>}
    </form>
  );
}
