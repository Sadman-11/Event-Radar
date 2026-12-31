-- Reminders, end to end.
--
-- One row in `reminders` is one message to one person on one channel. Rows are planned here whenever
-- somebody goes, or a date changes, so the plan is right even when no website is running.
-- Every five minutes Supabase Cron calls the website, which claims what is due, sends it, and reports
-- back. A claimed row belongs to one caller, so two calls at once never send the same thing twice.

create type public.message_kind as enum ('reminder', 'moved', 'cancelled');

alter table public.profiles
  add column email_reminders boolean not null default true,
  -- In the link at the bottom of every email. Whoever has it can only turn emails off.
  add column unsubscribe_token uuid not null default gen_random_uuid() unique;
revoke select on public.profiles from authenticated;
grant select (id, display_name, locale, role, created_at, email_reminders) on public.profiles to authenticated;
grant update (email_reminders) on public.profiles to authenticated;

-- Minutes before the start, the same as on private dates.
alter table public.rsvps add column offsets integer[] not null default '{1440,120}' check (cardinality(offsets) <= 10);
alter table public.private_dates add constraint private_dates_offsets check (0 <= all (offsets) and 43200 >= all (offsets));
alter table public.rsvps add constraint rsvps_offsets check (0 <= all (offsets) and 43200 >= all (offsets));

do $$ begin
  -- The first version of this rule had no kind in it, and Postgres chose its name.
  execute (select format('alter table public.reminders drop constraint %I', conname) from pg_constraint where conrelid = 'public.reminders'::regclass and contype = 'u');
end $$;
alter table public.reminders
  add column kind public.message_kind not null default 'reminder',
  add column claimed_at timestamptz,
  add constraint reminders_once unique nulls not distinct (user_id, event_id, private_date_id, kind, channel, offset_minutes);
create index reminders_sending on public.reminders (claimed_at) where status = 'sending';
create index reminders_sent_mail on public.reminders (sent_at) where channel = 'email' and status = 'sent';


-- When to send ---------------------------------------------------------------------------------

-- Nothing rings between 11 PM and 7 AM in Dhaka. It goes out at 10:45 PM instead, unless the event
-- itself starts in that same night. The same rule as shared/reminders/quiet-hours.ts; a test compares the two.
create function private.quiet_time(due timestamptz, starts timestamptz) returns timestamptz
language sql immutable set search_path = '' as $$
  select case
    when local::time >= time '07:00' and local::time < time '23:00' then due
    when starts >= night and starts < night + interval '8 hours' then due
    else night - interval '15 minutes'
  end
  from (select due at time zone 'Asia/Dhaka' as local) a,
    lateral (select ((case when local::time < time '07:00' then local::date - 1 else local::date end) + time '23:00') at time zone 'Asia/Dhaka' as night) b
$$;

-- A notice is news, not a reminder, so in quiet hours it waits for 7 in the morning.
create function private.quiet_morning(at timestamptz) returns timestamptz
language sql immutable set search_path = '' as $$
  select case when local::time >= time '07:00' and local::time < time '23:00' then at
    else ((case when local::time < time '07:00' then local::date else local::date + 1 end) + time '07:00') at time zone 'Asia/Dhaka' end
  from (select at at time zone 'Asia/Dhaka' as local) a
$$;

-- The rows one date should have. An event that lasts all day counts as starting at 9 in the morning,
-- so "one day before" does not mean midnight.
create function private.reminder_times(starts timestamptz, all_day boolean, offsets integer[], at timestamptz)
returns table (offset_minutes integer, send_at timestamptz)
language sql immutable set search_path = '' as $$
  -- When two land on the same minute, the one asked for earliest is kept.
  select distinct on (date_trunc('minute', t.send_at)) t.m, t.send_at
  from (
    select o.m, due, case when private.quiet_time(due, s) > at then private.quiet_time(due, s) else due end as send_at
    from (select starts + case when all_day then interval '9 hours' else interval '0' end as s) x,
      unnest(offsets) as o(m), lateral (select s - make_interval(mins => o.m) as due) d
  ) t
  where t.due > at
  order by date_trunc('minute', t.send_at), t.m desc
$$;

-- Makes one person's rows for one event match what they asked for. Safe to call again and again.
create function private.plan_event(who uuid, event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e record; wanted integer[];
begin
  select start_time_utc, all_day, status into e from public.events where id = event;
  select offsets into wanted from public.rsvps where event_id = event and user_id = who;
  if e.status is distinct from 'published' or wanted is null then
    delete from public.reminders r where r.user_id = who and r.event_id = event and r.kind = 'reminder' and r.status in ('waiting', 'failed', 'skipped');
    return;
  end if;
  delete from public.reminders r where r.user_id = who and r.event_id = event and r.kind = 'reminder' and r.status in ('waiting', 'failed', 'skipped')
    and r.offset_minutes not in (select t.offset_minutes from private.reminder_times(e.start_time_utc, e.all_day, wanted, now()) t);
  insert into public.reminders as r (user_id, event_id, channel, offset_minutes, send_at)
  select who, event, c.channel, t.offset_minutes, t.send_at
  from private.reminder_times(e.start_time_utc, e.all_day, wanted, now()) t cross join unnest(enum_range(null::public.reminder_channel)) c(channel)
  on conflict on constraint reminders_once do update
    set send_at = excluded.send_at, status = 'waiting', attempts = 0, last_error = null, sent_at = null, claimed_at = null
    -- One that went out stays out, unless the event moved and there is a new time to remind about.
    where r.send_at <> excluded.send_at and (r.status <> 'sending');
end $$;

create function private.plan_private_date(date_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d record;
begin
  select user_id, starts_at, offsets into d from public.private_dates where id = date_id;
  if not found then return; end if;
  delete from public.reminders r where r.private_date_id = date_id and r.status in ('waiting', 'failed', 'skipped')
    and r.offset_minutes not in (select t.offset_minutes from private.reminder_times(d.starts_at, false, d.offsets, now()) t);
  insert into public.reminders as r (user_id, private_date_id, channel, offset_minutes, send_at)
  select d.user_id, date_id, c.channel, t.offset_minutes, t.send_at
  from private.reminder_times(d.starts_at, false, d.offsets, now()) t cross join unnest(enum_range(null::public.reminder_channel)) c(channel)
  on conflict on constraint reminders_once do update
    set send_at = excluded.send_at, status = 'waiting', attempts = 0, last_error = null, sent_at = null, claimed_at = null
    where r.send_at <> excluded.send_at and r.status <> 'sending';
end $$;


-- What makes a plan change ---------------------------------------------------------------------

create function private.rsvp_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- When an account or an event is deleted, its rows are already on their way out.
  if tg_op = 'DELETE' then
    delete from public.reminders where user_id = old.user_id and event_id = old.event_id and kind = 'reminder' and status <> 'sent';
  else
    perform private.plan_event(new.user_id, new.event_id);
  end if;
  return null;
end $$;
create trigger plan_reminders after insert or delete or update of offsets on public.rsvps for each row execute function private.rsvp_changed();

create function private.private_date_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.plan_private_date(new.id);
  return null;
end $$;
create trigger plan_reminders after insert or update of starts_at, offsets on public.private_dates for each row execute function private.private_date_changed();

-- Tells everyone who is going, once per change. A second change before the first message went out only
-- updates that message.
create function private.tell_everyone(event uuid, what public.message_kind, except_who uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.reminders as r (user_id, event_id, kind, channel, offset_minutes, send_at)
  select g.user_id, event, what, c.channel, 0, private.quiet_morning(now())
  from public.rsvps g cross join unnest(enum_range(null::public.reminder_channel)) c(channel)
  where g.event_id = event and g.user_id is distinct from except_who
  on conflict on constraint reminders_once do update
    set send_at = excluded.send_at, status = 'waiting', attempts = 0, last_error = null, sent_at = null, claimed_at = null
    where r.status <> 'sending'
$$;

create function private.event_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare person uuid;
begin
  if new.start_time_utc = old.start_time_utc and new.all_day = old.all_day and new.status = old.status then return null; end if;
  for person in select user_id from public.rsvps where event_id = new.id loop
    perform private.plan_event(person, new.id);
  end loop;
  if new.end_time_utc < now() then return null; end if;
  if new.status = 'cancelled' and old.status = 'published' then
    delete from public.reminders where event_id = new.id and kind = 'moved' and status = 'waiting';
    perform private.tell_everyone(new.id, 'cancelled', (select auth.uid()));
  elsif new.status = 'published' then
    -- Back on again: a cancellation nobody has heard about yet is no longer news.
    if old.status = 'cancelled' then delete from public.reminders where event_id = new.id and kind = 'cancelled' and status = 'waiting'; end if;
    if new.start_time_utc <> old.start_time_utc then perform private.tell_everyone(new.id, 'moved', (select auth.uid())); end if;
  end if;
  return null;
end $$;
create trigger event_changed after update of start_time_utc, all_day, status on public.events for each row execute function private.event_changed();


-- What the person can change ---------------------------------------------------------------------

create function private.set_reminders(event uuid, minutes integer[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.rsvps set offsets = (select coalesce(array_agg(distinct m order by m desc), '{}') from unnest(minutes) m)
  where event_id = event and user_id = private.me();
  if not found then raise exception 'You are not going' using errcode = 'P0002'; end if;
end $$;
create function public.set_reminders(event uuid, minutes integer[]) returns void
language sql set search_path = '' as $$ select private.set_reminders(event, minutes) $$;

-- What somebody chose stays between them and the site, so teammates cannot read that column.
revoke select on public.rsvps from authenticated;
grant select (event_id, user_id, created_at) on public.rsvps to authenticated;
create function private.my_reminders(event uuid) returns integer[]
language sql stable security definer set search_path = '' as $$ select offsets from public.rsvps where event_id = event and user_id = (select auth.uid()) $$;
create function public.my_reminders(event uuid) returns integer[]
language sql stable set search_path = '' as $$ select private.my_reminders(event) $$;

-- One browser belongs to one person. Somebody else signing in on it takes it over, so a shared computer
-- never shows the last person's reminders.
create function private.add_push(endpoint text, p256dh text, auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  perform private.use_limit('add push', 30, interval '1 day');
  delete from public.push_subscriptions s where s.endpoint = add_push.endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (me, add_push.endpoint, add_push.p256dh, add_push.auth);
  -- Ten devices are plenty. The oldest makes room.
  delete from public.push_subscriptions s where s.user_id = me and s.id not in (
    select id from public.push_subscriptions where user_id = me order by created_at desc limit 10);
end $$;
create function public.add_push(endpoint text, p256dh text, auth text) returns void
language sql set search_path = '' as $$ select private.add_push(endpoint, p256dh, auth) $$;
revoke insert on public.push_subscriptions from authenticated;
revoke insert (endpoint, p256dh, auth) on public.push_subscriptions from authenticated;

-- Works signed out: the link in the email is the key, and all it can do is stop or start emails.
create function private.unsubscribe(token uuid, stop boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email_reminders = not stop where unsubscribe_token = token;
  return found;
end $$;
create function public.unsubscribe(token uuid, stop boolean) returns boolean
language sql set search_path = '' as $$ select private.unsubscribe(token, stop) $$;


-- What the sender uses ---------------------------------------------------------------------------
-- The website holds no key to this. The database makes one, hands it to Supabase Cron, and checks it
-- when the website passes it on. The keys for web push are made by the website once and kept here.

create table private.secrets (name text primary key, value text not null);
alter table private.secrets enable row level security;
insert into private.secrets values ('reminder key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

create function private.check_key(key text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if key is null or not exists (select 1 from private.secrets where name = 'reminder key' and sha256(value::bytea) = sha256(key::bytea)) then
    raise exception 'Wrong key' using errcode = '42501';
  end if;
end $$;

create function private.push_keys(key text, new_public text, new_private text) returns table (public_key text, private_key text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_key(key);
  if new_public is not null and new_private is not null then
    -- The first pair stays. Another one would silently end every subscription.
    insert into private.secrets values ('push pair', new_public || ' ' || new_private) on conflict (name) do nothing;
  end if;
  return query select split_part(value, ' ', 1), split_part(value, ' ', 2) from private.secrets where name = 'push pair';
end $$;
create function public.push_keys(key text, new_public text default null, new_private text default null) returns table (public_key text, private_key text)
language sql set search_path = '' as $$ select * from private.push_keys(key, new_public, new_private) $$;

-- Browsers need the public half to subscribe. Empty until the sender has run once.
create function private.push_public_key() returns text
language sql stable security definer set search_path = '' as $$ select split_part(value, ' ', 1) from private.secrets where name = 'push pair' $$;
create function public.push_public_key() returns text
language sql stable set search_path = '' as $$ select private.push_public_key() $$;

-- Takes what is due. `email_room` is how many emails may still go out today, or 0 when email is not set up.
-- `at` is the clock, so a test can move it.
create function private.claim_reminders(key text, batch integer, daily_mail integer, at timestamptz) returns table (
  id uuid, kind text, channel text, offset_minutes integer, attempts smallint, locale text, email text, unsubscribe_token uuid, subscriptions jsonb,
  title text, slug text, starts_at timestamptz, previous_starts_at timestamptz, all_day boolean, place text, city text, online boolean, date_kind text)
language plpgsql security definer set search_path = '' as $$
declare mail_left integer;
begin
  perform private.check_key(key);
  -- A caller that vanished halfway. A second push replaces the first on the device, but a second email is
  -- a second email, so that one is not tried again.
  update public.reminders r set status = case when r.channel = 'push' and r.attempts < 3 then 'waiting'::public.reminder_status else 'failed' end,
    last_error = 'No answer from the sender. It may have arrived.'
  where r.status = 'sending' and r.claimed_at < at - interval '10 minutes';
  -- Too late to be of use: the event has begun, which only happens when nothing ran for a while.
  update public.reminders r set status = 'skipped', last_error = 'Too late'
  where r.status = 'waiting' and r.send_at <= at and r.kind = 'reminder'
    and coalesce((select e.start_time_utc + case when e.all_day then interval '12 hours' else interval '0' end from public.events e where e.id = r.event_id),
      (select d.starts_at from public.private_dates d where d.id = r.private_date_id)) < at - interval '20 minutes';
  update public.reminders r set status = 'skipped', last_error = 'Too late'
  where r.status = 'waiting' and r.kind <> 'reminder' and r.send_at < at - interval '2 days';
  -- Nobody is listening on this channel.
  update public.reminders r set status = 'skipped', last_error = 'No device' where r.status = 'waiting' and r.send_at <= at and r.channel = 'push'
    and not exists (select 1 from public.push_subscriptions s where s.user_id = r.user_id);
  update public.reminders r set status = 'skipped', last_error = 'Email is off' where r.status = 'waiting' and r.send_at <= at and r.channel = 'email'
    and (daily_mail = 0 or not exists (select 1 from public.profiles p where p.id = r.user_id and p.email_reminders));

  mail_left := greatest(daily_mail - (select count(*) from public.reminders r where r.channel = 'email' and r.status in ('sent', 'sending') and coalesce(r.sent_at, r.claimed_at) > at - interval '1 day'), 0);
  return query
  with due as (
    select r.id, r.channel, row_number() over (partition by r.channel order by r.send_at, r.id) as n from (
      select * from public.reminders w where w.status = 'waiting' and w.send_at <= at order by w.send_at limit batch for update skip locked) r
  ), taken as (
    update public.reminders r set status = 'sending', claimed_at = at, attempts = r.attempts + 1
    from due where r.id = due.id and (due.channel = 'push' or due.n <= mail_left)
    returning r.*
  )
  select t.id, t.kind::text, t.channel::text, t.offset_minutes, t.attempts, p.locale, u.email::text, p.unsubscribe_token,
    (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]') from public.push_subscriptions s where s.user_id = t.user_id and t.channel = 'push'),
    coalesce(e.title::text, d.title), e.slug::text, coalesce(e.start_time_utc, d.starts_at), e.previous_start_utc, coalesce(e.all_day, false),
    coalesce(e.venue, e.area, d.place), e.city, coalesce(e.format = 'virtual', false), d.kind::text
  from taken t join public.profiles p on p.id = t.user_id join auth.users u on u.id = t.user_id
    left join public.events e on e.id = t.event_id left join public.private_dates d on d.id = t.private_date_id;
end $$;
create function public.claim_reminders(key text, batch integer, daily_mail integer, at timestamptz default now()) returns table (
  id uuid, kind text, channel text, offset_minutes integer, attempts smallint, locale text, email text, unsubscribe_token uuid, subscriptions jsonb,
  title text, slug text, starts_at timestamptz, previous_starts_at timestamptz, all_day boolean, place text, city text, online boolean, date_kind text)
language sql set search_path = '' as $$ select * from private.claim_reminders(key, batch, daily_mail, at) $$;

-- What happened to each one: [{ id, ok, error }]. Devices that are gone come along in `gone`.
create function private.finish_reminders(key text, results jsonb, gone uuid[], at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_key(key);
  update public.reminders r set
    status = case when x.ok then 'sent'::public.reminder_status when r.attempts >= 3 then 'failed' else 'waiting' end,
    sent_at = case when x.ok then at end,
    last_error = case when x.ok then null else left(x.error, 300) end,
    -- A little later each time.
    send_at = case when x.ok or r.attempts >= 3 then r.send_at else at + r.attempts * interval '5 minutes' end
  from jsonb_to_recordset(results) as x(id uuid, ok boolean, error text)
  where r.id = x.id and r.status = 'sending';
  delete from public.push_subscriptions s where s.id = any (gone);
end $$;
create function public.finish_reminders(key text, results jsonb, gone uuid[] default '{}', at timestamptz default now()) returns void
language sql set search_path = '' as $$ select private.finish_reminders(key, results, gone, at) $$;

-- Turns the clock on: every five minutes, Supabase Cron calls the website. Run once by hand, see docs/setup.md.
create function private.start_reminders(site text) returns text
language plpgsql set search_path = '' as $$
begin
  if site !~ '^https://[a-z0-9.-]+$' then raise exception 'Give the address of the site, such as https://example.com'; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  execute format($job$select cron.schedule('send reminders', '*/5 * * * *', $call$
    select net.http_post(url := %L, headers := jsonb_build_object('Authorization', 'Bearer ' || (select value from private.secrets where name = 'reminder key'), 'Content-Type', 'application/json'), body := '{}'::jsonb, timeout_milliseconds := 55000)
  $call$)$job$, site || '/api/reminders');
  return 'Reminders go out every five minutes from ' || site;
end $$;


-- Who may call what ----------------------------------------------------------------------------

revoke execute on all functions in schema private from public;
do $$ declare f text; begin
  -- Everything new in `public` starts closed.
  foreach f in array array['set_reminders(uuid, integer[])', 'my_reminders(uuid)', 'add_push(text, text, text)', 'unsubscribe(uuid, boolean)', 'push_keys(text, text, text)', 'push_public_key()',
    'claim_reminders(text, integer, integer, timestamptz)', 'finish_reminders(text, jsonb, uuid[], timestamptz)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('revoke execute on function private.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['set_reminders(uuid, integer[])', 'my_reminders(uuid)', 'add_push(text, text, text)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
  -- A link in an email works signed out. The sender comes in as a visitor too, and proves itself with the key.
  foreach f in array array['unsubscribe(uuid, boolean)', 'push_public_key()', 'push_keys(text, text, text)', 'claim_reminders(text, integer, integer, timestamptz)', 'finish_reminders(text, jsonb, uuid[], timestamptz)'] loop
    execute format('grant execute on function public.%s to anon, authenticated', f);
    execute format('grant execute on function private.%s to anon, authenticated', f);
  end loop;
end $$;

-- Dates people saved before this ran get their reminders too.
select private.plan_private_date(id) from public.private_dates where starts_at > now();
select private.plan_event(r.user_id, r.event_id) from public.rsvps r join public.events e on e.id = r.event_id where e.end_time_utc > now();
