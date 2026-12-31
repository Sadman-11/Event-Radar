/** Reminders with a clock that the test moves: planned at the right time, sent once, and following a changed event. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import '../alias.mjs';
import { startPostgres } from './local-postgres.mjs';

const { applyQuietHours } = await import('../../shared/reminders/quiet-hours.ts');

let db, key;
const p = {};
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/** A day in Dhaka, `days` from now, at that time. */
const at = (days, clock) => new Date(`${new Date(Date.now() + 6 * HOUR + days * DAY).toISOString().slice(0, 10)}T${clock}:00+06:00`);
const plus = (d, ms) => new Date(d.getTime() + ms);
const claim = async (when, { mail = 100, batch = 50, using = key } = {}) => db.as(null, 'select * from public.claim_reminders($1, $2, $3, $4)', [using, batch, mail, when]);
const finish = (rows, when, ok = true, gone = []) => db.as(null, 'select public.finish_reminders($1, $2, $3, $4)', [key, JSON.stringify(rows.map((r) => ({ id: r.id, ok, ...(ok ? {} : { error: 'It broke' }) }))), gone, when]);
const plan = async (who, event) => (await db.admin(`select kind::text, channel::text, offset_minutes, send_at, status::text from public.reminders where user_id = $1 and (event_id = $2 or private_date_id = $2) order by send_at, channel, kind`, [who, event]));
const pushes = async (...a) => (await plan(...a)).filter((r) => r.channel === 'push');
const addEvent = async (starts, more = {}) => (await db.admin(`insert into public.events (slug, title, status, team_id, all_day, start_time_utc, end_time_utc) values (gen_random_uuid()::text, 'KUET BitFest', 'published', $1, $2, $3, $4) returning id`, [p.team, more.allDay ?? false, starts, plus(starts, 3 * HOUR)]))[0].id;
const go = (who, event, on = true) => db.as(who, 'select public.set_going($1, $2)', [event, on]);
const clear = () => db.admin('delete from public.events; delete from public.private_dates; delete from public.reminders').catch(async () => { for (const t of ['events', 'private_dates', 'reminders']) await db.admin(`delete from public.${t}`); });

before(async () => {
  db = await startPostgres();
  for (const name of ['rafi', 'nadia', 'loner']) p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  p.team = Object.values((await db.as(p.rafi, "select public.create_team('Robo team')"))[0])[0];
  await db.admin("insert into public.team_members (team_id, user_id) values ($1, $2)", [p.team, p.nadia]);
  key = (await db.admin("select value from private.secrets where name = 'reminder key'"))[0].value;
  for (const who of [p.rafi, p.nadia]) await db.as(who, "select public.add_push($1, 'k', 'a')", [`https://push.example.com/${who}`]);
});
after(() => db?.stop());

describe('when a reminder goes out', () => {
  it('follows the same quiet hours as the app, for every hour of the day', async () => {
    const cases = [];
    for (let h = 0; h < 48; h++) for (const m of [0, 1, 59]) for (const ahead of [0, 30, 120, 1440]) cases.push([plus(at(3, '00:00'), h * HOUR + m * MIN), ahead]);
    const rows = await db.admin('select private.quiet_time(d, s) as t from unnest($1::timestamptz[], $2::timestamptz[]) with ordinality as x(d, s, n) order by n', [cases.map(([d]) => d), cases.map(([d, a]) => plus(d, a * MIN))]);
    cases.forEach(([due, ahead], i) => assert.equal(rows[i].t.getTime(), applyQuietHours(due.getTime(), due.getTime() + ahead * MIN), `${due.toISOString()} ${ahead}`));
  });
  it('is one day and two hours before, unless somebody chooses otherwise', async () => {
    const start = at(5, '15:00');
    const event = await addEvent(start);
    await go(p.rafi, event);
    assert.deepEqual((await pushes(p.rafi, event)).map((r) => [r.offset_minutes, r.send_at.getTime()]), [[1440, start - DAY], [120, start - 2 * HOUR]]);
    await db.as(p.rafi, 'select public.set_reminders($1, $2)', [event, [0]]);
    assert.deepEqual((await pushes(p.rafi, event)).map((r) => r.offset_minutes), [0]);
    assert.deepEqual((await db.as(p.rafi, 'select public.my_reminders($1) as m', [event]))[0].m, [0]);
    await go(p.rafi, event, false);
    assert.deepEqual(await plan(p.rafi, event), []);
    await assert.rejects(db.as(p.rafi, 'select public.set_reminders($1, $2)', [event, [0]]));
  });
  it('keeps one of two that land on the same minute, and none that are over', async () => {
    const early = await addEvent(at(4, '07:30'));
    await go(p.rafi, early);
    await db.as(p.rafi, 'select public.set_reminders($1, $2)', [early, [120, 60, 60]]);
    assert.deepEqual((await pushes(p.rafi, early)).map((r) => [r.offset_minutes, r.send_at.getTime()]), [[120, at(3, '22:45').getTime()]]);
    const soon = await addEvent(plus(new Date(), 90 * MIN));
    await go(p.rafi, soon);
    assert.deepEqual(await plan(p.rafi, soon), []);
  });
  it('treats an event that lasts all day as starting in the morning', async () => {
    const event = await addEvent(at(5, '00:00'), { allDay: true });
    await go(p.rafi, event);
    assert.deepEqual((await pushes(p.rafi, event)).map((r) => r.send_at.getTime()), [at(4, '09:00').getTime(), at(5, '07:00').getTime()]);
  });
  it('covers private dates, and follows them', async () => {
    const start = at(6, '09:00');
    const [{ id }] = await db.as(p.loner, "insert into public.private_dates (title, starts_at) values ('CSE 246 midterm', $1) returning id", [start]);
    assert.deepEqual((await pushes(p.loner, id)).map((r) => r.send_at.getTime()), [start - DAY, start - 2 * HOUR]);
    await db.as(p.loner, 'update public.private_dates set starts_at = $1, offsets = $2 where id = $3', [plus(start, DAY), [1440], id]);
    assert.deepEqual((await pushes(p.loner, id)).map((r) => r.send_at.getTime()), [start.getTime()]);
    await db.as(p.loner, 'delete from public.private_dates where id = $1', [id]);
    assert.deepEqual(await plan(p.loner, id), []);
  });
});

describe('sending', () => {
  it('needs the key', async () => {
    for (const using of ['wrong', '', null]) await assert.rejects(claim(new Date(), { using }), { code: '42501' });
    await assert.rejects(db.as(p.rafi, "select public.finish_reminders('x', '[]')"), { code: '42501' });
    await assert.rejects(db.as(null, "select * from public.push_keys('x')"), { code: '42501' });
    await assert.rejects(db.as(p.rafi, 'select value from private.secrets'), { code: '42501' });
  });
  it('gives each reminder to one caller only, however many call at once', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    for (const who of [p.rafi, p.nadia]) await go(who, event);
    const due = plus(start, -DAY + MIN);
    assert.deepEqual(await claim(plus(due, -2 * MIN)), []);
    const calls = await Promise.all(Array.from({ length: 8 }, () => claim(due, { batch: 1 })));
    const got = calls.flat();
    assert.equal(new Set(got.map((r) => r.id)).size, got.length);
    got.push(...(await claim(due)));
    assert.equal(got.length, 4);
    assert.deepEqual(got.map((r) => r.channel).sort(), ['email', 'email', 'push', 'push']);
    const push = got.find((r) => r.channel === 'push');
    assert.deepEqual([push.title, push.kind, push.offset_minutes, push.subscriptions.length, push.starts_at.getTime()], ['KUET BitFest', 'reminder', 1440, 1, start.getTime()]);
    assert.ok(got.filter((r) => r.channel === 'email').every((r) => r.subscriptions.length === 0 && r.email.endsWith('@example.com')));
    await finish(got, due);
    for (const later of [5 * MIN, HOUR, 20 * HOUR]) assert.deepEqual(await claim(plus(due, later)), []);
  });
  it('tries again a little later, three times, and then gives up and says why', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    await go(p.rafi, event);
    let clock = plus(start, -2 * HOUR);
    await db.admin("delete from public.reminders where channel = 'email' or offset_minutes = 1440");
    for (const wait of [5, 10]) {
      const rows = await claim(clock);
      assert.equal(rows.length, 1);
      await finish(rows, clock, false);
      assert.deepEqual(await claim(plus(clock, (wait - 1) * MIN)), []);
      clock = plus(clock, wait * MIN);
    }
    await finish(await claim(clock), clock, false);
    assert.deepEqual(await claim(plus(clock, HOUR)), []);
    assert.deepEqual(await db.admin('select status::text, attempts, last_error from public.reminders where event_id = $1', [event]), [{ status: 'failed', attempts: 3, last_error: 'It broke' }]);
  });
  it('never sends an email twice when the sender vanishes halfway', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    await go(p.rafi, event);
    const clock = plus(start, -DAY);
    assert.equal((await claim(clock)).length, 2);
    const again = await claim(plus(clock, 11 * MIN));
    assert.deepEqual(again.map((r) => r.channel), ['push']);
    assert.equal((await db.admin("select status::text from public.reminders where event_id = $1 and channel = 'email' and offset_minutes = 1440", [event]))[0].status, 'failed');
  });
  it('stays under the daily limit for emails, and sends the rest the next day', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    for (const who of [p.rafi, p.nadia]) await go(who, event);
    const clock = plus(start, -DAY);
    const first = await claim(clock, { mail: 1 });
    assert.equal(first.filter((r) => r.channel === 'email').length, 1);
    await finish(first, clock);
    assert.deepEqual(await claim(plus(clock, HOUR), { mail: 1 }), []);
  });
  it('skips what nobody can receive', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    await db.admin('insert into public.team_members (team_id, user_id) values ($1, $2) on conflict do nothing', [p.team, p.loner]);
    await go(p.loner, event);
    await db.as(p.loner, 'update public.profiles set email_reminders = false where id = $1', [p.loner]);
    assert.deepEqual(await claim(plus(start, -DAY)), []);
    assert.deepEqual((await plan(p.loner, event)).filter((r) => r.offset_minutes === 1440).map((r) => r.status), ['skipped', 'skipped']);
  });
  it('drops a device that is gone, and reminders whose event has begun', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    await go(p.nadia, event);
    assert.deepEqual(await claim(plus(start, HOUR)), []);
    assert.ok((await plan(p.nadia, event)).every((r) => r.status === 'skipped'));
    const [{ id }] = await db.admin('select id from public.push_subscriptions where user_id = $1', [p.nadia]);
    await finish([], new Date(), true, [id]);
    assert.equal((await db.admin('select count(*)::int as n from public.push_subscriptions where user_id = $1', [p.nadia]))[0].n, 0);
    await db.as(p.nadia, "select public.add_push($1, 'k', 'a')", [`https://push.example.com/${p.nadia}`]);
  });
});

describe('when an event changes', () => {
  it('moves the reminders, reminds again about a new day, and tells everyone once', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    for (const who of [p.rafi, p.nadia]) await go(who, event);
    const clock = plus(start, -DAY);
    await finish(await claim(clock), clock);
    // Rafi moves it two days later. He knows, so only Nadia is told.
    const moved = plus(start, 2 * DAY);
    await db.as(p.rafi, 'update public.events set start_time_utc = $1, end_time_utc = $2 where id = $3', [moved, plus(moved, 3 * HOUR), event]);
    assert.deepEqual((await pushes(p.nadia, event)).filter((r) => r.kind === 'reminder').map((r) => [r.offset_minutes, r.send_at.getTime(), r.status]), [[1440, moved - DAY, 'waiting'], [120, moved - 2 * HOUR, 'waiting']]);
    assert.equal((await pushes(p.rafi, event)).filter((r) => r.kind === 'moved').length, 0);
    const news = await claim(plus(new Date(), 9 * HOUR));
    assert.deepEqual(news.map((r) => [r.kind, r.channel]).sort(), [['moved', 'email'], ['moved', 'push']]);
    assert.equal(news[0].previous_starts_at.getTime(), start.getTime());
    await finish(news, new Date());
    assert.deepEqual(await claim(plus(new Date(), 10 * HOUR)), []);
    // The new reminder arrives, once.
    const again = await claim(plus(moved, -DAY));
    assert.equal(again.length, 4);
    await finish(again, plus(moved, -DAY));
    assert.deepEqual(await claim(plus(moved, -DAY + HOUR)), []);
  });
  it('drops them when it is cancelled, and says so once', async () => {
    await clear();
    const start = at(5, '15:00');
    const event = await addEvent(start);
    for (const who of [p.rafi, p.nadia]) await go(who, event);
    await db.as(p.rafi, "update public.events set status = 'cancelled' where id = $1", [event]);
    assert.deepEqual((await plan(p.nadia, event)).map((r) => r.kind), ['cancelled', 'cancelled']);
    assert.deepEqual(await plan(p.rafi, event), []);
    const news = await claim(plus(new Date(), 9 * HOUR));
    assert.deepEqual([...new Set(news.map((r) => r.kind))], ['cancelled']);
    await finish(news, new Date());
    assert.deepEqual(await claim(plus(start, -2 * HOUR)), []);
    // Back on again before anyone else hears: the reminders return.
    await db.as(p.rafi, "update public.events set status = 'published' where id = $1", [event]);
    assert.equal((await pushes(p.nadia, event)).filter((r) => r.kind === 'reminder').length, 2);
  });
  it('lets news wait until the morning', async () => {
    for (const [now, then] of [['23:30', [1, '07:00']], ['03:00', [0, '07:00']], ['12:00', [0, '12:00']]]) {
      const [{ t }] = await db.admin('select private.quiet_morning($1) as t', [at(2, now)]);
      assert.equal(t.getTime(), at(2 + then[0], then[1]).getTime(), now);
    }
  });
});

describe('devices and emails', () => {
  it('moves a browser to whoever signs in on it, and keeps ten at most', async () => {
    const shared = 'https://push.example.com/shared';
    await db.as(p.rafi, "select public.add_push($1, 'k', 'a')", [shared]);
    await db.as(p.nadia, "select public.add_push($1, 'k', 'a')", [shared]);
    assert.deepEqual((await db.admin('select user_id from public.push_subscriptions where endpoint = $1', [shared])).map((r) => r.user_id), [p.nadia]);
    for (let i = 0; i < 12; i++) await db.as(p.loner, "select public.add_push($1, 'k', 'a')", [`https://push.example.com/loner-${i}`]);
    assert.equal((await db.admin('select count(*)::int as n from public.push_subscriptions where user_id = $1', [p.loner]))[0].n, 10);
    await assert.rejects(db.as(p.rafi, "insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://x.example.com', 'k', 'a')"), { code: '42501' });
  });
  it('turns emails off with the link from an email, and nobody can read that link', async () => {
    const [{ unsubscribe_token: token }] = await db.admin('select unsubscribe_token from public.profiles where id = $1', [p.rafi]);
    const use = async (t, stop) => (await db.as(null, 'select public.unsubscribe($1, $2) as done', [t, stop]))[0].done;
    assert.equal(await use(token, true), true);
    assert.equal((await db.admin('select email_reminders from public.profiles where id = $1', [p.rafi]))[0].email_reminders, false);
    assert.equal(await use(token, false), true);
    assert.equal(await use('00000000-0000-0000-0000-000000000000', true), false);
    await assert.rejects(db.as(p.nadia, 'select unsubscribe_token from public.profiles'), { code: '42501' });
    await assert.rejects(db.as(p.nadia, 'select offsets from public.rsvps'), { code: '42501' });
  });
  it('keeps the first pair of push keys', async () => {
    const keys = (a, b) => db.as(null, 'select * from public.push_keys($1, $2, $3)', [key, a, b]);
    assert.deepEqual(await keys(null, null), []);
    assert.deepEqual(await keys('pub', 'priv'), [{ public_key: 'pub', private_key: 'priv' }]);
    assert.deepEqual(await keys('other', 'pair'), [{ public_key: 'pub', private_key: 'priv' }]);
    assert.equal((await db.as(null, 'select public.push_public_key() as k'))[0].k, 'pub');
  });
});
