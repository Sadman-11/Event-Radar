/**
 * An event sent in on one device reaches a moderator on another and goes live. Then merging, undoing,
 * roles, and saving what the first version left in a browser.
 *
 *   CHROME=path/to/chrome node tests/e2e/all.mjs admin
 */
import { readFile } from 'node:fs/promises';
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
const main = (page) => page.locator('main');
const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const step = (page, name) => page.getByRole('heading', { name }).waitFor();
const dialog = (page) => page.locator('dialog[open]');
const soon = new Date(Date.now() + 8 * 86_400_000).toISOString().slice(0, 10);
const add = (slug, title, status, more = {}) =>
  sql(
    `insert into public.events (slug, title, description, status, category_id, city, area, venue, start_time_utc, end_time_utc, price_min_cents, price_max_cents, pricing, created_by)
     select $1, $2, $3, $4::public.event_status, id, 'dhaka', $5, $6, now() + interval '6 days', now() + interval '6 days 3 hours', $7::int, $7::int, (case when $7::int > 0 then 'paid' else 'free' end)::public.event_pricing, $8::uuid
     from public.categories where slug = 'workshops' returning id`,
    [slug, title, more.about ?? 'Bring a camera.', status, more.area ?? 'Old Dhaka', more.venue ?? 'River gate', more.price ?? 0, more.by ?? null],
  );
const userId = async (email) => (await sql('select id from auth.users where email = $1', [email]))[0].id;

// Somebody sends an event in, on their phone
const sender = await person(360);
await signIn(sender, `sender-${run}@example.com`, '/create');
await sender.getByRole('textbox', { name: 'Event name' }).fill(`Robo-soccer ${run}`);
await sender.locator('label', { hasText: 'Hackathon' }).click();
await next(sender);
await step(sender, 'When is it?');
await sender.getByLabel('Date').fill(soon);
await sender.getByLabel('Starts').fill('10:00');
await next(sender);
await step(sender, 'Where is it?');
await sender.getByLabel('City').selectOption('khulna');
for (const name of ['What should people know?', 'Does this look right?']) {
  await next(sender);
  await step(sender, name);
}
await sender.getByRole('button', { name: 'Send for review' }).click();
await sender.waitForURL(/\/e\/robo-soccer/);
const slug = new URL(sender.url()).pathname.slice(3);
const visitor = await person(390);
ok('nobody sees it before it is reviewed', (await visitor.goto(`${SITE}/e/${slug}`)).status() === 404);

// A moderator, on a computer
const mod = await person(1440);
ok('the admin pages do not exist for a visitor', (await visitor.goto(`${SITE}/admin`)).status() === 404);
await signIn(mod, `mod-${run}@example.com`, '/team');
ok('nor for a member', (await mod.goto(`${SITE}/admin`)).status() === 404);
await sql("update public.profiles set role = 'moderator' where id = $1", [await userId(`mod-${run}@example.com`)]);
await mod.goto(`${SITE}/account`);
await main(mod).getByRole('link', { name: 'Admin pages' }).click();
await mod.waitForURL(`${SITE}/admin`);
await mod.getByRole('heading', { name: `Robo-soccer ${run}`, level: 1 }).waitFor();
ok('it is waiting for the moderator', true);
await shot(mod, 'admin-queue');
await mod.keyboard.press('a');
await mod.getByText(`“Robo-soccer ${run}” was approved.`).waitFor();
ok('and goes live with one key', (await visitor.goto(`${SITE}/e/${slug}`)).status() === 200);
await visitor.goto(`${SITE}/khulna`);
ok('and is on the page of its city', await visitor.getByText(`Robo-soccer ${run}`).first().isVisible());
ok('its sender is told', (await sql("select 1 from public.reminders r join public.events e on e.id = r.event_id where e.slug = $1 and r.kind = 'approved'", [slug])).length === 2);

// A mistake
await mod.keyboard.press('u');
await mod.getByText('is waiting again').waitFor();
ok('“U” takes it back', (await sql('select status::text from public.events where slug = $1', [slug]))[0].status === 'pending');
await mod.goto(`${SITE}/admin`);
await mod.keyboard.press('x');
await dialog(mod).getByLabel('Reason').fill('a x');
ok('typing a reason does not press other keys', (await sql('select status::text from public.events where slug = $1', [slug]))[0].status === 'pending');
await dialog(mod).getByLabel('Reason').fill('The date is wrong. Please send it again.');
await dialog(mod).getByRole('button', { name: 'Reject event' }).click();
await mod.getByText('Nothing is waiting.').waitFor();
await sender.goto(`${SITE}/e/${slug}`);
ok('the sender reads why it was not accepted', await sender.getByText('The date is wrong. Please send it again.').isVisible());

// A repeat
const [{ id: live }] = await add(`walk-${run}`, `Old Dhaka photo walk ${run}`, 'published');
await add(`walk2-${run}`, `Photo walk Old Dhaka ${run}`, 'pending', { venue: 'Ahsan Manzil', price: 20000, by: await userId(`sender-${run}@example.com`), about: 'রোবটিক্স ও ছবি তোলার হাঁটা।' });
await mod.goto(`${SITE}/admin`);
await mod.getByText('This looks like').waitFor();
ok('a likely repeat is pointed out, with the reason', await mod.getByText('Same day, same city, similar name.').isVisible());
await shot(mod, 'admin-repeat');
await mod.keyboard.press('m');
await mod.waitForURL(/\/admin\/compare/);
await mod.locator('label', { hasText: 'Ahsan Manzil' }).click();
await mod.locator('label', { hasText: '৳200' }).click();
await shot(mod, 'admin-compare');
await mod.getByRole('button', { name: 'Make them one event' }).click();
await mod.waitForURL(`${SITE}/admin`);
const [kept] = await sql('select venue, price_min_cents, status::text from public.events where id = $1', [live]);
ok('the chosen details stay', kept.venue === 'Ahsan Manzil' && kept.price_min_cents === 20000 && kept.status === 'published', JSON.stringify(kept));
await visitor.goto(`${SITE}/e/walk2-${run}`);
ok('and the other address leads to it', visitor.url() === `${SITE}/e/walk-${run}`, visitor.url());

// On a phone
await add(`phone-${run}`, 'একটি খুব লম্বা নামের কর্মশালা যেখানে বর্ষাকালের আলোকচিত্র নিয়ে কথা হবে', 'pending');
await add(`word-${run}`, 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft', 'pending');
const phone = await person(360);
await signIn(phone, `mod-${run}@example.com`, '/admin');
ok('a phone shows the list first', await phone.getByRole('heading', { name: 'Review queue' }).isVisible() && !(await phone.getByRole('button', { name: 'Approve' }).isVisible()));
await shot(phone, 'admin-phone-list');
await phone.getByRole('link', { name: /কর্মশালা/ }).click();
await phone.getByRole('button', { name: 'Approve' }).waitFor();
await shot(phone, 'admin-phone-event');
await phone.getByRole('button', { name: 'Approve' }).click();
await phone.getByText('was approved.').waitFor();
await phone.waitForURL(`${SITE}/admin`);
await phone.getByRole('heading', { name: 'Review queue' }).waitFor();
ok('approving from a phone leads back to the list', !(await phone.getByRole('button', { name: 'Approve' }).isVisible()));

// The other pages
await mod.goto(`${SITE}/admin/events?q=photo+walk`);
await mod.getByRole('button', { name: `Feature Old Dhaka photo walk ${run}` }).click();
await mod.getByRole('button', { name: `Stop featuring Old Dhaka photo walk ${run}` }).waitFor();
ok('an event can be featured', (await sql('select is_featured from public.events where id = $1', [live]))[0].is_featured === true);
await shot(mod, 'admin-events');
await mod.getByRole('button', { name: `Archive Old Dhaka photo walk ${run}` }).click();
ok('archiving names the event and asks first', (await dialog(mod).textContent()).includes(`Old Dhaka photo walk ${run}`));
await dialog(mod).getByRole('button', { name: 'Archive event' }).click();
await mod.waitForTimeout(900);
ok('and takes it off the site', (await visitor.goto(`${SITE}/e/walk-${run}`)).status() === 404);
await mod.goto(`${SITE}/admin/history`);
await shot(mod, 'admin-history');
await mod.getByRole('button', { name: `Undo the change to Old Dhaka photo walk ${run}` }).first().click();
await mod.waitForTimeout(900);
ok('the history can bring it back', (await visitor.goto(`${SITE}/e/walk-${run}`)).status() === 200);
// Another walkthrough may have been the clock before this one.
await sql("delete from private.clock where name = 'reminders'");
await mod.goto(`${SITE}/admin/reminders`);
ok('the reminders page says when the clock is silent', await mod.getByText('The clock has never called.').isVisible());
await shot(mod, 'admin-reminders');

// Sources. The site opens no address on this computer, so what a read brings is tested in tests/db/sources.test.mjs.
await mod.goto(`${SITE}/admin/sources`);
await mod.getByRole('button', { name: 'Add a source' }).click();
await dialog(mod).getByLabel('Address of the calendar or feed').fill('http://127.0.0.1/calendar.ics');
await dialog(mod).getByRole('button', { name: 'Look inside' }).click();
ok('an address inside the network is not opened', await dialog(mod).getByText('is not one this site opens').waitFor().then(() => true));
const [{ id: source }] = await sql(
  `insert into public.sources (name, url, type, health_status, last_run_at, last_success_at, next_run_at, found, added, updated, skipped, recent)
   values ($1, $2, 'ical', 'healthy', now() - interval '2 hours', now() - interval '2 hours', now() + interval '3 hours', 14, 1, 0, '{"over": 9, "repeats": 2}', '{true}') returning id`,
  [`বুয়েট ক্লাব ${run}`, `https://example.com/${run}.ics`],
);
await sql('insert into public.sources (name, url, type, health_status, problem, failures, last_run_at) values ($1, $2, $3, $4, $5, 3, now())', [`Donaudampfschifffahrtselektrizitätenhauptbetriebswerk ${run}`.slice(0, 80), `https://example.com/${run}.xml`, 'rss', 'failed', 'missing']);
const [{ id: brought }] = await add(`feed-${run}`, `Science olympiad ${run}`, 'pending');
await sql('update public.events set canonical_source_id = $2 where id = $1', [brought, source]);
await mod.goto(`${SITE}/admin/sources`);
ok('a source says what it brought and what it left out', await mod.getByText('9 already over').isVisible() && await mod.getByText('Does not work').isVisible());
await shot(mod, 'admin-sources');
await mod.goto(`${SITE}/admin?id=${brought}`);
ok('the queue says which source an event came from', await mod.getByText(`From বুয়েট ক্লাব ${run}`).isVisible());
await mod.goto(`${SITE}/admin/sources`);
await mod.getByRole('button', { name: `Delete বুয়েট ক্লাব ${run}` }).click();
ok('deleting a source says what goes with it', await dialog(mod).getByText('The event that waits for review goes too.').isVisible());
await dialog(mod).getByRole('button', { name: 'Delete source' }).click();
await mod.getByText(`বুয়েট ক্লাব ${run}`).first().waitFor({ state: 'detached' });
ok('and it does', (await sql('select 1 from public.events where id = $1', [brought])).length === 0);
ok('a moderator has no list of people', (await mod.goto(`${SITE}/admin/people`)).status() === 404);

// Roles
await sql("update public.profiles set role = 'admin' where id = $1", [await userId(`mod-${run}@example.com`)]);
await mod.goto(`${SITE}/admin/people?q=sender-${run}`);
await shot(mod, 'admin-people');
await mod.getByRole('button', { name: `Make sender-${run}@example.com moderator` }).click();
await dialog(mod).getByRole('button', { name: 'Yes, do it' }).click();
await main(mod).getByText('Moderator', { exact: true }).waitFor();
ok('an admin can make somebody a moderator', (await sender.goto(`${SITE}/admin`)).status() === 200);

// What the first version left behind
await visitor.goto(`${SITE}/old-data`);
ok('says so when there is nothing', await visitor.getByText('This browser holds nothing from the first version').isVisible());
await visitor.evaluate(() => {
  localStorage.setItem('eventradar_events_v5', JSON.stringify([{ title: 'CSE 246 midterm' }, { title: 'মিটআপ' }]));
  localStorage.setItem('eventradar_sources_v5', '[]');
});
await visitor.reload();
const [file] = await Promise.all([visitor.waitForEvent('download'), visitor.getByRole('button', { name: 'Download as JSON' }).click()]);
const saved = JSON.parse(await readFile(await file.path(), 'utf8'));
ok('old data can be saved as one file', saved.data.eventradar_events_v5[1].title === 'মিটআপ' && (await visitor.evaluate(() => localStorage.getItem('eventradar_events_v5'))) !== null);
await shot(visitor, 'old-data');
await finish();
