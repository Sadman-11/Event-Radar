import { bnInCity } from '@/i18n/bn';
import { fill, getMessages, type Locale } from '@/i18n';
import { addDays, dayKey } from '@/lib/format';
import { cityName, CITIES, PUBLIC_CATEGORIES, type City, type CityKey, type CityNames, type EventFilters, type EventView, type PublicCategory } from './types';

/** A list with an address of its own, such as `/dhaka` or `/bangladesh/hackathons`, so it can be shared and found by search. */
export interface Landing {
  place: CityKey | 'bangladesh';
  category?: PublicCategory;
  /** Set when `place` is a city that a moderator added. */
  names?: CityNames;
}

export const PLACES = ['bangladesh', ...CITIES] as const;
const has = <T extends string>(list: readonly T[], value: string): value is T => (list as readonly string[]).includes(value);

export function parseLanding(path: string[], added: City[] = []): Landing | null {
  const [place, category, ...more] = path;
  const city = added.find((c) => c.slug === place);
  if (!place || (!city && !has(PLACES, place)) || more.length > 0) return null;
  const at: Landing = city ? { place, names: { en: city.en, bn: city.bn } } : { place };
  if (category === undefined) return at;
  return has(PUBLIC_CATEGORIES, category) ? { ...at, category } : null;
}

export const landingPath = ({ place, category }: Landing) => `/${place}${category ? `/${category}` : ''}`;
export const landingCard = ({ place, category }: Landing) => `${place}${category ? `-${category}` : ''}`;
export const landingFilters = ({ place, category }: Landing): EventFilters => ({ city: place === 'bangladesh' ? 'all' : place, category, range: 'month' });

/** "Dhaka" in English. In Bangla the word that means "in Dhaka", because that is one word there. */
export function placeName(place: Landing['place'], locale: Locale, names?: CityNames): string {
  const t = getMessages(locale);
  if (place === 'bangladesh') return t.places.bangladesh;
  if (locale === 'bn') return bnInCity[place] ?? (names ? bnIn(names.bn) : place);
  return cityName(place, t.cities, names, locale);
}

/** "In X" for a Bangla name that is not written out: য় after া, তে after any other vowel sign, ে after a consonant. */
export function bnIn(name: string): string {
  if (name.endsWith('া')) return `${name}য়`;
  return `${name}${/[\u09bf-\u09cc\u0987-\u0994]$/.test(name) ? 'তে' : 'ে'}`;
}

export function landingText({ place, category, names }: Landing, locale: Locale) {
  const m = getMessages(locale);
  const t = m.places;
  const name = placeName(place, locale, names);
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
