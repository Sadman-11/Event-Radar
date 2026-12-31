'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { XIcon } from './icons';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}

/** A bottom sheet on phones and a centred panel on larger screens, built on the native dialog. */
export function Sheet({ open, onClose, title, closeLabel, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-panel bg-paper text-ink backdrop:bg-coal/45 backdrop:backdrop-blur-[6px] md:m-auto md:w-[480px] md:rounded-panel"
    >
      <div className="px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] md:px-7 md:pt-6 md:pb-7">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id={id} className="text-[32px]">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-2 grid size-11 place-items-center rounded-full">
            <XIcon size={22} weight="bold" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
