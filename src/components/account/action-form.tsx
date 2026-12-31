'use client';

import { startTransition, useActionState, type ReactNode } from 'react';
import type { ActionState } from '@/app/actions';
import { Button } from '@/components/ds/button';
import { Notice } from '@/components/ds/notice';

interface ActionFormProps {
  action: (previous: ActionState, form: FormData) => Promise<ActionState>;
  submit: ReactNode;
  /** One text per answer the action can give. `failed` covers the rest. */
  messages: { failed: string } & Record<string, string>;
  hidden?: Record<string, string>;
  variant?: 'primary' | 'brand' | 'line';
  className?: string;
  children?: ReactNode;
}

/** A form that calls the server and says what happened. Works before JavaScript has loaded, too. */
export function ActionForm({ action, submit, messages, hidden = {}, variant = 'primary', className = 'grid gap-4', children }: ActionFormProps) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form
      action={run}
      onSubmit={(e) => {
        // React empties a form after its action. Sending it by hand keeps what was typed.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className={className}
    >
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {state && <div className="[&>div]:p-0"><Notice kind={state.ok ? 'success' : 'error'} title={messages[state.message] ?? messages.failed} /></div>}
      <Button type="submit" variant={variant} size="lg" disabled={pending} className="w-full">{submit}</Button>
    </form>
  );
}
