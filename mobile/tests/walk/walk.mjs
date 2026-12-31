/**
 * Two teammates use the real screens in a phone-sized browser, against a temporary database.
 * Notifications, the share menu and the way back from the phone's browser need a phone.
 *
 *   CHROME=path/to/chrome SHOTS=folder node tests/walk/walk.mjs
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { startAppSupabase } from './supabase.mjs';

const APP = 'http://localhost:3301';
const dist = join(tmpdir(), 'event-radar-walk');
const shots = process.env.SHOTS;
let failures = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failures++;
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail);
};

const supabase = await startAppSupabase(54521);
Object.assign(process.env, { VITE_SUPABASE_URL: supabase.url, VITE_SUPABASE_KEY: 'test', VITE_SITE_URL: 'https://site.example' });
await build({ root: join(import.meta.dirname, '../..'), logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const site = createServer(async (req, res) => {
  const path = new URL(req.url, APP).pathname;
  try {
    const body = await readFile(join(dist, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => site.listen(3301, resolve));

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const errors = [];
async function person(width, locale = 'en-GB') {
  const context = await browser.newContext({ viewport: { width, height: 800 }, locale, timezoneId: 'Asia/Dhaka', permissions: ['notifications', 'clipboard-read', 'clipboard-write'], reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(APP);
  return page;
}
/** Looks for anything wider than the phone, at both sizes, and takes a picture. */
async function shot(page, name) {
  const before = page.viewportSize();
  const wide = [];
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(60);
    const found = await page.evaluate(() => {
      const open = [...document.querySelectorAll('.layer:not([inert]), .tabs:not([inert]) .pane:not([hidden]), dialog[open], .tabbar')];
      return open.flatMap((root) => [...root.querySelectorAll('*')])
        .filter((el) => !el.closest('.chips, .sr, input[type=date]') && el.getClientRects().length > 0)
        .filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 || (el.scrollWidth > el.clientWidth + 1 && el.matches('.scroll, button, .btn, .panel, .card')); })
        .map((el) => `${el.tagName}.${el.className}`).slice(0, 3);
    });
    if (found.length) wide.push(`${width}: ${found}`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${width}.png` });
  }
  await page.setViewportSize(before);
  ok(`${name} fits a phone`, wide.length === 0, wide.join(' | '));
}
const tab = (page, name) => page.locator('.tabbar').getByRole('button', { name, exact: true }).click();
const pane = (page) => page.locator('.tabs .pane:not([hidden])');
const top = (page) => page.locator('.layer:not([inert])');
const card = (page, title) => pane(page).locator('.card', { has: page.getByRole('button', { name: title, exact: true }) }).first();
const seen = (locator) => locator.waitFor().then(() => true, () => false);
const back = (page) => top(page).getByRole('button', { name: 'Back' }).click();

const LONG = 'Bangladesh Undergraduate Programming Contest and Machine Learning Summit for Everybody 2027';
const WORD = 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft';
const BANGLA = 'বর্ষাকালের আলোকচিত্র নিয়ে কর্মশালা ও প্রদর্শনী';
const add = (slug, title, days, more = {}) =>
  supabase.sql(
    `insert into public.events (slug, title, description, status, category_id, city, area, venue, start_time_utc, end_time_utc, price_min_cents, price_max_cents, pricing, capacity, team_id, registration_url, all_day, register_by)
     select $1, $2, 'Bring a laptop and a charger.', $3::public.event_status, id, 'dhaka', $4, $5, date_trunc('hour', now()) + $6 * interval '1 day', date_trunc('hour', now()) + $6 * interval '1 day' + interval '3 hours',
       $7::int, $7::int, (case when $7::int > 0 then 'paid' else 'free' end)::public.event_pricing, $8::int, $9::uuid, $10, $11, now() + $13 * interval '1 day' from public.categories where slug = $12 returning id`,
    [slug, title, more.status ?? 'published', more.area ?? 'Palashi', more.venue ?? 'BUET', days, more.price ?? 0, more.capacity ?? null, more.team ?? null, more.register ?? null, more.allDay ?? false, more.type ?? 'hackathons', more.closes ?? null],
  );

try {
  // Before anything is published
  const nadia = await person(360);
  ok('the app opens on My dates', await seen(pane(nadia).getByText('Add your first date')));
  await tab(nadia, 'Discover');
  ok('an empty list reads as "no events yet"', await seen(pane(nadia).getByText('No events yet')));
  await shot(nadia, 'discover-empty');

  await add('bitfest', 'KUET BitFest', 3, { register: 'https://example.com/register', capacity: 40 });
  await add('long', LONG, 4, { type: 'conferences', price: 20000, closes: -1 });
  await add('word', WORD, 5, { type: 'meetups' });
  await add('bangla', BANGLA, 12, { type: 'workshops', closes: 4, area: 'শাহবাগ', venue: 'চারুকলা' });
  await add('fest', 'All-day campus fest', 20, { type: 'fests', allDay: true });
  await add('full', 'Tiny workshop', 6, { type: 'workshops', capacity: 1 });
  await add('hidden', 'Waiting for review', 3, { status: 'pending' });
  await add('far', 'Next season', 90);
  await add('early', 'Season opener', 85, { closes: 2, type: 'fests' });
  await pane(nadia).getByRole('button', { name: 'Look again' }).click();
  ok('public events show once they are published', await seen(card(nadia, 'KUET BitFest')));
  ok('nothing that waits for review, or is too far away', (await pane(nadia).getByText(/Waiting for review|Next season/).count()) === 0);
  await shot(nadia, 'discover');
  await nadia.evaluate(() => document.querySelector('.pane:not([hidden]) .scroll').scrollTo(0, 620));
  await shot(nadia, 'discover-lower');
  ok('an event far away is not in the list by date', (await pane(nadia).getByText('Season opener').count()) === 0);
  await pane(nadia).getByRole('button', { name: 'Registration deadline' }).click();
  await pane(nadia).getByRole('heading', { name: 'Next deadlines' }).waitFor();
  const titles = await pane(nadia).locator('.card h3').allInnerTexts();
  const flat = titles.map((x) => x.replace(/[\s\u00ad]+/g, ' ').trim());
  ok('the other order puts what closes first on top', flat[0] === 'Season opener' && flat[1] === BANGLA && flat.at(-1).startsWith(LONG.slice(0, 30)), flat.join(' / '));
  ok('and says by when to register', await seen(pane(nadia).getByText(/^Register by \d+ \w+$/).first()));
  ok('events without a deadline have a place of their own', await seen(pane(nadia).getByRole('heading', { name: 'No deadline given' })));
  await nadia.evaluate(() => document.querySelector('.pane:not([hidden]) .scroll').scrollTo(0, 0));
  await shot(nadia, 'discover-deadlines');
  await card(nadia, 'Season opener').getByRole('button', { name: 'Season opener', exact: true }).click();
  ok('its page names the day and time', await seen(top(nadia).getByText(/^Register by \w+ \d+ \w+/)));
  await shot(nadia, 'event-deadline');
  await back(nadia);
  await pane(nadia).getByRole('button', { name: 'Event date' }).click();

  // Without a connection
  const gone = (route) => route.abort();
  await nadia.route(`${supabase.url}/**`, gone);
  await nadia.evaluate(() => {
    const key = 'CapacitorStorage.er.events';
    const kept = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...kept, at: kept.at - 3_600_000 }));
  });
  await nadia.reload();
  await tab(nadia, 'Discover');
  ok('the last list opens offline', await seen(card(nadia, 'KUET BitFest')));
  ok('and says how old it is', await seen(pane(nadia).getByText(/Last updated: Today|Last updated: .+/)));
  await shot(nadia, 'discover-offline');
  const stranger = await person(360);
  await stranger.route(`${supabase.url}/**`, gone);
  await tab(stranger, 'Discover');
  ok('a first visit offline is an error, not an empty list', await seen(pane(stranger).getByText('Events could not be loaded')));
  await nadia.unroute(`${supabase.url}/**`, gone);
  await nadia.reload();
  await tab(nadia, 'Discover');
  await card(nadia, 'KUET BitFest').getByRole('button', { name: 'Save KUET BitFest to My dates' }).click();
  ok('saving works signed out, and offers exact reminders once', await seen(nadia.locator('dialog[open]').getByRole('heading', { name: 'Get reminders on time' })));
  await nadia.locator('dialog[open]').getByRole('button', { name: 'Not now' }).click();

  // Signing in
  await tab(nadia, 'Team');
  ok('Team explains itself signed out', await seen(pane(nadia).getByText('See where your team is going')));
  await shot(nadia, 'team-out');
  await pane(nadia).getByLabel('Email').fill('nadia@');
  await pane(nadia).getByRole('button', { name: 'Send me a link' }).click();
  ok('a wrong address is explained', await seen(pane(nadia).getByText('That is not an email address.')));
  await pane(nadia).getByRole('button', { name: 'Continue with Google' }).click();
  await nadia.waitForURL(`${APP}/`);
  await tab(nadia, 'Team');
  ok('Cancel at Google changes nothing', await seen(pane(nadia).getByText('See where your team is going')));
  supabase.google.email = 'nadia@example.com';
  await pane(nadia).getByRole('button', { name: 'Continue with Google' }).click();
  ok('Google leads back, to starting a team', await seen(pane(nadia).getByText('Start your team')));
  await shot(nadia, 'team-start');
  await pane(nadia).getByLabel('Team name').fill('Bit Benders');
  await pane(nadia).getByRole('button', { name: 'Start team' }).click();
  ok('a name is needed', await seen(pane(nadia).getByText('Write your name, up to 60 letters.')));
  await pane(nadia).getByLabel('Your name').fill('Nadia');
  await pane(nadia).getByRole('button', { name: 'Start team' }).click();
  ok('the team exists', await seen(pane(nadia).getByRole('heading', { name: 'Bit Benders' })));
  await pane(nadia).getByRole('button', { name: 'Share the invite link' }).click();
  await nadia.getByText('Link copied').waitFor();
  const message = await nadia.evaluate(() => navigator.clipboard.readText());
  ok('the invite names the team and has a link', /Join Bit Benders on Event Radar\r?\nhttps:\/\/site\.example\/join\/[0-9a-f]{32}$/.test(message), message);

  // A teammate, by email, on another phone
  const rafi = await person(390);
  await tab(rafi, 'Team');
  await pane(rafi).getByLabel('Email').fill('rafi@example.com');
  await pane(rafi).getByRole('button', { name: 'Send me a link' }).click();
  await pane(rafi).getByText('We sent you a link').waitFor();
  const link = supabase.mail.get('rafi@example.com');
  await stranger.unroute(`${supabase.url}/**`, gone);
  await stranger.goto(link);
  ok('the link does not work on another phone', await seen(pane(stranger).getByText('Signing in did not finish.', { exact: false })));
  await pane(rafi).getByRole('button', { name: 'Send me a link' }).click();
  await rafi.waitForTimeout(500);
  await rafi.goto(supabase.mail.get('rafi@example.com'));
  ok('the link signs in on this one', await seen(pane(rafi).getByText('Start your team')));
  await pane(rafi).getByLabel('Invite link').fill('https://example.com/nothing');
  await pane(rafi).getByRole('button', { name: 'Continue', exact: true }).click();
  ok('a wrong invite is explained', await seen(pane(rafi).getByText('That is not an invite link.', { exact: false })));
  await pane(rafi).getByLabel('Invite link').fill(message);
  await pane(rafi).getByRole('button', { name: 'Continue', exact: true }).click();
  ok('the invite says what it is for', await seen(top(rafi).getByRole('heading', { name: 'Join Bit Benders' })));
  await top(rafi).getByLabel('Your name').fill('রাফি');
  await shot(rafi, 'join');
  await top(rafi).getByRole('button', { name: 'Join team' }).click();
  ok('and lets them in', await seen(pane(rafi).getByRole('heading', { name: 'Bit Benders' })));

  // "I'm going"
  await tab(nadia, 'Discover');
  await card(nadia, LONG).getByRole('button', { name: LONG, exact: true }).click();
  await top(nadia).getByRole('button', { name: 'I’m going' }).click();
  ok('going is confirmed', await seen(nadia.getByText('You are going. It is in My dates.')));
  ok('and can be taken back', await seen(top(nadia).getByRole('button', { name: 'Can’t go' })));
  await nadia.waitForTimeout(600);
  await shot(nadia, 'event-going');
  const [{ n }] = await supabase.sql("select count(*)::int as n from public.rsvps r join public.events e on e.id = r.event_id where e.slug = 'long'");
  ok('the database knows', n === 1);
  await back(nadia);
  await tab(nadia, 'My dates');
  ok('the phone keeps the date', await seen(card(nadia, LONG)));
  await shot(nadia, 'mine');
  const [{ id: team }] = await supabase.sql('select id from public.teams');
  await add('practice', 'Contest practice', 2, { team, type: 'meetups' });
  await supabase.sql("insert into public.rsvps (event_id, user_id) select e.id, u.id from public.events e, auth.users u where e.slug in ('bangla', 'practice') and u.email = 'rafi@example.com'");
  await rafi.reload();
  await tab(rafi, 'Team');
  ok('the teammate sees who is going', await seen(card(rafi, LONG).getByText('Nadia going')));
  ok('and the team’s own event', await seen(card(rafi, 'Contest practice').getByText('Your team only')));
  ok('and how many there are', await seen(pane(rafi).getByText('3 events in the next 30 days.')));
  await shot(rafi, 'team');
  await rafi.evaluate(() => document.querySelector('.pane:not([hidden]) .scroll').scrollTo(0, 99999));
  await shot(rafi, 'team-people');
  await pane(rafi).getByRole('button', { name: 'Nadia', exact: true }).click();
  ok('one teammate at a time', (await seen(card(rafi, LONG))) && (await pane(rafi).getByText('Contest practice').count()) === 0);
  await tab(rafi, 'Discover');
  await card(rafi, 'Tiny workshop').waitFor();
  await supabase.sql("insert into auth.users (email) values ('other@example.com')");
  await supabase.sql("insert into public.rsvps (event_id, user_id) select e.id, u.id from public.events e, auth.users u where e.slug = 'full' and u.email = 'other@example.com'");
  await card(rafi, 'Tiny workshop').getByRole('button', { name: 'Tiny workshop', exact: true }).click();
  await top(rafi).getByRole('button', { name: 'I’m going' }).click();
  ok('the last place cannot be taken twice', await seen(rafi.getByText('This event is full.')));
  await back(rafi);
  await tab(rafi, 'My dates');
  ok('and nothing is saved then', await seen(pane(rafi).getByText('Add your first date')));
  const settings = async () => { await pane(rafi).getByRole('button', { name: 'Settings' }).click(); await top(rafi).getByText('Signed in as rafi@example.com').waitFor(); await rafi.waitForTimeout(400); };
  await settings();
  ok('a member sees nothing of the review page', (await top(rafi).getByText('Review', { exact: true }).count()) === 0);
  await back(rafi);
  await supabase.sql("update public.profiles set role = 'admin' where display_name = 'রাফি'");
  await rafi.reload();
  await tab(rafi, 'Discover');
  await card(rafi, 'KUET BitFest').waitFor();
  ok('an admin’s list has nothing that waits for review', (await pane(rafi).getByText('Waiting for review').count()) === 0);

  // Reviewing
  const status = async (slug) => (await supabase.sql('select status::text, review_note from public.events where slug = $1', [slug]))[0];
  await add('second', `${WORD} two`, 7, { status: 'pending', register: 'https://example.com/a-very-long-address/that-goes-on-and-on/and-on/register?team=bit-benders&from=event-radar' });
  await supabase.sql("update public.events set price_min_cents = null, price_max_cents = null, pricing = 'paid' where slug = 'second'");
  await rafi.reload();
  await tab(rafi, 'Discover');
  ok('an admin is told that events wait', await seen(pane(rafi).getByText('2 events wait for review')));
  await shot(rafi, 'discover-admin');
  await pane(rafi).getByRole('button', { name: 'Review events' }).click();
  const queue = (title) => top(rafi).getByRole('button', { name: title, exact: true });
  ok('both are in the queue', (await seen(queue('Waiting for review'))) && (await seen(queue(`${WORD} two`))));
  await shot(rafi, 'review');
  await queue(`${WORD} two`).click();
  await top(rafi).getByRole('button', { name: 'Approve' }).waitFor();
  ok('a fee nobody knows is not called free', await seen(top(rafi).getByText('Fee not known yet')));
  await rafi.waitForTimeout(500);
  await shot(rafi, 'review-event');
  await top(rafi).getByRole('button', { name: 'Approve' }).click();
  ok('approving leads back to the queue', await seen(top(rafi).getByText(/two” is on the site now/)));
  ok('and puts it on the site', (await status('second')).status === 'published');
  await shot(rafi, 'review-undo');
  await top(rafi).getByRole('button', { name: 'Undo' }).click();
  ok('a wrong tap can be taken back', (await seen(queue(`${WORD} two`))) && (await status('second')).status === 'pending');
  await queue('Waiting for review').click();
  await top(rafi).getByRole('button', { name: 'Reject' }).click();
  const dialog = rafi.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Reject event' }).click();
  ok('rejecting needs a reason', (await seen(dialog.getByText('Write a reason.'))) && (await status('hidden')).status === 'pending');
  await dialog.getByLabel('Reason').fill('The date is wrong.');
  await shot(rafi, 'review-reject');
  await dialog.getByRole('button', { name: 'Reject event' }).click();
  await top(rafi).getByText('“Waiting for review” was rejected.').waitFor();
  const turned = await status('hidden');
  ok('and keeps it for the sender', turned.status === 'archived' && turned.review_note === 'The date is wrong.');
  await top(rafi).getByRole('button', { name: 'On the site' }).click();
  await queue('All-day campus fest').click();
  await top(rafi).getByRole('button', { name: 'Cancel event' }).click();
  await shot(rafi, 'review-cancel');
  ok('cancelling asks first', (await seen(dialog.getByText('Everyone who is going is told once.', { exact: false }))) && (await status('fest')).status === 'published');
  await dialog.getByRole('button', { name: 'Go back' }).click();
  await top(rafi).getByRole('button', { name: 'Cancel event' }).click();
  await dialog.getByRole('button', { name: 'Cancel event' }).click();
  await top(rafi).getByText('“All-day campus fest” is cancelled.').first().waitFor();
  ok('and then cancels it', (await status('fest')).status === 'cancelled');
  // Another moderator loses the role while the page is open
  await top(rafi).getByRole('button', { name: /^Waiting/ }).click();
  await queue(`${WORD} two`).click();
  await supabase.sql("update public.profiles set role = 'member' where display_name = 'রাফি'");
  await top(rafi).getByRole('button', { name: 'Approve' }).click();
  ok('without the role nothing happens', (await seen(rafi.getByText('Only moderators and admins can do that.'))) && (await status('second')).status === 'pending');
  await supabase.sql("update public.profiles set role = 'moderator' where display_name = 'রাফি'");
  await rafi.reload();
  // From the event itself
  await tab(rafi, 'Discover');
  await card(rafi, 'Tiny workshop').getByRole('button', { name: 'Tiny workshop', exact: true }).click();
  await top(rafi).getByRole('button', { name: 'Manage this event' }).click();
  await top(rafi).getByRole('button', { name: 'Archive' }).click();
  await dialog.getByRole('button', { name: 'Archive event' }).click();
  ok('an archived event leaves the app', (await seen(pane(rafi).getByRole('heading', { name: 'Discover' }))) && await card(rafi, 'Tiny workshop').waitFor({ state: 'detached' }).then(() => true, () => false));
  ok('and the site', (await status('full')).status === 'archived');
  await card(rafi, 'KUET BitFest').getByRole('button', { name: 'KUET BitFest', exact: true }).click();
  await shot(rafi, 'event-moderator');
  await back(rafi);
  await tab(rafi, 'Team');
  await card(rafi, 'Contest practice').getByRole('button', { name: 'Contest practice', exact: true }).click();
  ok('a team’s own event has no such button', (await seen(top(rafi).getByText('Nobody outside your team can see it.'))) && (await top(rafi).getByRole('button', { name: 'Manage this event' }).count()) === 0);
  await back(rafi);
  await settings();
  ok('the settings lead there too', await seen(top(rafi).getByRole('button', { name: '1 event waits for review' })));
  await shot(rafi, 'settings-moderator');
  await back(rafi);

  // The host moves it
  await supabase.sql("update public.events set start_time_utc = start_time_utc + interval '1 day', end_time_utc = end_time_utc + interval '1 day' where slug = 'long'");
  const read = () => nadia.evaluate((title) => JSON.parse(localStorage.getItem('CapacitorStorage.er.items')).items.find((i) => i.title === title), LONG);
  const old = await read();
  await nadia.reload();
  await nadia.waitForTimeout(1200);
  ok('the saved copy follows', Date.parse((await read()).startsAt) - Date.parse(old.startsAt) === 86_400_000);

  // Calendar
  await tab(nadia, 'Calendar');
  await pane(nadia).getByText('Everything', { exact: true }).waitFor();
  const [{ day }] = await supabase.sql("select to_char(start_time_utc at time zone 'Asia/Dhaka', 'FMDay FMDD FMMonth') as day from public.events where slug = 'bitfest'");
  await nadia.waitForTimeout(500);
  const cell = pane(nadia).locator('.month-days').getByRole('button', { name: new RegExp(`^${day}( \\d{4})?, 1 entry`) });
  if ((await cell.count()) === 0) await pane(nadia).getByRole('button', { name: 'Next month' }).click();
  await cell.click();
  ok('the calendar shows what is on a day', await seen(card(nadia, 'KUET BitFest')));
  await shot(nadia, 'calendar');
  await pane(nadia).getByRole('button', { name: 'Next month' }).click();
  await pane(nadia).getByRole('button', { name: 'Today', exact: true }).click();
  ok('and comes back to today', (await pane(nadia).locator('.month-days [aria-current][aria-pressed=true]').count()) === 1);

  // Not going after all
  await tab(nadia, 'Team');
  await card(nadia, LONG).getByRole('button', { name: LONG, exact: true }).click();
  await top(nadia).getByRole('button', { name: 'Can’t go' }).click();
  ok('not going takes the date off the phone', (await seen(nadia.getByText('You are not going any more.', { exact: false }))) && !(await read()));
  await back(nadia);

  // Settings
  await pane(nadia).getByRole('button', { name: 'Settings' }).click();
  await top(nadia).getByText('Signed in as nadia@example.com').waitFor();
  await shot(nadia, 'settings');
  await top(nadia).getByLabel('Your name').fill('Nadia Rahman');
  await top(nadia).getByRole('button', { name: 'Save name' }).click();
  await nadia.getByText('Name saved').waitFor();
  ok('the name is changed', (await supabase.sql("select 1 from public.profiles where display_name = 'Nadia Rahman'")).length === 1);
  await top(nadia).getByRole('button', { name: 'Sign out' }).click();
  await nadia.locator('dialog[open]').getByRole('button', { name: 'Sign out' }).click();
  ok('signing out shows the sign-in again', await seen(top(nadia).getByRole('button', { name: 'Continue with Google' })));
  const left = await nadia.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('er.private.')));
  ok('nothing private stays behind', left.every((k) => k === 'er.private.answered'), left.join());
  await back(nadia);
  await tab(nadia, 'My dates');
  ok('the dates stay', await seen(card(nadia, 'KUET BitFest')));

  // Asked to sign in at the moment it is needed
  await tab(nadia, 'Discover');
  await card(nadia, BANGLA).getByRole('button', { name: BANGLA, exact: true }).click();
  await shot(nadia, 'event-bangla');
  await top(nadia).getByRole('button', { name: 'I’m going' }).click();
  ok('"I’m going" asks a visitor to sign in', await seen(nadia.locator('dialog[open]').getByRole('heading', { name: 'Sign in' })));
  await shot(nadia, 'sign-in-sheet');
  await nadia.locator('dialog[open]').getByRole('button', { name: 'Not now' }).click();
  await back(nadia);

  // Bangla, and the dark theme
  await tab(rafi, 'My dates');
  await pane(rafi).getByRole('button', { name: 'বাংলা' }).click();
  await rafi.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  for (const [name, file] of [['ইভেন্ট', 'bn-discover'], ['টিম', 'bn-team'], ['ক্যালেন্ডার', 'bn-calendar'], ['আমার তারিখ', 'bn-mine']]) {
    await tab(rafi, name);
    await rafi.waitForTimeout(400);
    await shot(rafi, file);
  }
  await rafi.evaluate(() => (document.documentElement.dataset.theme = 'light'));
  await pane(rafi).getByRole('button', { name: 'সেটিংস' }).click();
  await shot(rafi, 'bn-settings');
  await top(rafi).getByRole('button', { name: '১টি ইভেন্ট যাচাইয়ের অপেক্ষায়' }).click();
  await shot(rafi, 'bn-review');
  await top(rafi).getByRole('button', { name: `${WORD} two`, exact: true }).click();
  await top(rafi).getByRole('button', { name: 'অনুমোদন' }).waitFor();
  await rafi.waitForTimeout(400);
  await shot(rafi, 'bn-review-event');
  ok('no errors in the pages', errors.length === 0, errors.join(' | '));
} catch (error) {
  failures++;
  console.log('STOPPED', error.message.split('\n').slice(0, 6).join('\n'));
}
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
await browser.close();
site.closeAllConnections();
site.close();
await supabase.stop();
process.exit(failures ? 1 : 0);
