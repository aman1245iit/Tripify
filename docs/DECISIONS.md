# Tripify — Approved Decisions Log

Decisions the user approved after the documentation baseline. Each closes an OPEN QUESTION or PROPOSAL in the docs. Newer entries win over older docs text.

| Date | Area | Decision | Closes |
|---|---|---|---|
| 2026-12-07 | Tooling | npm; Next.js (App Router, latest stable at scaffold: 16.5); TypeScript strict; Tailwind CSS with in-house components (no UI kit); ESLint; Prettier; Vitest. | ARCHITECTURE §5, CODE_STYLE §12, TESTING §2 |
| 2026-12-07 | Repo | Git initialised; `.env*` ignored except `.env.example`. | — |
| 2026-12-07 | Rounding | Equal-split remainder: one minor unit each to participants in stable order (sorted by user ID) until the remainder is used up. | DATABASE §8 |
| 2026-12-07 | Eligibility | Membership boundary: join time inclusive, leave time exclusive (`join <= t < leave`). | DATABASE §4, TESTING §5 |
| 2026-12-07 | Time zones | Eligibility compares UTC timestamps. | DATABASE §4, TESTING §5 |
| 2026-12-07 | Auth | Supabase Auth for Google and email/password login. | PRD §5, ARCHITECTURE §13, SECURITY §2 |
| 2026-12-07 | Environments | Development uses a hosted Supabase dev project (keys only in `.env.local`, never committed). Migrations are applied only after user approval. | ARCHITECTURE §11 |
| 2026-12-07 | FX rounding | Convert the expense total once to base currency at the locked rate, rounding half-up to the base currency's minor unit; then split the base-currency total. | DATABASE §9 |
| 2026-12-07 | Settlement | Suggested transfers: largest debtor pays largest creditor, ties by user ID (greedy; at most n-1 transfers). | PRD §10 "minimize where possible" |
| 2026-12-07 | Access | Former members (any past membership period) can read the trip, its members and membership history; writes need an active membership. | — (needed for balances owed after leaving) |
| 2026-12-07 | Invitations | Only an active Trip Admin can see invitation codes. | UX_FLOWS §5 |
| 2026-12-07 | Colour use | Teal `#16A394` only for icons, highlights, borders, focus rings and large text (contrast ~3.1:1 on white). Small text and primary buttons use navy `#172B4D`. | DESIGN_SYSTEM §3 implementation note |
| 2026-12-07 | Dev auth | Dev project has **Confirm email OFF** (Supabase's built-in mailer is unreliable). Must be ON with custom SMTP before production. Email verification policy remains OPEN. | UX_FLOWS §3 (dev only) |
| 2026-12-07 | Validation | zod (v4) for runtime validation of all untrusted input (API bodies, params). | ARCHITECTURE §5 form/validation library |
| 2026-12-07 | Trip edits | Only an active Admin edits trip details (name, places, dates, base currency). | API §4 "permitted trip metadata" |
| 2026-12-07 | Base currency | Admin may change base currency until the trip's first expense exists; locked after (enforced from Phase 5). | PRD §9 |
| 2026-12-07 | Invitations | One active reusable link/code per trip; no expiry; no approval; Admin can revoke and create a new one. | PRD §6, UX §5, DATABASE §5 |
| 2026-12-07 | Invite preview | A non-member opening an invite sees only trip name and dates, plus "Join trip". | UX §5 |
| 2026-12-07 | Last Admin | The last active Admin cannot leave (or be edited out); ownership transfer stays OPEN. | PRD §6 |
| 2026-12-07 | Leave time | Members leave "now" only; only an Admin edits past join/leave times, and each edit is audited. | UX §6 |
| 2026-12-07 | FX rate (interim) | Until a provider is chosen, the person adding a foreign-currency expense enters the rate (1 unit = X base). Locked on save; payer/Admin may correct it by an audited edit. | PRD §9, DATABASE §9 |
| 2026-12-07 | Planned expenses | Entered with full payer/participants/split, labelled Planned, excluded from balances. "Mark as actual" confirms or changes amount and split. | UX_FLOWS §10 |
| 2026-12-07 | Cancel/restore | Payer or active Admin may cancel (soft) and restore an expense; both are audited. | PRD §8 |
| 2026-12-07 | Duplicates/conflicts | Create sends a client request ID (unique per trip; a repeat returns the same expense). Edits send the expected version; mismatch returns 409. | API §16 |
| 2026-12-07 | Exact split + FX | Exact shares are entered in the original currency. The converted base total is shared out in proportion to them; leftover minor units go to the largest fractional parts, ties by user ID (equal split gives the same result as before). | DATABASE §8–9 |
| 2026-12-07 | Payer eligibility | The payer must have been a member at the expense time; an active Admin may override, recorded like participant overrides. | UX §9 |
| 2026-12-07 | Allocation table | One `expense_allocations` table holds participants and their shares (original and base currency) plus an Admin-override flag, instead of separate participants/allocations tables. | DATABASE §7 |
| 2026-12-07 | Recorded payments | A recorded payment (user-reported, not bank-verified) changes balances: net = paid − share + sent − received. Any positive amount (partial allowed); suggestions recalculate from what is still open. | PRD §10, UX §12 |
| 2026-12-07 | Who records | The payer, the receiver or an active Admin may record a payment; active members only. | PRD §10 |
| 2026-12-07 | Undo payment | The recorder or an active Admin may mark a recorded payment undone; it stays visible. Disputes remain OPEN. | DATABASE §12 |
| 2026-12-07 | Settlement table | Only recorded payments are stored (`settlement_transfers`); suggestions are always computed fresh, so no `settlements` table. | DATABASE §12 |
| 2026-12-07 | Route edits | Any active member may add, edit, remove and reorder stops and set transport; changes apply immediately (no approval). Former members view only. | PRD §7, UX §7, API §6 |
| 2026-12-07 | Map (interim) | Phase 7 builds the itinerary list view only (stops entered as place names). Map view and place search come with the provider phase; no map dependency yet. | PRD §7, DESIGN §9 |
| 2026-12-07 | Itinerary conflicts | Each itinerary change carries the trip's route version; a stale version is rejected (409) so nothing is silently overwritten. | TESTING §7, DATABASE §6 |
| 2026-12-07 | New legs | Legs whose two stops stay adjacent keep their transport mode; new legs have no mode until someone chooses one. | DATABASE §6 |
| 2026-12-07 | Closure lock | Closing (active Admin only) locks expenses, membership changes, itinerary and trip details. Recording/undoing payments stays possible. Enforced by database triggers. | PRD §10, UX §13 |
| 2026-12-07 | Reopen | An active Admin may reopen a closed trip; close and reopen are recorded (who, when). | UX §13 |
| 2026-12-07 | Export | Any current or former member can download a CSV of expenses and open a print-friendly report (browser "Save as PDF"). Generated on demand; nothing stored. No PDF library. | API §10 |
| 2026-12-07 | Analytics | Analytics tab available during and after the trip to all members: total, per person (paid vs share), by category, by day. Simple HTML/CSS bars with a text table; fixed colour per category; no chart library. | API §10, DESIGN §10 |
| 2026-12-07 | Notification channels | In-app only (Notifications page + unread badge). No email, push or SMS yet; add behind an adapter later. | PRD §11, UX §15 |
| 2026-12-07 | Notification events | Notify others (never the actor) when: an expense they are in (or paid) is added, changed, cancelled or restored; a payment to/from them is recorded or undone; someone joins or leaves; the trip is closed or reopened. Itinerary edits update live but do not notify. | UX §15 |
| 2026-12-07 | Notification preferences | None yet: everyone gets the fixed set; mark one or all as read. Revisit with email/push. | UX §15 |
| 2026-12-07 | Live updates | Open trip pages re-fetch from the server when that trip changes (Supabase Realtime signal carrying only the trip id and time). Typed form input is kept; stale saves are refused by version checks. A Live/Reconnecting status is shown. | UX §16, ARCH §3 |
| 2026-12-07 | FX provider | Frankfurter v2 (central-bank reference rates, ECB and others), free, no key; only currency codes and a date are sent. Pre-fills the rate for supported currencies; the person can still type their own; the rate is locked on save. Unsupported currency or provider down: manual entry as before. | PRD §9 |
| 2026-12-07 | AI and OCR provider | Google Gemini API, key server-side only. Receipt photos return suggested fields that the person reviews before saving; trip suggestions are on demand and never change the itinerary or money records. Send only the receipt image or trip places and dates, never names or emails. Per-user daily limits. | PRD §11, UX §11, §14, SECURITY §8 |
| 2026-12-07 | Map provider | Mapbox (map, place search, road routes) with a public token restricted to the site's URLs. Mapbox's terms forbid storing temporary search results, so only the typed place name is stored; the browser looks stops up each time the map is shown (no card needed). Stops that can't be found still show in the list. | PRD §7, DESIGN §9 |
| 2026-12-07 | Receipt storage | Supabase Storage private bucket; random names; only trip members can view; JPEG/PNG/WebP/HEIC up to 5 MB; one receipt per expense; kept with the trip. | ARCH §9, SECURITY §7 |
| 2026-12-07 | Secrets management | Private keys live only in git-ignored `.env.local` (local) and Vercel encrypted environment variables (production, "Sensitive"); never in code, database tables or `NEXT_PUBLIC_` names. Public tokens (Supabase publishable, Mapbox `pk.`) are separate and protected by RLS / URL restrictions. No Supabase service_role key is used. `scripts/check-secrets.mjs` blocks key-like strings and env files on commit (pre-commit hook) and before every build; `--history` scans all commits. Exposed keys are rotated at the provider. Audit 2026-12-07: no secrets in tracked files, 13 commits, browser bundles, pages, API responses or logs. | SECURITY §8, ARCH §9 |
| 2026-12-07 | Globe engine | The 3D globe uses Mapbox GL's globe projection (already approved and installed). No Three.js / React Three Fiber. | docs/proposals/3D_EXPERIENCE_PROPOSAL.md D1 |
| 2026-12-07 | Animation | No animation libraries (no GSAP or Framer Motion): CSS transitions, View Transitions and Mapbox `flyTo`. Everything respects reduced motion. | Proposal D2 |
| 2026-12-07 | Cinematic surfaces | Landing, globe and discovery hero use a fixed dark surface (`#101820` / navy `#172B4D`), ivory `#F5F1E8` display text and teal `#20B8A5` accents. App screens keep the approved tokens and light default. No gold or coral. | Proposal D3, DESIGN §12 |
| 2026-12-07 | AI route drafts | AI may draft stops as a preview only. They are saved only when the user picks "Add selected stops" (existing itinerary API, version-checked). AI cost hints are labelled "Estimate — not a record". | Proposal D4 |
| 2026-12-07 | Photography | Unsplash License photos, downloaded and self-hosted in `assets/destinations/` (served through `next/image`), credited in `lib/destinations.ts`. No runtime image API or key. | Proposal D5 |
| 2026-12-07 | Landing route | Public landing at `/welcome`; signed-out visitors to `/` go there instead of `/login`. | Proposal D6 |
| 2026-12-07 | Performance targets (demo) | `/welcome`: LCP < 2.5 s and CLS < 0.1 on mid-range mobile; the globe is interactive within 1.5 s after the hero is visible. Measured 2026-12-07 (Lighthouse 13.7.0, mobile simulated, local production build, 3 runs): LCP 0.9 s, CLS 0, TBT 20–50 ms; scores Performance 100, Accessibility 100, Best Practices 100, SEO 92 (`robots.txt` redirected to login; fixed in `412b653`, re-measured same day, 3 runs: LCP 0.9 s, CLS 0, TBT 20 ms, SEO 100, other scores unchanged). Globe timing not measured: it loads on scroll and Lighthouse does not scroll. | Proposal D7, TESTING §6 |
| 2026-12-07 | Security audit | 18-lock audit (SECURITY §11): all PASS after fixes. Security headers enforced in `next.config.ts`; full CSP ships as Report-Only until browser reports are clean, then enforce. RLS covered by `supabase/tests/rls.test.sql` (12 pgTAP tests, `npx supabase test db`, local Docker). Auth (dashboard): minimum password length 10 (signup form matches); sign-in rate limits on (per IP, no per-account lockout); CAPTCHA off. Accepted risk: leaked-password protection off (Supabase Pro only). | SECURITY §11–12 |
