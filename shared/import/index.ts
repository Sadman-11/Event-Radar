/** Turns whatever a person pastes or shares, a link, a post or both, into the start of a date. */
import { readPage } from './read-page';
import { cleanLink, readText, type Found } from './read-text';

export type { Found };

export type ImportResult =
  | { ok: true; found: Found; missing: ('date' | 'time' | 'place')[] }
  /** closed: the page opened but shares nothing. unreachable: it did not open. nothing: no event in the text. */
  | { ok: false; reason: 'closed' | 'unreachable' | 'nothing' };

/** Returns the page's HTML, or null when the site refused. Throws when it could not be reached. */
export type OpenPage = (url: string) => Promise<string | null>;

const URL_IN_TEXT = /(?:https?:\/\/|www\.|(?<![\w@.])(?:lu\.ma|luma\.com|facebook\.com|fb\.me|linkedin\.com|lnkd\.in)\/)[^\s<>"']+/i;

export const findLinks = (text: string): string[] =>
  [...text.matchAll(new RegExp(URL_IN_TEXT.source, 'gi'))].map((m) => cleanLink(m[0])).filter((u): u is string => Boolean(u));

function shorten(text: string, max: number): string {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : max)}…`;
}

export async function importEvent(input: string, now: number, open: OpenPage): Promise<ImportResult> {
  const words = input.replace(new RegExp(URL_IN_TEXT.source, 'gi'), ' ').trim();
  const typed: Found = words.length > 12 ? { ...readText(input, now), note: input.trim() } : {};
  // A sign-up form is not the event's page, so it is only read when there is nothing else to go on.
  const url = findLinks(input).find((link) => link !== typed.registerUrl) ?? (typed.date ? undefined : typed.registerUrl);

  let found = typed;
  let failure: 'closed' | 'unreachable' | 'nothing' = 'nothing';
  if (url) {
    failure = 'closed';
    try {
      const html = await open(url);
      const page = html === null ? null : readPage(html, now);
      if (page) found = page.exact ? { ...typed, ...page.found } : { ...page.found, ...typed };
    } catch {
      failure = 'unreachable';
    }
    // "Check this out" next to a link is not a title.
    if (found === typed && !typed.date) return { ok: false, reason: failure };
    found = { ...found, url };
  }
  if (found.registerUrl && found.registerUrl === found.url) delete found.url;
  if (!found.title || (!url && !found.date)) return { ok: false, reason: failure };
  // The link holds the full text, so the note only needs the start of it.
  if (found.note) found.note = shorten(found.note, url ? 300 : 1200);

  const missing: ('date' | 'time' | 'place')[] = [];
  if (!found.date) missing.push('date');
  if (!found.time) missing.push('time');
  if (!found.place && !found.online) missing.push('place');
  return { ok: true, found, missing };
}
