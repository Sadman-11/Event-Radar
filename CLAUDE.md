# Event Radar

A place where the owner and their teammates see the upcoming events they are taking part in, and get reminded in time. It sits between Luma and a team's own list: public events can be found here, but the team comes first. The full brief is `MASTER_PROMPT.md`; design decisions are in `docs/design-notes.md`. The brief says "Luma for Bangladesh"; where it puts hosts and strangers' RSVPs ahead of the team, "Who it is for" in the design notes is newer and wins. If a skill in `.agents/skills/` disagrees with this file, ignore the skill.

## Layout

- `src/`: the web app. Next.js 16, React 19, Tailwind 4, TypeScript.
- `mobile/`: the Android app. Capacitor and Vite, with its own `package.json` and lockfile. Reminders are scheduled on the phone.
- `shared/`: what both use, such as the reader for links and posts, Dhaka time and quiet hours. It imports from neither.
- `supabase/migrations/`: the database and its access rules. Never edit one that exists, add a new one, and change `tests/db/access.test.mjs` with it. Setup is in `docs/setup.md`.
- `fonts/`: shared by both. `reference/`: the direction board.
- Package manager: `corepack pnpm`. Never commit secrets, `.env*` files, keystores or `design-samples/`.

## Design rules

- The shape is the brand: a flat coloured card with its date pill sitting in a cut corner. Use `<NotchCard>` and `<DatePill>`; do not rebuild them. `--cut` must equal the colour directly behind the card.
- All tokens live in the `@theme` block in `src/app/globals.css`. No raw hex values in components.
- Colour means category, never decoration. Yellow hackathons, green meetups, blue conferences, pink workshops, orange fests and culture, lilac private dates. Text on all six is black. Violet is the brand and takes white text.
- `muted` text only on `sky` or `paper`. Errors are black text with an icon, never red.
- Radius: 36 panels, 28 cards, 14 fields, full round for pills and buttons.
- No shadows or borders on cards. Only the date pill has an outline and a hard shadow.
- Dotted tear lines only on tickets and in the reminder panel.
- Bricolage Grotesque 800 for headlines, Archivo for the rest, Anek Bangla for Bangla.
- Nothing under 14 px, except 12 px tab labels. Touch targets are at least 44 px.
- Bangla: line height at least 1.1, never letter-spaced, always `lang="bn"`, Bangla numerals through `Intl` `bn-BD`.
- Sentence case. Capitals only for the short month in a date pill.
- Motion only answers something the person did: 150 to 300 ms, `transform` and `opacity`, respecting reduced motion.
- Phosphor icons, regular, with fill for the active state.

## Never

- Glass anywhere but the menus. The menus and the space behind a sheet are a matte, see-through layer (`frost`), without shine, light edges or glow.
- Generated illustrations, blobs, gradients, glow, 3D, phone mockups, sparkles, radar circles, stock or AI people.
- Emoji as icons. Rows of identical icon cards. Small capital labels above headings. Monospace for small text. Facts strung together with dots.
- Invented numbers, testimonials, partner logos or sample events in production.
- "Unlock", "seamless", "elevate", "all in one place", or lorem ipsum.

## Bangladesh

Store UTC, show `Asia/Dhaka`. The week starts on Saturday; the weekend is Friday and Saturday. Money is BDT: `৳200`, `৳1,20,000`.

## Before calling a page done

Take screenshots at 360, 390, 768 and 1440 px, look at them, and check for sideways scrolling, clipped vowel signs, a 90-character title, a title with one very long word, and a Bangla title.
