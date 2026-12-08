"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  buttonPrimary,
  buttonSecondary,
  errorText,
  inputClass,
  labelClass,
} from "@/components/ui/styles";
import type { CurrencyOption } from "@/lib/currencies";
import { buildExpensePayload } from "@/lib/expense-payload";
import {
  defaultParticipants,
  isEligible,
  type MembershipPeriod,
} from "@/lib/finance/eligibility";
import { toDecimal } from "@/lib/finance/money";
import {
  expenseInputSchema,
  type ExpenseCategory,
} from "@/lib/validation/expense";
import type { ReceiptScan } from "@/lib/validation/receipt-scan";
import type { ExpenseDetail } from "@/server/expenses";
import { ExchangeRateField } from "./exchange-rate-field";
import { ExpenseDetailsFields } from "./expense-details-fields";
import { PayerField } from "./payer-field";
import { ReceiptScanField } from "./receipt-scan-field";
import { saveExpense } from "./save-expense";
import { SplitField } from "./split-field";
import { StatusField } from "./status-field";
import { useReferenceRate } from "./use-reference-rate";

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
  const fx = useReferenceRate(baseCurrency, expense?.fx_rate ?? "");
  const receiptFile = useRef<File | null>(null);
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
    expense
      ? Object.fromEntries(
          expense.allocations.map((a) => [
            a.user_id,
            toDecimal(a.amount, expense.currency),
          ]),
        )
      : {},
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

  const input = {
    title,
    notes,
    category,
    occurred_at: occurredAt,
    payer_id: payerId,
    amount: amount.trim(),
    currency,
    fx_rate: foreign ? fx.rate.trim() || null : null,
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
  function applyScan(d: ReceiptScan) {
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
      fx.switchCurrency(d.currency, when);
    }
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
    requestId.current ??= crypto.randomUUID();
    const r = await saveExpense({
      tripId,
      expenseId: expense?.id,
      baseVersion,
      requestId: requestId.current,
      data: full.data,
      receipt: receiptFile.current,
    });
    if (!r.ok) {
      setPending(false);
      return setError(r.message);
    }
    receiptFile.current = null;
    router.push(`/trips/${tripId}/expenses/${r.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {canScan && !expense && (
        <ReceiptScanField
          tripId={tripId}
          onFile={(file) => (receiptFile.current = file)}
          onScanned={applyScan}
        />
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

      <ExpenseDetailsFields
        amount={amount}
        onAmount={setAmount}
        currency={currency}
        currencies={currencies}
        onCurrency={(next) => {
          setCurrency(next);
          fx.switchCurrency(next, occurredAt);
        }}
        category={category}
        onCategory={setCategory}
        occurredAt={occurredAt}
        onTime={changeTime}
      >
        {foreign && (
          <ExchangeRateField
            currency={currency}
            baseCurrency={baseCurrency}
            value={fx.rate}
            onChange={fx.setRate}
            note={fx.note}
            busy={fx.busy}
            onFetch={() => fx.fetchRate(currency, occurredAt)}
          />
        )}
      </ExpenseDetailsFields>

      <PayerField
        members={members}
        userId={userId}
        isAdmin={isAdmin}
        value={payerId}
        onChange={setPayerId}
        eligible={eligible}
        canInclude={canInclude}
      />

      <SplitField
        members={members}
        userId={userId}
        isAdmin={isAdmin}
        currency={currency}
        baseCurrency={baseCurrency}
        split={split}
        onSplit={setSplit}
        selected={selected}
        onToggle={toggle}
        shares={shares}
        onShare={(id, value) => setShares((s) => ({ ...s, [id]: value }))}
        eligible={eligible}
        canInclude={canInclude}
        preview={preview}
      />

      <StatusField
        value={status}
        onChange={setStatus}
        lockedActual={expense?.status === "actual"}
      />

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
