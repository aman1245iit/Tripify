import { io } from "next/cache";
import {
  computeBalances,
  type Balance,
  type LedgerExpense,
} from "@/lib/finance/balances";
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
};

/** Balances and suggestions for a trip, from paid expenses and recorded payments (base currency). */
export async function getTripBalances(tripId: string): Promise<TripBalances> {
  await io();
  const supabase = await createClient();
  const [e, t] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "id, status, cancelled_at, payer_id, base_amount, expense_allocations(user_id, base_amount)",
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
    status: "planned" | "actual";
    cancelled_at: string | null;
    payer_id: string;
    base_amount: number;
    expense_allocations: { user_id: string; base_amount: number }[];
  };
  const rows = e.data as Row[];
  const ledger: LedgerExpense[] = rows.map((r) => ({
    id: r.id,
    status: r.cancelled_at ? "cancelled" : r.status,
    amount: r.base_amount,
    payerId: r.payer_id,
    allocations: r.expense_allocations.map((a) => ({
      userId: a.user_id,
      amount: a.base_amount,
    })),
  }));
  const transfers = t.data as RecordedTransfer[];
  const balances = computeBalances(
    ledger,
    transfers
      .filter((x) => !x.undone_at)
      .map((x) => ({ from: x.from_user, to: x.to_user, amount: x.amount })),
  );
  return {
    balances,
    suggestions: suggestTransfers(balances),
    transfers,
    plannedCount: rows.filter((r) => r.status === "planned" && !r.cancelled_at)
      .length,
  };
}
