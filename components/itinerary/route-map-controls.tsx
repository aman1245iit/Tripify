import { Globe, Map as MapIcon } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { formatDay } from "@/lib/dates";

const toggle = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${focusRing} ${
    on
      ? "bg-primary text-white"
      : "border border-border bg-surface text-text hover:bg-background"
  }`;

/** Map/Globe switch and the day chips that highlight one day's legs (proposal §4D). */
export function RouteMapControls({
  view,
  onView,
  days,
  day,
  onDay,
}: {
  view: "map" | "globe";
  onView: (view: "map" | "globe") => void;
  days: { day: string }[];
  day: string | null;
  onDay: (day: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Map view" className="flex gap-1">
        <button
          type="button"
          aria-pressed={view === "map"}
          onClick={() => onView("map")}
          className={toggle(view === "map")}
        >
          <MapIcon className="size-4" aria-hidden="true" /> Map
        </button>
        <button
          type="button"
          aria-pressed={view === "globe"}
          onClick={() => onView("globe")}
          className={toggle(view === "globe")}
        >
          <Globe className="size-4" aria-hidden="true" /> Globe
        </button>
      </div>
      {days.length > 1 && (
        <div
          role="group"
          aria-label="Highlight one day on the map"
          className="flex flex-wrap gap-1"
        >
          <button
            type="button"
            aria-pressed={day === null}
            onClick={() => onDay(null)}
            className={toggle(day === null)}
          >
            All days
          </button>
          {days.map((d, i) => (
            <button
              key={d.day}
              type="button"
              aria-pressed={day === d.day}
              onClick={() => onDay(d.day)}
              className={toggle(day === d.day)}
            >
              Day {i + 1} · {formatDay(d.day)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
