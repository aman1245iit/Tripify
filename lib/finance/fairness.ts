import type { LedgerExpense } from "./balances";
import { isEligible, type MembershipPeriod } from "./eligibility";
import type { UserId } from "./split";

/** Why someone has no share in a paid expense. */
export type LeftOutReason = "before_join" | "after_leave" | "not_included";

export type ShareStory = {
  userId: UserId;
  shared: number; // paid expenses they have a share in
  leftOut: { expenseId: string; amount: number; reason: LeftOutReason }[];
};

/**
 * For each member: which paid expenses they share, and why they have no share in the rest
 * (not on the trip yet, already gone, or simply not in that split). Explains the balances;
 * the amounts themselves come from the stored shares, never from here.
 */
export function explainShares(
  expenses: (LedgerExpense & { occurredAt: string })[],
  periods: MembershipPeriod[],
): ShareStory[] {
  const paid = expenses.filter((e) => e.status === "actual");
  const people = [...new Set(periods.map((p) => p.userId))].sort();
  return people.map((userId) => {
    const mine = periods.filter((p) => p.userId === userId);
    const firstJoin = Math.min(...mine.map((p) => p.joinedAt));
    const story: ShareStory = { userId, shared: 0, leftOut: [] };
    for (const e of paid) {
      if (e.allocations.some((a) => a.userId === userId && a.amount > 0)) {
        story.shared++;
        continue;
      }
      const at = Date.parse(e.occurredAt);
      const reason: LeftOutReason = isEligible(mine, userId, at)
        ? "not_included"
        : at < firstJoin
          ? "before_join"
          : "after_leave";
      story.leftOut.push({ expenseId: e.id, amount: e.amount, reason });
    }
    return story;
  });
}
