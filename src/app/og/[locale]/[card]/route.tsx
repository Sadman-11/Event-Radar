import { getMessages, isLocale, type Locale } from '@/i18n';
import { about } from '@/i18n/pages';
import { addedCities } from '@/lib/events/cities';
import { landingText } from '@/lib/events/places';
import { formatNumber } from '@/lib/format';
import { shareCard, type ShareCard } from '@/lib/share-cards';
import { shareImage, type ShareImageProps } from '@/lib/share-image';

/** Nothing on these cards changes with time, so each one is drawn on the first visit and then kept. */
export const dynamic = 'force-static';
export const generateStaticParams = () => [];

/** How far ahead the page looks, in the style of the date pill. Social sites keep a picture for weeks, so there is no date. */
const days = (count: number, locale: Locale) => ({ day: formatNumber(count, locale), month: locale === 'bn' ? 'দিন' : 'DAYS' });

function content(card: ShareCard, locale: Locale): Omit<ShareImageProps, 'locale'> {
  const t = getMessages(locale);
  switch (card) {
    case 'home':
      return { title: t.footer.line.replace(/[.।]$/, ''), category: 'brand', pill: days(7, locale), tiles: true };
    case 'about':
      return { title: about[locale].title, category: 'brand', body: about[locale].lead };
    case 'team':
      return { title: t.team.outTitle, category: 'brand', pill: days(30, locale) };
    case 'join':
      return { title: t.seo.invited, category: 'brand' };
    default:
      return { title: landingText(card, locale).title, category: card.category ?? 'brand', pill: days(30, locale), tiles: !card.category };
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; card: string }> }) {
  const { locale, card: file } = await params;
  const name = file.endsWith('.png') ? file.slice(0, -4) : null;
  // The database is only asked for a name the site does not know by itself.
  const card = name === null ? null : (shareCard(name) ?? shareCard(name, await addedCities()));
  if (!card || !isLocale(locale)) return new Response('Not found', { status: 404 });
  const image = await shareImage({ locale, ...content(card, locale) });
  // Read to the end first: a picture that fails halfway must be an error, not an empty file that is kept.
  return new Response(await image.arrayBuffer(), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=31536000' } });
}
