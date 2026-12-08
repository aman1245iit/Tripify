import { useState } from "react";
import { apiCall } from "@/lib/api-client";
import { formatDay } from "@/lib/dates";

/** The exchange rate field's state, pre-filled with a reference rate (docs/DECISIONS.md "FX provider"); the person can still change it. */
export function useReferenceRate(baseCurrency: string, initial: string) {
  const [rate, setRate] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function fetchRate(currency: string, when: string) {
    setBusy(true);
    setNote(null);
    const day = new Date(when).toISOString().slice(0, 10);
    const r = await apiCall<{ rate: string; date: string }>(
      `/api/v1/fx?from=${currency}&to=${baseCurrency}&date=${day}`,
      "GET",
    );
    setBusy(false);
    if (!r.ok) return setNote(r.message);
    setRate(r.data.rate);
    setNote(
      `Reference rate for ${formatDay(r.data.date)}. Change it if you paid a different rate.`,
    );
  }

  /** Clear the old rate when the currency changes, and fetch one if it is foreign. */
  function switchCurrency(currency: string, when: string) {
    setRate("");
    setNote(null);
    if (currency !== baseCurrency) void fetchRate(currency, when);
  }

  return { rate, setRate, note, busy, fetchRate, switchCurrency };
}
