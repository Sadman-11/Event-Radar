import assert from 'node:assert/strict';
import { test } from 'node:test';
import './alias.mjs';

const { landingPath, landingText, parseLanding, worthIndexing } = await import('../src/lib/events/places.ts');
const { pageMeta, shorten } = await import('../src/lib/seo.ts');

const now = new Date('2026-12-31T06:00:00Z');
const event = (change) => ({ id: '1', category: 'hackathons', city: 'dhaka', online: false, teamOnly: false, cancelled: false, startsAt: '2027-01-02T03:00:00Z', endsAt: '2027-01-02T12:00:00Z', ...change });

test('only real places and types have an address', () => {
  assert.deepEqual(parseLanding(['dhaka']), { place: 'dhaka' });
  assert.deepEqual(parseLanding(['bangladesh', 'fests']), { place: 'bangladesh', category: 'fests' });
  for (const path of [[], ['create'], ['dhaka', 'private'], ['dhaka', 'x'], ['hackathons'], ['dhaka', 'fests', 'x'], ['toString']]) assert.equal(parseLanding(path), null, path.join('/'));
  assert.equal(landingPath({ place: 'sylhet', category: 'meetups' }), '/sylhet/meetups');
});

test('search engines get a list only when it has a public event of its own', () => {
  const dhaka = { place: 'dhaka' };
  assert.equal(worthIndexing(dhaka, [], now), false);
  assert.equal(worthIndexing(dhaka, [event()], now), true);
  assert.equal(worthIndexing({ place: 'dhaka', category: 'fests' }, [event()], now), false);
  assert.equal(worthIndexing({ place: 'khulna' }, [event()], now), false);
  assert.equal(worthIndexing({ place: 'bangladesh', category: 'hackathons' }, [event()], now), true);
  for (const change of [{ teamOnly: true }, { cancelled: true }, { id: 'sample-x' }, { endsAt: '2026-12-30T12:00:00Z' }, { startsAt: '2027-03-01T03:00:00Z', endsAt: '2027-03-01T05:00:00Z' }])
    assert.equal(worthIndexing(dhaka, [event(change)], now), false, JSON.stringify(change));
  // An online event is in every city's list, so by itself it is no reason to index eight of them.
  assert.equal(worthIndexing(dhaka, [event({ online: true, city: null })], now), false);
  assert.equal(worthIndexing({ place: 'bangladesh' }, [event({ online: true, city: null })], now), true);
});

test('titles read naturally in both languages', () => {
  assert.equal(landingText({ place: 'dhaka', category: 'fests' }, 'en').metaTitle, 'Upcoming campus fests in Dhaka');
  assert.equal(landingText({ place: 'dhaka', category: 'hackathons' }, 'bn').title, 'ঢাকায় হ্যাকাথন');
  assert.equal(landingText({ place: 'bangladesh' }, 'bn').title, 'বাংলাদেশে ইভেন্ট');
});

test('each page names itself and its other language', () => {
  const meta = pageMeta({ locale: 'bn', path: '/about', title: 'x', description: 'y', card: 'about' });
  assert.equal(meta.alternates.canonical, '/bn/about');
  assert.deepEqual(meta.alternates.languages, { en: '/about', bn: '/bn/about', 'x-default': '/about' });
  assert.match(meta.openGraph.images[0].url, /^\/og\/bn\/about\.png/);
  assert.equal(meta.robots, undefined);
  assert.equal(pageMeta({ locale: 'en', path: '/', title: 'x', description: 'y', index: false }).robots.index, false);
});

test('long descriptions are cut at a word', () => {
  assert.equal(shorten('Short\n\n text'), 'Short text');
  const cut = shorten('word '.repeat(60));
  assert.ok(cut.length <= 155 && cut.endsWith('word…'), cut);
  assert.ok(shorten('a'.repeat(400)).length <= 155);
});
