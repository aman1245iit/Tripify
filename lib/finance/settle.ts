import type { Balance } from "./balances";
import type { UserId } from "./split";

export type Transfer = { from: UserId; to: UserId; amount: number };

/**
 * Suggested transfers: repeatedly match the largest debtor with the largest creditor
 * (ties broken by user ID). Deterministic, conserves totals, and needs at most n-1 transfers;
 * circular debts disappear because only net positions are settled.
 * shortcut: greedy, not the proven minimum transfer count (NP-hard); revisit if users report extra transfers.
 */
export function suggestTransfers(balances: Balance[]): Transfer[] {
  const total = balances.reduce((s, b) => s + b.net, 0);
  if (total !== 0) throw new RangeError("Net balances must sum to zero");

  const order = (
    a: { id: UserId; amt: number },
    b: { id: UserId; amt: number },
  ) => b.amt - a.amt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const creditors = balances
    .filter((b) => b.net > 0)
    .map((b) => ({ id: b.userId, amt: b.net }));
  const debtors = balances
    .filter((b) => b.net < 0)
    .map((b) => ({ id: b.userId, amt: -b.net }));

  const transfers: Transfer[] = [];
  while (creditors.length && debtors.length) {
    creditors.sort(order);
    debtors.sort(order);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.amt, d.amt);
    transfers.push({ from: d.id, to: c.id, amount });
    c.amt -= amount;
    d.amt -= amount;
    if (c.amt === 0) creditors.shift();
    if (d.amt === 0) debtors.shift();
  }
  return transfers;
}
