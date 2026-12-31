'use client';

import type { ReactNode } from 'react';
import { WarningCircleIcon } from '@/components/ds/icons';

/** One choice out of a few, as pills. Real radio buttons underneath, so arrow keys and screen readers work. */
export function Pills<T extends string>({ legend, name, value, options, onChange, error, hint, quiet = false }: { legend: string; /** The heading above already says it. */ quiet?: boolean; name: string; value: T | ''; options: [T, string][]; onChange: (next: T) => void; error?: string | undefined; hint?: ReactNode }) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined} className="min-w-0">
      <legend className={quiet ? 'sr-only' : 'mb-2 font-bold'}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, label]) => (
          <label key={key} className="relative">
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} className="peer sr-only" />
            <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-line px-4.5 py-2 leading-tight font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-on-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-violet [overflow-wrap:anywhere]">{label}</span>
          </label>
        ))}
      </div>
      {error ? <Problem id={`${name}-error`}>{error}</Problem> : hint && <p id={`${name}-hint`} className="mt-2 text-[14px] text-muted">{hint}</p>}
    </fieldset>
  );
}

export function Problem({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-2 flex items-start gap-2 font-semibold">
      <WarningCircleIcon size={20} weight="fill" className="mt-0.5 flex-none" aria-hidden />
      {children}
    </p>
  );
}

/**
 * Phones take pictures of several megabytes, more than the server accepts, so they are made smaller here.
 * The server checks and shrinks them again, because this step can be skipped by anyone who wants to.
 */
export async function shrink(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('no canvas');
  // JPEG has no transparency, and black behind a logo would hide it.
  pen.fillStyle = 'white';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('empty'))), 'image/jpeg', 0.86));
}
