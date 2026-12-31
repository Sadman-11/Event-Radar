'use client';

import { useState, useTransition } from 'react';
import { setSaved as store } from '@/app/actions';
import { useSignIn } from '@/components/account/use-sign-in';
import { BookmarkSimpleIcon } from './icons';

interface SaveButtonProps {
  /** Left out in the style guide. Sample events only change on screen. */
  eventId?: string;
  saveLabel: string;
  savedLabel: string;
  initial?: boolean;
  /** On a white ticket the button needs its own ground. */
  onPaper?: boolean;
}

export function SaveButton({ eventId, saveLabel, savedLabel, initial = false, onPaper = false }: SaveButtonProps) {
  const [saved, setSaved] = useState(initial);
  const [busy, start] = useTransition();
  const goToSignIn = useSignIn();
  const toggle = () => {
    const next = !saved;
    setSaved(next);
    if (!eventId || eventId.startsWith('sample-')) return;
    start(async () => {
      const answer = await store(eventId, next).catch(() => 'failed' as const);
      if (answer !== 'ok') setSaved(!next);
      if (answer === 'signIn') goToSignIn();
    });
  };
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? savedLabel : saveLabel}
      aria-busy={busy}
      onClick={busy ? undefined : toggle}
      className={`relative z-10 grid size-11 flex-none place-items-center rounded-full transition-transform duration-150 active:scale-90 ${saved ? (onPaper ? 'bg-ink text-on-ink' : 'bg-coal text-white') : onPaper ? 'bg-sky text-ink' : 'bg-white text-coal'}`}
    >
      <BookmarkSimpleIcon size={20} weight={saved ? 'fill' : 'bold'} aria-hidden />
    </button>
  );
}
