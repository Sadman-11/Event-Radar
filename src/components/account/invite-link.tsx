'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ds/button';
import { CheckCircleIcon, ShareNetworkIcon } from '@/components/ds/icons';

/** The link in full, so it can also be selected by hand, with one button that shares or copies it. */
export function InviteLink({ url, message, t }: { url: string; message: string; t: { invite: string; share: string; copied: string } }) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      // Closing the share sheet rejects the promise. Nothing went wrong.
      await navigator.share({ text: message, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
  };
  return (
    <div className="grid gap-3">
      <label htmlFor={id} className="sr-only">{t.invite}</label>
      <input id={id} readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="h-13 w-full rounded-field border-[1.5px] border-line bg-paper px-4 text-ellipsis" />
      <Button variant="brand" size="lg" onClick={share} className="w-full">
        {copied ? <CheckCircleIcon size={22} weight="fill" aria-hidden /> : <ShareNetworkIcon size={20} weight="bold" aria-hidden />}
        <span aria-live="polite">{copied ? t.copied : t.share}</span>
      </Button>
    </div>
  );
}
