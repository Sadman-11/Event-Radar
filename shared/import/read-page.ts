/**
 * Reads an event out of a web page.
 *
 * Luma, Eventbrite, Meetup and many others describe the event in a schema.org block, which gives
 * exact times. A public LinkedIn post has its full text in one. Anything else falls back to the
 * title and summary the page gives to link previews.
 */
import { toInputs } from '../time';
import { readText, type Found } from './read-text';

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? all;
    const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? decode(v).trim() : undefined);
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

function* nodes(value: unknown, depth = 0): Generator<Node> {
  if (depth > 6) return;
  if (Array.isArray(value)) for (const v of value) yield* nodes(v, depth + 1);
  else if (isNode(value)) {
    yield value;
    yield* nodes(value['@graph'], depth + 1);
    yield* nodes(value.mainEntity, depth + 1);
  }
}

function linkedData(html: string): Node[] {
  const out: Node[] = [];
  for (const m of html.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      out.push(...nodes(JSON.parse(m[1]!)));
    } catch {
      // One broken block should not hide the others.
    }
  }
  return out;
}

const isType = (node: Node, test: RegExp) => [node['@type']].flat().some((t) => typeof t === 'string' && test.test(t));

/** Sites that leave out the time zone mean local time, which here is Dhaka. */
function when(value: unknown): { date: string; time?: string; iso?: string } | null {
  const s = str(value);
  const m = s?.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?/);
  if (!m) return null;
  if (!m[2]) return { date: m[1]! };
  const zone = m[3] ? m[3].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2') : '+06:00';
  const at = Date.parse(`${m[1]}T${m[2]}:00${zone}`);
  if (Number.isNaN(at)) return null;
  const iso = new Date(at).toISOString();
  return { ...toInputs(iso), iso };
}

function placeOf(location: unknown): { place?: string; online?: boolean } {
  const all = [location].flat();
  const real = all.find((l) => typeof l === 'string' || (isNode(l) && !isType(l, /VirtualLocation/)));
  if (!real) return all.some(isNode) ? { online: true } : {};
  if (typeof real === 'string') return real.trim() ? { place: decode(real).trim().slice(0, 120) } : {};
  if (!isNode(real)) return {};
  const address = first(real.address);
  const parts = isNode(address)
    ? [str(real.name), str(address.streetAddress), str(address.addressLocality)]
    : [str(real.name), str(address)];
  const kept: string[] = [];
  for (const part of parts) {
    // Luma says "Register to See Address" until the host lets you in.
    if (!part || /register to see/i.test(part)) continue;
    if (!kept.some((k) => k.toLowerCase().includes(part.toLowerCase()))) kept.push(part);
  }
  return kept.length > 0 ? { place: kept.join(', ').slice(0, 120) } : {};
}

function fromEvent(node: Node): Found | null {
  const title = str(node.name);
  const start = when(node.startDate);
  if (!title || !start) return null;
  const found: Found = { title: title.replace(/\s+/g, ' ').slice(0, 140), date: start.date };
  if (start.time) found.time = start.time;
  const end = when(node.endDate);
  if (start.iso && end?.iso && end.iso > start.iso) found.endsAt = end.iso;
  Object.assign(found, placeOf(node.location));
  if (/Online/.test(str(node.eventAttendanceMode) ?? '') && !found.place) found.online = true;
  if (/Cancelled/.test(str(node.eventStatus) ?? '')) found.cancelled = true;
  const about = str(node.description)?.replace(/<[^>]+>/g, ' ');
  if (about) found.note = about;
  const host = [node.organizer].flat().map((o) => (isNode(o) ? str(o.name) : str(o))).find(Boolean);
  if (host) found.host = host.slice(0, 120);
  const price = priceOf(node);
  if (price) found.price = price;
  return found;
}

/** Another currency is left out: guessing an exchange rate would put a wrong price on the event. */
function priceOf(node: Node): { min: number; max: number } | null {
  if (node.isAccessibleForFree === true) return { min: 0, max: 0 };
  const amounts: number[] = [];
  for (const offer of [node.offers].flat().filter(isNode)) {
    for (const value of [offer.price, offer.lowPrice, offer.highPrice]) {
      if (value === undefined || value === null || value === '') continue;
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) return null;
      if (n > 0 && offer.priceCurrency !== 'BDT') return null;
      amounts.push(Math.round(n));
    }
  }
  return amounts.length > 0 ? { min: Math.min(...amounts), max: Math.max(...amounts) } : null;
}

function meta(html: string, name: string): string | undefined {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (key?.toLowerCase() !== name) continue;
    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    return str(content?.[1] ?? content?.[2]);
  }
  return undefined;
}

const SITE = /\s*[·|–—-]\s*(?:luma|facebook|linkedin|eventbrite|meetup)\s*$/i;
/** What sites answer when they want a sign-in, or think we are a robot. */
const WALL = /^(?:log ?in(?:to)?|sign ?(?:in|up)|join|facebook|linkedin|luma|error|just a moment|attention required|security check|access denied|page (?:not found|isn.t available))\b/i;

const UNSEEN = /^(?:script|style|noscript|svg|template)$/;
const NEW_LINE = /^(?:br|p|div|li|h\d|tr|section|article)$/;

/** What a person would read on the page, with the addresses behind its links, for a reader that wants the whole text. */
export function pageText(html: string, max = 24_000): string {
  const start = html.slice(0, 800_000);
  let out = '';
  let skip = '';
  let link = '';
  let at = 0;
  // One pass over the tags, so a broken page cannot make this slow.
  for (const m of start.matchAll(/<(\/?)([a-z][a-z0-9]*)\b([^<>]*)>/gi)) {
    const name = m[2]!.toLowerCase();
    if (!skip) out += start.slice(at, m.index);
    at = m.index + m[0].length;
    if (skip) {
      if (m[1] && name === skip) skip = '';
      continue;
    }
    if (!m[1] && UNSEEN.test(name) && !m[3]!.endsWith('/')) skip = name;
    if (NEW_LINE.test(name)) out += '\n';
    if (name === 'a') {
      if (m[1] && link) out += ` (${link}) `;
      link = m[1] ? '' : (m[3]!.match(/\bhref\s*=\s*["'](https?:[^"']+)["']/i)?.[1] ?? '');
    }
    if (out.length > max * 3) break;
  }
  if (!skip) out += start.slice(at);
  const body = decode(out).replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const data = linkedData(html);
  return [meta(html, 'og:title'), meta(html, 'og:description') ?? meta(html, 'description'), data.length > 0 ? JSON.stringify(data).slice(0, 6000) : '', body]
    .filter(Boolean).join('\n').slice(0, max);
}

export interface PageResult {
  found: Found;
  /** True when the page describes the event itself, so its details beat anything guessed from text. */
  exact: boolean;
}

export function readPage(html: string, now: number): PageResult | null {
  const data = linkedData(html);
  for (const node of data) {
    const event = isType(node, /Event$|^Hackathon$|^Festival$/) ? fromEvent(node) : null;
    if (event) return { found: event, exact: true };
  }
  for (const node of data) {
    const text = isType(node, /Posting$|Article$/) ? (str(node.articleBody) ?? str(node.text)) : undefined;
    if (!text) continue;
    const posted = Date.parse(str(node.datePublished) ?? '');
    return { found: { ...readText(text, now, Number.isNaN(posted) ? now : posted), note: text }, exact: false };
  }
  const title = (meta(html, 'og:title') ?? str(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]))?.replace(SITE, '').replace(/\s+/g, ' ');
  if (!title || WALL.test(title)) return null;
  const about = meta(html, 'og:description') ?? meta(html, 'description');
  const found: Found = { ...readText(`${title}\n${about ?? ''}`, now), title: title.slice(0, 140) };
  if (about) found.note = about;
  return { found, exact: false };
}
