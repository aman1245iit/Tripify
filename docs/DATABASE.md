# Tripify — Database Design

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.2  
> **Provenance:** Reconstructed from approved database decisions and retained summaries; not a verbatim recovery. This is a design specification, not executable migrations or schema code.

## 1. Database platform and principles

- Database: Supabase PostgreSQL.
- Use relational constraints and transactions for integrity.
- Use exact money representation; do not use binary floating point as the financial source of truth.
- Apply row-level security (RLS) and server-side authorization.
- Scope reads and writes to the authenticated user and authorized trip.
- Preserve audit history for financial and membership changes.
- Use soft deletion/cancellation for expenses rather than erasing history.

## 2. Approved logical entities

| Table | Purpose |
|---|---|
| `users` | User profile/account reference |
| `trips` | Trip metadata, dates, base currency, lifecycle |
| `trip_memberships` | Membership periods, roles, join/leave timestamps |
| `invitations` | Shareable invite links/codes and invitation state |
| `route_stops` | Ordered trip stops |
| `route_segments` | Travel leg between adjacent stops and transport mode |
| `expenses` | Planned and actual expense records |
| `expense_participants` | People included in an expense |
| `expense_allocations` | Exact per-person allocation amounts |
| `currency_rates` | Exchange-rate snapshots/records |
| `receipts` | Private receipt metadata and storage reference |
| `expense_audit_logs` | Expense create/edit/cancel history |
| `membership_audit_logs` | Membership and timestamp change history |
| `settlements` | Suggested or tracked settlement state |
| `settlement_transfers` | Individual suggested transfer records |
| `notifications` | User notification records |

This list defines logical tables; exact column names, SQL types, indexes, constraints, and migration sequence require implementation design and review.

## 3. Users and trips

`users` associates application users with their profile data and auth identity. Do not duplicate password secrets if a managed authentication provider is selected.

`trips` stores trip name, origin, destination, start/end dates, base currency, creator/owner, status, and timestamps. Exact lifecycle values are to be defined consistently with API and UX behavior.

## 4. Membership periods

A trip can have multiple membership periods for the same user. Rejoining is allowed and creates a new `trip_memberships` record rather than overwriting the previous period.

Membership data must support:
- Trip and user reference.
- Role (Trip Admin or Member).
- Join timestamp.
- Leave/inactive timestamp.
- Membership status.
- Auditability of historical corrections.

Approved rules:
- Late joiners are excluded from earlier expenses by default.
- Early leavers are excluded from later expenses by default.
- Admin may override eligibility.
- Admin historical timestamp edits must create an audit record.

**OPEN QUESTION:** Exact semantics for overlapping periods, boundary timestamps, time zones, and post-closure membership changes.

## 5. Invitations

`invitations` stores invitation identity, trip association, creator, creation time, and state. Shareable links/join codes are required.

**OPEN QUESTION:** Expiry, revocation, one-time versus reusable behavior, approval workflow, and token storage/rotation details.

## 6. Route data

`route_stops` represents ordered stops, with trip association, ordering, location details, optional arrival/departure, duration, and notes.

`route_segments` represents a leg between adjacent stops and includes transport mode. Supported modes:
- Car/cab
- Bus
- Train
- Flight
- Bike/two-wheeler
- Walking

Insertion, deletion, and reordering must preserve valid stop-to-segment relationships. Avoid relying on array order in client memory as the authoritative route.

**OPEN QUESTION:** Geospatial provider fields, location precision, and route version/concurrency strategy.

## 7. Expenses and allocations

`expenses` should distinguish planned from actual state and preserve:
- Title/description.
- Original amount and currency.
- Category.
- Occurrence date/time.
- Payer.
- Creator/editor references.
- Status and timestamps.
- Applied conversion rate reference/snapshot where converted.

Approved categories: stay, food, transport, activities, shopping, other.

`expense_participants` records who is included. `expense_allocations` records the exact amount assigned to each participant.

Approved rules:
- All members may add expenses.
- Payer and Admin may edit.
- Expense deletion is soft delete/cancel; audit history remains.
- Planned expenses do not affect balances until marked actual.
- Allocation totals reconcile exactly to the expense total.
- Payer may also be a participant.
- Preserve original currency/amount and lock applied conversion rate when expense is recorded.

## 8. Money and rounding

Use integer minor units or exact decimal arithmetic with currency-aware precision. Do not use floating-point arithmetic as the authoritative source.

Every allocation set must satisfy:

```text
sum(allocation amounts) = expense total
```

Rounding remainder distribution must be deterministic and documented. The same input must always produce the same allocations.

## 9. Currency rates

Store original expense amount/currency and lock the applied conversion rate when the expense is recorded. Do not silently revalue old expenses when a provider rate changes.

**OPEN QUESTION:** Provider, rate source timestamp, manual override permissions, fee treatment, and correction workflow.

## 10. Receipts

`receipts` stores metadata and a private storage reference. Receipt files must not be publicly accessible by guessable URLs. Validate file type/size server-side. OCR extraction is untrusted and requires user review.

**PROPOSAL:** Supabase Storage private bucket; storage provider is not finally locked.

## 11. Audit history

`expense_audit_logs` records expense creation, edits, cancellation, and relevant before/after changes. `membership_audit_logs` records membership-period changes, especially Admin edits to historical timestamps.

Audit records should identify actor, entity, action, timestamp, and sufficient change context without unnecessarily duplicating secrets or sensitive receipt content.

## 12. Settlements

`settlements` and `settlement_transfers` represent suggested transfers and optional user-reported confirmation. Confirmation is not bank verification.

Settlement calculations must be deterministic and preserve total net balance.

**OPEN QUESTION:** Dispute handling, reversing a confirmation, and post-settlement expense/membership corrections.

## 13. Notifications

`notifications` stores in-app notification state and relevant metadata. Delivery channels and retention are open.

## 14. Integrity, indexes, and transactions

Implementation should define:
- Foreign keys and deletion behavior.
- Uniqueness constraints for invitation tokens and other identifiers.
- Indexes for trip membership, expense date, trip, payer, participant, and notification lookup.
- Transaction boundaries for expense + participant + allocation + audit writes.
- Concurrency controls for simultaneous edits.
- RLS policies for every exposed table.

Exact index/constraint definitions are implementation details and must be reviewed before migrations.

## 15. Open questions

- Exact SQL column definitions and enum values.
- Membership overlap/boundary/time-zone rules.
- Multi-day expense participation semantics.
- Invitation expiry/approval/revocation.
- Post-closure membership and editing rules.
- FX provider and manual overrides.
- Settlement disputes and correction workflow.
- Receipt retention/deletion policy.
- Notification retention.
