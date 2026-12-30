'use client';

import { useState } from 'react';
import { BookmarkSimpleIcon } from './icons';

interface SaveButtonProps {
  saveLabel: string;
  savedLabel: string;
  initial?: boolean;
  /** On a white ticket the button needs its own ground. */
  onPaper?: boolean;
}

export function SaveButton({ saveLabel, savedLabel, initial = false, onPaper = false }: SaveButtonProps) {
  const [saved, setSaved] = useState(initial);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? savedLabel : saveLabel}
      onClick={() => setSaved(!saved)}
      className={`relative z-10 grid size-11 flex-none place-items-center rounded-full transition-transform duration-150 active:scale-90 ${saved ? (onPaper ? 'bg-ink text-on-ink' : 'bg-coal text-white') : onPaper ? 'bg-sky text-ink' : 'bg-white text-coal'}`}
    >
      <BookmarkSimpleIcon size={20} weight={saved ? 'fill' : 'bold'} aria-hidden />
    </button>
  );
}
