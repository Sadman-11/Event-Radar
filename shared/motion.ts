/** Where a menu's highlight is, measured inside its menu. */
export interface Spot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const spotOf = (item: HTMLElement): Spot => ({ x: item.offsetLeft, y: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight });

/**
 * Lets the highlight of a menu flow from the last item to this one: it sets off, stretches a little on
 * the way, and settles. `el` already lies on the new item, so without motion nothing is missing.
 */
export function flow(el: HTMLElement, from: Spot | undefined, to: Spot): void {
  if (!from || from.width === 0 || to.width === 0 || (from.x === to.x && from.y === to.y)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const x = from.x + from.width / 2 - (to.x + to.width / 2);
  const y = from.y + from.height / 2 - (to.y + to.height / 2);
  const stretch = 1 + Math.min(Math.hypot(x, y) / to.width, 3) * 0.12;
  const wide = Math.abs(x) >= Math.abs(y);
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [
      { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transform: `translate(${x * 0.35}px, ${y * 0.35}px) scale(${wide ? stretch : 1 / stretch}, ${wide ? 1 / stretch : stretch})`, offset: 0.45 },
      { transform: 'none' },
    ],
    { duration: 300, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' },
  );
}
