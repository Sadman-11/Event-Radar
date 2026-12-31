/** Checks a private date somebody typed. Apart from date-rules.ts, so that the form in the browser does not carry zod. */
import { z } from 'zod';
import { fromInputs } from '@shared/time';
import { DEFAULT_OFFSETS, isDay, PRIVATE_KINDS, type PrivateDate } from './date-rules';
import { dayKey } from './format';

export const LIMITS = { title: 200, place: 160, note: 4000 } as const;
export type DateField = 'title' | 'date' | 'time' | 'end' | 'place' | 'note';
/** Keys into the texts, so every mistake exists in both languages. */
export type DateMistake = 'needTitle' | 'needDate' | 'needTime' | 'past' | 'badEnd' | 'tooLong';
export type DateErrors = Partial<Record<DateField, DateMistake>>;

const mistake = (message: DateMistake) => ({ message });
const optional = (max: number) => z.string().max(max, mistake('tooLong')).transform((s) => s || null);

const schema = z.object({
  kind: z.enum(PRIVATE_KINDS).catch('personal'),
  title: z.string().min(1, mistake('needTitle')).max(LIMITS.title, mistake('tooLong')),
  date: z.string().refine(isDay, mistake('needDate')),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d/, mistake('needTime')),
  place: optional(LIMITS.place),
  note: optional(LIMITS.note),
  offsets: z.array(z.number().int().min(0).max(40_320)).max(10).catch(DEFAULT_OFFSETS),
});

export type DateValues = Omit<PrivateDate, 'id'>;

/**
 * Checks what somebody typed. `was` is the start before an edit: an old date may still get a new
 * note, so only a new time has to be ahead of us.
 */
export function readDateForm(form: FormData, now: Date): { ok: true; values: DateValues } | { ok: false; errors: DateErrors } {
  const text = (key: string) => String(form.get(key) ?? '').replace(/\r\n/g, '\n').trim();
  const parsed = schema.safeParse({
    kind: text('kind'),
    title: text('title').replace(/\s+/g, ' '),
    date: text('date'),
    time: text('time'),
    place: text('place'),
    note: text('note'),
    offsets: [...new Set(form.getAll('offsets').map(Number))],
  });
  const errors: DateErrors = {};
  for (const issue of parsed.success ? [] : parsed.error.issues) errors[issue.path[0] as DateField] ??= issue.message as DateMistake;

  const startsAt = errors.date || errors.time ? null : fromInputs(text('date'), text('time'));
  if (startsAt && startsAt.slice(0, 16) !== text('was').slice(0, 16) && Date.parse(startsAt) <= now.getTime()) errors[text('date') < dayKey(now) ? 'date' : 'time'] = 'past';

  // Something due has no end. With only a day it ends that night, and with only a time it ends on the same day.
  const hasEnd = text('kind') !== 'assignment' && Boolean(text('endDate') || text('endTime'));
  const endsAt = hasEnd ? fromInputs(text('endDate') || text('date'), text('endTime') || '23:59') : null;
  if (startsAt && hasEnd && (!endsAt || endsAt <= startsAt)) errors.end = 'badEnd';

  if (!parsed.success || !startsAt || Object.keys(errors).length > 0) return { ok: false, errors };
  const { kind, title, place, note, offsets } = parsed.data;
  return { ok: true, values: { kind, title, startsAt, endsAt, place, note, offsets } };
}
