-- Cities that moderators add to the ones built into the site. An event keeps the city's address (its
-- slug) in `events.city`, so a built-in city needs no row here.

create table public.cities (
  slug text primary key check (slug ~ '^[a-z][a-z-]{1,39}$'),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 40),
  name_bn text not null check (char_length(btrim(name_bn)) between 1 and 40),
  created_at timestamptz not null default now()
);
alter table public.cities enable row level security;
revoke all on public.cities from anon, authenticated;
grant select on public.cities to anon, authenticated;
create policy "everyone reads" on public.cities for select to anon, authenticated using (true);

-- Answers done, taken (there is one already), reserved (a built-in city or a page of the site) or bad.
create function private.add_city(city text, english text, bangla text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  if city is null or city !~ '^[a-z][a-z-]{1,39}$'
    or coalesce(char_length(btrim(english)), 0) not between 1 and 40 or coalesce(char_length(btrim(bangla)), 0) not between 1 and 40 then return 'bad'; end if;
  if city = any (array[
      -- built-in cities
      'dhaka', 'chattogram', 'rajshahi', 'khulna', 'sylhet', 'barishal', 'rangpur', 'mymensingh',
      -- words the lists use
      'bangladesh', 'all', 'online', 'home', 'en', 'bn',
      -- pages of the site
      'about', 'account', 'admin', 'api', 'auth', 'calendar', 'create', 'e', 'guide', 'h', 'host', 'join', 'me', 'og', 'old-data', 'privacy', 'sign-in', 'styleguide', 'team', 'terms', 'unsubscribe',
      -- types of event
      'hackathons', 'meetups', 'workshops', 'conferences', 'fests', 'private'])
    or city ~ '-(hackathons|meetups|workshops|conferences|fests)$' then return 'reserved'; end if;
  insert into public.cities (slug, name_en, name_bn) values (city, btrim(english), btrim(bangla)) on conflict (slug) do nothing;
  return case when found then 'done' else 'taken' end;
end $$;

-- The names only: the address stays, so links keep working. Answers done, missing or bad.
create function private.rename_city(city text, english text, bangla text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  if coalesce(char_length(btrim(english)), 0) not between 1 and 40 or coalesce(char_length(btrim(bangla)), 0) not between 1 and 40 then return 'bad'; end if;
  update public.cities c set name_en = btrim(english), name_bn = btrim(bangla) where c.slug = city;
  return case when found then 'done' else 'missing' end;
end $$;

-- Answers done, used (an event is there, whatever its state) or missing.
create function private.remove_city(city text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_role('moderator');
  if exists (select 1 from public.events e where e.city = remove_city.city) then return 'used'; end if;
  delete from public.cities c where c.slug = remove_city.city;
  return case when found then 'done' else 'missing' end;
end $$;

create function public.add_city(city text, english text, bangla text) returns text language sql set search_path = '' as $$ select private.add_city(city, english, bangla) $$;
create function public.rename_city(city text, english text, bangla text) returns text language sql set search_path = '' as $$ select private.rename_city(city, english, bangla) $$;
create function public.remove_city(city text) returns text language sql set search_path = '' as $$ select private.remove_city(city) $$;

do $$ declare f text; begin
  foreach f in array array['add_city(text, text, text)', 'rename_city(text, text, text)', 'remove_city(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
    execute format('revoke execute on function private.%s from public, anon', f);
    execute format('grant execute on function private.%s to authenticated', f);
  end loop;
end $$;

-- The pages read a city's names along with the event. New columns go at the end; the rest is as before.
create or replace view public.event_cards with (security_invoker = true) as
select e.id, e.slug, e.title, e.description, c.slug as category, e.start_time_utc as starts_at, e.end_time_utc as ends_at,
  e.all_day, e.format = 'virtual' as online, e.city, e.area, e.venue,
  coalesce(e.price_min_cents, 0) / 100 as price_min, coalesce(e.price_max_cents, 0) / 100 as price_max,
  e.website_url, e.registration_url, e.banner_image_url as image_url, e.going_count as going, e.capacity,
  e.status, e.previous_start_utc as previous_starts_at, e.is_featured as featured, e.team_id,
  o.slug as host_slug, coalesce(o.name, e.host_name) as host_name, coalesce(o.is_verified, false) as host_verified,
  i.name_en as city_name_en, i.name_bn as city_name_bn
from public.events e
left join public.categories c on c.id = e.category_id
left join public.organizers o on o.id = e.organizer_id
left join public.cities i on i.slug = e.city;
