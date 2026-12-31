import { addDays, dayKey, dayStart } from '@/lib/format';
import { supabaseEnv } from '@/lib/supabase/env';
import type { CityKey, EventView, PublicCategory, Teammate } from './types';

/**
 * Made-up events for design review. They are never served in production unless
 * SAMPLE_EVENTS=1 is set by hand, and pages that show them say so. Without that,
 * they only appear in development while no database is connected.
 */
export function sampleEventsEnabled(): boolean {
  return process.env.SAMPLE_EVENTS === '1' || (process.env.NODE_ENV === 'development' && !supabaseEnv());
}

/** Made-up teammates. One name is in Bangla so its initial and font get checked too. */
const TEAM: Teammate[] = [
  { id: 'me', name: 'Me', me: true },
  { id: 'rafi', name: 'Rafi' },
  { id: 'nadia', name: 'Nadia' },
  { id: 'tanvir', name: 'Tanvir' },
  { id: 'mim', name: 'মিম' },
];

export function sampleTeam(): Teammate[] {
  return sampleEventsEnabled() ? TEAM : [];
}

interface Draft {
  slug: string;
  title: string;
  lang?: 'bn';
  category: PublicCategory;
  day: number;
  hour: number;
  minutes?: number;
  hours: number;
  allDay?: boolean;
  city?: CityKey;
  area?: string;
  venue?: string;
  price?: [number, number];
  going: number;
  team?: string[];
  capacity?: number;
  host: [string, string, boolean];
  description?: string;
  register?: string;
  /** How many days from today registration closes. */
  closes?: number;
  featured?: boolean;
  cancelled?: boolean;
  movedFromHour?: number;
}

const ABOUT =
  'Bring a laptop and a charger. Doors open thirty minutes early, and there is tea in the break. Beginners are welcome, and you can come on your own.\n\nIf you need step-free access or a quiet place to sit, tell the host when you register.';

const DRAFTS: Draft[] = [
  { slug: 'intra-campus-code-sprint', title: 'Intra-campus code sprint', category: 'hackathons', day: 1, hour: 9, hours: 9, city: 'dhaka', area: 'Aftabnagar', venue: 'Main campus, ground floor lab', going: 84, team: ['rafi', 'nadia', 'tanvir'], capacity: 120, host: ['sample-programming-club', 'Sample Programming Club', true], register: 'https://example.com/register', closes: 0, featured: true },
  { slug: 'bangla-on-the-web-meetup', title: 'Bangla on the web meetup', category: 'meetups', day: 1, hour: 17, minutes: 30, hours: 2.5, city: 'dhaka', area: 'Banani', venue: 'Road 11 community room', going: 32, team: ['me', 'mim'], host: ['sample-web-group', 'Sample Web Group', false] },
  { slug: 'open-source-night', title: 'Open source night', category: 'conferences', day: 2, hour: 18, hours: 2, going: 41, host: ['sample-web-group', 'Sample Web Group', false] },
  { slug: 'robotics-fest-at-the-university-field', title: 'Robotics fest at the university field', category: 'fests', day: 2, hour: 9, hours: 9, allDay: true, city: 'dhaka', area: 'Mirpur', venue: 'University field', price: [200, 200], going: 210, team: ['tanvir'], host: ['sample-robotics-society', 'Sample Robotics Society', true] },
  { slug: 'photo-walk-workshop', title: 'Photo walk workshop', category: 'workshops', day: 3, hour: 15, hours: 3, city: 'dhaka', area: 'Old Dhaka', venue: 'Meet at the river gate', price: [200, 500], going: 18, team: ['me', 'nadia'], capacity: 25, host: ['sample-photo-circle', 'Sample Photo Circle', false], movedFromHour: 10 },
  { slug: 'antocampus-code-sprint-bangla', title: 'আন্তঃক্যাম্পাস কোড স্প্রিন্ট', lang: 'bn', category: 'hackathons', day: 3, hour: 9, hours: 8, city: 'dhaka', area: 'Dhanmondi', venue: 'মিলনায়তন, তৃতীয় তলা', price: [200, 200], going: 56, team: ['rafi', 'mim'], host: ['sample-programming-club', 'Sample Programming Club', true], description: 'ল্যাপটপ আর চার্জার সঙ্গে আনুন। আধা ঘণ্টা আগে দরজা খুলবে, বিরতিতে চা থাকবে। নতুনরাও আসতে পারেন, একা এলেও সমস্যা নেই।' },
  { slug: 'type-design-weekend', title: 'Draw your first Bangla typeface in two days', category: 'workshops', day: 4, hour: 10, hours: 7, city: 'dhaka', area: 'Dhanmondi', venue: 'Studio, fourth floor', price: [1500, 1500], closes: -1, going: 20, capacity: 20, host: ['sample-photo-circle', 'Sample Photo Circle', false], featured: true },
  { slug: 'student-founders-breakfast', title: 'Student founders breakfast', category: 'meetups', day: 4, hour: 8, hours: 2, city: 'dhaka', area: 'Uttara', venue: 'Sector 7 cafe', going: 0, host: ['sample-web-group', 'Sample Web Group', false] },
  { slug: 'winter-music-evening', title: 'Winter music evening', category: 'fests', day: 5, hour: 18, hours: 4, city: 'dhaka', area: 'Aftabnagar', venue: 'Open stage', price: [300, 800], going: 132, team: ['nadia', 'tanvir'], host: ['sample-robotics-society', 'Sample Robotics Society', true], cancelled: true },
  { slug: 'machine-learning-reading-group', title: 'Machine learning reading group for people who have never finished a paper before', category: 'meetups', day: 6, hour: 19, hours: 1.5, going: 12, team: ['me', 'rafi', 'nadia', 'tanvir', 'mim'], host: ['sample-programming-club', 'Sample Programming Club', true] },
  { slug: 'hill-tracts-field-notes', title: 'Field notes from the hill tracts', category: 'conferences', day: 5, hour: 16, hours: 2, city: 'chattogram', area: 'Agrabad', venue: 'Public library', going: 27, host: ['sample-photo-circle', 'Sample Photo Circle', false] },
  { slug: 'tea-garden-game-jam', title: 'Tea garden game jam', category: 'hackathons', day: 8, hour: 10, hours: 10, city: 'sylhet', area: 'Zindabazar', venue: 'Campus hall', closes: 5, going: 38, team: ['rafi', 'tanvir'], host: ['sample-programming-club', 'Sample Programming Club', true] },
  { slug: 'riverside-robotics-qualifiers', title: 'Riverside robotics qualifiers', category: 'fests', day: 9, hour: 9, hours: 8, city: 'khulna', area: 'Boyra', venue: 'Indoor stadium', price: [100, 100], closes: 2, going: 64, team: ['tanvir'], host: ['sample-robotics-society', 'Sample Robotics Society', true] },
  { slug: 'past-design-critique', title: 'Open design critique', category: 'workshops', day: -3, hour: 17, hours: 2, city: 'dhaka', area: 'Banani', venue: 'Road 11 community room', going: 22, host: ['sample-photo-circle', 'Sample Photo Circle', false] },
];

export function sampleEvents(now: Date): EventView[] {
  const today = dayKey(now);
  return DRAFTS.map((d): EventView => {
    const at = (hour: number, minutes = 0) =>
      new Date(dayStart(addDays(today, d.day)).getTime() + (hour * 60 + minutes) * 60_000);
    const start = at(d.hour, d.minutes);
    return {
      id: `sample-${d.slug}`,
      slug: d.slug,
      title: d.title,
      titleLang: d.lang ?? 'en',
      description: d.description ?? ABOUT,
      category: d.category,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + d.hours * 3_600_000).toISOString(),
      allDay: d.allDay ?? false,
      online: !d.city,
      city: d.city ?? null,
      area: d.area ?? null,
      venue: d.venue ?? null,
      priceMin: d.price?.[0] ?? 0,
      priceMax: d.price?.[1] ?? 0,
      websiteUrl: null,
      registrationUrl: d.register ?? null,
      registerBy: d.closes === undefined ? null : new Date(dayStart(addDays(today, d.closes + 1)).getTime() - 60_000).toISOString(),
      going: d.going,
      team: TEAM.filter((p) => d.team?.includes(p.id)),
      saved: false,
      teamOnly: false,
      capacity: d.capacity ?? null,
      host: { slug: d.host[0], name: d.host[1], verified: d.host[2] },
      cancelled: d.cancelled ?? false,
      previousStartsAt: d.movedFromHour !== undefined ? at(d.movedFromHour).toISOString() : null,
      featured: d.featured ?? false,
      imageUrl: null,
      unlisted: null,
    };
  }).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

