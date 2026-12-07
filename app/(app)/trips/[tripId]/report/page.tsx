import { notFound } from "next/navigation";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { PrintButton } from "@/components/ui/print-button";
import { formatDay } from "@/lib/dates";
import { formatMinor } from "@/lib/finance/money";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { getTripAnalytics, getTripBalances } from "@/server/balances";
import { listExpenses, memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

const th = "py-1.5 pr-3 text-left font-medium text-text-secondary";
const td = "py-1.5 pr-3 text-text";
const num = "py-1.5 text-right text-text tabular-nums";

/** Print-friendly trip report; the browser's "Save as PDF" makes the PDF (docs/DECISIONS.md "Export"). */
export default async function ReportPage({
  params,
}: PageProps<"/trips/[tripId]/report">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip } = access;
  const [a, b, expenses, periods] = await Promise.all([
    getTripAnalytics(trip.id),
    getTripBalances(trip.id),
    listExpenses(trip.id),
    listMemberPeriods(trip.id),
  ]);
  const { nameOf } = memberDirectory(periods);
  const money = (v: number) => formatMinor(v, trip.base_currency);

  return (
    <article
      className="space-y-8 text-sm print:text-xs"
      aria-labelledby="report"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="report" className="text-lg font-semibold text-text">
            Trip report
          </h2>
          <p className="text-text-secondary">
            {trip.status === "closed"
              ? "Closed trip. "
              : "Trip still open; figures may change. "}
            Amounts in {trip.base_currency}; paid expenses only.
          </p>
        </div>
        <PrintButton />
      </div>
      <h1 className="hidden text-xl font-bold print:block">
        {trip.name}: {trip.origin} → {trip.destination},{" "}
        {formatDay(trip.start_date)} – {formatDay(trip.end_date)}
      </h1>

      <section aria-labelledby="r-summary">
        <h3 id="r-summary" className="mb-2 font-semibold text-text">
          Summary
        </h3>
        <p className="text-text">
          Total spent <strong className="tabular-nums">{money(a.total)}</strong>{" "}
          across {a.count} {a.count === 1 ? "paid expense" : "paid expenses"}.
          {b.plannedCount > 0 && ` ${b.plannedCount} planned not counted.`}
        </p>
      </section>

      <section aria-labelledby="r-people">
        <h3 id="r-people" className="mb-2 font-semibold text-text">
          Per person
        </h3>
        <table className="w-full">
          <thead>
            <tr>
              <th className={th}>Person</th>
              <th className={`${th} text-right`}>Paid</th>
              <th className={`${th} text-right`}>Share</th>
              <th className={`${th} text-right`}>Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {b.balances.map((x) => (
              <tr key={x.userId}>
                <td className={td}>{nameOf(x.userId)}</td>
                <td className={num}>{money(x.paid)}</td>
                <td className={num}>{money(x.consumed)}</td>
                <td className={num}>
                  {x.net > 0
                    ? `Gets back ${money(x.net)}`
                    : x.net < 0
                      ? `Owes ${money(-x.net)}`
                      : "Settled"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-text-secondary">
          Balance includes recorded payments.
        </p>
      </section>

      <section aria-labelledby="r-settle">
        <h3 id="r-settle" className="mb-2 font-semibold text-text">
          Settle up
        </h3>
        {b.suggestions.length === 0 ? (
          <p className="text-text">Everyone is settled up.</p>
        ) : (
          <ul className="list-disc pl-5 text-text">
            {b.suggestions.map((s) => (
              <li key={`${s.from}-${s.to}`}>
                {nameOf(s.from)} pays {nameOf(s.to)}{" "}
                <span className="tabular-nums">{money(s.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="r-cat">
        <h3 id="r-cat" className="mb-2 font-semibold text-text">
          By category
        </h3>
        <table className="w-full">
          <tbody className="divide-y divide-border">
            {a.byCategory.map((c) => (
              <tr key={c.category}>
                <td className={td}>
                  {EXPENSE_CATEGORIES[
                    c.category as keyof typeof EXPENSE_CATEGORIES
                  ] ?? c.category}
                </td>
                <td className={num}>{money(c.amount)}</td>
                <td className={`${num} w-16`}>
                  {a.total ? Math.round((c.amount / a.total) * 100) : 0}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="r-exp">
        <h3 id="r-exp" className="mb-2 font-semibold text-text">
          All expenses
        </h3>
        <table className="w-full">
          <thead>
            <tr>
              <th className={th}>When</th>
              <th className={th}>Title</th>
              <th className={th}>Paid by</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...expenses].reverse().map((e) => (
              <tr
                key={e.id}
                className={
                  e.cancelled_at ? "text-text-secondary line-through" : ""
                }
              >
                <td className={td}>
                  <LocalDateTime iso={e.occurred_at} />
                </td>
                <td className={td}>{e.title}</td>
                <td className={td}>{nameOf(e.payer_id)}</td>
                <td className={td}>
                  {e.cancelled_at
                    ? "Cancelled"
                    : e.status === "actual"
                      ? "Paid"
                      : "Planned"}
                </td>
                <td className={num}>
                  {money(e.base_amount)}
                  {e.currency !== trip.base_currency && (
                    <span className="block text-text-secondary">
                      {formatMinor(e.amount, e.currency)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {b.transfers.some((t) => !t.undone_at) && (
        <section aria-labelledby="r-pay">
          <h3 id="r-pay" className="mb-2 font-semibold text-text">
            Recorded payments
          </h3>
          <ul className="list-disc pl-5 text-text">
            {b.transfers
              .filter((t) => !t.undone_at)
              .map((t) => (
                <li key={t.id}>
                  {nameOf(t.from_user)} paid {nameOf(t.to_user)}{" "}
                  <span className="tabular-nums">{money(t.amount)}</span> (
                  <LocalDateTime iso={t.recorded_at} />)
                </li>
              ))}
          </ul>
        </section>
      )}
    </article>
  );
}
