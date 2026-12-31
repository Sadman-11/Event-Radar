-- Hosts: a page of their own, people who look after it, followers, and the guest list of their events.
--
-- A host is a row in `organizers`. Anyone signed in can start one. A moderator can verify it, and from
-- then on its events are on the site at once instead of waiting for review. A suspended host has no page,
-- and its people can no longer add or change anything in its name.
--
-- Followers are a number to everybody, the host included. Names of guests: see `host_sees` below.

alter table public.organizers
  add column about text check (char_length(about) <= 2000),
  add column suspended_at timestamptz,
  add column created_by uuid references public.profiles (id) on delete set null,
  add constraint organizers_name check (char_length(btrim(name)) between 1 and 80),
  add constraint organizers_slug check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  add constraint organizers_links check ((website is null or website ~* '^https?://') and (logo_url is null or logo_url ~* '^https://'));

create type public.host_role as enum ('member', 'owner');
create table public.host_members (
  host_id uuid not null references public.organizers (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.host_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (host_id, user_id)
);
create index host_members_user on public.host_members (user_id);

create table public.follows (
  user_id uuid not null references public.profiles (id) on delete cascade,
  host_id uuid not null references public.organizers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, host_id)
);
create index follows_host on public.follows (host_id);
create index events_host on public.events (organizer_id, start_time_utc) where organizer_id is not null;

-- True when the event belonged to a host at the moment somebody said they are going, because only then
-- did the page tell them that the host sees their name.
alter table public.rsvps add column host_sees boolean not null default false;


-- Who is asking --------------------------------------------------------------------------------------

-- The hosts this person looks after. Not the suspended ones.
create function private.my_host_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.host_id from public.host_members m join public.organizers o on o.id = m.host_id
  where m.user_id = (select auth.uid()) and o.suspended_at is null
$$;
create function private.my_verified_host_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select o.id from public.organizers o where o.is_verified and o.id in (select private.my_host_ids())
$$;
create function private.owns_host(host uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.host_members m join public.organizers o on o.id = m.host_id
    where m.host_id = host and m.user_id = (select auth.uid()) and m.role = 'owner' and o.suspended_at is null)
$$;

create or replace function private.can_see_event(event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e where e.id = event and case
      when e.team_id is not null then e.team_id in (select private.my_team_ids())
      else e.status in ('published', 'cancelled') or e.created_by = (select auth.uid()) or (select private.is_moderator())
        or e.organizer_id in (select private.my_host_ids())
    end
  )
$$;

create or replace function private.event_access(event uuid) returns table (mine boolean, can_edit boolean, can_remove boolean)
language sql stable security definer set search_path = '' as $$
  select
    e.created_by is not distinct from me.id,
    case when e.team_id is not null then e.team_id in (select private.my_team_ids())
      else (select private.is_moderator()) or ((e.created_by = me.id or coalesce(e.organizer_id in (select private.my_host_ids()), false)) and e.status in ('draft', 'pending', 'published')) end,
    case when e.team_id is not null then e.team_id in (select private.my_team_ids()) and (e.created_by = me.id or private.owns_team(e.team_id))
      else e.created_by = me.id and e.status in ('draft', 'pending') end
  from public.events e, (select (select auth.uid()) as id) me
  where e.id = event and me.id is not null and private.can_see_event(event)
$$;


-- Events of a host -----------------------------------------------------------------------------------

create or replace function private.guard_event() returns trigger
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
      -- Only in the name of a host they look after, and never for a team's own event.
      if new.team_id is not null or new.organizer_id not in (select private.my_host_ids()) then new.organizer_id := null; end if;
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

create policy "hosts read their own" on public.events for select to authenticated
  using (team_id is null and organizer_id in (select private.my_host_ids()));
create policy "verified hosts publish at once" on public.events for insert to authenticated
  with check (team_id is null and organizer_id in (select private.my_verified_host_ids()) and status in ('draft', 'pending', 'published'));
-- What a moderator turned down (archived) or somebody cancelled stays that way.
create policy "hosts edit their own" on public.events for update to authenticated
  using (team_id is null and organizer_id in (select private.my_host_ids()) and status in ('draft', 'pending', 'published'))
  with check (team_id is null and organizer_id in (select private.my_host_ids())
    and (status in ('draft', 'pending', 'cancelled') or (status = 'published' and organizer_id in (select private.my_verified_host_ids()))));

create or replace function private.set_going(event uuid, going boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); e record;
begin
  if not private.can_see_event(event) then return 'missing'; end if;
  if not going then
    delete from public.rsvps where event_id = event and user_id = me;
    return 'off';
  end if;
  select status, end_time_utc, capacity, going_count, organizer_id into e from public.events where id = event for update;
  if exists (select 1 from public.rsvps where event_id = event and user_id = me) then return 'on'; end if;
  if e.status <> 'published' or e.end_time_utc < now() then return 'closed'; end if;
  if e.going_count >= e.capacity then return 'full'; end if;
  -- The page says "The host sees your name" only while the host is not suspended, so only then is it true.
  insert into public.rsvps (event_id, user_id, host_sees)
  values (event, me, exists (select 1 from public.organizers o where o.id = e.organizer_id and o.suspended_at is null));
  return 'on';
end $$;

-- Followers hear about an event once, when it first appears on the site. Whoever added it does not.
create function private.tell_followers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.team_id is not null or new.organizer_id is null or new.status <> 'published' or new.start_time_utc < now() then return null; end if;
  if tg_op = 'UPDATE' and old.status = 'published' and old.organizer_id is not distinct from new.organizer_id then return null; end if;
  insert into public.reminders (user_id, event_id, kind, channel, offset_minutes, send_at, note)
  select f.user_id, new.id, 'new_event', c.channel, 0, private.quiet_morning(now()), o.name::text
  from public.follows f join public.organizers o on o.id = f.host_id and o.suspended_at is null
    cross join unnest(enum_range(null::public.reminder_channel)) c(channel)
  where f.host_id = new.organizer_id and f.user_id is distinct from new.created_by and f.user_id is distinct from (select auth.uid())
  on conflict on constraint reminders_once do nothing;
  return null;
end $$;
create trigger tell_followers after insert or update of status, organizer_id on public.events for each row execute function private.tell_followers();


-- The host itself -----------------------------------------------------------------------------------

-- A new name needs a new look by a moderator, so nobody is verified as one host and becomes another.
create function private.guard_host() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and btrim(new.name) <> btrim(old.name) then new.is_verified := false; end if;
  new.name := btrim(new.name);
  new.updated_at := now();
  return new;
end $$;
create trigger guard_host before update on public.organizers for each row execute function private.guard_host();

-- Answers the address of the new page: the wished one, or with a number behind it when that is taken.
create function private.create_host(host_name text, wish text, about text, website text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); fresh uuid; address text := left(wish, 70); n integer := 1;
begin
  perform private.use_limit('create host', 3, interval '1 day');
  loop
    insert into public.organizers (slug, name, about, website, created_by)
    values (address, btrim(host_name), nullif(btrim(create_host.about), ''), nullif(btrim(create_host.website), ''), me)
    on conflict (slug) do nothing returning id into fresh;
    exit when fresh is not null;
    n := n + 1;
    if n > 50 then raise exception 'No free address' using errcode = '23505'; end if;
    address := left(wish, 70) || '-' || n;
  end loop;
  insert into public.host_members (host_id, user_id, role) values (fresh, me, 'owner');
  return address;
end $$;

create function private.my_hosts() returns table (id uuid, slug text, name text, about text, website text, logo_url text, role text, verified boolean, suspended boolean, followers bigint)
language sql stable security definer set search_path = '' as $$
  select o.id, o.slug::text, o.name::text, o.about, o.website, o.logo_url, m.role::text, o.is_verified, o.suspended_at is not null, (select count(*) from public.follows f where f.host_id = o.id)
  from public.host_members m join public.organizers o on o.id = m.host_id where m.user_id = (select auth.uid()) order by m.joined_at
$$;

-- What the page of a host shows. Nothing comes back for a suspended one, except to moderators.
create function private.host_page(host_slug text) returns table (id uuid, slug text, name text, about text, website text, logo_url text, verified boolean, suspended boolean, followers bigint, following boolean, mine boolean)
language sql stable security definer set search_path = '' as $$
  select o.id, o.slug::text, o.name::text, o.about, o.website, o.logo_url, o.is_verified, o.suspended_at is not null,
    (select count(*) from public.follows f where f.host_id = o.id),
    exists (select 1 from public.follows f where f.host_id = o.id and f.user_id = (select auth.uid())),
    o.id in (select private.my_host_ids())
  from public.organizers o where o.slug = host_slug and (o.suspended_at is null or (select private.is_moderator()))
$$;

create function private.follow_host(host uuid, follow boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me();
begin
  if not follow then
    delete from public.follows f where f.host_id = host and f.user_id = me;
    -- News that has not gone out yet is not wanted any more.
    delete from public.reminders r using public.events e where r.event_id = e.id and e.organizer_id = host and r.user_id = me and r.kind = 'new_event' and r.status = 'waiting';
    return false;
  end if;
  perform private.use_limit('follow', 100, interval '1 day');
  insert into public.follows (user_id, host_id) select me, o.id from public.organizers o where o.id = host and o.suspended_at is null on conflict do nothing;
  return exists (select 1 from public.follows f where f.host_id = host and f.user_id = me);
end $$;

-- People who look after it. Only they see this list.
create function private.host_people(host uuid) returns table (id uuid, name text, role text, me boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.display_name, m.role::text, m.user_id = (select auth.uid())
  from public.host_members m join public.profiles p on p.id = m.user_id
  where m.host_id = host and host in (select private.my_host_ids()) order by m.role desc, m.joined_at
$$;

-- An owner can only bring in a teammate: somebody whose name they already know. Answers done, missing or full.
create function private.add_host_member(host uuid, person uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not private.owns_host(host) or not private.is_teammate(person) then return 'missing'; end if;
  perform 1 from public.organizers o where o.id = host for update;
  if (select count(*) from public.host_members m where m.host_id = host) >= 20 then return 'full'; end if;
  insert into public.host_members (host_id, user_id) values (host, person) on conflict do nothing;
  return 'done';
end $$;

-- An owner removes somebody, or a person leaves. The last owner stays: answers `last`.
create function private.remove_host_member(host uuid, person uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.owns_host(host) or person = private.me()) then return 'missing'; end if;
  perform 1 from public.organizers o where o.id = host for update;
  if not exists (select 1 from public.host_members m where m.host_id = host and m.role = 'owner' and m.user_id <> person) then return 'last'; end if;
  delete from public.host_members m where m.host_id = host and m.user_id = person;
  return case when found then 'done' else 'missing' end;
end $$;

-- When the account of the last owner is deleted, whoever has been there longest takes over.
create function private.host_member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and not exists (select 1 from public.host_members m where m.host_id = old.host_id and m.role = 'owner') then
    update public.host_members m set role = 'owner' where m.host_id = old.host_id
      and m.user_id = (select x.user_id from public.host_members x where x.host_id = old.host_id order by x.joined_at limit 1);
  end if;
  return null;
end $$;
create trigger member_left after delete on public.host_members for each row execute function private.host_member_left();

-- Names of the people who are going, for the host's own people. `name` is empty for somebody who has not
-- given one, and nobody appears who said yes before the event belonged to a host. No email addresses.
create function private.guest_list(event uuid) returns table (name text, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.display_name, r.created_at from public.rsvps r join public.profiles p on p.id = r.user_id join public.events e on e.id = r.event_id
  where r.event_id = event and r.host_sees and e.team_id is null and e.organizer_id in (select private.my_host_ids()) order by r.created_at
$$;


-- What moderators do -------------------------------------------------------------------------------

create function private.hosts(search text) returns table (id uuid, slug text, name text, about text, website text, verified boolean, suspended boolean, created_at timestamptz, people bigint, followers bigint, upcoming bigint, waiting bigint, events bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query select o.id, o.slug::text, o.name::text, o.about, o.website, o.is_verified, o.suspended_at is not null, o.created_at,
    (select count(*) from public.host_members m where m.host_id = o.id), (select count(*) from public.follows f where f.host_id = o.id),
    (select count(*) from public.events e where e.organizer_id = o.id and e.status = 'published' and e.end_time_utc > now()),
    (select count(*) from public.events e where e.organizer_id = o.id and e.status = 'pending'),
    (select count(*) from public.events e where e.organizer_id = o.id)
  from public.organizers o where search is null or btrim(search) = '' or strpos(lower(o.name), lower(btrim(search))) > 0
  order by (o.suspended_at is null) desc, o.created_at desc limit 100;
end $$;

-- Leaves alone what is not given. Suspending also takes the verification away.
create function private.set_host(host uuid, verified boolean, suspended boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  update public.organizers o set
    suspended_at = case when suspended is null then o.suspended_at when suspended then coalesce(o.suspended_at, now()) end,
    is_verified = case when suspended then false else coalesce(verified, o.is_verified) and (o.suspended_at is null or suspended is false) end
  where o.id = host;
  return found;
end $$;


-- What the website calls, and who may --------------------------------------------------------------

create function public.create_host(host_name text, wish text, about text default null, website text default null) returns text language sql set search_path = '' as $$ select private.create_host(host_name, wish, about, website) $$;
create function public.my_hosts() returns table (id uuid, slug text, name text, about text, website text, logo_url text, role text, verified boolean, suspended boolean, followers bigint)
language sql stable set search_path = '' as $$ select * from private.my_hosts() $$;
create function public.host_page(host_slug text) returns table (id uuid, slug text, name text, about text, website text, logo_url text, verified boolean, suspended boolean, followers bigint, following boolean, mine boolean)
language sql stable set search_path = '' as $$ select * from private.host_page(host_slug) $$;
create function public.follow_host(host uuid, follow boolean) returns boolean language sql set search_path = '' as $$ select private.follow_host(host, follow) $$;
create function public.host_people(host uuid) returns table (id uuid, name text, role text, me boolean) language sql stable set search_path = '' as $$ select * from private.host_people(host) $$;
create function public.add_host_member(host uuid, person uuid) returns text language sql set search_path = '' as $$ select private.add_host_member(host, person) $$;
create function public.remove_host_member(host uuid, person uuid) returns text language sql set search_path = '' as $$ select private.remove_host_member(host, person) $$;
create function public.guest_list(event uuid) returns table (name text, joined_at timestamptz) language sql stable set search_path = '' as $$ select * from private.guest_list(event) $$;
create function public.hosts(search text default null) returns table (id uuid, slug text, name text, about text, website text, verified boolean, suspended boolean, created_at timestamptz, people bigint, followers bigint, upcoming bigint, waiting bigint, events bigint)
language sql stable set search_path = '' as $$ select * from private.hosts(search) $$;
create function public.set_host(host uuid, verified boolean default null, suspended boolean default null) returns boolean language sql set search_path = '' as $$ select private.set_host(host, verified, suspended) $$;

alter table public.host_members enable row level security;
alter table public.follows enable row level security;
-- Both are read and changed through the functions above only.
revoke all on public.host_members, public.follows from anon, authenticated;

drop policy "everyone reads" on public.organizers;
revoke select on public.organizers from anon, authenticated;
grant select (id, slug, name, about, website, logo_url, is_verified, suspended_at) on public.organizers to anon, authenticated;
grant update (name, about, website, logo_url) on public.organizers to authenticated;
create policy "everyone reads hosts that are not suspended" on public.organizers for select to anon, authenticated using (suspended_at is null);
create policy "moderators read all of them" on public.organizers for select to authenticated using ((select private.is_moderator()));
create policy "its people change it" on public.organizers for update to authenticated
  using (id in (select private.my_host_ids())) with check (id in (select private.my_host_ids()));

do $$ declare f text; begin
  revoke execute on all functions in schema private from public;
  foreach f in array array['tell_followers()', 'guard_host()', 'host_member_left()'] loop
    execute format('revoke execute on function private.%s from public, anon, authenticated', f);
  end loop;
  -- The access rules of events and organizers ask these.
  foreach f in array array['my_host_ids()', 'my_verified_host_ids()', 'owns_host(uuid)'] loop
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
  foreach f in array array['host_page(text)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
    execute format('grant execute on function private.%s to anon, authenticated', f);
  end loop;
  foreach f in array array['create_host(text, text, text, text)', 'my_hosts()', 'follow_host(uuid, boolean)', 'host_people(uuid)', 'add_host_member(uuid, uuid)', 'remove_host_member(uuid, uuid)',
    'guest_list(uuid)', 'hosts(text)', 'set_host(uuid, boolean, boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
    execute format('revoke execute on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
end $$;
