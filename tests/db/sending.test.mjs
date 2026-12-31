/** The whole way from "I'm going" to a message on a phone and in a mailbox, with a moved clock and a pretend push service. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import '../alias.mjs';
import { startPostgres } from './local-postgres.mjs';

const { runReminders } = await import('../../src/lib/reminders/run.ts');
const HOUR = 3_600_000;
let db, key, team;
const p = {};
const toSql = (v) => (v !== null && typeof v === 'object' && (!Array.isArray(v) || typeof v[0] === 'object') ? JSON.stringify(v) : v);
const rpc = async (name, args) => {
  const names = Object.keys(args);
  const values = names.map((n) => (n === 'results' ? JSON.stringify(args[n]) : toSql(args[n])));
  return db.as(null, `select * from public.${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, values);
};
const world = (more = {}) => {
  const pushes = [];
  const mails = [];
  return {
    pushes,
    mails,
    options: {
      key,
      rpc,
      site: 'https://example.com',
      push: async (to, message) => void pushes.push({ to: to.endpoint, ...message }),
      mailer: { dailyLimit: 100, send: async (mail) => void mails.push(mail), close: () => {} },
      ...more,
    },
  };
};
const addEvent = async (title, start, allDay = false) =>
  (await db.admin(
    `insert into public.events (slug, title, status, team_id, city, venue, start_time_utc, end_time_utc, all_day)
     values (gen_random_uuid()::text, $1, 'published', $2, 'khulna', 'Main hall', $3, $4, $5) returning id, slug`,
    [title, team, start, new Date(start.getTime() + 3 * HOUR), allDay],
  ))[0];
const dhakaDay = (days) => new Date(Date.now() + (6 + 24 * days) * HOUR).toISOString().slice(0, 10);
/** Three in the afternoon in Dhaka, some days from now, so quiet hours stay out of the way. */
const afternoon = (days) => new Date(`${dhakaDay(days)}T15:00:00+06:00`);

before(async () => {
  db = await startPostgres();
  for (const name of ['rafi', 'mim']) p[name] = (await db.admin('insert into auth.users (email) values ($1) returning id', [`${name}@example.com`]))[0].id;
  team = Object.values((await db.as(p.rafi, "select public.create_team('Robo team')"))[0])[0];
  await db.admin('insert into public.team_members (team_id, user_id) values ($1, $2)', [team, p.mim]);
  await db.admin("update public.profiles set locale = 'bn' where id = $1", [p.mim]);
  key = (await db.admin("select value from private.secrets where name = 'reminder key'"))[0].value;
  for (const [who, n] of [[p.rafi, 1], [p.rafi, 2], [p.mim, 3]]) await db.as(who, "select public.add_push($1, 'k', 'a')", [`https://push.example.com/${n}`]);
});
after(() => db?.stop());

describe('sending reminders', () => {
  it('reaches every device and the mailbox once, in the person’s language', async () => {
    const start = afternoon(6);
    const event = await addEvent('KUET BitFest <2027>', start);
    for (const who of [p.rafi, p.mim]) await db.as(who, 'select public.set_going($1, true)', [event.id]);
    const { pushes, mails, options } = world({ now: () => new Date(start.getTime() - 24 * HOUR) });
    const [a, b] = await Promise.all([runReminders(options), runReminders(options)]);
    assert.equal(a.sent + b.sent, 4);
    assert.deepEqual(await runReminders(options), { sent: 0, failed: 0 });
    assert.deepEqual(pushes.map((m) => m.to).sort(), ['https://push.example.com/1', 'https://push.example.com/2', 'https://push.example.com/3']);
    const english = pushes.find((m) => m.to.endsWith('/1'));
    assert.deepEqual([english.title, english.body, english.path], ['KUET BitFest <2027>', 'Starts tomorrow at 3:00 PM, Main hall, Khulna', `/e/${event.slug}`]);
    assert.match(english.tag, /^[0-9a-f]{32}$/);
    const bangla = pushes.find((m) => m.to.endsWith('/3'));
    assert.equal(bangla.body, 'আগামীকাল বিকেল ৩টায় শুরু, Main hall, খুলনা');
    assert.equal(bangla.path, `/bn/e/${event.slug}`);
    const mail = mails.find((m) => m.to === 'rafi@example.com');
    assert.equal(mail.subject, 'KUET BitFest <2027>: Starts tomorrow at 3:00 PM, Main hall, Khulna');
    assert.ok(mail.html.includes('KUET BitFest &#60;2027&#62;') && !mail.html.includes('<2027>'));
    const [{ unsubscribe_token: token }] = await db.admin('select unsubscribe_token from public.profiles where id = $1', [p.rafi]);
    assert.ok(mail.text.includes(`https://example.com/unsubscribe?t=${token}`));
    assert.equal(mail.headers['List-Unsubscribe'], `<https://example.com/api/unsubscribe?t=${token}>`);
    assert.ok(mails.find((m) => m.to === 'mim@example.com').html.includes('ইমেইল বন্ধ করুন'));
  });

  it('tells people about a new time and a cancellation', async () => {
    const start = afternoon(8);
    const event = await addEvent('Robotics night', start);
    await db.as(p.rafi, 'select public.set_going($1, true)', [event.id]);
    await db.as(p.mim, "update public.events set start_time_utc = start_time_utc + interval '1 day', end_time_utc = end_time_utc + interval '1 day' where id = $1", [event.id]);
    const inTheMorning = () => new Date(Date.now() + 9 * HOUR);
    const soon = world({ now: inTheMorning });
    await runReminders(soon.options);
    assert.equal(soon.mails.length, 1);
    assert.match(soon.mails[0].text, /New time: \w+, \d+ \w+, 3:00 PM\. It was \w+, \d+ \w+, 3:00 PM/);
    await db.as(p.mim, "update public.events set status = 'cancelled' where id = $1", [event.id]);
    const later = world({ now: inTheMorning });
    await runReminders(later.options);
    assert.match(later.pushes[0].body, /^Cancelled\. It was planned for /);
    const never = world({ now: () => new Date(start.getTime() + 22 * HOUR) });
    await runReminders(never.options);
    assert.deepEqual([never.pushes, never.mails], [[], []]);
  });

  it('forgets a device that is gone, and does not ring twice when one of two fails', async () => {
    const start = afternoon(10);
    const event = await addEvent('Study group', start);
    await db.as(p.rafi, 'select public.set_going($1, true)', [event.id]);
    const rang = [];
    const push = async (to) => {
      rang.push(to.endpoint);
      if (to.endpoint.endsWith('/2')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
    };
    const { options } = world({ now: () => new Date(start.getTime() - 24 * HOUR), mailer: null, push });
    assert.deepEqual(await runReminders(options), { sent: 1, failed: 0 });
    assert.deepEqual(rang.sort(), ['https://push.example.com/1', 'https://push.example.com/2']);
    assert.equal((await db.admin("select count(*)::int as n from public.push_subscriptions where endpoint like '%/2'"))[0].n, 0);
  });

  it('writes down why something failed, and tries again five minutes later', async () => {
    const day = new Date(`${dhakaDay(12)}T00:00:00+06:00`);
    const event = await addEvent('Campus fest', day, true);
    await db.as(p.rafi, 'select public.set_going($1, true)', [event.id]);
    const clock = new Date(day.getTime() - 15 * HOUR);
    const push = async () => {
      throw Object.assign(new Error('Busy'), { statusCode: 503 });
    };
    assert.deepEqual(await runReminders(world({ now: () => clock, push, mailer: null }).options), { sent: 0, failed: 1 });
    const [row] = await db.admin("select status::text, last_error from public.reminders where event_id = $1 and channel = 'push' and offset_minutes = 1440", [event.id]);
    assert.deepEqual(row, { status: 'waiting', last_error: '503 Busy' });
    const good = world({ now: () => new Date(clock.getTime() + 5 * 60_000) });
    await runReminders(good.options);
    // An event without an hour does not pretend to start at midnight.
    assert.equal(good.pushes[0].body, 'Tomorrow, all day, Main hall, Khulna');
  });

  it('stops at a wrong key', async () => {
    await assert.rejects(runReminders(world({ key: 'x'.repeat(40) }).options), { code: '42501' });
  });
});
