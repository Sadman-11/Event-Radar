import assert from 'node:assert/strict';
import { test } from 'node:test';
import './alias.mjs';

const { shareCard } = await import('../src/lib/share-cards.ts');
const { landingCard, PLACES } = await import('../src/lib/events/places.ts');
const { PUBLIC_CATEGORIES } = await import('../src/lib/events/types.ts');

test('every page and every list has a card', () => {
  for (const page of ['home', 'about', 'team', 'join']) assert.equal(shareCard(page), page);
  assert.deepEqual(shareCard('dhaka-hackathons'), { place: 'dhaka', category: 'hackathons' });
  for (const place of PLACES)
    for (const category of [undefined, ...PUBLIC_CATEGORIES]) {
      const landing = category ? { place, category } : { place };
      assert.deepEqual(shareCard(landingCard(landing)), landing);
    }
});

test('any other name is refused, so nobody can put their own words on a card', () => {
  for (const name of ['', 'Home', 'home.png', 'home-fests', 'hackathons', 'dhaka-', '-dhaka', 'dhaka-private', 'dhaka-fests-x', 'dhaka hackathons', 'dhaka/hackathons', 'paris', 'toString', 'free-money'])
    assert.equal(shareCard(name), null, name);
});
