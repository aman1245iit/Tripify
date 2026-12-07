import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { apiError } from "@/lib/api";
import {
  buildExpensePayload,
  type ExpensePayload,
} from "@/lib/expense-payload";
import type { MembershipPeriod } from "@/lib/finance/eligibility";
import { createClient } from "@/lib/supabase/server";
import type { ExpenseCategory, ExpenseInput } from "@/lib/validation/expense";
import { uuidSchema } from "@/lib/validation/trip";
import type { MemberPeriod } from "@/server/trips";

export type ExpenseSummary = {
  id: string;
  title: string;
  category: ExpenseCategory;
  occurred_at: string;
  payer_id: string;
  amount: number;
  currency: string;
  base_amount: number;
  status: "planned" | "actual";
  cancelled_at: string | null;
};

export type ExpenseDetail = ExpenseSummary & {
  trip_id: string;
  notes: string | null;
  payer_override: boolean;
  fx_rate: string | null; // read as text so no precision is lost
  split_method: "equal" | "exact";
  version: number;
  allocations: {
    user_id: string;
    amount: number;
    base_amount: number;
    eligibility_override: boolean;
  }[];
  history: {
    id: number;
    action: string;
    actor_id: string;
    created_at: string;
  }[];
};

const SUMMARY =
  "id, title, category, occurred_at, payer_id, amount, currency, base_amount, status, cancelled_at";

/** A trip's expenses, newest first (RLS: current and former members only). */
export async function listExpenses(tripId: string): Promise<ExpenseSummary[]> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(SUMMARY)
    .eq("trip_id", tripId)
    .order("occurred_at", { ascending: false });
  if (error) throw new Error("Could not load expenses");
  return data as ExpenseSummary[];
}

/** One expense with its shares and history, or null if missing or not visible to the caller. */
export async function getExpense(
  expenseId: string,
): Promise<ExpenseDetail | null> {
  await io();
  if (!uuidSchema.safeParse(expenseId).success) return null;
  const supabase = await createClient();
  const [e, a, h] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        `${SUMMARY}, trip_id, notes, payer_override, fx_rate::text, split_method, version`,
      )
      .eq("id", expenseId)
      .maybeSingle(),
    supabase
      .from("expense_allocations")
      .select("user_id, amount, base_amount, eligibility_override")
      .eq("expense_id", expenseId)
      .order("user_id"),
    supabase
      .from("expense_audit_logs")
      .select("id, action, actor_id, created_at")
      .eq("expense_id", expenseId)
      .order("id"),
  ]);
  if (e.error || a.error || h.error) throw new Error("Could not load expense");
  if (!e.data) return null;
  const row = e.data as Omit<ExpenseDetail, "allocations" | "history">;
  return {
    ...row,
    fx_rate: row.fx_rate === null ? null : trimRate(row.fx_rate),
    allocations: a.data as ExpenseDetail["allocations"],
    history: h.data as ExpenseDetail["history"],
  };
}

/** "83.120000000000" -> "83.12" */
export const trimRate = (rate: string) =>
  rate.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

/** Whether the trip has any expense (base currency is locked once it does). */
export async function hasExpenses(tripId: string): Promise<boolean> {
  await io();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("expenses")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", tripId);
  if (error) throw new Error("Could not load expenses");
  return (count ?? 0) > 0;
}

/** Membership periods in the shape lib/finance expects (epoch ms). */
export async function readPeriods(
  supabase: SupabaseClient,
  tripId: string,
): Promise<MembershipPeriod[] | null> {
  const { data, error } = await supabase
    .from("trip_memberships")
    .select("user_id, joined_at, left_at")
    .eq("trip_id", tripId);
  if (error) return null;
  return data.map((p) => ({
    userId: p.user_id,
    joinedAt: Date.parse(p.joined_at),
    leftAt: p.left_at ? Date.parse(p.left_at) : null,
  }));
}

/**
 * Server-side recomputation of an expense from form input: the trip's base currency and
 * membership periods come from the database, never from the request.
 */
export async function prepareExpense(
  supabase: SupabaseClient,
  tripId: string,
  input: ExpenseInput,
): Promise<{ payload: ExpensePayload } | Response> {
  const { data: trip } = await supabase
    .from("trips")
    .select("base_currency")
    .eq("id", tripId)
    .maybeSingle();
  if (!trip) return apiError(404, "not_found", "Trip not found.");
  const periods = await readPeriods(supabase, tripId);
  if (!periods)
    return apiError(500, "internal", "Something went wrong. Please try again.");
  const r = buildExpensePayload(input, trip.base_currency, periods);
  return r.ok
    ? { payload: r.payload }
    : apiError(422, "validation_failed", r.message);
}

/** Everyone who has ever been in the trip (names) plus periods for eligibility checks. */
export function memberDirectory(periods: MemberPeriod[]) {
  const members = [
    ...new Map(
      periods.map((p) => [p.user_id, { id: p.user_id, name: p.display_name }]),
    ).values(),
  ];
  const finance: MembershipPeriod[] = periods.map((p) => ({
    userId: p.user_id,
    joinedAt: Date.parse(p.joined_at),
    leftAt: p.left_at ? Date.parse(p.left_at) : null,
  }));
  return {
    members,
    finance,
    nameOf: (id: string) =>
      members.find((m) => m.id === id)?.name ?? "Former traveller",
  };
}

/** Whether the expense has a receipt photo (RLS: trip members only). */
export async function hasReceipt(expenseId: string): Promise<boolean> {
  await io();
  const supabase = await createClient();
  const { count } = await supabase
    .from("expense_receipts")
    .select("expense_id", { count: "exact", head: true })
    .eq("expense_id", expenseId);
  return !!count;
}
