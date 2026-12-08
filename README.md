# Tripify

[![CI](https://github.com/aman1245iit/Tripify/actions/workflows/ci.yml/badge.svg)](https://github.com/aman1245iit/Tripify/actions/workflows/ci.yml)

**Plan a group trip together and split its costs fairly — with an AI travel assistant that knows your route, your group and your spending.**

**Live:** https://tripify-fin-nexis.vercel.app

**Try it without signing up:** open the live site and press **Try the demo**. You get your own
ready-made group trip (mid-trip, with a late joiner, an early leaver, multi-currency expenses and
a recorded payment) that nobody else can see or change.

---

## The problem

Group trips break down in two places: planning (who goes where, how, and when) and money (who
paid, who owes, and what happens when someone joins late or leaves early). Spreadsheets and
chat threads lose track of both. Tripify keeps the route, the people and the money in one
shared place, updated live for everyone.

## What it does

| Area                    | Features                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Trips and people**    | Create a trip, share one invite link, join and leave. Members who join late or leave early are tracked with exact membership times.                                                                                |
| **Itinerary**           | Add, edit, reorder and insert stops; choose transport per leg (car, bus, train, flight, bike, walk). Map and 3D globe views with road routes and flight arcs, a day-by-day highlight, and an accessible list view. |
| **Expenses**            | Equal or exact splits, planned vs paid, multi-currency with a locked exchange rate (reference rates pre-filled), receipt photos, cancel and restore with full history.                                             |
| **Fair by default**     | Someone who joins on Day 4 isn't charged for Day 2's dinner: participants default to who was on the trip at that moment. An Admin can override, and the override is recorded.                                      |
| **Settle up**           | Running balances (paid vs share), suggested transfers using the fewest possible payments (exact search, not a heuristic), and recorded payments with undo.                                                         |
| **AI travel assistant** | See below.                                                                                                                                                                                                         |
| **Insights**            | Analytics (total, per person, by category, by day), CSV export, printable report.                                                                                                                                  |
| **Together, live**      | Changes appear for every member instantly; two people editing the same thing never silently overwrite each other (version checks → "someone else changed this"). In-app notifications.                             |
| **Feel**                | Five travel themes that follow your local time of day, light/dark/automatic mode, collapsible sidebar on desktop, bottom navigation on mobile.                                                                     |

## The AI assistant

Built on Google Gemini, behind a server-side adapter (`server/gemini.ts`).

- **Travel ideas and a draft route.** On request, it suggests what to see, timing and transport
  tips, and up to five new stops. The draft appears as a dashed line on the map; nothing is saved
  until you tick stops and add them.
- **Follow-up questions.** Ask "Cheaper places to stay in Jaipur?" and keep going — it remembers
  the last three questions and doesn't repeat ideas already shown.
- **Receipt scanning.** Photograph a bill; it fills in title, amount, currency, date and category
  for you to check before saving.

**How it decides — the context it uses:**

| Context                                                              | Example of what changes                                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Route, stops in order, transport per leg, legs with no transport yet | Spots rushed legs, suggests stops on the way, skips places already planned                    |
| Group size (people on the trip now)                                  | Stays and transport that fit 2 people vs 8                                                    |
| Trip phase from _your_ local date                                    | Before: what to book. During ("day 3 of 8"): only what's still ahead. After: what to remember |
| Spending totals by category, per-traveller average, planned spend    | "Stay is most of your budget — here's how to save there"                                      |
| Your role and trip state                                             | Only current members can ask; only an open trip accepts new stops                             |

**Guardrails.** No names, emails or per-person amounts are ever sent — only places, dates, a
head count and totals. AI output is validated against a strict schema and anything malformed is
dropped. Prices are labelled _"Estimate — not a record"_. **Money is never calculated by AI**:
splits, conversions, balances and settlements are deterministic integer arithmetic. Daily limits
(10 idea requests, 20 receipt scans per person), checked after input validation so bad requests
cost nothing; a second model is tried when the first is busy.

## Built with

Next.js 16 (App Router, Partial Prerendering) · React 19 · TypeScript (strict) · Tailwind CSS 4 ·
Supabase (Postgres, Auth, Realtime, Storage) · zod · Mapbox GL · Google Gemini ·
Frankfurter (ECB reference rates) · Vercel · Vitest · Playwright · axe-core · pgTAP · GitHub Actions

## How it's built

```text
Browser ──> Next.js route handlers (/api/v1)
              1. verify session (never trust a client user id)
              2. validate input (zod)
              3. recompute money on the server (lib/finance)
              4. call one Postgres function: permission check + transaction + audit row
Postgres  ──> Row-Level Security on every table (second line of defence)
          ──> Realtime signal (trip id only) ──> open pages re-fetch from the server
Providers ──> adapters: server/gemini.ts · server/fx.ts · lib/mapbox.ts
```

- **Money** is integer minor units (paise, cents) end to end; every split reconciles exactly to
  the total, rounding is deterministic and documented, and the exchange rate is locked on save.
- **Security**: authorization in both the API and the database, security-definer functions with
  an empty `search_path`, CSP/HSTS/frame protections, private receipt storage with magic-byte type
  checks, open-redirect protection, CSV formula-injection protection, and a secret scanner on
  every commit, build and CI run (`scripts/check-secrets.mjs`).
- **Accessibility**: WCAG 2.2 AA, checked automatically by axe-core on 22 pages; keyboard and
  screen-reader support, reduced motion, and a list alternative for every map.

## Quality

| Check                                                                                         | Where | What it covers                                                                                                  |
| --------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------- |
| 274 unit tests, coverage gate (≥ 90% lines; currently ~99%, money engine 100%)                | CI    | Money, splits, eligibility, settlement, validation, every protected API endpoint, AI handling, security headers |
| 48 database tests (pgTAP)                                                                     | CI    | Row-Level Security between trips, full expense/membership scenarios, AI quotas                                  |
| 30 browser tests (Playwright)                                                                 | Local | Full journeys, late joiner / early leaver, two people editing at once, themes, globe, and the WCAG 2.2 AA scan  |
| Lint, strict type check, Prettier, production build, `npm audit`, secret scan of full history | CI    | Every push and pull request                                                                                     |

Performance targets and measurements are recorded in [`docs/DECISIONS.md`](docs/DECISIONS.md)
("Performance targets (demo)").

## Run it locally

Requires Node.js 24 and, for the database, Docker.

```bash
npm install
cp .env.example .env.local     # fill in the values; each one is explained in the file
npx supabase start             # local Postgres + Auth + Storage, migrations applied
npm run dev                    # http://localhost:3000
```

Only the two `NEXT_PUBLIC_SUPABASE_*` values are required. Without a Mapbox token the itinerary
shows the list view; without a Gemini key the AI features are hidden.

| Command                                                       | What it does                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm test` / `npm run test:coverage`                          | Unit tests / with the coverage gate                                    |
| `npm run test:db`                                             | Database tests (needs `npx supabase start`)                            |
| `npm run test:e2e`                                            | Browser tests including the accessibility scan (needs the local stack) |
| `npm run lint` · `npm run typecheck` · `npm run format:check` | Static checks                                                          |
| `npm run build`                                               | Production build (runs the secret scan first)                          |

## Project map

```text
app/            pages and /api/v1 route handlers
components/     UI (in-house components, Lucide icons)
lib/            pure logic: finance engine, validation, AI context, Mapbox adapter
server/         server-only data access and the Gemini and exchange-rate adapters
supabase/       migrations (10) and pgTAP tests
tests/          unit (Vitest) and e2e (Playwright) tests
docs/           product, design, architecture, API, database, security and testing specs,
                plus DECISIONS.md — every product and technical decision, dated
```
