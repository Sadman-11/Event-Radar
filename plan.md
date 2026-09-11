## 1. Executive Summary & Core Requirements

EventRadar is a high-density, low-latency aggregator and discovery engine for developer-centric technical gatherings: conferences, hackathons, capture-the-flag competitions (CTFs), local engineering meetups, and open-source hack nights. Built specifically for technically literate power users (engineers, security researchers, engineering managers, and technical founders), EventRadar discards marketing carousels, algorithmic engagement feeds, and bloated hero banners in favor of raw information density, instant client-side filtering, sub-150ms perceived search latency, and complete keyboard navigability.

The application architecture decouples bursty, multi-source event ingestion from high-throughput, filter-heavy public consumption. Ingestion normalizes disparate data sources (scrapers, RSS/iCal feeds, verified inbound webhooks, and authenticated community submissions) into a canonical format, processes them through a multi-signal deduplication and scoring engine, and queues uncertain matches for one-click admin triage. The public frontend queries an edge-cached, read-optimized Supabase (PostgreSQL 16) data store, enabling immediate transitions between dense tabular list scanning, visual card browsing, and chronological calendar planning without full-page reloads.

### Non-Negotiable Functional Requirements Checklist

#### Public Discovery & Views
- [ ] **Dense List View**: High-density tabular view presenting 25–40 events per viewport on standard 1080p displays. Renders monotonic time chips, title, primary topic tag, venue/city or virtual indicator, price badge, and bookmark action. Uses DOM virtualization to maintain 60fps scrolling across 10,000+ records.
- [ ] **Visual Grid View**: Card-based, image-forward layout arranged in a responsive 3-column grid (collapsing to 2-column on tablet, 1-column on mobile). Cards display 16:9 banner media, format badge, date chips, venue hierarchy, tag clusters, and direct calendar export actions.
- [ ] **Interactive Calendar View**: Month and Week grid view featuring per-day event density heat indicators (color-coded count pips). Clicking a date expands an inline agenda pane showing all events on that day.
- [ ] **Zero-Reload View Switching**: Switching between List, Grid, and Calendar views occurs entirely in memory via client state synced to the URL query parameter (`?view=list|grid|calendar`) in <16ms with zero layout shift and zero network refetch.
- [ ] **Instant Composable Filtering**: Real-time filtering across 5 simultaneous dimensions:
  1. *Format*: In-person, Virtual, Hybrid.
  2. *Geography*: Geocoded coordinate origin with radial distance threshold (e.g., 25km, 50km, 100km) or country/city string matches.
  3. *Taxonomy*: Multi-select tag inclusion/exclusion (e.g., `Rust`, `Kubernetes`, `Security`).
  4. *Temporal Horizon*: Presets (`This Week`, `This Weekend`, `This Month`, `Next 90 Days`) and custom ISO-8601 date ranges.
  5. *Pricing*: Free admission only vs. Paid.
- [ ] **Fuzzy & Typo-Tolerant Search**: Query execution with typo tolerance matching across event titles, organizer names, descriptions, and venue names, responding within 150ms perceived latency via debounced (150ms) client-side cache lookups backed by database trigram search.
- [ ] **Comprehensive Keyboard Navigation**: Complete UI operation without pointing devices, including global shortcut palette, view switching, item traversal, filter focusing, and quick bookmarking.
- [ ] **Calendar Integration**: One-click RFC 5545 `.ics` file generation containing valid UTC timestamps, recurrence rules (if applicable), description links, and physical/virtual location fields. Direct URL intent generation for Google Calendar and Outlook Web Calendar.
- [ ] **Dual-Tier Bookmark System**: Anonymous users bookmark events via Supabase Anonymous Auth (`signInAnonymously()`) backed by `localStorage`. Upon user sign-in with GitHub OAuth, Supabase automatically links the identities, migrating all guest bookmarks to the permanent user account via database Row Level Security (RLS).
- [ ] **Dual Timezone Presentation**: Automatic client timezone resolution via `Intl.DateTimeFormat().resolvedOptions().timeZone`. All timestamps are stored and transmitted in UTC, rendered in the user's local timezone with a persistent UI toggle to display the UTC timestamp side-by-side.

#### Internal Ingestion & Administration
- [ ] **Polymorphic Ingestion Engine**: A single normalized pipeline processing HTML scrapers, RSS feeds, iCal subscriptions, JSON webhooks, and manual community submissions through standardized adapter contracts.
- [ ] **Automated Deduplication**: Multi-signal scoring algorithm evaluating title trigram similarity, temporal delta, and geographic proximity to classify incoming payloads into auto-merged records (score >= 0.88), manual review candidates (0.65 <= score < 0.88), or distinct events (score < 0.65).
- [ ] **Keyboard-First Admin Moderation**: Split-pane triage inbox with single-key actions (`a` approve, `x` reject, `m` merge, `e` edit, `j`/`k` navigate) and side-by-side field resolution for suspected duplicate clusters.
- [ ] **Source Health Monitoring**: Real-time operational metrics per ingestion source (last execution timestamp, error rate over 24 hours, yield per run, staleness duration) with automated alerts for degraded or failing feeds.
- [ ] **Full Audit Logging & Reversion**: Immutable change-log capturing pre- and post-modification state snapshots for every event mutation, enabling single-click rollback of moderation decisions or automated scrape merges.

---

## 2. Visual System & Component Inventory

### Anti-Slop Visual Mandate
EventRadar adheres to a strict utility-first aesthetic inspired by Linear, Raycast, and developer consoles. The following patterns are strictly forbidden:
- **No purple/violet linear gradients** on backgrounds, buttons, or typography.
- **No oversized border radii (>= 16px)** on cards or containers; structural framing must remain crisp and compact.
- **No pastel, low-contrast card backgrounds** that diminish information hierarchy.
- **No decorative drop shadows** that detach elements from the technical grid structure.
- **No whitespace padding exceeding 24px** within data containers; density is a primary feature.
- **No unconfigured generic fonts**; typography relies on a high-legibility sans-serif paired with a dedicated monospaced font for all metadata.
- **No illustrative 3D blobs or decorative vector graphics** in empty states or error views.

### Design Tokens

#### Semantic Color Tokens
Dark mode is the default state. Light mode is fully supported with identical contrast parity.

| Token | Semantic Role | Dark Mode (Default) | Light Mode | WCAG Contrast (Text:Bg) |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-canvas` | Base application background | `#0B0C0E` (`oklch(0.12 0.005 260)`) | `#FFFFFF` (`oklch(1.00 0.000 0)`) | Base canvas |
| `--bg-surface` | Primary card / container fill | `#141619` (`oklch(0.16 0.006 260)`) | `#F4F5F7` (`oklch(0.96 0.003 260)`) | N/A |
| `--bg-subtle` | Hover fills / table alternating rows | `#1D2126` (`oklch(0.20 0.008 260)`) | `#EBECEF` (`oklch(0.93 0.004 260)`) | N/A |
| `--border-default` | Standard component boundaries | `#282D34` (`oklch(0.25 0.008 260)`) | `#D0D3D9` (`oklch(0.85 0.005 260)`) | 3.2:1 (UI Edge) |
| `--border-muted` | Subtle dividers / nested cells | `#1F2329` (`oklch(0.21 0.007 260)`) | `#E2E4E8` (`oklch(0.90 0.004 260)`) | 2.1:1 (Structural) |
| `--border-focus` | Keyboard focus ring | `#3B82F6` (`oklch(0.62 0.190 255)`) | `#2563EB` (`oklch(0.53 0.220 255)`) | 4.8:1 (Indicator) |
| `--text-primary` | Headings, event titles, active labels | `#F1F3F5` (`oklch(0.96 0.003 260)`) | `#0F1419` (`oklch(0.15 0.005 260)`) | 14.8:1 (Dark) / 15.2:1 (Light) |
| `--text-secondary`| Body copy, descriptions, organizer | `#A6ACB5` (`oklch(0.72 0.012 260)`) | `#535A64` (`oklch(0.44 0.015 260)`) | 7.2:1 (Dark) / 6.1:1 (Light) |
| `--text-muted` | Metadata labels, shortcuts, inactive | `#6E7681` (`oklch(0.54 0.015 260)`) | `#767F8D` (`oklch(0.55 0.015 260)`) | 4.6:1 (Dark) / 4.6:1 (Light) |
| `--accent` | Primary actions, active filter states | `#3B82F6` (`oklch(0.62 0.190 255)`) | `#1D4ED8` (`oklch(0.48 0.220 255)`) | 5.2:1 (Dark) / 6.8:1 (Light) |
| `--accent-hover` | Action hover state | `#60A5FA` (`oklch(0.71 0.150 255)`) | `#1E40AF` (`oklch(0.42 0.210 255)`) | N/A |
| `--danger` | Rejection, errors, destructive acts | `#EF4444` (`oklch(0.63 0.220 25)`) | `#DC2626` (`oklch(0.55 0.220 25)`) | 4.8:1 (Dark) / 5.4:1 (Light) |
| `--danger-surface`| Destructive banner background | `#2A1215` (`oklch(0.20 0.060 25)`) | `#FEE2E2` (`oklch(0.92 0.040 25)`) | N/A |
| `--success` | Approvals, free badge, verified | `#10B981` (`oklch(0.70 0.170 155)`) | `#059669` (`oklch(0.58 0.160 155)`) | 6.5:1 (Dark) / 5.1:1 (Light) |
| `--success-surface`| Positive feedback background | `#0D241C` (`oklch(0.19 0.050 155)`) | `#D1FAE5` (`oklch(0.94 0.050 155)`) | N/A |
| `--warning` | Duplicate warnings, review alerts | `#F59E0B` (`oklch(0.75 0.160 75)`) | `#D97706` (`oklch(0.61 0.170 75)`) | 8.1:1 (Dark) / 4.7:1 (Light) |
| `--warning-surface`| Degraded health background | `#261C08` (`oklch(0.20 0.050 75)`) | `#FEF3C7` (`oklch(0.95 0.050 75)`) | N/A |

#### Typography Tokens
- **UI Font Stack**: `Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- **Monospace Font Stack**: `JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`

| Scale Role | Font Family | Size (px / rem) | Weight | Line Height (px / ratio) | Tracking |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display` | UI Font | 20px / 1.250rem | 600 | 28px / 1.40 | `-0.020em` |
| `h1` | UI Font | 16px / 1.000rem | 600 | 24px / 1.50 | `-0.015em` |
| `h2` | UI Font | 14px / 0.875rem | 600 | 20px / 1.43 | `-0.010em` |
| `body-default`| UI Font | 13px / 0.8125rem | 400 | 18px / 1.38 | `normal` |
| `body-medium` | UI Font | 13px / 0.8125rem | 500 | 18px / 1.38 | `normal` |
| `caption` | UI Font | 12px / 0.750rem | 400 | 16px / 1.33 | `normal` |
| `meta-code` | Mono Font | 11px / 0.6875rem | 400 | 14px / 1.27 | `0.010em` |
| `meta-medium` | Mono Font | 11px / 0.6875rem | 500 | 14px / 1.27 | `0.010em` |
| `kbd-badge` | Mono Font | 10px / 0.625rem | 600 | 12px / 1.20 | `0.025em` |

#### Monospaced Metadata Chip Specification
All timestamps, UTC indicators, geographic coordinates, price indicators, and system IDs must render as discrete metadata chips:
- **Font**: `var(--meta-medium)` (`JetBrains Mono`, 11px, weight 500, line-height 14px).
- **Padding**: `2px 6px` (vertical 2px, horizontal 6px).
- **Border**: `1px solid var(--border-default)`.
- **Border Radius**: `4px` (`var(--radius-sm)`).
- **Background**: `var(--bg-subtle)`.
- **Color**: `var(--text-secondary)`.
- **Focus / Active Tint**: On active filter state or selection, transition border to `var(--accent)` and text to `var(--text-primary)`.

#### Spacing Scale (4px Base Grid)
- `--space-0`: `0px`
- `--space-0-5`: `2px`
- `--space-1`: `4px`
- `--space-1-5`: `6px`
- `--space-2`: `8px`
- `--space-3`: `12px`
- `--space-4`: `16px`
- `--space-5`: `20px`
- `--space-6`: `24px`
- `--space-8`: `32px`
- `--space-10`: `40px`
- `--space-12`: `48px`
- `--space-16`: `64px`

#### Radius Scale
- `--radius-none`: `0px`
- `--radius-xs`: `2px` (Keyboard shortcut indicators)
- `--radius-sm`: `4px` (Metadata chips, tag pills, small inputs)
- `--radius-md`: `6px` (Buttons, table row selection highlights, inputs, dropdown items)
- `--radius-lg`: `8px` (Containers, cards, modal dialogs — **absolute ceiling**)
- `--radius-full`: `9999px` (Status indicators, avatar dots)

#### Elevation / Shadow Scale
- `--elevation-flat`: `none`
- `--elevation-low`: `0 1px 2px 0 rgba(0, 0, 0, 0.35), inset 0 1px 0 0 rgba(255, 255, 255, 0.03)` (Dark) / `0 1px 2px 0 rgba(0, 0, 0, 0.05)` (Light)
- `--elevation-mid`: `0 4px 12px -2px rgba(0, 0, 0, 0.50), inset 0 1px 0 0 rgba(255, 255, 255, 0.05)` (Dark) / `0 4px 12px -2px rgba(0, 0, 0, 0.08)` (Light)
- `--elevation-high`: `0 12px 32px -4px rgba(0, 0, 0, 0.70), 0 0 0 1px var(--border-default)` (Dark) / `0 12px 32px -4px rgba(0, 0, 0, 0.15), 0 0 0 1px var(--border-default)` (Light)

#### Motion Scale
- `--duration-instant`: `40ms linear` (Immediate clicks, active depression)
- `--duration-fast`: `100ms cubic-bezier(0, 0, 0.2, 1)` (Hover color/border crossfades)
- `--duration-normal`: `150ms cubic-bezier(0, 0, 0.2, 1)` (Dropdown expands, modal appearances)
- `--duration-view`: `180ms cubic-bezier(0.16, 1, 0.3, 1)` (View transitions: List <-> Grid <-> Calendar)

### Interaction-State System

| State | Buttons (Standard Action) | Filter Chips (Selectable) | List Rows (Navigable) |
| :--- | :--- | :--- | :--- |
| **Default** | `bg: var(--bg-surface)`, `border: 1px solid var(--border-default)`, `text: var(--text-primary)` | `bg: var(--bg-surface)`, `border: 1px solid var(--border-default)`, `text: var(--text-secondary)` | `bg: transparent`, `border-bottom: 1px solid var(--border-muted)` |
| **Hover** | `bg: var(--bg-subtle)`, `border-color: var(--text-muted)`, `text: var(--text-primary)` | `bg: var(--bg-subtle)`, `border-color: var(--text-muted)`, `text: var(--text-primary)` | `bg: var(--bg-subtle)`, `cursor: pointer` |
| **Active / Pressed** | `bg: var(--border-default)`, `transform: translateY(1px)` | `bg: var(--accent)`, `border-color: var(--accent)`, `text: #FFFFFF` | `bg: var(--border-muted)`, `transform: translateY(0.5px)` |
| **Focus-Visible** | `outline: none`, `box-shadow: 0 0 0 2px var(--bg-canvas), 0 0 0 4px var(--border-focus)` | `outline: none`, `box-shadow: 0 0 0 2px var(--bg-canvas), 0 0 0 4px var(--border-focus)` | `outline: none`, `box-shadow: inset 2px 0 0 0 var(--border-focus), inset 0 0 0 1px var(--border-focus)` |
| **Disabled** | `bg: var(--bg-canvas)`, `border-color: var(--border-muted)`, `text: var(--text-muted)`, `cursor: not-allowed` | `opacity: 0.5`, `border-color: var(--border-muted)`, `cursor: not-allowed` | `opacity: 0.5`, `pointer-events: none` |
| **Loading** | `bg: var(--bg-surface)`, `text: transparent`, `cursor: wait`, inline 12px SVG spinner in `var(--text-muted)` | `text: var(--text-muted)`, pulse opacity 0.6 (1s infinite) | Shimmer gradient overlay (`var(--bg-surface)` to `var(--bg-subtle)`) |

### Responsive Breakpoints & Degradation Rules
- **Breakpoints**: `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1536px`.
- **Dense List View Degradation**:
  - `xl (1280px)`: Full layout rendered: [Date Chip] [Time (Local + UTC)] [Title + External Link] [Organizer] [Location/Venue] [Format Chip] [Price Chip] [Tag Group] [Save Action].
  - `lg (1024px)`: Truncate Tag Group to primary tag only (+Count badge); drop UTC time chip (accessible via tooltip on local time).
  - `md (768px)`: Drop Organizer column entirely; combine Location and Format into a single composite metadata pill (e.g., `NYC (In-Person)` or `Virtual`).
  - `sm (640px)`: Drop Save button from direct row visibility (accessible via swipe action or row click detail sheet); display only: [Date Chip] [Title] [Format/Price Icon] [City/Online Badge].
- **Visual Grid View Degradation**:
  - `>= 1280px`: 3-column balanced grid, card media fixed at 16:9 aspect ratio.
  - `768px – 1279px`: 2-column balanced grid, card media fixed at 16:9 aspect ratio.
  - `< 768px`: 1-column layout, horizontal compact card variant with thumbnail on left (80x80px) and metadata stacked on right.
- **Calendar View Degradation**:
  - `>= 1024px`: Standard 7-day multi-row month grid; cells display up to 3 event micro-chips plus an overflow indicator (`+N more`).
  - `< 1024px`: Switches automatically to a single-row 7-day horizontal swipeable date strip anchored above a vertical, chronological agenda stream.

### Component Inventory

1. `EventCard`: Browsable grid unit containing 16:9 banner container, format tag, date/time chip, title link, location string, and calendar export trigger.
2. `EventListRow`: High-density tabular row structured with fixed column widths, monospace date blocks, title with hover underline, topic pills, and save toggle.
3. `EventCalendarCell`: Single-day square in month grid displaying date numeral, density heat indicator bar (1-3 events: low, 4-7: medium, 8+: high), and event title chips.
4. `FilterChip`: Toggleable compact button with active indicator state, count badge, and optional leading icon.
5. `FilterBar`: Sticky horizontal container orchestrating filter chips, search input, date range popover, and view mode switcher.
6. `DateRangePicker`: Popover menu exposing relative temporal presets (`This Week`, `This Month`) alongside a dual-month calendar selector.
7. `TagPill`: Compact taxonomy badge rendering category or technology identifier with unified hover and click-to-filter handlers.
8. `SearchInput`: Text input with embedded leading search icon, trailing keyboard hint badge (`/` or `⌘K`), and instant clear trigger (`Esc`).
9. `ViewSwitcher`: Segmented pill control toggling List, Grid, and Calendar layouts with animated active thumb indicator.
10. `TimezoneToggleChip`: Monospaced interactive badge toggling the display between client local timezone and UTC.
11. `Toast`: Ephemeral notification container positioned in bottom-right viewport with progress timer bar, icon, and undo action trigger.
12. `AdminInboxRow`: Moderation queue item displaying incoming submission payload, calculated deduplication confidence score badge, and quick-action key hints.
13. `AdminMergeModal`: Side-by-side diff resolution screen allowing field-level selection between duplicate event candidates.
14. `SourceHealthBadge`: Operational indicator dot (Green: Healthy, Amber: Degraded, Red: Failed) paired with source name and error rate percentage.

---

## 3. Tech Stack Selection & Justifications

### Frontend Framework: Next.js 14+ (App Router) with React 18+
- **Decision**: Next.js 14+ utilizing React Server Components (RSC) for static layouts and initial shell rendering, combined with client boundaries for interactive data grids.
- **Justification**: EventRadar requires rapid initial page loads for SEO and social sharing of event pages, paired with client-side state manipulation for multi-view filtering and calendar switching. A purely server-rendered or HTMX architecture fails because swapping between List, Grid, and Calendar views while preserving client-side search scroll position, keyboard focus rings, and complex local timezone conversions produces noticeable layout flashes and network overhead. A raw Single Page Application (SPA) without server rendering would harm indexing for technical events. Next.js provides the optimal balance: static edge shells with fast client-side hydration.

### Table Virtualization & Data Layer: TanStack Table v8 + TanStack Virtual v3
- **Decision**: TanStack Table v8 for headless sorting, filtering, and column pinning, paired with TanStack Virtual v3 for dynamic row virtualization.
- **Justification**: The Dense List View must display up to 10,000 events without degrading browser frame rates. Standard DOM rendering of this volume induces severe DOM tree bloat (over 80,000 nodes), causing scroll stuttering and memory spikes. TanStack Virtual restricts active DOM nodes to only those visible within the viewport plus an 8-row buffer, guaranteeing continuous 60fps scrolling performance on low-spec hardware.

### Backend Execution Environment: Node.js 20 LTS via Next.js Route Handlers & Supabase Edge Functions
- **Decision**: Next.js Route Handlers executing on Node.js 20 LTS runtime, complemented by Supabase Edge Functions (Deno) for localized webhook processing.
- **Justification**: Colocating backend API routes within the application repository preserves end-to-end TypeScript type safety (via shared Zod schemas) without code generation overhead. Node.js 20 provides stable native fetch implementations, high-performance crypto libraries for webhook signature verification, and native streams for `.ics` file generation. Supabase Edge Functions allow low-latency webhook ingestion geographically distributed near ingestion providers.

### Database Platform: Supabase (PostgreSQL 16 with PostGIS, `pg_trgm`, and Supavisor)
- **Decision**: Supabase (Managed PostgreSQL 16) with PostGIS, `pg_trgm`, and Supavisor connection pooling.
- **Justification against MongoDB**: Supabase is selected over MongoDB because EventRadar's core domain is fundamentally relational: events join to organizers, venues, taxonomy tags, and multi-source ingestion provenance records. MongoDB is explicitly rejected because its document model requires unindexed `$lookup` aggregation pipelines that degrade filter latency, lacks native in-engine trigram similarity operators for fuzzy search without provisioning expensive external Atlas Search (Lucene) clusters, and imposes high multi-document transaction overhead during batch deduplication merges. Supabase delivers managed PostgreSQL 16 with built-in connection pooling (Supavisor) handling high concurrent public reads alongside bursty scraper writes without connection starvation, plus row-level security (RLS) and real-time triggers.

### Data Access Layer: Drizzle ORM + Supabase JavaScript Client (`@supabase/supabase-js`)
- **Decision**: Drizzle ORM connected via Supabase Transaction Pooler (port 6543) for complex relational filtering and migrations, paired with `@supabase/supabase-js` for Auth and Row-Level Security operations.
- **Justification**: Drizzle operates with near-zero runtime overhead and generates lightweight SQL that mirrors handwritten database operations, avoiding Prisma's heavy query engine binary and cold-start latency penalties in serverless environments. It allows native SQL fragments for PostGIS spatial queries (`ST_DWithin`) and trigram operators (`%`). The Supabase client provides idiomatic handling of user session context and token-based storage access.

### Hosting & CDN: Vercel (Edge Network & Compute) + Railway (Worker Daemon)
- **Decision**: Vercel for web application hosting, SSR, and edge static caching, paired with a dedicated Railway container executing the background BullMQ ingestion worker.
- **Justification**: Vercel provides zero-configuration deployment of Next.js with global edge caching for public API routes and static pages. However, serverless execution limits (maximum execution timeouts of 15–60s) are fundamentally incompatible with long-running scrapers that crawl external sites and process batch imports. A lightweight, persistent container on Railway ($5–$20/mo) handles the continuous BullMQ ingestion daemon with deterministic execution boundaries.

### In-Memory Cache & Task Queue: Upstash Redis (or Managed Valkey)
- **Decision**: Redis 7.2 (Upstash serverless or Valkey) utilized for API response caching, rate limiting, and BullMQ task queues.
- **Justification**: Filtered event queries require sub-50ms responses. Redis provides an in-memory caching layer keyed by normalized query parameter hashes. Furthermore, its atomic primitives (`INCR`, `EXPIRE`) power the sliding-window token bucket rate limiter, while BullMQ relies on Redis for reliable queue processing, scheduled cron triggers, and deduplication worker concurrency control.

### Authentication & Authorization: Supabase Auth with Row-Level Security (RLS)
- **Decision**: Supabase Auth utilizing GitHub OAuth, Anonymous Sign-ins (`signInAnonymously()`), and PostgreSQL Row-Level Security policies.
- **Justification**: Supabase Auth eliminates third-party auth provider latency and per-seat fees by embedding auth directly into PostgreSQL. Anonymous sessions create temporary database users in `auth.users` whose bookmarks are saved securely via RLS. When the user signs in with GitHub, Supabase links the identities (`linkIdentity()`), automatically transitioning guest bookmarks into the permanent user account without custom migration code or manual foreign-key updates.

### Search Engine Strategy: PostgreSQL Native Trigram & Full-Text Search
- **Decision**: PostgreSQL `pg_trgm` GIN indexes paired with generated `tsvector` columns on Supabase, rejecting dedicated search services (Elasticsearch, Typesense, Algolia).
- **Justification**: EventRadar's total catalog scale is projected at 20,000–100,000 active events per year. At this volume, PostgreSQL trigram indexes execute fuzzy string searches with 150ms debounce in under 12ms database query time. Provisioning an external search engine like Typesense or Elasticsearch introduces operational fragility: dual-write synchronization bugs, eventual consistency delays, re-indexing downtime, and additional hosting costs without tangible performance gains at this data scale.

### Observability & Error Tracking: Sentry + OpenTelemetry / Axiom
- **Decision**: Sentry for client and server runtime exception tracking, combined with OpenTelemetry instrumentation streaming structured logs to Axiom.
- **Justification**: Debugging flaky third-party ingestion scrapers requires complete execution traces and captured payloads. Sentry provides source-mapped stack traces for frontend and backend exceptions, while Axiom offers cost-effective, high-cardinality structured log querying over millions of scraper and webhook events without management of an ELK stack.

---

## 4. Database Schema & Indexing Strategy

### Complete Supabase PostgreSQL 16 DDL with Row-Level Security (RLS)

```sql
-- ============================================================================
-- EXTENSIONS & CUSTOM TYPES
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

CREATE TYPE event_format AS ENUM ('in_person', 'virtual', 'hybrid');
CREATE TYPE event_status AS ENUM ('draft', 'published', 'cancelled', 'archived');
CREATE TYPE event_pricing AS ENUM ('free', 'paid');
CREATE TYPE source_type AS ENUM ('scraper', 'rss', 'ical', 'webhook', 'manual');
CREATE TYPE source_health_status AS ENUM ('healthy', 'degraded', 'failed');
CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'rejected', 'merged');
CREATE TYPE audit_action_type AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'MERGE', 'REVERT');

-- ============================================================================
-- 1. SOURCES TABLE
-- ============================================================================

CREATE TABLE sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    type source_type NOT NULL,
    url TEXT,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    health_status source_health_status NOT NULL DEFAULT 'healthy',
    last_run_at TIMESTAMPTZ,
    last_success_at TIMESTAMPTZ,
    error_rate_24h NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    events_ingested_last_run INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. ORGANIZERS TABLE
-- ============================================================================

CREATE TABLE organizers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(128) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    website TEXT,
    twitter_handle VARCHAR(64),
    github_handle VARCHAR(64),
    logo_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. CATEGORIES TABLE
-- ============================================================================

CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 4. LOCATIONS TABLE (Normalized Geocoded Venues)
-- ============================================================================

CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_name VARCHAR(255),
    address_street TEXT,
    city VARCHAR(128) NOT NULL,
    state_province VARCHAR(128),
    postal_code VARCHAR(32),
    country VARCHAR(64) NOT NULL,
    country_code CHAR(2) NOT NULL,
    coordinates geometry(Point, 4326),
    raw_location_string TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 5. EVENTS TABLE
-- ============================================================================

CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(255) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    start_time_utc TIMESTAMPTZ NOT NULL,
    end_time_utc TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    format event_format NOT NULL DEFAULT 'in_person',
    pricing event_pricing NOT NULL DEFAULT 'free',
    price_min_cents INT DEFAULT 0,
    price_max_cents INT DEFAULT 0,
    currency CHAR(3) DEFAULT 'USD',
    is_free BOOLEAN GENERATED ALWAYS AS (pricing = 'free' OR (price_min_cents = 0 AND price_max_cents = 0)) STORED,
    website_url TEXT NOT NULL,
    registration_url TEXT,
    banner_image_url TEXT,
    status event_status NOT NULL DEFAULT 'published',
    is_featured BOOLEAN NOT NULL DEFAULT false,
    
    organizer_id UUID REFERENCES organizers(id) ON DELETE SET NULL,
    category_id UUID REFERENCES categories(id) ON DELETE RESTRICT,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    canonical_source_id UUID REFERENCES sources(id) ON DELETE SET NULL,

    -- Generated Full-Text Search Vector
    tsv tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'B')
    ) STORED,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_event_times CHECK (end_time_utc >= start_time_utc)
);

-- ============================================================================
-- 6. TAGS & EVENT_TAGS TABLE
-- ============================================================================

CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE event_tags (
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, tag_id)
);

-- ============================================================================
-- 7. SOURCE_EVENTS (Provenance Tracking & Deduplication Linkages)
-- ============================================================================

CREATE TABLE source_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    external_id VARCHAR(255) NOT NULL,
    raw_payload JSONB NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (source_id, external_id)
);

-- ============================================================================
-- 8. SUBMISSIONS (Community Pre-Moderation Queue)
-- ============================================================================

CREATE TABLE submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_payload JSONB NOT NULL,
    submitter_email VARCHAR(255) NOT NULL,
    submitter_ip INET NOT NULL,
    status submission_status NOT NULL DEFAULT 'pending',
    rejection_reason TEXT,
    suggested_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    dedup_confidence NUMERIC(4, 3),
    reviewed_by VARCHAR(128),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. SAVED_EVENTS (Bookmarks with Supabase Auth Integration)
-- ============================================================================

CREATE TABLE saved_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_event UNIQUE (user_id, event_id)
);

-- ============================================================================
-- 10. DEDUP_CLUSTERS & CANDIDATES
-- ============================================================================

CREATE TABLE dedup_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending, resolved, dismissed
    confidence_score NUMERIC(4, 3) NOT NULL,
    primary_event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    candidate_event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    signals JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ,
    resolved_by VARCHAR(128)
);

-- ============================================================================
-- 11. EVENT_AUDIT_LOG (Immutable Full-Row Snapshots & Reversion)
-- ============================================================================

CREATE TABLE event_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    action audit_action_type NOT NULL,
    changed_by VARCHAR(128) NOT NULL,
    diff_json JSONB NOT NULL,
    snapshot_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Slug redirects for merged events (returns 301 Permanent Redirect)
CREATE TABLE event_slug_redirects (
    old_slug VARCHAR(255) PRIMARY KEY,
    new_slug VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE dedup_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;

-- Events: Public can view published; Admins can view/modify all
CREATE POLICY "Public read access for published events"
ON events FOR SELECT
USING (status = 'published');

CREATE POLICY "Admin full access for events"
ON events FOR ALL
TO authenticated
USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Saved Events: Users manage only their own bookmarks (Anonymous or Authenticated)
CREATE POLICY "Users manage their own saved events"
ON saved_events FOR ALL
TO authenticated, anon
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Submissions: Anyone can submit; only admins can inspect queue
CREATE POLICY "Public insert for submissions"
ON submissions FOR INSERT
WITH CHECK (true);

CREATE POLICY "Admin full access for submissions"
ON submissions FOR ALL
TO authenticated
USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Audit Log & Clusters: Strictly restricted to Admin role
CREATE POLICY "Admin only access for audit logs"
ON event_audit_log FOR ALL
TO authenticated
USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "Admin only access for dedup clusters"
ON dedup_clusters FOR ALL
TO authenticated
USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
```

### Comprehensive Indexing Strategy

```sql
-- 1. Primary Public Filter Composite Index
-- Optimizes the dominant query pattern: active events ordered by start time with format and price filtering.
CREATE INDEX idx_events_filter_composite 
ON events (status, start_time_utc ASC, format, is_free);

-- 2. Geospatial Index for Radius Queries
-- Powers ST_DWithin geospatial lookups for local event discovery within N km.
CREATE INDEX idx_locations_coordinates_gist 
ON locations USING GIST (coordinates);

-- 3. Trigram Fuzzy Search Indexes
-- Guarantees <15ms typo-tolerant search across event titles and organizer names.
CREATE INDEX idx_events_title_trgm 
ON events USING GIN (title gin_trgm_ops);

CREATE INDEX idx_organizers_name_trgm 
ON organizers USING GIN (name gin_trgm_ops);

-- 4. Full-Text Search tsvector Index
-- Powers complex keyword search matching against both title and description.
CREATE INDEX idx_events_tsv 
ON events USING GIN (tsv);

-- 5. Foreign Key Relational Coverage Indexes
CREATE INDEX idx_events_organizer_id ON events (organizer_id);
CREATE INDEX idx_events_category_id ON events (category_id);
CREATE INDEX idx_events_location_id ON events (location_id);
CREATE INDEX idx_event_tags_tag_id ON event_tags (tag_id);
CREATE INDEX idx_source_events_event_id ON source_events (event_id);
CREATE INDEX idx_source_events_payload_hash ON source_events (payload_hash);
CREATE INDEX idx_saved_events_user_id ON saved_events (user_id);
CREATE INDEX idx_event_audit_log_event_id ON event_audit_log (event_id, created_at DESC);
CREATE INDEX idx_dedup_clusters_status ON dedup_clusters (status) WHERE status = 'pending';
```

### Indexing Rationale & Query Latency Guarantees
1. **`idx_events_filter_composite`**: By combining `status`, `start_time_utc`, `format`, and `is_free`, PostgreSQL performs an Index-Only Scan or Bitmap Index Scan for 95% of public queries. The query planner skips past past/archived events without reading table heap blocks, guaranteeing sub-10ms scans even when filtering 100,000 rows down to 50 results.
2. **`idx_locations_coordinates_gist`**: GiST indexes use R-Tree bounding box logic. When executing `ST_DWithin(coordinates, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, radius_meters)`, GiST prunes non-qualifying bounding tiles in logarithmic time, completing geographic lookups in <8ms.
3. **`idx_events_title_trgm`**: Trigram index breaks strings into 3-character sequences. A typo query like `"Decon"` matching `"DEF CON"` evaluates instantly via GIN bitmap intersection, preventing full-table sequence scans.

---

## 5. API Contract & Core Route Specifications

### Public Endpoints

#### 1. `GET /api/v1/events`
- **Purpose**: Paginated, multi-filter event discovery endpoint powering List, Grid, and Calendar views.
- **Rate Limit**: 60 requests/minute per client IP (Sliding Window via Redis).
- **Query Parameters**:
  - `limit` (int, default `50`, max `100`): Page size.
  - `cursor` (string, optional): Base64-encoded cursor containing `(start_time_utc, id)`.
  - `format` (string enum, optional): `in_person`, `virtual`, `hybrid`.
  - `category` (string slug, optional): Category identifier.
  - `tags` (string, comma-separated, optional): Filter by tag slugs (e.g., `security,rust`).
  - `date_start` (ISO-8601 string, optional): Lower temporal boundary.
  - `date_end` (ISO-8601 string, optional): Upper temporal boundary.
  - `lat` & `lng` (float, optional): Geocoded latitude and longitude center point.
  - `radius_km` (int, optional, default `50`): Radial distance threshold from center.
  - `is_free` (boolean, optional): Restrict to zero-cost events.
  - `q` (string, optional): Search query (fuzzy trigram + full-text).
- **Response Headers**:
  - `Cache-Control`: `public, s-maxage=60, stale-while-revalidate=300`
  - `X-RateLimit-Limit`: `60`
  - `X-RateLimit-Remaining`: `58`
  - `X-RateLimit-Reset`: `1726056000`
- **Response Body (`200 OK`)**:
```json
{
  "data": [
    {
      "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "slug": "def-con-34",
      "title": "DEF CON 34",
      "description": "Annual hacker convention held in Las Vegas.",
      "start_time_utc": "2026-08-06T17:00:00.000Z",
      "end_time_utc": "2026-08-09T23:00:00.000Z",
      "timezone": "America/Los_Angeles",
      "format": "in_person",
      "pricing": "paid",
      "price_min_cents": 48000,
      "price_max_cents": 48000,
      "currency": "USD",
      "is_free": false,
      "website_url": "https://defcon.org",
      "registration_url": "https://defcon.org/tickets",
      "banner_image_url": "https://cdn.eventradar.dev/banners/defcon34.webp",
      "organizer": {
        "id": "e4b2d56a-3932-4d24-8b6b-4e8c3b772c91",
        "slug": "def-con-communications",
        "name": "DEF CON Communications",
        "is_verified": true
      },
      "category": {
        "slug": "security",
        "name": "Security & CTF"
      },
      "location": {
        "venue_name": "Las Vegas Convention Center",
        "city": "Las Vegas",
        "state_province": "NV",
        "country": "United States",
        "country_code": "US",
        "latitude": 36.1317,
        "longitude": -115.1517
      },
      "tags": [
        { "slug": "security", "name": "Security" },
        { "slug": "ctf", "name": "CTF" }
      ]
    }
  ],
  "pagination": {
    "has_more": true,
    "next_cursor": "MjAyNi0wOC0wNlQxNzowMDowMC4wMDBaXzliMWRlYjRkLTNiN2QtNGJhZC05YmRkLTJiMGQ3YjNkY2I2ZA=="
  }
}
```

#### 2. `GET /api/v1/events/:id`
- **Purpose**: Retrieves complete relational representation for a single event.
- **Response (`200 OK`)**: Matches the item structure above with additional fields: `raw_sources_count`, `created_at`, `updated_at`, and `canonical_source`.
- **Error Response (`404 Not Found`)**:
```json
{
  "error": {
    "code": "EVENT_NOT_FOUND",
    "message": "The requested event does not exist or has been archived."
  }
}
```

#### 3. `POST /api/v1/submissions`
- **Purpose**: Ingestion endpoint for community-submitted events requiring moderation.
- **Rate Limit**: 5 requests/minute per client IP.
- **Request Body**:
```json
{
  "title": "NYC Rust Hack Night",
  "description": "Monthly collaborative coding and lightning talks on Rust.",
  "start_time_utc": "2026-10-14T22:30:00.000Z",
  "end_time_utc": "2026-10-15T01:30:00.000Z",
  "timezone": "America/New_York",
  "format": "in_person",
  "pricing": "free",
  "website_url": "https://meetup.com/nyc-rust",
  "venue_name": "Betaworks",
  "address_street": "29 Little W 12th St",
  "city": "New York",
  "country_code": "US",
  "category_slug": "meetups",
  "tag_slugs": ["rust", "systems"],
  "submitter_email": "engineer@example.com"
}
```
- **Response (`202 Accepted`)**:
```json
{
  "submission_id": "c1f76d49-432a-43cf-9f0e-26a9e144a72d",
  "status": "pending",
  "message": "Submission received and queued for moderator review."
}
```

#### 4. `GET /api/v1/events/:id/export.ics`
- **Purpose**: Generates and streams an RFC 5545 `.ics` iCalendar payload.
- **Response Headers**:
  - `Content-Type`: `text/calendar; charset=utf-8`
  - `Content-Disposition`: `attachment; filename="def-con-34.ics"`
- **Response Body**:
```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//EventRadar//EventRadar Calendar 1.0//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
BEGIN:VEVENT
UID:def-con-34@eventradar.dev
DTSTAMP:20260911T000000Z
DTSTART:20260806T170000Z
DTEND:20260809T230000Z
SUMMARY:DEF CON 34
DESCRIPTION:Annual hacker convention held in Las Vegas.\n\nEvent Link: https://defcon.org
LOCATION:Las Vegas Convention Center, Las Vegas, NV, US
URL:https://defcon.org
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR
```

#### 5. `POST /api/v1/bookmarks`
- **Purpose**: Toggle save status for an event (backed by Supabase Auth with RLS).
- **Headers**: `Authorization: Bearer <supabase_jwt>` (Anonymous or Authenticated user token).
- **Request Body**:
```json
{
  "event_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```
- **Response (`200 OK`)**:
```json
{
  "event_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "saved": true
}
```

---

### Admin & Moderation Endpoints (Requires `Role: Admin`)

#### 6. `GET /api/v1/admin/submissions`
- **Purpose**: Feeds the keyboard-first triage inbox.
- **Headers**: `Authorization: Bearer <admin_jwt>`.
- **Query Parameters**: `status` (`pending`, `rejected`, `merged`), `limit` (default `25`).
- **Response (`200 OK`)**:
```json
{
  "submissions": [
    {
      "id": "c1f76d49-432a-43cf-9f0e-26a9e144a72d",
      "raw_payload": { "title": "NYC Rust Hack Night", "...": "..." },
      "submitter_email": "engineer@example.com",
      "submitter_ip": "198.51.100.42",
      "dedup_confidence": 0.742,
      "suggested_event": {
        "id": "a4d3e2b1-1234-5678-90ab-cdef12345678",
        "title": "New York City Rust Meetup",
        "start_time_utc": "2026-10-14T22:30:00.000Z"
      },
      "created_at": "2026-09-11T00:30:00.000Z"
    }
  ]
}
```

#### 7. `POST /api/v1/admin/events/merge`
- **Purpose**: Merges two event records (or an incoming submission into an existing event).
- **Headers**: `Authorization: Bearer <admin_jwt>`.
- **Request Body**:
```json
{
  "canonical_event_id": "a4d3e2b1-1234-5678-90ab-cdef12345678",
  "secondary_event_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "field_selections": {
    "title": "canonical",
    "description": "secondary",
    "banner_image_url": "secondary",
    "location_id": "canonical"
  }
}
```
- **Response (`200 OK`)**:
```json
{
  "merged_canonical_id": "a4d3e2b1-1234-5678-90ab-cdef12345678",
  "archived_secondary_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "redirect_created": true
}
```

#### 8. `POST /api/v1/admin/events/:id/revert`
- **Purpose**: Restores an event to an exact historical snapshot from `event_audit_log`.
- **Headers**: `Authorization: Bearer <admin_jwt>`.
- **Request Body**:
```json
{
  "audit_log_id": "7a9e2f41-0b8c-4a1e-9d2f-8e3b5c7a1d9e"
}
```
- **Response (`200 OK`)**: Returns the restored `Event` object with new audit record appended.

#### 9. `GET /api/v1/admin/sources/health`
- **Purpose**: Returns real-time health and reliability metrics across all ingestion adapters.
- **Headers**: `Authorization: Bearer <admin_jwt>`.
- **Response (`200 OK`)**:
```json
{
  "sources": [
    {
      "id": "1e2d3c4b-5a6f-7e8d-9c0b-1a2b3c4d5e6f",
      "slug": "luma-security-scraper",
      "name": "Luma Security Scraper",
      "health_status": "healthy",
      "last_run_at": "2026-09-11T01:00:00.000Z",
      "last_success_at": "2026-09-11T01:00:00.000Z",
      "error_rate_24h": 0.00,
      "events_ingested_last_run": 14,
      "hours_since_last_new_event": 4
    }
  ]
}
```

---

### Ingestion Webhook Endpoint

#### 10. `POST /api/v1/ingest/webhook/:source_slug`
- **Purpose**: Ingests automated JSON payloads from verified external event providers.
- **Authentication**: HMAC-SHA256 signature passed in `X-EventRadar-Signature` header.
- **Replay Protection**: Header `X-EventRadar-Timestamp` must be within 300 seconds of server time.
- **Signature Calculation**: `HMAC_SHA256(timestamp + "." + raw_request_body, source_shared_secret)`.
- **Rate Limit**: 120 requests/minute per source slug.
- **Response (`202 Accepted`)**: Payload validated and pushed to BullMQ deduplication queue.

---

## 6. Ingestion & Event Deduplication Algorithms

### Ingestion Pipeline Architecture (Ports & Adapters)

```
+-------------------------------------------------------------------------------+
|                             INGESTION SOURCES                                 |
|  +------------------+  +-----------------+  +---------------+  +-----------+  |
|  | Cheerio Scrapers |  | RSS/iCal Feeds  |  | Inbound Hooks |  | Web Forms |  |
|  +--------+---------+  +--------+--------+  +-------+-------+  +-----+-----+  |
+-----------|---------------------|-------------------|----------------|--------+
            |                     |                   |                |
            v                     v                   v                v
+-------------------------------------------------------------------------------+
|                             ADAPTER CONTRACT LAYER                            |
|             Normalizes raw protocols into NormalizedEventDraft                |
+---------------------------------------+---------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
|                           BULLMQ INGESTION QUEUE                              |
|          Redis-backed FIFO, Concurrency = 4, Rate-limited per source          |
+---------------------------------------+---------------------------------------+
                                        |
                                        v
+-------------------------------------------------------------------------------+
|                     MULTI-SIGNAL DEDUPLICATION ENGINE                         |
|   1. Candidate Selection (Time Window: +/- 48h OR Geodesic: <= 50km)          |
|   2. Compute Sim_Title (Trigram Jaccard)                                      |
|   3. Compute Sim_Date (Temporal Delta Penalty)                                |
|   4. Compute Sim_Loc (Geodesic / Levenshtein Venue)                           |
|   5. Compute Composite Score C = 0.50*S_title + 0.30*S_date + 0.20*S_loc      |
+---------------------------------------+---------------------------------------+
            |                                   |                              |
      C >= 0.88                         0.65 <= C < 0.88                    C < 0.65
            v                                   v                              v
+-----------------------+           +-----------------------+     +-------------------+
|      AUTO-MERGE       |           |   TRIAGE CLUSTER      |     |  PERSIST DISTINCT |
| Update source_events  |           | Insert dedup_clusters |     | Insert events     |
| Fill missing fields   |           | Queue in Admin Inbox  |     | Publish record    |
+-----------------------+           +-----------------------+     +-------------------+
```

#### TypeScript Adapter Interface
```typescript
export interface NormalizedEventDraft {
  source_slug: string;
  external_id: string;
  title: string;
  description: string;
  start_time_utc: string; // ISO-8601
  end_time_utc: string;   // ISO-8601
  timezone: string;
  format: 'in_person' | 'virtual' | 'hybrid';
  pricing: 'free' | 'paid';
  price_min_cents?: number;
  price_max_cents?: number;
  currency?: string;
  website_url: string;
  banner_image_url?: string;
  venue_name?: string;
  address_street?: string;
  city?: string;
  state_province?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
  organizer_name?: string;
  organizer_website?: string;
  tags: string[];
  raw_payload: Record<string, unknown>;
}

export interface SourceAdapter {
  readonly sourceSlug: string;
  fetchUpdates(): Promise<NormalizedEventDraft[]>;
}
```

#### Ingestion Reliability & Idempotency Rules
1. **Payload Hashing**: Upon receipt, each raw payload string undergoes SHA-256 hashing. If a record in `source_events` exists with matching `source_id` and `payload_hash`, the item is discarded immediately without executing deduplication.
2. **Cron Execution**: Scrapers execute on scheduled BullMQ repeatable jobs with randomized jitter (`delay = Math.floor(Math.random() * 60000)`) to avoid synchronized traffic spikes against target domains.
3. **Flaky Source Retry Policy**:
   - Initial retry: 5 seconds.
   - Strategy: Exponential backoff with jitter (`backoff = Math.min(120, 5 * Math.pow(2, attempt)) + Math.random() * 3`).
   - Maximum Retries: 4 attempts.
   - Circuit Breaker: After 5 consecutive failed runs, the source is automatically transitioned to `health_status = 'failed'`, alerts are dispatched to the admin dashboard, and automated cron execution is paused until manual verification.
4. **Service-Role Ingestion Client**: Ingestion workers utilize the Supabase Service Role key (`SUPABASE_SERVICE_ROLE_KEY`) over the connection pooler, bypassing RLS to persist raw batches and auto-merge source records atomically.

---

### Deduplication Scoring Algorithm

When a normalized event draft arrives, the engine queries for existing candidate events occurring within a temporal window of $\pm 48\text{ hours}$ from `start_time_utc`. If the draft has geographic coordinates, it also queries for candidates within a 50km radius. Each candidate is evaluated across three weighted dimensions:

#### 1. Title Similarity ($S_{\text{title}} \in [0.0, 1.0]$)
Title strings are preprocessed: lowercase, strip punctuation, strip common conference stop-words (`conference`, `hackathon`, `meetup`, `annual`, `2026`, `v1`). We compute the trigram Jaccard similarity between string sets $A$ and $B$:
$$S_{\text{title}} = \frac{|tri(A) \cap tri(B)|}{|tri(A) \cup tri(B)|}$$
Where $tri(X)$ represents the set of all 3-character sequential slices of string $X$.

#### 2. Temporal Proximity ($S_{\text{date}} \in [0.0, 1.0]$)
Let $\Delta t = |t_{\text{draft}} - t_{\text{candidate}}|$ in absolute hours:
- If $\Delta t = 0$: $S_{\text{date}} = 1.0$
- If $0 < \Delta t \le 12\text{ hours}$: $S_{\text{date}} = 1.0 - \left(\frac{\Delta t}{24}\right)$
- If $12 < \Delta t \le 48\text{ hours}$: $S_{\text{date}} = 0.5 \times \left(1.0 - \frac{\Delta t - 12}{36}\right)$
- If $\Delta t > 48\text{ hours}$: $S_{\text{date}} = 0.0$

#### 3. Location Proximity ($S_{\text{loc}} \in [0.0, 1.0]$)
- If both events are `virtual`: $S_{\text{loc}} = 1.0$.
- If one event is `virtual` and the other is `in_person`: $S_{\text{loc}} = 0.1$ (or $0.8$ if either is `hybrid`).
- If both events are `in_person` with geocoded coordinates: Compute the Haversine distance $d$ in kilometers:
  - If $d \le 0.5\text{ km}$: $S_{\text{loc}} = 1.0$
  - If $0.5\text{ km} < d \le 10.0\text{ km}$: $S_{\text{loc}} = 1.0 - \left(\frac{d}{20}\right)$
  - If $10.0\text{ km} < d \le 50.0\text{ km}$: $S_{\text{loc}} = 0.5 - \left(\frac{d - 10}{80}\right)$
  - If $d > 50.0\text{ km}$: $S_{\text{loc}} = 0.0$
- If coordinates are unavailable: Calculate Jaro-Winkler string similarity across normalized `city + country + venue_name`.

#### Composite Confidence Score ($C$)
$$C = (0.50 \times S_{\text{title}}) + (0.30 \times S_{\text{date}}) + (0.20 \times S_{\text{loc}})$$

*Annual Conference Guardrail*: If $S_{\text{date}} < 0.20$, the composite score is clamped to $C = \min(C, 0.35)$ regardless of title match. This prevents annual recurring events with identical titles (e.g., "DEF CON") from auto-merging across different years.

#### Action Boundaries
- **$C \ge 0.88$ (Auto-Merge Action)**:
  - The incoming record is confirmed as an identical real-world event.
  - The canonical `events` table row is preserved.
  - Missing fields in the canonical record (e.g., higher-resolution banner, missing description, ticket link) are backfilled from the draft.
  - A new entry is written to `source_events` linking this source's `external_id` to the canonical `event_id`.
  - An audit log entry is recorded with action `MERGE`.
- **$0.65 \le C < 0.88$ (Manual Review Action)**:
  - A record is created in `dedup_clusters` referencing both events, along with the calculated sub-scores.
  - The incoming event is marked as `draft` (or submission marked as `pending`).
  - Item is placed in the Admin Triage Queue for side-by-side human resolution.
- **$C < 0.65$ (Distinct Event Action)**:
  - The draft is treated as a unique event.
  - A new row is inserted into `events` with status `published` (or `pending` if community submission).
  - Provenance is linked in `source_events`.

---

## 7. Admin Dashboard Specs & Moderation Matrix

### Keyboard-First Triage Inbox
The moderator inbox uses a split-pane layout designed for rapid processing:
- **Left Pane (320px fixed width)**: Dense vertical queue showing pending items. Each item displays source badge, event title, submission timestamp, and deduplication warning chip. Height per row is strictly 36px.
- **Right Pane (Flex-1)**: Full detail inspection view displaying editable title, description preview, formatted dates (local and UTC), parsed location map pin, and duplicate diff comparison (if $C \ge 0.65$).
- **Authentication**: Moderator access is protected via Supabase Auth metadata (`app_metadata.role = 'admin'`), enforced at the Next.js middleware boundary and directly at the database layer via PostgreSQL RLS.

#### Keyboard Navigation Matrix
All queue operations execute via single-key bindings with zero mouse movement required:

| Shortcut Key | Action | Behavior |
| :--- | :--- | :--- |
| `j` | Next Item | Move selection down the triage queue; updates inspection pane instantly. |
| `k` | Previous Item | Move selection up the triage queue; updates inspection pane instantly. |
| `a` | Approve / Publish | Transitions submission to `approved` / `published`; advances queue to next item. |
| `x` | Reject / Archive | Transitions submission to `rejected` / `archived`; advances queue to next item. |
| `m` | Open Merge Modal | Triggers side-by-side diff resolution screen for duplicate candidate clusters. |
| `e` | Inline Edit Mode | Shifts focus to the first editable input (Title) in the inspection pane. |
| `Esc` | Exit Edit / Close | Dismisses modal or exits inline edit mode back to queue navigation. |
| `f` | Flag for Senior Review| Tags item with `review_required` and assigns to escalation inbox. |
| `u` | Undo Last Action | Reverts the immediately preceding approval/rejection/merge via audit snapshot. |
| `?` | Keyboard Cheatsheet | Displays overlay detailing all active shortcut mappings. |

### Merge UX: Side-by-Side Field Resolution
When an incoming draft matches an existing event with confidence $0.65 \le C < 0.88$, clicking `m` or selecting "Merge" opens the side-by-side diff interface:
- **Two Columns**: Column A displays the **Existing Canonical Event**; Column B displays the **Incoming Candidate**.
- **Field Rows**: Each attribute (Title, Description, Dates, Venue, Coordinates, Website URL, Banner Image, Ticket Price) renders on a dedicated row.
- **Selection Radio**: Each row features a radio selector allowing the moderator to select whether Field A or Field B wins.
- **Diff Highlighting**: Text discrepancies are highlighted using green (additions) and red (deletions) background tints.
- **Direct Edit**: Each winning cell can be directly clicked and edited inline before finalizing.
- **Execution**: On confirmation:
  1. The selected attributes overwrite the canonical record.
  2. The candidate record is marked as `status = 'archived'`.
  3. A 301 permanent redirect is created from the candidate slug to the canonical slug in `event_slug_redirects`.
  4. The candidate source is linked in `source_events`.
  5. An atomic snapshot is written to `event_audit_log`.

### Source Health Monitoring

The admin dashboard aggregates real-time health telemetry across all scraper jobs and webhook feeds:

| Metric | Measurement Window | Normal Threshold | Degraded Alert Threshold | Failed Outage Threshold |
| :--- | :--- | :--- | :--- | :--- |
| **Error Rate** | Rolling 24-hour window | `< 5.0%` | `5.0% – 25.0%` | `> 25.0%` |
| **Execution Delay** | Time since expected cron run | `< 1.2x interval` | `1.2x – 3.0x interval` | `> 3.0x interval` |
| **Yield (Events / Run)**| Per scrape execution | `> 0` new/updated | `0` new over 3 runs | Syntax/DOM change (0 events over 7 days) |
| **Parse Exceptions** | Per execution | `0` unhandled errors | `1 – 2` malformed items | Parser crash / DOM selector unmatch |

- **Health Status Transitions**:
  - `healthy`: All metrics within normal parameters.
  - `degraded`: Yellow status pill. Scraper continues running, but warning banner appears on admin dashboard.
  - `failed`: Red status pill. Automated execution is suspended immediately; a high-priority notification is dispatched to admin webhooks (Slack/Discord).

### Audit Trail & Versioning Engine
- **Storage Strategy**: Event mutations utilize **Full-Row JSON Snapshots** stored inside `event_audit_log`. 
- **Rationale**: Full-row snapshots require zero recursive delta reconstruction when executing a revert. At EventRadar's expected scale (~50,000 edits/year), storing full JSON rows (~2KB each) consumes only ~100MB of storage annually, eliminating the complexity of JSON patch chain corruption.
- **Reversion Mechanism**:
  When an admin triggers `POST /api/v1/admin/events/:id/revert` with `audit_log_id`:
  1. An explicit row-level lock is acquired on the target event: `SELECT * FROM events WHERE id = $1 FOR UPDATE`.
  2. The snapshot JSON corresponding to `audit_log_id` is validated against the schema.
  3. The `events` row is updated directly with the snapshot attributes.
  4. A new audit record is inserted with `action = 'REVERT'`, storing the pre-reversion state as its snapshot and referencing the restored audit ID.
  5. The Redis cache key corresponding to this event is evicted.

---

## 8. Phased Development Roadmap

### Day-1 MVP Scope Cuts (Explicitly Excluded)
To ensure delivery of a hardened core by 2–4 senior generalists, the following features are explicitly cut from the Day-1 MVP:
- **No interactive visual calendar view**: Day-1 launches with the Dense List View and Visual Grid View only.
- **No dynamic browser GPS geolocation**: Geography filters operate via static city/country dropdowns and text search rather than browser coordinates.
- **No automated LLM-based web scrapers**: Ingestion is restricted to deterministic RSS/iCal feeds, verified webhook partners, and community submissions.
- **No public developer API tokens**: Public consumption occurs exclusively through the website frontend.

---

### Phase 1: Core Foundation & Manual Moderation (Weeks 1–3)
- **Goal**: Establish the Supabase PostgreSQL data store, Row-Level Security, Next.js application shell, design system tokens, and manual moderation workflow.
- **Deliverables**:
  1. Initialize Supabase project via CLI (`supabase init`), configure PostgreSQL schema with extensions (`pg_trgm`, `postgis`), tables, and RLS policies.
  2. Configure Drizzle ORM connecting to Supabase transaction pooler for typed queries and migration sync (`supabase db push`).
  3. Configure Tailwind CSS design token architecture (semantic colors, typography scale, spacing, tight radii, metadata chips).
  4. Build the Dense List View using TanStack Table v8 with virtualization for 5,000 mock events.
  5. Implement basic text search and static dropdown filters (`format`, `is_free`).
  6. Construct the Admin Triage Dashboard with keyboard shortcut bindings (`j`, `k`, `a`, `x`), Supabase Auth admin role verification, and split-pane inspection view.
  7. Deploy application shell to Vercel connected to Supabase production instance.
- **Exit Criteria**: Admin can review, edit, approve, and reject community submissions purely via keyboard at a rate of 60 items/hour; public list renders 10,000 events with 60fps scrolling; RLS successfully blocks unauthorized mutations.

---

### Phase 2: Ingestion Pipeline & Deduplication Engine (Weeks 4–6)
- **Goal**: Implement automated feed ingestion, background worker processing, and multi-signal deduplication scoring.
- **Deliverables**:
  1. Deploy Railway worker container executing BullMQ on Redis with Supabase Service Role client.
  2. Build standardized `SourceAdapter` interface and implement concrete adapters: `RssIcalAdapter` and `WebhookAdapter`.
  3. Implement the deduplication scoring engine ($S_{\text{title}}$, $S_{\text{date}}$, $S_{\text{loc}}$) with the annual conference guardrail.
  4. Construct the `dedup_clusters` table and side-by-side Admin Merge Modal (`m` shortcut) with field-level radio selection.
  5. Configure inbound signed webhook endpoint (`/api/v1/ingest/webhook/:source_slug`) with HMAC-SHA256 signature verification.
  6. Implement the `event_audit_log` system with full-row snapshots and single-click reversion.
- **Exit Criteria**: Ingestion pipeline reliably processes 20 sample RSS/iCal feeds daily; deduplication algorithm achieves >= 95% precision on test dataset of 500 duplicate pairs; zero unhandled parser crashes.

---

### Phase 3: Public Experience, Multi-View & Calendar Export (Weeks 7–9)
- **Goal**: Deliver the high-craft user experience, including zero-reload view switching, calendar export, and client caching.
- **Deliverables**:
  1. Construct the Visual Grid View with 16:9 media cards and responsive column degradation.
  2. Build the Interactive Calendar View (Month and Week) with per-day event density heat indicators.
  3. Implement URL-synced zero-reload ViewSwitcher (`?view=list|grid|calendar`) under 16ms render transition.
  4. Build the RFC 5545 `.ics` export route and direct deep-link generators for Google Calendar and Outlook Web.
  5. Implement Supabase Anonymous Auth (`signInAnonymously()`) with seamless account-linking (`linkIdentity()`) on GitHub OAuth sign-in.
  6. Implement automatic browser timezone detection via `Intl` API with side-by-side UTC toggle badge.
  7. Optimize fuzzy search using PostgreSQL trigram indexes with 150ms client debounce to guarantee <150ms perceived latency.
- **Exit Criteria**: User can seamlessly switch views and filter across 10,000 events without full page reloads; `.ics` exports pass strict RFC 5545 validation across Apple Calendar, Google Calendar, and Microsoft Outlook.

---

### Phase 4: Hardening, Observability & v1.0 Launch (Weeks 10–12)
- **Goal**: Implement edge caching, spatial queries, comprehensive source health monitoring, rate limiting, and production observability.
- **Deliverables**:
  1. Configure PostGIS spatial radius queries (`ST_DWithin`) on coordinates with radial distance slider.
  2. Implement Redis sliding-window token bucket rate limiting across public and webhook endpoints.
  3. Build the Source Health Monitoring dashboard with error rate telemetry, staleness tracking, and automated failure alerts.
  4. Instrument end-to-end tracing and error logging using Sentry and OpenTelemetry/Axiom.
  5. Configure Cloudflare/Vercel CDN edge caching with `stale-while-revalidate` and cache-tag invalidation upon event publication.
  6. Conduct comprehensive security audit, WCAG AA contrast verification across all theme tokens, and end-to-end keyboard navigation testing.
- **Exit Criteria**: P95 query response time < 35ms under 500 requests/second load test; 100% WCAG AA contrast compliance; all ingestion scrapers operate autonomously with automated health alerting.