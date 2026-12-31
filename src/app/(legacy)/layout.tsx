import type { Metadata } from 'next';
import '../globals.css';

/** The old admin and submit pages, untouched until Phases 4 and 6 replace them. */
export const metadata: Metadata = { title: 'Event Radar (old pages)', robots: { index: false } };

export default function LegacyLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" data-theme="dark" suppressHydrationWarning>
      <body className="legacy min-h-screen bg-canvas text-text-primary antialiased">{children}</body>
    </html>
  );
}
