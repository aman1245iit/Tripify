"use client";

import { useRealtimeRefresh } from "./use-realtime-refresh";

const LABEL = {
  connecting: "Connecting…",
  live: "Live",
  reconnecting: "Reconnecting…",
};

/** Keeps open trip pages current and shows the connection state (UX_FLOWS §16, §17). */
export function LiveTrip({ tripId }: { tripId: string }) {
  const status = useRealtimeRefresh("trip_signals", `trip_id=eq.${tripId}`);
  return (
    <span
      role="status"
      title={
        status === "live"
          ? "Changes by other members appear automatically."
          : undefined
      }
      className="inline-flex items-center gap-1.5 text-xs text-text-secondary print:hidden"
    >
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${status === "live" ? "bg-success" : "bg-border"}`}
      />
      {LABEL[status]}
    </span>
  );
}
