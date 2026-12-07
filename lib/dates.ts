// Trip dates are calendar days ("2026-01-04"); format in UTC so they never shift by time zone.
const dayFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const formatDay = (d: string) =>
  dayFmt.format(new Date(`${d}T00:00:00Z`));
