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
