/**
 * Starts a stand-in for Supabase and the built site, then runs every browser test, one after the other.
 *
 *   pnpm build
 *   CHROME=path/to/chrome node tests/e2e/all.mjs [names, such as team adding]
 */
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startSupabase } from '../db/local-supabase.mjs';
import { startMailbox } from './mailbox.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['team', 'adding', 'dates', 'reminders', 'admin', 'host-page', 'host-dashboard', 'admin-hosts'];
const PORT = 3000;
const SITE = `http://localhost:${PORT}`;
// Lists are kept for a minute, across restarts too, so the last run's events would show up in this one.
rmSync(new URL('../../.next/cache/fetch-cache', import.meta.url), { recursive: true, force: true });
const supabase = await startSupabase(54321);
const mailbox = await startMailbox();
const env = { ...process.env, ...mailbox.env, SITE, SUPABASE_URL: supabase.url, SUPABASE_PUBLISHABLE_KEY: 'local', NEXT_PUBLIC_SITE_URL: SITE };
const site = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] });
let failed = [];
try {
  // Not the home page: it would remember an empty list of events for a minute.
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${SITE}/robots.txt`).then((r) => r.ok).catch(() => false)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  for (const name of names) {
    console.log(`\n${name}`);
    const code = await new Promise((r) => spawn(process.execPath, [`tests/e2e/${name}.mjs`], { cwd: root, env, stdio: 'inherit' }).on('exit', r));
    if (code !== 0) failed.push(name);
  }
} finally {
  site.kill();
  mailbox.stop();
  await supabase.stop();
}
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nEverything passed');
process.exit(failed.length ? 1 : 0);
