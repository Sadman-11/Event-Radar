/** Reviewing, merging, looking back, undoing and giving roles, tried by the people who may and the people who may not. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { startPostgres } from './local-postgres.mjs';

let db;
const p = {};
const soon = "now() + interval '5 days', now() + interval '5 days 3 hours'";
const call = async (who, sql, values) => Object.values((await db.as(who, `select ${sql} as answer`, values))[0])[0];
const refused = (promise) => assert.rejects(promise, { code: '42501' });
const event = async (id) => (await db.admin('select *, start_time_utc as starts from public.events where id = $1', [id]))[0];
let n = 0;
const send = async (who, title = 'Photo walk') => (await db.as(who, `insert into public.events (slug, title, status, start_time_utc, end_time_utc) values ($1, $2, 'pending', ${soon}) returning id`, [`event-${++n}`, title]))[0].id;
const told = async (who, id) => (await db.admin('select kind::text, channel::text, note from public.reminders where user_id = $1 and event_id = $2 and kind <> $3 order by kind, channel', [who, id, 'reminder']));

before(async () => {
  db = await startPostgres();
  for (const name of ['member', 'other', 'moderator', 'admin', 'admin2'])
    p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  await db.admin("update public.profiles set role = 'moderator' where display_name = 'moderator'");
  await db.admin("update public.profiles set role = 'admin' where display_name = 'admin'");
});
after(() => db?.stop());

describe('reviewing', () => {
  it('is for moderators', async () => {
    const id = await send(p.member);
    for (const who of [null, p.member, p.other]) await refused(call(who, 'public.review_event($1, true)', [id]));
    assert.equal((await event(id)).status, 'pending');
  });
  it('puts an event on the site and tells its sender, once', async () => {
    const id = await send(p.member);
    assert.equal(await call(p.moderator, 'public.review_event($1, true)', [id]), 'done');
    assert.equal((await db.as(null, 'select count(*)::int as n from public.event_cards where id = $1', [id]))[0].n, 1);
    assert.deepEqual((await told(p.member, id)).map((r) => [r.kind, r.channel]), [['approved', 'email'], ['approved', 'push']]);
    assert.equal(await call(p.admin, 'public.review_event($1, false, $2)', [id, 'Too late']), 'gone');
  });
  it('needs a reason to turn one down, which only its sender and moderators can read', async () => {
    const id = await send(p.member);
    assert.equal(await call(p.moderator, "public.review_event($1, false, ' ')", [id]), 'reason');
    assert.equal(await call(p.moderator, 'public.review_event($1, false, $2)', [id, 'The link is broken.']), 'done');
    assert.equal(await call(p.member, 'public.review_note($1)', [id]), 'The link is broken.');
    assert.equal(await call(p.moderator, 'public.review_note($1)', [id]), 'The link is broken.');
    assert.equal(await call(p.other, 'public.review_note($1)', [id]), null);
    await refused(db.as(p.other, 'select review_note from public.events'));
    assert.deepEqual([...new Set((await told(p.member, id)).map((r) => r.note))], ['The link is broken.']);
    assert.equal((await db.as(null, 'select count(*)::int as n from public.event_cards where id = $1', [id]))[0].n, 0);
  });
  it('never reaches a team’s event', async () => {
    const team = await call(p.member, "public.create_team('Robo team')");
    const [{ id }] = await db.as(p.member, `insert into public.events (slug, title, status, team_id, start_time_utc, end_time_utc) values ('team-only', 'Secret plan', 'published', $1, ${soon}) returning id`, [team]);
    assert.equal(await call(p.admin, 'public.review_event($1, false, $2)', [id, 'No']), 'gone');
    const open = await send(p.other, 'Secret plan');
    assert.equal(await call(p.admin, "public.merge_events($1, $2, '{}')", [open, id]), 'gone');
    await db.as(p.member, "update public.events set title = 'Other plan' where id = $1", [id]);
    assert.deepEqual(await db.as(p.admin, 'select * from public.history(null, $1)', [id]), []);
  });
});

describe('history', () => {
  it('writes down who changed what, and shows it to moderators only', async () => {
    const id = await send(p.member, 'Rust meetup');
    await db.as(p.moderator, "update public.events set title = 'Rust meetup, Banani', is_featured = true where id = $1", [id]);
    const rows = await db.as(p.moderator, 'select * from public.history(null, $1)', [id]);
    assert.deepEqual(rows.map((r) => [r.action, r.who]), [['UPDATE', 'moderator'], ['CREATE', 'member']]);
    assert.deepEqual(rows[0].changes, { title: ['Rust meetup', 'Rust meetup, Banani'], is_featured: [false, true] });
    await refused(db.as(p.member, 'select * from public.history()'));
    await refused(db.as(null, 'select * from public.history()'));
    // Somebody going is not a change to the event.
    await call(p.moderator, 'public.review_event($1, true)', [id]);
    const before = (await db.as(p.moderator, 'select * from public.history(null, $1)', [id])).length;
    await db.as(p.other, 'select public.set_going($1, true)', [id]);
    assert.equal((await db.as(p.moderator, 'select * from public.history(null, $1)', [id])).length, before);
  });
  it('takes back the latest change, and only that one', async () => {
    const id = await send(p.member, 'Go meetup');
    await db.as(p.moderator, "update public.events set title = 'First' where id = $1", [id]);
    await db.as(p.moderator, "update public.events set title = 'Second', venue = 'Hall' where id = $1", [id]);
    const [second, first] = await db.as(p.moderator, 'select * from public.history(null, $1)', [id]);
    assert.deepEqual([second.can_undo, first.can_undo], [true, false]);
    await refused(call(p.member, 'public.undo_change($1)', [second.id]));
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [first.id]), 'newer');
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [second.id]), 'done');
    const now = await event(id);
    assert.deepEqual([now.title, now.venue], ['First', null]);
    // Taking something back is a change too, and can be taken back.
    const [undo] = await db.as(p.moderator, 'select * from public.history(null, $1)', [id]);
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [undo.id]), 'done');
    assert.equal((await event(id)).title, 'Second');
  });
  it('takes back a new last day to register, and leaves one alone that an old entry knows nothing about', async () => {
    const id = await send(p.member, 'Zig meetup');
    await db.as(p.moderator, "update public.events set register_by = '2027-01-05T17:59:00Z' where id = $1", [id]);
    await db.as(p.moderator, "update public.events set register_by = '2027-01-08T17:59:00Z' where id = $1", [id]);
    const latest = async () => (await db.as(p.moderator, 'select * from public.history(null, $1)', [id]))[0];
    assert.deepEqual(Object.keys((await latest()).changes), ['register_by']);
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [(await latest()).id]), 'done');
    assert.equal((await event(id)).register_by.toISOString(), '2027-01-05T17:59:00.000Z');
    const last = (await latest()).id;
    await db.admin("update public.event_audit_log set snapshot_json = snapshot_json - 'register_by' where id = $1", [last]);
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [last]), 'done');
    assert.equal((await event(id)).register_by.toISOString(), '2027-01-05T17:59:00.000Z');
  });
  it('undoes an approval', async () => {
    const id = await send(p.member, 'Approved by mistake');
    await call(p.moderator, 'public.review_event($1, true)', [id]);
    const [last] = await db.as(p.moderator, 'select * from public.history(null, $1)', [id]);
    assert.equal(await call(p.moderator, 'public.undo_change($1)', [last.id]), 'done');
    assert.equal((await event(id)).status, 'pending');
  });
});

describe('merging two entries', () => {
  it('keeps the chosen details, the people who are going, and the old address', async () => {
    const keep = await send(p.member, 'Old Dhaka photo walk');
    const other = await send(p.other, 'Photo walk, Old Dhaka');
    for (const id of [keep, other]) await call(p.moderator, 'public.review_event($1, true)', [id]);
    await db.as(p.member, 'select public.set_going($1, true)', [keep]);
    for (const who of [p.member, p.other]) await db.as(who, 'select public.set_going($1, true)', [other]);
    await db.as(p.other, 'select public.set_reminders($1, $2)', [other, [0]]);
    await db.as(p.admin, 'insert into public.saved_events (event_id) values ($1)', [other]);
    await refused(call(p.member, "public.merge_events($1, $2, '{}')", [keep, other]));
    assert.equal(await call(p.moderator, "public.merge_events($1, $1, '{}')", [keep]), 'same');
    assert.equal(await call(p.moderator, 'public.merge_events($1, $2, $3)', [keep, other, JSON.stringify({ venue: 'River gate', price_min_cents: 20000, price_max_cents: 50000, status: 'archived', team_id: p.member })]), 'done');
    const [k, o] = [await event(keep), await event(other)];
    assert.deepEqual([k.title, k.venue, k.pricing, k.price_max_cents, k.status, k.going_count, k.team_id], ['Old Dhaka photo walk', 'River gate', 'paid', 50000, 'published', 2, null]);
    assert.deepEqual([o.status, o.merged_into, o.going_count], ['archived', keep, 0]);
    assert.equal((await db.admin('select offsets from public.rsvps where event_id = $1 and user_id = $2', [keep, p.other]))[0].offsets.join(), '0');
    assert.equal((await db.admin("select count(*)::int as n from public.reminders where event_id = $1 and kind = 'reminder' and status = 'waiting'", [other]))[0].n, 0);
    assert.equal((await db.admin("select count(*)::int as n from public.reminders where event_id = $1 and user_id = $2 and kind = 'reminder'", [keep, p.other]))[0].n, 2);
    assert.deepEqual(await db.as(null, 'select old_slug, new_slug from public.event_slug_redirects'), [{ old_slug: o.slug, new_slug: k.slug }]);
    assert.equal(await call(p.moderator, "public.merge_events($1, $2, '{}')", [keep, other]), 'gone');
  });
  it('keeps the last day to register that one of them has', async () => {
    const [keep, other, third] = [await send(p.member, 'CTF night'), await send(p.other, 'Night CTF'), await send(p.other, 'CTF at night')];
    await db.admin("update public.events set register_by = '2027-01-05T17:59:00Z' where id = $1", [other]);
    await db.admin("update public.events set register_by = '2027-01-07T17:59:00Z' where id = $1", [third]);
    assert.equal(await call(p.moderator, "public.merge_events($1, $2, '{}')", [keep, other]), 'done');
    assert.equal((await event(keep)).register_by.toISOString(), '2027-01-05T17:59:00.000Z');
    assert.equal(await call(p.moderator, 'public.merge_events($1, $2, $3)', [keep, third, JSON.stringify({ register_by: '2027-01-07T17:59:00Z' })]), 'done');
    assert.equal((await event(keep)).register_by.toISOString(), '2027-01-07T17:59:00.000Z');
  });
  it('turns a waiting one into the one on the site, and tells its sender', async () => {
    const live = await send(p.member, 'CTF night');
    await call(p.moderator, 'public.review_event($1, true)', [live]);
    const again = await send(p.other, 'CTF night 2027');
    assert.equal(await call(p.moderator, "public.merge_events($1, $2, '{}')", [live, again]), 'done');
    assert.deepEqual([...new Set((await told(p.other, again)).map((r) => r.kind))], ['approved']);
  });
});

describe('reminders, for moderators', () => {
  it('are numbers and reasons, never whose or what for', async () => {
    await db.as(p.member, "insert into public.private_dates (title, starts_at) values ('CSE 246 midterm', now() + interval '9 days')");
    await db.admin("update public.reminders set status = 'failed', last_error = '503 Busy', attempts = 3 where private_date_id is not null and offset_minutes = 120 and channel = 'push'");
    const report = await db.as(p.moderator, 'select * from public.reminder_report()');
    assert.ok(report.some((r) => r.status === 'failed' && r.channel === 'push' && Number(r.n) === 1));
    const [failed] = await db.as(p.moderator, 'select * from public.failed_reminders()');
    assert.deepEqual(Object.keys(failed).sort(), ['attempts', 'channel', 'id', 'kind', 'reason', 'send_at']);
    assert.ok(!JSON.stringify([report, failed]).includes('246'));
    for (const sql of ['select * from public.reminder_report()', 'select * from public.failed_reminders()', 'select * from public.last_calls()']) await refused(db.as(p.member, sql));
    await refused(call(p.member, 'public.retry_reminder($1)', [failed.id]));
    assert.equal(await call(p.moderator, 'public.retry_reminder($1)', [failed.id]), true);
    assert.equal(await call(p.moderator, 'public.retry_reminder($1)', [failed.id]), false);
  });
  it('carry the reason for turning something down, and leave a trace of the clock', async () => {
    const [{ value: key }] = await db.admin("select value from private.secrets where name = 'reminder key'");
    await db.as(p.member, "select public.add_push('https://push.example.com/member', 'k', 'a')");
    const rows = await db.as(null, "select * from public.claim_reminders($1, 50, 100, now() + interval '9 hours')", [key]);
    const no = rows.find((r) => r.kind === 'rejected');
    assert.equal(no.note, 'The link is broken.');
    assert.equal((await db.as(p.moderator, 'select * from public.last_calls()'))[0].name, 'reminders');
    await refused(db.as(null, "select * from public.claim_reminders('wrong', 50, 100)"));
    await refused(db.as(p.admin, "select * from private.claim_reminders_without_notes($1, 1, 1, now())", [key]));
  });
});

describe('people', () => {
  it('are for admins, and there is always one admin left', async () => {
    for (const who of [null, p.member, p.moderator]) {
      await refused(db.as(who, 'select * from public.people()'));
      await refused(call(who, "public.set_role($1, 'admin')", [p.member]));
    }
    await refused(db.as(p.member, "update public.profiles set role = 'admin'"));
    assert.deepEqual((await db.as(p.admin, "select name, role from public.people('MODERATOR@')")), [{ name: 'moderator', role: 'moderator' }]);
    assert.equal(await call(p.admin, "public.set_role($1, 'member')", [p.admin]), 'last');
    assert.equal(await call(p.admin, "public.set_role($1, 'admin')", [p.admin2]), 'done');
    const both = await Promise.all([call(p.admin, "public.set_role($1, 'member')", [p.admin2]), call(p.admin2, "public.set_role($1, 'member')", [p.admin])].map((x) => x.catch((e) => e.code)));
    assert.equal((await db.admin("select count(*)::int as n from public.profiles where role = 'admin'"))[0].n, 1, both.join());
  });
});
