import { openMailer } from '@/lib/reminders/email';
import { runReminders, sendPush } from '@/lib/reminders/run';
import { siteUrl } from '@/lib/site';
import { visitorClient } from '@/lib/supabase/server';

export const maxDuration = 60;

/** Supabase Cron calls this every five minutes. The key it brings is checked by the database, not here. */
export async function POST(request: Request) {
  const key = /^Bearer ([\w-]{32,128})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  const db = visitorClient();
  if (!key || !db) return Response.json({ error: 'No key' }, { status: 401 });
  const mailer = openMailer();
  try {
    const result = await runReminders({
      key,
      mailer,
      push: sendPush(siteUrl()),
      site: siteUrl(),
      rpc: async (name, args) => {
        const { data, error } = await db.rpc(name, args);
        if (error) throw Object.assign(new Error(error.message), { code: error.code });
        return data;
      },
    });
    return Response.json(result);
  } catch (e) {
    const wrong = (e as { code?: string }).code === '42501';
    if (!wrong) console.error('Reminders stopped:', e);
    return Response.json({ error: wrong ? 'Wrong key' : 'Stopped' }, { status: wrong ? 401 : 500 });
  } finally {
    mailer?.close();
  }
}
