'use client';

import { startTransition, useActionState, useEffect, useId, useRef, useState } from 'react';
import { saveDate, type DateState } from '@/app/date-actions';
import { Button } from '@/components/ds/button';
import { Field, TextArea } from '@/components/ds/field';
import { Notice } from '@/components/ds/notice';
import { SwitchRow } from '@/components/ds/switch';
import type { DatesText } from '@/i18n/dates';
import type { DateField } from '@/lib/date-input';
import { DEFAULT_OFFSETS, formValues, PRIVATE_KINDS, REMINDERS, type PrivateDate, type PrivateKind } from '@/lib/date-rules';

export interface DateFormTexts {
  t: DatesText['form'];
  kinds: DatesText['kinds'];
  answers: DatesText['answers'];
  /** "2027-01-02", so phones offer no days that have passed. */
  today: string;
}

/** Closing a form that the address opened takes it out of the address, so a reload does not open it again. */
export const forgetAddress = () => window.history.replaceState(null, '', window.location.pathname);

interface DateFormProps extends DateFormTexts {
  /** The date being changed. Leave it out to add one. */
  date?: PrivateDate;
  /** Filled in for a new date. */
  day?: string;
  onDone: () => void;
}

export function DateForm({ date, day = '', t, kinds, answers, today, onDone }: DateFormProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<PrivateKind>(date?.kind ?? 'exam');
  const [offsets, setOffsets] = useState(date?.offsets ?? DEFAULT_OFFSETS);
  const [state, run, pending] = useActionState(async (previous: DateState, data: FormData): Promise<DateState> => {
    const answer = await saveDate(previous, data).catch((): DateState => ({ ok: false, message: 'failed' }));
    if (answer?.ok) onDone();
    return answer;
  }, null);

  const errors = state?.errors;
  useEffect(() => {
    if (errors) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const at = date ? formValues(date) : { date: day, time: '', endDate: '', endTime: '' };
  const due = kind === 'assignment';
  const wrong = (field: DateField) => errors?.[field] && answers[errors[field]];
  const message = state?.message as keyof typeof answers | undefined;
  const reminders = { 1440: t.dayBefore, 120: t.twoHours, 0: due ? t.atDue : t.atStart };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        // Sent by hand, because React empties a form after its action.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (!pending) startTransition(() => run(data));
      }}
      className="grid gap-5"
    >
      {date && <input type="hidden" name="id" value={date.id} />}
      {date && <input type="hidden" name="was" value={date.startsAt} />}
      <Field id={`${id}-title`} name="title" label={t.title} placeholder={t.titleHint} defaultValue={date?.title} error={wrong('title')} maxLength={200} autoComplete="off" />

      <fieldset>
        <legend className="mb-2 font-bold">{t.type}</legend>
        <div className="flex flex-wrap gap-2">
          {PRIVATE_KINDS.map((k) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" />
              <span className="inline-flex h-11 items-center rounded-full bg-sky px-4 font-semibold peer-checked:bg-ink peer-checked:text-on-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet">{kinds[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-[6fr_5fr] items-start gap-3">
        <Field id={`${id}-date`} name="date" type="date" label={t.date} defaultValue={at.date} min={date ? undefined : today} error={wrong('date')} />
        <Field id={`${id}-time`} name="time" type="time" label={t.time} defaultValue={at.time} error={wrong('time')} />
      </div>
      <Field id={`${id}-place`} name="place" label={t.place} defaultValue={date?.place ?? ''} error={wrong('place')} maxLength={160} autoComplete="off" />

      <details open={Boolean(at.endTime || date?.note || errors?.end || errors?.note)}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline decoration-2 underline-offset-4">{due ? t.moreNote : t.more}</summary>
        <div className="grid gap-5 pt-3">
          {!due && (
            <div className="grid grid-cols-[6fr_5fr] items-start gap-3">
              <Field id={`${id}-endDate`} name="endDate" type="date" label={t.endDate} hint={t.endHint} defaultValue={at.endDate} />
              <Field id={`${id}-endTime`} name="endTime" type="time" label={t.endTime} defaultValue={at.endTime} error={wrong('end')} />
            </div>
          )}
          <Field id={`${id}-note`} label={t.note} error={wrong('note')}>
            <TextArea id={`${id}-note`} name="note" defaultValue={date?.note ?? ''} maxLength={4000} />
          </Field>
        </div>
      </details>

      <fieldset>
        <legend className="mb-2 font-bold">{t.remind}</legend>
        {REMINDERS.map((minutes) => (
          <SwitchRow
            key={minutes}
            label={reminders[minutes]}
            checked={offsets.includes(minutes)}
            onChange={(on) => setOffsets(on ? [...offsets, minutes] : offsets.filter((o) => o !== minutes))}
          />
        ))}
        {/* Every one that is on, also those the app may add one day. */}
        {offsets.map((o) => <input key={o} type="hidden" name="offsets" value={o} />)}
        <p className="tear-x pt-3 text-[14px] leading-snug text-muted">{t.remindHint}</p>
      </fieldset>

      <div className="sticky bottom-0 -mx-1 -mb-4 grid gap-3 bg-paper px-1 pt-2 pb-4">
        <div role="status" className="empty:hidden [&>div]:p-0">
          {state && !state.ok && <Notice kind={message === 'sample' ? 'info' : 'error'} title={message ? answers[message] : answers.check} />}
        </div>
        <Button type="submit" variant="brand" size="lg" disabled={pending} className="w-full">{pending ? t.saving : t.save}</Button>
      </div>
    </form>
  );
}
