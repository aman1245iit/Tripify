# Tripify — Instructions for AI Coding Agents

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.1  
> **Provenance:** Reconstructed from the approved agent-instructions summary; not a verbatim recovery. Treat approved rules as binding and unresolved decisions as requiring user approval.

## 1. Mission

You are working on **Tripify**, a group-trip planning and expense-management application. Your responsibility is to implement the approved product safely, maintainably, and consistently with the ten project documents.

## 2. Mandatory reading order

Before coding, read all ten documents in this order:

1. `PRD.md`
2. `DESIGN_SYSTEM.md`
3. `UX_FLOWS.md`
4. `ARCHITECTURE.md`
5. `DATABASE.md`
6. `API.md`
7. `SECURITY.md`
8. `CODE_STYLE.md`
9. `TESTING.md`
10. `AGENTS.md`

Do not begin implementation until all ten have been read and cross-document conflicts have been identified.

## 3. Approved stack and product baseline

- Next.js.
- TypeScript.
- Supabase PostgreSQL.
- Supabase Realtime.
- Vercel.
- Modular Monolith.
- Lucide icons.
- Premium Travel SaaS × Modern Fintech design direction.
- Plus Jakarta Sans.
- Teal accent `#16A394`.
- Light mode default; user-selectable dark mode.
- Desktop collapsible sidebar; mobile bottom navigation.

Do not silently substitute technologies or design decisions. Some provider/tooling details remain open; request approval before locking them.

## 4. Documentation-first workflow

1. Read all ten docs.
2. Inspect the existing repository and current Git state.
3. Report the existing structure, stack, scripts, and implementation status.
4. Identify gaps, contradictions, and open questions.
5. Propose a phased implementation plan.
6. Ask for approval where a decision is unresolved or a change is broad/risky.
7. Implement in small, reviewable increments.
8. Run relevant tests and checks.
9. Report files changed, behavior delivered, checks run, results, and remaining risks.

Do not invent requirements. Do not treat a proposal as an approved decision. Do not modify approved documentation without explaining the change and obtaining approval where required.

## 5. Repository safety

- Never overwrite or delete user work without explicit approval.
- Inspect before moving or renaming files.
- Do not run destructive commands without explaining their impact and obtaining approval.
- Do not rewrite Git history, force-push, or discard uncommitted changes without approval.
- Do not commit secrets, local databases, or generated artifacts accidentally.
- Preserve existing conventions unless they conflict with approved requirements.

## 6. Financial engine — highest correctness priority

Financial calculations must be deterministic application code. Never use an LLM to calculate authoritative:
- Expense allocations.
- Currency conversions.
- Running balances.
- Settlement amounts or transfers.

Rules:
- Use integer minor units or exact decimal arithmetic.
- Never use binary floating point as the authoritative money representation.
- Every allocation set must reconcile exactly to the expense total.
- Rounding behavior must be deterministic.
- Preserve original amount/currency and lock the conversion rate applied when the expense is recorded.
- Apply membership-time eligibility by default.
- Planned expenses do not affect balances until actual.
- Settlement must conserve net balance.
- Test payer-as-participant and payer-not-participant cases.
- Use transactions for related financial writes and audit records.

## 7. Membership rules

- Joining and leaving times determine default expense eligibility.
- Late joiners are excluded from earlier expenses by default.
- Early leavers are excluded from later expenses by default.
- Rejoining creates a new membership period.
- Admin may override eligibility.
- Admin historical timestamp edits must be audited.

Required regression case: Neha joins the Rajasthan trip on Day 4 and is not charged for Day 2 dinner or Jaipur hotel by default.

Do not invent boundary-time, overlapping-period, or multi-day-expense behavior; these are open until explicitly resolved.

## 8. Permissions baseline

- Roles: Trip Admin and Member.
- All members can add expenses.
- Payer and Admin can edit expenses.
- Only Admin can close a trip.
- Expense cancellation is soft delete/cancel with retained audit history.
- Admin membership timestamp edits are audited.

Route editing permissions, ownership transfer, and some post-closure permissions remain open.

## 9. Database and migrations

- Supabase PostgreSQL is the approved database.
- RLS and server-side authorization are both required.
- Keep service-role secrets server-side.
- Use reviewed, version-controlled migrations.
- Use transactions for multi-record financial operations.
- Do not execute production schema changes without explicit review/approval.
- Never rely on client-only authorization.

## 10. API and validation

- API prefix `/api/v1`.
- Validate all untrusted input at runtime.
- Authenticate and authorize every protected endpoint on the server.
- Scope data queries to the authorized user/trip.
- Use parameterized database access.
- Use safe error messages without stack traces or secrets.
- Add idempotency protection where retries could duplicate financial actions.

## 11. UI and accessibility

- Follow `DESIGN_SYSTEM.md`.
- Use Lucide.
- Maintain light default and selectable dark mode.
- Desktop collapsible sidebar; mobile bottom navigation.
- Provide map and itinerary/list modes.
- Meet WCAG 2.2 AA.
- Include loading, error, empty, and success states.
- Do not make financial meaning dependent on color alone.

## 12. AI and external integrations

- AI travel suggestions are advisory.
- AI must not authoritatively calculate financial data.
- OCR output is untrusted and must be reviewed by the user.
- External providers must be isolated behind adapters.
- Keep API credentials server-side.
- Do not silently alter itinerary or expenses based on AI output.

## 13. Security audit gate

After application code is written and before production release:
- Perform the 18-lock audit in `SECURITY.md`.
- First audit is read-only.
- Do not change files until the user replies `OK`.
- Never print secret values.
- Mark missing evidence `UNABLE TO VERIFY`, not PASS.
- Provide exact file/line evidence, risk, and smallest fix.
- Include full 18-lock table and top three fixes by risk.
- After approved fixes, rerun tests and the full audit.

## 14. Prohibited without approval

Do not:
- Write application code before reading all ten docs.
- Invent or finalize open product/provider decisions.
- Change the approved stack or design baseline.
- Change financial eligibility or rounding rules.
- Perform destructive repository/Git operations.
- Apply production database migrations.
- Modify source files during the first security audit.
- Expose secrets or personal/financial data in logs.
- Claim tests, builds, audits, or deployments succeeded unless actually verified.

## 15. Completion report format

At the end of each implementation task, report:
1. Summary of what changed.
2. Files created/modified.
3. Important behavior and decisions.
4. Tests/checks actually run and exact results.
5. Security and data-integrity considerations.
6. Known limitations/open questions.
7. Recommended next step.

A task is not complete merely because code was written; relevant tests and checks must be run and reported.
