/**
 * "My dates" and the calendar: private dates are added, changed and deleted, and nobody else ever sees them.
 *
 *   CHROME=path/to/chrome node tests/e2e/dates.mjs [folder for screenshots]
 */
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const day = (n) => new Date(Date.now() + 6 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const dialog = (p) => p.locator('dialog[open]');
const run = Date.now().toString(36);

const visitor = await person(390);
await visitor.goto(`${SITE}/me`);
await visitor.getByRole('heading', { name: 'Keep track of your dates' }).waitFor();
ok('a visitor may be indexed on /me', (await visitor.locator('meta[name=robots]').getAttribute('content')).includes('index, follow'));
ok('sign in comes back to /me', (await visitor.locator('main').getByRole('link', { name: 'Sign in' }).getAttribute('href')) === '/sign-in?next=%2Fme');
await shot(visitor, 'me-out');

const a = await person(390);
await signIn(a, `a-${run}@example.com`, '/me');
ok('signed in, back on /me', a.url() === `${SITE}/me`, a.url());
ok('signed in, /me is noindex', (await a.locator('meta[name=robots]').getAttribute('content')).includes('noindex'));
await a.getByRole('heading', { name: 'Nothing coming up' }).waitFor();
await shot(a, 'me-empty');

// Add, with mistakes first
await a.getByRole('button', { name: 'Add a date' }).click();
await dialog(a).getByLabel('What is it?').fill('  CSE 246   midterm ');
await dialog(a).getByText('Assignment').click();
await dialog(a).getByText('Quiz', { exact: true }).click();
await dialog(a).getByLabel('Room or place').fill('Room 402');
await dialog(a).getByText('2 hours before').click();
await dialog(a).getByRole('button', { name: 'Save date' }).click();
await dialog(a).getByText('Choose a date.').waitFor();
ok('the first wrong field has the focus', await dialog(a).getByLabel('Date', { exact: true }).evaluate((e) => e === document.activeElement));
ok('nothing typed is lost', (await dialog(a).getByLabel('What is it?').inputValue()) === '  CSE 246   midterm ' && (await dialog(a).getByLabel('Room or place').inputValue()) === 'Room 402' && await dialog(a).getByLabel('Quiz', { exact: true }).isChecked());
await a.keyboard.press('Escape');
await dialog(a).waitFor({ state: 'detached' });
await a.getByRole('button', { name: 'Add a date' }).click();
ok('closing by accident loses nothing', (await dialog(a).getByLabel('Room or place').inputValue()) === 'Room 402');
await dialog(a).getByLabel('Date', { exact: true }).fill(day(3));
await dialog(a).getByLabel('Time', { exact: true }).fill('09:00');
await dialog(a).getByText('Add an end or a note').click();
await dialog(a).getByLabel('End time').fill('08:00');
await dialog(a).getByRole('button', { name: 'Save date' }).click();
await dialog(a).getByText('The end has to be after the start.').waitFor();
await dialog(a).getByLabel('End time').fill('11:00');
await dialog(a).getByLabel('Note').fill('Chapters 3 to 6\nBring a calculator');
await dialog(a).getByRole('button', { name: 'Save date' }).click();
await dialog(a).waitFor({ state: 'detached' });
await a.getByRole('heading', { name: 'CSE 246 midterm' }).waitFor();
ok('says it is saved', await a.getByText('Saved', { exact: true }).isVisible());
let [row] = await sql(`select d.* from private_dates d join auth.users u on u.id = d.user_id where u.email = $1`, [`a-${run}@example.com`]);
ok('the row is right', row.kind === 'quiz' && row.title === 'CSE 246 midterm' && row.place === 'Room 402' && row.note === 'Chapters 3 to 6\nBring a calculator' && JSON.stringify(row.offsets) === '[1440]' && new Date(row.starts_at).toISOString() === `${day(3)}T03:00:00.000Z` && new Date(row.ends_at).toISOString() === `${day(3)}T05:00:00.000Z`, JSON.stringify(row));
await a.getByRole('button', { name: 'Add a date' }).click();
ok('the next form is empty', (await dialog(a).getByLabel('What is it?').inputValue()) === '');
await a.keyboard.press('Escape');

// The calendar, and from there to edit
await a.goto(`${SITE}/calendar?month=${day(3).slice(0, 7)}&day=${day(3)}`);
ok('the calendar shows it, in words', await a.getByText('Quiz, only you').isVisible() && await a.getByText('1 private date').first().isVisible());
ok('another day is noindex with the plain canonical', (await a.locator('meta[name=robots]').getAttribute('content')).includes('noindex') && (await a.locator('link[rel=canonical]').getAttribute('href')) === `${SITE}/calendar`);
await a.getByRole('link', { name: 'CSE 246 midterm' }).click();
await dialog(a).waitFor();
ok('the edit form has the date', (await dialog(a).getByLabel('Date', { exact: true }).inputValue()) === day(3) && (await dialog(a).getByLabel('End time').inputValue()) === '11:00' && (await dialog(a).getByLabel('Note').inputValue()) === 'Chapters 3 to 6\nBring a calculator' && !(await dialog(a).getByLabel('2 hours before').isChecked()));
await dialog(a).getByLabel('What is it?').fill('CSE 246 final');
await dialog(a).getByLabel('Time', { exact: true }).fill('10:00');
await dialog(a).getByRole('button', { name: 'Save date' }).click();
await dialog(a).waitFor({ state: 'detached' });
await a.getByRole('heading', { name: 'CSE 246 final' }).waitFor();
await a.waitForFunction(() => location.pathname + location.search === '/me');
ok('the address is clean again', a.url() === `${SITE}/me`, a.url());
await a.getByRole('button', { name: 'Edit CSE 246 final' }).click();
ok('editing again starts from what was saved', (await dialog(a).getByLabel('Time', { exact: true }).inputValue()) === '10:00' && (await dialog(a).getByLabel('What is it?').inputValue()) === 'CSE 246 final');
await a.keyboard.press('Escape');

// Somebody else, on the same team
const b = await person(360);
await signIn(b, `b-${run}@example.com`, '/me');
const [ua] = await sql(`select id from auth.users where email = $1`, [`a-${run}@example.com`]);
const [ub] = await sql(`select id from auth.users where email = $1`, [`b-${run}@example.com`]);
const [team] = await sql(`insert into teams (name) values ('Robo Rangers') returning id`);
await sql(`insert into team_members (team_id, user_id, role) values ($1, $2, 'owner'), ($1, $3, 'member')`, [team.id, ua.id, ub.id]);
[row] = await sql(`select * from private_dates where user_id = $1`, [ua.id]);
for (const p of ['/me', `/me?edit=${row.id}`, `/calendar?month=${day(3).slice(0, 7)}&day=${day(3)}`]) {
  await b.goto(SITE + p);
  ok(`a teammate does not see it on ${p.slice(0, 12)}`, (await b.getByText('CSE 246 final').count()) === 0 && (await dialog(b).count()) === 0 && !/CSE 246 final|Room 402|Chapters 3/.test(await b.content()));
}
await visitor.goto(`${SITE}/calendar?month=${day(3).slice(0, 7)}&day=${day(3)}`);
ok('nor does a visitor', !/CSE 246|Room 402/.test(await visitor.content()) && await visitor.getByRole('link', { name: /Sign in to see your team/ }).isVisible() && (await visitor.getByText('You and your team').count()) === 0);
// The teammate changes the id in a form of their own to one that is not theirs.
await b.goto(`${SITE}/me?add=${day(5)}`);
await dialog(b).getByLabel('What is it?').fill('Hijack');
await dialog(b).getByLabel('Time', { exact: true }).fill('09:00');
await dialog(b).locator('form').evaluate((f, id) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = 'id'; i.value = id; f.append(i); }, row.id);
await dialog(b).getByRole('button', { name: 'Save date' }).click();
await dialog(b).getByText('This date is not here any more').waitFor();
ok('and cannot change it', (await sql(`select title from private_dates where id = $1`, [row.id]))[0].title === 'CSE 246 final');

// Delete
await a.goto(`${SITE}/me`);
await a.getByRole('button', { name: 'Delete CSE 246 final' }).click();
ok('delete names the date first', (await dialog(a).textContent()).includes('“CSE 246 final”'));
await shot(a, 'me-delete');
await a.keyboard.press('Escape');
ok('and changing your mind keeps it', (await sql(`select 1 from private_dates where id = $1`, [row.id])).length === 1);
await a.getByRole('button', { name: 'Delete CSE 246 final' }).click();
await dialog(a).getByRole('button', { name: 'Delete it' }).click();
await a.getByRole('heading', { name: 'Nothing coming up' }).waitFor();
ok('deleted', (await sql(`select 1 from private_dates where user_id = $1`, [ua.id])).length === 0);

await finish();
