/**
 * Stands in for the parts of Supabase the website uses, on top of the test Postgres, so the whole
 * site can be tried without a project or Docker. It understands only the requests this site makes.
 * Tests only: everybody's sign-in link can be read from /test/mail.
 *
 *   node tests/db/local-supabase.mjs 54321
 */
import { createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { startPostgres } from './local-postgres.mjs';

const SECRET = randomUUID();
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const sign = (body) => createHmac('sha256', SECRET).update(body).digest('base64url');
const id = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw Object.assign(new Error(`bad name ${name}`), { status: 400 });
  return `"${name}"`;
};

export async function startSupabase(port = 0) {
  const db = await startPostgres();
  const mail = new Map();
  const files = new Map();
  const refresh = new Map();

  const session = (user) => {
    const now = Math.floor(Date.now() / 1000);
    const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600, session_id: randomUUID() })}`;
    const token = randomUUID();
    refresh.set(token, user);
    return { access_token: `${body}.${sign(body)}`, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: token, user: { ...user, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
  };
  const claims = (req) => {
    const [head, body, signature] = (req.headers.authorization ?? '').replace(/^Bearer /, '').split('.');
    if (!signature || sign(`${head}.${body}`) !== signature) return null;
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    return data.exp > Date.now() / 1000 ? data : null;
  };

  const auth = async (path, q, body, req) => {
    if (path === 'settings') return [200, { external: { google: false, email: true } }];
    if (path === 'otp') {
      const [user] = await db.admin('insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id, email', [body.email]);
      const hash = randomUUID();
      mail.set(user.email, { hash, link: `${q.get('redirect_to')}&token_hash=${hash}&type=email`, user });
      return [200, {}];
    }
    if (path === 'verify') {
      const found = [...mail.values()].find((m) => m.hash === body.token_hash);
      if (!found) return [403, { code: 'otp_expired', error_code: 'otp_expired', msg: 'Email link is invalid or has expired' }];
      mail.delete(found.user.email);
      return [200, session(found.user)];
    }
    if (path === 'token') {
      const user = refresh.get(body.refresh_token);
      refresh.delete(body.refresh_token);
      return user ? [200, session(user)] : [400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }];
    }
    const me = claims(req);
    if (!me) return [401, { error_code: 'bad_jwt', msg: 'invalid JWT' }];
    if (path === 'logout') return [204, null];
    const [user] = path === 'user' ? await db.admin('select id, email from auth.users where id = $1', [me.sub]) : [];
    return user ? [200, session(user).user] : [404, { msg: 'not found' }];
  };

  const rest = async (method, path, q, body, req) => {
    const person = claims(req)?.sub ?? null;
    const values = [];
    const bind = (v) => `$${values.push(v)}`;
    if (path.startsWith('rpc/')) {
      const name = path.slice(4);
      // A list is JSON for one argument and a Postgres array for another, so the types decide.
      const [types] = await db.admin(`select coalesce(json_object_agg(a.name, a.type::regtype::text), '{}') as of from pg_proc p,
        unnest(p.proargnames, coalesce(p.proallargtypes, p.proargtypes::oid[])) as a(name, type) where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [name]);
      const args = Object.entries(body).map(([k, v]) => `${id(k)} => ${bind(/^jsonb?$/.test(types.of[k] ?? '') ? JSON.stringify(v) : v)}`);
      const rows = await db.as(person, `select * from public.${id(name)}(${args.join(', ')})`, values);
      const single = rows.length === 1 && Object.keys(rows[0]).length === 1 && name in rows[0];
      return [200, single ? rows[0][name] : rows];
    }
    const filters = [];
    for (const [key, raw] of q) {
      if (['select', 'order', 'limit', 'offset', 'columns'].includes(key)) continue;
      const not = raw.startsWith('not.');
      const [, op, value] = /^(\w+)\.([\s\S]*)$/.exec(not ? raw.slice(4) : raw);
      const sql =
        op === 'is' && value === 'null' ? `${id(key)} is null`
        : op === 'in' ? `${id(key)}::text = any(${bind(value.slice(1, -1).split(',').map((s) => s.replace(/^"|"$/g, '')))})`
        : { eq: '=', gt: '>', lt: '<', gte: '>=', lte: '<=', ilike: 'ilike' }[op] ? `${id(key)} ${{ eq: '=', gt: '>', lt: '<', gte: '>=', lte: '<=', ilike: 'ilike' }[op]} ${bind(value)}`
        : null;
      if (!sql) throw Object.assign(new Error(`filter ${op} is not in the stand-in`), { status: 400 });
      filters.push(not ? `not (${sql})` : sql);
    }
    const where = filters.length ? ` where ${filters.join(' and ')}` : '';
    const table = `public.${id(path)}`;
    if (method === 'HEAD') {
      const [{ n }] = await db.as(person, `select count(*)::int as n from ${table}${where}`, values);
      return [200, null, { 'Content-Range': `*/${n}` }];
    }
    if (method === 'GET') {
      const columns = (q.get('select') ?? '*') === '*' ? '*' : q.get('select').split(',').map(id).join(', ');
      const order = q.get('order')?.split(',').map((o) => { const [c, way] = o.split('.'); return `${id(c)} ${way === 'desc' ? 'desc' : 'asc'}`; }).join(', ');
      const rows = await db.as(person, `select ${columns} from ${table}${where}${order ? ` order by ${order}` : ''}${q.get('limit') ? ` limit ${Number(q.get('limit'))}` : ''}${q.get('offset') ? ` offset ${Number(q.get('offset'))}` : ''}`, values);
      if (!req.headers.accept?.includes('vnd.pgrst.object')) return [200, rows];
      return rows.length === 1 ? [200, rows[0]] : [406, { code: 'PGRST116', message: 'not one row', details: `The result contains ${rows.length} rows` }];
    }
    if (method === 'DELETE') await db.as(person, `delete from ${table}${where}`, values);
    else if (method === 'PATCH') {
      const set = Object.entries(body).map(([k, v]) => `${id(k)} = ${bind(v)}`).join(', ');
      // Like the real one: the rows that changed, for whoever asks to see them.
      const back = /return=representation/.test(req.headers.prefer ?? '') ? ` returning ${(q.get('select') ?? '*').split(',').map((c) => (c === '*' ? c : id(c))).join(', ')}` : '';
      const changed = await db.as(person, `update ${table} set ${set}${where}${back}`, values);
      if (back) return [200, changed];
    } else {
      const row = Array.isArray(body) ? body[0] : body;
      const keys = Object.keys(row);
      await db.as(person, `insert into ${table} (${keys.map(id).join(', ')}) values (${keys.map((k) => bind(row[k])).join(', ')})`, values);
    }
    return [method === 'POST' ? 201 : 204, null];
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    let status, data, more;
    try {
      if (url.pathname.startsWith('/storage/v1/object/public/')) {
        const file = files.get(url.pathname.slice(26));
        res.writeHead(file ? 200 : 404, { 'Content-Type': 'image/webp' });
        return res.end(file);
      }
      const upload = req.method === 'POST' && /^\/storage\/v1\/object\/(posters\/.+)$/.exec(url.pathname)?.[1];
      if (upload) {
        const me = claims(req)?.sub;
        await db.as(me ?? null, "insert into storage.objects (bucket_id, name) values ('posters', $1)", [upload.slice(8)]);
        // The library sends a form for a Blob and the bare bytes for a Buffer.
        files.set(upload, raw);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ Key: upload, Id: randomUUID() }));
      }
      const body = raw.length ? JSON.parse(raw.toString()) : {};
      if (req.method === 'DELETE' && url.pathname === '/storage/v1/object/posters') {
        for (const name of body.prefixes) files.delete(`posters/${name}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end('[]');
      }
      if (url.pathname === '/test/mail') [status, data] = [200, mail.get(url.searchParams.get('to')) ?? null];
      else if (url.pathname === '/test/sql') [status, data] = [200, await db.admin(body.sql, body.values)];
      else if (url.pathname.startsWith('/auth/v1/')) [status, data] = await auth(url.pathname.slice(9), url.searchParams, body, req);
      else if (url.pathname.startsWith('/rest/v1/')) [status, data, more] = await rest(req.method, url.pathname.slice(9), url.searchParams, body, req);
      else if (url.pathname.startsWith('/storage/v1/object/list/')) [status, data] = [200, []];
      else [status, data] = [404, { message: 'not in the stand-in' }];
    } catch (error) {
      const denied = error.code === '42501';
      status = error.status ?? (denied ? (claims(req) ? 403 : 401) : error.code === '23505' ? 409 : error.code === 'PT429' ? 429 : 400);
      data = { code: error.code ?? 'XX000', message: error.message, details: null, hint: null };
    }
    res.writeHead(status, { 'Content-Type': 'application/json', ...more });
    res.end(req.method === 'HEAD' || (data === null && status === 204) ? undefined : JSON.stringify(data));
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, db, stop: async () => { server.closeAllConnections(); server.close(); await db.stop(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const supabase = await startSupabase(Number(process.argv[2] ?? 54321));
  console.log(`ready ${supabase.url}`);
  const end = () => supabase.stop().then(() => process.exit(0));
  process.on('SIGINT', end);
  process.on('SIGTERM', end);
}
