import { NextResponse, type NextRequest } from 'next/server';
import { refreshSession } from '@/lib/supabase/refresh';

/** English has no prefix in the address bar, so `/e/x` is served from `/en/e/x`. Bangla is `/bn/e/x`. */
function route(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const first = pathname.split('/')[1];
  if (first === 'bn') return NextResponse.next({ request });
  const url = request.nextUrl.clone();
  if (first === 'en') {
    if (/\/(opengraph|twitter)-image/.test(pathname)) return NextResponse.next({ request });
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  url.pathname = `/en${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url, { request });
}

export async function proxy(request: NextRequest) {
  const withSession = await refreshSession(request);
  return withSession(route(request));
}

export const config = {
  matcher: ['/((?!_next/|api/|auth/|admin|submit|brand/|sw\\.js$|.*\\.(?:png|jpg|svg|ico|webmanifest|xml|txt|woff2)$|icon|apple-icon|manifest).*)'],
};
