-- Adding events on the website.
--
-- Who added an event stays hidden (see the column list in 20261231000100), so these answer only
-- about the person asking.

-- What the person asking may do with one event. The same rules as the policies on events.
create function private.event_access(event uuid) returns table (mine boolean, can_edit boolean, can_remove boolean)
language sql stable security definer set search_path = '' as $$
  select
    e.created_by is not distinct from me.id,
    case when e.team_id is not null then e.team_id in (select private.my_team_ids())
      else (select private.is_moderator()) or (e.created_by = me.id and e.status in ('draft', 'pending', 'published')) end,
    case when e.team_id is not null then e.team_id in (select private.my_team_ids()) and (e.created_by = me.id or private.owns_team(e.team_id))
      else e.created_by = me.id and e.status in ('draft', 'pending') end
  from public.events e, (select (select auth.uid()) as id) me
  where e.id = event and me.id is not null and private.can_see_event(event)
$$;
create function public.event_access(event uuid) returns table (mine boolean, can_edit boolean, can_remove boolean)
language sql stable set search_path = '' as $$ select * from private.event_access(event) $$;

-- The events this person added and can still see, newest first.
create function private.my_events() returns table (event_id uuid)
language sql stable security definer set search_path = '' as $$
  select e.id from public.events e
  where e.created_by = (select auth.uid()) and (e.team_id is null or e.team_id in (select private.my_team_ids()))
  order by e.created_at desc limit 200
$$;
create function public.my_events() returns table (event_id uuid)
language sql stable set search_path = '' as $$ select * from private.my_events() $$;

-- Our server opens links that people paste and shrinks their pictures, so each person gets a limited number.
create function private.use_tool(tool text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.me();
  if tool = 'read link' then perform private.use_limit(tool, 30, interval '1 hour');
  elsif tool = 'add picture' then perform private.use_limit(tool, 30, interval '1 day');
  else raise exception 'No such tool' using errcode = '22023';
  end if;
end $$;
create function public.use_tool(tool text) returns void
language sql set search_path = '' as $$ select private.use_tool(tool) $$;

revoke execute on function private.event_access(uuid), private.my_events(), private.use_tool(text),
  public.event_access(uuid), public.my_events(), public.use_tool(text) from public, anon;
grant execute on function private.event_access(uuid), private.my_events(), private.use_tool(text),
  public.event_access(uuid), public.my_events(), public.use_tool(text) to authenticated;
