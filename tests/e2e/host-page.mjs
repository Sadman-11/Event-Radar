/**
 * The page of a host: a visitor reads it, follows after signing in, hears about a new event, and stops.
 *
 *   CHROME=path/to/chrome node tests/e2e/all.mjs host-page
 */
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
const main = (page) => page.locator('main');
const slug = `robo-club-${run}`;
const email = `follower-${run}@example.com`;
const [{ id: host }] = await sql(
  "insert into public.organizers (slug, name, about, website, is_verified) values ($1, $2, $3, 'https://example.com', true) returning id",
  [slug, `Robotics club ${run}`, 'We build robots.\nবুধবার বিকেলে আমরা বসি।'],
);
const add = (address, title, days, organizer) =>
  sql(
    `insert into public.events (slug, title, status, category_id, city, venue, organizer_id, start_time_utc, end_time_utc)
     select $1, $2, 'published', id, 'dhaka', 'Main hall', $3::uuid, now() + $4::int * interval '1 day', now() + $4::int * interval '1 day' + interval '3 hours'
     from public.categories where slug = 'workshops' returning id`,
    [address, title, organizer, days],
  );
await add(`first-${run}`, `Line follower day ${run}`, 5, host);
await add(`old-${run}`, 'একটি খুব লম্বা নামের কর্মশালা যেখানে বর্ষাকালের আলোকচিত্র নিয়ে কথা হবে', -20, host);
await add(`word-${run}`, 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft', 9, host);
await add(`plain-${run}`, `No host here ${run}`, 6, null);
const reminders = () => sql("select r.channel::text, r.note from public.reminders r join auth.users u on u.id = r.user_id where u.email = $1 and r.kind = 'new_event' and r.status = 'waiting'", [email]);

const visitor = await person(390);
ok('an unknown host has no page', (await visitor.goto(`${SITE}/h/nobody-${run}`)).status() === 404);
ok('the page of a host opens', (await visitor.goto(`${SITE}/h/${slug}`)).status() === 200);
ok('it names the host and says it is verified', await visitor.getByRole('heading', { name: `Robotics club ${run}`, level: 1 }).isVisible() && await main(visitor).getByText('Verified').first().isVisible());
ok('it lists what is coming and what is over', await visitor.getByText(`Line follower day ${run}`).isVisible() && await visitor.getByRole('heading', { name: 'Past events' }).isVisible());
ok('a visitor cannot manage it', (await visitor.getByRole('link', { name: 'Manage this host' }).count()) === 0);
await shot(visitor, 'host-page');
await visitor.goto(`${SITE}/bn/h/${slug}`);
await shot(visitor, 'host-page-bn');

await visitor.goto(`${SITE}/e/first-${run}`);
ok('the event says the host sees the name, before anything is tapped', await visitor.getByText('The host sees your name.').isVisible());
await shot(visitor, 'host-event');
await visitor.goto(`${SITE}/e/plain-${run}`);
ok('an event without a host does not', (await visitor.getByText('The host sees your name.').count()) === 0);
await visitor.goto(`${SITE}/e/first-${run}`);
await main(visitor).getByRole('link', { name: `Robotics club ${run}` }).click();
await visitor.waitForURL(`${SITE}/h/${slug}`);
ok('the name on the event leads to the host', true);

await visitor.getByRole('button', { name: 'Follow', exact: true }).click();
await visitor.waitForURL(/\/sign-in/);
await signIn(visitor, email);
await visitor.waitForURL(`${SITE}/h/${slug}`);
await visitor.getByRole('button', { name: 'Follow', exact: true }).click();
await visitor.getByRole('button', { name: 'Following' }).waitFor();
await visitor.reload();
ok('following stays, and is counted', await visitor.getByRole('button', { name: 'Following' }).isVisible() && await visitor.getByText('1 follower').isVisible());
await shot(visitor, 'host-following');

await add(`next-${run}`, `Drone day ${run}`, 12, host);
const told = await reminders();
ok('a new event makes a reminder for the follower', told.length > 0 && told.every((r) => r.note === `Robotics club ${run}`), JSON.stringify(told));

await visitor.getByRole('button', { name: 'Following' }).click();
await visitor.getByRole('button', { name: 'Follow', exact: true }).waitFor();
ok('and unfollowing takes it back', (await reminders()).length === 0);
ok('and nobody is following', (await sql('select 1 from public.follows where host_id = $1', [host])).length === 0);
await finish();
