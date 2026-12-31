import 'server-only';
import { cache } from 'react';
import { getMessages, type Locale } from '@/i18n';
import { publicClient } from '@/lib/supabase/server';
import { CITIES, type City } from './types';

/** The cities moderators added, shared for a minute like the events. None without a database, so the built-in ones always work. */
export const addedCities = cache(async (): Promise<City[]> => {
  const answer = await publicClient()?.from('cities').select('slug,name_en,name_bn').order('name_en').limit(200);
  if (!answer || answer.error) return [];
  return (answer.data as { slug: string; name_en: string; name_bn: string }[]).map((c) => ({ slug: c.slug, en: c.name_en, bn: c.name_bn }));
});

/** Every city: the built-in ones first, then the added ones. */
export async function cityList(): Promise<City[]> {
  const en = getMessages('en').cities;
  const bn = getMessages('bn').cities;
  return [...CITIES.map((slug) => ({ slug, en: en[slug]!, bn: bn[slug]! })), ...(await addedCities())];
}

/** Slug to name in one language, for a menu. */
export const cityLabels = async (locale: Locale): Promise<Record<string, string>> => Object.fromEntries((await cityList()).map((c) => [c.slug, c[locale]]));
