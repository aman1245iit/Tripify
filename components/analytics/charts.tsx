import type { ExpenseCategory } from "@/lib/validation/expense";

// Fixed colour per category (docs/DECISIONS.md "Analytics"). Validated with the dataviz palette
// checker against Tripify's light (#ffffff) and dark (#192530) surfaces: CVD and normal-vision
// separation pass; several light steps are under 3:1, so every bar carries a visible text label.
export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  stay: "bg-[#257de0] dark:bg-[#338ced]",
  food: "bg-[#f47230] dark:bg-[#e76624]",
  transport: "bg-[#00b894] dark:bg-[#00a888]",
  activities: "bg-[#f2a600] dark:bg-[#d28e05]",
  shopping: "bg-[#ee7fac] dark:bg-[#e24d8b]",
  other: "bg-[#008a17] dark:bg-[#0aac23]",
};
export const PAID_COLOR = CATEGORY_COLORS.stay;
export const SHARE_COLOR = CATEGORY_COLORS.food;

const pct = (v: number, max: number) =>
  max > 0 ? `${(v / max) * 100}%` : "0%";

/** One labelled horizontal bar row: label, thin bar, value text (text inks, never the bar colour). */
export function BarRow({
  label,
  value,
  display,
  max,
  color,
}: {
  label: string;
  value: number;
  display: string;
  max: number;
  color: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(5rem,9rem)_1fr_auto] items-center gap-3 text-sm">
      <span className="truncate text-text">{label}</span>
      <span className="h-3 rounded-r bg-border/40" aria-hidden="true">
        <span
          className={`block h-3 min-w-0.5 rounded-r ${color}`}
          style={{ width: pct(value, max) }}
          title={`${label}: ${display}`}
        />
      </span>
      <span className="text-right font-medium text-text tabular-nums">
        {display}
      </span>
    </div>
  );
}

/** Vertical columns for a single series over days; table alternative is rendered by the page. */
export function DayColumns({
  days,
  label,
}: {
  days: { day: string; amount: number; label: string; display: string }[];
  label: string;
}) {
  const max = Math.max(...days.map((d) => d.amount), 0);
  const step = Math.ceil(days.length / 8); // at most ~8 axis labels
  return (
    <figure aria-label={label}>
      <div
        className="flex h-40 items-end gap-0.5 border-b border-border"
        aria-hidden="true"
      >
        {days.map((d) => (
          <div
            key={d.day}
            className="group relative flex h-full flex-1 items-end"
          >
            <span
              className={`block w-full rounded-t ${PAID_COLOR} ${d.amount === 0 ? "h-0" : "min-h-0.5"} group-hover:opacity-80`}
              style={{ height: pct(d.amount, max) }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border border-border bg-surface-elevated px-2 py-1 text-xs whitespace-nowrap text-text shadow-sm group-hover:block">
              {d.label}: {d.display}
            </span>
          </div>
        ))}
      </div>
      <div
        className="mt-1 flex gap-0.5 text-xs text-text-secondary"
        aria-hidden="true"
      >
        {days.map((d, i) => (
          <span key={d.day} className="flex-1 truncate text-center">
            {i % step === 0 ? d.label : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
