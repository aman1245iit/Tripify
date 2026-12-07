# Proposal — Immersive 3D Experience (PromptWar demo)

> **Status:** APPROVED 2026-12-07 (all recommended options; D8 not applicable). Recorded in `docs/DECISIONS.md`.
> **Date:** 2026-12-07
> **Scope:** Planning only. No code, no packages, no changes to components.

## 0. Where the project stands (checked in the repo)

The request says the ten-document approval is "still in progress". In the repository it is finished:

- All ten docs are in `docs/` and are marked *Approved baseline*.
- `docs/DECISIONS.md` has about 50 approved decisions, all dated 2026-12-07.
- These features are built and committed (15 commits): auth, trips, invites, itinerary with a Mapbox route map, expenses, FX, receipts with OCR, Gemini suggestions, balances, analytics, export, notifications and realtime.

So this proposal is a **design revision on top of a working app**. The design rules say a revision like this needs approval: DESIGN_SYSTEM §12 and AGENTS §14.

## 1. Conflicts with approved decisions (must be resolved first)

| # | Request | Approved baseline | Recommendation |
|---|---|---|---|
| C1 | Midnight navy, warm ivory, gold or coral accents | Teal `#16A394` accent, Plus Jakarta Sans, light mode default, navy `#172B4D` primary (DESIGN §2–3, DECISIONS "Colour use") | Keep the approved tokens in the app. Allow a **dark "cinematic" surface only on the public landing and globe**, built from the existing navy and dark tokens, with ivory `#F5F1E8` as a new text/surface token there. Teal stays the accent. No gold or coral, because a second accent weakens the colour meanings used for money. |
| C2 | A Three.js globe as the main map | Mapbox is the approved map provider and is installed (`mapbox-gl` 3.36.1, `components/itinerary/route-map.tsx`) | Mapbox GL v3 already has a **globe projection** with `flyTo`, markers, line layers and atmosphere. See §2. |
| C3 | Trip stops drawn on a non-Mapbox 3D globe | Stop coordinates come from Mapbox temporary geocoding and are never stored (DECISIONS "Map provider") | Mapbox's terms may limit showing its geocoding results on non-Mapbox maps. **UNABLE TO VERIFY offline.** Check the terms before any Three.js view shows trip stops. |
| C4 | "AI-generated itinerary" | Suggestions are on demand and advisory, and **never change the itinerary** (DECISIONS "AI and OCR provider") | AI drafts a plan as a preview. The user explicitly picks "Add these stops", which goes through the existing itinerary API with a version check. This is a **new decision** (D4). |
| C5 | "Budget visualization" in the AI planner | AI must not produce authoritative money figures (AGENTS §6, §12) | Show AI cost hints labelled **"Estimate — not a record"**. Real budgets come only from planned expenses through the deterministic engine. Use HTML/CSS bars, following the Analytics decision (no chart library). |
| C6 | "Premium travel photography" | No image source has been approved | Decision D5: self-host licensed photos (for example Unsplash licence, downloaded and optimised with `next/image`). Use no runtime image API and no new key. |
| C7 | A cinematic landing page | No public page exists: `/` is the signed-in dashboard, and `proxy.ts` sends signed-out users to `/login` | Decision D6: add a public route `/welcome` (or make `/` public for signed-out visitors), and add it to `isPublic()` in `proxy.ts`. |
| C8 | GSAP and Framer Motion | No animation library approved; the project prefers no dependencies | Use neither (§2). |

## 2. Technology evaluation

Checked against `package.json` (Next 16.5.0, React 19.3.1, Tailwind 4.3.3) and the npm registry on 2026-12-07:

| Package | Latest | Fits this project? | Verdict |
|---|---|---|---|
| `three` | 0.187.0 | Yes | **Only if D1 picks R3F.** |
| `@react-three/fiber` | 9.8.2 | Peer `react >=19 <19.4`, and we have 19.3.1 | Works, but **pins React below 19.4**. A later React upgrade waits for R3F. |
| `@react-three/drei` | 10.7.9 | Peer R3F ^9, React ^19 | Use only the helpers we need (`OrbitControls`, `useTexture`); they tree-shake. |
| `gsap` | 3.15.1 | No React peer | **Skip.** Camera tweens are a lerp in `useFrame` or Mapbox `flyTo`. Page motion is CSS. |
| `framer-motion` / `motion` | 15.0.1 | React ^19 | **Skip.** CSS transitions plus the View Transitions API cover card and route transitions, and `prefers-reduced-motion` works in plain CSS. |
| Tailwind CSS | 4.3.3 installed | — | Keep. New tokens go in `globals.css` `@theme`. |

### D1 — Globe engine (main decision)

| | **A. Mapbox globe (recommended)** | B. Three.js + R3F |
|---|---|---|
| New dependencies | None | `three`, `@react-three/fiber`, `@react-three/drei` (about 180–250 KB gzip extra) |
| Accurate geography | Yes: real tiles, borders and labels | Needs a texture (NASA Blue Marble is public domain) and our own lat/lng math |
| Trip stops on globe (C3) | Allowed: same provider | Needs a terms check |
| Animated flight arcs | Great-circle `LineString` with an animated `line-dasharray` or progress | Custom `TubeGeometry` and a shader |
| Smooth camera, selection | `flyTo`, click events, keyboard | Hand-built |
| Mobile and WebGL fallback | Mapbox handles this. We add a list fallback | All ours |
| "Technically impressive" for judges | High (real Earth, smooth zoom from globe to streets) | Highest for custom look; risk of looking like a demo template |
| Effort | About 1–2 days | About 4–6 days |

**Recommendation: A.** It gives all three demo moments with no new dependency and no terms risk, and zooming from globe to street in one view is the strongest demo. Choose B only if the judges must see custom Three.js. In that case, use B **only for the landing hero globe** (static curated destinations, no trip data, so C3 does not apply) and keep Mapbox for trip routes.

## 3. Component architecture

The 3D and visual code stays separate from business logic. It reads data through props and **never calls the API itself**. Server components fetch the data, and a client island renders it.

```
app/
  (marketing)/welcome/page.tsx      server: static hero, copy, destination data (no auth)
  (app)/discover/page.tsx           server: curated destinations, "Plan a trip here"
  (app)/trips/[tripId]/itinerary/   existing — gains "Globe" mode next to Map/List
components/experience/              NEW, presentation only
  globe-stage.tsx                   client; dynamic(() => import(...), { ssr: false })
  globe-fallback.tsx                server-renderable static image + accessible list
  flight-arc.ts                     pure: great-circle points (unit-tested)
  destination-card.tsx              image, name, country, hover reveal, link
  itinerary-timeline.tsx            numbered day-wise stops; reads existing itinerary data
  plan-preview.tsx                  AI draft preview + "Add these stops" (calls existing API via props callback)
  use-can-render-3d.ts              WebGL + reduced-motion + saveData check
lib/destinations.ts                 static curated list: name, country, lat, lng, image, blurb (no geocoding)
public/images/destinations/*.avif   self-hosted, optimised
```

Rules:
- Use `globe-stage` only through `next/dynamic` with `ssr: false` and a `loading` fallback. The page shell renders and becomes usable without it.
- Hard-code curated destination coordinates (public facts; no Mapbox geocoding needed). Trip stops keep the current look-up-on-view method.
- No new API routes in Milestones 1–3. Milestone 4 extends `POST /trips/[id]/suggestions` (see D4) with the same auth, quota and zod validation.
- No database changes.

## 4. Interaction specification

### A. Globe (landing and Discover)
- On load, the globe tilts slowly. Auto-rotation stops on first pointer or keyboard input and stays off under reduced motion.
- About 12–20 curated destination markers. Hover or focus shows a label. Click or Enter flies the camera there (about 1.2 s ease, or instant under reduced motion) and opens the destination card beside the globe on desktop or as a bottom sheet on mobile.
- Controls: drag to rotate, pinch or scroll to zoom (with zoom limits), and arrow keys to move between markers. A visible "Skip globe, show list" link comes first in tab order.
- Accessible equivalent: an `<ol>` of the same destinations that is always in the DOM (DESIGN §11).

### B. Cinematic landing (`/welcome`)
- Full-bleed hero photo (LCP image, `priority`, AVIF) with a navy gradient scrim for text contrast. Large Plus Jakarta Sans display headline, one primary CTA ("Plan a trip") and one secondary ("Explore destinations").
- The globe loads **below the fold** or after first paint. The hero never waits for WebGL.
- Subtle depth: CSS `transform: translateZ` parallax on scroll, turned off under reduced motion. No particle fields and no floating 3D objects.

### C. Destination discovery
- Card grid: photo, name, country, one-line hook, and a best-season tag. On hover the image scales to 1.03 and the details slide up 8 px (150 ms). Focus-visible gets the same state.
- Clicking a card leads to the destination detail with a View Transition (shared image element). The detail shows a mini globe or map focused on the place, a short description and "Plan a trip here".

### D. Interactive itinerary
- Adds a third view mode to the existing Map/List toggle: **Globe** (Mapbox globe projection on the same `RouteMap` data path).
- Numbered stop markers match the list numbers. Legs are drawn by mode: road legs use the existing Mapbox routes, and flight legs use great-circle arcs with a one-time "draw" animation.
- Day-wise timeline (`itinerary-timeline`): stops are grouped by arrival date, so choosing a day highlights its legs on the map. It uses existing stop times only and invents no data.

### E. AI planner (the signature "discover to plan" flow)
1. Choose a destination, then "Plan a trip here".
2. The existing create-trip form opens with the destination filled in. The user sets dates and currency, then saves (existing API).
3. On the new trip, "Draft a route with AI" calls the suggestions endpoint (quota-limited, sends only places and dates).
4. The **preview** shows the drafted stops, which animate onto the globe as a dashed "draft" route. Estimate chips are labelled "Estimate".
5. The user ticks the stops they want and picks "Add selected stops". The existing itinerary API saves them with a version check, and the route goes from dashed to solid.
6. Nothing is saved without step 5. A stale version shows the existing 409 message.

## 5. Design language (within the approved baseline)

- **App screens:** no change: approved tokens, light default.
- **Cinematic surfaces** (landing, globe, discovery hero): dark `#101820` / `#172B4D`, new `ivory #F5F1E8` for display text, teal `#20B8A5` (dark-theme accent) for markers, arcs and focus rings. All text pairs must be checked against WCAG 2.2 AA.
- **Type:** Plus Jakarta Sans only, with a display weight of 700–800 and tight tracking for heroes. No second font unless approved.
- **Glass:** at most one translucent panel style (the destination card on the globe: 70% surface plus `backdrop-blur-md`), with a solid fallback when `prefers-reduced-transparency` is set.
- **Motion budget:** one hero entrance, camera flights and route drawing. Everything else uses at most 200 ms CSS transitions.

## 6. Performance strategy

| Concern | Plan |
|---|---|
| Initial render | Hero and copy are server-rendered. The globe is `next/dynamic` + `ssr:false`, mounted by an IntersectionObserver or `requestIdleCallback`. |
| Bundle | Option A adds 0 KB (Mapbox is already a dependency, loaded only where used). Option B: the R3F chunk loads only on routes that use it, checked with the Next bundle analyzer. |
| Textures/models | No GLB models are needed. (B) Earth texture is 2K KTX2/WebP for mobile and 4K for desktop at DPR ≥ 2. Use one shared geometry, instanced markers (1 draw call) and arcs in one merged geometry. |
| Frame loop | (B) `frameloop="demand"` when idle. Pause when offscreen or the tab is hidden. DPR is capped at 2. |
| Fallback | `use-can-render-3d` falls back to a static globe image plus the accessible list when there is no WebGL, `prefers-reduced-motion`, `Save-Data` or low memory (`deviceMemory < 4`). |
| Images | AVIF/WebP through `next/image` with `sizes` and a blur placeholder. Only the hero image is `priority`. |
| Targets (proposed; TESTING §6 leaves them open) | LCP < 2.5 s and CLS < 0.1 on mid-range mobile for `/welcome`. The globe is interactive within 1.5 s after the hero is visible. |

## 7. Security and architecture checks

- No new secrets. The Mapbox `pk.` token is already public and URL-restricted. The Gemini key stays server-side.
- All images and textures are self-hosted, so CSP needs no new image or connect origins. Note: CSP is **not configured yet** (SECURITY lock 11). The new pages would be a good time to add it, as a separate approved task.
- The AI draft goes through existing quota, auth and zod validation. AI output is treated as untrusted text (it is never HTML) and is never written automatically.
- Existing API contracts stay as they are. D4 adds optional response fields rather than changing current ones.

## 8. Roadmap (after approval, one milestone at a time, tested after each)

| M | Delivers | Tests and checks |
|---|---|---|
| 1 | Design tokens for cinematic surfaces, curated `lib/destinations.ts`, optimised photos, `/welcome` public route plus `proxy.ts` change | Vitest: destination data shape. Contrast check. `proxy` public-path test. Lint, typecheck, build. |
| 2 | Globe (per D1), markers, fly-to, card, fallback and accessible list | Unit: great-circle and lat/lng math. Playwright: keyboard selection, reduced-motion path, no-WebGL fallback. Lighthouse on `/welcome`. |
| 3 | Discover grid, View Transitions, "Plan a trip here" filling the create-trip form | Playwright: discover, create trip, lands on trip. |
| 4 | Globe mode in the itinerary, flight arcs, day timeline | Existing itinerary tests still pass. List and globe show the same order. |
| 5 | AI draft preview and "Add selected stops" (per D4) | API tests: quota, auth, validation. Draft saves nothing until confirmed. 409 on stale version. |
| 6 | Demo polish, bundle check, `npm audit`, secret scan | Full test run, build, `check:secrets`. |

## 9. Decisions needed from the user

| ID | Decision | Recommended |
|---|---|---|
| D1 | Globe engine: Mapbox globe vs Three.js/R3F (or R3F for the landing hero only) | Mapbox globe |
| D2 | Animation libraries | None (CSS, View Transitions, `flyTo`) |
| D3 | Cinematic palette: dark navy plus ivory on marketing and globe surfaces only, teal accent, no gold or coral | Yes |
| D4 | AI may draft stops shown as a preview, saved only by explicit "Add selected stops". Cost estimates are labelled non-authoritative | Yes |
| D5 | Photo source: self-hosted licensed images (which licence or source) | Unsplash licence, self-hosted |
| D6 | Public landing route: `/welcome`, or `/` public for signed-out visitors | `/welcome` |
| D7 | Proposed performance targets in §6 | Accept for the demo |
| D8 | (Only if R3F) accept React pinned below 19.4 until R3F supports it | — |
