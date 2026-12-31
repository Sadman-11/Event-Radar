/**
 * Reminders as a person meets them: choosing when, turning notifications on, getting an email once, and stopping it.
 * The browser's push service needs the internet, so the test stands in for it. The rest is real.
 *
 *   CHROME=path/to/chrome node tests/e2e/all.mjs reminders
 */
import { finish, ok, person, shot, signIn, SITE, sql } from './people.mjs';

const run = Date.now().toString(36);
const mailbox = async () => (await fetch(process.env.MAILBOX)).json();
const main = (page) => page.locator('main');
const send = async (key) => {
  const r = await fetch(`${SITE}/api/reminders`, { method: 'POST', headers: key ? { Authorization: `Bearer ${key}` } : {} });
  return { status: r.status, body: await r.json() };
};
const [{ value: key }] = await sql("select value from private.secrets where name = 'reminder key'");

ok('nobody can start it without the key', (await send()).status === 401 && (await send('x'.repeat(40))).status === 401);
ok('it runs with the key, and makes the push keys', (await send(key)).status === 200 && (await sql("select 1 from private.secrets where name = 'push pair'")).length === 1);

const rafi = await person(390);
await rafi.context().grantPermissions(['notifications'], { origin: SITE });
// What a real browser gives back when somebody subscribes. The keys are real ones, so they pass the checks.
await rafi.addInitScript(() => {
  const real = PushManager.prototype;
  let mine = null;
  const make = () => ({
    endpoint: 'https://push.example.com/rafi',
    options: { applicationServerKey: null },
    toJSON: () => ({ endpoint: 'https://push.example.com/rafi', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } }),
    unsubscribe: async () => {
      sessionStorage.removeItem('subscribed');
      mine = null;
      return true;
    },
  });
  real.getSubscription = async () => (mine ??= sessionStorage.getItem('subscribed') ? make() : null);
  real.subscribe = async () => {
    sessionStorage.setItem('subscribed', '1');
    return (mine = make());
  };
});
await signIn(rafi, `reminded-${run}@example.com`, '/team');
await rafi.getByLabel('Team name').fill('Robo Rangers');
await rafi.getByLabel('Your name').fill('Rafi');
await rafi.getByRole('button', { name: 'Start team' }).click();
await rafi.waitForURL(/\/team\/manage/);
const slug = `bitfest-${run}`;
const [event] = await sql(
  `insert into public.events (slug, title, status, team_id, category_id, city, venue, start_time_utc, end_time_utc)
   select $1, 'KUET BitFest', 'published', (select id from public.teams order by created_at desc limit 1), id, 'khulna', 'Main hall', now() + interval '6 days', now() + interval '6 days 3 hours'
   from public.categories where slug = 'hackathons' returning id`,
  [slug],
);

// Choosing when
await rafi.goto(`${SITE}/e/${slug}`);
await main(rafi).getByRole('button', { name: "I'm going" }).click();
await main(rafi).getByRole('heading', { name: 'Remind me' }).waitFor();
const choice = (name) => main(rafi).getByRole('switch', { name });
ok('the panel opens with one day and two hours on', (await choice('1 day before').isChecked()) && (await choice('2 hours before').isChecked()) && !(await choice('When it starts').isChecked()));
await shot(rafi, 'reminder-panel');
await main(rafi).getByText('When it starts').click();
await main(rafi).getByText('1 day before').click();
await rafi.waitForTimeout(900);
await rafi.reload();
await main(rafi).getByRole('heading', { name: 'Remind me' }).waitFor();
ok('the choice is still there after a reload', !(await choice('1 day before').isChecked()) && (await choice('When it starts').isChecked()));
const planned = await sql("select distinct offset_minutes from public.reminders where event_id = $1 and status = 'waiting' order by 1", [event.id]);
ok('and the reminders follow it', JSON.stringify(planned.map((r) => r.offset_minutes)) === '[0,120]', JSON.stringify(planned));

// Notifications on this device
ok('it does not ask by itself', (await sql('select 1 from public.push_subscriptions')).length === 0);
await main(rafi).getByRole('button', { name: 'Turn on notifications' }).click();
await main(rafi).getByText('We can remind you here').waitFor({ state: 'detached' });
ok('one tap turns them on', (await sql('select 1 from public.push_subscriptions')).length === 1);
const shown = () => rafi.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, path: n.data?.path, tag: n.tag })));
ok('and shows what a reminder looks like', (await shown()).some((n) => n.title === 'Notifications are on'), JSON.stringify(await shown()));

// What the service worker does with a push
const cdp = await rafi.context().newCDPSession(rafi);
let registrationId;
cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => (registrationId = registrations.find((r) => r.scopeURL.startsWith(SITE))?.registrationId ?? registrationId));
await cdp.send('ServiceWorker.enable');
for (let i = 0; i < 20 && !registrationId; i++) await rafi.waitForTimeout(100);
const push = (data) => cdp.send('ServiceWorker.deliverPushMessage', { origin: SITE, registrationId, data: typeof data === 'string' ? data : JSON.stringify(data) });
await push({ title: 'KUET BitFest', body: 'Starts tomorrow at 3:00 PM', path: `/e/${slug}`, tag: 'one' });
await push({ title: 'KUET BitFest', body: 'Starts tomorrow at 3:00 PM', path: `/e/${slug}`, tag: 'one' });
await push('not json');
await rafi.waitForTimeout(600);
const notes = await shown();
ok('a reminder shows once, even when it arrives twice', notes.filter((n) => n.tag === 'one').length === 1 && notes.find((n) => n.tag === 'one').path === `/e/${slug}`, JSON.stringify(notes));

// Email
await sql("update public.reminders set send_at = now() - interval '1 minute' where event_id = $1 and offset_minutes = 120", [event.id]);
const first = await send(key);
const mails = (await mailbox()).filter((m) => m.to.includes(`reminded-${run}@example.com`));
ok('the email arrives', mails.length === 1 && /KUET BitFest/.test(mails[0].raw) && /List-Unsubscribe-Post: List-Unsubscribe=One-Click/.test(mails[0].raw), JSON.stringify(first));
await send(key);
await send(key);
ok('and only once', (await mailbox()).filter((m) => m.to.includes(`reminded-${run}@example.com`)).length === 1);
const [push2] = await sql("select status::text, last_error from public.reminders where event_id = $1 and channel = 'push' and offset_minutes = 120", [event.id]);
ok('a push that cannot be delivered is written down, and tried again', push2.status === 'waiting' && push2.last_error, JSON.stringify(push2));

// Stopping
const [{ unsubscribe_token: token }] = await sql('select p.unsubscribe_token from public.profiles p join auth.users u on u.id = p.id where u.email = $1', [`reminded-${run}@example.com`]);
const wants = async () => (await sql('select email_reminders from public.profiles where unsubscribe_token = $1', [token]))[0].email_reminders;
const visitor = await person(360);
await visitor.goto(`${SITE}/unsubscribe?t=${token}`);
ok('opening the link changes nothing by itself', await wants());
await shot(visitor, 'unsubscribe');
await visitor.getByRole('button', { name: 'Stop emails' }).click();
await visitor.getByRole('heading', { name: 'You get no more emails from us' }).waitFor();
ok('one tap stops the emails, without signing in', !(await wants()));
await visitor.getByRole('button', { name: 'Send them again' }).click();
await visitor.getByRole('heading', { name: 'You get reminder emails again' }).waitFor();
ok('and one more brings them back', await wants());
ok('the button in mail programs works too', (await fetch(`${SITE}/api/unsubscribe?t=${token}`, { method: 'POST' })).status === 200 && !(await wants()));

// Settings
await rafi.goto(`${SITE}/account`);
await main(rafi).getByText('Notifications are on for this device.').waitFor();
ok('the account page knows both settings', !(await main(rafi).getByRole('switch', { name: 'Email' }).isChecked()));
await shot(rafi, 'account-reminders');
await main(rafi).locator('label', { hasText: 'Email' }).click();
await rafi.waitForTimeout(700);
ok('email can be turned on there', await wants());
await main(rafi).getByRole('button', { name: 'Sign out' }).click();
await rafi.waitForURL(`${SITE}/`);
ok('signing out ends notifications in this browser', (await sql('select 1 from public.push_subscriptions')).length === 0);

const bangla = await person(360);
await bangla.goto(`${SITE}/bn/unsubscribe?t=${token}`);
await shot(bangla, 'unsubscribe-bangla');
await finish();
