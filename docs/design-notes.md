# Design notes

Phase 1. What we take from the samples, and where we leave the reference board.

## Who it is for

Added 31 December 2026, after the brief was written. Event Radar is not a full Luma, where organisers publish events and strangers sign up. It is in between: the owner and their teammates use it to see the upcoming events they are taking part in.

What that changes:

- **The team comes first.** The home page opens with what the team is going to. `/team` lists the next 30 days with names, and can be narrowed to one person. Cards and event pages show which teammates are going.
- **"I'm going" tells the team.** It still sets reminders and still counts towards a public event.
- **Phase 3 (data, done)** adds teams, members and invite links. A person sees who is going only for their own team. Everyone else gets a number: hosts, moderators and admins included. Row Level Security enforces it and `tests/db/access.test.mjs` proves it.
  - A team's event is private to the team. Any teammate can fix a detail. Only the person who added it, or whoever runs the team, can delete it.
  - An invite link lasts 14 days and stops when somebody leaves or is removed. If the person who runs a team leaves, the longest-standing member takes over. An empty team is deleted.
  - Following hosts, host accounts with several people, and guest lists are not in the database. They serve public organisers, see below.
- **Phase 4 (pages, done)** lets any teammate add an event, usually one that somebody else runs, with a link to its own page. An event for a team is on at once; one for everyone waits for review. It starts from a pasted link or post, as the app already does: `shared/import` reads a Luma or other event page, a public LinkedIn post, or pasted text in English or Bangla, and the person checks it before saving. On the website the server opens the link, so a site that is blocked on someone's own connection still works. Facebook often shows a sign-in page instead of the event; then the text has to be pasted.
- **Registration** at an official page, such as a hackathon's own site, is a separate link with its own "Register" button. "I'm going" does not register anybody there.
- **Phase 5 (reminders, done).** The database plans every message, so the plan is right even when the site is down, and hands each one to one sender only. Quiet hours follow the same rule as the app, and a test compares the two. Whoever moves or cancels an event is not told about it; everyone else going is, once.
- **Phase 6 (admin, done).** Moderators only deal with public events. The history, the review queue and the reminder numbers never show a team's events, who is going, or private dates. There is no page for hosts, because verified hosts are not built.
- **Phase 7 (clean-up, done).** The first version's pages, packages and pictures are gone. Fonts carry only the weights and widths in use.
- **Discover opens on the next 30 days in all of Bangladesh** (the owner's choice, 31 December 2026; the brief had "This week in Dhaka"). A week or one city is a filter. "Later on" below it goes up to 60 days ahead.
- **Discover can also be sorted by registration deadline** (the owner's wish, 31 December 2026), on the website and in the app. What closes first is on top, however far away the event is. Events without a deadline are listed apart and never guessed, and what has closed comes last.
- **An unknown fee is not free.** An empty price in the database means that nobody has said it yet, and every page says so.
- **The app** reads the same database as the website, with the same access rules and the same menus. Private dates stay on the phone.
- **Hosts (built when the owner asked for all features, 31 December 2026).** They come after the team everywhere: no host page is in the menus, only behind a host's name.
  - A host sees the name of somebody who is going only when the page said so before they tapped. Everyone else still gets a number, and the host never gets an email address.
  - Followers are a number, to the host too. They hear about a new event once.
  - Only a teammate can be brought in to look after a host, so nobody can find out who has an account.

## Where the app stands today

Screenshots of commit `d3dc8ba`, taken at 390 and 1440 px:

- On a 390 px phone the logo covers the search bar, the message and the buttons. The page is 820 px wide.
- Text is small monospace. Ten filter controls sit above an empty list.
- Admin links and a raw API route sit in the public footer. Emoji stand in for icons.

## What we take

| Sample | What it gives us |
|---|---|
| 01 weekly schedule | The whole idea: flat colour card, corner cut out, date pill in the cut. The number is wide and heavy, the month is narrow, and the contrast between the two makes the date readable from across a room |
| 02 mall opening | Cards of different sizes that still share edges. The big card earns its size by being the main event, not by chance |
| 03 app tiles | One colour per card and one action per card. Generous radius |
| 04 event program | Bricolage Grotesque at full weight, and the ticket with a dotted tear line. We use the ticket once in a while, never as the default |
| 05 app screens | One idea per phone screen, with the main button low where a thumb reaches it |
| 06 table packages | Price large enough to compare without reading |

The other Pinterest folder (campus posters, lanyards, recap layouts) is mostly dark and textured, so it does not set the style. It does show what hosts here will upload: tall posters full of small text. Cards must therefore never depend on the poster being readable, and a poster is never cropped on the event page.

## What we do differently from the board

1. **The week chart starts today.** The board starts on Friday. A Saturday to Friday week would show mostly finished days by Wednesday, so the home page shows the next seven days. The month calendar still starts on Saturday.
2. **A range can cross two months.** "31 Dec to 6 Jan" does not fit the board's pill, so the pill has a two-month form.
3. **The pill stays inside the cut.** On the board its shadow sticks out past the card edge. Here the shadow ends exactly on the edge, so cards line up with the headings above them.
4. **Title size follows title length.** The board only shows short titles. Long titles step down in size before they clamp at three lines, and one very long word breaks instead of overflowing.
5. **Dark theme is designed, not inverted.** On black, the pill's outline and shadow turn white, and the main button turns white with black text. Event cards keep their colours.
6. **The Bangla pill has its own weights.** Anek Bangla has no width axis, so the contrast between number and month comes from weight.
7. **The tab bar never hides content.** On the board it covers a card. Here the page ends with enough space to scroll clear of it.

## Fixed colour pairs

| Category | Card | Pill |
|---|---|---|
| Hackathons | yellow | pink |
| Meetups | green | orange |
| Conferences | blue | yellow |
| Workshops | pink | blue |
| Campus fests and culture | orange | yellow |
| My dates | lilac | green |
