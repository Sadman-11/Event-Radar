-- Postgres cannot use a new enum value in the transaction that adds it, so this has its own file.
-- Tells followers of a host that there is a new event.
alter type public.message_kind add value if not exists 'new_event';
