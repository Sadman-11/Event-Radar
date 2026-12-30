import { useLayoutEffect, useRef } from 'react';
import { isBangla } from '../i18n';

const LINES = 3;
/** Shorter than this always fits, so most cards need no measuring. */
const SURELY_FITS = 32;

const characters = (text: string) => [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);

/**
 * A title of at most three lines. CSS line clamping hides the rest behind a straight edge, which
 * cuts Bangla vowel signs or lets the next line show. Here the text itself is shortened instead.
 */
export function CardTitle({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = text;
    if (text.length <= SURELY_FITS) return;

    const all = characters(text.slice(0, 400));
    const fits = () => Math.round(el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)) <= LINES;
    const fit = () => {
      el.textContent = text;
      el.style.textWrap = '';
      if (el.offsetWidth === 0 || fits()) return;
      el.style.textWrap = 'wrap';
      let low = 0;
      let high = all.length;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        el.textContent = `${all.slice(0, middle).join('').trimEnd()}…`;
        if (fits()) low = middle;
        else high = middle - 1;
      }
      // Prefer to stop at a whole word, unless that would throw away most of the last line.
      const kept = all.slice(0, low).join('');
      const space = kept.lastIndexOf(' ');
      const cut = kept.length - space < 16 && space > 0 ? kept.slice(0, space) : kept;
      el.textContent = `${cut.replace(/[\s,.:;]+$/, '')}…`;
    };

    let width = -1;
    const watch = new ResizeObserver(() => {
      if (el.offsetWidth === width) return;
      width = el.offsetWidth;
      fit();
    });
    watch.observe(el);
    void document.fonts.ready.then(fit);
    return () => watch.disconnect();
  }, [text]);
  return <span ref={ref} className="card-title" lang={isBangla(text) ? 'bn' : 'en'} />;
}
