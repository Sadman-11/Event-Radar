/**
 * The website's database. The key is the public one: the database's own access rules decide what
 * this person may read and change, the same as on the website.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { privateStore } from '../native/private-store';

const env = import.meta.env;
const trimmed = (value: string | undefined) => (value ?? '').trim().replace(/\/+$/, '');

const url = trimmed(env.VITE_SUPABASE_URL);
const key = (env.VITE_SUPABASE_KEY ?? '').trim();

/** The website, for pages the app does not have itself. */
export const SITE = trimmed(env.VITE_SITE_URL) || 'https://eventradar-bd.vercel.app';

/** False when this build was made without the address of the database. */
export const connected = /^https?:\/\//i.test(url) && key.length > 0;

export type Database = SupabaseClient;

const PATIENCE = 12_000;

let made: Promise<Database> | undefined;

/** Loaded when it is first needed, so opening the app to look at a date never waits for it. */
export function backend(): Promise<Database> {
  if (!connected) return Promise.reject(new Error('Not connected'));
  made ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, {
      // PKCE: the answer in the link is useless without a secret that never leaves this phone.
      auth: { flowType: 'pkce', storage: privateStore, storageKey: 'session', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      db: { timeout: PATIENCE, retry: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(PATIENCE) }) },
    }),
  );
  made.catch(() => (made = undefined));
  return made;
}
