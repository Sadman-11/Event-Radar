import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

/** Event pages join this list in Phase 4, once they come from the database. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...['/', '/bn'].map((path) => ({ url: siteUrl() + path, changeFrequency: 'daily' as const })),
    ...['/about', '/terms', '/bn/about', '/bn/terms'].map((path) => ({ url: siteUrl() + path })),
  ];
}
