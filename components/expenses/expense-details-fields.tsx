import { useSyncExternalStore, type ReactNode } from "react";
import { inputClass, labelClass } from "@/components/ui/styles";
import type { CurrencyOption } from "@/lib/currencies";
import { toLocalInput } from "@/lib/dates";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/validation/expense";

const noop = () => () => {};

/** Amount, currency, category and time. `children` sits after the currency (the exchange rate, when foreign). */
export function ExpenseDetailsFields({
  amount,
  onAmount,
  currency,
  currencies,
  onCurrency,
  category,
  onCategory,
  occurredAt,
  onTime,
  children,
}: {
  amount: string;
  onAmount: (value: string) => void;
  currency: string;
  currencies: CurrencyOption[];
  onCurrency: (code: string) => void;
  category: ExpenseCategory;
  onCategory: (category: ExpenseCategory) => void;
  occurredAt: string;
  /** Receives the local `datetime-local` value. */
  onTime: (local: string) => void;
  children?: ReactNode;
}) {
  // The local time differs between server and browser, so show it only after hydration.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor="amount" className={labelClass}>
          Amount
        </label>
        <input
          id="amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => onAmount(e.target.value)}
          required
          placeholder="0.00"
          className={`${inputClass} tabular-nums`}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="currency" className={labelClass}>
          Currency
        </label>
        <select
          id="currency"
          value={currency}
          onChange={(e) => onCurrency(e.target.value)}
          className={inputClass}
        >
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
      </div>
      {children}
      <div className="space-y-1.5">
        <label htmlFor="category" className={labelClass}>
          Category
        </label>
        <select
          id="category"
          value={category}
          onChange={(e) => onCategory(e.target.value as ExpenseCategory)}
          className={inputClass}
        >
          {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="occurred_at" className={labelClass}>
          Date and time
        </label>
        <input
          id="occurred_at"
          type="datetime-local"
          required
          value={hydrated ? toLocalInput(occurredAt) : ""}
          onChange={(e) => onTime(e.target.value)}
          className={inputClass}
        />
      </div>
    </div>
  );
}
