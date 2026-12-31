'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { reviewEvent, undoLatest } from '@/app/admin-actions';
import { Button, ButtonLink } from '@/components/ds/button';
import { Field, TextArea } from '@/components/ds/field';
import { Sheet } from '@/components/ds/sheet';

const LAST = 'er_last_review';
/** Tells the undo line, which is already on the page, that there is something new to show. */
const DECIDED = 'er:decided';
interface Last { id: string; title: string; did: string }

const Key = ({ children, dark = false }: { children: string; dark?: boolean }) => (
  <kbd aria-hidden className={`hidden min-w-6 place-content-center rounded-[7px] px-1.5 py-0.5 font-text text-[14px] leading-tight font-bold lg:inline-grid ${dark ? 'bg-on-ink/20' : 'bg-sky'}`}>{children}</kbd>
);

interface ReviewActionsProps {
  id: string;
  title: string;
  editHref: string;
  compareHref: string | null;
  previousHref: string | null;
  nextHref: string | null;
}

/** Approve, Reject, Edit, with one key each on a computer. On phones they stay at the bottom, where a thumb is. */
export function ReviewActions({ id, title, editHref, compareHref, previousHref, nextHref }: ReviewActionsProps) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const decide = (approve: boolean) =>
    start(async () => {
      setProblem(null);
      const answer = await reviewEvent(id, approve, reason).catch(() => 'failed' as const);
      if (answer === 'reason') return setProblem('Write a reason. The person who sent it will read it.');
      if (answer === 'failed') return setProblem('That did not work. Please try again.');
      if (answer === 'done') {
        sessionStorage.setItem(LAST, JSON.stringify({ id, title, did: approve ? 'approved' : 'turned down' } satisfies Last));
        window.dispatchEvent(new Event(DECIDED));
      }
      setAsking(false);
      // On a phone back to the list, on a computer straight to the next one.
      router.push(matchMedia('(min-width: 1024px)').matches ? (nextHref ?? previousHref ?? '/admin') : '/admin');
      router.refresh();
    });

  const keys = useRef<(key: string) => void>(() => undefined);
  useEffect(() => {
    keys.current = (key) => {
      if (busy) return;
      if (key === 'a') decide(true);
      else if (key === 'x') setAsking(true);
      else if (key === 'e') router.push(editHref);
      else if (key === 'm' && compareHref) router.push(compareHref);
      else if (key === 'j' && nextHref) router.push(nextHref);
      else if (key === 'k' && previousHref) router.push(previousHref);
    };
  });
  useEffect(() => onKey((key) => keys.current(key)), []);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap gap-2.5 border-t border-line bg-paper px-4 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] lg:sticky lg:mt-8 lg:px-0 lg:pb-6">
        <Button size="lg" aria-busy={busy} onClick={busy ? undefined : () => decide(true)} className="min-w-0 flex-1 px-5! lg:flex-none">Approve <Key dark>A</Key></Button>
        <Button size="lg" variant="line" onClick={() => setAsking(true)} className="min-w-0 flex-1 px-5! lg:flex-none">Reject <Key>X</Key></Button>
        <ButtonLink size="lg" variant="line" href={editHref} className="px-5!">Edit <Key>E</Key></ButtonLink>
        <div aria-live="polite" className="basis-full">{problem && !asking && <p className="font-semibold">{problem}</p>}</div>
      </div>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Why not?" closeLabel="Close">
        <form onSubmit={(e) => { e.preventDefault(); decide(false); }} className="grid gap-5">
          <Field id="reason" label="Reason" hint="The person who sent it gets this text." {...(problem && asking ? { error: problem } : {})}>
            <TextArea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} aria-invalid={problem ? true : undefined} autoFocus />
          </Field>
          <Button type="submit" size="lg" disabled={busy}>Reject event</Button>
        </form>
      </Sheet>
    </>
  );
}

/** Single keys, but never while somebody is typing, holding a modifier or looking at a dialog. */
function onKey(run: (key: string) => void): () => void {
  const listen = (e: KeyboardEvent) => {
    const at = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || at.closest('input, textarea, select, [contenteditable], dialog') || document.querySelector('dialog[open]')) return;
    run(e.key.toLowerCase());
  };
  window.addEventListener('keydown', listen);
  return () => window.removeEventListener('keydown', listen);
}

/** What was decided a moment ago, with a way back. */
export function UndoLast() {
  const router = useRouter();
  const [last, setLast] = useState<Last | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  useEffect(() => {
    const read = () => {
      try {
        setLast(JSON.parse(sessionStorage.getItem(LAST) ?? 'null') as Last | null);
      } catch {
        // Nothing was decided yet.
      }
    };
    read();
    window.addEventListener(DECIDED, read);
    return () => window.removeEventListener(DECIDED, read);
  }, []);
  const undo = () =>
    start(async () => {
      if (!last) return;
      const done = await undoLatest(last.id).catch(() => false);
      sessionStorage.removeItem(LAST);
      setLast(null);
      setNote(done ? `“${last.title}” is waiting again.` : 'Somebody has changed it since. Look at the history.');
      router.refresh();
    });
  const keys = useRef<() => void>(() => undefined);
  useEffect(() => {
    keys.current = undo;
  });
  useEffect(() => onKey((key) => key === 'u' && keys.current()), []);
  return (
    <div aria-live="polite" className="contents">
      {(last || note) && (
        <p className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line bg-sky px-4 py-2 [overflow-wrap:anywhere] lg:px-6">
          {last ? `“${last.title}” was ${last.did}.` : note}
          {last && <button type="button" onClick={busy ? undefined : undo} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">Undo <Key>U</Key></button>}
        </p>
      )}
    </div>
  );
}
