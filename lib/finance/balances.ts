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

/** A payment someone reported making to settle up (base currency minor units). */
export type RecordedPayment = { from: UserId; to: UserId; amount: number };

export type Balance = {
  userId: UserId;
  paid: number; // expenses they paid for
  consumed: number; // their shares of expenses
  sent: number; // recorded payments they made
  received: number; // recorded payments they got
  net: number;
}; // net > 0: is owed

/**
 * Running balances: net = paid − consumed + sent − received (docs/DECISIONS.md "Recorded payments").
 * Only actual expenses count; planned and cancelled ones are ignored.
 */
export function computeBalances(
  expenses: LedgerExpense[],
  payments: RecordedPayment[] = [],
): Balance[] {
  const map = new Map<UserId, Balance>();
  const get = (userId: UserId) => {
    let b = map.get(userId);
    if (!b)
      map.set(
        userId,
        (b = { userId, paid: 0, consumed: 0, sent: 0, received: 0, net: 0 }),
      );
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

  for (const p of payments) {
    assertMinor(p.amount, "payment amount");
    if (p.amount <= 0 || p.from === p.to)
      throw new RangeError("Invalid recorded payment");
    get(p.from).sent += p.amount;
    get(p.to).received += p.amount;
  }

  const balances = [...map.values()].sort((a, b) =>
    a.userId < b.userId ? -1 : 1,
  );
  for (const b of balances) b.net = b.paid - b.consumed + b.sent - b.received;
  return balances;
}
