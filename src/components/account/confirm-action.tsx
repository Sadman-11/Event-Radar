'use client';

import { useState, type ComponentProps } from 'react';
import { Button } from '@/components/ds/button';
import { Sheet } from '@/components/ds/sheet';
import { ActionForm } from './action-form';

interface ConfirmActionProps extends Pick<ComponentProps<typeof ActionForm>, 'action' | 'hidden' | 'messages'> {
  label: string;
  /** Read out instead of the label when the label alone does not say who or what. */
  fullLabel?: string;
  title: string;
  body: string;
  confirm: string;
  closeLabel: string;
  className?: string;
}

/** For anything that cannot be undone: says what will happen, then asks. */
export function ConfirmAction({ label, fullLabel, title, body, confirm, closeLabel, className, ...form }: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="line" size="sm" onClick={() => setOpen(true)} aria-label={fullLabel} className={className}>{label}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} closeLabel={closeLabel}>
        <p className="mb-5 text-[18px]">{body}</p>
        <ActionForm submit={confirm} {...form} />
      </Sheet>
    </>
  );
}
