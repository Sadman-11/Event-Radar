import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { sessionClient } from '@/lib/supabase/server';
import { safePath } from '@/lib/viewer';

/** Where the link in the email and Google both come back to. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safePath(q.get('next'), '/team');
  const db = await sessionClient();
  const code = q.get('code');
  const hash = q.get('token_hash');
  let signedIn = false;
  if (db && code) signedIn = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (db && hash) signedIn = !(await db.auth.verifyOtp({ token_hash: hash, type: 'email' })).error;
  if (signedIn) redirect(next);
  redirect(`${next.startsWith('/bn') ? '/bn' : ''}/sign-in?${new URLSearchParams({ error: 'link', next })}`);
}
