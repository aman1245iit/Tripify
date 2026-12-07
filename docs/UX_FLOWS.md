# Tripify — UX Flows and Interaction Specification

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.2  
> **Provenance:** Reconstructed from approved decisions and retained summaries; not a verbatim recovery. Unresolved policies are explicitly marked.

## 1. UX principles

- Keep common trip actions discoverable.
- Make shared financial decisions transparent.
- Explain why a member is or is not included in an expense.
- Prevent destructive or financially consequential actions from happening silently.
- Preserve user input during recoverable errors.
- Provide clear loading, empty, success, and failure states.
- Do not promise offline editing in the initial release.

## 2. Global navigation

Primary app navigation:
1. Dashboard
2. My Trips
3. Notifications
4. Profile/Settings

Trip navigation:
1. Overview
2. Itinerary
3. Expenses
4. Balances
5. Analytics
6. Members
7. Settings

Desktop uses a persistent collapsible sidebar. Mobile uses bottom navigation for primary destinations and a responsive trip-level navigation pattern.

## 3. Authentication flow

Supported entry methods:
- Google login.
- Email/password login.

Expected states:
- Signed out.
- Signing in.
- Authenticated.
- Invalid credentials.
- Account or provider error.
- Session expired.

**OPEN QUESTION:** Exact provider, account linking behavior, email verification, password reset details, and session lifetime.

## 4. Create-trip flow

1. User selects Create Trip.
2. Enters trip name, origin, destination, start/end dates, and base currency.
3. Reviews details.
4. Creates trip.
5. Lands on trip overview.
6. Can invite members and begin itinerary planning.

Validation should prevent invalid date ranges and missing required fields. Do not invent extra required fields without approval.

## 5. Invitation and joining flow

1. Admin opens Members/Invite.
2. App creates a shareable invitation link or join code.
3. Invitee authenticates or creates an account.
4. Invitee accepts/uses the invite.
5. App records membership start time and role.
6. Member sees the trip.

**OPEN QUESTIONS:** Invitation expiry, approval requirement, revocation behavior, and whether non-members can preview trip details before joining.

## 6. Membership and participation flow

- Member can leave/become inactive.
- App records leave time.
- Rejoining is allowed and creates a new membership period.
- Default expense eligibility is based on membership time.
- Admin may override eligibility.
- Admin edits to historical membership timestamps create an audit record.

The UI should explain inclusion/exclusion when a user reviews participants or allocations.

**OPEN QUESTIONS:** Whether members can edit their own leave time; treatment of overlapping periods; post-closure rejoining; timestamp edits after settlement.

## 7. Itinerary flow

Two synchronized presentations:
- Interactive map view.
- Itinerary/list view.

Users can:
- Add a stop.
- Edit stop details.
- Remove a stop.
- Reorder stops.
- Insert a stop between two existing stops.
- Add arrival/departure time, duration, and notes.
- Set travel mode for each segment.

Supported modes: car/cab, bus, train, flight, bike/two-wheeler, walking.

When stops are inserted, removed, or reordered, the associated route segments must be recalculated/updated consistently. Confirm destructive changes where appropriate.

**OPEN QUESTION:** Route editing permissions. Do not assume all members can edit routes until approved.

## 8. Expense creation flow

All trip members can add expenses.

Typical flow:
1. Open Expenses and choose Add Expense.
2. Enter title, amount, currency, category, date/time.
3. Select payer.
4. Select participants.
5. Choose equal split or exact amount split.
6. Review allocations and any membership-based exclusions.
7. Save.
8. Show the saved expense and updated balances.

Categories:
- Stay
- Food
- Transport
- Activities
- Shopping
- Other

The payer and Admin can edit an expense. Other members can view it. Expense changes preserve audit history.

## 9. Equal and exact split flows

### Equal split
- Select participants.
- Divide the total using exact currency-minor-unit arithmetic.
- Reconcile any remainder deterministically.
- Show each participant's resulting amount.

### Exact split
- Enter each participant's amount.
- Validate that allocations sum exactly to the expense total.
- Identify any missing or excess amount before saving.

Membership eligibility is the default participant suggestion, not an invisible hard constraint; Admin override must be explicit and audited.

## 10. Planned expense flow

- User records a planned/fixed expense in advance.
- Planned expenses are clearly labeled as planned.
- They do not affect balances until marked actual.
- When marked actual, the user confirms or enters the actual amount and relevant details.

**OPEN QUESTION:** Whether planned expenses can have participants/allocations before becoming actual, and how differences between planned and actual amounts are displayed.

## 11. Receipt and OCR flow

1. User uploads a receipt.
2. Server validates file type and size.
3. OCR extracts candidate fields.
4. User reviews and edits extracted values.
5. User explicitly confirms before creating/updating an expense.

OCR output is untrusted and must never silently become a final financial record.

## 12. Balances and settlement flow

The Balances page shows:
- Who paid.
- Who consumed/owes.
- Net position.
- Suggested transfers.

Settlement suggestions should minimize transfer count where possible while preserving exact totals. A user may optionally confirm a transfer. Confirmation is user-reported, not bank-verified.

**OPEN QUESTION:** Dispute handling and corrections to already-confirmed settlements.

## 13. Analytics and trip closure

- Trip Admin closes the trip.
- Closure produces trip total, per-person spend, category charts, day-wise trend, and paid-versus-consumed view.
- Provide clear confirmation before closure.

**OPEN QUESTIONS:** Whether closure prevents all edits, which Admin actions remain available, whether a closed trip can be reopened, and archive behavior.

## 14. AI travel suggestions

AI provides advisory travel suggestions, not authoritative itinerary or financial decisions. Suggestions should be reviewable and should not silently alter the itinerary.

**OPEN QUESTIONS:** Trigger, context, limits, provider, and whether suggestions are generated on demand or proactively.

## 15. Notifications and exports

Notifications are an approved capability. PDF and CSV export are approved capabilities.

**OPEN QUESTIONS:** Notification channels, preferences, event types, export access rules, and retention.

## 16. Real-time collaboration

- Reflect relevant changes to other trip members.
- Treat realtime events as signals; authoritative state comes from the backend/database.
- Handle concurrent edits without silently overwriting important data.
- Provide conflict/error feedback and refresh paths.

## 17. Offline and error states

- No offline editing in initial release.
- Show connection state where relevant.
- Preserve unsaved form input when possible.
- Make retry behavior explicit.
- Do not show stale financial balances as current without indicating stale/loading state.

## 18. UX acceptance checklist

- User can create a trip and invite members.
- Both map and list itinerary views are available.
- Stops can be inserted/reordered without broken segments.
- All members can add expenses; payer/Admin can edit.
- Equal and exact splits reconcile.
- Late joiners and early leavers are handled by default.
- Planned expenses do not affect balances until actual.
- Balances and settlement suggestions are understandable.
- Only Admin can close a trip.
- Responsive layouts and accessibility requirements are met.
