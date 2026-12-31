import { bnInCity } from '@/i18n/bn';
import { fill, getMessages, type Locale } from '@/i18n';
import { addDays, dayKey } from '@/lib/format';
import { CITIES, PUBLIC_CATEGORIES, type CityKey, type EventFilters, type EventView, type PublicCategory } from './types';

/** A list with an address of its own, such as `/dhaka` or `/bangladesh/hackathons`, so it can be shared and found by search. */
export interface Landing {
  place: CityKey | 'bangladesh';
  category?: PublicCategory;
}

export const PLACES = ['bangladesh', ...CITIES] as const;
const has = <T extends string>(list: readonly T[], value: string): value is T => (list as readonly string[]).includes(value);

export function parseLanding(path: string[]): Landing | null {
  const [place, category, ...more] = path;
  if (!place || !has(PLACES, place) || more.length > 0) return null;
  if (category === undefined) return { place };
  return has(PUBLIC_CATEGORIES, category) ? { place, category } : null;
}

export const landingPath = ({ place, category }: Landing) => `/${place}${category ? `/${category}` : ''}`;
export const landingCard = ({ place, category }: Landing) => `${place}${category ? `-${category}` : ''}`;
export const landingFilters = ({ place, category }: Landing): EventFilters => ({ city: place === 'bangladesh' ? 'all' : place, category, range: 'month' });

/** "Dhaka" in English. In Bangla the word that means "in Dhaka", because that is one word there. */
export function placeName(place: Landing['place'], locale: Locale): string {
  const t = getMessages(locale);
  if (place === 'bangladesh') return t.places.bangladesh;
  return locale === 'bn' ? bnInCity[place]! : t.cities[place];
}

export function landingText({ place, category }: Landing, locale: Locale) {
  const m = getMessages(locale);
  const t = m.places;
  const name = placeName(place, locale);
  const type = category ? m.categories[category] : '';
  return {
    title: fill(category ? t.category : t.events, { place: name, category: type }),
    metaTitle: fill(category ? t.metaCategory : t.metaEvents, { place: name, category: type.toLowerCase() }),
    lead: `${fill(t.lead[category ?? 'events'], { place: name })} ${t.how}`,
  };
}

/**
 * Search engines only get lists with something in them. Online events show up in every city, so on
 * their own they do not count for one: eight copies of the same list would help nobody.
 */
export function worthIndexing(landing: Landing, events: EventView[], now: Date): boolean {
  const last = addDays(dayKey(now), 29);
  return events.some(
    (e) =>
      !e.cancelled && !e.teamOnly && !e.id.startsWith('sample-') &&
      new Date(e.endsAt) >= now && dayKey(new Date(e.startsAt)) <= last &&
      (landing.place === 'bangladesh' || e.city === landing.place) &&
      (!landing.category || e.category === landing.category),
  );
}
