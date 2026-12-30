-- Teams, people, who is going, private dates and reminders, with access rules for every table.
--
-- How access works here:
--   1. `anon` and `authenticated` start with nothing. Each table grants only what the app needs.
--   2. Row Level Security then decides which rows.
--   3. Anything that must happen as one step, such as joining a team or taking the last place,
--      is a function in `private`, which the API cannot reach. A thin function in `public` calls it.
-- tests/db/access.test.mjs checks all of this. Change both together.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Older Supabase projects hand every new table to visitors. Take that back, now and for later tables.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

-- PostGIS was never used, and it puts a table without access rules into the public schema.
drop index if exists public.idx_locations_coordinates_gist;
alter table public.locations drop column if exists coordinates;
drop extension if exists postgis;

create type public.app_role as enum ('member', 'moderator', 'admin');
create type public.team_role as enum ('owner', 'member');
create type public.date_kind as enum ('exam', 'quiz', 'assignment', 'personal', 'event');
create type public.reminder_channel as enum ('push', 'email');
create type public.reminder_status as enum ('waiting', 'sending', 'sent', 'failed', 'skipped');


-- People ---------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Empty until the person has said what their team should call them.
  display_name text check (char_length(btrim(display_name)) between 1 and 60),
  locale text not null default 'en' check (locale in ('en', 'bn')),
  role public.app_role not null default 'member',
  created_at timestamptz not null default now()
);

create function private.add_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), ''), 60))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger add_profile after insert on auth.users for each row execute function private.add_profile();

insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;


-- Teams ----------------------------------------------------------------------------------------

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.team_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user on public.team_members (user_id);

-- One link per team. A new one replaces the old one.
create table public.team_invites (
  team_id uuid primary key references public.teams (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default now() + interval '14 days'
);


-- Events ---------------------------------------------------------------------------------------

alter table public.locations
  alter column country set default 'Bangladesh',
  alter column country_code set default 'BD';

alter table public.events
  alter column timezone set default 'Asia/Dhaka',
  alter column currency set default 'BDT',
  alter column status set default 'draft',
  alter column website_url drop not null,
  -- Empty for a public event. A team's event is seen by that team only.
  add column team_id uuid references public.teams (id) on delete cascade,
  add column created_by uuid references public.profiles (id) on delete set null,
  -- For events that somebody else runs. `organizer_id` is for hosts who are on Event Radar.
  add column host_name text check (char_length(btrim(host_name)) between 1 and 120),
  add column city text check (city ~ '^[a-z][a-z-]{1,39}$'),
  add column area text check (char_length(btrim(area)) between 1 and 80),
  add column venue text check (char_length(btrim(venue)) between 1 and 160),
  add column all_day boolean not null default false,
  add column capacity integer check (capacity > 0),
  add column going_count integer not null default 0 check (going_count >= 0),
  add column previous_start_utc timestamptz,
  add constraint events_title_length check (char_length(btrim(title)) between 1 and 200),
  add constraint events_description_length check (char_length(description) <= 20000),
  add constraint events_price check (price_min_cents >= 0 and price_max_cents >= price_min_cents),
  -- Stops links that run code when someone taps them.
  add constraint events_links check (
    (website_url is null or website_url ~* '^https?://') and
    (registration_url is null or registration_url ~* '^https?://') and
    (banner_image_url is null or banner_image_url ~* '^https?://')
  );
create index events_team on public.events (team_id, start_time_utc) where team_id is not null;
create index events_public on public.events (start_time_utc) where team_id is null;
create index events_created_by on public.events (created_by);

insert into public.categories (slug, name) values
  ('hackathons', 'Hackathons'), ('meetups', 'Meetups'), ('workshops', 'Workshops'),
  ('conferences', 'Conferences'), ('fests', 'Campus fests')
on conflict (slug) do nothing;

create table public.rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index rsvps_user on public.rsvps (user_id);

alter table public.saved_events alter column user_id set default auth.uid();
create index saved_events_event on public.saved_events (event_id);


-- Private dates, reminders, push ---------------------------------------------------------------

create table public.private_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.date_kind not null default 'personal',
  title text not null check (char_length(btrim(title)) between 1 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  place text check (char_length(place) <= 160),
  note text check (char_length(note) <= 4000),
  url text check (url ~* '^https?://'),
  registration_url text check (registration_url ~* '^https?://'),
  -- Minutes before the start.
  offsets integer[] not null default '{1440,120}' check (cardinality(offsets) <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index private_dates_user on public.private_dates (user_id, starts_at);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  private_date_id uuid references public.private_dates (id) on delete cascade,
  channel public.reminder_channel not null,
  offset_minutes integer not null check (offset_minutes >= 0),
  send_at timestamptz not null,
  status public.reminder_status not null default 'waiting',
  attempts smallint not null default 0,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  check (num_nonnulls(event_id, private_date_id) = 1),
  -- The same reminder can only exist once, so it can only be sent once.
  unique nulls not distinct (user_id, event_id, private_date_id, channel, offset_minutes)
);
create index reminders_due on public.reminders (send_at) where status = 'waiting';
create index reminders_event on public.reminders (event_id);
create index reminders_private_date on public.reminders (private_date_id);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);


-- Limits ---------------------------------------------------------------------------------------

create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);
alter table private.rate_limits enable row level security;

-- Counts one use, and stops the request once there are too many. PT429 becomes HTTP 429.
create function private.use_limit(action text, max_hits integer, per interval) returns void
language plpgsql security definer set search_path = '' as $$
declare
  k text := action || ':' || coalesce((select auth.uid())::text, 'nobody');
  bucket timestamptz := date_bin(per, now(), timestamptz '2000-01-01');
  n integer;
begin
  delete from private.rate_limits where key = k and window_start < bucket;
  insert into private.rate_limits as r (key, window_start) values (k, bucket)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into n;
  if n > max_hits then raise exception 'Too many tries. Wait a little.' using errcode = 'PT429'; end if;
end $$;


-- Who is asking --------------------------------------------------------------------------------
-- These read tables without their access rules, which stops rules from calling each other forever.
-- Each one answers only about the person asking.

create function private.my_team_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members where user_id = (select auth.uid())
$$;

create function private.owns_team(team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where team_id = team and user_id = (select auth.uid()) and role = 'owner')
$$;

create function private.is_teammate(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.team_members me join public.team_members them using (team_id)
    where me.user_id = (select auth.uid()) and them.user_id = person
  )
$$;

create function private.is_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('moderator', 'admin'))
$$;

-- The same rules as the select policies on events below.
create function private.can_see_event(event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e where e.id = event and case
      when e.team_id is not null then e.team_id in (select private.my_team_ids())
      else e.status in ('published', 'cancelled') or e.created_by = (select auth.uid()) or (select private.is_moderator())
    end
  )
$$;


-- Keeping things right -------------------------------------------------------------------------

-- What a person sending an event may not decide for themselves.
create function private.guard_event() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Our own functions and the server run as other roles.
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    perform private.use_limit('add event', 40, interval '1 day');
    new.created_by := (select auth.uid());
    new.created_at := now();
    new.going_count := 0;
    new.previous_start_utc := null;
    if not private.is_moderator() then
      new.is_featured := false;
      new.organizer_id := null;
    end if;
  else
    if new.start_time_utc <> old.start_time_utc and old.status = 'published' then
      new.previous_start_utc := old.start_time_utc;
    end if;
    if not private.is_moderator() then
      new.is_featured := old.is_featured;
      new.organizer_id := old.organizer_id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_event before insert or update on public.events for each row execute function private.guard_event();

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger touch before update on public.private_dates for each row execute function private.touch();

create function private.count_going() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.events set going_count = going_count + 1 where id = new.event_id;
  else
    update public.events set going_count = greatest(going_count - 1, 0) where id = old.event_id;
  end if;
  return null;
end $$;
create trigger count_going after insert or delete on public.rsvps for each row execute function private.count_going();

-- When someone leaves or is removed: they lose the team's events, the invite link stops working,
-- the longest-standing member takes over from a missing owner, and an empty team is deleted.
create function private.member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.teams where id = old.team_id for update;
  if not found then return null; end if;
  delete from public.team_invites where team_id = old.team_id;
  delete from public.rsvps r using public.events e where e.id = r.event_id and e.team_id = old.team_id and r.user_id = old.user_id;
  delete from public.saved_events s using public.events e where e.id = s.event_id and e.team_id = old.team_id and s.user_id = old.user_id;
  delete from public.reminders m using public.events e where e.id = m.event_id and e.team_id = old.team_id and m.user_id = old.user_id;
  if not exists (select 1 from public.team_members where team_id = old.team_id) then
    delete from public.teams where id = old.team_id;
  elsif not exists (select 1 from public.team_members where team_id = old.team_id and role = 'owner') then
    update public.team_members set role = 'owner'
    where team_id = old.team_id and user_id = (
      select user_id from public.team_members where team_id = old.team_id order by joined_at, user_id limit 1
    );
  end if;
  return null;
end $$;
create trigger member_left after delete on public.team_members for each row execute function private.member_left();


-- Steps that must happen as one ----------------------------------------------------------------

create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
declare id uuid := (select auth.uid());
begin
  if id is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  return id;
end $$;

create function private.create_team(team_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); team uuid;
begin
  perform private.use_limit('create team', 5, interval '1 day');
  insert into public.teams (name) values (btrim(team_name)) returning id into team;
  insert into public.team_members (team_id, user_id, role) values (team, me, 'owner');
  insert into public.team_invites (team_id) values (team);
  return team;
end $$;

-- What an invite link shows before joining. Works signed out, because the link itself is the key.
create function private.invite_details(invite text) returns table (team_name text, members bigint, joined boolean)
language sql stable security definer set search_path = '' as $$
  select t.name,
    (select count(*) from public.team_members m where m.team_id = t.id),
    exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id = (select auth.uid()))
  from public.team_invites i join public.teams t on t.id = i.team_id
  where i.token = invite and i.expires_at > now()
$$;

-- Returns the team, or nothing when the link is old or wrong.
create function private.join_team(invite text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); team uuid;
begin
  perform private.use_limit('join team', 20, interval '1 hour');
  select t.id into team from public.team_invites i join public.teams t on t.id = i.team_id
  where i.token = invite and i.expires_at > now() for update of t;
  if team is null then return null; end if;
  if (select count(*) from public.team_members where team_id = team) >= 50
     and not exists (select 1 from public.team_members where team_id = team and user_id = me) then
    raise exception 'This team is full' using errcode = 'P0001';
  end if;
  insert into public.team_members (team_id, user_id) values (team, me) on conflict do nothing;
  return team;
end $$;

create function private.new_invite(team uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare fresh text;
begin
  perform private.me();
  if not private.owns_team(team) then raise exception 'Only an owner can do this' using errcode = '42501'; end if;
  delete from public.team_invites where team_id = team;
  insert into public.team_invites (team_id) values (team) returning token into fresh;
  return fresh;
end $$;

-- "I'm going". The event row is locked first, so two people cannot take the last place.
create function private.set_going(event uuid, going boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); e record;
begin
  if not private.can_see_event(event) then return 'missing'; end if;
  if not going then
    delete from public.rsvps where event_id = event and user_id = me;
    return 'off';
  end if;
  select status, end_time_utc, capacity, going_count into e from public.events where id = event for update;
  if exists (select 1 from public.rsvps where event_id = event and user_id = me) then return 'on'; end if;
  if e.status <> 'published' or e.end_time_utc < now() then return 'closed'; end if;
  if e.going_count >= e.capacity then return 'full'; end if;
  insert into public.rsvps (event_id, user_id) values (event, me);
  return 'on';
end $$;

-- Removes the person and everything only they could see. Events they gave to a team stay with the team.
create function private.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = private.me();
end $$;

create function public.create_team(team_name text) returns uuid language sql set search_path = '' as $$ select private.create_team(team_name) $$;
create function public.invite_details(invite text) returns table (team_name text, members bigint, joined boolean) language sql stable set search_path = '' as $$ select * from private.invite_details(invite) $$;
create function public.join_team(invite text) returns uuid language sql set search_path = '' as $$ select private.join_team(invite) $$;
create function public.new_invite(team uuid) returns text language sql set search_path = '' as $$ select private.new_invite(team) $$;
create function public.set_going(event uuid, going boolean) returns text language sql set search_path = '' as $$ select private.set_going(event, going) $$;
create function public.delete_account() returns void language sql set search_path = '' as $$ select private.delete_account() $$;


-- What the pages read --------------------------------------------------------------------------
-- security_invoker: the access rules of the tables below still apply to the person asking.

create view public.event_cards with (security_invoker = true) as
select e.id, e.slug, e.title, e.description, c.slug as category, e.start_time_utc as starts_at, e.end_time_utc as ends_at,
  e.all_day, e.format = 'virtual' as online, e.city, e.area, e.venue,
  coalesce(e.price_min_cents, 0) / 100 as price_min, coalesce(e.price_max_cents, 0) / 100 as price_max,
  e.website_url, e.registration_url, e.banner_image_url as image_url, e.going_count as going, e.capacity,
  e.status, e.previous_start_utc as previous_starts_at, e.is_featured as featured, e.team_id,
  o.slug as host_slug, coalesce(o.name, e.host_name) as host_name, coalesce(o.is_verified, false) as host_verified
from public.events e
left join public.categories c on c.id = e.category_id
left join public.organizers o on o.id = e.organizer_id;


-- Access: who may touch which table, then which rows --------------------------------------------

do $$ declare t text; begin
  foreach t in array array['profiles','teams','team_members','team_invites','rsvps','private_dates','reminders','push_subscriptions',
    'organizers','categories','locations','tags','event_tags','source_events','event_slug_redirects'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

grant select on public.profiles to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;
create policy "yourself and your teammates" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_teammate(id));
create policy "change your own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.teams to authenticated;
grant update (name) on public.teams to authenticated;
create policy "members read their team" on public.teams for select to authenticated
  using (id in (select private.my_team_ids()));
create policy "owners rename it" on public.teams for update to authenticated
  using (private.owns_team(id)) with check (private.owns_team(id));

grant select, delete on public.team_members to authenticated;
create policy "members see each other" on public.team_members for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "leave, or be removed by an owner" on public.team_members for delete to authenticated
  using (user_id = (select auth.uid()) or private.owns_team(team_id));

grant select, delete on public.team_invites to authenticated;
create policy "members share the link" on public.team_invites for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "owners turn it off" on public.team_invites for delete to authenticated
  using (private.owns_team(team_id));

-- `created_by` is left out: nobody needs to know which account sent in a public event.
grant select (id, slug, title, description, start_time_utc, end_time_utc, timezone, format, pricing, price_min_cents, price_max_cents,
  currency, is_free, website_url, registration_url, banner_image_url, status, is_featured, organizer_id, category_id, location_id,
  tsv, created_at, updated_at, team_id, host_name, city, area, venue, all_day, capacity, going_count, previous_start_utc)
  on public.events to anon, authenticated;
grant insert (slug, team_id, title, description, start_time_utc, end_time_utc, format, pricing, price_min_cents, price_max_cents,
  website_url, registration_url, banner_image_url, status, is_featured, organizer_id, category_id, host_name, city, area, venue, all_day, capacity)
  on public.events to authenticated;
-- An event cannot move to another team or change its address, so those two are missing here.
grant update (title, description, start_time_utc, end_time_utc, format, pricing, price_min_cents, price_max_cents,
  website_url, registration_url, banner_image_url, status, is_featured, organizer_id, category_id, host_name, city, area, venue, all_day, capacity)
  on public.events to authenticated;
grant delete on public.events to authenticated;
create policy "everyone reads public events" on public.events for select to anon, authenticated
  using (team_id is null and status in ('published', 'cancelled'));
create policy "a team reads its own" on public.events for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "senders follow what they sent in" on public.events for select to authenticated
  using (team_id is null and created_by = (select auth.uid()));
create policy "moderators read public ones in any state" on public.events for select to authenticated
  using (team_id is null and (select private.is_moderator()));
create policy "add to your team, or send in for review" on public.events for insert to authenticated
  with check (case when team_id is null
    then status in ('draft', 'pending') or (select private.is_moderator())
    else team_id in (select private.my_team_ids()) and status in ('draft', 'published') end);
create policy "a team edits its own" on public.events for update to authenticated
  using (team_id in (select private.my_team_ids()))
  with check (team_id in (select private.my_team_ids()) and status in ('draft', 'published', 'cancelled'));
-- Changing a live public event sends it back to review, so nothing is swapped in after approval.
create policy "senders edit what they sent in" on public.events for update to authenticated
  using (team_id is null and created_by = (select auth.uid()) and status in ('draft', 'pending', 'published'))
  with check (team_id is null and created_by = (select auth.uid()) and status in ('draft', 'pending', 'cancelled'));
create policy "moderators edit public ones" on public.events for update to authenticated
  using (team_id is null and (select private.is_moderator())) with check (team_id is null and (select private.is_moderator()));
create policy "delete what you added, or your team's as its owner" on public.events for delete to authenticated
  using (case when team_id is null
    then created_by = (select auth.uid()) and status in ('draft', 'pending')
    else team_id in (select private.my_team_ids()) and (created_by = (select auth.uid()) or private.owns_team(team_id)) end);

-- Going is changed through set_going() only. Everybody else, the host included, gets a number.
grant select on public.rsvps to authenticated;
create policy "you and your teammates" on public.rsvps for select to authenticated
  using (user_id = (select auth.uid()) or (private.is_teammate(user_id) and private.can_see_event(event_id)));

grant select, delete on public.saved_events to authenticated;
grant insert (event_id) on public.saved_events to authenticated;
create policy "read your own" on public.saved_events for select to authenticated using (user_id = (select auth.uid()));
create policy "save what you can see" on public.saved_events for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_event(event_id));
create policy "remove your own" on public.saved_events for delete to authenticated using (user_id = (select auth.uid()));

-- Nobody else, admins included.
grant select, delete on public.private_dates to authenticated;
grant insert (kind, title, starts_at, ends_at, place, note, url, registration_url, offsets) on public.private_dates to authenticated;
grant update (kind, title, starts_at, ends_at, place, note, url, registration_url, offsets) on public.private_dates to authenticated;
create policy "only you" on public.private_dates for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Phase 5 writes these from the server.
grant select on public.reminders to authenticated;
create policy "only you" on public.reminders for select to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth) on public.push_subscriptions to authenticated;
create policy "only you" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.categories, public.tags, public.organizers, public.event_slug_redirects, public.event_tags to anon, authenticated;
create policy "everyone reads" on public.categories for select to anon, authenticated using (true);
create policy "everyone reads" on public.tags for select to anon, authenticated using (true);
create policy "everyone reads" on public.organizers for select to anon, authenticated using (true);
create policy "everyone reads" on public.event_slug_redirects for select to anon, authenticated using (true);
create policy "with its event" on public.event_tags for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id));

-- Moderators only. Phase 6 adds what they can change.
grant select on public.locations, public.sources, public.source_events, public.submissions, public.dedup_clusters, public.event_audit_log to authenticated;
create policy "moderators read" on public.locations for select to authenticated using ((select private.is_moderator()));
create policy "moderators read" on public.sources for select to authenticated using ((select private.is_moderator()));
create policy "moderators read" on public.source_events for select to authenticated using ((select private.is_moderator()));
create policy "moderators read" on public.submissions for select to authenticated using ((select private.is_moderator()));
create policy "moderators read" on public.dedup_clusters for select to authenticated using ((select private.is_moderator()));
create policy "moderators read" on public.event_audit_log for select to authenticated using ((select private.is_moderator()));

grant select on public.event_cards to anon, authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_team_ids(), private.owns_team(uuid), private.is_teammate(uuid), private.is_moderator(), private.can_see_event(uuid),
  private.use_limit(text, integer, interval), private.create_team(text), private.join_team(text), private.new_invite(uuid),
  private.set_going(uuid, boolean), private.delete_account(), private.invite_details(text) to authenticated;
grant execute on function private.invite_details(text) to anon;
revoke execute on function public.create_team(text), public.invite_details(text), public.join_team(text), public.new_invite(uuid),
  public.set_going(uuid, boolean), public.delete_account() from public, anon;
grant execute on function public.create_team(text), public.invite_details(text), public.join_team(text), public.new_invite(uuid),
  public.set_going(uuid, boolean), public.delete_account() to authenticated;
grant execute on function public.invite_details(text) to anon;

-- The server's own key skips the rows check but still needs the grants.
grant all on all tables in schema public, private to service_role;
grant execute on all functions in schema private to service_role;


-- Posters --------------------------------------------------------------------------------------
-- The server turns every upload into a small WebP. File names are random, and nobody can list them.
-- Anyone who has a poster's address can open it, so a poster should never hold something secret.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', true, 2097152, array['image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "posters: read your own folder" on storage.objects for select to authenticated
  using (bucket_id = 'posters' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "posters: add to your own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'posters' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "posters: delete your own" on storage.objects for delete to authenticated
  using (bucket_id = 'posters' and (storage.foldername(name))[1] = (select auth.uid())::text);
