import { labelClass, inputClass } from "@/components/ui/styles";
import type { PayloadResult } from "@/lib/expense-payload";
import { formatMinor } from "@/lib/finance/money";

type Member = { id: string; name: string };

/**
 * Who shares the expense and how (UX_FLOWS §9). Shows each person's equal share from the same
 * calculation the server repeats, and explains anyone outside their membership time.
 */
export function SplitField({
  members,
  userId,
  isAdmin,
  currency,
  baseCurrency,
  split,
  onSplit,
  selected,
  onToggle,
  shares,
  onShare,
  eligible,
  canInclude,
  preview,
}: {
  members: Member[];
  userId: string;
  isAdmin: boolean;
  currency: string;
  baseCurrency: string;
  split: "equal" | "exact";
  onSplit: (split: "equal" | "exact") => void;
  selected: string[];
  onToggle: (id: string, on: boolean) => void;
  shares: Record<string, string>;
  onShare: (id: string, amount: string) => void;
  eligible: (id: string) => boolean;
  canInclude: (id: string) => boolean;
  preview: PayloadResult | null;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className={labelClass}>Split</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
        {(["equal", "exact"] as const).map((m) => (
          <label key={m} className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="split"
              className="size-4 accent-primary"
              checked={split === m}
              onChange={() => onSplit(m)}
            />
            {m === "equal" ? "Equally" : "Exact amounts"}
          </label>
        ))}
      </div>
      <ul className="divide-y divide-border rounded-md border border-border">
        {members.map((m) => {
          const on = selected.includes(m.id);
          const allowed = canInclude(m.id) || on;
          const share = preview?.ok
            ? preview.payload.allocations.find((a) => a.user_id === m.id)
            : undefined;
          return (
            <li
              key={m.id}
              className="flex flex-wrap items-center gap-3 px-3 py-2.5"
            >
              <label
                className={`flex min-w-0 flex-1 items-center gap-3 ${allowed ? "" : "opacity-60"}`}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={on}
                  disabled={!allowed}
                  onChange={(e) => onToggle(m.id, e.target.checked)}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-text">
                    {m.name}
                    {m.id === userId ? " (you)" : ""}
                  </span>
                  {!eligible(m.id) && (
                    <span className="block text-xs text-text-secondary">
                      Not on the trip at this time
                      {isAdmin ? " — including them is an Admin override" : ""}
                    </span>
                  )}
                </span>
              </label>
              {on && split === "exact" && (
                <input
                  aria-label={`${m.name}'s share in ${currency}`}
                  inputMode="decimal"
                  value={shares[m.id] ?? ""}
                  onChange={(e) => onShare(m.id, e.target.value)}
                  placeholder="0.00"
                  className={`${inputClass} w-28 text-right tabular-nums`}
                />
              )}
              {on && split === "equal" && share && (
                <span className="text-sm text-text tabular-nums">
                  {formatMinor(share.amount, currency)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="text-sm text-text-secondary">
        {preview && !preview.ok
          ? preview.message
          : preview?.ok && currency !== baseCurrency
            ? `${formatMinor(preview.payload.amount, currency)} = ${formatMinor(preview.payload.base_amount, baseCurrency)}`
            : ""}
      </p>
    </fieldset>
  );
}
