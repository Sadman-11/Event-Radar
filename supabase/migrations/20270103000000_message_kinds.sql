-- Postgres cannot use a new enum value in the transaction that adds it, so these have their own file.
alter type public.message_kind add value if not exists 'approved';
alter type public.message_kind add value if not exists 'rejected';
