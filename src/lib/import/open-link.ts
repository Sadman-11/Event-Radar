import { lookup, type LookupAddress } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import type { Readable } from 'node:stream';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';

/**
 * Opens a link that somebody pasted, from our server. That person chooses the address, so this only
 * talks to public websites: never to a private network, another port, or an address written as numbers.
 * The check runs on the address that is really connected to, after every redirect.
 */

const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;
const TIME_LIMIT = 9_000;

const closed = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) closed.addSubnet(net, bits, 'ipv4');
// Of the public range, these three carry other networks inside them or are only for examples.
for (const [net, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]] as const) closed.addSubnet(net, bits, 'ipv6');
const open6 = new BlockList();
open6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !closed.check(address, 'ipv4');
  return version === 6 && open6.check(address, 'ipv6') && !closed.check(address, 'ipv6');
}

/** The address as a safe URL, or null when we do not open it. */
export function safeLink(link: string | URL, base?: URL): URL | null {
  if (!URL.canParse(link, base)) return null;
  const url = new URL(link, base);
  const name = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const ok = url.protocol === 'https:' && url.port === '' && !url.username && !url.password && isIP(name) === 0 && name.includes('.') && !/\.(?:local|localhost|internal|lan|home|arpa)$/i.test(name);
  return ok ? url : null;
}

const publicOnly: LookupFunction = (name, options, done) => {
  lookup(name, { ...options, all: true }, (error, found: LookupAddress[]) => {
    const good = error ? [] : found.filter((a) => isPublicAddress(a.address));
    if (good.length === 0) return done(error ?? Object.assign(new Error('Not a public address'), { code: 'EPRIVATE' }), '', 0);
    if (options.all) done(null, good);
    else done(null, good[0]!.address, good[0]!.family);
  });
};

function get(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    request(url, {
      signal,
      lookup: publicOnly,
      headers: {
        accept: 'text/html,application/xhtml+xml',
        'accept-encoding': 'gzip, deflate, br',
        'accept-language': 'en',
        // A generic name: other sites do not need to know which app is asking.
        'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
      },
    }, resolve).on('error', reject).end();
  });
}

function unpacked(answer: IncomingMessage): Readable {
  const tool = { gzip: createGunzip, 'x-gzip': createGunzip, deflate: createInflate, br: createBrotliDecompress }[answer.headers['content-encoding'] ?? ''];
  if (!tool) return answer;
  const out = tool();
  answer.on('error', (e) => out.destroy(e));
  return answer.pipe(out);
}

/** Returns the start of the page's HTML, or null when the site refused. Throws when it could not be reached. */
export async function openLink(link: string): Promise<string | null> {
  const signal = AbortSignal.timeout(TIME_LIMIT);
  let url = safeLink(link);
  for (let hop = 0; url && hop <= MAX_REDIRECTS; hop++) {
    const answer = await get(url, signal);
    const status = answer.statusCode ?? 0;
    if (status >= 300 && status < 400 && answer.headers.location) {
      answer.destroy();
      url = safeLink(answer.headers.location, url);
      continue;
    }
    if (status < 200 || status >= 300 || !/html/i.test(answer.headers['content-type'] ?? '')) {
      answer.destroy();
      return null;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    const body = unpacked(answer);
    for await (const chunk of body) {
      chunks.push(chunk as Buffer);
      size += (chunk as Buffer).length;
      if (size >= MAX_BYTES) break;
    }
    answer.destroy();
    return Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8');
  }
  return null;
}
