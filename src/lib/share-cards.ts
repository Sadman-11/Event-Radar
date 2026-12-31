import { parseLanding, type Landing } from './events/places';
import { PUBLIC_CATEGORIES, type City } from './events/types';

const PAGES = ['home', 'about', 'team', 'join'] as const;

/** A picture for a page that is not an event: one of four pages, or a place with or without a category. */
export type ShareCard = (typeof PAGES)[number] | Landing;

/** Reads a card name such as `home`, `dhaka` or `dhaka-hackathons`. Nothing else is drawn, so nobody can put their own words on a card. */
export function shareCard(name: string, added: City[] = []): ShareCard | null {
  const page = PAGES.find((p) => p === name);
  if (page) return page;
  // A city's address may itself have a hyphen, so only a known type is taken off the end.
  const category = PUBLIC_CATEGORIES.find((c) => name.endsWith(`-${c}`));
  return parseLanding(category ? [name.slice(0, -category.length - 1), category] : [name], added);
}
