import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://eventradar.dev'),
  title: {
    default: 'EventRadar — Tech Events, University Exams & Hackathons in Dhaka, Bangladesh',
    template: '%s | EventRadar',
  },
  description:
    'Real-time aggregator for Bangladesh tech conferences, university exams, quizzes, midterms, hackathons, and developer meetups in Dhaka. Fast, keyboard-first, and zero clutter.',
  keywords: [
    'EventRadar',
    'Dhaka Tech Events',
    'Bangladesh Tech Conferences',
    'University Exams Dhaka',
    'BUET CSE Fest',
    'NSU CyberNauts',
    'DevFest Dhaka',
    'PyCon Bangladesh',
    'Dhaka JS',
    'Midterm Exam Schedule Dhaka',
    'Class Test Quiz Dates',
    'Hackathons Bangladesh',
    'BRACU Tech Fest',
    'AIUB CS Fest',
  ],
  authors: [{ name: 'EventRadar Community', url: 'https://eventradar.dev' }],
  creator: 'EventRadar',
  publisher: 'EventRadar',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_BD',
    url: 'https://eventradar.dev',
    title: 'EventRadar — Tech Events, University Exams & Hackathons in Dhaka',
    description:
      'Real-time tracker for tech conferences, university exams, quizzes, hackathons, and developer meetups in Dhaka, Bangladesh.',
    siteName: 'EventRadar',
    images: [
      {
        url: '/brand/og-image.png',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'EventRadar — Tech Events, University Exams & Hackathons in Dhaka',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EventRadar — Tech Events & University Exams in Dhaka',
    description:
      'Real-time tracker for tech conferences, university exams, quizzes, hackathons, and developer meetups in Dhaka, Bangladesh.',
    images: ['/brand/og-image.png'],
    creator: '@eventradar',
  },
  icons: {
    icon: '/brand/logo_dark.png',
    apple: '/brand/logo_dark.png',
  },
  alternates: {
    canonical: 'https://eventradar.dev',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'EventRadar',
    alternateName: 'Event Radar Dhaka',
    url: 'https://eventradar.dev',
    description:
      'Real-time aggregator for Bangladesh tech conferences, university exams, quizzes, midterms, hackathons, and developer meetups in Dhaka.',
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://eventradar.dev/?q={search_term_string}',
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const savedTheme = localStorage.getItem('eventradar_theme');
                if (savedTheme === 'light' || (!savedTheme && window.matchMedia('(prefers-color-scheme: light)').matches)) {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.classList.add('light');
                } else {
                  document.documentElement.classList.remove('light');
                  document.documentElement.classList.add('dark');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-canvas text-text-primary antialiased selection:bg-blue-600 selection:text-white transition-colors duration-150">
        {children}
      </body>
    </html>
  );
}
