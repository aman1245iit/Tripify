import { computeBalances, type LedgerExpense } from "./balances";
import type { UserId } from "./split";

/** A ledger expense plus what analytics groups by. Amounts are base-currency minor units. */
export type AnalyticsExpense = LedgerExpense & {
  category: string;
  occurredAt: string; // ISO instant
};

export type TripAnalytics = {
  total: number;
  count: number;
  byCategory: { category: string; amount: number }[]; // largest first
  byDay: { day: string; amount: number }[]; // every day from first to last expense
  perPerson: { userId: UserId; paid: number; share: number }[]; // largest share first
};

const DAY = 86_400_000;

/**
 * Trip totals from paid expenses only (planned and cancelled are ignored, like balances).
 * Days are calendar days in UTC (docs/DECISIONS.md "Time zones").
 * shortcut: UTC days can put a late-evening expense on the next day for viewers far from UTC;
 * group by a trip time zone if one is added.
 */
export function tripAnalytics(expenses: AnalyticsExpense[]): TripAnalytics {
  const paid = expenses.filter((e) => e.status === "actual");
  const total = paid.reduce((s, e) => s + e.amount, 0);

  const cats = new Map<string, number>();
  const days = new Map<string, number>();
  for (const e of paid) {
    cats.set(e.category, (cats.get(e.category) ?? 0) + e.amount);
    const day = new Date(e.occurredAt).toISOString().slice(0, 10);
    days.set(day, (days.get(day) ?? 0) + e.amount);
  }

  const byDay: TripAnalytics["byDay"] = [];
  const keys = [...days.keys()].sort();
  if (keys.length) {
    for (
      let t = Date.parse(keys[0]);
      t <= Date.parse(keys[keys.length - 1]);
      t += DAY
    ) {
      const day = new Date(t).toISOString().slice(0, 10);
      byDay.push({ day, amount: days.get(day) ?? 0 });
    }
  }

  return {
    total,
    count: paid.length,
    byCategory: [...cats]
      .map(([category, amount]) => ({ category, amount }))
      .sort(
        (a, b) => b.amount - a.amount || (a.category < b.category ? -1 : 1),
      ),
    byDay,
    perPerson: computeBalances(paid)
      .map((b) => ({ userId: b.userId, paid: b.paid, share: b.consumed }))
      .sort((a, b) => b.share - a.share || (a.userId < b.userId ? -1 : 1)),
  };
}
