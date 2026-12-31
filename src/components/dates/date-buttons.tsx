'use client';

import { useState } from 'react';
import { deleteDate } from '@/app/date-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { Button } from '@/components/ds/button';
import { Sheet } from '@/components/ds/sheet';
import type { PrivateDate } from '@/lib/date-rules';
import { DateForm, forgetAddress, type DateFormTexts } from './date-form';

interface DateButtonsProps extends DateFormTexts {
  date: PrivateDate;
  startOpen?: boolean;
  onCard?: boolean;
  editLabel: string;
  deleteLabel: string;
  deleteBody: string;
}

export function DateButtons({ date, t, kinds, answers, today, startOpen = false, onCard, editLabel, deleteLabel, deleteBody }: DateButtonsProps) {
  const [open, setOpen] = useState(startOpen);
  // The form is only made once somebody wants it, then stays, so closing it by accident loses nothing.
  const [made, setMade] = useState(startOpen);
  const close = () => {
    setOpen(false);
    if (startOpen) forgetAddress();
  };
  return (
    <div className="relative z-10 flex gap-2 [overflow-wrap:anywhere]">
      <Button variant={onCard ? 'onCard' : 'line'} size="sm" aria-label={editLabel} aria-haspopup="dialog" onClick={() => { setMade(true); setOpen(true); }}>{t.edit}</Button>
      <ConfirmAction
        label={t.delete}
        fullLabel={deleteLabel}
        title={t.deleteTitle}
        body={deleteBody}
        confirm={t.deleteYes}
        closeLabel={t.close}
        action={deleteDate}
        hidden={{ id: date.id }}
        messages={answers}
        className={onCard ? 'border-coal! text-coal!' : ''}
      />
      {made && (
        <Sheet open={open} onClose={close} title={t.editTitle} closeLabel={t.close}>
          {/* A change on the server gives the form fresh values. */}
          <DateForm key={Object.values(date).join('|')} date={date} t={t} kinds={kinds} answers={answers} today={today} onDone={close} />
        </Sheet>
      )}
    </div>
  );
}
