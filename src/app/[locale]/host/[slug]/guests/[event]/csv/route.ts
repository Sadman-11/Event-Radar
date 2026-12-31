import { isLocale } from '@/i18n';
import { hostText } from '@/i18n/host';
import { getEvent } from '@/lib/events/query';
import { guestCsv } from '@/lib/hosts';
import { guestList, myHosts } from '@/lib/hosts-data';

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; slug: string; event: string }> }) {
  const { locale, slug, event: eventSlug } = await params;
  const no = () => new Response('Not found', { status: 404 });
  if (!isLocale(locale) || !(await myHosts()).some((h) => h.slug === slug && !h.suspended)) return no();
  const event = await getEvent(eventSlug, new Date());
  if (!event || event.host?.slug !== slug) return no();
  const t = hostText[locale];
  return new Response(guestCsv([t.csvName, t.csvWhen], t.unnamed, await guestList(event.id)), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${event.slug}-guests.csv"`, 'Cache-Control': 'private, no-store' },
  });
}
