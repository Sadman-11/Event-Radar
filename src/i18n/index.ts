import type { Locale } from './config';
import { bn } from './bn';
import { en, type Messages } from './en';

export * from './config';
export type { Messages };

export function getMessages(locale: Locale): Messages {
  return locale === 'bn' ? bn : en;
}

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');
}
