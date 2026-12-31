import { visitorClient } from '@/lib/supabase/server';

/** The "Unsubscribe" button that mail programs show next to the sender. They send this without opening a page. */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get('t') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(token)) return new Response('Not found', { status: 404 });
  const answer = await visitorClient()?.rpc('unsubscribe', { token, stop: true });
  return new Response(null, { status: !answer || answer.error ? 500 : answer.data ? 200 : 404 });
}
