# EventRadar

<p align="center">
  <img src="public/brand/banner.jpg" alt="EventRadar Mockup Banner" width="100%" />
</p>

> High-density, low-latency aggregator and discovery engine for developer-centric technical gatherings, exams, hackathons, and local engineering meetups in Dhaka.

Built for technical power users who prioritize speed, information density, sub-150ms perceived search latency, and keyboard velocity over marketing carousels.

---

## Features

- **Three Zero-Reload Views over One Dataset**:
  - **Dense List View (`[1]`)**: Tabular layout designed for rapid scanning of 30+ events per screenfold with responsive column degradation.
  - **Visual Grid View (`[2]`)**: 3-column responsive card layout with 16:9 banner media, format chips, and direct export actions.
  - **Interactive Calendar View (`[3]`)**: Month and Week views featuring per-day event density heat indicators and an inline agenda drawer.
- **Composable Filter Engine**:
  - Format (In-Person, Virtual, Hybrid)
  - Time Horizon (This Week, This Month, Next 90 Days)
  - Free Admission Only
  - Topic Categories & Taxonomy Tags
  - Typo-tolerant search with trigram matching
- **Keyboard-First Operation**: Complete interface operable via keyboard shortcuts (`/` search, `1`/`2`/`3` views, `j`/`k` list navigation, `Enter` inspect, `s` bookmark, `t` UTC toggle, `?` cheatsheet).
- **Calendar Integrations**:
  - One-click RFC 5545 `.ics` export file generation
  - Direct web intent links for Google Calendar and Outlook Web Calendar
- **Dual-Tier Bookmarks**: Instant `localStorage` saving for anonymous sessions, designed for seamless Supabase Auth account migration.
- **Dual Timezone Display**: Automatic browser timezone resolution via `Intl` API with persistent side-by-side UTC toggle chip.
- **Multi-Signal Deduplication Engine**: Evaluates title trigram similarity ($S_{\text{title}}$), temporal delta decay ($S_{\text{date}}$), and geodesic/string location distance ($S_{\text{loc}}$) with an annual recurring conference guardrail.
- **Admin Moderation Console (`/admin`)**:
  - Split-pane queue navigation (`j`/`k`)
  - Single-key actions: Approve (`a`), Reject (`x`), Merge (`m`), Edit (`e`), Undo (`u`)
  - Side-by-side diff resolution screen
  - Real-time ingestion source health monitoring (error rates, yield, staleness)
  - Immutable audit trail with full-row snapshots

---

## Getting Started

### Prerequisites
- Node.js 18+ (tested on Node.js 20 LTS & 24)
- `pnpm` (or `npm`)

### Installation
```bash
pnpm install
```

### Development Server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Run Deduplication Unit Tests
```bash
pnpm test
```

---

## Keyboard Shortcuts

| Key | Description |
| :--- | :--- |
| `/` or `⌘K` | Focus search input |
| `1` | Switch to Dense List View |
| `2` | Switch to Visual Grid View |
| `3` | Switch to Interactive Calendar View |
| `j` / `k` | Navigate events down / up |
| `Enter` | Inspect selected event |
| `s` | Bookmark / save selected event |
| `t` | Toggle local timezone vs UTC |
| `?` | Show keyboard shortcuts guide |
| `Esc` | Clear search / close modals |

### Admin Shortcuts (`/admin`)
| Key | Description |
| :--- | :--- |
| `a` | Approve & Publish submission |
| `x` | Reject & Archive submission |
| `m` | Open side-by-side merge resolution modal |
| `e` | Edit inline |
| `u` | Undo last moderation action via snapshot |

---

## Project Structure

```
├── plan.md                 # Complete technical & architectural blueprint
├── src/
│   ├── app/
│   │   ├── page.tsx        # Public discovery page (List, Grid, Calendar)
│   │   ├── submit/page.tsx # Community submission form
│   │   ├── admin/page.tsx  # Keyboard-first moderation & health console
│   │   ├── globals.css     # Semantic design tokens (Dark & Light)
│   │   └── api/v1/         # Public & Admin REST endpoints
│   ├── components/
│   │   ├── events/         # FilterBar, DenseList, VisualGrid, CalendarView
│   │   ├── navigation/     # Header with Timezone Toggle & Bookmarks
│   │   ├── modals/         # Shortcuts cheatsheet
│   │   └── ui/             # MetadataChip, TagPill, KbdBadge
│   ├── lib/
│   │   ├── calendar/       # RFC 5545 .ics generator & calendar intents
│   │   ├── dedup/          # Multi-signal deduplication scoring algorithm
│   │   ├── data/           # Repository layer & 50+ rich seed events
│   │   └── supabase/       # Supabase client utilities
│   └── types/
│       └── event.ts        # TypeScript domain models & DDL interfaces
```

---

## License

MIT License.
