/** Cities that moderators add: who may, which addresses are refused, and what events see of them. */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import '../alias.mjs';
import { startPostgres } from './local-postgres.mjs';

const { CITIES, PUBLIC_CATEGORIES } = await import('../../src/lib/events/types.ts');

let db;
const p = {};
const call = async (who, sql, values) => Object.values((await db.as(who, `select ${sql} as answer`, values))[0])[0];
const refused = (promise) => assert.rejects(promise, { code: '42501' });
const add = (who, slug, en = 'Cumilla', bn = 'কুমিল্লা') => call(who, 'public.add_city($1, $2, $3)', [slug, en, bn]);

before(async () => {
  db = await startPostgres();
  for (const name of ['member', 'moderator'])
    p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  await db.admin("update public.profiles set role = 'moderator' where display_name = 'moderator'");
});
after(() => db?.stop());

describe('cities', () => {
  it('are changed by moderators only, through the functions', async () => {
    for (const who of [null, p.member]) {
      await refused(add(who, 'cumilla'));
      await refused(call(who, "public.rename_city('cumilla', 'a', 'b')"));
      await refused(call(who, "public.remove_city('cumilla')"));
    }
    await refused(db.as(p.moderator, "insert into public.cities (slug, name_en, name_bn) values ('cumilla', 'a', 'b')"));
  });
  it('are read by everyone', async () => {
    assert.equal(await add(p.moderator, 'cumilla'), 'done');
    assert.equal(await add(p.moderator, 'cumilla'), 'taken');
    assert.deepEqual(await db.as(null, 'select slug, name_en, name_bn from public.cities'), [{ slug: 'cumilla', name_en: 'Cumilla', name_bn: 'কুমিল্লা' }]);
  });
  it('cannot take the address of a built-in city or a page of the site', async () => {
    const pages = ['src/app', 'src/app/[locale]']
      .flatMap((dir) => readdirSync(new URL(`../../${dir}/`, import.meta.url), { withFileTypes: true }))
      .filter((f) => f.isDirectory() && !f.name.startsWith('['))
      .map((f) => f.name);
    for (const slug of [...CITIES, ...PUBLIC_CATEGORIES, ...pages, 'host', 'bangladesh', 'online', 'cumilla-fests'])
      assert.ok(['reserved', 'bad'].includes(await add(p.moderator, slug)), slug);
    for (const slug of ['Cumilla', 'c', 'cox bazar', '1abc']) assert.equal(await add(p.moderator, slug), 'bad', slug);
    assert.equal(await add(p.moderator, 'bogura', ' '), 'bad');
  });
  it('can be renamed, and an event carries the names', async () => {
    assert.equal(await call(p.moderator, "public.rename_city('cumilla', 'Comilla', 'কুমিল্লা')"), 'done');
    assert.equal(await call(p.moderator, "public.rename_city('dhaka', 'Dacca', 'ঢাকা')"), 'missing');
    await db.admin("insert into public.events (slug, title, status, city, start_time_utc, end_time_utc) values ('there', 'There', 'published', 'cumilla', now() + interval '1 day', now() + interval '2 days')");
    assert.deepEqual(await db.as(null, "select city, city_name_en, city_name_bn from public.event_cards where slug = 'there'"), [{ city: 'cumilla', city_name_en: 'Comilla', city_name_bn: 'কুমিল্লা' }]);
  });
  it('stay while any event is there', async () => {
    await db.admin("update public.events set status = 'archived' where slug = 'there'");
    assert.equal(await call(p.moderator, "public.remove_city('cumilla')"), 'used');
    await db.admin("delete from public.events where slug = 'there'");
    assert.equal(await call(p.moderator, "public.remove_city('cumilla')"), 'done');
    assert.equal(await call(p.moderator, "public.remove_city('cumilla')"), 'missing');
  });
});
