"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  buttonPrimary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";
import type { CurrencyOption } from "@/lib/currencies";
import { tripSchema, type TripInput } from "@/lib/validation/trip";

type Field = keyof TripInput;

/** Create (no tripId) or edit a trip. Validates with the same schema the server uses. */
export function TripForm({
  tripId,
  initial,
  currencies,
  currencyLocked = false,
}: {
  tripId?: string;
  /** Edit: the saved trip. Create: optional suggestions, e.g. from "Plan a trip here". */
  initial?: Partial<TripInput>;
  currencies: CurrencyOption[];
  /** The trip has expenses, so the base currency can't change (docs/DECISIONS.md). */
  currencyLocked?: boolean;
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = tripSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as Field;
        next[key] ??= issue.message;
      }
      setErrors(next);
      setFormError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    setStatus("saving");
    const r = tripId
      ? await apiCall(`/api/v1/trips/${tripId}`, "PATCH", parsed.data)
      : await apiCall<{ id: string }>("/api/v1/trips", "POST", parsed.data);
    if (!r.ok) {
      setFormError(r.message);
      setStatus("idle");
      return;
    }
    if (tripId) {
      setStatus("saved");
      router.refresh();
    } else {
      router.push(`/trips/${(r.data as { id: string }).id}`);
    }
  }

  const field = (
    name: Field,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div className="space-y-1.5">
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        defaultValue={initial?.[name]}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        className={inputClass}
        {...props}
      />
      {errors[name] && (
        <p id={`${name}-error`} className={errorText}>
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="space-y-5"
      onChange={() => setStatus("idle")}
    >
      {field("name", "Trip name", {
        required: true,
        maxLength: 120,
        placeholder: "e.g. Rajasthan road trip",
      })}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("origin", "Starting from", { required: true, maxLength: 120 })}
        {field("destination", "Destination", {
          required: true,
          maxLength: 120,
        })}
        {field("start_date", "Start date", { type: "date", required: true })}
        {field("end_date", "End date", { type: "date", required: true })}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="base_currency" className={labelClass}>
          Base currency
        </label>
        <select
          id="base_currency"
          name="base_currency"
          defaultValue={initial?.base_currency ?? "INR"}
          aria-invalid={errors.base_currency ? true : undefined}
          aria-describedby={
            errors.base_currency ? "base_currency-error" : "base_currency-hint"
          }
          className={`${inputClass} sm:max-w-sm`}
        >
          {(currencyLocked
            ? currencies.filter((c) => c.code === initial?.base_currency)
            : currencies
          ).map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
        {errors.base_currency ? (
          <p id="base_currency-error" className={errorText}>
            {errors.base_currency}
          </p>
        ) : (
          <p id="base_currency-hint" className="text-sm text-text-secondary">
            {currencyLocked
              ? "Locked because this trip already has expenses."
              : "Totals and balances are shown in this currency."}
          </p>
        )}
      </div>

      {formError && (
        <p role="alert" className={errorText}>
          {formError}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          className={buttonPrimary}
          disabled={status === "saving"}
          aria-busy={status === "saving"}
        >
          {status === "saving"
            ? "Saving…"
            : tripId
              ? "Save changes"
              : "Create trip"}
        </button>
        <span aria-live="polite" className="text-sm font-medium text-text">
          {status === "saved" ? "Saved" : ""}
        </span>
      </div>
    </form>
  );
}
