import { createContext, useContext } from 'react';
import type { PublicEvent } from '../../data/events';
import type { Locale } from '../../types';
import { bn } from './bn';
import { en, type Messages } from './en';
import { createFormat, type Format } from './format';

export interface Language {
  locale: Locale;
  t: Messages;
  f: Format;
}

const languages: Record<Locale, Language> = {
  en: { locale: 'en', t: en, f: createFormat('en', en) },
  bn: { locale: 'bn', t: bn, f: createFormat('bn', bn) },
};

export const languageFor = (locale: Locale) => languages[locale];
export const LanguageContext = createContext<Language>(languages.en);
export const useLanguage = () => useContext(LanguageContext);

export function priceText(price: NonNullable<PublicEvent['price']>, { t, f }: Language): string {
  if (price.free) return t.discover.free;
  const amount = f.money(price.amount, price.currency);
  return price.more ? t.discover.from(amount) : amount;
}

export const isBangla = (value: string) => /[\u0980-\u09ff]/.test(value);
