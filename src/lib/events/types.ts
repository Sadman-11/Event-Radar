export const PUBLIC_CATEGORIES = ['hackathons', 'meetups', 'workshops', 'conferences', 'fests'] as const;
export type PublicCategory = (typeof PUBLIC_CATEGORIES)[number];
export type CategoryKey = PublicCategory | 'private';

export const CITIES = ['dhaka', 'chattogram', 'rajshahi', 'khulna', 'sylhet', 'barishal', 'rangpur', 'mymensingh'] as const;
export type CityKey = (typeof CITIES)[number];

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
  area: string | null;
  venue: string | null;
  /** Whole taka. 0 means free. */
  priceMin: number;
  priceMax: number;
  /** The event's own page somewhere else, such as Luma or Facebook. */
  websiteUrl: string | null;
  /** The host's official sign-up page. */
  registrationUrl: string | null;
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
  range?: 'today' | 'weekend' | 'month';
  price?: 'free' | 'paid';
  place?: 'online' | 'in-person';
  q?: string;
}
