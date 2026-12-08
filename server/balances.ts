import { io } from "next/cache";
import { cache } from "react";
import {
  tripAnalytics,
  type AnalyticsExpense,
  type TripAnalytics,
} from "@/lib/finance/analytics";
import { computeBalances, type Balance } from "@/lib/finance/balances";
import { suggestTransfers, type Transfer } from "@/lib/finance/settle";
import { createClient } from "@/lib/supabase/server";

export type RecordedTransfer = {
  id: string;
  from_user: string;
  to_user: string;
  amount: number;
  recorded_by: string;
  recorded_at: string;
  undone_at: string | null;
  undone_by: string | null;
};

export type TripBalances = {
  balances: Balance[];
  suggestions: Transfer[];
  transfers: RecordedTransfer[]; // newest first, including undone ones
  plannedCount: number;
  expenses: LedgerRow[]; // every expense with its title, for "how each share was worked out"
};

type LedgerRow = AnalyticsExpense & { title: string };

/** All expenses (base currency) and recorded payments of a trip; read once per request. */
const loadLedger = cache(async (tripId: string) => {
  await io();
  const supabase = await createClient();
  const [e, t] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "id, title, status, cancelled_at, payer_id, base_amount, category, occurred_at, expense_allocations(user_id, base_amount)",
      )
      .eq("trip_id", tripId),
    supabase
      .from("settlement_transfers")
      .select(
        "id, from_user, to_user, amount, recorded_by, recorded_at, undone_at, undone_by",
      )
      .eq("trip_id", tripId)
      .order("recorded_at", { ascending: false }),
  ]);
  if (e.error || t.error) throw new Error("Could not load balances");

  type Row = {
    id: string;
    title: string;
    status: "planned" | "actual";
    cancelled_at: string | null;
    payer_id: string;
    base_amount: number;
    category: string;
    occurred_at: string;
    expense_allocations: { user_id: string; base_amount: number }[];
  };
  const rows = e.data as Row[];
  const expenses: LedgerRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.cancelled_at ? "cancelled" : r.status,
    amount: r.base_amount,
    payerId: r.payer_id,
    category: r.category,
    occurredAt: r.occurred_at,
    allocations: r.expense_allocations.map((a) => ({
      userId: a.user_id,
      amount: a.base_amount,
    })),
  }));
  return {
    expenses,
    transfers: t.data as RecordedTransfer[],
    plannedCount: rows.filter((r) => r.status === "planned" && !r.cancelled_at)
      .length,
  };
});

/** Balances and suggestions, from paid expenses and recorded payments (base currency). */
export async function getTripBalances(tripId: string): Promise<TripBalances> {
  const { expenses, transfers, plannedCount } = await loadLedger(tripId);
  const balances = computeBalances(
    expenses,
    transfers
      .filter((x) => !x.undone_at)
      .map((x) => ({ from: x.from_user, to: x.to_user, amount: x.amount })),
  );
  return {
    balances,
    suggestions: suggestTransfers(balances),
    transfers,
    plannedCount,
    expenses,
  };
}

/** Totals, categories, days and paid-vs-share for the analytics tab and the report. */
export async function getTripAnalytics(tripId: string): Promise<TripAnalytics> {
  return tripAnalytics((await loadLedger(tripId)).expenses);
}
