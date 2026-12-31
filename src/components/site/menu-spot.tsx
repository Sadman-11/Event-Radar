'use client';

import { useLayoutEffect, useRef } from 'react';
import { flow, spotOf, type Spot } from '@shared/motion';

/** Every page draws its own menu, so where the highlight was is kept here, between pages. */
const last = new Map<string, Spot>();

/** The highlight behind the current item of a menu. It flows over from the item that was current before. */
export function MenuSpot({ menu, className }: { menu: string; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const item = el?.parentElement;
    // A menu that is hidden at this width has no size.
    if (!el || !item || item.offsetWidth === 0) return;
    const to = spotOf(item);
    flow(el, last.get(menu), to);
    last.set(menu, to);
  }, [menu]);
  return <span ref={ref} aria-hidden className={`absolute inset-0 -z-10 rounded-full ${className}`} />;
}
