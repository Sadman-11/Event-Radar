import { openFeed } from '@/lib/import/open-link';
import { readDue } from '@/lib/sources/run';
import { visitorClient } from '@/lib/supabase/server';

export const maxDuration = 60;

/** Supabase Cron calls this every six hours. The key it brings is checked by the database, not here. */
export async function POST(request: Request) {
  const key = /^Bearer ([\w-]{32,128})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  const db = visitorClient();
  if (!key || !db) return Response.json({ error: 'No key' }, { status: 401 });
  try {
    const result = await readDue({
      key,
      open: openFeed,
      rpc: async (name, args) => {
        const { data, error } = await db.rpc(name, args);
        if (error) throw Object.assign(new Error(error.message), { code: error.code });
        return data;
      },
    });
    return Response.json(result);
  } catch (e) {
    const wrong = (e as { code?: string }).code === '42501';
    if (!wrong) console.error('The importer stopped:', e);
    return Response.json({ error: wrong ? 'Wrong key' : 'Stopped' }, { status: wrong ? 401 : 500 });
  }
}
