/**
 * Three people use the site: a visitor, someone who starts a team, and a teammate who joins.
 * Needs the site running against tests/db/local-supabase.mjs. See docs/setup.md, Tests.
 *
 *   CHROME=path/to/chrome node tests/e2e/team.mjs [folder for screenshots]
 */
import { chromium } from 'playwright-core';

const SITE = process.env.SITE ?? 'http://localhost:3000';
const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const shots = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME });
let failures = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failures++;
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail);
};
const sql = async (text, values = []) => (await fetch(`${API}/test/sql`, { method: 'POST', body: JSON.stringify({ sql: text, values }) })).json();
const errors = [];

async function person(width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: 'en-GB', timezoneId: 'Asia/Dhaka' });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
async function shot(page, name) {
  const before = page.viewportSize();
  const wide = [];
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(width);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${width}.png` });
  }
  await page.setViewportSize(before);
  ok(`${name} does not scroll sideways`, wide.length === 0, `at ${wide.join(', ')} px`);
}
async function signIn(page, email) {
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send me a link' }).click();
  await page.getByText('We sent you a link').waitFor();
  const { link } = await (await fetch(`${API}/test/mail?to=${email}`)).json();
  await page.goto(link);
}

const run = Date.now().toString(36);
const slugs = { open: `open-${run}`, team: `team-${run}` };
const add = (slug, title, team = null) =>
  sql(`insert into public.events (slug, title, description, status, team_id, category_id, city, area, venue, host_name, registration_url, start_time_utc, end_time_utc)
    select $1, $2, 'Bring a laptop.', 'published', $3, id, 'dhaka', 'Mirpur', 'Main hall', 'Sample Programming Club', 'https://example.com/register', now() + interval '1 day', now() + interval '1 day 5 hours' from public.categories where slug = 'hackathons' returning id`, [slug, title, team]);
await add(slugs.open, 'Sample open hackathon');

const visitor = await person();
const owner = await person();
const mate = await person(360);

// A visitor
await visitor.goto(SITE);
ok('visitor sees the public event', await visitor.getByRole('link', { name: 'Sample open hackathon' }).first().isVisible());
ok('no sample events with a real database', (await visitor.getByText('Intra-campus code sprint').count()) === 0);
await visitor.goto(`${SITE}/team`);
await visitor.getByRole('heading', { name: 'See where your team is going' }).waitFor();
await shot(visitor, 'team-signed-out');
await visitor.goto(`${SITE}/e/${slugs.open}`);
await visitor.getByRole('button', { name: "I'm going" }).click();
await visitor.waitForURL(/\/sign-in/);
ok('"I\'m going" asks a visitor to sign in, and remembers the page', new URL(visitor.url()).searchParams.get('next') === `/e/${slugs.open}`);
await visitor.goto(`${SITE}/account`);
ok('account page is closed to visitors', visitor.url().includes('/sign-in'));

// The owner
await owner.goto(`${SITE}/sign-in?next=https://evil.example.com/`);
await owner.getByLabel('Email').fill('a@b');
await owner.getByRole('button', { name: 'Send me a link' }).click();
await owner.getByText('That is not an email address').waitFor();
ok('keeps what was typed after a mistake', (await owner.getByLabel('Email').inputValue()) === 'a@b');
await shot(owner, 'sign-in-mistake');
await signIn(owner, `owner-${run}@example.com`);
ok('a link to another site is ignored', owner.url() === `${SITE}/team`, owner.url());
await owner.getByRole('heading', { name: 'Start your team' }).waitFor();
await shot(owner, 'team-start');
await owner.getByLabel('Team name').fill('Robo Rangers');
await owner.getByLabel('Your name').fill('Rafi');
await owner.getByRole('button', { name: 'Start team' }).click();
await owner.waitForURL(/\/team\/manage/);
const invite = await owner.getByLabel('Invite link').inputValue();
ok('a new team has an invite link', /\/join\/[0-9a-f]{32}$/.test(invite), invite);
await shot(owner, 'manage-owner');
const [{ id: teamId }] = await sql('select id from public.teams order by created_at desc limit 1');
await add(slugs.team, 'রোবটিক্স ওয়ার্কশপ, শুধু আমাদের টিমের জন্য', teamId);

// The teammate
await mate.goto(invite);
await mate.getByRole('heading', { name: 'Join Robo Rangers' }).waitFor();
await shot(mate, 'join-signed-out');
await mate.getByRole('link', { name: 'Sign in to join' }).click();
await signIn(mate, `mate-${run}@example.com`);
ok('comes back to the invite after signing in', mate.url() === invite, mate.url());
await mate.getByLabel('Your name').fill('মিম');
await shot(mate, 'join-name');
await mate.getByRole('button', { name: 'Join team' }).click();
await mate.waitForURL(`${SITE}/team`);

// Going
/** The number in the event's own details, not on a card further down. */
const counted = (page) => page.locator('main ul').first().getByText('1 going');
const pressed = (page) => page.getByRole('button', { name: /going$/ }).first().getAttribute('aria-pressed');
await owner.goto(`${SITE}/e/${slugs.open}`);
await owner.getByRole('button', { name: "I'm going" }).click();
await counted(owner).waitFor();
await owner.reload();
ok('going is still on after a reload', (await pressed(owner)) === 'true');
ok('the website does not show reminders it cannot send yet', (await owner.getByText('1 day before').count()) === 0);
await owner.goto(`${SITE}/e/${slugs.team}`);
ok('a team event says it is private', await owner.getByText('Your team only').first().isVisible());
await owner.getByRole('button', { name: "I'm going" }).click();
await counted(owner).waitFor();
await shot(owner, 'team-event');
await mate.goto(`${SITE}/e/${slugs.open}`);
ok('a teammate sees who is going', await mate.locator('main').getByText('Rafi').first().isVisible());
await mate.goto(`${SITE}/team`);
ok('the team page lists both events', (await mate.locator('main article').count()) === 2);
await shot(mate, 'team-page');
await mate.goto(SITE);
const save = mate.getByRole('button', { name: 'Save Sample open hackathon' }).first();
await save.click();
await mate.waitForTimeout(700);
await mate.reload();
ok('a saved event stays saved', await mate.getByRole('button', { name: 'Saved. Remove Sample open hackathon' }).first().isVisible());

// What outsiders get
await visitor.goto(`${SITE}/e/${slugs.open}`);
ok('a visitor gets a number and no names', (await counted(visitor).isVisible()) && (await visitor.getByText('Rafi').count()) === 0);
ok('a team event does not exist for a visitor', (await visitor.goto(`${SITE}/e/${slugs.team}`)).status() === 404);
await visitor.goto(SITE);
ok('and is not on the home page', (await visitor.getByText('রোবটিক্স').count()) === 0);
const api = await (await fetch(`${SITE}/api/v1/events`)).json();
ok('the app’s list has the public event only', api.data.some((e) => e.slug === slugs.open) && !api.data.some((e) => e.slug.startsWith('team-')) && !JSON.stringify(api).includes('Rafi'));
for (const [method, path] of [['POST', 'sources'], ['DELETE', 'sources?id=1'], ['POST', 'submissions']])
  ok(`${method} ${path} is gone`, (await fetch(`${SITE}/api/v1/${path}`, { method })).status === 404);

// Removing someone, in Bangla
await owner.goto(`${SITE}/bn/team/manage`);
await shot(owner, 'manage-bangla');
await owner.getByRole('button', { name: 'মিম-কে বাদ দিন' }).click();
await owner.locator('dialog[open]').waitFor();
await shot(owner, 'remove-bangla');
await owner.locator('dialog[open]').getByRole('button', { name: 'বাদ দিন' }).click();
await owner.getByText('কোনো চালু লিংক নেই').waitFor();
await mate.goto(`${SITE}/team`);
ok('someone removed no longer sees the team', await mate.getByRole('heading', { name: 'Start your team' }).isVisible());
ok('nor its event', (await mate.goto(`${SITE}/e/${slugs.team}`)).status() === 404);
await mate.goto(invite);
ok('and the old link is dead', await mate.getByRole('heading', { name: 'This link does not work' }).isVisible());

// The account
await owner.goto(`${SITE}/account`);
await owner.getByLabel('Your name').fill('Rafi Ahmed');
await owner.getByRole('button', { name: 'Save name' }).click();
await owner.getByText('Saved', { exact: true }).waitFor();
await shot(owner, 'account');
await owner.getByRole('button', { name: 'Sign out' }).click();
await owner.waitForURL(`${SITE}/`);
await owner.goto(`${SITE}/account`);
ok('signing out works', owner.url().includes('/sign-in'));
await mate.goto(`${SITE}/account`);
await mate.getByRole('button', { name: 'Delete account' }).click();
await mate.getByRole('button', { name: 'Delete my account' }).click();
await mate.waitForURL(`${SITE}/`);
ok('deleting the account removes it', (await sql('select 1 from auth.users where email = $1', [`mate-${run}@example.com`])).length === 0);
ok('no errors in the pages', errors.length === 0, errors.join('; '));

await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
