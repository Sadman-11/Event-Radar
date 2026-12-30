import { NextResponse, type NextRequest } from 'next/server';

/** English has no prefix in the address bar, so `/e/x` is served from `/en/e/x`. Bangla is `/bn/e/x`. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split('/')[1];
  if (first === 'bn') return NextResponse.next();
  const url = request.nextUrl.clone();
  if (first === 'en') {
    if (/\/(opengraph|twitter)-image/.test(pathname)) return NextResponse.next();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  url.pathname = `/en${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/|api/|admin|submit|brand/|.*\\.(?:png|jpg|svg|ico|webmanifest|xml|txt|woff2)$|icon|apple-icon|manifest).*)'],
};
