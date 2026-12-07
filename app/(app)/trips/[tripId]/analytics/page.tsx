import { ChartPie, Download, FileText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarRow,
  CATEGORY_COLORS,
  DayColumns,
  PAID_COLOR,
  SHARE_COLOR,
} from "@/components/analytics/charts";
import { EmptyState } from "@/components/empty-state";
import { buttonSecondary, card } from "@/components/ui/styles";
import { formatMinor } from "@/lib/finance/money";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/validation/expense";
import { getTripAnalytics } from "@/server/balances";
import { memberDirectory } from "@/server/expenses";
import { getTripAccess, listMemberPeriods } from "@/server/trips";

const shortDay = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export default async function AnalyticsPage({
  params,
}: PageProps<"/trips/[tripId]/analytics">) {
  const { tripId } = await params;
  const access = await getTripAccess(tripId);
  if (!access) notFound();
  const { trip } = access;
  const [a, periods] = await Promise.all([
    getTripAnalytics(trip.id),
    listMemberPeriods(trip.id),
  ]);
  const { nameOf } = memberDirectory(periods);
  const money = (v: number) => formatMinor(v, trip.base_currency);

  const exports = (
    <div className="flex flex-wrap gap-2">
      <a
        href={`/api/v1/trips/${trip.id}/export`}
        download
        className={buttonSecondary}
      >
        <Download className="size-4" aria-hidden="true" /> Download CSV
      </a>
      <Link href={`/trips/${trip.id}/report`} className={buttonSecondary}>
        <FileText className="size-4" aria-hidden="true" /> Printable report
      </Link>
    </div>
  );

  if (a.count === 0) {
    return (
      <EmptyState icon={ChartPie} title="No paid expenses yet">
        <p>Totals and charts appear once expenses are marked as paid.</p>
        <div className="mt-4 flex justify-center">{exports}</div>
      </EmptyState>
    );
  }

  const catMax = Math.max(...a.byCategory.map((c) => c.amount));
  const personMax = Math.max(...a.perPerson.flatMap((p) => [p.paid, p.share]));
  const days = a.byDay.map((d) => ({
    ...d,
    label: shortDay.format(new Date(`${d.day}T00:00:00Z`)),
    display: money(d.amount),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-text">Analytics</h2>
        {exports}
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total spent", money(a.total)],
          ["Paid expenses", String(a.count)],
          [
            "Busiest day",
            days.reduce((x, d) => (d.amount > x.amount ? d : x)).label,
          ],
        ].map(([k, v]) => (
          <div key={k} className={card}>
            <dt className="text-sm text-text-secondary">{k}</dt>
            <dd className="mt-1 text-2xl font-bold text-text tabular-nums">
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="-mt-2 text-sm text-text-secondary">
        Paid expenses only, in {trip.base_currency}. Planned and cancelled
        expenses aren&apos;t counted. Days are in UTC.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card} aria-labelledby="by-category">
          <h3 id="by-category" className="font-semibold text-text">
            Spending by category
          </h3>
          <div className="mt-4 space-y-2.5">
            {a.byCategory.map((c) => (
              <BarRow
                key={c.category}
                label={
                  EXPENSE_CATEGORIES[c.category as ExpenseCategory] ??
                  c.category
                }
                value={c.amount}
                display={`${money(c.amount)} · ${Math.round((c.amount / a.total) * 100)}%`}
                max={catMax}
                color={
                  CATEGORY_COLORS[c.category as ExpenseCategory] ??
                  "bg-text-secondary"
                }
              />
            ))}
          </div>
        </section>

        <section className={card} aria-labelledby="per-person">
          <h3 id="per-person" className="font-semibold text-text">
            Paid versus share, per person
          </h3>
          <ul
            className="mt-2 flex gap-4 text-xs text-text-secondary"
            aria-label="Legend"
          >
            <li className="flex items-center gap-1.5">
              <span
                className={`size-2.5 rounded-sm ${PAID_COLOR}`}
                aria-hidden="true"
              />{" "}
              Paid
            </li>
            <li className="flex items-center gap-1.5">
              <span
                className={`size-2.5 rounded-sm ${SHARE_COLOR}`}
                aria-hidden="true"
              />{" "}
              Share
            </li>
          </ul>
          <div className="mt-3 space-y-4">
            {a.perPerson.map((p) => (
              <div key={p.userId} className="space-y-1">
                <p className="text-sm font-medium text-text">
                  {nameOf(p.userId)}
                </p>
                <BarRow
                  label="Paid"
                  value={p.paid}
                  display={money(p.paid)}
                  max={personMax}
                  color={PAID_COLOR}
                />
                <BarRow
                  label="Share"
                  value={p.share}
                  display={money(p.share)}
                  max={personMax}
                  color={SHARE_COLOR}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className={card} aria-labelledby="by-day">
        <h3 id="by-day" className="font-semibold text-text">
          Spending per day
        </h3>
        <div className="mt-4">
          <DayColumns days={days} label="Spending per day" />
        </div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-primary dark:text-text">
            Show as table
          </summary>
          <table className="mt-2 w-full text-left">
            <thead className="text-text-secondary">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {days.map((d) => (
                <tr key={d.day}>
                  <td className="py-1 text-text">{d.label}</td>
                  <td className="py-1 text-right text-text tabular-nums">
                    {d.display}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
    </div>
  );
}
