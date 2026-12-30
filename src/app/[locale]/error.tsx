'use client';

import { useParams } from 'next/navigation';
import { Button } from '@/components/ds/button';

/** Kept short and in the page itself: loading both languages here would add them to every page. */
const texts = {
  en: ['This page did not load', 'It may be the connection. Your dates and team are safe.', 'Try again'],
  bn: ['পাতাটি খোলেনি', 'ইন্টারনেট সংযোগের সমস্যা হতে পারে। আপনার তারিখ ও টিম ঠিক আছে।', 'আবার চেষ্টা করুন'],
};

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const [title, body, again] = texts[useParams().locale === 'bn' ? 'bn' : 'en'] as [string, string, string];
  return (
    <main className="mx-auto grid min-h-[80dvh] max-w-[1440px] content-center justify-items-start gap-5 px-5 md:px-10">
      <h1 className="text-[clamp(44px,7vw,104px)]">{title}</h1>
      <p className="max-w-[30em] text-[18px]">{body}</p>
      <Button size="lg" onClick={reset}>{again}</Button>
    </main>
  );
}
