'use client';

import { useState, useTransition } from 'react';
import { addPoster } from '@/app/event-actions';
import { shrink } from '@/components/create/parts';
import { Button } from '@/components/ds/button';
import { ImageSquareIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import type { HostText } from '@/i18n/host';

type Words = Pick<HostText, 'logo' | 'logoHint' | 'addLogo' | 'changeLogo' | 'removeLogo' | 'logoBusy' | 'logoFailed'>;

/** Sends the picture at once and hands its address to the form around it, as `logo`. */
export function LogoField({ start, t }: { start: string; t: Words }) {
  const [url, setUrl] = useState(start);
  const [wrong, setWrong] = useState(false);
  const [adding, startAdding] = useTransition();
  const choose = (file: File | undefined) => {
    if (!file) return;
    startAdding(async () => {
      setWrong(false);
      try {
        const form = new FormData();
        form.set('poster', new File([await shrink(file)], 'logo.jpg', { type: 'image/jpeg' }));
        const answer = await addPoster(form);
        if (answer.ok) setUrl(answer.url);
        else setWrong(true);
      } catch {
        setWrong(true);
      }
    });
  };
  return (
    <div className="grid justify-items-start gap-3">
      <p className="font-bold">{t.logo}</p>
      <input type="hidden" name="logo" value={url} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="size-24 rounded-field object-cover" />}
      <div className="flex flex-wrap gap-2.5">
        <label className="relative inline-flex">
          <input type="file" accept="image/*" aria-describedby="logo-hint" className="peer sr-only" disabled={adding} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-ink px-5.5 leading-none font-bold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-violet">
            <ImageSquareIcon size={20} weight="bold" aria-hidden />
            {adding ? t.logoBusy : url ? t.changeLogo : t.addLogo}
          </span>
        </label>
        {url && <Button variant="line" onClick={() => setUrl('')}>{t.removeLogo}</Button>}
      </div>
      <p id="logo-hint" className="text-[14px] text-muted">{t.logoHint}</p>
      <div aria-live="polite" className="[&>div]:p-0">{wrong && <Notice kind="error" title={t.logoFailed} />}</div>
    </div>
  );
}
