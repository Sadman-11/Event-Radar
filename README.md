<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/readme-banner-dark.png">
    <img src="docs/images/readme-banner-light.png" alt="Event Radar: the upcoming events you and your teammates are going to" width="100%">
  </picture>
</p>

# Event Radar

See the upcoming events you and your teammates are taking part in, and get reminded in time. You can also look through public events in Bangladesh by city, date and type.

**[Open the website](https://eventradar-bd.vercel.app)** in English or Bangla.

## The website

![The home page on a wide screen and a phone, with sample events](docs/images/readme-website.png)

- Start a team and send your teammates one link. Everyone sees who is going to what for the next 30 days.
- A team's own events stay inside the team. People outside it cannot open them.
- Look around without an account. Sign in with a link by email, with no password.
- Register on the host's own page. Event Radar does not sell tickets.
- Add an event from a link or a post, for your team or for everyone. Public ones are reviewed first.
- See your month in the calendar, keep private dates, and get reminders as notifications or emails.

## The Android app

![Screens of the Android app, with sample dates](docs/images/readme-app.png)

- Keep your own dates, such as exams, quizzes and assignments.
- Fill in an event from a Luma, LinkedIn or Facebook link, or from the text of a post.
- Get reminders that work without a connection, because the phone schedules them itself.

[Download it for Android](https://github.com/Sadman-11/Event-Radar/releases/latest). It needs Android 8 or later, and tells you when there is a newer version. [mobile/README.md](mobile/README.md) shows how to build it yourself.

The events in these pictures are samples.

## Run it

You need Node.js 22 or later.

```
corepack pnpm install
corepack pnpm dev
```

Open http://localhost:3000. Without a database it shows sample events. [docs/setup.md](docs/setup.md) covers the database, sign-in and putting it online, and [.env.example](.env.example) lists the settings.

| Command | What it does |
| --- | --- |
| `corepack pnpm test` | Dates, search rules, share cards and finding duplicate events |
| `corepack pnpm test:db` | Who can read and change what, on a temporary Postgres |
| `corepack pnpm test:e2e` | The site in a real browser. Needs `CHROME`, the path to Chrome |
| `corepack pnpm typecheck` | Types |
| `corepack pnpm lint` | Code style |

## What is where

| Path | What it holds |
| --- | --- |
| `src/` | The website: Next.js 16, React 19, Tailwind 4 |
| `mobile/` | The Android app: Capacitor 9 and Vite |
| `shared/` | What both use: the reader for links and posts, Dhaka time, quiet hours |
| `supabase/migrations/` | The database and its access rules |
| `docs/` | Setup, design notes and pictures |
| `scripts/brand-images/` | Makes the pictures in `docs/images/` |
| `scripts/fonts/` | Makes the website's small font files from the full ones |

## License

MIT License.
