# Tripify — Design System

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.2  
> **Provenance:** Reconstructed from the approved design decisions and retained summary; not a verbatim recovery of the original WritingBlock. Values described as candidates or proposals remain subject to confirmation.

## 1. Design direction

**Visual concept:** Premium Travel SaaS × Modern Fintech.

Tripify should feel professional, calm, trustworthy, modern, and efficient. Avoid childish styling, excessive gradients, decorative clutter, and overly playful illustrations. The interface should make itinerary planning approachable while presenting financial data with the precision and clarity expected from a fintech product.

Principles:
- Clarity before decoration.
- Strong hierarchy and predictable navigation.
- Consistent spacing and component behavior.
- Financial figures are legible, aligned, and unambiguous.
- Use color semantically; never rely on color alone.
- Responsive layouts must feel intentionally designed, not merely compressed.

## 2. Approved design decisions

- Primary accent: teal `#16A394`.
- Typeface: Plus Jakarta Sans.
- Light and dark themes.
- Light mode is the default.
- Users can select their theme.
- Desktop navigation: persistent, collapsible sidebar.
- Mobile navigation: bottom navigation.
- Icon library: Lucide.
- Accessibility target: WCAG 2.2 AA.

## 3. Proposed color tokens

These values are the approved baseline/candidate palette retained from the design review. Preserve them unless a user-approved design revision is made.

### Light theme

| Token | Value | Use |
|---|---|---|
| `color-primary` | `#172B4D` | Primary navy, major headings and strong actions |
| `color-primary-hover` | `#243F68` | Hover/active navy |
| `color-accent` | `#16A394` | Primary teal accent |
| `color-background` | `#F7F8FA` | App background |
| `color-surface` | `#FFFFFF` | Cards and panels |
| `color-border` | `#E6E9EF` | Dividers and outlines |
| `color-text` | `#182230` | Main text |
| `color-text-secondary` | `#667085` | Secondary text |
| `color-success` | `#15976B` | Positive status |
| `color-warning` | `#D99527` | Warning status |
| `color-danger` | `#D94A4A` | Destructive/error status |
| `color-info` | `#3978C6` | Informational status |

### Dark theme candidates

| Token | Value |
|---|---|
| `color-background` | `#101820` |
| `color-surface` | `#192530` |
| `color-surface-elevated` | `#202D38` |
| `color-border` | `#344451` |
| `color-text` | `#F3F6F8` |
| `color-text-secondary` | `#B0BEC8` |
| `color-accent` | `#20B8A5` |

**Implementation note:** Verify contrast for every foreground/background pairing, including disabled, hover, focus, chart, and status states. Adjust tokens only as necessary to meet WCAG 2.2 AA while preserving the approved visual direction.

## 4. Typography

Font family: **Plus Jakarta Sans**, with a robust sans-serif fallback.

Use a consistent type scale. The original numeric scale is not recoverable in the retained summary; therefore the following is a **PROPOSAL** to implement consistently, not a locked exact scale:
- Display: 32–40 px
- Page title: 26–32 px
- Section title: 20–24 px
- Card title: 16–18 px
- Body: 14–16 px
- Supporting/caption: 12–13 px
- Financial primary values: 24–32 px depending on context

Use clear weight contrast rather than many font sizes. Tabular numerals should be used for amounts, balances, dates, and other aligned numeric data.

## 5. Spacing, shape, and elevation

Use a consistent spacing scale and avoid arbitrary one-off values. The exact original scale is not recoverable; a 4-point base scale is a **PROPOSAL**.

- Prefer restrained corner radii.
- Use subtle borders and restrained shadows.
- Cards should be visually distinct without heavy outlines.
- Avoid excessive pill-shaped surfaces except for compact tags/status chips.
- Maintain generous whitespace around major sections.

## 6. Navigation and responsive behavior

### Desktop
- Persistent collapsible sidebar.
- Primary destinations: Dashboard, My Trips, Notifications, Profile/Settings.
- Within a trip: Overview, Itinerary, Expenses, Balances, Analytics, Members, Settings.
- Keep the active location clearly indicated.
- Collapsed mode must retain accessible labels/tooltips.

### Mobile
- Bottom navigation for primary app destinations.
- Trip-specific navigation should remain easy to discover and should not overflow horizontally.
- Forms should use mobile-friendly controls and full-width actions where appropriate.
- Tables should transform into readable cards or horizontally scroll only when necessary.

## 7. Components

Establish consistent variants and states for:
- Buttons: primary, secondary, tertiary/ghost, destructive.
- Inputs: text, number/currency, date/time, select, textarea, search.
- Cards and summary panels.
- Dialogs, drawers, popovers, and confirmation prompts.
- Tabs and segmented controls.
- Badges/status indicators.
- Toasts and inline validation.
- Empty states, loading states, skeletons, and error states.
- Tables and data lists.
- Charts and legends.
- Route stop cards and segment controls.
- Expense cards and allocation breakdowns.
- Member avatars and role indicators.

All interactive components need visible hover, focus-visible, pressed, disabled, loading, and error states as applicable.

## 8. Financial UI

- Always show currency code/symbol clearly where ambiguity is possible.
- Align numeric amounts consistently.
- Distinguish paid, owed/consumed, and net balance.
- Avoid using red/green alone to communicate debt/credit; pair with labels and signs.
- Show allocation participants and each person's exact share.
- Make rounding adjustments explainable.
- Display original amount/currency and converted base-currency amount where relevant.
- Planned expenses must be visually distinct from actual expenses.
- Never imply an AI-generated number is authoritative.

## 9. Itinerary and map UI

- Provide both map and itinerary/list modes.
- Show ordered stops and connecting segments.
- Make segment transport mode explicit.
- Support inserting a stop between existing stops.
- Display arrival/departure, duration, and notes when available.
- Ensure map information has an equivalent accessible list representation.

## 10. Charts and analytics

Use charts that communicate:
- Total trip cost.
- Per-person spend.
- Category distribution.
- Day-wise spend trend.
- Paid versus consumed.

Charts require labels, legends, accessible text summaries, and sensible empty states. Category color mapping must remain consistent.

**OPEN QUESTION:** Exact chart category palette and logo/mascot direction were not locked in the retained summary.

## 11. Accessibility

Target WCAG 2.2 AA:
- Keyboard navigation for all interactive controls.
- Visible focus indicators.
- Semantic headings and landmarks.
- Proper labels and error associations.
- Adequate contrast.
- Screen-reader names for icon-only controls.
- Do not use color as the sole signal.
- Respect reduced-motion preferences.
- Accessible map alternative and chart summaries.

## 12. Design governance

Treat this document as the design baseline. Do not introduce a new design language or replace the approved font, accent, theme defaults, navigation model, or icon library without approval. Record proposed improvements separately before changing the baseline.
