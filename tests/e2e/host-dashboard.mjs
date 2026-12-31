/**
 * Somebody starts a host, adds an event that waits, gets verified, adds one that is live at once,
 * sees a guest in the list and the file, and copies an event. Nobody else can open any of it.
 *
 *   CHROME=path/to/chrome node tests/e2e/all.mjs host-dashboard
 */
import { readFile } from 'node:fs/promises';
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const step = (page, name) => page.getByRole('heading', { name }).waitFor();
const soon = new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10);
const eventOf = async (title) => (await sql('select slug, status::text, organizer_id from public.events where title = $1', [title]))[0];
const clubName = `Robotics Club ${run}`;

async function add(page, title, button) {
  await page.getByRole('textbox', { name: 'Event name' }).fill(title);
  await page.locator('label', { hasText: 'Workshop' }).click();
  await next(page);
  await step(page, 'When is it?');
  await page.getByLabel('Date').fill(soon);
  await page.getByLabel('Starts').fill('10:00');
  await next(page);
  await step(page, 'Where is it?');
  await page.getByLabel('City').selectOption('khulna');
  for (const name of ['What should people know?', 'Does this look right?']) {
    await next(page);
    await step(page, name);
  }
  await page.getByRole('button', { name: button, exact: true }).click();
  await page.waitForURL(/\/e\//);
}

const host = await person(390);
await signIn(host, `host-${run}@example.com`, '/host');
await host.getByLabel('Name of the host').fill(clubName);
await host.getByLabel('About the host').fill('Robots every Friday.');
await host.getByRole('button', { name: 'Start a host' }).click();
await host.waitForURL(/\/host\/robotics-club/);
const club = new URL(host.url()).pathname.split('/')[2];
ok('a new host says its events are reviewed first', await host.getByText('are checked before everyone can see them').isVisible());
await shot(host, 'host-new');

const first = `Line follower basics ${run}`;
await host.getByRole('link', { name: 'Add an event', exact: true }).click();
await add(host, first, 'Send for review');
const waiting = await eventOf(first);
ok('an event of an unverified host waits, under the host', waiting.status === 'pending' && waiting.organizer_id !== null, JSON.stringify(waiting));

// A moderator verifies the host.
await sql('update public.organizers set is_verified = true where slug = $1', [club]);
const second = `Sumo robot night ${run} with a very long name that goes on and on to see how the row holds up`;
await host.goto(`${SITE}/create?host=${club}`);
await add(host, second, 'Add event');
const live = await eventOf(second);
ok('a verified host’s event is live at once', live.status === 'published' && live.organizer_id !== null, JSON.stringify(live));

const guest = await person(360);
await signIn(guest, `guest-${run}@example.com`, `/e/${live.slug}`);
await sql('update public.profiles set display_name = $2 where id = (select id from auth.users where email = $1)', [`guest-${run}@example.com`, '=রিমা Akter']);
await guest.goto(`${SITE}/e/${live.slug}`);
await guest.getByRole('button', { name: 'I\'m going' }).first().click();
await guest.getByText('You are going').first().waitFor();

await host.goto(`${SITE}/host/${club}`);
ok('the dashboard lists both', await host.getByText(first).isVisible() && await host.getByText(second).isVisible());
await shot(host, 'host-dashboard');
await host.getByRole('link', { name: `Guest list of ${second}` }).click();
await host.getByText('=রিমা Akter').waitFor();
ok('the guest is in the list', true);
await shot(host, 'host-guests');
const [file] = await Promise.all([host.waitForEvent('download'), host.getByRole('link', { name: 'Download as CSV' }).click()]);
const csv = await readFile(await file.path(), 'utf8');
ok('and in the file, which runs nothing', csv.startsWith('\ufeff') && csv.includes('"\'=রিমা Akter"') && !csv.includes('@example.com'), csv);

await host.goto(`${SITE}/host/${club}`);
await host.getByRole('link', { name: `Copy ${second}` }).click();
await host.getByRole('textbox', { name: 'Event name' }).waitFor();
ok('a copy opens filled in', (await host.getByRole('textbox', { name: 'Event name' }).inputValue()) === second);

const other = await person(768);
await signIn(other, `other-${run}@example.com`, '/host');
for (const path of [`/host/${club}`, `/host/${club}/guests/${live.slug}`, `/host/${club}/guests/${live.slug}/csv`])
  ok(`somebody else gets 404 at ${path}`, (await other.goto(`${SITE}${path}`)).status() === 404);

await host.goto(`${SITE}/bn/host/${club}`);
await shot(host, 'host-dashboard-bn');
await finish();
