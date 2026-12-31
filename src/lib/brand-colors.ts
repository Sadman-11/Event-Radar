import type { CategoryKey } from '@/lib/events/types';

/**
 * Generated images cannot read CSS variables, so they use this copy of the tokens in globals.css.
 * `tests/brand-colors.test.mjs` fails if the two ever differ.
 */
export const COLORS = {
  sky: '#e8f2fe', coal: '#000000', white: '#ffffff', violet: '#654bfe', yellow: '#fad606', green: '#1aaa54',
  blue: '#109bfd', pink: '#f85cac', orange: '#ff8a3d', lilac: '#b9c0ff',
} as const;

export const CATEGORY_COLORS: Record<CategoryKey | 'brand', { card: string; pill: string }> = {
  hackathons: { card: COLORS.yellow, pill: COLORS.pink },
  meetups: { card: COLORS.green, pill: COLORS.orange },
  conferences: { card: COLORS.blue, pill: COLORS.yellow },
  workshops: { card: COLORS.pink, pill: COLORS.blue },
  fests: { card: COLORS.orange, pill: COLORS.yellow },
  private: { card: COLORS.lilac, pill: COLORS.green },
  brand: { card: COLORS.violet, pill: COLORS.yellow },
};
