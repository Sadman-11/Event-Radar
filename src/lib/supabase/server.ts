import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { patience, supabaseEnv } from './env';

/** Acts as the person who is signed in, so the access rules in the database apply to them. Make one per request. */
export async function sessionClient() {
  // First, so that no page is ever built once and then shown to everyone as signed out.
  const store = await cookies();
  const env = supabaseEnv();
  if (!env) return null;
  return createServerClient(env.url, env.key, {
    ...patience,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies. src/proxy.ts has already refreshed them by then.
        }
      },
    },
  });
}

export const EVENTS_TAG = 'events';

/** Acts as a visitor and always asks the database. For anything that changes something. */
export function visitorClient() {
  const env = supabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: patience.db,
    global: { fetch: (input, init) => patience.global.fetch(input, { ...init, cache: 'no-store' }) },
  });
}

/** Acts as a visitor, for reading only. The answers are the same for everyone, so they are shared for a minute. */
export function publicClient() {
  const env = supabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: patience.db,
    global: { fetch: (input, init) => patience.global.fetch(input, { ...init, next: { revalidate: 60, tags: [EVENTS_TAG] } }) },
  });
}
