# Tripify — Software Architecture

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.2  
> **Provenance:** Reconstructed from approved decisions and retained summaries; not a verbatim recovery. Candidate providers and implementation details remain proposals unless explicitly stated as approved.

## 1. Approved architecture decisions

| Area | Approved decision |
|---|---|
| Frontend | Next.js |
| Backend | Next.js API Routes / Server Modules |
| Database | Supabase PostgreSQL |
| Realtime | Supabase Realtime |
| Hosting | Vercel with managed Supabase database |
| Architecture style | Modular Monolith |
| UI icon library | Lucide |

The project should begin as a modular monolith with clear domain boundaries, not as distributed microservices.

## 2. High-level system

```text
Browser / Mobile Web
        |
        v
Next.js UI (Server + Client Components)
        |
        v
Next.js Route Handlers / Server Modules
        |
        +--> Authentication and Authorization
        +--> Trip and Membership Module
        +--> Itinerary Module
        +--> Expense Module
        +--> Deterministic Financial Engine
        +--> Settlement and Analytics Module
        +--> Integration Adapters (Maps, OCR, AI, FX, Notifications)
        |
        v
Supabase PostgreSQL + RLS
        |
        +--> Supabase Realtime (change notifications/signals)
        +--> Supabase Storage (candidate for private receipt files)
```

This diagram describes logical boundaries, not a finalized deployment topology for every external integration.

## 3. Architectural principles

- Keep domain logic independent from UI components.
- Keep sensitive operations on the server.
- Enforce authorization in server code and database policies.
- Use transactions for financial writes and related audit records.
- Financial calculations are deterministic and use exact arithmetic.
- External providers are accessed through adapters.
- Realtime events notify clients; clients re-fetch authoritative state.
- Keep the codebase understandable and testable.
- Prefer incremental implementation and documented migrations.

## 4. Suggested modular boundaries

The following is a **PROPOSED** logical decomposition:
- Identity and user profile.
- Trips.
- Membership and invitations.
- Itinerary and route.
- Expenses and receipts.
- Currency conversion.
- Financial ledger/allocation engine.
- Balances and settlement.
- Analytics and exports.
- Notifications.
- AI travel assistance.
- External provider adapters.

Do not split these into separate deployable services without an approved reason.

## 5. Frontend

Next.js is approved. Use server components by default where appropriate and client components for interactive state, maps, forms, and realtime subscriptions. Keep business rules out of presentational components.

**OPEN QUESTION:** Exact Next.js version, routing conventions, state management library, form library, and UI component library.

## 6. Backend

Next.js API Routes/Route Handlers and server modules are approved. Use a layered flow:

```text
Request
  -> Authentication
  -> Authorization / trip membership policy
  -> Input validation
  -> Domain service
  -> Repository / database transaction
  -> Audit record
  -> Response
```

Do not let a client-supplied user ID, trip ID, role, amount, or eligibility flag override server-verified facts.

## 7. Database and data access

Supabase PostgreSQL is approved. RLS and backend authorization are both required. Keep service-role credentials server-side only. Use scoped queries and transactions. See `DATABASE.md` and `SECURITY.md`.

**OPEN QUESTION:** Whether to use Supabase client directly, an ORM, or a query builder; exact repository implementation is not locked.

## 8. Realtime

Supabase Realtime is approved. Treat realtime payloads as invalidation/notification signals, not as a trusted financial ledger. After receiving an event, fetch the current authorized state from the backend. Verify access to each channel and record.

## 9. Integrations

Use provider adapters for:
- Maps and route information.
- Receipt OCR.
- AI travel suggestions.
- Exchange rates.
- Notifications.
- File storage.

Supabase Storage is a candidate for private receipt storage, not a locked final decision. Specific vendors and service tiers remain open.

## 10. Financial engine boundary

The financial engine must:
- Use exact decimal or integer-minor-unit arithmetic.
- Reconcile every allocation to the expense total.
- Apply membership eligibility deterministically.
- Preserve original amount/currency and locked conversion rate.
- Produce reproducible balances and settlement suggestions.
- Be independent of AI services.

AI must never calculate or overwrite authoritative allocations, balances, exchange conversions, or settlement results.

## 11. Environments and deployment

Vercel and Supabase are the approved hosting direction. Use separate development, preview/staging, and production environments. Keep secrets and database projects separated. Production migrations must be reviewed and applied through a controlled process.

**OPEN QUESTION:** CI provider, preview database strategy, backup/recovery objectives, region, and deployment approval policy.

## 12. Observability and reliability

Proposed baseline:
- Structured server logs with request/correlation IDs.
- Redact credentials, tokens, receipt contents, and sensitive personal data.
- Monitor API failures, database errors, and integration failures.
- Make financial operations idempotent where appropriate.
- Use transaction boundaries for multi-record financial writes.
- Document backup and recovery procedures before production launch.

Exact monitoring provider and service-level objectives are open.

## 13. Architecture decision register

Not finalized:
- Auth provider/session details (Supabase Auth is a candidate only).
- ORM/query layer.
- File storage provider (Supabase Storage candidate).
- Maps, OCR, AI, FX, and notification providers.
- Background job/queue solution.
- State management and UI library.
- CI/CD provider and production release gates.
- Performance and recovery targets.

An agent must present options and request approval rather than silently lock these choices.
