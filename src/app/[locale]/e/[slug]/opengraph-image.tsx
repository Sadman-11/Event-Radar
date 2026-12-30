import { placeText } from '@/components/ds/event-card';
import { getMessages, type Locale } from '@/i18n';
import { getEvent } from '@/lib/events/query';
import { formatDay, formatTime, pillParts } from '@/lib/format';
import { SHARE_SIZE, shareImage } from '@/lib/share-image';

export const size = SHARE_SIZE;
export const contentType = 'image/png';
export const alt = 'Event poster';

export default async function Image({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { slug } = await params;
  const event = await getEvent(slug, new Date());
  if (!event) return new Response('Not found', { status: 404 });
  // Dates stay in English here: a shared link is one picture for everyone.
  const start = new Date(event.startsAt);
  const t = getMessages('en');
  return shareImage({
    title: event.title,
    titleLang: event.titleLang,
    category: event.category,
    ...pillParts(start, 'en'),
    lines: [`${formatDay(start, 'en')}, ${event.allDay ? 'all day' : formatTime(start, 'en')}`, placeText(event, t)],
  });
}
