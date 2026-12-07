"use client";

import { ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import { apiCall, apiUpload } from "@/lib/api-client";
import type { CurrencyOption } from "@/lib/currencies";
import { formatDay, toLocalInput } from "@/lib/dates";
import { buildExpensePayload } from "@/lib/expense-payload";
import {
  defaultParticipants,
  isEligible,
  type MembershipPeriod,
} from "@/lib/finance/eligibility";
import { formatMinor, toDecimal } from "@/lib/finance/money";
import {
  EXPENSE_CATEGORIES,
  expenseInputSchema,
  type ExpenseCategory,
} from "@/lib/validation/expense";
import type { ReceiptScan } from "@/lib/validation/receipt-scan";
import type { ExpenseDetail } from "@/server/expenses";

const noop = () => () => {};
type Member = { id: string; name: string };

/**
 * Add or edit an expense (docs/UX_FLOWS.md §8–10). The preview uses the same calculation
 * the server repeats before saving, so what you see is what is stored.
 */
export function ExpenseForm({
  tripId,
  baseCurrency,
  currencies,
  members,
  periods,
  isAdmin,
  userId,
  nowIso,
  expense,
  markActual = false,
  canScan = false,
}: {
  tripId: string;
  baseCurrency: string;
  currencies: CurrencyOption[];
  members: Member[];
  periods: MembershipPeriod[];
  isAdmin: boolean;
  userId: string;
  nowIso: string;
  expense?: ExpenseDetail;
  /** Offer "Scan a receipt" (new expenses, when the AI provider is configured). */
  canScan?: boolean;
  markActual?: boolean;
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const requestId = useRef<string | null>(null);

  const [title, setTitle] = useState(expense?.title ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "food",
  );
  const [occurredAt, setOccurredAt] = useState(expense?.occurred_at ?? nowIso);
  const [payerId, setPayerId] = useState(expense?.payer_id ?? userId);
  const [currency, setCurrency] = useState(expense?.currency ?? baseCurrency);
  const [amount, setAmount] = useState(
    expense ? toDecimal(expense.amount, expense.currency) : "",
  );
  const [fxRate, setFxRate] = useState(expense?.fx_rate ?? "");
  const [rateNote, setRateNote] = useState<string | null>(null);
  const [rateBusy, setRateBusy] = useState(false);
  const receiptFile = useRef<File | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [split, setSplit] = useState<"equal" | "exact">(
    expense?.split_method ?? "equal",
  );
  const [status, setStatus] = useState<"planned" | "actual">(
    markActual ? "actual" : (expense?.status ?? "actual"),
  );
  const [selected, setSelected] = useState<string[]>(
    expense
      ? expense.allocations.map((a) => a.user_id)
      : defaultParticipants(periods, Date.parse(nowIso)),
  );
  const [touched, setTouched] = useState(!!expense);
  // The version this form was filled from: a live refresh must not let a stale form overwrite newer edits.
  const [baseVersion] = useState(expense?.version);
  const [shares, setShares] = useState<Record<string, string>>(
    Object.fromEntries(
      (expense?.allocations ?? []).map((a) => [
        a.user_id,
        toDecimal(a.amount, expense!.currency),
      ]),
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const at = Date.parse(occurredAt);
  const eligible = (id: string) => isEligible(periods, id, at);
  // People an Admin already included outside their time may stay when someone else edits.
  const kept = new Set(
    (expense?.allocations ?? [])
      .filter((a) => a.eligibility_override)
      .map((a) => a.user_id),
  );
  const canInclude = (id: string) => eligible(id) || isAdmin || kept.has(id);
  const foreign = currency !== baseCurrency;

  // Pre-fill a reference rate (docs/DECISIONS.md "FX provider"); the person can still change it.
  async function fillRate(cur: string, when = occurredAt) {
    setRateBusy(true);
    setRateNote(null);
    const day = new Date(when).toISOString().slice(0, 10);
    const r = await apiCall<{ rate: string; date: string }>(
      `/api/v1/fx?from=${cur}&to=${baseCurrency}&date=${day}`,
      "GET",
    );
    setRateBusy(false);
    if (!r.ok) return setRateNote(r.message);
    setFxRate(r.data.rate);
    setRateNote(
      `Reference rate for ${formatDay(r.data.date)}. Change it if you paid a different rate.`,
    );
  }

  const input = {
    title,
    notes,
    category,
    occurred_at: occurredAt,
    payer_id: payerId,
    amount: amount.trim(),
    currency,
    fx_rate: foreign ? fxRate.trim() || null : null,
    split_method: split,
    status,
    participants: members
      .filter((m) => selected.includes(m.id))
      .map((m) => ({
        user_id: m.id,
        ...(split === "exact"
          ? { amount: (shares[m.id] ?? "").trim() || "0" }
          : {}),
      })),
  };
  const parsed = expenseInputSchema.safeParse({
    ...input,
    title: title.trim() || "preview",
  });
  const preview =
    parsed.success && amount.trim()
      ? buildExpensePayload(parsed.data, baseCurrency, periods)
      : null;
  const nameOf = (id: string) =>
    members.find((m) => m.id === id)?.name ?? "Former traveller";

  function changeTime(local: string) {
    if (!local) return;
    const iso = new Date(local).toISOString();
    setOccurredAt(iso);
    // Until someone picks people by hand, follow who was on the trip at that time.
    if (!touched) setSelected(defaultParticipants(periods, Date.parse(iso)));
  }

  function toggle(id: string, on: boolean) {
    setTouched(true);
    setSelected((s) => (on ? [...s, id] : s.filter((x) => x !== id)));
  }

  // The AI's reading is only a suggestion: it fills the form, the person checks and saves (UX_FLOWS §11).
  async function scan(file: File | undefined) {
    if (!file) return;
    receiptFile.current = file;
    setScanBusy(true);
    setScanNote(null);
    const r = await apiUpload<ReceiptScan>(
      `/api/v1/trips/${tripId}/receipts/scan`,
      file,
    );
    setScanBusy(false);
    if (!r.ok) return setScanNote(r.message);
    const d = r.data;
    let when = occurredAt;
    if (d.date) {
      const t = new Date(`${d.date}T12:00`);
      if (!Number.isNaN(t.getTime())) setOccurredAt((when = t.toISOString()));
    }
    if (d.title) setTitle(d.title);
    if (d.category) setCategory(d.category);
    if (d.amount) setAmount(d.amount);
    if (d.currency && currencies.some((c) => c.code === d.currency)) {
      setCurrency(d.currency);
      setFxRate("");
      setRateNote(null);
      if (d.currency !== baseCurrency) void fillRate(d.currency, when);
    }
    setScanNote(
      d.title || d.amount
        ? "Filled in from the receipt. Check every value before saving. The photo will be attached to the expense."
        : "Couldn't read the details. Fill them in yourself; the photo will still be attached.",
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const full = expenseInputSchema.safeParse(input);
    if (!full.success)
      return setError(full.error.issues[0]?.message ?? "Check the details.");
    if (!canInclude(payerId))
      return setError(`${nameOf(payerId)} wasn't on the trip at that time.`);
    const blocked = input.participants.find((p) => !canInclude(p.user_id));
    if (blocked)
      return setError(
        `${nameOf(blocked.user_id)} wasn't on the trip at that time.`,
      );
    if (preview && !preview.ok) return setError(preview.message);

    setError(null);
    setPending(true);
    requestId.current ??= crypto.randomUUID(); // same ID on retry = no duplicate expense
    const r = expense
      ? await apiCall<{ version: number }>(
          `/api/v1/expenses/${expense.id}`,
          "PATCH",
          {
            ...full.data,
            version: baseVersion,
          },
        )
      : await apiCall<{ id: string }>(
          `/api/v1/trips/${tripId}/expenses`,
          "POST",
          {
            ...full.data,
            request_id: requestId.current,
          },
        );
    if (!r.ok) {
      setPending(false);
      return setError(r.message);
    }
    const id = expense ? expense.id : (r.data as { id: string }).id;
    if (receiptFile.current) {
      const up = await apiUpload(
        `/api/v1/expenses/${id}/receipt`,
        receiptFile.current,
      );
      if (!up.ok) {
        // Saving again is safe: the same request ID returns this expense instead of a duplicate.
        setPending(false);
        return setError(
          `The expense was saved, but the receipt couldn't be attached: ${up.message} Press save again to retry.`,
        );
      }
      receiptFile.current = null;
    }
    router.push(`/trips/${tripId}/expenses/${id}`);
    router.refresh();
  }

  const radio = "size-4 accent-primary";
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {canScan && !expense && (
        <div className="space-y-2 rounded-lg border border-dashed border-border p-4">
          <input
            id="receipt-scan"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,.heic"
            capture="environment"
            className="peer sr-only"
            disabled={scanBusy}
            onChange={(e) => {
              void scan(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <label
            htmlFor="receipt-scan"
            aria-busy={scanBusy}
            className={`${buttonSecondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${scanBusy ? "opacity-60" : ""}`}
          >
            <ScanLine className="size-4" aria-hidden="true" />
            {scanBusy ? "Reading receipt…" : "Scan a receipt"}
          </label>
          <p className="text-xs text-text-secondary">
            Optional. The photo is sent to Google Gemini to read the total, date
            and shop. Avoid photos that show card numbers or personal details.
          </p>
          {scanNote && (
            <p role="status" className="text-sm text-text">
              {scanNote}
            </p>
          )}
        </div>
      )}
      <div className="space-y-1.5">
        <label htmlFor="title" className={labelClass}>
          What was it for?
        </label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          placeholder="e.g. Dinner at the fort"
          className={inputClass}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="amount" className={labelClass}>
            Amount
          </label>
          <input
            id="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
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
            onChange={(e) => {
              const next = e.target.value;
              setCurrency(next);
              setFxRate("");
              setRateNote(null);
              if (next !== baseCurrency) void fillRate(next);
            }}
            className={inputClass}
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>
        {foreign && (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="fx_rate" className={labelClass}>
              Exchange rate
            </label>
            <div className="flex items-center gap-2 text-sm text-text">
              <span className="shrink-0">1 {currency} =</span>
              <input
                id="fx_rate"
                inputMode="decimal"
                value={fxRate}
                onChange={(e) => setFxRate(e.target.value)}
                aria-describedby="fx_rate-hint"
                placeholder="83.12"
                className={`${inputClass} max-w-40 tabular-nums`}
              />
              <span className="shrink-0">{baseCurrency}</span>
              <button
                type="button"
                className={`${buttonSecondary} px-2.5 py-1 text-sm`}
                disabled={rateBusy}
                aria-busy={rateBusy}
                onClick={() => fillRate(currency)}
              >
                {rateBusy ? "Fetching…" : "Use reference rate"}
              </button>
            </div>
            {rateNote && (
              <p role="status" className="text-sm text-text">
                {rateNote}
              </p>
            )}
            <p id="fx_rate-hint" className="text-sm text-text-secondary">
              Use the rate you actually paid at. It is locked with this expense.
            </p>
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="category" className={labelClass}>
            Category
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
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
            onChange={(e) => changeTime(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="payer" className={labelClass}>
          Paid by
        </label>
        <select
          id="payer"
          value={payerId}
          onChange={(e) => setPayerId(e.target.value)}
          className={`${inputClass} sm:max-w-sm`}
        >
          {members.map((m) => (
            <option
              key={m.id}
              value={m.id}
              disabled={!canInclude(m.id) && m.id !== payerId}
            >
              {m.name}
              {m.id === userId ? " (you)" : ""}
              {eligible(m.id) ? "" : " — not on the trip then"}
            </option>
          ))}
        </select>
        {!eligible(payerId) && (
          <p className="text-sm text-text-secondary">
            {isAdmin
              ? "They weren't on the trip at this time. Saving records this as an Admin override."
              : "They weren't on the trip at this time."}
          </p>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className={labelClass}>Split</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
          {(["equal", "exact"] as const).map((m) => (
            <label key={m} className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="split"
                className={radio}
                checked={split === m}
                onChange={() => setSplit(m)}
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
                    onChange={(e) => toggle(m.id, e.target.checked)}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-text">
                      {m.name}
                      {m.id === userId ? " (you)" : ""}
                    </span>
                    {!eligible(m.id) && (
                      <span className="block text-xs text-text-secondary">
                        Not on the trip at this time
                        {isAdmin
                          ? " — including them is an Admin override"
                          : ""}
                      </span>
                    )}
                  </span>
                </label>
                {on && split === "exact" && (
                  <input
                    aria-label={`${m.name}'s share in ${currency}`}
                    inputMode="decimal"
                    value={shares[m.id] ?? ""}
                    onChange={(e) =>
                      setShares((s) => ({ ...s, [m.id]: e.target.value }))
                    }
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
            : preview?.ok && foreign
              ? `${formatMinor(preview.payload.amount, currency)} = ${formatMinor(preview.payload.base_amount, baseCurrency)}`
              : ""}
        </p>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className={labelClass}>Status</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-text">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="status"
              className={radio}
              checked={status === "actual"}
              onChange={() => setStatus("actual")}
            />
            Paid (counts in balances)
          </label>
          <label
            className={`inline-flex items-center gap-2 ${expense?.status === "actual" ? "opacity-60" : ""}`}
          >
            <input
              type="radio"
              name="status"
              className={radio}
              checked={status === "planned"}
              disabled={expense?.status === "actual"}
              onChange={() => setStatus("planned")}
            />
            Planned (not counted yet)
          </label>
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="notes" className={labelClass}>
          Notes{" "}
          <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          rows={2}
          className={inputClass}
        />
      </div>

      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="button"
          className={buttonSecondary}
          onClick={() => router.back()}
        >
          Cancel
        </button>
        <button
          type="submit"
          className={buttonPrimary}
          disabled={pending}
          aria-busy={pending}
        >
          {pending
            ? "Saving…"
            : markActual
              ? "Save as paid"
              : expense
                ? "Save changes"
                : "Add expense"}
        </button>
      </div>
    </form>
  );
}
