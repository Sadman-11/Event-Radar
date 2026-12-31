/** Text from somebody else's feed, made safe to store and show: plain, tidy and not too long. */

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', copy: '©', eacute: 'é',
};

/** One pass, so that `&amp;lt;` becomes `&lt;` and nothing is ever unfolded twice. Names we do not know stay as they are. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, code: string) => {
    if (code[0] !== '#') return NAMED[code] ?? NAMED[code.toLowerCase()] ?? all;
    const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

/** Longer than anything we keep, and short enough that reading it takes no time. */
const LONGEST = 40_000;

/**
 * Turns HTML into lines of text. The address behind a link is kept, because that is often the sign-up
 * form. Every repeat has a limit, so a page made to be slow is not.
 */
export function stripTags(html: string): string {
  const text = html
    .slice(0, LONGEST)
    .replace(/<(script|style)\b[^<>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ')
    .replace(/<a\b[^<>]{0,500}?\bhref\s{0,5}=\s{0,5}["']?(https?:[^"'<>\s]{1,1000})[^<>]{0,500}>([^<]{0,500})<\/a\s{0,5}>/gi, (_, link: string, words: string) => (words.includes(link) || link.includes(words.trim()) ? ` ${link} ` : `${words} ${link} `))
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^<>]*>/gi, '\n')
    .replace(/<li\b[^<>]*>/gi, '\n- ')
    .replace(/<\/?[a-z!][^<>]*>/gi, '');
  return decodeEntities(text);
}

/** Without control characters and halves of characters, which the database refuses. */
const clean = (text: string) => text.toWellFormed().replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\ufeff\ufffe\uffff]/g, ' ').normalize('NFC');

export const looksLikeHtml = (text: string) => /<\/?(?:a|b|br|div|em|font|h[1-6]|html|i|img|li|ol|p|script|span|strong|style|table|u|ul)\b[^<>]*>/i.test(text);

function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd().toWellFormed().replace(/\ufffd$/, '')}…`;
}

/** Several lines, such as a description. */
export const tidyText = (text: string, max: number) => shorten(clean(text.slice(0, LONGEST)).replace(/[ \u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), max);

/** One line, such as a title or a place. */
export const tidyLine = (text: string, max: number) => shorten(clean(text.slice(0, LONGEST)).replace(/[\s\u00a0]+/g, ' ').trim(), max);

/** A web address we can show, or nothing. */
export function webLink(raw: string | undefined): string | undefined {
  const text = raw?.trim() ?? '';
  return /^https?:\/\//i.test(text) && text.length <= 1000 && URL.canParse(text) && new URL(text).hostname.includes('.') ? new URL(text).href : undefined;
}
