// Trip dates are calendar days ("2026-01-04"); format in UTC so they never shift by time zone.
const dayFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const formatDay = (d: string) =>
  dayFmt.format(new Date(`${d}T00:00:00Z`));

/** Where `today` falls in a trip, all calendar days ("2026-01-04"): context for the AI assistant. */
export function tripPhase(start: string, end: string, today: string): string {
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
  const [s, e, t] = [day(start), day(end), day(today)];
  if (t < s) return `the trip starts in ${s - t} day${s - t === 1 ? "" : "s"}`;
  if (t > e) return "the trip has ended";
  return `the trip is under way, day ${t - s + 1} of ${e - s + 1}`;
}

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
