import { getMessages, href, isLocale } from '@/i18n';
import { eventIcs } from '@/lib/calendar/links';
import { getEvent } from '@/lib/events/query';
import { cityName } from '@/lib/events/types';
import { siteUrl } from '@/lib/site';

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const now = new Date();
  const event = isLocale(locale) ? await getEvent(slug, now) : null;
  if (!event || !isLocale(locale)) return new Response('Not found', { status: 404 });
  const city = event.city ? cityName(event.city, getMessages(locale).cities, event.cityName, locale) : null;
  return new Response(eventIcs(event, siteUrl() + href(locale, `/e/${slug}`), city, now), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${event.slug}.ics"` },
  });
}
