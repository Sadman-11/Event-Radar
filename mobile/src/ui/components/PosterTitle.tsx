import { useLayoutEffect, useRef } from 'react';
import { isBangla } from '../i18n';

const SIZES = ['xl', 'lg', 'md'] as const;
const MAX_LINES = 4;

/** The largest size at which every word stays whole and the title keeps to four lines. */
export function PosterTitle({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.overflowWrap = 'normal';
      for (const size of SIZES) {
        el.dataset.size = size;
        const lines = Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight));
        if (el.scrollWidth <= el.clientWidth && lines <= MAX_LINES) break;
      }
      // A single word too long for the smallest size still has to break somewhere.
      el.style.overflowWrap = '';
    };
    fit();
    document.fonts.addEventListener('loadingdone', fit);
    window.addEventListener('resize', fit);
    return () => {
      document.fonts.removeEventListener('loadingdone', fit);
      window.removeEventListener('resize', fit);
    };
  }, [text]);
  return (
    <h1 ref={ref} className="poster-title" lang={isBangla(text) ? 'bn' : 'en'}>
      {text}
    </h1>
  );
}
