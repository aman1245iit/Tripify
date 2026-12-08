import { formatMinor } from "./finance/money";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./validation/expense";

type SpendRow = {
  category: ExpenseCategory;
  base_amount: number; // minor units of the trip's base currency
  status: "planned" | "actual";
  cancelled_at: string | null;
};

/**
 * Spending so far as plain totals for the AI assistant (DECISIONS "AI trip context"): paid total,
 * the top categories, an average per traveller and what is still planned. No names, no per-person
 * figures, so nothing identifies anyone. Amounts come from the deterministic ledger, not the AI.
 */
export function spendingSummary(
  expenses: SpendRow[],
  currency: string,
  travellers: number,
): string {
  const live = expenses.filter((e) => !e.cancelled_at);
  const paid = live.filter((e) => e.status === "actual");
  const planned = live
    .filter((e) => e.status === "planned")
    .reduce((s, e) => s + e.base_amount, 0);
  const total = paid.reduce((s, e) => s + e.base_amount, 0);
  if (!total && !planned) return "Nothing spent or planned yet.";

  const byCat = new Map<ExpenseCategory, number>();
  for (const e of paid)
    byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.base_amount);
  const top = [...byCat]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 3)
    .map(([c, amt]) => `${EXPENSE_CATEGORIES[c]} ${formatMinor(amt, currency)}`)
    .join(", ");

  const parts: string[] = [];
  if (total) {
    const each =
      travellers > 0
        ? `, about ${formatMinor(Math.round(total / travellers), currency)} per traveller`
        : "";
    parts.push(`Paid so far: ${formatMinor(total, currency)} (${top})${each}.`);
  }
  if (planned)
    parts.push(`Planned, not yet paid: ${formatMinor(planned, currency)}.`);
  return parts.join(" ");
}

/** The visitor's date if it is within a day of the server's UTC date (time zones), else the UTC date. */
export function assistantToday(
  clientDay: string | undefined,
  now = Date.now(),
) {
  const utc = new Date(now).toISOString().slice(0, 10);
  if (!clientDay) return utc;
  const diff = Math.abs(Date.parse(clientDay) - Date.parse(utc));
  return diff <= 86_400_000 ? clientDay : utc;
}
