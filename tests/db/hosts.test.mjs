/** Hosts, followers and guest lists, tried by the host, another host, a guest, a stranger and a moderator. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { startPostgres } from './local-postgres.mjs';

let db;
const p = {};
const soon = "now() + interval '5 days', now() + interval '5 days 3 hours'";
const call = async (who, sql, values) => Object.values((await db.as(who, `select ${sql} as answer`, values))[0])[0];
const refused = (promise) => assert.rejects(promise, { code: '42501' });
const hostId = async (slug) => (await db.admin('select id from public.organizers where slug = $1', [slug]))[0].id;
let n = 0;
const add = async (who, host, status = 'pending') =>
  (await db.as(who, `insert into public.events (slug, title, status, organizer_id, start_time_utc, end_time_utc) values ($1, 'Robo day', $2::public.event_status, $3, ${soon}) returning id`, [`h-${++n}`, status, host]))[0].id;
const news = async (who, event) => (await db.admin("select channel::text, note from public.reminders where user_id = $1 and event_id = $2 and kind = 'new_event' order by channel", [who, event]));

before(async () => {
  db = await startPostgres();
  for (const name of ['host', 'mate', 'rival', 'guest', 'stranger', 'moderator'])
    p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  await db.admin("update public.profiles set role = 'moderator' where display_name = 'moderator'");
  p.club = await hostId(await call(p.host, "public.create_host('Robotics club', 'robotics-club', 'We build robots.', 'https://example.com')"));
  p.other = await hostId(await call(p.rival, "public.create_host('Other club', 'other-club')"));
});
after(() => db?.stop());

describe('a host', () => {
  it('gets an address of its own, and starts without a verification', async () => {
    assert.equal(await call(p.stranger, "public.create_host('Robotics club', 'robotics-club')"), 'robotics-club-2');
    const [page] = await db.as(null, "select * from public.host_page('robotics-club')");
    assert.deepEqual([page.name, page.verified, page.mine, Number(page.followers)], ['Robotics club', false, false, 0]);
    await refused(call(null, "public.create_host('Nobody', 'nobody')"));
    await assert.rejects(call(p.stranger, "public.create_host('Bad link', 'bad-link', null, 'javascript:alert(1)')"), { code: '23514' });
  });
  it('is changed only by its own people, who cannot verify themselves', async () => {
    await db.as(p.host, "update public.organizers set about = 'Robots every Friday.' where id = $1", [p.club]);
    await db.as(p.rival, "update public.organizers set about = 'Hacked' where id = $1", [p.club]);
    assert.equal((await db.admin('select about from public.organizers where id = $1', [p.club]))[0].about, 'Robots every Friday.');
    await refused(db.as(p.host, 'update public.organizers set is_verified = true where id = $1', [p.club]));
    await refused(db.as(p.host, 'select created_by from public.organizers'));
    await refused(call(p.host, 'public.set_host($1, true)', [p.club]));
  });
  it('sends events in for review until it is verified, then publishes at once', async () => {
    await refused(add(p.host, p.club, 'published'));
    const waits = await add(p.host, p.club);
    assert.equal(await call(p.moderator, 'public.set_host($1, true)', [p.club]), true);
    const live = await add(p.host, p.club, 'published');
    assert.equal((await db.as(null, 'select host_name, host_verified from public.event_cards where id = $1', [live]))[0].host_verified, true);
    await db.as(p.host, "update public.events set status = 'published' where id = $1", [waits]);
    assert.equal((await db.as(null, 'select 1 from public.event_cards where id = $1', [waits])).length, 1);
  });
  it('loses the verification with a new name', async () => {
    await db.as(p.host, "update public.organizers set name = 'Google' where id = $1", [p.club]);
    assert.equal((await db.admin('select is_verified from public.organizers where id = $1', [p.club]))[0].is_verified, false);
    await db.as(p.host, "update public.organizers set name = 'Robotics club' where id = $1", [p.club]);
    await call(p.moderator, 'public.set_host($1, true)', [p.club]);
  });
  it('cannot be named by somebody else, or by a team’s event', async () => {
    const id = await add(p.rival, p.club);
    assert.equal((await db.admin('select organizer_id from public.events where id = $1', [id]))[0].organizer_id, null);
    await refused(add(p.rival, p.club, 'published'));
    const theirs = await add(p.host, p.club, 'published');
    await db.as(p.rival, "update public.events set title = 'Hacked' where id = $1", [theirs]);
    assert.equal((await db.admin('select title from public.events where id = $1', [theirs]))[0].title, 'Robo day');
  });
  it('cannot bring back what a moderator turned down', async () => {
    const id = await add(p.host, p.club);
    await call(p.moderator, "public.review_event($1, false, 'Not an event')", [id]);
    await db.as(p.host, "update public.events set status = 'published' where id = $1", [id]);
    assert.equal((await db.admin('select status::text from public.events where id = $1', [id]))[0].status, 'archived');
  });
});

describe('people of a host', () => {
  it('are brought in from the owner’s own team', async () => {
    assert.equal(await call(p.host, 'public.add_host_member($1, $2)', [p.club, p.stranger]), 'missing');
    const team = await call(p.host, "public.create_team('Robo team')");
    const { token } = (await db.admin('select token from public.team_invites where team_id = $1', [team]))[0] ?? { token: await call(p.host, 'public.new_invite($1)', [team]) };
    await call(p.mate, 'public.join_team($1)', [token]);
    assert.equal(await call(p.host, 'public.add_host_member($1, $2)', [p.club, p.mate]), 'done');
    assert.equal(await call(p.mate, 'public.add_host_member($1, $2)', [p.club, p.host]), 'missing');
    assert.deepEqual((await db.as(p.mate, 'select name, role from public.host_people($1)', [p.club])).map((r) => [r.name, r.role]), [['host', 'owner'], ['mate', 'member']]);
    assert.deepEqual(await db.as(p.rival, 'select * from public.host_people($1)', [p.club]), []);
    const theirs = await add(p.host, p.club, 'published');
    assert.equal((await db.as(p.mate, 'select can_edit from public.event_access($1)', [theirs]))[0].can_edit, true);
    assert.equal((await db.as(p.rival, 'select can_edit from public.event_access($1)', [theirs]))[0].can_edit, false);
  });
  it('never leave it without an owner', async () => {
    assert.equal(await call(p.host, 'public.remove_host_member($1, $2)', [p.club, p.host]), 'last');
    assert.equal(await call(p.rival, 'public.remove_host_member($1, $2)', [p.club, p.mate]), 'missing');
  });
});

describe('followers', () => {
  it('hear once about a new event, and are only ever a number', async () => {
    assert.equal(await call(p.guest, 'public.follow_host($1, true)', [p.club]), true);
    await refused(db.as(p.host, 'select * from public.follows'));
    assert.equal(Number((await db.as(p.host, "select followers from public.host_page('robotics-club')"))[0].followers), 1);
    const id = await add(p.host, p.club, 'published');
    assert.deepEqual((await news(p.guest, id)).map((r) => [r.channel, r.note]), [['email', 'Robotics club'], ['push', 'Robotics club']]);
    assert.deepEqual(await news(p.host, id), []);
    await db.as(p.host, "update public.events set title = 'Robo night' where id = $1", [id]);
    assert.equal((await news(p.guest, id)).length, 2);
  });
  it('hear nothing about an event that waits, until it is approved', async () => {
    await call(p.guest, 'public.follow_host($1, true)', [p.other]);
    const id = await add(p.rival, p.other);
    assert.deepEqual(await news(p.guest, id), []);
    await call(p.moderator, 'public.review_event($1, true)', [id]);
    assert.equal((await news(p.guest, id)).length, 2);
    assert.equal(await call(p.guest, 'public.follow_host($1, false)', [p.other]), false);
    assert.deepEqual(await news(p.guest, id), []);
  });
});

describe('the guest list', () => {
  it('names only people who were told, and only to the host', async () => {
    const id = await add(p.host, p.club, 'published');
    assert.equal(await call(p.guest, 'public.set_going($1, true)', [id]), 'on');
    assert.deepEqual((await db.as(p.mate, 'select name from public.guest_list($1)', [id])).map((r) => r.name), ['guest']);
    for (const who of [p.rival, p.stranger, p.guest, p.moderator]) assert.deepEqual(await db.as(who, 'select * from public.guest_list($1)', [id]), []);
    await refused(db.as(null, 'select * from public.guest_list($1)', [id]));
    // Said yes while it belonged to nobody. The host gets a number, not the name.
    const [{ id: open }] = await db.as(p.moderator, `insert into public.events (slug, title, status, start_time_utc, end_time_utc) values ('nobodys', 'Open day', 'published', ${soon}) returning id`);
    await call(p.stranger, 'public.set_going($1, true)', [open]);
    await db.as(p.moderator, 'update public.events set organizer_id = $2 where id = $1', [open, p.club]);
    assert.deepEqual(await db.as(p.host, 'select * from public.guest_list($1)', [open]), []);
    assert.equal((await db.as(p.host, 'select going from public.event_cards where id = $1', [open]))[0].going, 1);
    assert.deepEqual(await db.as(p.host, 'select user_id from public.rsvps where user_id = $1', [p.stranger]), []);
  });
});

describe('a suspended host', () => {
  it('has no page, no name on events, and can do nothing', async () => {
    const id = await add(p.host, p.club, 'published');
    assert.equal(await call(p.moderator, 'public.set_host($1, null, true)', [p.club]), true);
    assert.deepEqual(await db.as(p.guest, "select * from public.host_page('robotics-club')"), []);
    assert.equal((await db.as(null, 'select host_name from public.event_cards where id = $1', [id]))[0].host_name, null);
    await refused(add(p.host, p.club, 'published'));
    assert.deepEqual(await db.as(p.mate, 'select * from public.guest_list($1)', [id]), []);
    assert.equal((await db.as(p.host, 'select suspended, verified from public.my_hosts()'))[0].suspended, true);
    // The page says nothing about a host now, so whoever says yes stays unnamed, also afterwards.
    await call(p.stranger, 'public.set_going($1, true)', [id]);
    assert.equal(await call(p.moderator, 'public.set_host($1, null, false)', [p.club]), true);
    assert.deepEqual(await db.as(p.host, 'select * from public.guest_list($1)', [id]), []);
    assert.equal((await db.as(p.guest, "select verified from public.host_page('robotics-club')"))[0].verified, false);
  });
});
