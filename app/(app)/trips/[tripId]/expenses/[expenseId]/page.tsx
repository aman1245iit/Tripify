import { CheckCircle2, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReceiptPanel } from "@/components/expenses/receipt-panel";
import { ExpenseStatusActions } from "@/components/expenses/expense-status-actions";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { buttonPrimary, buttonSecondary, card } from "@/components/ui/styles";
import { formatMinor } from "@/lib/finance/money";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { hasReceipt, getExpense, memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

const ACTIONS: Record<string, string> = {
  create: "Added",
  update: "Edited",
  mark_actual: "Marked as paid",
  cancel: "Cancelled",
  restore: "Restored",
};
const badge = "rounded-full px-2 py-0.5 text-xs font-medium";

export default async function ExpensePage({
  params,
}: PageProps<"/trips/[tripId]/expenses/[expenseId]">) {
  const { tripId, expenseId } = await params;
  const [access, e] = await Promise.all([
    getTripAccess(tripId),
    getExpense(expenseId),
  ]);
  if (!access || !e || e.trip_id !== access.trip.id) notFound();
  const { trip, userId, isAdmin, canChange } = access;
  const [periods, receipt] = await Promise.all([
    listMemberPeriods(trip.id),
    hasReceipt(e.id),
  ]);
  const { nameOf } = memberDirectory(periods);

  const base = trip.base_currency;
  const foreign = e.currency !== base;
  const cancelled = !!e.cancelled_at;
  const canEdit = canChange && (isAdmin || e.payer_id === userId);
  const edit = `/trips/${trip.id}/expenses/${e.id}/edit`;

  const rows: [string, React.ReactNode][] = [
    ["Category", EXPENSE_CATEGORIES[e.category]],
    ["Date", <LocalDateTime key="d" iso={e.occurred_at} />],
    [
      "Paid by",
      `${nameOf(e.payer_id)}${e.payer_override ? " (Admin override)" : ""}`,
    ],
    ["Split", e.split_method === "equal" ? "Equally" : "Exact amounts"],
  ];
  if (foreign)
    rows.push(["Exchange rate", `1 ${e.currency} = ${e.fx_rate} ${base}`]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <section className={card} aria-labelledby="expense-title">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="expense-title"
                className="flex flex-wrap items-center gap-2 text-xl font-semibold text-text"
              >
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
              </h2>
              {e.status === "planned" && !cancelled && (
                <p className="mt-1 text-sm text-text-secondary">
                  Not counted in balances until it is marked as paid.
                </p>
              )}
            </div>
            <div className="text-right tabular-nums">
              <p className="text-2xl font-bold text-text">
                {formatMinor(e.amount, e.currency)}
              </p>
              {foreign && (
                <p className="text-sm text-text-secondary">
                  {formatMinor(e.base_amount, base)}
                </p>
              )}
            </div>
          </div>
          <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-text-secondary">{k}</dt>
                <dd className="font-medium text-text">{v}</dd>
              </div>
            ))}
          </dl>
          {e.notes && (
            <p className="mt-4 whitespace-pre-line text-sm text-text">
              {e.notes}
            </p>
          )}
          <div className="mt-5">
            <ReceiptPanel
              expenseId={e.id}
              hasReceipt={receipt}
              canEdit={canEdit}
            />
          </div>
          {canEdit && (
            <div className="mt-6 flex flex-wrap gap-2">
              {!cancelled && e.status === "planned" && (
                <Link href={`${edit}?actual=1`} className={buttonPrimary}>
                  <CheckCircle2 className="size-4" aria-hidden="true" /> Mark as
                  paid
                </Link>
              )}
              {!cancelled && (
                <Link href={edit} className={buttonSecondary}>
                  <Pencil className="size-4" aria-hidden="true" /> Edit
                </Link>
              )}
              <ExpenseStatusActions
                expenseId={e.id}
                version={e.version}
                cancelled={cancelled}
              />
            </div>
          )}
        </section>

        <section className={card} aria-labelledby="shares">
          <h2 id="shares" className="text-lg font-semibold text-text">
            Who shares it
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {e.allocations.map((a) => (
              <li
                key={a.user_id}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <span className="text-text">
                  {nameOf(a.user_id)}
                  {a.user_id === userId && (
                    <span className="text-text-secondary"> (you)</span>
                  )}
                  {a.eligibility_override && (
                    <span className="block text-xs text-text-secondary">
                      Included by Admin override
                    </span>
                  )}
                </span>
                <span className="text-right tabular-nums">
                  <span className="font-medium text-text">
                    {formatMinor(a.amount, e.currency)}
                  </span>
                  {foreign && (
                    <span className="block text-sm text-text-secondary">
                      {formatMinor(a.base_amount, base)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={`${card} h-fit`} aria-labelledby="history">
        <h2 id="history" className="text-lg font-semibold text-text">
          History
        </h2>
        <ol className="mt-3 space-y-3">
          {e.history.map((h) => (
            <li key={h.id} className="text-sm">
              <p className="font-medium text-text">
                {ACTIONS[h.action] ?? h.action} by {nameOf(h.actor_id)}
              </p>
              <p className="text-text-secondary">
                <LocalDateTime iso={h.created_at} />
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
