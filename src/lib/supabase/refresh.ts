import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { patience, supabaseEnv } from './env';

/**
 * Renews a session that is about to run out, before the page is drawn. The page reads the new
 * cookies from the request, and the returned function puts them on the response for the browser.
 * Visitors have no session cookie, so they skip all of this.
 */
export async function refreshSession(request: NextRequest): Promise<(response: NextResponse) => NextResponse> {
  const env = supabaseEnv();
  if (!env || !request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) return (response) => response;
  const fresh: { name: string; value: string; options: CookieOptions }[] = [];
  let headers: Record<string, string> = {};
  const db = createServerClient(env.url, env.key, {
    ...patience,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, cacheHeaders) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        fresh.push(...list);
        // Without these, a shared cache could hand one person's session to another.
        headers = { ...headers, ...cacheHeaders };
      },
    },
  });
  await db.auth.getClaims();
  return (response) => {
    for (const { name, value, options } of fresh) response.cookies.set(name, value, options);
    for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
    return response;
  };
}
