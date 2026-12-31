import type { Found } from '@shared/import';
import { DAY, fromInputs, toInputs } from '@shared/time';
import { AREAS } from './areas';
import { CITIES, PUBLIC_CATEGORIES, type CityKey, type EventView, type PublicCategory } from './types';

/** What the form for adding an event holds. Dates and times are as typed, in Dhaka time. */
export interface EventDraft {
  title: string;
  category: PublicCategory | '';
  /** A team's id, `public` for everyone, or `host:` and a host's id for everyone in that host's name. */
  audience: string;
  date: string;
  time: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  online: boolean;
  city: CityKey | '';
  area: string;
  venue: string;
  host: string;
  paid: boolean;
  /** Nobody has said yet what it costs. */
  feeUnknown: boolean;
  priceMin: string;
  priceMax: string;
  websiteUrl: string;
  registrationUrl: string;
  /** The last day to register. Without a time it means all of that day. */
  closeDate: string;
  closeTime: string;
  capacity: string;
  description: string;
  imageUrl: string;
}

export const emptyDraft = (audience: string): EventDraft => ({
  title: '', category: '', audience, date: '', time: '', endDate: '', endTime: '', allDay: false, online: false, city: '', area: '', venue: '',
  host: '', paid: false, feeUnknown: false, priceMin: '', priceMax: '', websiteUrl: '', registrationUrl: '', closeDate: '', closeTime: '', capacity: '', description: '', imageUrl: '',
});

/** What a last day without a time means. */
const LAST_MINUTE = '23:59';

export type DraftError =
  | 'needTitle' | 'longTitle' | 'needType' | 'needDate' | 'needTime' | 'past' | 'endBefore' | 'tooLong' | 'needCity' | 'badLink' | 'badPrice' | 'priceOrder' | 'badPlaces' | 'longText' | 'closeLate';
export type DraftErrors = Partial<Record<keyof EventDraft, DraftError>>;

/** Bangla numerals are welcome in every number field. */
const digits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s৳]/g, '');
const whole = (s: string): number | null => (/^\d{1,7}$/.test(digits(s)) ? Number(digits(s)) : null);

/** Adds the https:// that people leave out. */
export function fixLink(raw: string): string | null {
  const text = raw.trim();
  if (!text) return '';
  const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return URL.canParse(link) && new URL(link).hostname.includes('.') && link.length <= 2000 ? new URL(link).href : null;
}

export function draftTimes(d: EventDraft): { start: string; end: string } | null {
  const start = fromInputs(d.date, d.allDay ? '00:00' : d.time);
  if (!start) return null;
  if (d.allDay) {
    const lastDay = fromInputs(d.endDate || d.date, '00:00');
    return lastDay ? { start, end: new Date(Date.parse(lastDay) + DAY - 60_000).toISOString() } : null;
  }
  // Without an end, two hours is a fair guess for how long the page should say it is on.
  if (!d.endTime) return { start, end: new Date(Date.parse(start) + 2 * 60 * 60_000).toISOString() };
  const end = fromInputs(d.endDate || d.date, d.endTime);
  if (!end) return null;
  // "8 PM to 1 AM" ends the next day.
  return { start, end: !d.endDate && end <= start ? new Date(Date.parse(end) + DAY).toISOString() : end };
}

/** When registration closes, or null when it was left empty or makes no sense. */
export function draftClosing(d: EventDraft): string | null {
  const at = fromInputs(d.closeDate, d.closeTime || LAST_MINUTE);
  const end = !d.closeTime && at ? draftTimes(d)?.end : undefined;
  // "On the day itself" ends with the event, not at midnight after it.
  return at && end && end < at && toInputs(end).date === d.closeDate ? end : at;
}

/** Runs in the form as people go along, and again on the server before anything is saved. `editing` allows a date that has begun. */
export function checkDraft(d: EventDraft, now: number, editing = false): DraftErrors {
  const e: DraftErrors = {};
  if (!d.title.trim()) e.title = 'needTitle';
  else if (d.title.trim().length > 200) e.title = 'longTitle';
  if (!d.category) e.category = 'needType';

  const times = draftTimes(d);
  if (!fromInputs(d.date, '00:00')) e.date = 'needDate';
  else if (!d.allDay && !fromInputs(d.date, d.time)) e.time = 'needTime';
  else if (times) {
    if (times.end < times.start) e[d.allDay || (d.endDate && d.endDate < d.date) ? 'endDate' : 'endTime'] = 'endBefore';
    else if (Date.parse(times.end) - Date.parse(times.start) > 62 * DAY) e.endDate = 'tooLong';
    else if (!editing && Date.parse(times.end) <= now) e.date = 'past';
  } else e.endDate = 'needDate';

  if (!d.online && !d.city) e.city = 'needCity';
  for (const k of ['websiteUrl', 'registrationUrl'] as const) if (fixLink(d[k]) === null) e[k] = 'badLink';
  if (d.closeDate || d.closeTime) {
    const closes = draftClosing(d);
    if (!closes) e.closeDate = 'needDate';
    else if (times && closes > times.end) e.closeDate = 'closeLate';
  }
  if (d.paid) {
    const min = whole(d.priceMin);
    const max = d.priceMax.trim() ? whole(d.priceMax) : min;
    if (min === null || min === 0) e.priceMin = 'badPrice';
    else if (max === null) e.priceMax = 'badPrice';
    else if (max < min) e.priceMax = 'priceOrder';
  }
  if (d.capacity.trim() && !(whole(d.capacity) ?? 0)) e.capacity = 'badPlaces';
  if (d.description.length > 10_000) e.description = 'longText';
  if (d.host.trim().length > 120) e.host = 'longText';
  if (d.area.trim().length > 80) e.area = 'longText';
  if (d.venue.trim().length > 160) e.venue = 'longText';
  return e;
}

/** The columns of `events`. Only for a draft that passed the check. */
export function draftRow(d: EventDraft) {
  const { start, end } = draftTimes(d)!;
  const min = d.paid ? whole(d.priceMin)! : 0;
  const max = d.paid && d.priceMax.trim() ? whole(d.priceMax)! : min;
  const text = (s: string) => s.trim() || null;
  return {
    title: d.title.trim().replace(/\s+/g, ' '),
    description: d.description.replace(/\r\n/g, '\n').trim(),
    start_time_utc: start,
    end_time_utc: end,
    all_day: d.allDay,
    format: d.online ? 'virtual' : 'in_person',
    // Empty prices mean that the fee is not known. The pages say so instead of "Free".
    pricing: d.feeUnknown || min > 0 ? 'paid' : 'free',
    price_min_cents: d.feeUnknown ? null : min * 100,
    price_max_cents: d.feeUnknown ? null : max * 100,
    city: d.online ? null : d.city || null,
    area: d.online ? null : text(d.area),
    venue: d.online ? null : text(d.venue),
    host_name: text(d.host),
    website_url: fixLink(d.websiteUrl) || null,
    registration_url: fixLink(d.registrationUrl) || null,
    register_by: draftClosing(d),
    capacity: d.capacity.trim() ? whole(d.capacity) : null,
    banner_image_url: d.imageUrl || null,
  };
}

export function draftFromEvent(event: EventView, audience: string): EventDraft {
  const start = toInputs(event.startsAt);
  const end = toInputs(event.endsAt);
  const closes = event.registerBy ? toInputs(event.registerBy) : { date: '', time: '' };
  return {
    ...emptyDraft(audience),
    title: event.title, category: event.category,
    date: start.date, time: event.allDay ? '' : start.time,
    endDate: end.date === start.date ? '' : end.date, endTime: event.allDay ? '' : end.time,
    allDay: event.allDay, online: event.online, city: event.city ?? '', area: event.area ?? '', venue: event.venue ?? '',
    host: event.host?.name ?? '', paid: event.priceMin > 0, feeUnknown: event.feeUnknown ?? false, priceMin: event.priceMin ? String(event.priceMin) : '', priceMax: event.priceMax > event.priceMin ? String(event.priceMax) : '',
    websiteUrl: event.websiteUrl ?? '', registrationUrl: event.registrationUrl ?? '', closeDate: closes.date, closeTime: closes.time === LAST_MINUTE ? '' : closes.time, capacity: event.capacity ? String(event.capacity) : '',
    description: event.description, imageUrl: event.imageUrl ?? '',
  };
}

const CITY_NAMES: [CityKey, RegExp][] = [
  ['dhaka', /dhaka|ঢাকা/i], ['chattogram', /chattogram|chittagong|চট্টগ্রাম/i], ['rajshahi', /rajshahi|রাজশাহী/i], ['khulna', /khulna|খুলনা/i],
  ['sylhet', /sylhet|সিলেট/i], ['barishal', /baris(?:h)?al|বরিশাল/i], ['rangpur', /rangpur|রংপুর/i], ['mymensingh', /mymensingh|ময়মনসিংহ/i],
].map(([city, rx]) => [city as CityKey, new RegExp((rx as RegExp).source.normalize('NFC'), 'i')]);

const TYPES: [PublicCategory, RegExp][] = [
  ['hackathons', /hackathon|\bhack\b|\bctf\b|coding (?:contest|competition)|programming contest|code ?sprint|datathon|game jam|হ্যাকাথন|প্রোগ্রামিং প্রতিযোগিতা/i],
  ['workshops', /workshop|boot ?camp|training|hands[- ]on|masterclass|ওয়ার্কশপ|কর্মশালা|প্রশিক্ষণ/i],
  ['conferences', /conference|summit|seminar|symposium|colloquium|\btalk\b|webinar|কনফারেন্স|সেমিনার|সম্মেলন/i],
  ['fests', /\bfest\b|festival|carnival|concert|cultural|olympiad|ফেস্ট|উৎসব|মেলা|কনসার্ট/i],
  ['meetups', /meet ?up|networking|study group|get[- ]together|মিটআপ|আড্ডা/i],
];

/** Turns what the reader found into the start of a form. Anything unsure stays empty, for the person to fill in. */
export function draftFromFound(found: Found): Partial<EventDraft> {
  const out: Partial<EventDraft> = {};
  if (found.title) out.title = found.title;
  const type = TYPES.find(([, rx]) => rx.test(found.title ?? '')) ?? TYPES.find(([, rx]) => rx.test((found.note ?? '').slice(0, 400)));
  if (type) out.category = type[0];
  if (found.date) out.date = found.date;
  if (found.time) out.time = found.time;
  if (found.endsAt) {
    const end = toInputs(found.endsAt);
    out.endTime = end.time;
    if (end.date !== found.date) out.endDate = end.date;
  }
  if (found.online) out.online = true;
  else if (found.place) {
    out.venue = found.place.slice(0, 160);
    const place = found.place.normalize('NFC');
    const area = CITIES.flatMap((city) => AREAS[city].map((a) => ({ city, ...a }))).find((a) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${a.en}|${a.bn.normalize('NFC')})(?![\\p{L}\\p{M}])`, 'iu').test(place));
    const city = CITY_NAMES.find(([, rx]) => rx.test(place))?.[0] ?? area?.city;
    if (city) out.city = city;
    if (area && area.city === city) out.area = area.en;
    // "Main hall, KUET, Khulna" next to a city field that says Khulna needs no second Khulna.
    const said = [out.area, area?.bn, city, 'Bangladesh', 'বাংলাদেশ'].flatMap((s) => (s ? [s.normalize('NFC').toLowerCase()] : []));
    const parts = found.place.split(/\s*,\s*/);
    while (parts.length > 1) {
      const last = parts.at(-1)!.normalize('NFC').replace(/[\s-]*\d{4}$/, '').toLowerCase();
      if (!said.includes(last) && !CITY_NAMES.some(([c, rx]) => c === city && rx.test(last) && last.length < 14)) break;
      parts.pop();
    }
    out.venue = parts.join(', ').slice(0, 160);
  }
  if (found.host) out.host = found.host;
  if (found.price) {
    out.paid = found.price.min > 0 || found.price.max > 0;
    out.feeUnknown = false;
    if (out.paid) {
      const low = found.price.min || found.price.max;
      out.priceMin = String(low);
      if (found.price.max > low) out.priceMax = String(found.price.max);
    }
  }
  if (found.note) out.description = found.note;
  if (found.url) out.websiteUrl = found.url;
  if (found.registerUrl) out.registrationUrl = found.registerUrl;
  if (found.registerBy) {
    const closes = toInputs(found.registerBy);
    out.closeDate = closes.date;
    out.closeTime = closes.time === LAST_MINUTE ? '' : closes.time;
  }
  return out;
}

/** The Latin letters and numbers of a name, as part of an address. */
export const slugWords = (title: string): string =>
  title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

/** `kuet-bitfest-2027-x7k2`. A Bangla title has no Latin letters, so it gets its type instead. */
export function makeSlug(title: string, category: string, random: string): string {
  const words = slugWords(title);
  return `${words.length >= 3 ? words : category.replace(/s$/, '')}-${random}`;
}

export const isCategory = (v: string): v is PublicCategory => (PUBLIC_CATEGORIES as readonly string[]).includes(v);
