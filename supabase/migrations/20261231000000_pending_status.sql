-- Postgres cannot use a new enum value in the transaction that adds it, so this has its own file.
alter type public.event_status add value if not exists 'pending' before 'published';
