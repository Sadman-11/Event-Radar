import { draftFromFound, type EventDraft } from '@/lib/events/draft';
import { findLinks, importEvent, type Found, type OpenPage } from '@shared/import';
import { pageText, readPage } from '@shared/import/read-page';
import { cleanLink, endFor } from '@shared/import/read-text';
import { fromInputs } from '@shared/time';
import type { Ask, ModelAnswer } from './gemini';

export type Filled =
  | { ok: true; draft: Partial<EventDraft>; missing: ('date' | 'time' | 'place')[]; cancelled: boolean }
  | { ok: false; reason: 'closed' | 'unreachable' | 'nothing' };

const plain = (s: string) => s.normalize('NFKC').replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
const sameLink = (s: string) => s.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/[/).,!?;:।]+$/, '').toLowerCase();

/**
 * What the model says, as far as the text bears it out. `null` means that the text does not say it.
 * What cannot be checked is left out altogether, so that our own reader's answer stays.
 */
function checked(a: ModelAnswer, source: string): { [K in keyof Found]?: Found[K] | null } {
  const words = plain(source);
  const numbers = new Set([...words.replace(/(?<=\d),(?=\d)/g, '').matchAll(/\d+/g)].map((m) => Number(m[0])));
  const isDay = (d: string | null): d is string => d !== null && /^\d{4}-\d{2}-\d{2}$/.test(d) && fromInputs(d, '00:00') !== null && numbers.has(Number(d.slice(8)));
  const isTime = (t: string | null): t is string => {
    if (t === null || !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return false;
    const hour = Number(t.slice(0, 2));
    return numbers.has(hour) || numbers.has(hour % 12 || 12) || (hour % 12 === 0 && /noon|midnight/i.test(words));
  };
  const links = new Set(findLinks(source).map(sameLink));
  const short = (s: string | null, max: number) => s?.replace(/\s+/g, ' ').trim().slice(0, max) || null;

  const out: { [K in keyof Found]?: Found[K] | null } = {};
  const title = short(a.title, 140);
  if (title) out.title = title;
  if (a.start_date === null) Object.assign(out, { date: null, time: null, endsAt: null });
  else if (isDay(a.start_date)) {
    out.date = a.start_date;
    if (a.start_time === null) Object.assign(out, { time: null, endsAt: null });
    else if (isTime(a.start_time)) {
      out.time = a.start_time;
      out.endsAt = null;
      const start = fromInputs(a.start_date, a.start_time)!;
      const later = isDay(a.end_date) && a.end_date > a.start_date ? a.end_date : null;
      if (isTime(a.end_time)) out.endsAt = later ? fromInputs(later, a.end_time) : (endFor(a.start_date, a.start_time, a.end_time) ?? null);
      else if (later) out.endsAt = fromInputs(later, '23:59');
      if (out.endsAt && out.endsAt <= start) out.endsAt = null;
    }
  }
  if (a.online) Object.assign(out, { online: true, place: null });
  else out.place = short(a.place, 160);
  const host = short(a.host, 120);
  if (host) out.host = host;
  if (a.fee === 'free') out.price = { min: 0, max: 0 };
  else if (a.fee === 'unknown' || a.price_min === null) out.price = null;
  else if (a.price_min > 0 && numbers.has(a.price_min)) out.price = { min: a.price_min, max: a.price_max !== null && a.price_max > a.price_min && numbers.has(a.price_max) ? a.price_max : a.price_min };
  // An address that is not in the text was made up, or is somebody's trick.
  const link = a.register_link && cleanLink(a.register_link);
  if (link && links.has(sameLink(link))) out.registerUrl = link;
  if (a.register_by_date === null) out.registerBy = null;
  else if (isDay(a.register_by_date)) out.registerBy = fromInputs(a.register_by_date, isTime(a.register_by_time) ? a.register_by_time : '23:59');
  if (a.cancelled) out.cancelled = true;
  const about = a.about?.trim().slice(0, 1500);
  if (about) out.note = about;
  return out;
}

/** Details in the page's own data are exact. Only what a page cannot say there is taken from its text. */
const NOT_IN_DATA = ['registerUrl', 'registerBy', 'note'] as const;

function together(own: Found, model: ReturnType<typeof checked>, exact: boolean): Found {
  const out: Record<string, unknown> = { ...own };
  for (const [key, value] of Object.entries(model)) {
    if (exact && key in own && !(NOT_IN_DATA as readonly string[]).includes(key)) continue;
    // Nothing in the text about it does not outweigh an exact page.
    if (value === null && exact) continue;
    if (value === null) delete out[key];
    else out[key] = value;
  }
  const found = out as Found;
  // A last day to register after the event was read wrongly.
  const over = found.endsAt ?? (found.date && fromInputs(found.date, '23:59'));
  if (found.registerBy && over && found.registerBy > over) delete found.registerBy;
  if (found.registerUrl && found.registerUrl === found.url) delete found.url;
  return found;
}

/** Turns a link or a post into the start of the form. `ask` is the model, or null to do without one. */
export async function fillFrom(input: string, now: number, { open, ask }: { open: OpenPage; ask: Ask | null }): Promise<Filled> {
  const page = { text: '', exact: false };
  const own = await importEvent(input, now, async (url) => {
    const html = await open(url);
    const read = html === null ? null : readPage(html, now);
    // A page that only asks for a sign-in says nothing about an event.
    if (html !== null && read) Object.assign(page, { text: pageText(html), exact: read.exact });
    return html;
  });
  const typed = findLinks(input).reduce((s, link) => s.replace(link, ''), input).trim();
  const source = page.text ? `${input}\n\nThe page behind the link:\n${page.text}` : input;
  const answer = ask && (page.text || typed.length > 40) ? await ask(source, now) : null;

  const said = answer && checked(answer, source);
  // Without a name the model saw no event in it, and our own reader has the last word.
  if (!answer || !said?.title) return own.ok ? { ok: true, draft: draftFromFound(own.found), missing: own.missing, cancelled: own.found.cancelled === true } : own;
  const link = findLinks(input).find((l) => l !== said.registerUrl);
  const found = together(own.ok ? own.found : link ? { url: link } : {}, said, own.ok && page.exact);

  const allDay = answer.all_day && Boolean(found.date) && !found.time;
  const draft: Partial<EventDraft> = {
    ...draftFromFound(found),
    ...(answer.category ? { category: answer.category } : {}),
    ...(found.price ? {} : { paid: false, feeUnknown: true }),
    ...(allDay ? { allDay: true, ...(answer.end_date && answer.end_date > found.date! ? { endDate: answer.end_date } : {}) } : {}),
  };
  const missing: ('date' | 'time' | 'place')[] = [];
  if (!found.date) missing.push('date');
  if (!found.time && !allDay) missing.push('time');
  if (!found.place && !found.online) missing.push('place');
  return { ok: true, draft, missing, cancelled: found.cancelled === true };
}
