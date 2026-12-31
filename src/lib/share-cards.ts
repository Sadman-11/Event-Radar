import { parseLanding, type Landing } from './events/places';

const PAGES = ['home', 'about', 'team', 'join'] as const;

/** A picture for a page that is not an event: one of four pages, or a place with or without a category. */
export type ShareCard = (typeof PAGES)[number] | Landing;

/** Reads a card name such as `home`, `dhaka` or `dhaka-hackathons`. Nothing else is drawn, so nobody can put their own words on a card. */
export function shareCard(name: string): ShareCard | null {
  return PAGES.find((page) => page === name) ?? parseLanding(name.split('-'));
}
