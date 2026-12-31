/** Who can read and change what, tried by every kind of person against a real Postgres. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { startPostgres } from './local-postgres.mjs';

let db;
/** owner and mate share a team; other has a team of their own; sender and other2 sent in public events. */
const p = {};
let team, otherTeam, teamEvent, publicEvent, pendingEvent;

const soon = "now() + interval '2 days', now() + interval '2 days 3 hours'";
const count = async (who, from) => (await db.as(who, `select count(*)::int as n from ${from}`))[0].n;
const one = async (who, sql, values) => Object.values((await db.as(who, sql, values))[0] ?? { none: null })[0];
/** 42501 is Postgres refusing: no grant, or a row that breaks an access rule. */
const refused = (promise) => assert.rejects(promise, { code: '42501' });
/** An update or delete that the rules filter out changes nothing and says nothing. */
const untouched = async (who, sql, values) => assert.equal((await db.as(who, `${sql} returning id`, values)).length, 0);
const addEvent = async (who, { status = 'published', team = null, slug, more = '' }) =>
  (await db.as(who, `insert into public.events (slug, title, status, team_id, start_time_utc, end_time_utc) values ($1, 'An event', $2, $3, ${soon}) returning id ${more}`, [slug, status, team]))[0].id;

before(async () => {
  db = await startPostgres();
  for (const name of ['owner', 'mate', 'other', 'sender', 'other2', 'moderator', 'admin']) {
    p[name] = (await db.admin('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [`${name}@example.com`, { full_name: name }]))[0].id;
  }
  await db.admin("update public.profiles set role = display_name::public.app_role where display_name in ('moderator', 'admin')");
  team = await one(p.owner, "select public.create_team('Robo team')");
  const invite = await one(p.owner, 'select token from public.team_invites');
  assert.equal(await one(p.mate, 'select public.join_team($1)', [invite]), team);
  otherTeam = await one(p.other, "select public.create_team('Another team')");
  teamEvent = await addEvent(p.mate, { slug: 'team-only', team });
  publicEvent = (await db.admin(`insert into public.events (slug, title, status, created_by, start_time_utc, end_time_utc) values ('open', 'Open event', 'published', $1, ${soon}) returning id`, [p.sender]))[0].id;
  pendingEvent = await addEvent(p.sender, { slug: 'waiting', status: 'pending' });
});
after(() => db?.stop());

describe('the last day to register', () => {
  it('is set by whoever may add the event, and read by everyone who sees it', async () => {
    const id = await addEvent(p.owner, { slug: 'closes', team });
    await db.as(p.mate, "update public.events set register_by = '2027-01-05T17:59:00Z' where id = $1", [id]);
    assert.equal((await one(p.owner, 'select register_by from public.event_cards where id = $1', [id])).toISOString(), '2027-01-05T17:59:00.000Z');
    assert.equal(await one(null, "select register_by from public.event_cards where slug = 'open'"), null);
    await untouched(p.other, 'update public.events set register_by = now() where id = $1', [id]);
    await untouched(p.other, 'update public.events set register_by = now() where id = $1', [publicEvent]);
    await refused(db.as(null, 'update public.events set register_by = now()'));
    await db.as(p.owner, 'delete from public.events where id = $1', [id]);
  });
});

describe('every table', () => {
  it('has row level security and at least one policy', async () => {
    const rows = await db.admin(`select n.nspname || '.' || c.relname as name, c.relrowsecurity as on,
      (select count(*)::int from pg_policy where polrelid = c.oid) as policies
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'private')`);
    assert.equal(rows.length, 27);
    assert.deepEqual(rows.filter((r) => !r.on).map((r) => r.name), []);
    assert.deepEqual(rows.filter((r) => r.policies === 0).map((r) => r.name).sort(), ['private.clock', 'private.rate_limits', 'private.secrets', 'public.follows', 'public.host_members']);
  });
  it('gives a visitor no way to write', async () => {
    const rows = await db.admin(`select table_name, privilege_type from information_schema.role_table_grants
      where grantee = 'anon' and table_schema in ('public', 'private') and privilege_type <> 'SELECT'
      union select table_name, privilege_type from information_schema.column_privileges where grantee = 'anon' and table_schema = 'public' and privilege_type <> 'SELECT'`);
    assert.deepEqual(rows, []);
  });
  it('gives visitors and members only the functions the app uses', async () => {
    const may = async (role) => (await db.admin(`select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
      where n.nspname = 'public' and d.objid is null and has_function_privilege($1, p.oid, 'execute') order by 1`, [role])).map((r) => r.name);
    assert.deepEqual(await may('anon'), ['claim_reminders', 'claim_source', 'finish_reminders', 'finish_source', 'host_page', 'invite_details', 'push_keys', 'push_public_key', 'unsubscribe']);
    assert.deepEqual(await may('authenticated'), ['add_city', 'add_host_member', 'add_push', 'add_source', 'change_source', 'claim_reminders', 'claim_source', 'create_host', 'create_team', 'delete_account', 'delete_source', 'event_access', 'event_origins', 'failed_reminders', 'feed_cancellations', 'finish_reminders', 'finish_source', 'follow_host', 'guest_list', 'history', 'host_page', 'host_people', 'hosts', 'invite_details', 'join_team', 'keep_event', 'last_calls', 'merge_events', 'my_events', 'my_hosts', 'my_reminders', 'new_invite', 'people', 'push_keys', 'push_public_key', 'reminder_report', 'remove_city', 'remove_host_member', 'rename_city', 'retry_reminder', 'review_event', 'review_note', 'set_going', 'set_host', 'set_reminders', 'set_role', 'source_report', 'undo_change', 'unsubscribe', 'use_tool']);
  });
  it('never runs with the owner’s rights from the public schema', async () => {
    assert.deepEqual(await db.admin(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      left join pg_depend d on d.objid = p.oid and d.deptype = 'e' where n.nspname = 'public' and p.prosecdef and d.objid is null`), []);
    assert.deepEqual(await db.admin(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and p.prosecdef and not ('search_path=""' = any(coalesce(p.proconfig, '{}')))`), []);
  });
});

describe('a visitor', () => {
  it('reads public events and nothing else', async () => {
    assert.deepEqual((await db.as(null, 'select slug from public.event_cards')).map((r) => r.slug), ['open']);
    assert.equal(await count(null, 'public.categories'), 5);
    for (const table of ['profiles', 'teams', 'team_members', 'team_invites', 'rsvps', 'saved_events', 'private_dates', 'reminders', 'push_subscriptions', 'submissions', 'sources', 'event_audit_log'])
      await refused(db.as(null, `select 1 from public.${table}`));
  });
  it('cannot see which account sent an event in', () => refused(db.as(null, 'select created_by from public.events')));
  it('cannot write anywhere', async () => {
    await refused(db.as(null, `insert into public.events (slug, title, start_time_utc, end_time_utc) values ('x', 'x', ${soon})`));
    await refused(db.as(null, "update public.events set title = 'x'"));
    await refused(db.as(null, 'delete from public.events'));
    await refused(db.as(null, "select public.create_team('x')"));
    await refused(db.as(null, 'select public.set_going($1, true)', [publicEvent]));
  });
});

describe('a team', () => {
  it('sees its own people and event', async () => {
    assert.deepEqual((await db.as(p.mate, 'select display_name as n from public.profiles order by 1')).map((r) => r.n), ['mate', 'owner']);
    assert.deepEqual((await db.as(p.owner, 'select slug from public.event_cards order by 1')).map((r) => r.slug), ['open', 'team-only']);
  });
  it('is closed to everyone outside it, moderators and admins included', async () => {
    for (const who of [p.other, p.sender, p.moderator, p.admin]) {
      assert.equal(await count(who, `public.events where id = '${teamEvent}'`), 0);
      assert.equal(await count(who, `public.teams where id = '${team}'`), 0);
      assert.equal(await count(who, `public.team_members where team_id = '${team}'`), 0);
      assert.equal(await count(who, `public.team_invites where team_id = '${team}'`), 0);
      assert.equal(await count(who, `public.profiles where id = '${p.owner}'`), 0);
      assert.equal(await one(who, 'select public.set_going($1, true)', [teamEvent]), 'missing');
      await refused(db.as(who, 'insert into public.saved_events (event_id) values ($1)', [teamEvent]));
      await untouched(who, "update public.events set title = 'x' where id = $1", [teamEvent]);
      await untouched(who, 'delete from public.events where id = $1', [teamEvent]);
    }
  });
  it('cannot be entered without its link', async () => {
    await refused(db.as(p.other, 'insert into public.team_members (team_id, user_id) values ($1, $2)', [team, p.other]));
    assert.equal(await one(p.other, "select public.join_team('0123456789abcdef0123456789abcdef')"), null);
    await refused(db.as(p.other, 'select public.new_invite($1)', [team]));
    await refused(db.as(p.mate, 'select public.new_invite($1)', [team]));
  });
  it('cannot be given an event by someone outside', () => refused(addEvent(p.other, { slug: 'planted', team })));
  it('lets a teammate fix a detail, and only the adder or an owner delete', async () => {
    assert.equal((await db.as(p.owner, "update public.events set venue = 'Room 402' where id = $1 returning id", [teamEvent])).length, 1);
    const mine = await addEvent(p.owner, { slug: 'by-owner', team });
    await untouched(p.mate, 'delete from public.events where id = $1', [mine]);
    assert.equal((await db.as(p.owner, 'delete from public.events where id = $1 returning id', [mine])).length, 1);
  });
  it('cannot have its event moved out or renamed in the address bar', async () => {
    await refused(db.as(p.mate, 'update public.events set team_id = null where id = $1', [teamEvent]));
    await refused(db.as(p.mate, "update public.events set slug = 'other' where id = $1", [teamEvent]));
  });
});

describe('who is going', () => {
  it('shows names to teammates, and only a number to everyone else', async () => {
    assert.equal(await one(p.mate, 'select public.set_going($1, true)', [publicEvent]), 'on');
    assert.equal(await one(p.mate, 'select public.set_going($1, true)', [publicEvent]), 'on');
    assert.equal(await count(p.owner, 'public.rsvps'), 1);
    for (const who of [p.other, p.sender, p.moderator, p.admin]) assert.equal(await count(who, 'public.rsvps'), 0);
    assert.equal(await one(null, "select going from public.event_cards where slug = 'open'"), 1);
  });
  it('hides another team’s event from a shared teammate', async () => {
    // mate joins the other team too, then goes to an event of the first team.
    await db.admin('insert into public.team_members (team_id, user_id) values ($1, $2)', [otherTeam, p.mate]);
    await one(p.mate, 'select public.set_going($1, true)', [teamEvent]);
    assert.deepEqual((await db.as(p.other, 'select event_id from public.rsvps')).map((r) => r.event_id), [publicEvent]);
    assert.equal(await count(p.owner, 'public.rsvps'), 2);
    await db.as(p.mate, 'delete from public.team_members where team_id = $1 and user_id = $2', [otherTeam, p.mate]);
  });
  it('cannot be written directly, so nobody can sign up someone else', async () => {
    await refused(db.as(p.owner, 'insert into public.rsvps (event_id, user_id) values ($1, $2)', [publicEvent, p.mate]));
    await refused(db.as(p.owner, 'delete from public.rsvps'));
    await refused(db.as(p.owner, 'update public.events set going_count = 900 where id = $1', [teamEvent]));
  });
  it('gives the last places to exactly as many people as fit', async () => {
    const id = (await db.admin(`insert into public.events (slug, title, status, capacity, start_time_utc, end_time_utc) values ('small', 'Small', 'published', 3, ${soon}) returning id`))[0].id;
    const people = (await db.admin("insert into auth.users (email) select 'racer' || n || '@example.com' from generate_series(1, 10) n returning id")).map((r) => r.id);
    const answers = await Promise.all(people.map((who) => one(who, 'select public.set_going($1, true)', [id])));
    assert.deepEqual([answers.filter((a) => a === 'on').length, answers.filter((a) => a === 'full').length], [3, 7]);
    const first = people[answers.indexOf('on')];
    assert.equal(await one(first, 'select public.set_going($1, false)', [id]), 'off');
    assert.equal(await one(people[answers.indexOf('full')], 'select public.set_going($1, true)', [id]), 'on');
    assert.deepEqual(await db.admin('select going_count as stored, (select count(*)::int from public.rsvps where event_id = e.id) as real from public.events e where id = $1', [id]), [{ stored: 3, real: 3 }]);
  });
  it('is closed for events that ended, were cancelled or are still in review', async () => {
    const past = (await db.admin("insert into public.events (slug, title, status, start_time_utc, end_time_utc) values ('past', 'Past', 'published', now() - interval '2 days', now() - interval '1 day') returning id"))[0].id;
    const off = (await db.admin(`insert into public.events (slug, title, status, start_time_utc, end_time_utc) values ('off', 'Off', 'cancelled', ${soon}) returning id`))[0].id;
    assert.equal(await one(p.mate, 'select public.set_going($1, true)', [past]), 'closed');
    assert.equal(await one(p.mate, 'select public.set_going($1, true)', [off]), 'closed');
    assert.equal(await one(p.sender, 'select public.set_going($1, true)', [pendingEvent]), 'closed');
    assert.equal(await one(p.mate, 'select public.set_going($1, true)', [pendingEvent]), 'missing');
  });
});

describe('someone who sends in a public event', () => {
  it('cannot publish it, feature it or claim a host', async () => {
    await refused(addEvent(p.sender, { slug: 'self-published' }));
    await refused(db.as(p.sender, "update public.events set status = 'published' where id = $1", [pendingEvent]));
    await db.as(p.sender, 'update public.events set is_featured = true where id = $1', [pendingEvent]);
    assert.deepEqual(await db.admin('select status, is_featured, created_by from public.events where id = $1', [pendingEvent]), [{ status: 'pending', is_featured: false, created_by: p.sender }]);
  });
  it('sends it back to review by changing it after approval', async () => {
    await refused(db.as(p.sender, "update public.events set title = 'Swapped' where id = $1", [publicEvent]));
    assert.equal((await db.as(p.sender, "update public.events set title = 'Swapped', status = 'pending' where id = $1 returning id", [publicEvent])).length, 1);
    assert.equal(await count(null, "public.event_cards where slug = 'open'"), 0);
    assert.equal((await db.as(p.moderator, "update public.events set status = 'published' where id = $1 returning id", [publicEvent])).length, 1);
    assert.equal(await count(null, "public.event_cards where slug = 'open'"), 1);
  });
  it('cannot touch or see what another sender has waiting', async () => {
    assert.equal(await count(p.other2, `public.events where id = '${pendingEvent}'`), 0);
    await untouched(p.other2, "update public.events set title = 'x' where id = $1", [pendingEvent]);
    await untouched(p.other2, 'delete from public.events where id = $1', [pendingEvent]);
    await untouched(p.other2, "update public.events set title = 'x' where id = $1", [publicEvent]);
  });
  it('cannot add a link that runs code', () =>
    assert.rejects(db.as(p.sender, "update public.events set registration_url = 'javascript:alert(1)' where id = $1", [pendingEvent]), { code: '23514' }));
  it('leaves the old time behind when the start moves', async () => {
    const before = await one(p.moderator, 'select start_time_utc from public.events where id = $1', [publicEvent]);
    await db.as(p.moderator, "update public.events set start_time_utc = start_time_utc + interval '1 hour' where id = $1", [publicEvent]);
    assert.deepEqual(await one(null, "select previous_starts_at from public.event_cards where slug = 'open'"), before);
  });
});

describe('private dates, saves, reminders and push', () => {
  it('belong to one person, and not even an admin can read them', async () => {
    await db.as(p.mate, "insert into public.private_dates (kind, title, starts_at) values ('exam', 'CSE 246 midterm', now() + interval '3 days')");
    await db.as(p.mate, 'insert into public.saved_events (event_id) values ($1)', [publicEvent]);
    await db.as(p.mate, "select public.add_push('https://push.example.com/1', 'k', 'a')");
    // The exam made its own reminders.
    for (const table of ['private_dates', 'saved_events', 'push_subscriptions', 'reminders']) {
      assert.ok((await count(p.mate, `public.${table}`)) > 0, table);
      for (const who of [p.owner, p.other, p.moderator, p.admin]) assert.equal(await count(who, `public.${table}`), 0, table);
    }
  });
  it('cannot be written for somebody else', async () => {
    await refused(db.as(p.other, "insert into public.private_dates (user_id, title, starts_at) values ($1, 'x', now())", [p.mate]));
    await refused(db.as(p.mate, 'update public.private_dates set user_id = $1', [p.other]));
    await untouched(p.other, "update public.private_dates set title = 'x'");
    await untouched(p.admin, 'delete from public.private_dates');
    await refused(db.as(p.mate, "update public.reminders set status = 'waiting'"));
  });
  it('holds the same reminder only once', () =>
    assert.rejects(db.admin("insert into public.reminders (user_id, event_id, channel, offset_minutes, send_at) values ($1, $2, 'push', 120, now())", [p.mate, publicEvent]), { code: '23505' }));
});

describe('roles', () => {
  it('cannot be taken', async () => {
    await refused(db.as(p.mate, "update public.profiles set role = 'admin' where id = $1", [p.mate]));
    await refused(db.as(p.moderator, "update public.profiles set role = 'admin' where id = $1", [p.moderator]));
    await refused(db.as(p.mate, "update public.team_members set role = 'owner'"));
    await untouched(p.mate, "update public.teams set name = 'x'");
    await untouched(p.owner, "update public.profiles set display_name = 'x' where id = $1", [p.mate]);
  });
  it('let moderators read the review queue, and nobody else', async () => {
    assert.equal(await count(p.moderator, `public.events where id = '${pendingEvent}'`), 1);
    assert.equal(await count(p.mate, `public.events where id = '${pendingEvent}'`), 0);
    await db.admin("insert into public.sources (slug, name, type) values ('s', 'S', 'ical')");
    assert.equal(await count(p.moderator, 'public.sources'), 1);
    assert.equal(await count(p.mate, 'public.sources'), 0);
  });
});

describe('posters', () => {
  it('go into your own folder only', async () => {
    const add = (who, folder) => db.as(who, "insert into storage.objects (bucket_id, name) values ('posters', $1)", [`${folder}/a.webp`]);
    await add(p.mate, p.mate);
    await refused(add(p.mate, p.owner));
    await refused(add(null, p.mate));
    assert.equal(await count(p.owner, 'storage.objects'), 0);
    await untouched(p.owner, 'delete from storage.objects');
  });
});

describe('changing an event', () => {
  const access = async (who, event) => (await db.as(who, 'select * from public.event_access($1)', [event]))[0] ?? null;
  it('tells each person what they may do, and nobody who added it', async () => {
    // The teammate added it. Whoever runs the team may delete it as well.
    assert.deepEqual(await access(p.mate, teamEvent), { mine: true, can_edit: true, can_remove: true });
    assert.deepEqual(await access(p.owner, teamEvent), { mine: false, can_edit: true, can_remove: true });
    assert.equal(await access(p.other, teamEvent), null);
    assert.deepEqual(await access(p.sender, pendingEvent), { mine: true, can_edit: true, can_remove: true });
    assert.deepEqual(await access(p.sender, publicEvent), { mine: true, can_edit: true, can_remove: false });
    assert.deepEqual(await access(p.mate, publicEvent), { mine: false, can_edit: false, can_remove: false });
    assert.deepEqual(await access(p.moderator, publicEvent), { mine: false, can_edit: true, can_remove: false });
    await refused(db.as(null, 'select * from public.event_access($1)', [publicEvent]));
  });
  it('lists only the events you added yourself', async () => {
    const mine = async (who) => (await db.as(who, 'select event_id from public.my_events()')).map((r) => r.event_id);
    assert.ok((await mine(p.sender)).includes(pendingEvent) && (await mine(p.sender)).includes(publicEvent));
    assert.deepEqual(await mine(p.mate), [teamEvent]);
    assert.deepEqual(await mine(p.owner), []);
    await refused(db.as(null, 'select * from public.my_events()'));
  });
  it('limits how often our server opens links for one person', async () => {
    await refused(db.as(null, "select public.use_tool('read link')"));
    await assert.rejects(db.as(p.mate, "select public.use_tool('anything')"), { code: '22023' });
    let last = null;
    for (let i = 0; i < 31; i++) last = await db.as(p.mate, "select public.use_tool('read link')").catch((e) => e);
    assert.equal(last.code, 'PT429');
    await db.as(p.owner, "select public.use_tool('read link')");
  });
});

describe('leaving', () => {
  it('ends the invite link, and takes the team’s events away', async () => {
    const invite = await one(p.owner, 'select public.new_invite($1)', [team]);
    assert.deepEqual(await db.as(null, 'select * from public.invite_details($1)', [invite]), [{ team_name: 'Robo team', members: '2', joined: false }]);
    await one(p.mate, 'select public.set_going($1, true)', [teamEvent]);
    assert.equal((await db.as(p.owner, 'delete from public.team_members where user_id = $1 returning user_id', [p.mate])).length, 1);
    assert.equal(await count(p.mate, `public.events where id = '${teamEvent}'`), 0);
    assert.equal(await one(p.mate, 'select public.join_team($1)', [invite]), null);
    assert.deepEqual(await db.admin('select going_count from public.events where id = $1', [teamEvent]), [{ going_count: 0 }]);
  });
  it('refuses an old link', async () => {
    const invite = await one(p.owner, 'select public.new_invite($1)', [team]);
    await db.admin("update public.team_invites set expires_at = now() - interval '1 minute' where team_id = $1", [team]);
    assert.equal(await one(p.mate, 'select public.join_team($1)', [invite]), null);
    assert.equal(await count(null, `public.invite_details('${invite}')`), 0);
  });
  it('hands a team without an owner to its oldest member, and deletes an empty one', async () => {
    const invite = await one(p.owner, 'select public.new_invite($1)', [team]);
    await one(p.mate, 'select public.join_team($1)', [invite]);
    await db.as(p.owner, 'delete from public.team_members where user_id = $1', [p.owner]);
    assert.equal(await one(p.mate, 'select role from public.team_members where user_id = $1', [p.mate]), 'owner');
    await db.as(p.mate, 'delete from public.team_members where user_id = $1', [p.mate]);
    assert.deepEqual(await db.admin('select (select count(*)::int from public.teams where id = $1) as teams, (select count(*)::int from public.events where team_id = $1) as events', [team]), [{ teams: 0, events: 0 }]);
  });
  it('removes an account and everything only that person could see', async () => {
    await db.as(p.mate, 'select public.delete_account()');
    assert.deepEqual(await db.admin(`select (select count(*)::int from auth.users where id = $1) as users, (select count(*)::int from public.private_dates where user_id = $1) as dates,
      (select count(*)::int from public.rsvps where user_id = $1) as going, (select going_count from public.events where slug = 'open') as counted`, [p.mate]), [{ users: 0, dates: 0, going: 0, counted: 0 }]);
    await refused(db.as(null, 'select public.delete_account()'));
  });
});

describe('limits', () => {
  it('stop somebody from guessing links or flooding the list', async () => {
    let last;
    for (let i = 0; i < 21; i++) last = await db.as(p.other2, "select public.join_team('nope')").catch((e) => e);
    assert.equal(last.code, 'PT429');
    for (let i = 0; i < 41; i++) last = await addEvent(p.other2, { slug: `flood-${i}`, status: 'pending' }).catch((e) => e);
    assert.equal(last.code, 'PT429');
    await refused(db.as(p.other2, 'delete from private.rate_limits'));
  });
});
