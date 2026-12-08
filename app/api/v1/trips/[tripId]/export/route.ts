import { apiError, notFound } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { toDecimal } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/validation/expense";
import { memberDirectory, trimRate } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

/**
 * CSV of all expenses, one column per person's share (base currency).
 * Any current or former member; generated on demand, nothing stored (docs/DECISIONS.md "Export").
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/v1/trips/[tripId]/export">,
) {
  const { tripId } = await ctx.params;
  const access = await getTripAccess(tripId);
  if (!access) return notFound("Trip not found.");
  const { trip } = access;

  const supabase = await createClient();
  const [{ data, error }, periods] = await Promise.all([
    supabase
      .from("expenses")
      .select(
        "occurred_at, title, category, status, cancelled_at, payer_id, amount, currency, fx_rate::text, base_amount, split_method, expense_allocations(user_id, base_amount)",
      )
      .eq("trip_id", trip.id)
      .order("occurred_at"),
    listMemberPeriods(trip.id),
  ]);
  if (error) return apiError(500, "server_error", "Could not export expenses.");
  const { members, nameOf } = memberDirectory(periods);
  const base = trip.base_currency;

  type Row = {
    occurred_at: string;
    title: string;
    category: ExpenseCategory;
    status: "planned" | "actual";
    cancelled_at: string | null;
    payer_id: string;
    amount: number;
    currency: string;
    fx_rate: string | null;
    base_amount: number;
    split_method: string;
    expense_allocations: { user_id: string; base_amount: number }[];
  };
  const rows = (data as Row[]).map((e) => {
    const share = new Map(
      e.expense_allocations.map((a) => [a.user_id, a.base_amount]),
    );
    return [
      e.occurred_at,
      e.title,
      EXPENSE_CATEGORIES[e.category] ?? e.category,
      e.cancelled_at ? "Cancelled" : e.status === "actual" ? "Paid" : "Planned",
      nameOf(e.payer_id),
      toDecimal(e.amount, e.currency),
      e.currency,
      e.fx_rate ? trimRate(e.fx_rate) : "",
      toDecimal(e.base_amount, base),
      e.split_method,
      ...members.map((m) => {
        const amount = share.get(m.id);
        return amount === undefined ? "" : toDecimal(amount, base);
      }),
    ];
  });
  const header = [
    "Date (UTC)",
    "Title",
    "Category",
    "Status",
    "Paid by",
    "Amount",
    "Currency",
    "Exchange rate",
    `Amount (${base})`,
    "Split",
    ...members.map((m) => `${m.name} share (${base})`),
  ];
  const slug =
    trip.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "trip";
  // BOM so spreadsheet apps read names and symbols as UTF-8.
  return new Response("\uFEFF" + toCsv([header, ...rows]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tripify-${slug}-expenses.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
