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

/** Format minor units for display with the currency code/symbol. */
export function formatMinor(
  amount: number,
  currency: CurrencyCode,
  locale = "en-IN",
): string {
  assertMinor(amount);
  const digits = minorDigits(currency);
  const negative = amount < 0;
  const abs = String(Math.abs(amount)).padStart(digits + 1, "0");
  const decimal = digits
    ? `${abs.slice(0, -digits)}.${abs.slice(-digits)}`
    : abs;
  // Intl accepts decimal strings exactly, so no float rounding sneaks in.
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    `${negative ? "-" : ""}${decimal}` as `${number}`,
  );
}
