/**
 * A moderator verifies and suspends a host, and adds a city that then works like the built-in ones.
 *
 *   CHROME=path/to/chrome node tests/e2e/all.mjs admin-hosts
 */
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
// Addresses of cities take letters only.
const letters = run.replace(/\d/g, (d) => 'ghijklmnop'[d]);
const city = `cumilla-${letters}`;
const english = `Cumilla ${letters}`;
const host = `Robo club ${run}`;
const dialog = (page) => page.locator('dialog[open]');
const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const state = async () => (await sql('select is_verified, suspended_at from public.organizers where slug = $1', [`robo-${run}`]))[0];

await sql('insert into public.organizers (slug, name, website) values ($1, $2, $3)', [`robo-${run}`, host, 'https://example.com']);
await sql("insert into public.organizers (slug, name) values ($1, $2)", [`long-${run}`, `Donaudampfschifffahrtselektrizitätenhauptbetriebswerk ${run}`.slice(0, 80)]);

const member = await person(390);
await signIn(member, `member-${run}@example.com`, '/team');
for (const path of ['/admin/hosts', '/admin/cities']) ok(`${path} does not exist for a member`, (await member.goto(`${SITE}${path}`)).status() === 404);

const mod = await person(1440);
await signIn(mod, `hosts-${run}@example.com`, '/team');
await sql("update public.profiles set role = 'moderator' where id = (select id from auth.users where email = $1)", [`hosts-${run}@example.com`]);

await mod.goto(`${SITE}/admin/hosts`);
await mod.getByRole('button', { name: `Verify ${host}` }).click();
await mod.getByRole('button', { name: `Take the verification of ${host} away` }).waitFor();
ok('a host can be verified', (await state()).is_verified === true);
await shot(mod, 'admin-hosts');
await mod.getByRole('button', { name: `Suspend ${host}` }).click();
ok('suspending names the host and says what happens', (await dialog(mod).textContent()).includes(host) && (await dialog(mod).textContent()).includes('no page'));
await dialog(mod).getByRole('button', { name: 'Suspend host' }).click();
await mod.getByRole('button', { name: `Lift the suspension of ${host}` }).waitFor();
const after = await state();
ok('and suspends it', after.suspended_at !== null && after.is_verified === false);
await mod.getByRole('link', { name: `See the events of ${host}` }).click();
await mod.getByText(`Events of ${host}`).waitFor();
ok('its events have a list of their own', true);

await mod.goto(`${SITE}/admin/cities`);
await mod.getByLabel('Address', { exact: true }).fill(city);
await mod.getByLabel('Name in English').fill(english);
await mod.getByLabel('Name in Bangla').fill('কুমিল্লা');
await mod.getByRole('button', { name: 'Add city' }).click();
await mod.getByRole('button', { name: `Remove ${english}` }).waitFor();
ok('a city can be added', (await sql('select 1 from public.cities where slug = $1', [city])).length === 1);
await shot(mod, 'admin-cities');

await mod.goto(`${SITE}/create`);
await mod.getByRole('textbox', { name: 'Event name' }).fill(`Photo walk ${run}`);
await mod.locator('label', { hasText: 'Meetup' }).click();
await next(mod);
await mod.getByLabel('Date').fill(new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10));
await mod.getByLabel('Starts').fill('10:00');
await next(mod);
await mod.getByLabel('City').selectOption(city);
ok('the form offers the new city', true);

const visitor = await person(360);
ok('and it has a page', (await visitor.goto(`${SITE}/${city}`)).status() === 200);
ok('under its name', await visitor.getByRole('heading', { level: 1, name: new RegExp(english) }).isVisible());
await shot(visitor, 'city-added');
await visitor.goto(`${SITE}/bn/${city}`);
await shot(visitor, 'city-added-bn');
await finish();
