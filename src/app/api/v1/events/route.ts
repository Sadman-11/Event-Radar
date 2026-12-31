import { siteUrl } from '@/lib/site';
import { publicEvents } from '@/lib/events/source';
import { cityName, type EventView } from '@/lib/events/types';
import { en } from '@/i18n/en';

/** Public events for the Android app. The field names are the ones the app already reads. */
const toJson = (e: EventView) => ({
  id: e.id,
  slug: e.slug,
  title: e.title,
  description: e.description,
  start_time_utc: e.startsAt,
  end_time_utc: e.endsAt,
  format: e.online ? 'virtual' : 'in_person',
  // Null when the fee is not known yet.
  is_free: e.feeUnknown ? null : e.priceMin === 0 && e.priceMax === 0,
  price_min_cents: e.feeUnknown ? null : e.priceMin * 100,
  price_max_cents: e.feeUnknown ? null : e.priceMax * 100,
  currency: 'BDT',
  status: e.cancelled ? 'cancelled' : 'published',
  website_url: `${siteUrl()}/e/${e.slug}`,
  registration_url: e.registrationUrl,
  // Null when nobody has said when it closes.
  register_by: e.registerBy,
  category: { slug: e.category, name: en.category[e.category] },
  location: e.online ? null : { venue_name: e.venue ?? e.area, city: e.city ? cityName(e.city, en.cities, e.cityName, 'en') : null },
  organizer: e.host ? { name: e.host.name } : null,
});

const headers = { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300', 'Access-Control-Allow-Origin': '*' };

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const limit = Math.min(Math.max(Math.trunc(Number(q.get('limit') ?? 30)) || 30, 1), 100);
  try {
    const events = await publicEvents(new Date());
    // The cursor is the last event of the page before. If it is gone, start again rather than end early.
    const start = events.findIndex((e) => e.id === q.get('cursor')) + 1;
    const page = events.slice(start, start + limit);
    const more = start + limit < events.length;
    return Response.json({ data: page.map(toJson), pagination: { has_more: more, next_cursor: more ? page.at(-1)?.id : null } }, { headers });
  } catch (error) {
    console.error('events api', error);
    return Response.json({ error: { code: 'UNAVAILABLE', message: 'Events could not be loaded.' } }, { status: 503 });
  }
}
