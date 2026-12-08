import {
  BarRow,
  CATEGORY_COLORS,
  DayColumns,
} from "@/components/analytics/charts";
import { card } from "@/components/ui/styles";
import { sampleAnalytics, sampleByDay } from "@/lib/sample-trip";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expense";
import { h3, money } from "./sample-trip-shared";

/** Spending by category and per day, each with a text version. */
export function SampleCharts() {
  const a = sampleAnalytics;
  const catMax = Math.max(...a.byCategory.map((c) => c.amount));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className={card}>
        <h3 className={h3}>Spending by category</h3>
        <div className="mt-4 space-y-2.5">
          {a.byCategory.map((c) => (
            <BarRow
              key={c.category}
              label={
                EXPENSE_CATEGORIES[
                  c.category as keyof typeof EXPENSE_CATEGORIES
                ]
              }
              value={c.amount}
              display={`${money(c.amount)} · ${Math.round((c.amount / a.total) * 100)}%`}
              max={catMax}
              color={
                CATEGORY_COLORS[c.category as keyof typeof CATEGORY_COLORS]
              }
            />
          ))}
        </div>
      </div>

      <div className={card}>
        <h3 className={h3}>Spending per day</h3>
        <div className="mt-4">
          <DayColumns
            days={sampleByDay.map((d) => ({
              ...d,
              display: money(d.amount),
            }))}
            label="Spending per day"
          />
        </div>
        <p className="mt-2 text-sm text-text-secondary">
          {sampleByDay
            .filter((d) => d.amount > 0)
            .map((d) => `${d.label}: ${money(d.amount)}`)
            .join(" · ")}
          ; other days {money(0)}.
        </p>
      </div>
    </div>
  );
}
