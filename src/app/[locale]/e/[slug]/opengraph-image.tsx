import { placeText } from '@/components/ds/event-card';
import { getMessages, type Locale } from '@/i18n';
import { getEvent } from '@/lib/events/query';
import { formatDay, formatTime, pillParts } from '@/lib/format';
import { shorten } from '@/lib/seo';
import { SHARE_SIZE, shareImage } from '@/lib/share-image';

export const size = SHARE_SIZE;
export const contentType = 'image/png';
export const alt = 'Event poster';

export default async function Image({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const event = await getEvent(slug, new Date());
  if (!event) return new Response('Not found', { status: 404 });
  const start = new Date(event.startsAt);
  const t = getMessages(locale);
  const time = event.allDay ? t.event.allDay.toLowerCase() : formatTime(start, locale);
  return shareImage({
    // The title stays as the host wrote it.
    title: event.title,
    category: event.category,
    locale,
    pill: pillParts(start, locale),
    tag: t.category[event.category],
    body: `${formatDay(start, locale)}, ${time}\n${shorten(placeText(event, t, locale), 40)}`,
  });
}
