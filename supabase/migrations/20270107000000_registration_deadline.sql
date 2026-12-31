-- When registration closes, so that people can see first what they have to sign up for first.
-- Empty when nobody has said. There is no rule against a date after the event: a host who moves the
-- event to an earlier day should not be stopped by it.
alter table public.events add column register_by timestamptz;
grant select (register_by) on public.events to anon, authenticated;
grant insert (register_by), update (register_by) on public.events to authenticated;

-- The lists read it with the event. New columns go at the end; the rest is as before.
create or replace view public.event_cards with (security_invoker = true) as
select e.id, e.slug, e.title, e.description, c.slug as category, e.start_time_utc as starts_at, e.end_time_utc as ends_at,
  e.all_day, e.format = 'virtual' as online, e.city, e.area, e.venue,
  coalesce(e.price_min_cents, 0) / 100 as price_min, coalesce(e.price_max_cents, 0) / 100 as price_max,
  e.website_url, e.registration_url, e.banner_image_url as image_url, e.going_count as going, e.capacity,
  e.status, e.previous_start_utc as previous_starts_at, e.is_featured as featured, e.team_id,
  o.slug as host_slug, coalesce(o.name, e.host_name) as host_name, coalesce(o.is_verified, false) as host_verified,
  i.name_en as city_name_en, i.name_bn as city_name_bn,
  e.register_by
from public.events e
left join public.categories c on c.id = e.category_id
left join public.organizers o on o.id = e.organizer_id
left join public.cities i on i.slug = e.city;

-- The history, undoing and joining two entries know about it too. Everything else in these is as before.
create or replace function private.event_facts(e public.events) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'title', e.title, 'description', e.description, 'start_time_utc', e.start_time_utc, 'end_time_utc', e.end_time_utc, 'all_day', e.all_day,
    'format', e.format, 'pricing', e.pricing, 'price_min_cents', e.price_min_cents, 'price_max_cents', e.price_max_cents,
    'website_url', e.website_url, 'registration_url', e.registration_url, 'register_by', e.register_by, 'banner_image_url', e.banner_image_url, 'status', e.status, 'is_featured', e.is_featured,
    'category_id', e.category_id, 'host_name', e.host_name, 'city', e.city, 'area', e.area, 'venue', e.venue, 'capacity', e.capacity,
    'review_note', e.review_note, 'merged_into', e.merged_into)
$$;

create or replace function private.undo_change(change uuid) returns text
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
    registration_url = s ->> 'registration_url',
    -- Changes from before this column say nothing about it.
    register_by = case when s ? 'register_by' then (s ->> 'register_by')::timestamptz else register_by end, banner_image_url = s ->> 'banner_image_url', status = (s ->> 'status')::public.event_status,
    is_featured = (s ->> 'is_featured')::boolean, category_id = (s ->> 'category_id')::uuid, host_name = s ->> 'host_name', city = s ->> 'city', area = s ->> 'area',
    venue = s ->> 'venue', capacity = (s ->> 'capacity')::integer, review_note = s ->> 'review_note', merged_into = (s ->> 'merged_into')::uuid, updated_at = now()
  where id = l.event_id;
  return 'done';
end $$;

create or replace function private.merge_events(keep uuid, other uuid, details jsonb) returns text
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
    register_by = coalesce((details ->> 'register_by')::timestamptz, register_by, o.register_by),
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
