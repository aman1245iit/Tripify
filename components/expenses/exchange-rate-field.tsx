import {
  buttonSecondary,
  inputClass,
  labelClass,
} from "@/components/ui/styles";

/** "1 USD = [rate] INR" with a reference-rate button (DECISIONS "FX provider"); the rate is locked on save. */
export function ExchangeRateField({
  currency,
  baseCurrency,
  value,
  onChange,
  note,
  busy,
  onFetch,
}: {
  currency: string;
  baseCurrency: string;
  value: string;
  onChange: (rate: string) => void;
  note: string | null;
  busy: boolean;
  onFetch: () => void;
}) {
  return (
    <div className="space-y-1.5 sm:col-span-2">
      <label htmlFor="fx_rate" className={labelClass}>
        Exchange rate
      </label>
      <div className="flex items-center gap-2 text-sm text-text">
        <span className="shrink-0">1 {currency} =</span>
        <input
          id="fx_rate"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby="fx_rate-hint"
          placeholder="83.12"
          className={`${inputClass} max-w-40 tabular-nums`}
        />
        <span className="shrink-0">{baseCurrency}</span>
        <button
          type="button"
          className={`${buttonSecondary} px-2.5 py-1 text-sm`}
          disabled={busy}
          aria-busy={busy}
          onClick={onFetch}
        >
          {busy ? "Fetching…" : "Use reference rate"}
        </button>
      </div>
      {note && (
        <p role="status" className="text-sm text-text">
          {note}
        </p>
      )}
      <p id="fx_rate-hint" className="text-sm text-text-secondary">
        Use the rate you actually paid at. It is locked with this expense.
      </p>
    </div>
  );
}
