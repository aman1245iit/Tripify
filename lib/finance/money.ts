// All authoritative money is an integer count of the currency's minor unit (e.g. paise).

export type CurrencyCode = string; // ISO 4217, e.g. "INR"

export function assertMinor(amount: number, label = "amount"): void {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`${label} must be a safe integer of minor units`);
  }
}

/** Number of decimal places for a currency (INR 2, JPY 0, KWD 3). */
export function minorDigits(currency: CurrencyCode): number {
  // Throws RangeError for invalid currency codes.
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits as number;
}

/** Parse a user-entered decimal string ("1250.5") into minor units, with no float math. */
export function toMinor(input: string, currency: CurrencyCode): number {
  const digits = minorDigits(currency);
  const match = /^(\d+)(?:\.(\d+))?$/.exec(input.trim());
  if (!match) throw new RangeError("Amount must be a positive decimal number");
  const [, whole, frac = ""] = match;
  if (frac.length > digits) {
    throw new RangeError(`${currency} allows at most ${digits} decimal places`);
  }
  const minor = Number(whole + frac.padEnd(digits, "0"));
  assertMinor(minor);
  return minor;
}

/** Minor units -> plain decimal string ("83120" INR -> "831.20"), the inverse of toMinor. */
export function toDecimal(amount: number, currency: CurrencyCode): string {
  assertMinor(amount);
  const digits = minorDigits(currency);
  const abs = String(Math.abs(amount)).padStart(digits + 1, "0");
  const decimal = digits
    ? `${abs.slice(0, -digits)}.${abs.slice(-digits)}`
    : abs;
  return amount < 0 ? `-${decimal}` : decimal;
}

/** Format minor units for display with the currency code/symbol. */
export function formatMinor(
  amount: number,
  currency: CurrencyCode,
  locale = "en-IN",
): string {
  // Intl accepts decimal strings exactly, so no float rounding sneaks in.
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    toDecimal(amount, currency) as `${number}`,
  );
}

/** A typed exchange rate: positive decimal, at most 12 digits each side (DB numeric(24,12)). */
export const RATE_PATTERN = /^\d{1,12}(\.\d{1,12})?$/;

/**
 * Convert minor units of `from` into minor units of `to` at `rate` (1 `from` = rate `to`),
 * rounding half-up once (docs/DECISIONS.md "FX rounding"). Exact integer maths, no floats.
 */
export function convertMinor(
  amount: number,
  from: CurrencyCode,
  rate: string,
  to: CurrencyCode,
): number {
  assertMinor(amount);
  if (amount < 0) throw new RangeError("Amount must not be negative");
  if (!RATE_PATTERN.test(rate)) throw new RangeError("Invalid exchange rate");
  const [whole, frac = ""] = rate.split(".");
  const r = BigInt(whole + frac);
  if (r === BigInt(0)) throw new RangeError("Exchange rate must be positive");
  const ten = BigInt(10);
  const num = BigInt(amount) * r * ten ** BigInt(minorDigits(to));
  const den = ten ** BigInt(frac.length + minorDigits(from));
  const two = BigInt(2);
  const result = Number((two * num + den) / (two * den));
  assertMinor(result, "converted amount");
  return result;
}
