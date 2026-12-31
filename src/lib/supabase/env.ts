/**
 * Gives up after six seconds and does not try again by itself. The library would retry for
 * much longer, and a person is better off with a page that says so and a button.
 */
export const patience = {
  db: { timeout: 6000, retry: false },
  global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(6000) }) },
};

/** Read when a request comes in, so one build works with any project. Neither value is secret. */
export function supabaseEnv(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL ?? process.env['NEXT_PUBLIC_SUPABASE_URL'];
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  return url && key ? { url, key } : null;
}
