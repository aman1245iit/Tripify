# Proposal — Five Master Themes with Time-of-Day Environments

> **Status:** APPROVED 2026-12-08 (all recommended options). Recorded in `docs/DECISIONS.md`. Built 2026-12-08; see §7.
> **Date:** 2026-12-08

## 0. What exists today (checked in the repo)

| Area | Current state | File |
|---|---|---|
| Theme choice | `light` / `dark`, light default (DESIGN §2) | `components/settings/theme-choice.tsx` |
| Storage, signed out | Plain cookie `theme=…` (1 year), applied to `<html data-theme>` by an inline script **before first paint**. Sign-out does not clear it, so it already survives logout and browser restarts. | `lib/html-prefs.ts`, `app/layout.tsx` |
| Storage, signed in | `public.users.theme` (enum `theme_preference` = `light`,`dark`), saved via `PATCH /api/v1/profile`; `ThemeSync` makes the profile win over the cookie on a new device. | migration `20261207000000_…`, `app/(app)/layout.tsx`, `components/theme-sync.tsx` |
| Tokens | CSS variables in `app/globals.css` (`:root` + `[data-theme="dark"]`), mapped to Tailwind via `@theme inline`. Components already use tokens, not hard-coded colours. | `app/globals.css` |
| Cinematic surfaces | `/welcome`, login and signup: fixed night surface over the hero photo, ivory text, teal glow. They ignore the light/dark choice on purpose. | `app/(auth)/layout.tsx`, `app/(marketing)/welcome` |
| Font | Plus Jakarta Sans only, via `next/font/google`. | `app/layout.tsx` |
| Photos | 14 Unsplash photos in `assets/destinations/` (4.2 MB), served with `next/image` (DECISIONS "Photography"). | `lib/destinations.ts` |
| Aurora photo | **Missing.** No `aurora-main.jpg` anywhere in the repo. | — |

The foundation is good: one global token layer, a pre-paint script (so no flash), and a preference that is already stored in both a cookie and the profile. The theme system should **extend these**, not replace them.

## 1. Conflicts with approved decisions

| # | Request | Approved baseline | Recommendation |
|---|---|---|---|
| C1 | Time of day changes colours on every screen (night = dark, daylight = light) | Light default, **user-selectable** dark mode (DESIGN §2, AGENTS §3) | Keep light/dark as the user's choice and add a third option, **"Match time of day"** (sunrise/daylight → light, sunset/night → dark). Make it the default only if you approve that. |
| C2 | Coral, copper, amber, gold, terracotta, burgundy palettes | Teal `#16A394` is the only accent; **no gold or coral** (DECISIONS "Cinematic surfaces", D3) because a second accent weakens money colours | Each theme gets its **own photo set and a tinted atmosphere** (gradient/scrim, background and border tints). Success / warning / danger / info **never change**, so paid/owed colours mean the same thing in every theme. A per-theme accent is allowed only if it passes 3:1 against its surfaces; primary buttons stay navy/ivory. |
| C3 | Inter as the body font | Plus Jakarta Sans only; "no second font unless approved" | Keep Jakarta for everything and adopt the requested **clamp() type scale** (it fits DESIGN §4, whose scale is marked PROPOSAL). Adding Inter costs one more font download for little visible gain. |
| C4 | Photographic backgrounds across the whole app | "Clarity before decoration", fintech precision, WCAG 2.2 AA (DESIGN §1, §11) | Full-bleed photos on **cinematic surfaces only**: `/welcome`, login, signup, the info pages' header and a **dashboard hero band**. Expense, balance and form screens use plain tinted surfaces for legibility. |
| C5 | Assets in `public/images/themes/…`, mostly `.webp` | Photos live in `assets/` and go through `next/image` (DECISIONS "Photography") | Use `assets/themes/<theme>/<period>.jpg`. Static imports give automatic WebP/AVIF, responsive sizes and blur placeholders. |
| C6 | `localStorage` for the signed-out default | Cookie + pre-paint script already exists | Keep the cookie. `localStorage` can't be read before paint without the same script, and a server can't read it at all. Only visual values are stored, and they are validated against an allow-list. |
| C7 | "Active theme" and "Default theme" as two settings | One preference today | Use **one** preference: the theme you pick is your theme everywhere, including on the login page after you sign out. A separate "active vs default" adds a second setting and a second sync path but does nothing visible for one user on one device. (The spec says the split is optional.) |
| C8 | New `theme` values in the profile | `users.theme` is an enum `light`/`dark` | One reviewed migration: add `users.world` (enum of the 5 ids, default `mountain`) and add `auto` to `theme_preference`. **No new table.** It needs approval before applying (DECISIONS "Environments"). |
| C9 | Pages to theme: Budget Planner, Travel Calendar, Saved Destinations, AI Assistant, forgot/reset password, verification | These pages **do not exist** | Out of scope. The theme lives in the root layout, so any future page gets it automatically. |
| C10 | Aurora must use the user's own photograph | — | **Blocked until you provide it.** I will not substitute another image. |

## 2. Design

**Two attributes on `<html>`, both set by the existing pre-paint script:**

- `data-world` = `mountain | tropical | mediterranean | cultural | aurora` (from the cookie; default `mountain`).
- `data-period` = `sunrise | daylight | sunset | night`, computed from `new Date().getHours()` (the browser's local time, so timezone and DST are handled by the OS).

All theme data lives in one file, **`lib/themes.ts`**: id, name, description, 4 photos and credits per theme, period hour ranges. The colour tokens live in `globals.css` as `[data-world][data-period]` blocks that override the existing variables. Components keep using `bg-surface`, `text-text`, and so on, so **no component changes colour logic**.

**Changing period without reload:** one small client component sets a timer for the next boundary (05:00, 08:00, 16:00, 19:00) and re-checks on `visibilitychange`, which covers sleep, timezone changes and DST. It updates `data-period`, and CSS transitions crossfade the backgrounds (instant under reduced motion). There is no rendering loop.

**Images:** the background component renders only the current period's photo (`next/image`, `priority` only on cinematic surfaces). The other three periods load lazily as small thumbnails in Settings only.

**Hydration:** the server always renders the same HTML. Theme and period are attributes set before paint, the same way `data-theme` works today, so there is no hydration mismatch and no flash.

**Sign-in / sign-out:** unchanged mechanics. The cookie keeps the theme through sign-out, so login shows it straight away. After sign-in, `ThemeSync` (extended to `world`) applies the profile value if it differs (new device).

**Settings:** five preview cards (photo, name, one line, four small period thumbnails, "Use this theme", current marker). They form a radio group, so keyboard and screen readers work. Selecting a theme applies it instantly and saves to the profile, rolling back on error, exactly as `ThemeChoice` does now.

**Typography:** apply the requested clamp() scale as `@theme` font-size tokens (`text-h1` … `text-small`) and use them on page and section titles, not on every element. Headings get line-height 1.1–1.25 and slight negative tracking; paragraphs get `max-w-[65ch]`; money keeps `tabular-nums`.

**Dev test mode:** in development only, `?world=…&period=…` overrides both attributes. A Playwright test loops over all 20 combinations, screenshots login and dashboard, and runs axe contrast checks.

## 3. Assets needed

| Theme | sunrise | daylight | sunset | night |
|---|---|---|---|---|
| Mountain Escape | needed | needed | needed | needed |
| Tropical Paradise | needed | needed | needed | needed |
| Mediterranean Elegance | needed | needed | needed | needed |
| Cultural Journey | needed | needed | needed | needed |
| Aurora Wilderness | needed | needed | needed | **user's photo** |

The 19 photos would come from Unsplash (licence already approved), downloaded and credited in `lib/themes.ts`, about 300 KB each after resizing to 2400 px. Some existing photos may fit (`queenstown`, `banff`, `bali`, `positano`, `santorini`, `kyoto`, `iceland`). Until a photo exists, its slot uses that theme's own gradient, never another theme's photo, and a dev warning lists the gaps.

## 4. Milestones (after approval)

1. `lib/themes.ts`, CSS tokens for the 20 combinations, pre-paint script with `data-world` and `data-period`, period timer. Unit tests for the hour → period function (boundaries 04:59, 05:00, 07:59, 08:00, 15:59, 16:00, 18:59, 19:00).
2. Migration (`users.world`, `auto` theme), zod validation, profile API, `ThemeSync`. RLS test that a user cannot set another user's theme.
3. Settings theme cards.
4. Cinematic surfaces (welcome, auth, info header, dashboard band) use the theme background.
5. Type scale.
6. Assets plus the Aurora photo.
7. Playwright: the 8 scenarios in the spec (scenario 6 cross-device = sign in in a second browser context), 20-combination contrast sweep, then Lighthouse re-check against the D7 targets.

## 5. Risks

- **Contrast:** 20 photo × scrim combinations. Each needs an automated axe check, and text over photos stays on a night or ivory scrim.
- **Weight:** about 6 MB of new photos in the repo; only one is loaded per page.
- **Brand drift:** five palettes could make the app feel like five products. Fixed money colours, one font and a navy/ivory primary keep it one product.

## 6. Decisions needed from the user

| ID | Decision | Recommended |
|---|---|---|
| T1 | Time of day affects colours: add "Match time of day" next to Light/Dark (C1). Which is the default for new visitors? | Add it; keep **Light** as default |
| T2 | Theme palettes: photos and tinted atmosphere per theme; money/status colours fixed; extra accents only if they pass contrast (C2) | Yes |
| T3 | Font: keep Plus Jakarta Sans only, with the new clamp() scale (C3) | Jakarta only |
| T4 | Where photos appear: cinematic surfaces and a dashboard hero band only (C4) | Yes |
| T5 | One theme preference instead of separate Active and Default (C7) | One |
| T6 | Migration: `users.world` enum + `auto` theme value; no new table (C8) | Approve |
| T7 | Photo source: Unsplash, self-hosted in `assets/themes/` (C5) | Yes |
| T8 | Default theme for first-time visitors | Mountain Escape |
| T9 | Aurora night photo: please add it to `assets/themes/aurora/night.jpg` (or give its path) and confirm you hold the rights | — |

## 7. Implementation status (2026-12-08)

Built: milestones 1–5 and 7. Milestone 6 (photos) is partial.

**Photos.** (Superseded 2026-12-08: Tropical daylight now uses the Bali photo, and every slot without a photo borrows its own theme's nearest photo, re-lit; see DECISIONS "Theme photo fallback".) 7 of the 20 slots use already-approved Unsplash photos that match the theme and time of day: Mountain daylight (Lake Louise) and sunset (pink dusk ridge), Mediterranean daylight (Positano) and sunset (Oia), Cultural daylight (Fushimi Inari), Aurora sunset (Vestrahorn twilight). The other 13 show their own sky gradient:

- Mountain: sunrise, night
- Tropical: all four
- Mediterranean: sunrise, night
- Cultural: sunrise, sunset, night
- Aurora: sunrise, daylight, **night (waiting for the user's photograph)**

To add one: put it at `assets/themes/<theme>/<period>.jpg` (about 2400 px wide), import it in `lib/themes.ts` and set `photo` with alt text and credit.

**Not done:** the Lighthouse re-check of the D7 targets. The `/welcome` hero photo is now lazy-loaded (only the matching slot downloads), so LCP should be re-measured.
