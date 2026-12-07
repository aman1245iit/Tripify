import { RATE_PATTERN } from "./finance/money";

/** A provider's numeric rate as the decimal string our expenses store (≤12 decimals), or null. */
export function rateToString(rate: unknown): string | null {
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0)
    return null;
  const s = rate
    .toFixed(12)
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
  return RATE_PATTERN.test(s) && /[1-9]/.test(s) ? s : null;
}
