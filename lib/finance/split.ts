import { assertMinor } from "./money";

export type UserId = string;
export type Allocation = { userId: UserId; amount: number }; // amount in minor units

const byId = (a: UserId, b: UserId) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Equal split. Remainder goes one minor unit each to participants sorted by
 * user ID (docs/DECISIONS.md), so the same input always gives the same result.
 */
export function splitEqual(
  total: number,
  participants: UserId[],
): Allocation[] {
  assertMinor(total, "total");
  if (total <= 0) throw new RangeError("Total must be positive");
  const ids = [...new Set(participants)].sort(byId);
  if (ids.length === 0)
    throw new RangeError("At least one participant is required");
  const base = Math.floor(total / ids.length);
  const remainder = total - base * ids.length;
  return ids.map((userId, i) => ({
    userId,
    amount: base + (i < remainder ? 1 : 0),
  }));
}

export type ExactSplitCheck =
  | { ok: true }
  | { ok: false; reason: "duplicate" | "invalid_amount" | "empty" }
  | { ok: false; reason: "mismatch"; difference: number }; // >0 missing, <0 excess

/** Validate an exact split: every amount is a non-negative integer and the sum equals the total. */
export function checkExactSplit(
  total: number,
  allocations: Allocation[],
): ExactSplitCheck {
  assertMinor(total, "total");
  if (allocations.length === 0) return { ok: false, reason: "empty" };
  if (new Set(allocations.map((a) => a.userId)).size !== allocations.length) {
    return { ok: false, reason: "duplicate" };
  }
  let sum = 0;
  for (const a of allocations) {
    if (!Number.isSafeInteger(a.amount) || a.amount < 0)
      return { ok: false, reason: "invalid_amount" };
    sum += a.amount;
  }
  return sum === total
    ? { ok: true }
    : { ok: false, reason: "mismatch", difference: total - sum };
}
