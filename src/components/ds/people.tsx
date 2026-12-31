import type { Locale, Messages } from '@/i18n';
import { fill } from '@/i18n/config';
import type { Teammate } from '@/lib/events/types';
import { formatList, formatNumber } from '@/lib/format';

/** One whole letter. In Bangla that can be a consonant with its vowel sign. */
function initial(name: string): string {
  const [first] = new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(name.trim());
  return first?.segment.toLocaleUpperCase() ?? '';
}

export function personName(person: Teammate, t: Messages['team']): string {
  return person.me ? t.you : person.name || t.unnamed;
}

const isBangla = (s: string) => /[\u0980-\u09FF]/.test(s);

export function Initial({ name, onCard }: { name: string; onCard?: boolean }) {
  return (
    <span aria-hidden lang={isBangla(name) ? 'bn' : undefined} className={`grid size-8 flex-none place-content-center rounded-full text-[14px] leading-none font-bold ${onCard ? 'bg-coal text-white' : 'bg-ink text-on-ink'}`}>
      {initial(name)}
    </span>
  );
}

interface PeopleProps {
  people: Teammate[];
  t: Messages['team'];
  locale: Locale;
}

/** Initials only, for cards and short rows. Screen readers get the names. */
export function PeopleDots({ people, t, locale, onCard }: PeopleProps & { /** On a coloured card, which keeps its colours in the dark theme. */ onCard?: boolean }) {
  if (people.length === 0) return null;
  const shown = people.length > 4 ? people.slice(0, 3) : people;
  const rest = people.length - shown.length;
  return (
    <p className="flex items-center gap-1">
      <span className="sr-only">{fill(t.going, { names: formatList(people.map((p) => personName(p, t)), locale) })}</span>
      {shown.map((p) => <Initial key={p.id} name={personName(p, t)} onCard={onCard} />)}
      {rest > 0 && <span aria-hidden className="pl-1 text-[14px] font-bold">{fill(t.more, { count: formatNumber(rest, locale) })}</span>}
    </p>
  );
}

/** Initials with names, where who is going is the point. */
export function PeopleNames({ people, t }: Omit<PeopleProps, 'locale'>) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2">
      {people.map((p) => {
        const name = personName(p, t);
        return (
          <li key={p.id} className="flex min-w-0 items-center gap-2 font-semibold">
            <Initial name={name} />
            <span lang={isBangla(name) ? 'bn' : undefined} className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          </li>
        );
      })}
    </ul>
  );
}
