import type { SupabaseClient } from "@supabase/supabase-js";

// Error shape from docs/API.md §15 (PROPOSAL): { error: { code, message } }. Messages are safe to show users.
export function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export const MAX_JSON_BYTES = 16 * 1024;

/** Parse a small JSON body; returns undefined if missing, too large, or invalid. */
export async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_JSON_BYTES)
    return undefined;
  const text = await request.text();
  if (!text || text.length > MAX_JSON_BYTES) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Codes raised by our database functions (supabase/migrations) -> HTTP status + user-facing text.
const DB_ERRORS: Record<string, [number, string]> = {
  not_authenticated: [401, "Please log in again."],
  forbidden: [403, "Only a trip Admin can do that."],
  not_found: [404, "That item no longer exists."],
  not_member: [409, "You're not currently a member of this trip."],
  invalid_invitation: [
    404,
    "This invite link is invalid or has been replaced.",
  ],
  last_admin: [
    409,
    "A trip needs at least one Admin, so the last Admin can't leave or be removed.",
  ],
  future_time: [422, "Join and leave times can't be in the future."],
  invalid_period: [422, "Leave time must be after join time."],
  not_payer_or_admin: [
    403,
    "Only the person who paid or a trip Admin can change this expense.",
  ],
  version_conflict: [
    409,
    "Someone else changed this in the meantime. Reload the page to see the latest version.",
  ],
  expense_cancelled: [409, "This expense is cancelled. Restore it first."],
  invalid_receipt: [422, "That receipt file can't be attached here."],
  trip_closed: [
    409,
    "This trip is closed. A trip Admin can reopen it to make changes.",
  ],
  invalid_status: [
    409,
    "That isn't possible right now. Reload the page and try again.",
  ],
  allocation_mismatch: [422, "The shares must add up exactly to the total."],
  invalid_amount: [422, "The amounts don't match the currency and rate."],
  fx_rate_required: [422, "Enter the exchange rate for this currency."],
  ineligible_participant: [
    422,
    "Someone selected wasn't on the trip at that time. Only a trip Admin can include them.",
  ],
  unknown_participant: [
    422,
    "Only people who have been on this trip can be included.",
  ],
  not_party_or_admin: [
    403,
    "Only the person paying, the person receiving or a trip Admin can record this.",
  ],
  not_recorder_or_admin: [
    403,
    "Only the person who recorded this payment or a trip Admin can undo it.",
  ],
  too_many_stops: [422, "A trip can have at most 100 stops."],
  invalid_position: [
    409,
    "The itinerary changed. Reload the page and try again.",
  ],
  base_currency_locked: [
    409,
    "The base currency can't be changed once the trip has expenses.",
  ],
  overlapping_period: [
    422,
    "This would overlap another membership period for the same person.",
  ],
};

/** Map a Supabase/PostgREST error to a safe API response. Unknown errors are logged without details. */
export function dbError(error: { code?: string; message?: string }) {
  const known = error.message ? DB_ERRORS[error.message] : undefined;
  if (known) return apiError(known[0], error.message!, known[1]);
  if (
    error.code === "23514" ||
    error.code === "23502" ||
    error.code === "22001" ||
    error.code === "22P02" ||
    error.code === "22007"
  ) {
    return apiError(
      422,
      "validation_failed",
      "Some details are invalid. Please check and try again.",
    );
  }
  console.error("database call failed", { code: error.code });
  return apiError(500, "internal", "Something went wrong. Please try again.");
}

/** The verified caller's user id, or null. Never trust a user id from the request. */
export async function requireUserId(
  supabase: SupabaseClient,
): Promise<string | null> {
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}
