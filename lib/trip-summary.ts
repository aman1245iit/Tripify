import type { Balance } from "./finance/balances";

/** The membership and expense fields the trip overview needs (rows as the server reads them). */
export type SummaryPeriod = {
  user_id: string;
  joined_at: string;
  left_at: string | null;
};
export type SummaryExpense = {
  status: "planned" | "actual";
  cancelled_at: string | null;
  base_amount: number;
};

export type TripSummary = {
  position: number; // the viewer's net balance: > 0 gets back, < 0 owes
  total: number; // paid expenses, base currency minor units
  paidCount: number;
  activeCount: number; // people on the trip now
  lateCount: number; // people whose first join came after the trip's first member
  leftCount: number; // people with no open membership
};

/** A first join more than this long after the earliest one counts as joining late. */
const LATE_AFTER_MS = 3_600_000;

/** The trip at a glance: where the viewer stands, what was spent, and who came and went. */
export function tripSummary(
  periods: SummaryPeriod[],
  expenses: SummaryExpense[],
  balances: Balance[],
  userId: string,
): TripSummary {
  const paid = expenses.filter((e) => e.status === "actual" && !e.cancelled_at);
  const people = [...new Set(periods.map((p) => p.user_id))];
  const firstJoinOf = (u: string) =>
    Math.min(
      ...periods
        .filter((p) => p.user_id === u)
        .map((p) => Date.parse(p.joined_at)),
    );
  const tripStart = Math.min(...people.map(firstJoinOf));

  return {
    position: balances.find((b) => b.userId === userId)?.net ?? 0,
    total: paid.reduce((n, e) => n + e.base_amount, 0),
    paidCount: paid.length,
    activeCount: periods.filter((p) => p.left_at === null).length,
    lateCount: people.filter((u) => firstJoinOf(u) > tripStart + LATE_AFTER_MS)
      .length,
    leftCount: people.filter((u) =>
      periods.filter((p) => p.user_id === u).every((p) => p.left_at !== null),
    ).length,
  };
}
