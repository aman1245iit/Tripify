/**
 * Build CSV text (RFC 4180 quoting, CRLF lines). Cells that a spreadsheet would treat as a
 * formula (=, +, -, @, tab, CR) are prefixed with ' so exported data can't run formulas.
 * Numbers are passed as numbers and left alone.
 */
export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    if (v === null) return "";
    if (typeof v === "number") return String(v);
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
