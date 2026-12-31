import Link from 'next/link';
import { chipClass } from '@/components/ds/button';
import { getMessages, href, type Locale } from '@/i18n';
import { landingPath, type Landing } from '@/lib/events/places';
import { cityLabels } from '@/lib/events/cities';
import { PUBLIC_CATEGORIES, type CityKey } from '@/lib/events/types';
import { formatNumber } from '@/lib/format';

/** Links to one place's lists, by type of event. */
export function TypeLinks({ locale, place, current }: { locale: Locale; place: Landing['place']; current?: Landing['category'] }) {
  const t = getMessages(locale);
  return (
    <ul className="flex flex-wrap gap-2 md:gap-2.5">
      {[undefined, ...PUBLIC_CATEGORIES].filter((c) => c !== current || (current === undefined && c !== undefined)).map((category) => (
        <li key={category ?? 'all'}>
          <Link href={href(locale, landingPath({ place, category }))} className={chipClass(false)}>{category ? t.categories[category] : t.categories.all}</Link>
        </li>
      ))}
    </ul>
  );
}

/** Links to the same list in other cities, with how much is on there when that is known. */
export async function CityLinks({ locale, category, except, counts = {} }: { locale: Locale; category?: Landing['category']; except?: Landing['place']; counts?: Partial<Record<CityKey, number>> }) {
  const t = getMessages(locale);
  const cities = await cityLabels(locale);
  const places: Landing['place'][] = [...Object.keys(cities), 'bangladesh'];
  return (
    <ul className="flex flex-wrap gap-2 md:gap-3">
      {places.filter((p) => p !== except).map((place) => {
        const count = place === 'bangladesh' ? 0 : (counts[place] ?? 0);
        return (
          <li key={place}>
            <Link href={href(locale, landingPath({ place, category }))} className="flex min-h-12 items-center gap-3 rounded-full bg-paper px-5 py-2.5 transition-transform duration-150 active:scale-[0.98] md:min-h-16 md:px-6 md:py-4">
              <span className="font-display text-[20px] leading-none font-extrabold tracking-[-0.03em] md:text-[22px] lang-bn:leading-[1.3]">{place === 'bangladesh' ? t.filters.allCities : cities[place]}</span>
              {count > 0 && <span className="text-muted">{count === 1 ? t.event.countOne : t.event.countMany.replace('{count}', formatNumber(count, locale))}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
