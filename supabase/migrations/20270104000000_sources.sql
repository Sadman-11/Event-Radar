-- The event importer: calendars (iCal) and news feeds (RSS, Atom) that moderators add.
--
-- Every six hours Supabase Cron calls the website with the key from `private.secrets`. The website claims
-- a source, opens it, and reports back what it found. A claimed source belongs to one caller, so two runs
-- never read the same one at once. Whatever comes in waits for review like any other public event.
--
-- What a source is said to be doing is always the outcome of a real read. Before the first one, nothing is said.

-- Sources ------------------------------------------------------------------------------------------

alter table public.sources
  drop column config,
  drop column error_rate_24h,
  drop column events_ingested_last_run,
  alter column slug set default gen_random_uuid()::text,
  -- Empty until the first read.
  alter column health_status drop default,
  alter column health_status drop not null,
  -- The last few reads, newest first: true worked, false did not.
  add column recent boolean[] not null default '{}',
  -- Why the last read did not work. Empty when it did.
  add column problem text check (problem in ('address', 'unreachable', 'timeout', 'missing', 'refused', 'trouble', 'tooBig', 'notFeed', 'stopped')),
  add column failures integer not null default 0,
  add column next_run_at timestamptz not null default now(),
  add column claimed_at timestamptz,
  add column claim uuid,
  -- Numbers from the last read that worked.
  add column found integer,
  add column added integer,
  add column updated integer,
  add column skipped jsonb not null default '{}',
  -- The other kinds were never built.
  add constraint sources_type check (type in ('ical', 'rss')),
  add constraint sources_name check (char_length(btrim(name)) between 1 and 80),
  add constraint sources_url check (url ~ '^https://' and char_length(url) <= 2000);
update public.sources set health_status = null where last_run_at is null;
create unique index sources_url on public.sources (url);

-- One row per event that a source has brought in, kept when the event itself is deleted, so that it
-- does not come back.
alter table public.source_events
  drop constraint source_events_event_id_fkey,
  alter column event_id drop not null,
  add constraint source_events_event_id_fkey foreign key (event_id) references public.events (id) on delete set null,
  alter column external_id type text,
  -- The same for every date of something that repeats.
  add column series text not null default '',
  -- Set when the feed says it is off after a moderator had already decided about it.
  add column cancelled_at timestamptz,
  -- A moderator has seen that and leaves the event on.
  add column kept boolean not null default false;
create index source_events_series on public.source_events (source_id, series);
create index source_events_cancelled on public.source_events (cancelled_at) where cancelled_at is not null and not kept;
create index events_source on public.events (canonical_source_id) where canonical_source_id is not null;


-- Reading ------------------------------------------------------------------------------------------

-- The clock proves itself with the key. Without one, it has to be a moderator who pressed "Read now".
create function private.may_read_source(key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if key is null then perform private.need_role('moderator'); else perform private.check_key(key); end if;
end $$;

-- Counted from when the read began: normally the next call of the clock, and after three failures in a
-- row 12 hours, then a day, then two. An hour less, because the clock is never exact.
create function private.next_read(began timestamptz, failures integer) returns timestamptz
language sql immutable set search_path = '' as $$
  select began + make_interval(hours => (case when failures < 3 then 6 else least(12 * power(2, least(failures, 10) - 3), 48)::integer end) - 1)
$$;

create function private.source_failed(source uuid, held uuid, reason text, at timestamptz) returns void
language sql security definer set search_path = '' as $$
  update public.sources s set health_status = 'failed', problem = reason, failures = s.failures + 1, recent = (false || s.recent)[1:5],
    last_run_at = s.claimed_at, next_run_at = private.next_read(s.claimed_at, s.failures + 1), claim = null, claimed_at = null, updated_at = at
  where s.id = source and s.claim = held
$$;

-- Takes the next source that is due, or the one a moderator asks for. Nothing comes back when there is
-- none, or somebody else is reading it. `known` is what this source brought before: the hash of an event
-- that still waits, `decided` once a moderator has dealt with it, `cancelled` once they were told it is off.
create function private.claim_source(key text, source uuid, at timestamptz) returns table (id uuid, url text, claim uuid, known jsonb)
language plpgsql security definer set search_path = '' as $$
declare taken public.sources; old record;
begin
  perform private.may_read_source(key);
  if key is null then
    perform private.use_limit('read source', 60, interval '1 hour');
    -- Only the clock may say what time it is.
    at := now();
  else insert into private.clock values ('importer', now()) on conflict (name) do update set last_call = excluded.last_call;
  end if;
  -- A caller that vanished halfway.
  for old in select s.id, s.claim from public.sources s where s.claimed_at < at - interval '10 minutes' loop
    perform private.source_failed(old.id, old.claim, 'stopped', at);
  end loop;
  select * into taken from public.sources s
  where s.claimed_at is null and s.url is not null and case when key is null then s.id = source else s.is_active and s.next_run_at <= at end
  order by s.next_run_at limit 1 for update skip locked;
  if taken.id is null then return; end if;
  update public.sources s set claimed_at = at, claim = gen_random_uuid() where s.id = taken.id returning s.claim into taken.claim;
  return query select taken.id, taken.url, taken.claim, (
    select coalesce(jsonb_object_agg(l.external_id, case when e.status = 'pending' then l.payload_hash::text when l.cancelled_at is not null then 'cancelled' else 'decided' end), '{}')
    from public.source_events l left join public.events e on e.id = l.event_id where l.source_id = taken.id);
end $$;

-- Takes one event over from a feed. Answers what became of it.
create function private.take_event(source uuid, item jsonb, at timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
declare
  l public.source_events; e public.events; o public.events; n public.events;
  off boolean := coalesce((item ->> 'cancelled')::boolean, false);
begin
  select * into l from public.source_events x where x.source_id = source and x.external_id = item ->> 'id' for update;
  if l.id is null then
    if off then return 'same'; end if;
    -- Another date of the same series. One that still waits moves on to this date. While one is on the
    -- site, or when a moderator turned the series down, no other is suggested.
    select x.* into l from public.source_events x join public.events v on v.id = x.event_id
    where x.source_id = source and x.series = item ->> 'series' and v.status = 'pending' limit 1 for update of x;
    if l.id is null and exists (
      select 1 from public.source_events x left join public.events v on v.id = x.event_id where x.source_id = source and x.series = item ->> 'series'
        and (v.id is null or (v.status in ('published', 'archived') and v.end_time_utc > at) or (v.status = 'archived' and v.review_note is not null and v.merged_into is null))
    ) then return 'same'; end if;
  end if;
  select * into e from public.events v where v.id = l.event_id for update;

  if off then
    if e.status = 'pending' then
      -- Nobody has decided about it yet, so there is nothing left to review. If it is back on later, it comes in again.
      delete from public.source_events x where x.id = l.id;
      delete from public.events v where v.id = e.id;
    elsif l.cancelled_at is null then
      update public.source_events x set cancelled_at = at, kept = false where x.id = l.id;
    end if;
    return 'cancelled';
  end if;

  n := jsonb_populate_record(null::public.events, item -> 'row');
  select c.id into n.category_id from public.categories c where c.slug = item -> 'row' ->> 'category';
  if l.id is null then
    insert into public.events (slug, title, description, start_time_utc, end_time_utc, all_day, format, pricing, price_min_cents, price_max_cents,
      city, area, venue, host_name, website_url, registration_url, category_id, status, canonical_source_id)
    values (item ->> 'slug', n.title, n.description, n.start_time_utc, n.end_time_utc, n.all_day, n.format, n.pricing, n.price_min_cents, n.price_max_cents,
      n.city, n.area, n.venue, n.host_name, n.website_url, n.registration_url, n.category_id, 'pending', source)
    returning * into e;
    insert into public.source_events (source_id, event_id, external_id, series, raw_payload, payload_hash, ingested_at)
    values (source, e.id, item ->> 'id', item ->> 'series', item -> 'row', item ->> 'hash', at);
    return 'added';
  end if;

  if e.status is distinct from 'pending' then
    -- A moderator has decided, so the event stays as it is. The feed only gets to say that it is on again.
    update public.source_events x set cancelled_at = null, kept = false where x.id = l.id and x.cancelled_at is not null;
    return 'same';
  end if;
  -- A detail that a moderator has already corrected, such as the city, keeps their version.
  o := jsonb_populate_record(null::public.events, l.raw_payload);
  select c.id into o.category_id from public.categories c where c.slug = l.raw_payload ->> 'category';
  update public.events v set
    title = case when v.title is not distinct from o.title then n.title else v.title end,
    description = case when v.description is not distinct from o.description then n.description else v.description end,
    -- These belong together.
    start_time_utc = case when (v.start_time_utc, v.end_time_utc, v.all_day) is not distinct from (o.start_time_utc, o.end_time_utc, o.all_day) then n.start_time_utc else v.start_time_utc end,
    end_time_utc = case when (v.start_time_utc, v.end_time_utc, v.all_day) is not distinct from (o.start_time_utc, o.end_time_utc, o.all_day) then n.end_time_utc else v.end_time_utc end,
    all_day = case when (v.start_time_utc, v.end_time_utc, v.all_day) is not distinct from (o.start_time_utc, o.end_time_utc, o.all_day) then n.all_day else v.all_day end,
    format = case when v.format is not distinct from o.format then n.format else v.format end,
    city = case when v.city is not distinct from o.city then n.city else v.city end,
    area = case when v.area is not distinct from o.area then n.area else v.area end,
    venue = case when v.venue is not distinct from o.venue then n.venue else v.venue end,
    website_url = case when v.website_url is not distinct from o.website_url then n.website_url else v.website_url end,
    registration_url = case when v.registration_url is not distinct from o.registration_url then n.registration_url else v.registration_url end,
    category_id = case when v.category_id is not distinct from o.category_id then n.category_id else v.category_id end,
    updated_at = now()
  where v.id = e.id;
  update public.source_events x set external_id = item ->> 'id', series = item ->> 'series', raw_payload = item -> 'row', payload_hash = item ->> 'hash', ingested_at = at where x.id = l.id;
  return 'updated';
end $$;

-- What a read brought: { ok: false, problem } or { ok: true, kind, found, skipped, items }.
-- Nothing comes back when the source was deleted meanwhile, or this caller took too long.
create function private.finish_source(key text, claim uuid, answer jsonb, at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.sources; item jsonb; what text; all_skipped boolean;
  n jsonb := '{"added": 0, "updated": 0, "same": 0, "cancelled": 0, "broken": 0}';
  left_out jsonb := coalesce(answer -> 'skipped', '{}');
begin
  perform private.may_read_source(key);
  if key is null then at := now(); end if;
  select * into s from public.sources x where x.claim = finish_source.claim for update;
  if s.id is null then return null; end if;
  if not coalesce((answer ->> 'ok')::boolean, false) then
    perform private.source_failed(s.id, s.claim, answer ->> 'problem', at);
    return jsonb_build_object('ok', false, 'problem', answer ->> 'problem');
  end if;
  if jsonb_array_length(answer -> 'items') > 200 then raise exception 'Too many at once' using errcode = '22023'; end if;
  for item in select value from jsonb_array_elements(answer -> 'items') loop
    begin
      what := private.take_event(s.id, item, at);
    exception when data_exception or integrity_constraint_violation then
      -- One bad event does not hold up the others.
      what := 'broken';
    end;
    n := jsonb_set(n, array[what], to_jsonb((n ->> what)::integer + 1));
  end loop;
  if (n ->> 'broken')::integer > 0 then left_out := left_out || jsonb_build_object('broken', (n ->> 'broken')::integer); end if;
  all_skipped := (answer ->> 'found')::integer > 0 and (select sum(value::integer) from jsonb_each_text(left_out)) >= (answer ->> 'found')::integer;
  update public.sources x set
    type = (answer ->> 'kind')::public.source_type, problem = null, failures = 0, recent = (true || x.recent)[1:5],
    health_status = case when false = any (x.recent[1:4]) or coalesce(all_skipped, false) then 'degraded'::public.source_health_status else 'healthy' end,
    last_run_at = x.claimed_at, last_success_at = x.claimed_at, next_run_at = private.next_read(x.claimed_at, 0), claim = null, claimed_at = null, updated_at = at,
    found = (answer ->> 'found')::integer, added = (n ->> 'added')::integer, updated = (n ->> 'updated')::integer, skipped = left_out
  where x.id = s.id;
  return n || '{"ok": true}';
end $$;


-- What moderators do -------------------------------------------------------------------------------

-- Answers the id, or nothing when this address is already here.
create function private.add_source(name text, url text, kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare fresh uuid;
begin
  perform private.need_role('moderator');
  insert into public.sources (name, url, type) values (btrim(add_source.name), add_source.url, kind::public.source_type)
  on conflict (url) do nothing returning id into fresh;
  return fresh;
end $$;

-- Leaves alone what is not given.
create function private.change_source(source uuid, new_name text, active boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  update public.sources s set name = coalesce(btrim(new_name), s.name), is_active = coalesce(active, s.is_active), updated_at = now(),
    -- Back on: the clock reads it at its next call, however long it was off.
    next_run_at = case when active and not s.is_active then now() else s.next_run_at end
  where s.id = source;
  return found;
end $$;

-- Its waiting events go with it. Published ones stay. Answers how many went.
create function private.delete_source(source uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform private.need_role('moderator');
  -- Waits for a read that is just saving, so that nothing comes in afterwards.
  perform 1 from public.sources s where s.id = source for update;
  if not found then return null; end if;
  delete from public.events e where e.canonical_source_id = source and e.status = 'pending' and e.created_by is null and e.team_id is null;
  get diagnostics n = row_count;
  delete from public.sources s where s.id = source;
  return n;
end $$;

create function private.source_report() returns table (
  id uuid, name text, url text, kind text, active boolean, state text, problem text, failures integer, reading boolean,
  last_run_at timestamptz, last_success_at timestamptz, next_run_at timestamptz, found integer, added integer, updated integer, skipped jsonb, waiting bigint, published bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query
  select s.id, s.name::text, s.url, s.type::text, s.is_active, s.health_status::text, s.problem, s.failures, coalesce(s.claimed_at > now() - interval '10 minutes', false),
    s.last_run_at, s.last_success_at, s.next_run_at, s.found, s.added, s.updated, s.skipped,
    (select count(*) from public.events e where e.canonical_source_id = s.id and e.status = 'pending' and e.created_by is null),
    (select count(*) from public.events e where e.canonical_source_id = s.id and e.status = 'published')
  from public.sources s order by s.created_at desc;
end $$;

-- Events on the site that their own calendar has called off. A moderator decides what that means here.
create function private.feed_cancellations() returns table (event_id uuid, slug text, title text, starts_at timestamptz, all_day boolean, source text, noticed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query
  select e.id, e.slug::text, e.title::text, e.start_time_utc, e.all_day, s.name::text, l.cancelled_at
  from public.source_events l join public.events e on e.id = l.event_id join public.sources s on s.id = l.source_id
  where l.cancelled_at is not null and not l.kept and e.status = 'published' and e.end_time_utc > now()
  order by e.start_time_utc limit 100;
end $$;

-- Which waiting events came from which source, for the review queue.
create function private.event_origins() returns table (event_id uuid, source text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query select e.id, s.name::text from public.events e join public.sources s on s.id = e.canonical_source_id where e.status = 'pending' and e.team_id is null;
end $$;

create function private.keep_event(event uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  update public.source_events set kept = true where event_id = event and cancelled_at is not null;
  return found;
end $$;


-- What the website calls ---------------------------------------------------------------------------

create function public.claim_source(key text default null, source uuid default null, at timestamptz default now()) returns table (id uuid, url text, claim uuid, known jsonb)
language sql set search_path = '' as $$ select * from private.claim_source(key, source, at) $$;
create function public.finish_source(claim uuid, answer jsonb, key text default null, at timestamptz default now()) returns jsonb
language sql set search_path = '' as $$ select private.finish_source(key, claim, answer, at) $$;
create function public.add_source(name text, url text, kind text) returns uuid language sql set search_path = '' as $$ select private.add_source(name, url, kind) $$;
create function public.change_source(source uuid, new_name text default null, active boolean default null) returns boolean
language sql set search_path = '' as $$ select private.change_source(source, new_name, active) $$;
create function public.delete_source(source uuid) returns integer language sql set search_path = '' as $$ select private.delete_source(source) $$;
create function public.source_report() returns table (
  id uuid, name text, url text, kind text, active boolean, state text, problem text, failures integer, reading boolean,
  last_run_at timestamptz, last_success_at timestamptz, next_run_at timestamptz, found integer, added integer, updated integer, skipped jsonb, waiting bigint, published bigint)
language sql stable set search_path = '' as $$ select * from private.source_report() $$;
create function public.feed_cancellations() returns table (event_id uuid, slug text, title text, starts_at timestamptz, all_day boolean, source text, noticed_at timestamptz)
language sql stable set search_path = '' as $$ select * from private.feed_cancellations() $$;
create function public.event_origins() returns table (event_id uuid, source text) language sql stable set search_path = '' as $$ select * from private.event_origins() $$;
create function public.keep_event(event uuid) returns boolean language sql set search_path = '' as $$ select private.keep_event(event) $$;

-- Turns the clock on: every six hours, Supabase Cron calls the website. Run once by hand, see docs/setup.md.
create function private.start_importer(site text) returns text
language plpgsql set search_path = '' as $$
begin
  if site !~ '^https://[a-z0-9.-]+$' then raise exception 'Give the address of the site, such as https://example.com'; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  -- 17 minutes past, away from the full hour, when everybody else calls.
  execute format($job$select cron.schedule('read sources', '17 */6 * * *', $call$
    select net.http_post(url := %L, headers := jsonb_build_object('Authorization', 'Bearer ' || (select value from private.secrets where name = 'reminder key'), 'Content-Type', 'application/json'), body := '{}'::jsonb, timeout_milliseconds := 55000)
  $call$)$job$, site || '/api/sources');
  return 'Sources are read every six hours from ' || site;
end $$;


-- Who may call what --------------------------------------------------------------------------------

do $$ declare f text; begin
  revoke execute on all functions in schema private from public;
  foreach f in array array['may_read_source(text)', 'next_read(timestamptz, integer)', 'source_failed(uuid, uuid, text, timestamptz)', 'take_event(uuid, jsonb, timestamptz)', 'start_importer(text)'] loop
    execute format('revoke execute on function private.%s from public, anon, authenticated', f);
  end loop;
  -- The clock comes in as a visitor and proves itself with the key. A moderator comes in as themselves.
  foreach f in array array['claim_source(text, uuid, timestamptz)', 'finish_source(uuid, jsonb, text, timestamptz)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  execute 'grant execute on function private.claim_source(text, uuid, timestamptz), private.finish_source(text, uuid, jsonb, timestamptz) to anon, authenticated';
  foreach f in array array['add_source(text, text, text)', 'change_source(uuid, text, boolean)', 'delete_source(uuid)', 'source_report()', 'feed_cancellations()', 'event_origins()', 'keep_event(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
    execute format('revoke execute on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
end $$;
