/**
 * Draws the images in docs/images from real screenshots of the site and the app.
 *
 *   node scripts/brand-images/make.mjs                 everything
 *   node scripts/brand-images/make.mjs shots           only new screenshots (add `web` or `app` for one of them)
 *   node scripts/brand-images/make.mjs draw [name ...] only the images, all or by name, such as `post-square-1080`
 *
 * Before it runs, start the site with sample events in another terminal:
 *   pnpm build, then SAMPLE_EVENTS=1 pnpm start --port 3100   (another address: set SITE)
 * The app's web version is started and stopped here. It gets a few made-up dates, typed into its own screens.
 *
 * template.html holds the layouts. Colours, the cut corner and the date pill are read from src/app/globals.css.
 * CHROME sets the path of the browser.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SHOTS = join(HERE, 'shots');
const OUT = join(ROOT, 'docs', 'images');
const SITE = process.env.SITE ?? 'http://localhost:3100';
const APP = 'http://localhost:5174';
const CHROME = process.env.CHROME ?? 'C:/Users/Anik/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe';

/** Every image: its size in CSS pixels, how many real pixels each of those gets, where it goes, and if its background is see-through. */
const IMAGES = {
  'github-social': { w: 1280, h: 640 },
  'readme-banner-light': { w: 1280, h: 620, scale: 2, clear: true },
  'readme-banner-dark': { w: 1280, h: 620, scale: 2, clear: true },
  'readme-website': { w: 1280, h: 952, scale: 2, clear: true },
  'readme-app': { w: 1280, h: 995, scale: 2, clear: true },
  'post-landscape-1200x675': { w: 1200, h: 675, dir: 'social' },
  'post-square-1080': { w: 1080, h: 1080, dir: 'social' },
  'post-square-bn-1080': { w: 1080, h: 1080, dir: 'social' },
  'post-portrait-1080x1350': { w: 1080, h: 1350, dir: 'social' },
  'story-1080x1920': { w: 1080, h: 1920, dir: 'social' },
  'cover-x-1500x500': { w: 1500, h: 500, dir: 'social' },
  'cover-facebook-1640x624': { w: 1640, h: 624, dir: 'social' },
  'cover-linkedin-1128x191': { w: 1128, h: 191, dir: 'social' },
};

const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
};

/* ---------- Screenshots of the site ---------- */

/** Behind the cards the page is see-through, so a card can be put on the same colour somewhere else. */
const SEE_THROUGH = 'html, body, .er { background: transparent !important; } nav.fixed { display: none !important; }';

async function sitePage(browser, path, { width, height = 900, scale = 2, dark = false, clear = false }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale: 'en-GB', timezoneId: 'Asia/Dhaka', reducedMotion: 'reduce' });
  if (dark) await context.addInitScript(() => localStorage.setItem('er_theme', 'dark'));
  const page = await context.newPage();
  const answer = await page.goto(SITE + path, { waitUntil: 'load', timeout: 45000 });
  if (!answer?.ok()) throw new Error(`${SITE + path} answered ${answer?.status()}`);
  if (clear) await page.addStyleTag({ content: SEE_THROUGH });
  await settle(page);
  return page;
}

/** The dates in the screenshots, for the date pills in the layouts. */
function noteDates() {
  const part = (n, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', ...o }).format(Date.now() + n * 864e5);
  // A range is written "31 DEC – 6 JAN", one day "06 JAN", as on the site.
  const pill = (n, day = '2-digit') => `<b>${part(n, { day })}</b><i>${part(n, { month: 'short' }).toUpperCase()}</i>`;
  writeFileSync(join(SHOTS, 'dates.json'), JSON.stringify({ week: `${pill(0, 'numeric')}<b>–</b>${pill(6, 'numeric')}`, exam: pill(6), examDay: part(6, { weekday: 'long' }) }));
}

async function siteShots(browser) {
  /** The page as it is on a screen of this size, or from a given element down. */
  const view = async (name, path, o, from) => {
    const page = await sitePage(browser, path, o);
    const top = from ? (await page.locator(from).first().boundingBox()).y : 0;
    await page.screenshot({ path: join(SHOTS, `${name}.png`), clip: { x: 0, y: top, width: o.width, height: o.height - top } });
    await page.context().close();
  };
  await view('home-wide', '/', { width: 1152, height: 1100, scale: 2 });
  await view('team-narrow', '/team', { width: 390, height: 1100, scale: 2.5 });
  await view('list-narrow', '/', { width: 390, height: 1900, scale: 3 }, 'nav.rail');

  /** Single cards, on nothing. */
  const pieces = async (prefix, path, o, list) => {
    const page = await sitePage(browser, path, { ...o, clear: true });
    for (const [name, find] of Object.entries(list)) {
      await page.locator(find).nth(name.endsWith('2') ? 1 : 0).screenshot({ path: join(SHOTS, `${prefix}-${name}.png`), omitBackground: true });
    }
    await page.context().close();
  };
  const cards = { hackathon: 'article.notch[data-cat=hackathons]', meetup: 'article.notch[data-cat=meetups]', fest: 'article.notch[data-cat=fests]' };
  await pieces('card', '/', { width: 1440, scale: 3 }, cards);
  await pieces('card-dark', '/', { width: 1440, scale: 3, dark: true }, cards);
  await pieces('card-bn', '/bn', { width: 1440, scale: 3 }, { hackathon2: cards.hackathon });
  await pieces('row', '/team', { width: 390, height: 844, scale: 4 }, { team: 'main article', team2: 'main article' });
}

/* ---------- Screenshots of the app ---------- */

/** "2027-01-06", so many days from now in Dhaka. */
const inDays = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(Date.now() + n * 864e5);
const longDate = (n) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' }).format(Date.now() + n * 864e5);

/** Made-up dates. No real person, course or place. */
const DATES = [
  { kind: 'quiz', title: 'Physics quiz 3', days: 1, time: '15:30', place: 'Room 210' },
  { kind: 'assignment', title: 'Database report', days: 4, time: '23:00' },
  { kind: 'exam', title: 'CSE 246 midterm', days: 6, time: '09:00', place: 'Room 402' },
];
const POST = `Campus winter fest | Venue: Main hall\n${longDate(9)}, 10 AM - 5 PM`;

async function withApp(job) {
  const dir = join(ROOT, 'mobile');
  const server = spawn(process.execPath, [join(dir, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5174', '--strictPort'], { cwd: dir, stdio: 'ignore' });
  try {
    for (let i = 0; ; i++) {
      if (server.exitCode !== null) throw new Error('The app did not start. Is something else using port 5174?');
      if (await fetch(APP).then((r) => r.ok, () => false)) break;
      if (i > 120) throw new Error('The app did not start in time.');
      await new Promise((r) => setTimeout(r, 500));
    }
    return await job();
  } finally {
    server.kill();
  }
}

async function appShots(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 3, hasTouch: true, locale: 'en-GB', timezoneId: 'Asia/Dhaka', reducedMotion: 'reduce' });
  await context.grantPermissions(['notifications'], { origin: APP });
  const page = await context.newPage();
  const shot = (name) => page.screenshot({ path: join(SHOTS, `app-${name}.png`) });
  const piece = (name, find) => page.locator(find).first().screenshot({ path: join(SHOTS, `app-${name}.png`) });
  const openForm = async () => {
    await page.getByRole('button', { name: /^Add/ }).last().click();
    await page.locator('.import textarea').waitFor();
  };
  const save = async () => {
    await page.getByRole('button', { name: 'Save date' }).click();
    await page.getByRole('button', { name: 'Not now' }).click({ timeout: 1500 }).catch(() => {});
    await page.locator('.card-open').first().waitFor();
  };
  await page.goto(APP);
  await page.locator('.app').waitFor();

  for (const d of DATES) {
    await openForm();
    await page.locator('[name=title]').fill(d.title);
    await page.locator(`[name=kind][value=${d.kind}]`).check({ force: true });
    await page.locator('[name=date]').fill(inDays(d.days));
    await page.locator('[name=time]').fill(d.time);
    if (d.place) await page.locator('form input[type=text]').first().fill(d.place);
    await save();
  }

  await openForm();
  await page.locator('.import textarea').fill(POST);
  await page.getByRole('button', { name: 'Fill in' }).click();
  await page.getByText('Filled in. Check it').waitFor();
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForTimeout(4000); // The "saved" message goes away.
  await shot('add');
  await save();

  await page.waitForTimeout(4000);
  await page.locator('.scroll').first().evaluate((e) => e.scrollTo(0, 0));
  await settle(page);
  await shot('list');
  await page.getByRole('button', { name: /CSE 246 midterm/ }).first().click();
  await page.locator('.facts').waitFor();
  await settle(page);
  await shot('detail');
  await page.setViewportSize({ width: 390, height: 1100 });
  await settle(page);
  await piece('remind', '.remind');
  await context.close();
}

/* ---------- The images ---------- */

/** The site's own colours and shapes, as plain CSS. */
function brandCss() {
  const css = readFileSync(join(ROOT, 'src', 'app', 'globals.css'), 'utf8');
  const block = (head) => {
    const from = css.indexOf(head);
    if (from < 0) throw new Error(`"${head}" is no longer in globals.css`);
    let depth = 0;
    for (let i = css.indexOf('{', from); ; i++) {
      if (css[i] === '{') depth++;
      if (css[i] === '}' && --depth === 0) return css.slice(css.indexOf('{', from), i + 1);
    }
  };
  return [
    `:root ${block('@theme')}`,
    `[data-theme="dark"] ${block('[data-theme="dark"] {')}`,
    ...css.matchAll(/^\[data-cat="[a-z]+"\] \{.*\}$/gm),
    `.date-pill ${block('@utility date-pill')}`,
    `.notch ${block('@utility notch')}`,
  ].join('\n');
}

async function draw(browser, names) {
  const html = join(SHOTS, 'drawn.html');
  const words = JSON.parse(readFileSync(join(SHOTS, 'dates.json'), 'utf8'));
  // On violet the logo is one colour, as in the site's footer.
  words.logoOnViolet = readFileSync(join(ROOT, 'public', 'brand', 'lockup-mono.svg'), 'utf8');
  const page = readFileSync(join(HERE, 'template.html'), 'utf8');
  writeFileSync(html, page.replace('/* brand */', () => brandCss()).replace(/\{\{(\w+)\}\}/g, (_, k) => words[k]));
  for (const name of names) {
    const { w, h, scale = 1, dir = '', clear = false } = IMAGES[name];
    const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    const page = await context.newPage();
    await page.goto(`${pathToFileURL(html)}?image=${name}`, { waitUntil: 'load' });
    await settle(page);
    const wrong = await page.evaluate(() => window.problems());
    const raw = await page.screenshot({ omitBackground: clear });
    await context.close();
    const file = join(OUT, dir, `${name}.png`);
    // Social sites compress what they are given, so they get every colour. The README's pictures have to load fast.
    const { size } = await sharp(raw).png(scale > 1 ? { palette: true, quality: 100, effort: 10 } : { compressionLevel: 9 }).toFile(file);
    console.log(`${name}  ${w * scale}x${h * scale}  ${Math.round(size / 1024)} KB${wrong.length ? `\n  CHECK: ${wrong.join('\n  CHECK: ')}` : ''}`);
  }
}

/* ---------- */

const [what = 'all', ...rest] = process.argv.slice(2);
if (!['all', 'shots', 'draw'].includes(what)) throw new Error('Use: make.mjs [shots [web|app]] | [draw [name ...]]');
const unknown = what === 'draw' ? rest.filter((n) => !IMAGES[n]) : [];
if (unknown.length) throw new Error(`No image called ${unknown.join(', ')}. There are: ${Object.keys(IMAGES).join(', ')}`);

for (const d of [SHOTS, join(OUT, 'social')]) mkdirSync(d, { recursive: true });
const withBrowser = async (job) => {
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    await job(browser);
  } finally {
    await browser.close();
  }
};
if (what !== 'draw') {
  noteDates();
  if (!rest.length || rest.includes('web')) await withBrowser(siteShots);
  if (!rest.length || rest.includes('app')) await withApp(() => withBrowser(appShots));
}
if (what !== 'shots') await withBrowser((b) => draw(b, rest.length ? rest : Object.keys(IMAGES)));
