# Tripify — API Specification

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.1  
> **Provenance:** Reconstructed from approved API decisions and retained summaries; not a verbatim recovery. Endpoint details below describe the agreed resource areas and conventions; unresolved specifics are marked open.

## 1. API conventions

- Prefix: `/api/v1`
- Style: REST-oriented HTTP endpoints.
- Backend: Next.js API Routes/Route Handlers and server modules.
- All protected operations authenticate and authorize on the server.
- Validate request bodies, query parameters, and path identifiers.
- Financial calculations execute on the server using deterministic code.
- Return consistent error structures.
- Use idempotency protection for operations where retries could duplicate financial effects.

Exact pagination, response envelope, and idempotency-key policy remain open.

## 2. Resource areas

| Area | Resource intent |
|---|---|
| Authentication | Google and email/password sign-in/session lifecycle |
| User/profile | Current user and profile preferences |
| Trips | Create, read, update, list, close |
| Invitations/membership | Invite, join, leave, rejoin, member management |
| Itinerary | Stops, segments, reorder/insert/remove |
| Expenses | Create, read, update, cancel, mark planned expense actual |
| Allocations | Equal/exact split review and persisted allocations |
| Currency | Supported currency/rate lookup and locked conversion |
| Balances/settlement | Running balances and suggested transfers |
| Analytics | Trip totals, per-person, category, daily, paid/consumed |
| Receipts/OCR | Upload, extraction, review |
| AI travel | Advisory travel suggestions |
| Exports | PDF/CSV generation |
| Notifications | List/read/update notification state |
| Realtime | Authorized subscription/event signaling |

## 3. Authentication and user

Support Google login and email/password login. Protected endpoints must derive the user identity from the verified session, never trust a client-supplied user ID as proof of identity.

**OPEN QUESTION:** Auth provider, exact callback/session endpoints, email verification, password reset, and session lifecycle.

## 4. Trips

Trip operations should support:
- Create trip.
- List trips available to current user.
- Read trip details.
- Update permitted trip metadata.
- Close trip (Admin only).

Trip IDs must be checked against the authenticated user's membership/authorization on every request.

## 5. Invitations and membership

Operations should support:
- Create/revoke invitation.
- Join through invitation link/code.
- List trip members.
- Leave trip.
- Rejoin as a new membership period.
- Admin role and membership management.
- Admin correction of historical membership timestamps with audit log.

**OPEN QUESTION:** Invitation expiry/approval, ownership transfer, post-closure rejoining, and exact permissions for member timestamp changes.

## 6. Itinerary

Operations should support:
- List stops and segments.
- Add/update/remove a stop.
- Reorder stops.
- Insert a stop between existing stops.
- Update segment mode/details.

Supported segment modes: car/cab, bus, train, flight, bike/two-wheeler, walking.

Route editing permissions are unresolved; enforce the policy only after it is approved.

## 7. Expenses

Operations should support:
- Create expense.
- List/read trip expenses.
- Update expense.
- Soft-delete/cancel expense.
- Mark planned expense as actual.
- Attach receipt metadata.
- Read participants and allocations.

Permission baseline:
- All members can add expenses.
- Payer and Trip Admin can edit.
- Expense deletion is a soft delete/cancel operation and must preserve audit history.
- Planned expenses do not affect balances until actual.

## 8. Allocation and currency

Support equal split and exact amount split. Server validates:
- Participant eligibility.
- Payer and participant relationships.
- Currency precision.
- Exact allocation reconciliation.
- Membership-time defaults and Admin override.
- Locked exchange-rate snapshot for converted expenses.

Do not accept client-computed allocations as authoritative without server recomputation/validation.

## 9. Balances and settlements

Provide running balances and suggested transfers. Settlement optimization must be deterministic. Optional transfer confirmation records a user-reported payment, not verified bank activity.

## 10. Analytics and exports

Trip analytics should include:
- Total trip cost.
- Per-person spend.
- Category breakdown.
- Day-wise spend trend.
- Paid versus consumed.

PDF and CSV export are in product scope. Export authorization and retention rules remain open.

## 11. Receipts and OCR

Upload endpoints must enforce server-side file type/size checks and private storage. OCR results are untrusted suggestions and require user confirmation before expense creation/update.

## 12. AI travel suggestions

AI endpoints return advisory suggestions only. They must not write authoritative financial calculations or silently change the itinerary.

## 13. Notifications and realtime

Notifications support is in scope; channel and preference behavior remain open. Realtime subscriptions must be authorized. Treat events as signals and re-fetch authoritative data.

## 14. Authorization baseline

- Every protected endpoint authenticates and authorizes on the server.
- Trip data is scoped to an authorized member/admin.
- Admin-only trip closure.
- All members can add expenses.
- Payer and Admin can edit expenses.
- Membership overrides are Admin-controlled and audited.
- Do not expose service-role credentials or bypass RLS from the client.

## 15. Validation and error handling

Validate types, lengths, formats, enums, dates, currency precision, and ownership. Use parameterized database access. Return safe errors without stack traces or secrets.

**PROPOSAL:** A consistent error shape such as `{ "error": { "code": "...", "message": "...", "details": ... } }`; exact response schema is not locked.

## 16. Idempotency and concurrency

Financial create/update operations should be safe against accidental duplicate submissions. Use transactions and appropriate concurrency/version checks. Exact idempotency key and conflict response strategy remain open.

## 17. Open API decisions

- Auth provider and endpoint contract.
- Route edit permissions.
- Invitation lifecycle.
- Expense cancellation/restoration permissions.
- Post-closure rules.
- Manual FX override.
- Settlement disputes.
- Pagination and filtering.
- Idempotency contract.
- Export authorization.
- Notification channels.
- AI limits and triggers.
