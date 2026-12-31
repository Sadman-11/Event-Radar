import type { Metadata } from 'next';
import { href, type Locale } from '@/i18n';

export const SITE_NAME = 'Event Radar';
const OG_LOCALE: Record<Locale, string> = { en: 'en_US', bn: 'bn_BD' };

/** Social sites keep a picture for weeks. Raise this when the cards change, so they fetch the new ones. */
const CARD_VERSION = 1;
export const cardUrl = (locale: Locale, card: string) => `/og/${locale}/${card}.png?v=${CARD_VERSION}`;

/** The same page in both languages. English is the one for everybody else. */
export const languages = (path: string) => ({ en: href('en', path), bn: href('bn', path), 'x-default': href('en', path) });

interface PageMeta {
  locale: Locale;
  /** Without a language prefix. */
  path: string;
  title: string;
  description: string;
  /** A picture from /og. Leave it out for pages with an opengraph-image file of their own. */
  card?: string;
  index?: boolean;
  /** The title already names the site. */
  absolute?: boolean;
}

/** Everything search engines and social sites read about a page. */
export function pageMeta({ locale, path, title, description, card, index = true, absolute = false }: PageMeta): Metadata {
  const images = card ? { images: [{ url: cardUrl(locale, card), width: 1200, height: 630, alt: title }] } : {};
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: href(locale, path), languages: languages(path) },
    openGraph: {
      type: 'website', siteName: SITE_NAME, locale: OG_LOCALE[locale], alternateLocale: OG_LOCALE[locale === 'en' ? 'bn' : 'en'],
      url: href(locale, path), title, description, ...images,
    },
    twitter: { card: 'summary_large_image', title, description, ...images },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Cuts at a word, for descriptions made from what a host wrote. */
export function shorten(text: string, max = 155): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2)).replace(/[,.;:]$/, '')}…`;
}
