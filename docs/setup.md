# Setting up the database and sign-in

The site runs without any of this, showing sample events in development. With it, teams, invites, "I'm going" and saved events work.

## 1. Make a Supabase project

Create a project on the free plan at supabase.com. Singapore is the closest region to Bangladesh. Keep the database password in a password manager.

## 2. Create the tables

Run the files in `supabase/migrations/` in the order of their names. Either paste them one by one into the SQL editor, or link the Supabase CLI to the project and run `supabase db push`.

## 3. Connect the site

Copy `.env.example` to `.env.local` and fill in the project's URL and publishable key. On the live site, set the same values in the hosting settings.

## 4. Allow the site's address

In Supabase, under Authentication, URL Configuration:

- **Site URL:** the site's public address.
- **Redirect URLs:** `http://localhost:3000/auth/confirm**`, the same path on the public address, and `app.eventradar.mobile://signed-in` for the Android app.

## 5. Let teammates get the email

Supabase's own email service only writes to people in your Supabase organisation. For everybody else, do one of these, or both:

- **Google.** In Google Cloud, set up the Google Auth Platform (audience: external) with the site's home, `/privacy` and `/terms` addresses under Branding. Create a client of the type "Web application" with one redirect address, `https://YOUR-PROJECT.supabase.co/auth/v1/callback`. Enter its ID and secret in Supabase under Authentication, Sign In / Providers, Google. Then choose "Publish app" under Audience, or only the testers you list can sign in. The button appears on the site by itself, within ten minutes.
- **Your own email sender.** Under Authentication, Emails, SMTP Settings, enter a sender. With Gmail that is `smtp.gmail.com`, port 465, your address, and an app password.

Then change the link in the "Magic Link" and "Confirm signup" templates, so it also works when the email is opened in another browser. The first half is for the Android app, because mail apps only open web addresses:

```html
<a href="{{ if eq .RedirectTo "app.eventradar.mobile://signed-in" }}{{ .ConfirmationURL }}{{ else }}{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email{{ end }}">Sign in to Event Radar</a>
```

## 6. Make yourself the admin

Sign in on the site once, then run this in the SQL editor with your own address:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

From then on, roles are given on the site: your account page, "Admin pages", People.

| | Moderator | Admin |
| --- | --- | --- |
| Review, change, feature, cancel, archive and join public events | yes | yes |
| Sources, history with undo, and whether reminders go out | yes | yes |
| Everyone's name and email address, and giving roles | no | yes |
| Teams' events, who is going where, private dates | no | no |

**Hosts.** Anyone signed in can start a host page under "Your hosts". Its events wait for review until a moderator verifies it under "Hosts"; after that they are on the site at once. A new name takes the verification away. A host sees the names of people who say they are going to its events, never their email addresses.

In the review queue on a computer: `A` approve, `X` reject, `E` edit, `M` compare with a likely repeat, `J` and `K` next and previous, `U` undo.

## 7. Turn reminders on

Once, in the SQL editor, with the address of the site. The first two lines add Supabase's scheduler and web caller, which both clocks need:

```sql
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select private.start_reminders('https://YOUR-SITE');
```

Supabase Cron then calls `/api/reminders` every five minutes. The database makes the key for that call itself, and the site makes the keys for notifications on its first run, so there is nothing to copy. To stop it: `select cron.unschedule('send reminders');`

**Filling in from a post** works without any setup. With `GEMINI_API_KEY` set, Google's Gemini reads the pasted text as well, and our own reader only steps in when it gives no answer. Its details are used only when they are really in the text (`src/lib/import/fill.ts`). On Google's free plan the text may be used to improve their products; the form and the privacy page say so. Never put the key in a variable that starts with `NEXT_PUBLIC_`.

**Emails** need a sender. Without one, notifications still work. On Vercel, set `SMTP_USER` to a Gmail address and `SMTP_PASSWORD` to an app password for it (Google Account, Security, 2-Step Verification, App passwords), then deploy. Gmail takes 500 emails a day and the site stops at 400; the rest go out the next day. For another provider set `SMTP_HOST`, `SMTP_PORT` and `SMTP_FROM` too, or change `src/lib/reminders/email.ts`.

**Sources**, the calendars and news feeds that moderators add under `/admin/sources`, have a clock of their own. Once, with the address of the site:

```sql
select private.start_importer('https://YOUR-SITE');
```

It calls `/api/sources` every six hours, at 17 minutes past, with the same key. What a source brings waits in the review queue. Whether each one works, and when the clock last called, is on that page. To stop it: `select cron.unschedule('read sources');`

What went out, and what did not:

```sql
select kind, channel, status, count(*), max(last_error) from public.reminders group by 1, 2, 3 order by 1, 2, 3;
```

## The live site

- **Address:** https://eventradar-bd.vercel.app. It is the Vercel project `event-radar`, and `event-radar-alpha-henna.vercel.app` forwards to it.
- **Database:** the Supabase project `wdeomhvcaamlxhmxviob`, in Singapore. The site runs in Singapore too (`regions` in `vercel.json`).
- **Settings on Vercel, production only:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`. A change needs a new deploy.
- **Deploying:** `vercel deploy --prod` from this folder. The project is not connected to GitHub, so a push does not deploy. `.vercelignore` decides what is uploaded; it replaces `.gitignore` there.
- **Google sign-in:** the Google Cloud project `sanguine-willow-404406`, client "Event Radar website".
- **Left out of the live site:** `/styleguide`, which shows made-up events.
- **What the first version left behind:** it kept everything in the browser. `/old-data` offers it as one JSON file. Open it in the browser, and at the address, where the old version was used, such as `http://localhost:3000/old-data`.

## Being found by search engines

- `/sitemap.xml` lists the pages worth finding, and an event joins it within a minute of being published. City and type pages such as `/dhaka/hackathons` only join, and only allow indexing, while they have a public event of their own. Team events never do.
- To tell Google about the site, add it in Google Search Console with the "URL prefix" and "HTML tag" options, set the code as `GOOGLE_SITE_VERIFICATION` on Vercel, deploy, verify, and send in `sitemap.xml`. Bing works the same way with `BING_SITE_VERIFICATION`.
- Share cards are at `/og/{en|bn}/{page}.png`. When their design changes, raise `CARD_VERSION` in `src/lib/seo.ts`, because social sites keep the old picture for weeks. Facebook's Sharing Debugger fetches a page again at once.

## Who can see what

| | Visitor | Teammate | Someone else signed in | Moderator, admin |
| --- | --- | --- | --- | --- |
| Public events | yes | yes | yes | yes, waiting ones too |
| A team's events and people | no | yes | no | no |
| Who is going | a number | names | a number | a number |
| Private dates, saved events, reminders | no | only their own | only their own | only their own |

## Tests

- `pnpm test:db` starts a temporary Postgres and tries all of the above as each kind of person. It also moves the clock to check that reminders go out once, at the right time, and follow a changed event. No Docker needed.
- `pnpm test:e2e` walks through the built site in a real browser, as people would: sign-in, teams and invites, adding and cancelling events, private dates. It starts everything it needs. Run `pnpm build` first and set `CHROME` to the path of Chrome or Chromium.

`tests/db/local-supabase.mjs` imitates the parts of Supabase this site uses. It is not Supabase, so try sign-in on the real project too.
