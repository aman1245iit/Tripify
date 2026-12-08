import type { Balance } from "./balances";
import type { UserId } from "./split";

export type Transfer = { from: UserId; to: UserId; amount: number };

/** Exact search is O(n·2^n): instant up to this many people with a non-zero balance. */
const EXACT_LIMIT = 16;

/**
 * Suggested transfers, using the fewest payments possible.
 * The minimum is n − g, where n is the number of people with a non-zero balance and
 * g is the largest number of groups they split into whose balances each sum to zero
 * (each group settles internally in size − 1 payments). Found exactly by a bitmask search;
 * when the plain greedy result already reaches it, the greedy result is returned unchanged.
 * Deterministic, conserves totals; circular debts disappear because only net positions are settled.
 * shortcut: above EXACT_LIMIT people owing or owed, falls back to greedy (at most n−1 payments).
 */
export function suggestTransfers(balances: Balance[]): Transfer[] {
  const total = balances.reduce((s, b) => s + b.net, 0);
  if (total !== 0) throw new RangeError("Net balances must sum to zero");

  const open = balances
    .filter((b) => b.net !== 0)
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
  const greedyResult = greedy(open);
  if (open.length > EXACT_LIMIT) return greedyResult;

  const groups = zeroSumGroups(open);
  if (greedyResult.length === open.length - groups.length) return greedyResult;
  return groups.flatMap(greedy);
}

/** Largest debtor pays largest creditor, ties by user ID; at most n−1 payments. */
function greedy(balances: Balance[]): Transfer[] {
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

/**
 * Splits non-zero balances into the most groups that each sum to zero.
 * best[mask] = most zero-sum prefixes over any ordering of the people in mask;
 * the ordering that achieves best[full] is cut at each zero prefix sum.
 */
function zeroSumGroups(open: Balance[]): Balance[][] {
  const n = open.length;
  const full = (1 << n) - 1;
  const sum = new Array<number>(full + 1).fill(0);
  const best = new Array<number>(full + 1).fill(0);
  for (let mask = 1; mask <= full; mask++) {
    const low = mask & -mask;
    sum[mask] = sum[mask ^ low] + open[31 - Math.clz32(low)].net;
    let most = 0;
    for (let i = 0; i < n; i++)
      if (mask & (1 << i)) most = Math.max(most, best[mask ^ (1 << i)]);
    best[mask] = most + (sum[mask] === 0 ? 1 : 0);
  }

  // Walk back from the full set, removing a person that keeps the optimum each step.
  const order: number[] = [];
  for (let mask = full; mask;) {
    const target = best[mask] - (sum[mask] === 0 ? 1 : 0);
    let i = 0;
    while (!(mask & (1 << i)) || best[mask ^ (1 << i)] !== target) i++;
    order.push(i);
    mask ^= 1 << i;
  }
  order.reverse();

  const groups: Balance[][] = [];
  let current: Balance[] = [];
  let running = 0;
  for (const i of order) {
    current.push(open[i]);
    running += open[i].net;
    if (running === 0) {
      groups.push(current);
      current = [];
    }
  }
  return groups;
}
