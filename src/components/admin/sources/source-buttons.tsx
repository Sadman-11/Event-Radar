'use client';

import { useState, useTransition } from 'react';
import { changeSource, deleteSource, readNow, type ReadAnswer } from '@/app/source-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ActionButton } from '@/components/admin/action-button';
import { Button } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { Sheet } from '@/components/ds/sheet';

const messages = { failed: 'That did not work. Please try again.', name: 'Give it a name of up to 80 characters.' };

/** Null when the row beside it already says what happened. */
function result(answer: ReadAnswer): string | null {
  if (!answer.ok) return answer.problem === 'busy' ? 'It is being read already.' : answer.problem === 'tooMany' ? 'That was often enough for one hour. Try again later.' : answer.problem === 'failed' ? messages.failed : null;
  const parts = [answer.added && `${answer.added} added`, answer.updated && `${answer.updated} updated`, answer.cancelled && `${answer.cancelled} called off`].filter(Boolean);
  return parts.length > 0 ? `Done: ${parts.join(', ')}.` : 'Done. Nothing is new.';
}

interface SourceButtonsProps {
  id: string;
  name: string;
  active: boolean;
  waiting: number;
  published: number;
}

export function SourceButtons({ id, name, active, waiting, published }: SourceButtonsProps) {
  const [note, setNote] = useState<string | null>(null);
  const [reading, start] = useTransition();
  const [renaming, setRenaming] = useState(false);
  const [saving, startSaving] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);

  const read = () =>
    start(async () => {
      setNote(null);
      setNote(result(await readNow(id).catch(() => ({ ok: false, problem: 'failed' }) as const)));
    });
  const rename = (form: FormData) =>
    startSaving(async () => {
      const answer = await changeSource(null, form).catch(() => null);
      if (answer?.ok) return setRenaming(false);
      setProblem(answer?.message === 'name' ? messages.name : messages.failed);
    });
  const waits = waiting === 0 ? 'Nothing from it is waiting for review.' : waiting === 1 ? 'The event that waits for review goes too.' : `The ${waiting} events that wait for review go too.`;
  const stays = published === 0 ? '' : published === 1 ? ' The event that is on the site stays.' : ` The ${published} events that are on the site stay.`;

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap lg:max-w-[300px] lg:justify-end">
      <Button size="sm" onClick={reading ? undefined : read} aria-busy={reading} aria-label={`Read ${name} now`}>{reading ? 'Reading' : 'Read now'}</Button>
      <ActionButton key={String(active)} action={changeSource} hidden={{ id, active: active ? 'no' : 'yes' }} messages={messages} label={active ? 'Pause' : 'Start again'} fullLabel={`${active ? 'Pause' : 'Start'} ${name}${active ? '' : ' again'}`} />
      <Button variant="line" size="sm" onClick={() => { setProblem(null); setRenaming(true); }} aria-label={`Rename ${name}`}>Rename</Button>
      <ConfirmAction
        action={deleteSource} hidden={{ id }} messages={messages} label="Delete" fullLabel={`Delete ${name}`} title="Delete this source?"
        body={`“${name}” is not read any more. ${waits}${stays}`} confirm="Delete source" closeLabel="Close"
      />
      <p aria-live="polite" className="col-span-full basis-full font-semibold empty:hidden lg:text-right">{note}</p>
      <Sheet open={renaming} onClose={() => setRenaming(false)} title="Rename it" closeLabel="Close">
        <form onSubmit={(e) => { e.preventDefault(); if (!saving) rename(new FormData(e.currentTarget)); }} className="grid gap-5">
          <input type="hidden" name="id" value={id} />
          <Field key={name} id={`name-${id}`} name="name" label="Name" defaultValue={name} maxLength={80} required {...(problem ? { error: problem } : {})} />
          <Button type="submit" size="lg" disabled={saving} className="w-full">Save</Button>
        </form>
      </Sheet>
    </div>
  );
}
