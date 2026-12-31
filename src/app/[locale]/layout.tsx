import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { getMessages, isLocale, LOCALES } from '@/i18n';
import { SITE_NAME } from '@/lib/seo';
import { siteUrl } from '@/lib/site';
import { fontVariables } from '../fonts';
import '../globals.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { GOOGLE_SITE_VERIFICATION: google, BING_SITE_VERIFICATION: bing } = process.env;
  return {
    metadataBase: new URL(siteUrl()),
    applicationName: SITE_NAME,
    title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
    description: getMessages(isLocale(locale) ? locale : 'en').seo.homeBody,
    // Search results may show the large picture and as much text as fits.
    robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    formatDetection: { telephone: false },
    // Codes from Google Search Console and Bing Webmaster Tools, which prove the site is ours.
    verification: { ...(google ? { google } : {}), ...(bing ? { other: { 'msvalidate.01': bing } } : {}) },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [{ color: '#e8f2fe' }],
};

/** Runs before the first paint, so a saved dark theme never flashes light. */
const themeScript = `try{if(localStorage.getItem('er_theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;

export default async function SiteLayout({ children, params }: { children: React.ReactNode } & Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} data-theme="light" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="er min-h-dvh">{children}</body>
    </html>
  );
}
