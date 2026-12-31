export const PUBLIC_CATEGORIES = ['hackathons', 'meetups', 'workshops', 'conferences', 'fests'] as const;
export type PublicCategory = (typeof PUBLIC_CATEGORIES)[number];
export type CategoryKey = PublicCategory | 'private';

export const CITIES = ['dhaka', 'chattogram', 'rajshahi', 'khulna', 'sylhet', 'barishal', 'rangpur', 'mymensingh'] as const;
export type BuiltInCity = (typeof CITIES)[number];
/** A built-in city, or the address of one that a moderator added. */
export type CityKey = BuiltInCity | (string & {});

export interface CityNames {
  en: string;
  bn: string;
}

export interface City extends CityNames {
  slug: string;
}

/** What to call a city. `added` holds the names of one a moderator added; the built-in ones are in the messages. */
export function cityName(slug: string, t: Record<string, string>, added: CityNames | null | undefined, locale: 'en' | 'bn'): string {
  return added?.[locale] ?? t[slug] ?? slug;
}

export interface EventHost {
  /** Empty when the host is not on Event Radar and only their name is known. */
  slug: string | null;
  name: string;
  verified: boolean;
}

/** Someone on the viewer's own team. */
export interface Teammate {
  id: string;
  name: string;
  /** The person looking at the page. */
  me?: boolean;
}

/** What a public page needs to draw an event. */
export interface EventView {
  id: string;
  slug: string;
  title: string;
  /** Language the host wrote in, so the page can set `lang` correctly. */
  titleLang: 'en' | 'bn';
  description: string;
  category: PublicCategory;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  online: boolean;
  city: CityKey | null;
  /** Set when `city` is one that a moderator added. */
  cityName?: CityNames | null;
  area: string | null;
  venue: string | null;
  /** Whole taka. 0 means free. */
  priceMin: number;
  priceMax: number;
  /** Nobody has said yet what it costs. Both prices are 0 then, which must not be read as free. */
  feeUnknown?: boolean;
  /** The event's own page somewhere else, such as Luma or Facebook. */
  websiteUrl: string | null;
  /** The host's official sign-up page. */
  registrationUrl: string | null;
  /** When registration closes. Null when nobody has said. */
  registerBy: string | null;
  going: number;
  /** Teammates who are going. Only ever filled for the viewer's own team. */
  team: Teammate[];
  /** The viewer saved it. */
  saved: boolean;
  /** Only the viewer's team can open it. */
  teamOnly: boolean;
  capacity: number | null;
  host: EventHost | null;
  cancelled: boolean;
  /** Set when the host moved the event. */
  previousStartsAt: string | null;
  featured: boolean;
  imageUrl: string | null;
  /** Set while only the person who added it, or their team, can see it. */
  unlisted: 'draft' | 'pending' | 'rejected' | null;
}

export type EventState = 'open' | 'full' | 'cancelled' | 'finished';

export function eventState(event: EventView, now: Date): EventState {
  if (event.cancelled) return 'cancelled';
  if (new Date(event.endsAt) < now) return 'finished';
  if (event.capacity !== null && event.going >= event.capacity) return 'full';
  return 'open';
}

export interface EventFilters {
  category?: PublicCategory;
  city?: CityKey | 'all';
  /** A single day, "2027-01-02", on the Dhaka calendar. */
  day?: string;
  /** Nothing means the next 30 days. */
  range?: 'today' | 'weekend' | 'week';
  price?: 'free' | 'paid';
  place?: 'online' | 'in-person';
  q?: string;
  /** Nothing means by the date of the event. `closing` puts what closes first on top. */
  sort?: 'closing';
}
