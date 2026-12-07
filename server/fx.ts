import { cacheLife } from "next/cache";
import { rateToString } from "@/lib/fx-rate";

// Exchange-rate adapter (docs/DECISIONS.md "FX provider"). Only currency codes and a date leave the server.
const API = "https://api.frankfurter.dev/v2";

export type ReferenceRate = { rate: string; date: string };

/** Currency codes the provider has rates for (cached for a day; unknown codes are slow to reject). */
async function supportedCurrencies(): Promise<string[]> {
  "use cache";
  cacheLife("days");
  const res = await fetch(`${API}/currencies`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`FX provider error ${res.status}`);
  const list = (await res.json()) as { iso_code?: string; type?: string }[];
  return list
    .filter((c) => c.type === "currency" && typeof c.iso_code === "string")
    .map((c) => c.iso_code!);
}

/**
 * Reference rate for 1 `from` in `to` on `date` (YYYY-MM-DD; the latest earlier business day is
 * used when there's no rate that day). null when the provider doesn't support the pair.
 * Network or provider errors throw, so they are not cached.
 */
export async function referenceRate(
  from: string,
  to: string,
  date: string,
): Promise<ReferenceRate | null> {
  const supported = await supportedCurrencies();
  if (!supported.includes(from) || !supported.includes(to)) return null;
  return fetchRate(from, to, date);
}

async function fetchRate(
  from: string,
  to: string,
  date: string,
): Promise<ReferenceRate | null> {
  "use cache";
  cacheLife("hours");
  const res = await fetch(`${API}/rate/${from}/${to}?date=${date}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404 || res.status === 422) return null;
  if (!res.ok) throw new Error(`FX provider error ${res.status}`);
  const body = (await res.json()) as { rate?: unknown; date?: unknown };
  const rate = rateToString(body.rate);
  return rate && typeof body.date === "string"
    ? { rate, date: body.date }
    : null;
}
