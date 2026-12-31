-- What moderators and admins do: review, merge, look back, undo, and give roles.
--
-- Moderators only ever deal with public events. Nothing here shows a team's events, who is going, or
-- anybody's private dates.

-- History ------------------------------------------------------------------------------------------

-- Why something was not accepted. Only its sender and moderators may read it, through review_note().
alter table public.events
  add column review_note text check (char_length(review_note) <= 500),
  add column merged_into uuid references public.events (id) on delete set null;

-- The parts of an event that people change. Counters and dates of change are not news.
create function private.event_facts(e public.events) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'title', e.title, 'description', e.description, 'start_time_utc', e.start_time_utc, 'end_time_utc', e.end_time_utc, 'all_day', e.all_day,
    'format', e.format, 'pricing', e.pricing, 'price_min_cents', e.price_min_cents, 'price_max_cents', e.price_max_cents,
    'website_url', e.website_url, 'registration_url', e.registration_url, 'banner_image_url', e.banner_image_url, 'status', e.status, 'is_featured', e.is_featured,
    'category_id', e.category_id, 'host_name', e.host_name, 'city', e.city, 'area', e.area, 'venue', e.venue, 'capacity', e.capacity,
    'review_note', e.review_note, 'merged_into', e.merged_into)
$$;

-- `changed_by` holds the id of a person, or `importer`. A team's events are its own business and never appear here.
create function private.write_history() returns trigger
language plpgsql security definer set search_path = '' as $$
declare before jsonb; after jsonb; changes jsonb;
begin
  if coalesce(new.team_id, old.team_id) is not null then return null; end if;
  before := case when tg_op <> 'INSERT' then private.event_facts(old) end;
  after := case when tg_op <> 'DELETE' then private.event_facts(new) end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_array(before -> k, after -> k)) into changes from jsonb_object_keys(after) k where before -> k is distinct from after -> k;
    if changes is null then return null; end if;
  end if;
  insert into public.event_audit_log (event_id, action, changed_by, diff_json, snapshot_json)
  values (coalesce(new.id, old.id), (case tg_op when 'INSERT' then 'CREATE' when 'DELETE' then 'DELETE' else 'UPDATE' end)::public.audit_action_type,
    coalesce((select auth.uid())::text, 'importer'), coalesce(changes, '{}'), coalesce(before, after));
  return null;
end $$;
create trigger write_history after insert or update or delete on public.events for each row execute function private.write_history();
create index event_audit_log_newest on public.event_audit_log (created_at desc);
create index event_audit_log_event on public.event_audit_log (event_id, created_at desc);

create function private.need_role(lowest public.app_role) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid()) and role >= lowest) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end $$;

-- Newest first, with names. `before` continues a long list.
create function private.history(before timestamptz, event uuid) returns table (
  id uuid, event_id uuid, slug text, title text, action text, who text, changes jsonb, at timestamptz, can_undo boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query
  select l.id, l.event_id, e.slug::text, coalesce(e.title, l.snapshot_json ->> 'title')::text, l.action::text,
    case when l.changed_by = 'importer' then 'The importer' else coalesce(p.display_name, 'Somebody without a name') end,
    l.diff_json, l.created_at,
    -- Only the latest change can be taken back: undoing an older one would throw away what came after.
    l.action = 'UPDATE' and e.id is not null and not exists (select 1 from public.event_audit_log n where n.event_id = l.event_id and n.created_at > l.created_at)
  from public.event_audit_log l left join public.events e on e.id = l.event_id left join public.profiles p on p.id::text = l.changed_by
  where (history.before is null or l.created_at < history.before) and (history.event is null or l.event_id = history.event)
  order by l.created_at desc limit 50;
end $$;

create function private.undo_change(change uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare l record; s jsonb;
begin
  perform private.need_role('moderator');
  select * into l from public.event_audit_log where id = change;
  if not found or l.action <> 'UPDATE' then return 'missing'; end if;
  perform 1 from public.events where id = l.event_id and team_id is null for update;
  if not found then return 'missing'; end if;
  if exists (select 1 from public.event_audit_log n where n.event_id = l.event_id and n.created_at > l.created_at) then return 'newer'; end if;
  s := l.snapshot_json;
  update public.events set
    title = s ->> 'title', description = s ->> 'description', start_time_utc = (s ->> 'start_time_utc')::timestamptz, end_time_utc = (s ->> 'end_time_utc')::timestamptz,
    all_day = (s ->> 'all_day')::boolean, format = (s ->> 'format')::public.event_format, pricing = (s ->> 'pricing')::public.event_pricing,
    price_min_cents = (s ->> 'price_min_cents')::integer, price_max_cents = (s ->> 'price_max_cents')::integer, website_url = s ->> 'website_url',
    registration_url = s ->> 'registration_url', banner_image_url = s ->> 'banner_image_url', status = (s ->> 'status')::public.event_status,
    is_featured = (s ->> 'is_featured')::boolean, category_id = (s ->> 'category_id')::uuid, host_name = s ->> 'host_name', city = s ->> 'city', area = s ->> 'area',
    venue = s ->> 'venue', capacity = (s ->> 'capacity')::integer, review_note = s ->> 'review_note', merged_into = (s ->> 'merged_into')::uuid, updated_at = now()
  where id = l.event_id;
  return 'done';
end $$;


-- Review -------------------------------------------------------------------------------------------

alter table public.reminders add column note text;

-- Tells whoever sent an event in what became of it.
create function private.tell_sender(event uuid, what public.message_kind, words text) returns void
language sql security definer set search_path = '' as $$
  insert into public.reminders as r (user_id, event_id, kind, channel, offset_minutes, send_at, note)
  select e.created_by, e.id, what, c.channel, 0, private.quiet_morning(now()), words
  from public.events e cross join unnest(enum_range(null::public.reminder_channel)) c(channel)
  where e.id = event and e.created_by is not null and e.created_by is distinct from (select auth.uid())
  on conflict on constraint reminders_once do update
    set send_at = excluded.send_at, note = excluded.note, status = 'waiting', attempts = 0, last_error = null, sent_at = null, claimed_at = null
    where r.status <> 'sending'
$$;

-- Approve, or turn down with a reason. Answers `gone` when somebody else was faster.
create function private.review_event(event uuid, approve boolean, reason text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  perform 1 from public.events where id = event and team_id is null and status = 'pending' for update;
  if not found then return 'gone'; end if;
  if approve then
    update public.events set status = 'published', review_note = null, updated_at = now() where id = event;
    delete from public.reminders where event_id = event and kind = 'rejected' and status = 'waiting';
    perform private.tell_sender(event, 'approved', null);
  else
    if btrim(coalesce(reason, '')) = '' then return 'reason'; end if;
    update public.events set status = 'archived', review_note = left(btrim(reason), 500), updated_at = now() where id = event;
    delete from public.reminders where event_id = event and kind = 'approved' and status = 'waiting';
    perform private.tell_sender(event, 'rejected', left(btrim(reason), 500));
  end if;
  return 'done';
end $$;

create function private.review_note(event uuid) returns text
language sql stable security definer set search_path = '' as $$
  select review_note from public.events where id = event and team_id is null and (created_by = (select auth.uid()) or (select private.is_moderator()))
$$;

-- Two entries for one event become one. `keep` takes the chosen details, and the other one's address leads to it.
create function private.merge_events(keep uuid, other uuid, details jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare k public.events; o public.events;
begin
  perform private.need_role('moderator');
  if keep = other then return 'same'; end if;
  -- Always in the same order, so two moderators at once cannot wait for each other for ever.
  perform 1 from public.events where id in (keep, other) and team_id is null order by id for update;
  select * into k from public.events where id = keep and team_id is null and status in ('pending', 'published');
  select * into o from public.events where id = other and team_id is null and status in ('pending', 'published');
  if k.id is null or o.id is null then return 'gone'; end if;
  update public.events set
    title = coalesce(details ->> 'title', title), description = coalesce(details ->> 'description', description),
    start_time_utc = coalesce((details ->> 'start_time_utc')::timestamptz, start_time_utc), end_time_utc = coalesce((details ->> 'end_time_utc')::timestamptz, end_time_utc),
    all_day = coalesce((details ->> 'all_day')::boolean, all_day),
    website_url = coalesce(details ->> 'website_url', website_url), registration_url = coalesce(details ->> 'registration_url', registration_url),
    banner_image_url = coalesce(details ->> 'banner_image_url', banner_image_url), host_name = coalesce(details ->> 'host_name', host_name),
    city = coalesce(details ->> 'city', city), area = coalesce(details ->> 'area', area), venue = coalesce(details ->> 'venue', venue),
    price_min_cents = coalesce((details ->> 'price_min_cents')::integer, price_min_cents), price_max_cents = coalesce((details ->> 'price_max_cents')::integer, price_max_cents),
    pricing = case when coalesce((details ->> 'price_min_cents')::integer, price_min_cents) > 0 then 'paid'::public.event_pricing else 'free' end,
    -- One of the two was already on the site, so the result is as well.
    status = case when k.status = 'published' or o.status = 'published' then 'published'::public.event_status else k.status end,
    previous_start_utc = case when k.status = 'published' and (details ->> 'start_time_utc')::timestamptz <> k.start_time_utc then k.start_time_utc else previous_start_utc end,
    updated_at = now()
  where id = keep;
  -- Whoever was going to the other one is going to this one, with the same reminders.
  insert into public.rsvps (event_id, user_id, created_at, offsets) select keep, user_id, created_at, offsets from public.rsvps where event_id = other on conflict do nothing;
  insert into public.saved_events (event_id, user_id) select keep, user_id from public.saved_events where event_id = other on conflict do nothing;
  delete from public.rsvps where event_id = other;
  delete from public.saved_events where event_id = other;
  update public.events set status = 'archived', merged_into = keep, review_note = 'It was already on the site.', updated_at = now() where id = other;
  -- An older redirect to the other one now leads here too.
  update public.event_slug_redirects set new_slug = k.slug where new_slug = o.slug;
  insert into public.event_slug_redirects (old_slug, new_slug) values (o.slug, k.slug) on conflict (old_slug) do update set new_slug = excluded.new_slug;
  if o.status = 'pending' then perform private.tell_sender(other, 'approved', null); end if;
  return 'done';
end $$;


-- Reminders ----------------------------------------------------------------------------------------

-- Numbers only, and reasons for failures. Whose reminder it was, and for what, stays with its owner.
create function private.reminder_report() returns table (channel text, status text, n bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query select r.channel::text, r.status::text, count(*) from public.reminders r
    where r.status in ('waiting', 'sending') or coalesce(r.sent_at, r.claimed_at, r.send_at) > now() - interval '7 days'
    group by 1, 2 order by 1, 2;
end $$;
create function private.failed_reminders() returns table (id uuid, kind text, channel text, send_at timestamptz, attempts smallint, reason text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query select r.id, r.kind::text, r.channel::text, r.send_at, r.attempts, r.last_error from public.reminders r where r.status = 'failed' order by r.send_at desc limit 100;
end $$;
create function private.retry_reminder(reminder uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  update public.reminders set status = 'waiting', attempts = 0, send_at = now(), claimed_at = null where id = reminder and status = 'failed';
  return found;
end $$;
-- When the clock last called, so a silent stop is noticed.
create table private.clock (name text primary key, last_call timestamptz not null);
alter table private.clock enable row level security;
create function private.last_calls() returns table (name text, last_call timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  return query select c.name, c.last_call from private.clock c order by 1;
end $$;


-- People -------------------------------------------------------------------------------------------

create function private.people(search text) returns table (id uuid, name text, email text, role text, joined timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_role('admin');
  return query select p.id, p.display_name, u.email::text, p.role::text, p.created_at from public.profiles p join auth.users u on u.id = p.id
    where search is null or btrim(search) = '' or strpos(lower(coalesce(p.display_name, '')), lower(btrim(search))) > 0 or strpos(lower(u.email::text), lower(btrim(search))) > 0
    order by p.role desc, p.created_at desc limit 100;
end $$;

create function private.set_role(person uuid, new_role public.app_role) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('admin');
  -- One at a time, so two admins cannot remove each other in the same moment and leave nobody.
  perform pg_advisory_xact_lock(hashtext('event radar roles'));
  if new_role <> 'admin' and not exists (select 1 from public.profiles where role = 'admin' and id <> person) then return 'last'; end if;
  update public.profiles set role = new_role where id = person;
  return case when found then 'done' else 'missing' end;
end $$;


-- The sender learns the new kinds, and says when it was here ---------------------------------------

drop function public.claim_reminders(text, integer, integer, timestamptz);
alter function private.claim_reminders(text, integer, integer, timestamptz) rename to claim_reminders_without_notes;
create function private.claim_reminders(key text, batch integer, daily_mail integer, at timestamptz) returns table (
  id uuid, kind text, channel text, offset_minutes integer, attempts smallint, locale text, email text, unsubscribe_token uuid, subscriptions jsonb,
  title text, slug text, starts_at timestamptz, previous_starts_at timestamptz, all_day boolean, place text, city text, online boolean, date_kind text, note text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_key(key);
  insert into private.clock values ('reminders', now()) on conflict (name) do update set last_call = excluded.last_call;
  return query select c.*, r.note from private.claim_reminders_without_notes(key, batch, daily_mail, at) c join public.reminders r on r.id = c.id;
end $$;
create function public.claim_reminders(key text, batch integer, daily_mail integer, at timestamptz default now()) returns table (
  id uuid, kind text, channel text, offset_minutes integer, attempts smallint, locale text, email text, unsubscribe_token uuid, subscriptions jsonb,
  title text, slug text, starts_at timestamptz, previous_starts_at timestamptz, all_day boolean, place text, city text, online boolean, date_kind text, note text)
language sql set search_path = '' as $$ select * from private.claim_reminders(key, batch, daily_mail, at) $$;


-- What the website calls ---------------------------------------------------------------------------

create function public.history(before timestamptz default null, event uuid default null) returns table (
  id uuid, event_id uuid, slug text, title text, action text, who text, changes jsonb, at timestamptz, can_undo boolean)
language sql stable set search_path = '' as $$ select * from private.history(before, event) $$;
create function public.undo_change(change uuid) returns text language sql set search_path = '' as $$ select private.undo_change(change) $$;
create function public.review_event(event uuid, approve boolean, reason text default null) returns text language sql set search_path = '' as $$ select private.review_event(event, approve, reason) $$;
create function public.review_note(event uuid) returns text language sql stable set search_path = '' as $$ select private.review_note(event) $$;
create function public.merge_events(keep uuid, other uuid, details jsonb) returns text language sql set search_path = '' as $$ select private.merge_events(keep, other, details) $$;
create function public.reminder_report() returns table (channel text, status text, n bigint) language sql stable set search_path = '' as $$ select * from private.reminder_report() $$;
create function public.failed_reminders() returns table (id uuid, kind text, channel text, send_at timestamptz, attempts smallint, reason text)
language sql stable set search_path = '' as $$ select * from private.failed_reminders() $$;
create function public.retry_reminder(reminder uuid) returns boolean language sql set search_path = '' as $$ select private.retry_reminder(reminder) $$;
create function public.last_calls() returns table (name text, last_call timestamptz) language sql stable set search_path = '' as $$ select * from private.last_calls() $$;
create function public.people(search text default null) returns table (id uuid, name text, email text, role text, joined timestamptz)
language sql stable set search_path = '' as $$ select * from private.people(search) $$;
create function public.set_role(person uuid, new_role public.app_role) returns text language sql set search_path = '' as $$ select private.set_role(person, new_role) $$;

do $$ declare f text; begin
  revoke execute on all functions in schema private from public;
  foreach f in array array['event_facts(public.events)', 'write_history()', 'need_role(public.app_role)', 'tell_sender(uuid, public.message_kind, text)', 'claim_reminders_without_notes(text, integer, integer, timestamptz)'] loop
    execute format('revoke execute on function private.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['history(timestamptz, uuid)', 'undo_change(uuid)', 'review_event(uuid, boolean, text)', 'review_note(uuid)', 'merge_events(uuid, uuid, jsonb)', 'reminder_report()', 'failed_reminders()',
    'retry_reminder(uuid)', 'last_calls()', 'people(text)', 'set_role(uuid, public.app_role)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
    execute format('revoke execute on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
  execute 'grant execute on function public.claim_reminders(text, integer, integer, timestamptz), private.claim_reminders(text, integer, integer, timestamptz) to anon, authenticated';
end $$;
