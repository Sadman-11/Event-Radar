'use client';

import { useState } from 'react';
import { Button } from '@/components/ds/button';
import { PlusIcon } from '@/components/ds/icons';
import { Sheet } from '@/components/ds/sheet';
import { DateForm, forgetAddress, type DateFormTexts } from './date-form';

interface AddDateProps extends DateFormTexts {
  /** Filled in when somebody comes from a day on the calendar. The form is then open already. */
  day?: string;
}

export function AddDate({ day, ...form }: AddDateProps) {
  const [open, setOpen] = useState(day !== undefined);
  const [saved, setSaved] = useState(0);
  const close = () => {
    setOpen(false);
    if (day) forgetAddress();
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-y-2">
        <Button variant="paper" size="lg" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <PlusIcon size={20} weight="bold" aria-hidden />
          {form.t.add}
        </Button>
        <p role="status" className="font-semibold not-empty:ml-5 md:order-first md:not-empty:mr-5 md:not-empty:ml-0">{saved > 0 && !open && form.t.saved}</p>
      </div>
      <Sheet open={open} onClose={close} title={form.t.add} closeLabel={form.t.close}>
        {/* Closing keeps what was typed. Saving starts a new form. */}
        <DateForm key={saved} {...form} day={saved === 0 ? day : undefined} onDone={() => { setSaved(saved + 1); close(); }} />
      </Sheet>
    </>
  );
}
