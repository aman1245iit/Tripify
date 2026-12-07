# Tripify — Code Style and Engineering Conventions

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.1  
> **Provenance:** Reconstructed from the approved code-style document summary; not a verbatim recovery. Tooling choices explicitly described as proposals are not final locks.

## 1. Approved technical baseline

- Next.js frontend and backend.
- TypeScript.
- Supabase PostgreSQL.
- Supabase Realtime.
- Vercel hosting.
- Modular Monolith architecture.
- Lucide icons.
- Tripify Design System in `DESIGN_SYSTEM.md`.

## 2. Proposed project organization

The following feature-oriented layout is a proposal from the approved design and should be reviewed against the actual repository before creating or moving files:

```text
app/                 Next.js routes, layouts, route handlers
components/          Shared UI components
features/            Domain-oriented feature modules
  trips/
  memberships/
  itinerary/
  expenses/
  balances/
  analytics/
  notifications/
lib/                 Shared utilities and configuration
server/              Server-only services, policies, repositories
types/               Shared TypeScript types
config/              Application configuration
styles/              Global styles and design tokens
tests/               Unit, integration, and end-to-end tests
supabase/
  migrations/        Reviewed database migrations
docs/                Project documentation
```

Do not restructure an existing repository blindly. Inspect it first and propose a migration plan before large moves.

## 3. TypeScript

- Enable strict TypeScript settings.
- Avoid `any`; use explicit types, generics, and `unknown` with narrowing.
- Model domain states with clear types.
- Validate untrusted runtime data; TypeScript types alone do not validate HTTP input.
- Avoid non-null assertions unless justified and documented.
- Keep financial amounts and currencies explicit in types.

## 4. Naming conventions

Proposed conventions:
- Components and types: `PascalCase`.
- Variables and functions: `camelCase`.
- Constants: `UPPER_SNAKE_CASE` only for true constants.
- Files: follow the established Next.js and repository convention consistently.
- Domain names should be explicit (`tripMembership`, `expenseAllocation`) rather than ambiguous abbreviations.

## 5. React and Next.js

- Prefer Server Components when interactivity is not required.
- Use Client Components only for interactive state, browser APIs, maps, and realtime subscriptions.
- Keep secrets and privileged database access in server-only modules.
- Keep UI components focused on presentation and interaction.
- Avoid putting business rules in JSX.
- Handle loading, error, and empty states explicitly.

## 6. Layered backend structure

Use a clear request pipeline:

```text
Route Handler
  -> Authentication
  -> Authorization policy
  -> Runtime validation
  -> Domain service
  -> Repository / transaction
  -> Audit logging
  -> Response
```

- Route handlers should remain thin.
- Domain services own business rules.
- Repositories own data access.
- Policies centralize permission checks.
- Integration adapters isolate third-party services.
- Never trust a client-supplied role or user identity.

## 7. Database access

- Access privileged database operations server-side.
- Use parameterized queries or safe query builders.
- Scope every query to the authorized trip/user.
- Enforce RLS and server authorization.
- Use transactions for multi-record financial writes.
- Migrations must be reviewed and version-controlled.
- Never mutate production schema manually without a reviewed migration plan.

## 8. Mandatory financial-engine conventions

- Financial calculations are deterministic code, never LLM-generated.
- Use integer minor units or exact decimal arithmetic; no floating-point authority.
- Make currency precision explicit.
- Every allocation set must sum exactly to the expense total.
- Rounding must be deterministic and reproducible.
- Preserve original amount/currency and the applied locked conversion rate.
- Apply membership-time eligibility consistently.
- Planned expenses do not affect balances until actual.
- Settlement results must conserve the total net balance.
- Keep the financial engine isolated and extensively tested.

## 9. API and error handling

- Use `/api/v1` as the API prefix.
- Validate every request at runtime.
- Return safe, consistent errors.
- Do not expose stack traces, SQL errors, tokens, or secrets.
- Use idempotency protection for retryable financial operations where appropriate.
- Authorize every protected endpoint server-side.

## 10. External integrations

Use adapters for maps, OCR, AI, exchange rates, notifications, and storage. Provider selection remains open unless separately approved. Keep credentials server-side. Treat OCR and AI output as untrusted.

## 11. UI implementation

- Follow the design tokens and responsive rules in `DESIGN_SYSTEM.md`.
- Use Lucide icons.
- Preserve accessible labels, keyboard behavior, and focus states.
- Use shared components for repeated patterns.
- Financial data must be clearly labeled and formatted with currency context.

## 12. Git and change management

Proposed baseline:
- Use focused commits with descriptive messages.
- Avoid committing secrets, build artifacts, local databases, or generated files unless intentionally required.
- Review diffs before committing.
- Do not force-push, rewrite history, or delete user work without explicit approval.
- Do not change approved docs silently; update docs through review.

**OPEN QUESTION:** Branch naming, exact commit convention, package manager, lint/format tooling, CI provider, and release workflow.

## 13. Quality checks

Run the repository's configured checks before reporting completion:
- TypeScript check.
- Lint.
- Formatter check.
- Unit/integration tests.
- Relevant end-to-end tests.
- Production build.
- Dependency/security audit.

Do not claim a check passed unless it was actually run and its result is known.

## 14. AI coding-agent rules

- Read all ten project documents before coding.
- Inspect the existing repository and report its structure before making changes.
- Follow `AGENTS.md`.
- Do not invent product requirements or silently decide open questions.
- Do not implement an unresolved decision without user approval.
- Do not replace approved stack/design/financial rules for convenience.
- Plan first for broad or risky changes.
- Make focused changes and explain files changed, tests run, and remaining risks.
