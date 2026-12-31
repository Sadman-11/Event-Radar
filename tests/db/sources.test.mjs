/** Feeds on their way into the review queue: who may touch them, and that nothing comes in twice or against a moderator's decision. */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import '../alias.mjs';
import { startPostgres } from './local-postgres.mjs';

const { readDue, readOne } = await import('../../src/lib/sources/run.ts');
const HOUR = 3_600_000, DAY = 24 * HOUR;
let db, key;
const p = {};
const refused = (promise) => assert.rejects(promise, { code: '42501' });
const toSql = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
/** Calls a function the way the website does. `who` is a person, or null for a visitor. */
const rpc = (who) => async (name, args = {}) => {
  const names = Object.keys(args);
  const rows = await db.as(who, `select * from public.${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => toSql(args[n])));
  return rows.length === 1 && Object.keys(rows[0]).length === 1 && name in rows[0] ? rows[0][name] : rows;
};
const stamp = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
/** Noon in Dhaka, some days from now. */
const noon = (days) => new Date(`${new Date(Date.now() + 6 * HOUR + days * DAY).toISOString().slice(0, 10)}T06:00:00Z`);
const event = (uid, days, more = '') => `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART:${stamp(noon(days))}\r\n${/SUMMARY/.test(more) ? '' : `SUMMARY:Event ${uid}\r\n`}${more ? `${more}\r\n` : ''}END:VEVENT`;
const cal = (...events) => `BEGIN:VCALENDAR\r\n${events.join('\r\n')}\r\nEND:VCALENDAR`;

/** What each address answers: the text of a feed, or a problem. */
const web = new Map();
let opened = [];
const open = async (url) => {
  opened.push(url);
  const answer = web.get(url);
  if (typeof answer === 'function') return answer();
  return answer.startsWith('BEGIN') || answer.startsWith('<') ? { ok: true, bytes: Buffer.from(answer) } : { ok: false, problem: answer };
};
const clock = (when, more = {}) => readDue({ key, rpc: rpc(null), open, now: () => when ?? new Date(), ...more });
const now = (source, who = p.moderator) => readOne(source, { rpc: rpc(who), open });
let n = 0;
const add = async (answer, name = 'Clubs') => {
  const url = `https://feeds.example.com/${++n}.ics`;
  web.set(url, answer);
  return { url, id: await rpc(p.moderator)('add_source', { name, url, kind: 'ical' }) };
};
const say = (source, answer) => web.set(source.url, answer);
const report = async (id) => (await rpc(p.moderator)('source_report')).find((s) => s.id === id);
const events = (source) => db.admin('select e.id, e.title, e.status::text, e.city, e.venue, e.start_time_utc as at, e.created_by from public.events e where canonical_source_id = $1 order by start_time_utc, title', [source.id]);

before(async () => {
  db = await startPostgres();
  for (const name of ['member', 'moderator', 'admin']) p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  await db.admin("update public.profiles set role = display_name::public.app_role where display_name <> 'member'");
  key = (await db.admin("select value from private.secrets where name = 'reminder key'"))[0].value;
});
after(() => db?.stop());
beforeEach(async () => {
  await db.admin('delete from public.sources');
  await db.admin('delete from public.events');
  await db.admin('delete from private.rate_limits');
  opened = [];
});

describe('who may touch sources', () => {
  it('nobody but moderators and admins reads them', async () => {
    const source = await add(cal(event('a', 3)));
    await now(source.id);
    for (const who of [p.moderator, p.admin]) assert.equal((await rpc(who)('source_report')).length, 1);
    await refused(rpc(null)('source_report'));
    await refused(rpc(p.member)('source_report'));
    await refused(rpc(p.member)('feed_cancellations'));
    await refused(rpc(p.member)('event_origins'));
    assert.deepEqual((await rpc(p.moderator)('event_origins')).map((o) => o.source), ['Clubs']);
    for (const table of ['sources', 'source_events']) {
      await refused(db.as(null, `select 1 from public.${table}`));
      assert.deepEqual(await db.as(p.member, `select * from public.${table}`), []);
    }
  });
  it('nobody but moderators and admins changes them', async () => {
    const source = await add(cal(event('a', 3)));
    await now(source.id);
    const [e] = await events(source);
    for (const who of [null, p.member]) {
      const call = rpc(who);
      await refused(call('add_source', { name: 'x', url: 'https://x.example/', kind: 'ical' }));
      await refused(call('change_source', { source: source.id, new_name: 'x' }));
      await refused(call('delete_source', { source: source.id }));
      await refused(call('keep_event', { event: e.id }));
      await refused(call('claim_source', { source: source.id }));
      await refused(db.as(who, "insert into public.sources (name, type) values ('x', 'ical')"));
      await refused(db.as(who, "update public.sources set name = 'x'"));
      await refused(db.as(who, 'delete from public.sources'));
      await refused(db.as(who, 'update public.source_events set kept = true'));
    }
    // Moderators go through the functions too, so a state can only come from a read.
    await refused(db.as(p.moderator, "update public.sources set health_status = 'healthy'"));
    assert.equal((await report(source.id)).name, 'Clubs');
  });
  it('the importer needs the key, or a moderator', async () => {
    const source = await add(cal(event('a', 3)));
    const [claimed] = await rpc(p.moderator)('claim_source', { source: source.id });
    const answer = { ok: true, kind: 'ical', found: 0, skipped: {}, items: [] };
    for (const who of [null, p.member]) for (const wrong of ['wrong', '', null]) {
      await refused(rpc(who)('claim_source', { key: wrong }));
      await refused(rpc(who)('finish_source', { claim: claimed.claim, answer, key: wrong }));
    }
    await refused(rpc(p.moderator)('claim_source', { key: 'wrong' }));
    for (const inner of ['take_event', 'source_failed', 'may_read_source', 'start_importer']) assert.deepEqual(await db.admin("select r from unnest(array['anon', 'authenticated']) r, pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname = $1 and has_function_privilege(r, p.oid, 'execute')", [inner]), [], inner);
  });
  it('only takes https addresses, once each, and kinds that are built', async () => {
    const source = await add(cal());
    assert.equal(await rpc(p.moderator)('add_source', { name: 'Again', url: source.url, kind: 'rss' }), null);
    await assert.rejects(rpc(p.moderator)('add_source', { name: 'x', url: 'http://x.example/', kind: 'ical' }), { code: '23514' });
    await assert.rejects(rpc(p.moderator)('add_source', { name: 'x', url: 'https://x.example/', kind: 'scraper' }), { code: '23514' });
    await assert.rejects(rpc(p.moderator)('add_source', { name: ' ', url: 'https://x.example/', kind: 'ical' }), { code: '23514' });
  });
});

describe('bringing events in', () => {
  it('puts them in the review queue with their source, once, however often it runs', async () => {
    const source = await add(cal(event('a', 3, 'LOCATION:Banani\\, Dhaka'), event('b', 4), event('old', -4)));
    assert.deepEqual(await clock(), { worked: 1, failed: 0 });
    const first = await events(source);
    assert.deepEqual(first.map((e) => [e.title, e.status, e.city, e.created_by]), [['Event a', 'pending', 'dhaka', null], ['Event b', 'pending', null, null]]);
    for (const { waiting, found, added, skipped } of [await report(source.id)]) assert.deepEqual([waiting, found, added, skipped], ['2', 3, 2, { over: 1 }]);
    // A visitor does not see them yet.
    assert.deepEqual(await db.as(null, 'select slug from public.event_cards'), []);
    assert.deepEqual(await clock(new Date(Date.now() + 6 * HOUR)), { worked: 1, failed: 0 });
    assert.deepEqual(await now(source.id), { ok: true, added: 0, updated: 0, same: 0, cancelled: 0, broken: 0 });
    assert.deepEqual(await events(source), first);
    assert.equal(opened.length, 3);
    assert.equal((await db.admin("select count(*)::int as n from public.event_audit_log where action = 'CREATE' and changed_by = 'importer'"))[0].n >= 2, true);
  });
  it('gives a source to one run only, however many start at once', async () => {
    const sources = await Promise.all(Array.from({ length: 6 }, (_, i) => add(cal(event(`x${i}`, 3), event(`y${i}`, 4)))));
    const runs = await Promise.all([clock(), clock(), clock(), now(sources[0].id)]);
    assert.equal(opened.length, 6);
    assert.equal(new Set(opened).size, 6);
    assert.equal(runs.slice(0, 3).reduce((sum, r) => sum + r.worked, 0) + (runs[3] ? 1 : 0), 6);
    assert.equal((await db.admin('select count(*)::int as n from public.events'))[0].n, 12);
  });
  it('does not hand a source out twice, and ignores a caller that came back too late', async () => {
    const source = await add(cal(event('a', 3)));
    const claim = (at) => rpc(null)('claim_source', { key, at });
    const start = new Date();
    const [first] = await claim(start);
    assert.deepEqual(await claim(start), []);
    assert.equal(await now(source.id), null);
    // Ten minutes later the first caller counts as lost. That is a failure, and it is said.
    const [second] = await claim(new Date(start.getTime() + 11 * 60_000));
    assert.equal(second, undefined);
    assert.deepEqual([(await report(source.id)).state, (await report(source.id)).problem], ['failed', 'stopped']);
    const [third] = await claim(new Date(start.getTime() + 6 * HOUR));
    assert.notEqual(third.claim, first.claim);
    const answer = { ok: true, kind: 'ical', found: 0, skipped: {}, items: [] };
    assert.equal(await rpc(null)('finish_source', { key, claim: first.claim, answer }), null);
    assert.equal((await rpc(null)('finish_source', { key, claim: third.claim, answer })).ok, true);
    assert.equal(await rpc(null)('finish_source', { key, claim: third.claim, answer }), null);
  });
  it('updates one that still waits, but keeps what a moderator corrected', async () => {
    const source = await add(cal(event('a', 3, 'LOCATION:Main hall'), event('b', 5)));
    await now(source.id);
    await db.as(p.moderator, "update public.events set city = 'khulna', venue = 'Main hall, KUET', category_id = (select id from public.categories where slug = 'fests') where title = 'Event a'");
    say(source, cal(event('a', 4, 'SUMMARY:Event a, new day\r\nLOCATION:Small hall'), event('b', 5)));
    assert.equal((await now(source.id)).updated, 1);
    const [a] = await events(source);
    assert.deepEqual([a.title, a.at.getTime(), a.city, a.venue], ['Event a, new day', noon(4).getTime(), 'khulna', 'Main hall, KUET']);
    assert.equal((await now(source.id)).updated, 0);
  });
  it('leaves approved and rejected events alone', async () => {
    const source = await add(cal(event('yes', 3), event('no', 4)));
    await now(source.id);
    const [yes, no] = await events(source);
    assert.equal(await rpc(p.moderator)('review_event', { event: yes.id, approve: true }), 'done');
    assert.equal(await rpc(p.moderator)('review_event', { event: no.id, approve: false, reason: 'Not for us' }), 'done');
    const decided = await events(source);
    say(source, cal(event('yes', 6, 'SUMMARY:Changed'), event('no', 6, 'SUMMARY:Changed')));
    assert.equal((await now(source.id)).updated, 0);
    assert.deepEqual(await events(source), decided);
    // Even when the read began before the decision, and even when the event is gone altogether.
    const [claimed] = await rpc(null)('claim_source', { key, at: new Date(Date.now() + 7 * HOUR) });
    const row = { title: 'Forced', start_time_utc: noon(6), end_time_utc: noon(7), all_day: false, format: 'in_person', pricing: 'free', price_min_cents: 0, price_max_cents: 0, description: '', category: null };
    await db.admin('delete from public.events where id = $1', [no.id]);
    const items = ['yes', 'no'].map((id) => ({ id, series: id, slug: `forced-${id}`, hash: 'h', row }));
    assert.equal((await rpc(null)('finish_source', { key, claim: claimed.claim, answer: { ok: true, kind: 'ical', found: 2, skipped: {}, items } })).same, 2);
    assert.deepEqual((await events(source)).map((e) => [e.title, e.status]), [['Event yes', 'published']]);
  });
  it('suggests one date of a series at a time', async () => {
    const weekly = (first) => cal(event('w', first, 'RRULE:FREQ=WEEKLY'));
    const source = await add(weekly(2));
    await now(source.id);
    // Still waiting when its day has passed: the same entry moves on to the next one.
    const later = (days) => clock(new Date(Date.now() + days * DAY));
    await later(3);
    let all = await events(source);
    assert.deepEqual(all.map((e) => e.at.getTime()), [noon(9).getTime()]);
    // On the site: no other until it is over. Then the next one is suggested.
    await rpc(p.moderator)('review_event', { event: all[0].id, approve: true });
    say(source, weekly(3));
    await later(4);
    assert.equal((await events(source)).length, 1);
    say(source, weekly(2));
    await later(10);
    all = await events(source);
    assert.deepEqual(all.map((e) => [e.at.getTime(), e.status]), [[noon(9).getTime(), 'published'], [noon(16).getTime(), 'pending']]);
    // Turned down: the series does not come back.
    await rpc(p.moderator)('review_event', { event: all[1].id, approve: false, reason: 'Enough of these' });
    await later(17);
    assert.equal((await events(source)).length, 2);
  });
  it('stops at 200, and one that cannot be stored does not hold up the others', async () => {
    const source = await add(cal(...Array.from({ length: 205 }, (_, i) => event(`m${i}`, 1 + (i % 100)))));
    assert.deepEqual([(await now(source.id)).added, (await report(source.id)).skipped], [200, { tooMany: 5 }]);
    assert.deepEqual([(await now(source.id)).added, (await report(source.id)).skipped], [5, {}]);
    const [claimed] = await rpc(p.moderator)('claim_source', { source: source.id });
    const row = { title: 'Good', start_time_utc: noon(6), end_time_utc: noon(7), all_day: false, format: 'in_person', pricing: 'free', price_min_cents: 0, price_max_cents: 0, description: '', category: 'meetups' };
    const items = [{ id: '1', series: '1', slug: 's1', hash: 'h', row: { ...row, title: 'x'.repeat(300) } }, { id: '2', series: '2', slug: 's2', hash: 'h', row: { ...row, format: 'nonsense' } }, { id: '3', series: '3', slug: 's3', hash: 'h', row }];
    const answer = { ok: true, kind: 'ical', found: 3, skipped: {}, items };
    await assert.rejects(rpc(p.moderator)('finish_source', { claim: claimed.claim, answer: { ...answer, items: Array(201).fill(items[2]) } }), { code: '22023' });
    const outcome = await rpc(p.moderator)('finish_source', { claim: claimed.claim, answer });
    assert.deepEqual([outcome.added, outcome.broken, (await report(source.id)).skipped], [1, 2, { broken: 2 }]);
  });
});

describe('something that is called off', () => {
  it('leaves the queue when nobody has decided, and tells moderators when it is on the site', async () => {
    const off = 'STATUS:CANCELLED';
    const source = await add(cal(event('a', 3), event('b', 4)));
    await now(source.id);
    const [a] = await events(source);
    await rpc(p.moderator)('review_event', { event: a.id, approve: true });
    say(source, cal(event('a', 3, off), event('b', 4, off)));
    assert.equal((await now(source.id)).cancelled, 2);
    // Not cancelled here: that is for a moderator to do.
    assert.deepEqual((await events(source)).map((e) => [e.title, e.status]), [['Event a', 'published']]);
    const list = () => rpc(p.moderator)('feed_cancellations');
    assert.deepEqual((await list()).map((c) => [c.title, c.source]), [['Event a', 'Clubs']]);
    await now(source.id);
    assert.equal((await list()).length, 1);
    assert.equal(await rpc(p.moderator)('keep_event', { event: a.id }), true);
    await now(source.id);
    assert.deepEqual(await list(), []);
    // On again, then off again: that is news again.
    say(source, cal(event('a', 3)));
    await now(source.id);
    say(source, cal(event('a', 3, off)));
    await now(source.id);
    assert.equal((await list()).length, 1);
    await db.as(p.moderator, "update public.events set status = 'cancelled' where id = $1", [a.id]);
    assert.deepEqual(await list(), []);
  });
});

describe('the state of a source', () => {
  it('is empty until it has been read', async () => {
    const source = await add(cal(event('a', 3)));
    const s = await report(source.id);
    assert.deepEqual([s.state, s.last_run_at, s.found, s.reading], [null, null, null, false]);
    await rpc(p.moderator)('claim_source', { source: source.id });
    assert.deepEqual([(await report(source.id)).state, (await report(source.id)).reading], [null, true]);
  });
  it('says what is true after each read', async () => {
    const source = await add(cal(event('a', 3)));
    const look = async () => { const s = await report(source.id); return [s.state, s.problem, s.failures]; };
    await now(source.id);
    assert.deepEqual(await look(), ['healthy', null, 0]);
    for (const [problem, text] of [['timeout', 'timeout'], ['missing', 'missing'], ['notFeed', '<html></html>']]) {
      say(source, text);
      assert.deepEqual(await now(source.id), { ok: false, problem });
    }
    assert.deepEqual(await look(), ['failed', 'notFeed', 3]);
    const worked = (await report(source.id)).last_success_at;
    // It works again, but not for long enough to be trusted: three of the last five reads failed.
    say(source, cal(event('a', 3)));
    for (let i = 0; i < 4; i++) {
      await now(source.id);
      assert.deepEqual(await look(), ['degraded', null, 0], `read ${i + 1}`);
    }
    await now(source.id);
    assert.deepEqual(await look(), ['healthy', null, 0]);
    assert.ok((await report(source.id)).last_success_at > worked);
    say(source, cal(event('gone', -9), event('gone2', -8)));
    await now(source.id);
    assert.deepEqual([...(await look()), (await report(source.id)).skipped], ['degraded', null, 0, { over: 2 }]);
    // An empty calendar is a working calendar.
    say(source, cal());
    await now(source.id);
    assert.deepEqual([...(await look()), (await report(source.id)).found], ['healthy', null, 0, 0]);
  });
  it('waits longer after several failures in a row', async () => {
    const source = await add('unreachable');
    let at = new Date();
    const waits = [];
    for (let i = 0; i < 6; i++) {
      assert.deepEqual(await clock(at), { worked: 0, failed: 1 });
      const next = (await report(source.id)).next_run_at;
      waits.push(Math.round((next - at) / HOUR));
      assert.deepEqual(await clock(new Date(next - 60_000)), { worked: 0, failed: 0 });
      at = new Date(next);
    }
    assert.deepEqual(waits, [5, 5, 11, 23, 47, 47]);
    // A moderator does not have to wait.
    say(source, cal(event('a', 3)));
    assert.equal((await now(source.id)).ok, true);
    assert.equal((await report(source.id)).failures, 0);
  });
  it('is not read while it is off, and the clock leaves a mark when it calls', async () => {
    const source = await add(cal(event('a', 3)));
    await rpc(p.moderator)('change_source', { source: source.id, active: false });
    assert.deepEqual(await clock(), { worked: 0, failed: 0 });
    const s = await report(source.id);
    assert.deepEqual([s.active, s.state], [false, null]);
    await rpc(p.moderator)('change_source', { source: source.id, active: true, new_name: ' New name ' });
    assert.equal((await report(source.id)).name, 'New name');
    assert.deepEqual(await clock(), { worked: 1, failed: 0 });
    assert.ok((await rpc(p.moderator)('last_calls')).some((c) => c.name === 'importer'));
  });
});

describe('deleting a source', () => {
  it('takes its waiting events along and leaves the published ones', async () => {
    const source = await add(cal(event('a', 3), event('b', 4), event('c', 5)));
    const other = await add(cal(event('a', 3)));
    await now(source.id);
    await now(other.id);
    const [a] = await events(source);
    await rpc(p.moderator)('review_event', { event: a.id, approve: true });
    const [claimed] = await rpc(p.moderator)('claim_source', { source: source.id });
    assert.equal(await rpc(p.moderator)('delete_source', { source: source.id }), 2);
    assert.deepEqual((await db.admin('select status::text, canonical_source_id as source from public.events order by status')).map((e) => [e.status, e.source]).sort(), [['pending', other.id], ['published', null]]);
    // The read that was going on has nowhere to put anything.
    assert.equal(await rpc(p.moderator)('finish_source', { claim: claimed.claim, answer: { ok: true, kind: 'ical', found: 0, skipped: {}, items: [] } }), null);
    assert.equal(await rpc(p.moderator)('delete_source', { source: source.id }), null);
  });
});

it('the clock can only be pointed at an https address', async () => {
  await assert.rejects(db.admin("select private.start_importer('http://x.example')"), /address of the site/);
});
