import { card } from "@/components/ui/styles";
import {
  SAMPLE_EXPENSES,
  SAMPLE_MEMBERS,
  sampleAnalytics,
} from "@/lib/sample-trip";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { h3, money, name } from "./sample-trip-shared";

/** Each expense with who shares it, then the trip totals. */
export function SampleExpenses() {
  const a = sampleAnalytics;
  return (
    <>
      <div className={`${card} overflow-x-auto`}>
        <h3 className={h3}>Expenses and who shares them</h3>
        <table className="mt-3 w-full min-w-xl text-left text-sm">
          <thead className="text-text-secondary">
            <tr>
              <th className="py-1 font-medium">Expense</th>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 font-medium">Paid by</th>
              <th className="py-1 text-right font-medium">Amount</th>
              <th className="py-1 pl-4 font-medium">Split equally</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-text">
            {SAMPLE_EXPENSES.map((e) => (
              <tr key={e.id}>
                <td className="py-2">
                  {e.title}
                  <span className="block text-xs text-text-secondary">
                    {EXPENSE_CATEGORIES[e.category]}
                    {e.fixed ? " · fixed cost entered up front" : ""}
                  </span>
                </td>
                <td className="py-2">Day {e.day}</td>
                <td className="py-2">{name(e.payerId)}</td>
                <td className="py-2 text-right tabular-nums">
                  {money(e.amount)}
                </td>
                <td className="py-2 pl-4">
                  {e.allocations
                    .map((x) => `${name(x.userId)} ${money(x.amount)}`)
                    .join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total trip cost", money(a.total)],
          ["Expenses", String(a.count)],
          ["Travellers", String(SAMPLE_MEMBERS.length)],
        ].map(([k, v]) => (
          <div key={k} className={card}>
            <dt className="text-sm text-text-secondary">{k}</dt>
            <dd className="mt-1 text-2xl font-bold text-text tabular-nums">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
