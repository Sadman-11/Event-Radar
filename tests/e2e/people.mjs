/** What the browser tests share: people with their own browsers, signing in, screenshots and the score. */
import { chromium } from 'playwright-core';

export const SITE = process.env.SITE ?? 'http://localhost:3000';
export const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const shots = process.env.SHOTS ?? process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const errors = [];
let failures = 0;

export const ok = (name, pass, detail = '') => {
  if (!pass) failures++;
  console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : detail);
};

export const sql = async (text, values = []) => (await fetch(`${API}/test/sql`, { method: 'POST', body: JSON.stringify({ sql: text, values }) })).json();

export async function person(width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, locale: 'en-GB', timezoneId: 'Asia/Dhaka' });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
  return page;
}

export async function shot(page, name) {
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

/** Fills in the sign-in page and opens the link from the email. With `next`, it goes to the sign-in page first. */
export async function signIn(page, email, next) {
  if (next) await page.goto(`${SITE}/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send me a link' }).click();
  await page.getByText('We sent you a link').waitFor();
  const { link } = await (await fetch(`${API}/test/mail?to=${email}`)).json();
  await page.goto(link);
}

export async function finish() {
  ok('no errors in the pages', errors.length === 0, errors.join(' | '));
  console.log(failures ? `${failures} FAILED` : 'ALL PASS');
  await browser.close();
  process.exit(failures ? 1 : 0);
}
