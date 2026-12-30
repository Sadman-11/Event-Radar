/** The five public kinds, plus one neutral fallback. Colours for each live in tokens.css. */
export const CATEGORIES = ['hackathon', 'meetup', 'conference', 'workshop', 'fest'] as const;
export type Category = (typeof CATEGORIES)[number] | 'other';

const PATTERNS: readonly [RegExp, Category][] = [
  [/hack|\bctf\b|capture the flag|ideathon|datathon|contest|code.?sprint/, 'hackathon'],
  [/meet.?up|community|networking/, 'meetup'],
  [/conf|summit|symposium/, 'conference'],
  [/workshop|training|bootcamp|webinar|seminar/, 'workshop'],
  [/fest|cultur|campus|concert/, 'fest'],
];

export function toCategory(value: unknown): Category {
  if (typeof value !== 'string') return 'other';
  const text = value.toLowerCase();
  return PATTERNS.find(([pattern]) => pattern.test(text))?.[1] ?? 'other';
}

export function isCategory(value: unknown): value is Category {
  return value === 'other' || (CATEGORIES as readonly unknown[]).includes(value);
}
