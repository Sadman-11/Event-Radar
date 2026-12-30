import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, LOCALES } from '@/i18n';
import { siteUrl } from '@/lib/site';
import { fontVariables } from '../fonts';
import '../globals.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'Event Radar', template: '%s | Event Radar' },
  description: 'Find events near you in Bangladesh, say you are going, and get reminded in time.',
  openGraph: { siteName: 'Event Radar', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [{ color: '#e8f2fe' }],
};

/** Runs before the first paint, so a saved dark theme never flashes light. */
const themeScript = `try{if(localStorage.getItem('er_theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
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
