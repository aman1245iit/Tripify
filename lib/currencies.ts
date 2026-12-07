export type CurrencyOption = { code: string; name: string };

/** ISO 4217 currencies with English names. Build on the server and pass down (avoids SSR/browser drift). */
export function currencyOptions(): CurrencyOption[] {
  const names = new Intl.DisplayNames(["en"], { type: "currency" });
  return Intl.supportedValuesOf("currency").map((code) => ({
    code,
    name: names.of(code) ?? code,
  }));
}
