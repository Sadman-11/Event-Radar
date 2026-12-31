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
- **Redirect URLs:** `http://localhost:3000/auth/confirm**`, and the same path on the public address.

## 5. Let teammates get the email

Supabase's own email service only writes to people in your Supabase organisation. For everybody else, do one of these, or both:

- **Google.** Create an OAuth client in Google Cloud and enter it under Authentication, Sign In / Providers, Google. The Google button then appears by itself, within ten minutes.
- **Your own email sender.** Under Authentication, Emails, SMTP Settings, enter a sender. With Gmail that is `smtp.gmail.com`, port 465, your address, and an app password.

Then change the link in the "Magic Link" and "Confirm signup" templates, so it also works when the email is opened in another browser:

```html
<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in to Event Radar</a>
```

## 6. Make yourself the admin

Sign in on the site once, then run this in the SQL editor with your own address:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## The live site

- **Address:** https://eventradar-bd.vercel.app. It is the Vercel project `event-radar`, and `event-radar-alpha-henna.vercel.app` forwards to it.
- **Database:** the Supabase project `wdeomhvcaamlxhmxviob`, in Singapore. The site runs in Singapore too (`regions` in `vercel.json`).
- **Settings on Vercel, production only:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`. A change needs a new deploy.
- **Deploying:** `vercel deploy --prod` from this folder. The project is not connected to GitHub, so a push does not deploy. `.vercelignore` decides what is uploaded; it replaces `.gitignore` there.
- **Left out of the live site:** `/admin` and `/submit`, which only ever saved to the visitor's own browser, and `/styleguide`, which shows made-up events.

## Who can see what

| | Visitor | Teammate | Someone else signed in | Moderator, admin |
| --- | --- | --- | --- | --- |
| Public events | yes | yes | yes | yes, waiting ones too |
| A team's events and people | no | yes | no | no |
| Who is going | a number | names | a number | a number |
| Private dates, saved events, reminders | no | only their own | only their own | only their own |

## Tests

- `pnpm test:db` starts a temporary Postgres and tries all of the above as each kind of person. No Docker needed.
- The browser test walks through sign-in, a team, an invite and "I'm going" as three people. Build the site, then use three terminals:

```
node tests/db/local-supabase.mjs 54321
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=local pnpm start
CHROME=path/to/chrome node tests/e2e/team.mjs
```

`tests/db/local-supabase.mjs` imitates the parts of Supabase this site uses. It is not Supabase, so try sign-in on the real project too.
