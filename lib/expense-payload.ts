import {
  convertMinor,
  formatMinor,
  minorDigits,
  toMinor,
} from "./finance/money";
import {
  checkExactSplit,
  splitEqual,
  splitProportional,
  type Allocation,
} from "./finance/split";
import { isEligible, type MembershipPeriod } from "./finance/eligibility";
import type { ExpenseInput } from "./validation/expense";

/** The exact JSON the create_expense / update_expense database functions accept. */
export type ExpensePayload = {
  title: string;
  notes: string;
  category: string;
  occurred_at: string;
  payer_id: string;
  payer_override: boolean;
  amount: number;
  currency: string;
  fx_rate: string | null;
  base_amount: number;
  split_method: "equal" | "exact";
  status: "planned" | "actual";
  allocations: {
    user_id: string;
    amount: number;
    base_amount: number;
    override: boolean;
  }[];
};

export type PayloadResult =
  { ok: true; payload: ExpensePayload } | { ok: false; message: string };

/**
 * Turn form input into minor-unit amounts and exact allocations in both currencies.
 * Used for the live preview in the form and, authoritatively, by the API.
 * Anyone outside their membership time is marked as an override; the database only
 * accepts overrides from an Admin (or ones an Admin already made).
 */
export function buildExpensePayload(
  input: ExpenseInput,
  baseCurrency: string,
  periods: MembershipPeriod[],
): PayloadResult {
  const fail = (message: string): PayloadResult => ({ ok: false, message });
  const cur = input.currency;
  const same = cur === baseCurrency;

  let amount: number;
  try {
    amount = toMinor(input.amount, cur);
  } catch {
    return fail(
      `${cur} amounts can have at most ${minorDigits(cur)} decimal places.`,
    );
  }
  if (amount <= 0) return fail("Enter an amount above zero.");
  if (amount > 900_000_000_000_000) return fail("That amount is too large.");

  const ids = input.participants.map((p) => p.user_id);
  if (new Set(ids).size !== ids.length) return fail("Someone is listed twice.");

  let original: Allocation[];
  if (input.split_method === "equal") {
    original = splitEqual(amount, ids);
  } else {
    original = [];
    for (const p of input.participants) {
      try {
        original.push({
          userId: p.user_id,
          amount: toMinor(p.amount ?? "0", cur),
        });
      } catch {
        return fail(
          `Check each person's share: ${cur} allows ${minorDigits(cur)} decimal places.`,
        );
      }
    }
    const check = checkExactSplit(amount, original);
    if (!check.ok) {
      return fail(
        check.reason === "mismatch" && check.difference > 0
          ? `${formatMinor(check.difference, cur)} still to assign.`
          : check.reason === "mismatch"
            ? `Shares are ${formatMinor(-check.difference, cur)} more than the total.`
            : "Check each person's share.",
      );
    }
  }

  let baseAmount = amount;
  let rate: string | null = null;
  if (!same) {
    if (!input.fx_rate)
      return fail(`Enter how much 1 ${cur} is in ${baseCurrency}.`);
    rate = input.fx_rate;
    try {
      baseAmount = convertMinor(amount, cur, rate, baseCurrency);
    } catch {
      return fail("Enter the rate as a number, like 83.12.");
    }
    if (baseAmount <= 0)
      return fail(`That is less than the smallest ${baseCurrency} unit.`);
  }

  const base = same
    ? original
    : input.split_method === "equal"
      ? splitEqual(baseAmount, ids) // same rule as before: split the converted total equally
      : splitProportional(baseAmount, original);
  const baseOf = new Map(base.map((a) => [a.userId, a.amount]));
  const at = Date.parse(input.occurred_at);
  const allocations: ExpensePayload["allocations"] = [];
  for (const a of original) {
    const baseShare = baseOf.get(a.userId);
    // Never true: `base` is split over the same people as `original`.
    if (baseShare === undefined) return fail("Check each person's share.");
    allocations.push({
      user_id: a.userId,
      amount: a.amount,
      base_amount: baseShare,
      override: !isEligible(periods, a.userId, at),
    });
  }

  return {
    ok: true,
    payload: {
      title: input.title,
      notes: input.notes,
      category: input.category,
      occurred_at: input.occurred_at,
      payer_id: input.payer_id,
      payer_override: !isEligible(periods, input.payer_id, at),
      amount,
      currency: cur,
      fx_rate: rate,
      base_amount: baseAmount,
      split_method: input.split_method,
      status: input.status,
      allocations,
    },
  };
}
