/**
 * Adding an event, from a pasted post to a cancelled one, for a team and for everyone.
 * Needs the site running against tests/db/local-supabase.mjs. See docs/setup.md, Tests.
 *
 *   CHROME=path/to/chrome node tests/e2e/adding.mjs [folder for screenshots]
 */
import sharp from 'sharp';
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
const soon = new Date(Date.now() + 9 * 86_400_000);
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }).format(soon);
const post = `KUET BitFest ${run}, a national hackathon\nDate: ${day}\nTime: 9:00 AM - 6:00 PM\nVenue: Main auditorium, KUET, Fulbarigate, Khulna\nRegister: https://bitfest.example.com/register\nBring a laptop.`;

const visitor = await person();
const owner = await person(360);
const mate = await person();
const main = (page) => page.locator('main');
const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const step = (page, name) => page.getByRole('heading', { name }).waitFor();

await visitor.goto(`${SITE}/create`);
ok('a visitor is asked to sign in first', await visitor.getByRole('heading', { name: 'Add your next event' }).isVisible());
await shot(visitor, 'create-signed-out');

// A team to add it to
await signIn(owner, `adder-${run}@example.com`, '/team');
await owner.getByLabel('Team name').fill('Robo Rangers');
await owner.getByLabel('Your name').fill('Rafi');
await owner.getByRole('button', { name: 'Start team' }).click();
await owner.waitForURL(/\/team\/manage/);
const invite = await owner.getByLabel('Invite link').inputValue();
await signIn(mate, `friend-${run}@example.com`, new URL(invite).pathname);
await mate.getByLabel('Your name').fill('Nadia');
await mate.getByRole('button', { name: 'Join team' }).click();
await mate.waitForURL(`${SITE}/team`);

// From a post
await owner.goto(`${SITE}/create`);
await next(owner);
ok('says what is missing, at the field', await owner.getByText('Write the name of the event.').isVisible() && await owner.getByText('Choose a type.').isVisible());
await shot(owner, 'create-mistake');
await owner.getByLabel('Paste a link or a post').fill('hello there');
await owner.getByRole('button', { name: 'Fill it in' }).click();
await owner.getByText('We could not find an event in that').waitFor();
await owner.getByLabel('Paste a link or a post').fill(post);
await owner.getByRole('button', { name: 'Fill it in' }).click();
await owner.getByText('Filled in. Check every detail').waitFor();
ok('takes the name and type from the post', (await owner.getByLabel('Event name').inputValue()).startsWith('KUET BitFest') && await owner.getByRole('radio', { name: 'Hackathon' }).isChecked());
ok('is for the team unless somebody chooses otherwise', await owner.getByRole('radio', { name: 'Robo Rangers' }).isChecked());
await shot(owner, 'create-filled');
await next(owner);
await step(owner, 'When is it?');
ok('takes the time from the post', (await owner.getByLabel('Starts').inputValue()) === '09:00' && (await owner.getByLabel('Ends', { exact: true }).inputValue()) === '18:00');
await shot(owner, 'create-when');
await next(owner);
await step(owner, 'Where is it?');
ok('takes the place from the post', (await owner.getByLabel('City').inputValue()) === 'khulna' && (await owner.getByLabel('Area').inputValue()) === 'Fulbarigate');
await shot(owner, 'create-where');
await owner.reload();
await owner.getByText('We kept what you typed').waitFor();
ok('keeps what was typed after the page is closed', (await owner.getByLabel('Event name').inputValue()).startsWith('KUET BitFest') && await owner.getByText('We kept what you typed').isVisible());
for (const name of ['When is it?', 'Where is it?', 'What should people know?']) { await next(owner); await step(owner, name); }
ok('takes the sign-up link from the post', (await owner.getByLabel('Where people register').inputValue()) === 'https://bitfest.example.com/register');
const poster = await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#0a5' } }).withExif({ IFD0: { Copyright: 'secret place' } }).jpeg().toBuffer();
await owner.locator('input[type=file]').setInputFiles({ name: 'poster.jpg', mimeType: 'image/jpeg', buffer: poster });
await owner.getByText('Change picture').waitFor();
await shot(owner, 'create-details');
await next(owner);
await step(owner, 'Does this look right?');
await shot(owner, 'create-review');
await owner.getByRole('button', { name: 'Add event' }).click();
await owner.waitForURL(/\/e\/kuet-bitfest/);
const slug = new URL(owner.url()).pathname.slice(3);
const [row] = await sql('select status, team_id is not null as team, city, banner_image_url from public.events where slug = $1', [slug]);
ok('a team event is on at once', row.status === 'published' && row.team && row.city === 'khulna', JSON.stringify(row));
const stored = await fetch(row.banner_image_url);
const picture = await sharp(Buffer.from(await stored.arrayBuffer())).metadata();
ok('the poster is a small WebP without its hidden details', picture.format === 'webp' && !picture.exif, JSON.stringify(picture.format));
ok('the form is empty again afterwards', await owner.evaluate(() => localStorage.getItem('er_event_draft')) === null);
await shot(owner, 'event-mine');
ok('a visitor cannot open it', (await visitor.goto(`${SITE}/e/${slug}`)).status() === 404);

// A teammate fixes a detail, but cannot delete it
await mate.goto(`${SITE}/e/${slug}`);
ok('a teammate may change it but not delete it', await main(mate).getByRole('link', { name: 'Change it' }).isVisible() && (await main(mate).getByRole('button', { name: 'Delete', exact: true }).count()) === 0);
await main(mate).getByRole('link', { name: 'Change it' }).click();
await mate.waitForURL(/\/edit$/);
await next(mate);
await step(mate, 'When is it?');
await mate.getByLabel('Starts').fill('10:30');
for (const name of ['Where is it?', 'What should people know?', 'Does this look right?']) { await next(mate); await step(mate, name); }
await mate.getByRole('button', { name: 'Save changes' }).click();
await mate.waitForURL(`${SITE}/e/${slug}`);
await owner.reload();
ok('everyone sees the new time, and what it was', await main(owner).getByText('New time', { exact: true }).isVisible() && await main(owner).getByText(/9:00 AM/).first().isVisible());

// For everyone: waits for review
await owner.goto(`${SITE}/create?from=${slug}`);
ok('"Add one like it" copies all but the date', (await owner.getByLabel('Event name').inputValue()).startsWith('KUET BitFest'));
await owner.getByLabel('Event name').fill(`Open night ${run}`);
await owner.locator('label', { hasText: 'Everyone' }).click();
await next(owner);
await step(owner, 'When is it?');
ok('the date is left empty', (await owner.getByLabel('Date').inputValue()) === '');
await owner.getByLabel('Date').fill(soon.toISOString().slice(0, 10));
for (const name of ['Where is it?', 'What should people know?', 'Does this look right?']) { await next(owner); await step(owner, name); }
await owner.getByRole('button', { name: 'Send for review' }).click();
await owner.waitForURL(/\/e\/open-night/);
ok('a public event says that it waits for review', await owner.getByText('Waiting for review').isVisible() && (await owner.getByRole('button', { name: "I'm going" }).count()) === 0);
await shot(owner, 'event-pending');
ok('and nobody else can open it', (await mate.goto(owner.url())).status() === 404);
await main(owner).getByRole('button', { name: 'Delete', exact: true }).click();
await owner.getByRole('button', { name: 'Delete event' }).click();
await owner.waitForURL(/\/me$/);
ok('something sent by mistake can be deleted', (await sql("select 1 from public.events where slug like 'open-night%' and title = $1", [`Open night ${run}`])).length === 0);

// For the home page further down: Rajshahi, an end on another day, and a fee nobody knows. They go in before
// the next change made on the site, because the lists are shared for a minute unless something changes.
const later = `later-${run}`;
await sql(
  `insert into public.events (slug, title, description, status, category_id, city, venue, start_time_utc, end_time_utc, all_day, price_min_cents, price_max_cents, pricing)
   select v.slug, v.title, 'Bring a laptop.', 'published', c.id, 'rajshahi', 'RUET', v.a at time zone 'Asia/Dhaka', v.b at time zone 'Asia/Dhaka', v.all_day, v.cents, v.cents, v.pricing::public.event_pricing
   from public.categories c, (values
     ($1, $2, current_date + 20 + time '21:00', current_date + 21 + time '21:00', false, null::int, 'paid'),
     ($1 || '-days', $2 || ' days', current_date + 45 + time '00:00', current_date + 46 + time '23:59', true, 0, 'free'),
     ($1 || '-far', $2 || ' far', current_date + 80 + time '10:00', current_date + 80 + time '12:00', false, 0, 'free')
   ) v(slug, title, a, b, all_day, cents, pricing) where c.slug = 'hackathons'`,
  [later, `Night CTF ${run}`],
);

// Cancelling, and changing one's mind
await owner.goto(`${SITE}/e/${slug}`);
await main(owner).getByRole('button', { name: 'Cancel event' }).click();
await shot(owner, 'event-cancel-question');
await owner.getByRole('dialog').getByRole('button', { name: 'Cancel event' }).click();
await owner.getByText('This event is cancelled').waitFor();
await mate.goto(`${SITE}/e/${slug}`);
ok('teammates see that it is cancelled', await mate.getByText('This event is cancelled').isVisible());
await main(owner).getByRole('button', { name: 'Put it back on' }).click();
await owner.getByRole('button', { name: "I'm going" }).waitFor();
ok('and it can be put back on', true);

// The home page
await mate.goto(`${SITE}/`);
ok('the home page opens on 30 days in all of Bangladesh', await mate.getByRole('heading', { level: 1 }).innerText().then((t) => /Next 30 days\s+in Bangladesh/.test(t)) && await main(mate).getByText(`Night CTF ${run}`, { exact: true }).isVisible());
ok('and shows below it what comes later', await mate.getByRole('region', { name: 'Later on' }).getByText(`Night CTF ${run} days`).isVisible());
ok('but nothing more than 60 days away', (await mate.getByText(`Night CTF ${run} far`).count()) === 0);
await shot(mate, 'home-later');
await mate.goto(`${SITE}/?city=khulna`);
ok('a chosen city keeps the others out', (await mate.getByText(`Night CTF ${run}`).count()) === 0);
await mate.goto(`${SITE}/?range=week`);
ok('a week is one choice away', await mate.getByRole('heading', { level: 1 }).innerText().then((t) => /This week\s+in Bangladesh/.test(t)) && (await mate.getByText(`Night CTF ${run}`).count()) === 0);
await mate.goto(`${SITE}/?price=free`);
ok('an unknown fee does not count as free', (await mate.getByText(`Night CTF ${run}`, { exact: true }).count()) === 0);
await mate.goto(`${SITE}/e/${later}`);
ok('the page says that the fee is not known, and on which day it ends', await main(mate).getByText('Fee not known yet').first().isVisible() && /9:00 PM, until \w+ \d+ \w+, 9:00 PM/.test(await main(mate).innerText()));
await shot(mate, 'event-until');
await mate.goto(`${SITE}/e/${later}-days`);
ok('a whole-day event names its last day', /All day, until \w+ \d+ \w+/.test(await main(mate).innerText()));

// Bangla
await mate.goto(`${SITE}/bn/e/${later}`);
await shot(mate, 'event-until-bangla');
await mate.goto(`${SITE}/bn/create`);
await shot(mate, 'create-bangla');
await finish();
