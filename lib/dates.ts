// Trip dates are calendar days ("2026-01-04"); format in UTC so they never shift by time zone.
const dayFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const formatDay = (d: string) =>
  dayFmt.format(new Date(`${d}T00:00:00Z`));

/** ISO instant -> value for <input type="datetime-local"> in the viewer's time zone (browser only). */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "2 h 30 min", "1 day 3 h", "45 min" — for a stay between two instants. */
export function formatDuration(fromIso: string, toIso: string): string {
  const mins = Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60000);
  if (mins < 60) return `${mins} min`;
  const d = Math.floor(mins / 1440),
    h = Math.floor((mins % 1440) / 60),
    m = mins % 60;
  return [
    d && `${d} day${d > 1 ? "s" : ""}`,
    h && `${h} h`,
    !d && m && `${m} min`,
  ]
    .filter(Boolean)
    .join(" ");
}
