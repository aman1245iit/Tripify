# Tripify — Testing Strategy

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.1  
> **Provenance:** Reconstructed from the approved testing document summary; not a verbatim recovery. Frameworks and numeric thresholds described as proposed remain subject to confirmation.

## 1. Testing goals

Testing must protect:
1. Financial correctness.
2. Membership and participation eligibility.
3. Authorization and trip data isolation.
4. Database integrity and audit history.
5. Core trip and itinerary workflows.
6. Responsive and accessible UX.
7. Realtime collaboration and integration boundaries.

A green UI test suite does not substitute for financial-engine and authorization tests.

## 2. Proposed testing tools

Proposed stack:
- Vitest for unit tests.
- React Testing Library for component tests.
- Playwright for end-to-end browser tests.
- TypeScript and ESLint checks.
- Prettier check.
- `npm audit` or equivalent dependency audit.
- Isolated PostgreSQL/Supabase test environment for database integration tests.

**OPEN QUESTION:** Final versions, test database setup, CI provider, coverage thresholds, browser/device matrix, and visual regression tooling.

## 3. Test levels

### Unit tests
Test pure functions and domain logic:
- Currency precision and formatting.
- Equal split and exact split.
- Rounding remainder distribution.
- Membership eligibility.
- Balance aggregation.
- Settlement optimization.
- Date/time boundaries.
- Validation and permission policies.

### Integration tests
Test service and database behavior:
- Expense + participant + allocation + audit transaction.
- Membership period creation and rejoining.
- Admin historical timestamp edit and audit.
- Soft delete/cancel behavior.
- Planned-to-actual transition.
- RLS and server-side authorization.
- Currency rate snapshot persistence.
- Concurrent updates and transaction rollback.

### API tests
Test authentication, authorization, validation, error handling, idempotency, rate limits, and cross-trip isolation for every protected endpoint.

### End-to-end tests
Test complete user journeys:
- Sign up/log in.
- Create trip and invite members.
- Join and leave trip.
- Build and reorder itinerary.
- Add planned and actual expenses.
- Equal and exact splits.
- Review balances and settlements.
- Close trip as Admin.
- Export trip report.

### Security tests
Use the 18 mandatory locks in `SECURITY.md`. Test access control with different users, roles, trip IDs, and tampered requests.

### Accessibility tests
Check keyboard navigation, focus visibility, labels, contrast, screen-reader semantics, and map/chart alternatives against WCAG 2.2 AA.

### Performance tests
Measure important trip, expense, and balance operations under realistic data volumes. Numeric targets are not approved yet.

## 4. Financial engine test requirements

The financial engine is critical and must have deterministic tests.

Test:
- Equal split with exact division.
- Equal split with remainder.
- Exact amount split.
- Allocation sum equals expense total.
- Payer is also a participant.
- Payer is not a participant.
- Participant inclusion/exclusion.
- Membership join/leave boundaries.
- Admin eligibility override.
- Original currency and locked exchange rate.
- Currency precision differences.
- Running balances.
- Settlement transfer minimization.
- Circular debt simplification.
- Conservation of net balance.
- Duplicate submission/idempotency behavior.

Invariant:

```text
sum(allocation amounts) = expense total
sum(all net balances) = 0
```

All amounts must use exact arithmetic. No floating-point approximation may become authoritative.

## 5. Membership eligibility matrix

At minimum, test:
- Member joined before expense: eligible by default.
- Member joined after expense: excluded by default.
- Member left before expense: excluded by default.
- Member left after expense: eligible by default.
- Member rejoins: only the applicable membership period is considered.
- Admin overrides eligibility: result is explicit and audited.
- Admin edits historical join/leave time: audit entry exists.
- Boundary timestamps and time zones: expected behavior must be documented before final implementation.

**Required scenario:** Rajasthan trip. Neha joins on Day 4. Day 2 dinner and Jaipur hotel must not include Neha by default.

## 6. Expense workflow tests

- All members can add an expense.
- Only payer or Admin can edit.
- Expense cancellation is soft and preserves history.
- Planned expenses do not affect balances.
- Marking planned as actual changes financial state correctly.
- Receipt OCR requires review.
- Invalid allocation totals are rejected.
- Expense, allocations, and audit record commit atomically.

## 7. Itinerary tests

- Add/edit/remove stop.
- Reorder stops.
- Insert between stops.
- Route segments remain correctly connected after modifications.
- Supported transport modes validate.
- Map and list views remain consistent.
- Concurrent itinerary edits do not silently corrupt order.

## 8. Authentication and authorization tests

- Unauthenticated user cannot access protected routes.
- Member cannot access another trip's data.
- URL ID tampering is rejected.
- Member cannot perform Admin-only closure.
- Unauthorized user cannot edit another payer's expense.
- Payer can edit their expense.
- Admin can edit trip expenses.
- All members can create expenses.
- RLS policies are tested independently of UI checks.

## 9. Realtime and integration tests

- Authorized users receive relevant update signals.
- Unauthorized users cannot subscribe to private trip events.
- Client re-fetches authoritative state after event.
- Provider failure does not corrupt trip/financial records.
- OCR/AI output is treated as untrusted.
- Currency-rate snapshot is retained.

## 10. Export and notification tests

- PDF/CSV totals match authoritative data.
- Export is authorized.
- Notification state is scoped to the recipient.
- Delivery failure is handled without duplicating financial records.

## 11. CI quality gates

Proposed checks:
- TypeScript.
- Lint.
- Formatting.
- Unit and integration tests.
- Relevant Playwright E2E tests.
- Production build.
- Dependency audit.
- Migration checks.

Do not claim checks passed unless they have run successfully.

## 12. Release acceptance

Before release:
- Core trip journey passes.
- Membership-aware allocation tests pass.
- Financial invariants pass.
- Cross-trip authorization and RLS tests pass.
- No unresolved critical security failures.
- Responsive/accessibility checks completed.
- Backup/recovery and environment separation are documented.

## 13. Bug severity

Proposed classification:
- Critical: data exposure, financial corruption, auth bypass, secret leakage.
- High: core trip/expense journey blocked or incorrect.
- Medium: important workflow degraded with workaround.
- Low: cosmetic or minor usability issue.

## 14. Open testing decisions

- Final frameworks and versions.
- Isolated DB environment.
- CI provider and required gates.
- Coverage thresholds.
- Performance targets.
- Browser/device matrix.
- Visual regression strategy.
- Third-party sandbox strategy.
- Backup/restore test cadence.
- Rollback procedure.
