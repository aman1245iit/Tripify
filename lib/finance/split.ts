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

/**
 * Share `total` in proportion to `weights` (e.g. exact shares in the original currency).
 * Leftover minor units go to the largest fractional parts, ties by user ID
 * (docs/DECISIONS.md "Exact split + FX"). Result is sorted by user ID and sums to `total`.
 */
export function splitProportional(
  total: number,
  weights: Allocation[],
): Allocation[] {
  assertMinor(total, "total");
  const check = checkExactSplit(
    weights.reduce((s, w) => s + w.amount, 0),
    weights,
  );
  if (!check.ok) throw new RangeError(`Invalid weights (${check.reason})`);
  const sumW = BigInt(weights.reduce((s, w) => s + w.amount, 0));
  if (sumW === BigInt(0)) throw new RangeError("Weights must not all be zero");
  const parts = weights.map((w) => {
    const n = BigInt(total) * BigInt(w.amount);
    return { userId: w.userId, amount: Number(n / sumW), rest: n % sumW };
  });
  let left = total - parts.reduce((s, p) => s + p.amount, 0);
  const order = [...parts].sort((a, b) =>
    a.rest !== b.rest ? (a.rest > b.rest ? -1 : 1) : byId(a.userId, b.userId),
  );
  for (const p of order) {
    if (left === 0) break;
    p.amount += 1;
    left -= 1;
  }
  return parts
    .map(({ userId, amount }) => ({ userId, amount }))
    .sort((a, b) => byId(a.userId, b.userId));
}
