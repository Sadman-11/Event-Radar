/**
 * The website's stand-in for Supabase, plus what only the app needs: requests from another address
 * (CORS), and signing in with PKCE, where a code is worth nothing without the secret the app kept.
 */
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { startSupabase } from '../../../tests/db/local-supabase.mjs';

export async function startAppSupabase(port) {
  const inner = await startSupabase();
  const codes = new Map();
  const mail = new Map();
  /** Who is signed in to "Google" in this browser, or null to press Cancel. */
  const google = { email: null };
  const post = async (path, body) => (await fetch(inner.url + path, { method: 'POST', body: JSON.stringify(body) })).json();

  /** A one-time code for this person, tied to the secret behind `challenge`. */
  const codeFor = async (email, challenge) => {
    await post('/auth/v1/otp', { email });
    const { hash } = await (await fetch(`${inner.url}/test/mail?to=${email}`)).json();
    const code = randomUUID();
    codes.set(code, { hash, challenge });
    return code;
  };
  const back = (to, params) => {
    const url = new URL(to);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return url.href;
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, prefer, accept', 'Access-Control-Allow-Methods': '*, PATCH, DELETE', 'Access-Control-Expose-Headers': '*' };
    const answer = (status, data) => {
      res.writeHead(status, { ...cors, 'Content-Type': 'application/json' });
      res.end(data === undefined ? undefined : JSON.stringify(data));
    };
    if (req.method === 'OPTIONS') return answer(204);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const q = url.searchParams;
    if (url.pathname === '/auth/v1/authorize') {
      const to = q.get('redirect_to');
      const params = google.email ? { code: await codeFor(google.email, q.get('code_challenge')) } : { error: 'access_denied', error_description: 'The user denied access' };
      res.writeHead(302, { Location: back(to, params) });
      return res.end();
    }
    if (url.pathname === '/auth/v1/otp') {
      const body = JSON.parse(raw.toString());
      mail.set(body.email, back(q.get('redirect_to'), { code: await codeFor(body.email, body.code_challenge) }));
      return answer(200, {});
    }
    if (url.pathname === '/auth/v1/token' && q.get('grant_type') === 'pkce') {
      const { auth_code: code, code_verifier: secret } = JSON.parse(raw.toString());
      const known = codes.get(code);
      codes.delete(code);
      if (!known || createHash('sha256').update(secret ?? '').digest('base64url') !== known.challenge) return answer(400, { error_code: 'bad_code_verifier', msg: 'code challenge does not match' });
      return answer(200, await post('/auth/v1/verify', { token_hash: known.hash }));
    }
    const headers = Object.fromEntries(['authorization', 'accept', 'content-type', 'prefer'].filter((h) => req.headers[h]).map((h) => [h, req.headers[h]]));
    const r = await fetch(inner.url + req.url, { method: req.method, headers, ...(raw.length ? { body: raw } : {}) });
    res.writeHead(r.status, { ...cors, 'Content-Type': r.headers.get('content-type') ?? 'application/json' });
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${port}`, google, mail, sql: (text, values = []) => inner.db.admin(text, values), stop: async () => { server.closeAllConnections(); server.close(); await inner.stop(); } };
}
