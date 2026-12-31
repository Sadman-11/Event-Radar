/**
 * Just enough XML for feeds, in one pass over the text. Nothing in the file can define an entity or
 * ask for another file: a document that tries is refused, so there is nothing that could unfold.
 */
import { decodeEntities } from './text';

export type XmlPart = { open: string; attributes: Record<string, string> } | { close: string } | { text: string };

export class BadXml extends Error {}

const LONGEST_TAG = 20_000;
const DEEPEST = 100;

/** Where a tag ends. A `>` inside quotes is part of an attribute. */
function tagEnd(xml: string, from: number): number {
  let quote = '';
  for (let i = from; i < xml.length && i - from < LONGEST_TAG; i++) {
    const c = xml[i]!;
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '>') return i;
  }
  throw new BadXml('A tag never ends');
}

function until(xml: string, mark: string, from: number): number {
  const at = xml.indexOf(mark, from);
  if (at < 0) throw new BadXml(`No ${mark}`);
  return at;
}

export function* readXml(xml: string): Generator<XmlPart> {
  const inside: string[] = [];
  for (let i = 0; i < xml.length; ) {
    const lt = xml.indexOf('<', i);
    const text = xml.slice(i, lt < 0 ? undefined : lt);
    if (text.trim()) {
      if (inside.length === 0) throw new BadXml('Text outside the document');
      yield { text: decodeEntities(text) };
    }
    if (lt < 0) break;
    if (xml.startsWith('<!--', lt)) i = until(xml, '-->', lt + 4) + 3;
    else if (xml.startsWith('<![CDATA[', lt)) {
      const end = until(xml, ']]>', lt + 9);
      yield { text: xml.slice(lt + 9, end) };
      i = end + 3;
    } else if (xml.startsWith('<?', lt)) i = until(xml, '?>', lt + 2) + 2;
    else if (xml.startsWith('<!', lt)) {
      const end = tagEnd(xml, lt + 2);
      // A plain <!DOCTYPE rss PUBLIC "..."> does nothing. With rules of its own inside [ ], it could.
      if (xml.slice(lt, end).includes('[')) throw new BadXml('The document brings its own rules');
      i = end + 1;
    } else {
      const end = tagEnd(xml, lt + 1);
      const name = /^\/?([\p{L}_][\w:.-]*)/u.exec(xml.slice(lt + 1, Math.min(end, lt + 200)))?.[1];
      if (!name) throw new BadXml('Not a tag');
      if (xml[lt + 1] === '/') {
        if (inside.pop() !== name) throw new BadXml(`</${name}> closes something else`);
        yield { close: name };
      } else {
        const attributes: Record<string, string> = {};
        for (const m of xml.slice(lt + 1 + name.length, end).matchAll(/(?<![\w:.-])([\w:.-]{1,100})\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attributes[m[1]!] = decodeEntities(m[2] ?? m[3] ?? '');
        yield { open: name, attributes };
        if (xml[end - 1] === '/') yield { close: name };
        else if (inside.push(name) > DEEPEST) throw new BadXml('Too deep');
      }
      i = end + 1;
    }
  }
  if (inside.length > 0) throw new BadXml('It stops in the middle');
}
