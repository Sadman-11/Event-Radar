import type { MetadataRoute } from 'next';
import { addedCities } from '@/lib/events/cities';
import { landingPath, PLACES, worthIndexing, type Landing } from '@/lib/events/places';
import { publicEvents } from '@/lib/events/source';
import { PUBLIC_CATEGORIES } from '@/lib/events/types';
import { languages } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

/** Made when asked for, so an event is in it within a minute of being published. */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const events = (await publicEvents(now)).filter((e) => !e.id.startsWith('sample-') && !e.cancelled && new Date(e.endsAt) >= now);
  const places = [...PLACES, ...(await addedCities()).map((c) => c.slug)];
  const landings = places.flatMap((place): Landing[] => [{ place }, ...PUBLIC_CATEGORIES.map((category) => ({ place, category }))]).filter((l) => worthIndexing(l, events, now));
  const paths: [path: string, often: 'daily' | 'monthly'][] = [
    ['/', 'daily'], ['/team', 'monthly'], ['/create', 'monthly'], ['/calendar', 'daily'], ['/about', 'monthly'], ['/guide', 'monthly'], ['/terms', 'monthly'], ['/privacy', 'monthly'],
    ...landings.map((l): [string, 'daily'] => [landingPath(l), 'daily']),
    ...events.map((e): [string, 'daily'] => [`/e/${e.slug}`, 'daily']),
  ];
  // Hosts with a public event coming up. A suspended host has no address here.
  const hosts = [...new Set(events.flatMap((e) => (e.host?.slug ? [e.host.slug] : [])))];
  paths.push(...hosts.map((slug): [string, 'daily'] => [`/h/${slug}`, 'daily']));
  const full = (path: string) => siteUrl() + path;
  return paths.flatMap(([path, changeFrequency]) => {
    const both = Object.fromEntries(Object.entries(languages(path)).map(([lang, p]) => [lang, full(p)]));
    return [languages(path).en, languages(path).bn].map((p) => ({ url: full(p), changeFrequency, alternates: { languages: both } }));
  });
}
