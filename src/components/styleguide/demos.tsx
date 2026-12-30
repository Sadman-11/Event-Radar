'use client';

import { useState } from 'react';
import { Button } from '@/components/ds/button';
import { DEFAULT_REMINDERS, ReminderPanel } from '@/components/ds/reminder-panel';
import { Sheet } from '@/components/ds/sheet';
import type { Messages } from '@/i18n';

export function ReminderDemo({ t }: { t: Messages['event'] }) {
  const [value, setValue] = useState(DEFAULT_REMINDERS);
  return <ReminderPanel value={value} onChange={setValue} t={t} />;
}

export function SheetDemo({ title, close, body }: { title: string; close: string; body: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="line" onClick={() => setOpen(true)}>{title}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} closeLabel={close}><p>{body}</p></Sheet>
    </>
  );
}
