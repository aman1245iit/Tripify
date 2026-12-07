import { Plus, Receipt } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { buttonPrimary, card, focusRing } from "@/components/ui/styles";
import { formatMinor } from "@/lib/finance/money";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { listExpenses, memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

const badge = "rounded-full px-2 py-0.5 text-xs font-medium";

export default async function ExpensesPage({
  params,
}: PageProps<"/trips/[tripId]/expenses">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip, isActiveMember } = access;
  const [expenses, periods] = await Promise.all([
    listExpenses(trip.id),
    listMemberPeriods(trip.id),
  ]);
  const { nameOf } = memberDirectory(periods);
  const spent = expenses
    .filter((e) => e.status === "actual" && !e.cancelled_at)
    .reduce((s, e) => s + e.base_amount, 0);

  const add = isActiveMember && (
    <Link href={`/trips/${trip.id}/expenses/new`} className={buttonPrimary}>
      <Plus className="size-4" aria-hidden="true" /> Add expense
    </Link>
  );

  if (expenses.length === 0) {
    return (
      <EmptyState icon={Receipt} title="No expenses yet">
        <p>Add what the group spends, who paid and who shares it.</p>
        {add && <div className="mt-4 flex justify-center">{add}</div>}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text">Expenses</h2>
          <p className="text-sm text-text-secondary tabular-nums">
            Paid so far:{" "}
            <span className="font-semibold text-text">
              {formatMinor(spent, trip.base_currency)}
            </span>
          </p>
        </div>
        {add}
      </div>
      <ul className={`${card} divide-y divide-border p-0 sm:p-0`}>
        {expenses.map((e) => {
          const cancelled = !!e.cancelled_at;
          return (
            <li key={e.id}>
              <Link
                href={`/trips/${trip.id}/expenses/${e.id}`}
                className={`flex items-start justify-between gap-4 px-5 py-4 hover:bg-background ${focusRing}`}
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-text">
                    <span className={cancelled ? "line-through" : ""}>
                      {e.title}
                    </span>
                    {e.status === "planned" && !cancelled && (
                      <span
                        className={`${badge} border border-border text-text-secondary`}
                      >
                        Planned
                      </span>
                    )}
                    {cancelled && (
                      <span
                        className={`${badge} bg-background text-text-secondary`}
                      >
                        Cancelled
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-text-secondary">
                    {EXPENSE_CATEGORIES[e.category]} · Paid by{" "}
                    {nameOf(e.payer_id)} · <LocalDateTime iso={e.occurred_at} />
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p
                    className={`font-semibold text-text ${cancelled ? "line-through" : ""}`}
                  >
                    {formatMinor(e.amount, e.currency)}
                  </p>
                  {e.currency !== trip.base_currency && (
                    <p className="text-sm text-text-secondary">
                      {formatMinor(e.base_amount, trip.base_currency)}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
