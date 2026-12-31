/**
 * A throwaway Postgres 17, the version Supabase runs, set up the way Supabase sets it up:
 * the same roles, `auth` and `storage` tables cut down to what we use, and migrations that run
 * as `postgres`, which is not a superuser there either.
 *
 * One difference: PostGIS is not in this build. The first migration creates a `geometry` column
 * that the second one drops, so here it becomes a plain `point`.
 */
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';

const MIGRATIONS = new URL('../../supabase/migrations/', import.meta.url);

const SUPABASE = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  create role authenticator login password 'local' noinherit;
  grant anon, authenticated, service_role to authenticator;
  create role postgres login password 'local' createrole createdb bypassrls;
  grant anon, authenticated, service_role to postgres;
  grant create on database app to postgres;
  alter schema public owner to postgres;
  grant usage on schema public to anon, authenticated, service_role;
  -- The generous defaults of older projects, so the tests prove the migration takes them back.
  alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role, postgres;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
  grant all on auth.users to postgres;
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role, postgres;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
  alter table storage.buckets owner to postgres;
  alter table storage.objects owner to postgres;
`;

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

export async function startPostgres() {
  const dir = await mkdtemp(join(tmpdir(), 'event-radar-db-'));
  const port = await freePort();
  const server = new EmbeddedPostgres({
    databaseDir: dir, port, user: 'supabase_admin', password: 'local', persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'fsync=off', '-c', 'shared_buffers=32MB', '-c', 'max_connections=30'],
    onLog: () => {}, onError: () => {},
  });
  await server.initialise();
  await server.start();
  await server.createDatabase('app');
  const url = (user) => `postgres://${user}:local@127.0.0.1:${port}/app`;

  const run = async (user, sql) => {
    const client = new pg.Client(url(user));
    await client.connect();
    try {
      return await client.query(sql);
    } finally {
      await client.end();
    }
  };
  await run('supabase_admin', SUPABASE);
  for (const file of (await readdir(MIGRATIONS)).sort()) {
    const sql = (await readFile(new URL(file, MIGRATIONS), 'utf8'))
      .replace(/CREATE EXTENSION IF NOT EXISTS "postgis";/i, '')
      .replace(/geometry\(Point, 4326\)/i, 'point');
    try {
      await run('postgres', sql);
    } catch (error) {
      // Or the test would wait for a database that nobody stops.
      await server.stop();
      const line = error.position ? sql.slice(0, Number(error.position)).split('\n').length : '?';
      throw new Error(`${file}:${line}: ${error.message}${error.where ? `\n${error.where}` : ''}`);
    }
  }

  const pool = new pg.Pool({ connectionString: url('authenticator'), max: 12 });
  const owner = new pg.Pool({ connectionString: url('postgres'), max: 2 });

  return {
    url,
    /** Runs SQL as the server would, past every access rule. */
    admin: async (sql, values) => (await owner.query(sql, values)).rows,
    /** Runs SQL the way the API does: `person` is a user id, or null for a visitor. */
    as: async (person, sql, values) => {
      const client = await pool.connect();
      try {
        await client.query('begin');
        await client.query(`set local role ${person ? 'authenticated' : 'anon'}`);
        await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(person ? { sub: person, role: 'authenticated' } : { role: 'anon' })]);
        const { rows } = await client.query(sql, values);
        await client.query('commit');
        return rows;
      } catch (error) {
        await client.query('rollback');
        throw error;
      } finally {
        client.release();
      }
    },
    stop: async () => {
      await Promise.all([pool.end(), owner.end()]);
      await server.stop();
      await rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
    },
  };
}
