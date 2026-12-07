import { assertMinor } from "./money";
import { checkExactSplit, type Allocation, type UserId } from "./split";

export type ExpenseStatus = "planned" | "actual" | "cancelled";

/** An expense already expressed in the trip's base currency (minor units). */
export type LedgerExpense = {
  id: string;
  status: ExpenseStatus;
  amount: number;
  payerId: UserId;
  allocations: Allocation[];
};

export type Balance = {
  userId: UserId;
  paid: number;
  consumed: number;
  net: number;
}; // net > 0: is owed

/** Running balances. Only actual expenses count; planned and cancelled ones are ignored. */
export function computeBalances(expenses: LedgerExpense[]): Balance[] {
  const map = new Map<UserId, Balance>();
  const get = (userId: UserId) => {
    let b = map.get(userId);
    if (!b) map.set(userId, (b = { userId, paid: 0, consumed: 0, net: 0 }));
    return b;
  };

  for (const e of expenses) {
    if (e.status !== "actual") continue;
    assertMinor(e.amount, `expense ${e.id} amount`);
    const check = checkExactSplit(e.amount, e.allocations);
    if (!check.ok)
      throw new RangeError(
        `Expense ${e.id} allocations do not reconcile (${check.reason})`,
      );
    get(e.payerId).paid += e.amount;
    for (const a of e.allocations) get(a.userId).consumed += a.amount;
  }

  const balances = [...map.values()].sort((a, b) =>
    a.userId < b.userId ? -1 : 1,
  );
  for (const b of balances) b.net = b.paid - b.consumed;
  return balances;
}
