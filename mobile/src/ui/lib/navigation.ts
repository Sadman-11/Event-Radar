import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

/** The newest handler goes first: a sheet, then a screen, then the tabs. */
const handlers: (() => void)[] = [];

export function goBack(): boolean {
  const top = handlers[handlers.length - 1];
  if (!top) return false;
  top();
  return true;
}

export function useBack(enabled: boolean, handler: () => void) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!enabled) return;
    const run = () => latest.current();
    handlers.push(run);
    return () => {
      handlers.splice(handlers.indexOf(run), 1);
    };
  }, [enabled]);
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAME = 'viewTransitionName' as const;

/** Finds a card on screen, so it can grow into its poster or shrink back. */
function cardOnScreen(id: string | undefined): HTMLElement | null {
  if (!id) return null;
  const card = [...document.querySelectorAll<HTMLElement>('[data-card]')].find((el) => el.dataset.card === id && el.offsetParent);
  if (!card) return null;
  const box = card.getBoundingClientRect();
  return box.bottom > 0 && box.top < window.innerHeight ? card : null;
}

/**
 * Changes screen with a short transition. With an id, that card and the poster share one shape.
 * Falls back to an instant change when motion is reduced or not supported.
 */
export function changeScreen(update: () => void, morph?: { id: string; direction: 'open' | 'close' }) {
  if (!document.startViewTransition || calm() || document.visibilityState === 'hidden') {
    update();
    return;
  }
  const from = morph?.direction === 'open' ? cardOnScreen(morph.id) : null;
  if (from) from.style[NAME] = 'poster';
  let to: HTMLElement | null = null;
  const transition = document.startViewTransition(() => {
    if (from) from.style[NAME] = '';
    flushSync(update);
    if (morph?.direction === 'close') {
      to = cardOnScreen(morph.id);
      if (to) to.style[NAME] = 'poster';
    }
  });
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      if (to) to.style[NAME] = '';
    });
  transition.ready.catch(() => undefined);
}
